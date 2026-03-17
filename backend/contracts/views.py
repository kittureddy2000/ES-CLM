import csv
import hashlib
from io import StringIO

from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.http import HttpResponse
from django_filters.rest_framework import DjangoFilterBackend
from django.utils import timezone
from django.db.models import Count, Sum, Avg, Q, F
from pgvector.django import L2Distance
from rest_framework.permissions import IsAuthenticated
from core.permissions import IsAdminRole, IsCreatorOrAdminRole, IsViewerOrHigherRole

from .models import Contract, Document
from .workflow_models import ApprovalWorkflow, WorkflowStep, AuditTrail
from .serializers import ContractSerializer, DocumentSerializer
from .workflow_serializers import ApprovalWorkflowSerializer, WorkflowStepSerializer, AuditTrailSerializer
from .obligation_models import Obligation, Reminder
from .obligation_serializers import ObligationSerializer, ReminderSerializer
from .workflow_template_models import WorkflowTemplate, WorkflowTemplateStep, StepCondition
from .workflow_template_serializers import (
    WorkflowTemplateSerializer, WorkflowTemplateCreateSerializer,
    WorkflowTemplateStepSerializer, StepConditionSerializer,
)
from .tag_models import Tag
from .tag_serializers import TagSerializer
from .template_models import ContractTemplate, ClauseLibrary
from .template_serializers import ContractTemplateSerializer, ClauseLibrarySerializer
from .comment_models import Comment
from .comment_serializers import CommentSerializer
from .amendment_models import Amendment
from .amendment_serializers import AmendmentSerializer
from .notification_models import Notification, NotificationPreference
from .notification_serializers import NotificationSerializer, NotificationPreferenceSerializer
from .risk_models import ContractClause
from .risk_serializers import ContractClauseSerializer
from .signature_models import SignatureRequest, Signature
from .signature_serializers import SignatureRequestSerializer, SignatureSerializer
from .redline_models import RedlineSession, RedlineSuggestion
from .redline_serializers import RedlineSessionSerializer, RedlineSuggestionSerializer
from .share_models import ContractShare, ExternalComment
from .share_serializers import ContractShareSerializer, ExternalCommentSerializer, SharedContractSerializer
from .intake_models import IntakeForm, IntakeSubmission
from .intake_serializers import IntakeFormSerializer, IntakeSubmissionSerializer
from .custom_field_models import CustomFieldDefinition, CustomFieldValue
from .custom_field_serializers import CustomFieldDefinitionSerializer, CustomFieldValueSerializer
from .playbook_models import Playbook, PlaybookEntry
from .playbook_serializers import PlaybookSerializer, PlaybookEntrySerializer
from .access_models import ContractAccess
from .access_serializers import ContractAccessSerializer
from .webhook_models import Webhook, WebhookDelivery
from .webhook_serializers import WebhookSerializer, WebhookDeliverySerializer
from rest_framework.permissions import AllowAny
from .notification_utils import create_notification
from .tasks import extract_contract_details_task
from .extraction import extract_text_from_file


# ─── Base Permission ViewSet ────────────────────────────────────

class BaseRBACViewSet(viewsets.ModelViewSet):
    """Base ViewSet to apply RBAC permissions and workspace scoping."""
    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'semantic_search', 'analytics',
                           'analytics_trends', 'analytics_by_org', 'analytics_cycle_time',
                           'unread_count', 'export']:
            permission_classes = [IsAuthenticated, IsViewerOrHigherRole]
        elif self.action in ['create', 'update', 'partial_update', 'destroy',
                             'approve', 'reject', 'mark_read', 'mark_all_read',
                             'sign', 'send', 'instantiate', 'bulk_update_status']:
            permission_classes = [IsAuthenticated, IsCreatorOrAdminRole]
        else:
            permission_classes = [IsAuthenticated, IsAdminRole]
        return [permission() for permission in permission_classes]

    def get_queryset(self):
        """Auto-filter by workspace if the model has a workspace field and user has a workspace."""
        qs = super().get_queryset()
        user = self.request.user
        if not user.is_authenticated or not hasattr(user, 'workspace') or not user.workspace:
            return qs
        # Check if the model has a direct workspace FK
        model = qs.model
        if hasattr(model, 'workspace_id'):
            return qs.filter(workspace=user.workspace)
        # Check if the model has a contract FK with workspace
        if hasattr(model, 'contract_id') and hasattr(model, 'contract'):
            return qs.filter(contract__workspace=user.workspace)
        return qs


# ─── Contract ViewSet ───────────────────────────────────────────

class ContractViewSet(BaseRBACViewSet):
    queryset = Contract.objects.all().order_by('-created_at')
    serializer_class = ContractSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'workspace', 'organization', 'category']
    search_fields = ['title', 'status', 'category']
    ordering_fields = ['created_at', 'effective_date', 'value', 'expiration_date']

    def perform_create(self, serializer):
        owner = self.request.user if self.request.user.is_authenticated else None
        contract = serializer.save(owner=owner)

        # Log audit trail
        AuditTrail.objects.create(
            contract=contract,
            user=owner,
            action=f"Contract '{contract.title}' created",
            action_type='created',
        )

    def perform_update(self, serializer):
        old_status = self.get_object().status
        contract = serializer.save()
        new_status = contract.status

        if old_status != new_status:
            user = self.request.user if self.request.user.is_authenticated else None
            AuditTrail.objects.create(
                contract=contract,
                user=user,
                action=f"Status changed from {old_status} to {new_status}",
                action_type='status_change',
                metadata={'old_status': old_status, 'new_status': new_status},
            )
            # Notify contract owner of status change
            if contract.owner and contract.owner != user:
                create_notification(
                    user=contract.owner,
                    notification_type='status_change',
                    title=f"Contract '{contract.title}' status changed to {new_status}",
                    contract=contract,
                )

    @action(detail=False, methods=['get'])
    def semantic_search(self, request):
        query = request.query_params.get('q', '')
        if not query:
            return Response({'error': 'Please provide a search query "q".'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            from langchain_google_vertexai import VertexAIEmbeddings
            embeddings = VertexAIEmbeddings(model_name="textembedding-gecko@003")
            query_vector = embeddings.embed_query(query)

            contracts = Contract.objects.filter(embedding__isnull=False).annotate(
                distance=L2Distance('embedding', query_vector)
            ).order_by('distance')[:10]

            serializer = self.get_serializer(contracts, many=True)
            return Response(serializer.data)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['get'])
    def fulltext_search(self, request):
        """Search across contract titles, summaries, and document extracted text."""
        query = request.query_params.get('q', '')
        if not query or len(query) < 2:
            return Response({'error': 'Please provide a search query "q" (min 2 chars).'}, status=status.HTTP_400_BAD_REQUEST)

        # Search contracts by title and summary
        contract_matches = Contract.objects.filter(
            Q(title__icontains=query) | Q(summary__icontains=query) | Q(category__icontains=query)
        ).distinct()[:10]

        # Search documents by extracted text
        doc_matches = Document.objects.filter(
            extracted_text__icontains=query
        ).select_related('contract')[:20]

        # Build results with snippets
        results = []
        seen_ids = set()

        for c in contract_matches:
            seen_ids.add(str(c.id))
            snippet = ''
            if c.summary and query.lower() in c.summary.lower():
                idx = c.summary.lower().index(query.lower())
                start = max(0, idx - 80)
                end = min(len(c.summary), idx + len(query) + 80)
                snippet = ('...' if start > 0 else '') + c.summary[start:end] + ('...' if end < len(c.summary) else '')
            results.append({
                'id': str(c.id),
                'title': c.title,
                'status': c.status,
                'match_type': 'contract',
                'snippet': snippet,
            })

        for doc in doc_matches:
            contract_id = str(doc.contract_id)
            if contract_id in seen_ids:
                continue
            seen_ids.add(contract_id)
            snippet = ''
            if doc.extracted_text and query.lower() in doc.extracted_text.lower():
                idx = doc.extracted_text.lower().index(query.lower())
                start = max(0, idx - 80)
                end = min(len(doc.extracted_text), idx + len(query) + 80)
                snippet = ('...' if start > 0 else '') + doc.extracted_text[start:end] + ('...' if end < len(doc.extracted_text) else '')
            results.append({
                'id': contract_id,
                'title': doc.contract.title,
                'status': doc.contract.status,
                'match_type': 'document',
                'match_document': doc.filename,
                'snippet': snippet,
            })

        return Response(results[:15])

    @action(detail=False, methods=['get'])
    def analytics(self, request):
        workspace_id = request.query_params.get('workspace_id')
        # Use a clean queryset without ordering for proper aggregation
        qs = Contract.objects.all()
        if request.user.is_authenticated and request.user.workspace:
            qs = qs.filter(workspace=request.user.workspace)
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)

        status_distribution = list(qs.values('status').annotate(count=Count('id')).order_by('status'))
        total_value = qs.filter(status__in=['draft', 'review', 'approved']).aggregate(total=Sum('value'))['total'] or 0
        executed_value = qs.filter(status='executed').aggregate(total=Sum('value'))['total'] or 0

        # Category distribution
        category_distribution = list(qs.exclude(category='').values('category').annotate(count=Count('id')))

        # Risk distribution
        risk_distribution = {
            'low': qs.filter(risk_score__lte=25).count(),
            'medium': qs.filter(risk_score__gt=25, risk_score__lte=50).count(),
            'high': qs.filter(risk_score__gt=50, risk_score__lte=75).count(),
            'critical': qs.filter(risk_score__gt=75).count(),
        }

        # Expiring soon (next 30 days)
        from datetime import timedelta
        today = timezone.now().date()
        expiring_soon = qs.filter(
            expiration_date__gte=today,
            expiration_date__lte=today + timedelta(days=30),
            status__in=['approved', 'executed']
        ).count()

        # Renewals upcoming (next 30 days)
        renewals_upcoming = qs.filter(
            renewal_date__gte=today,
            renewal_date__lte=today + timedelta(days=30)
        ).count()

        return Response({
            'status_distribution': status_distribution,
            'category_distribution': category_distribution,
            'pipeline_value': total_value,
            'executed_value': executed_value,
            'total_contracts': qs.count(),
            'risk_distribution': risk_distribution,
            'expiring_soon': expiring_soon,
            'renewals_upcoming': renewals_upcoming,
        })

    @action(detail=False, methods=['get'])
    def analytics_trends(self, request):
        """Monthly contract creation trends."""
        from django.db.models.functions import TruncMonth
        qs = Contract.objects.all()
        if request.user.is_authenticated and request.user.workspace:
            qs = qs.filter(workspace=request.user.workspace)
        trends = list(
            qs.annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(count=Count('id'), total_value=Sum('value'))
            .order_by('month')
        )
        for t in trends:
            t['month'] = t['month'].strftime('%Y-%m') if t['month'] else None
            t['total_value'] = float(t['total_value'] or 0)
        return Response(trends)

    @action(detail=False, methods=['get'])
    def analytics_by_org(self, request):
        """Contracts grouped by organization."""
        qs = Contract.objects.filter(organization__isnull=False)
        if request.user.is_authenticated and request.user.workspace:
            qs = qs.filter(workspace=request.user.workspace)
        by_org = list(
            qs.values('organization__name')
            .annotate(count=Count('id'), total_value=Sum('value'))
            .order_by('-count')[:10]
        )
        for item in by_org:
            item['total_value'] = float(item['total_value'] or 0)
            item['organization_name'] = item.pop('organization__name')
        return Response(by_org)

    @action(detail=False, methods=['get'])
    def export(self, request):
        """Export contracts as CSV."""
        qs = self.get_queryset()
        status_filter = request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)

        output = StringIO()
        writer = csv.writer(output)
        writer.writerow(['Title', 'Status', 'Category', 'Value', 'Organization',
                        'Effective Date', 'Expiration Date', 'Owner', 'Risk Score', 'Created'])

        for c in qs.select_related('organization', 'owner'):
            writer.writerow([
                c.title, c.status, c.get_category_display() if c.category else '',
                str(c.value or ''), c.organization.name if c.organization else '',
                str(c.effective_date or ''), str(c.expiration_date or ''),
                c.owner.username if c.owner else '', str(c.risk_score or ''),
                c.created_at.strftime('%Y-%m-%d'),
            ])

        response = HttpResponse(output.getvalue(), content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="contracts_export.csv"'
        return response

    @action(detail=False, methods=['post'])
    def bulk_update_status(self, request):
        """Bulk update status for multiple contracts."""
        ids = request.data.get('ids', [])
        new_status = request.data.get('status')
        if not ids or not new_status:
            return Response({'error': 'ids and status are required'}, status=status.HTTP_400_BAD_REQUEST)

        valid_statuses = [c[0] for c in Contract.STATUS_CHOICES]
        if new_status not in valid_statuses:
            return Response({'error': f'Invalid status. Must be one of: {valid_statuses}'}, status=status.HTTP_400_BAD_REQUEST)

        qs = Contract.objects.filter(id__in=ids)
        if request.user.is_authenticated and request.user.workspace:
            qs = qs.filter(workspace=request.user.workspace)
        updated = qs.update(status=new_status)
        return Response({'updated': updated})

    @action(detail=True, methods=['post'])
    def clone(self, request, pk=None):
        """Clone a contract with a new title, resetting status to draft."""
        original = self.get_object()
        new_title = request.data.get('title', f"Copy of {original.title}")
        user = request.user if request.user.is_authenticated else None

        clone = Contract.objects.create(
            workspace=original.workspace,
            title=new_title,
            organization=original.organization,
            owner=user,
            status='draft',
            category=original.category,
            value=original.value,
            effective_date=original.effective_date,
            expiration_date=original.expiration_date,
            renewal_date=original.renewal_date,
            auto_renew=original.auto_renew,
            renewal_notice_days=original.renewal_notice_days,
            content_html=original.content_html,
        )

        # Copy tags
        clone.tags.set(original.tags.all())

        AuditTrail.objects.create(
            contract=clone,
            user=user,
            action=f"Cloned from '{original.title}'",
            action_type='created',
            metadata={'cloned_from': str(original.id)},
        )

        serializer = self.get_serializer(clone)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# ─── Document ViewSet ───────────────────────────────────────────

class DocumentViewSet(BaseRBACViewSet):
    queryset = Document.objects.all().order_by('-uploaded_at')
    serializer_class = DocumentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract']

    def perform_create(self, serializer):
        uploader = self.request.user if self.request.user.is_authenticated else None
        document = serializer.save(uploaded_by=uploader)

        # Compute content hash
        if document.file:
            try:
                document.file.seek(0)
                content_hash = hashlib.sha256(document.file.read()).hexdigest()
                document.content_hash = content_hash
            except Exception:
                pass

        # Extract text from uploaded file
        if document.file and not document.extracted_text:
            try:
                extracted = extract_text_from_file(document.file)
                if extracted:
                    document.extracted_text = extracted
            except Exception:
                pass

        # Auto-increment version based on existing docs for same contract
        if document.contract:
            existing_count = Document.objects.filter(
                contract=document.contract, filename=document.filename
            ).exclude(id=document.id).count()
            if existing_count > 0:
                document.version = existing_count + 1

        document.save()

        # Log audit trail
        if document.contract:
            AuditTrail.objects.create(
                contract=document.contract,
                user=uploader,
                action=f"Document '{document.filename}' uploaded (v{document.version})",
                action_type='document_upload',
            )
            # Notify contract owner
            if document.contract.owner and document.contract.owner != uploader:
                create_notification(
                    user=document.contract.owner,
                    notification_type='document_uploaded',
                    title=f"New document uploaded to '{document.contract.title}'",
                    message=f"{document.filename} was uploaded",
                    contract=document.contract,
                )
            # Trigger async AI extraction
            extract_contract_details_task.delay(str(document.contract.id))

    @action(detail=True, methods=['get'])
    def compare(self, request, pk=None):
        """Compare two document versions using text diff."""
        import difflib
        doc = self.get_object()
        other_id = request.query_params.get('other')
        if not other_id:
            return Response({'error': 'other document id is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            other_doc = Document.objects.get(id=other_id)
        except Document.DoesNotExist:
            return Response({'error': 'Other document not found'}, status=status.HTTP_404_NOT_FOUND)

        text_a = (doc.extracted_text or '').splitlines()
        text_b = (other_doc.extracted_text or '').splitlines()

        diff = list(difflib.unified_diff(text_a, text_b,
                                          fromfile=f"{doc.filename} v{doc.version}",
                                          tofile=f"{other_doc.filename} v{other_doc.version}",
                                          lineterm=''))
        html_diff = difflib.HtmlDiff().make_table(text_a, text_b,
                                                    fromdesc=f"{doc.filename} v{doc.version}",
                                                    todesc=f"{other_doc.filename} v{other_doc.version}")

        return Response({
            'diff_lines': diff,
            'diff_html': html_diff,
            'doc_a': {'id': str(doc.id), 'filename': doc.filename, 'version': doc.version},
            'doc_b': {'id': str(other_doc.id), 'filename': other_doc.filename, 'version': other_doc.version},
        })


# ─── Workflow ViewSets ──────────────────────────────────────────

class ApprovalWorkflowViewSet(BaseRBACViewSet):
    queryset = ApprovalWorkflow.objects.all()
    serializer_class = ApprovalWorkflowSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract']


class WorkflowStepViewSet(BaseRBACViewSet):
    queryset = WorkflowStep.objects.all()
    serializer_class = WorkflowStepSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['workflow', 'status']

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        step = self.get_object()
        step.status = 'approved'
        step.action_taken_at = timezone.now()
        step.comments = request.data.get('comments', '')
        step.save()

        user = request.user if request.user.is_authenticated else None
        AuditTrail.objects.create(
            contract=step.workflow.contract,
            user=user,
            action=f"Approved step {step.sequence}",
            action_type='approval',
            metadata={'step_id': str(step.id), 'sequence': step.sequence},
        )

        # Notify contract owner
        contract = step.workflow.contract
        if contract.owner and contract.owner != user:
            create_notification(
                user=contract.owner,
                notification_type='approval_completed',
                title=f"Step {step.sequence} approved on '{contract.title}'",
                contract=contract,
            )

        # Check if all steps are approved -> auto-update contract status
        all_steps = step.workflow.steps.all()
        if all(s.status == 'approved' for s in all_steps):
            contract.status = 'approved'
            contract.save()
            AuditTrail.objects.create(
                contract=contract,
                user=user,
                action="All approval steps completed - contract approved",
                action_type='status_change',
                metadata={'old_status': 'review', 'new_status': 'approved'},
            )

        return Response({'status': 'Workflow step approved'})

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        step = self.get_object()
        step.status = 'rejected'
        step.action_taken_at = timezone.now()
        step.comments = request.data.get('comments', '')
        step.save()

        user = request.user if request.user.is_authenticated else None
        AuditTrail.objects.create(
            contract=step.workflow.contract,
            user=user,
            action=f"Rejected step {step.sequence}. Reason: {step.comments}",
            action_type='rejection',
            metadata={'step_id': str(step.id), 'reason': step.comments},
        )

        # Notify contract owner
        contract = step.workflow.contract
        if contract.owner and contract.owner != user:
            create_notification(
                user=contract.owner,
                notification_type='approval_completed',
                title=f"Step {step.sequence} rejected on '{contract.title}'",
                message=f"Reason: {step.comments}",
                contract=contract,
            )

        return Response({'status': 'Workflow step rejected'})


class AuditTrailViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsViewerOrHigherRole]
    queryset = AuditTrail.objects.all().order_by('-timestamp')
    serializer_class = AuditTrailSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'action_type']

    @action(detail=False, methods=['get'])
    def export(self, request):
        """Export audit trails as CSV."""
        qs = self.get_queryset()
        contract_id = request.query_params.get('contract')
        if contract_id:
            qs = qs.filter(contract_id=contract_id)

        output = StringIO()
        writer = csv.writer(output)
        writer.writerow(['Timestamp', 'Contract', 'User', 'Action', 'Action Type'])
        for entry in qs.select_related('contract', 'user')[:5000]:
            writer.writerow([
                entry.timestamp.strftime('%Y-%m-%d %H:%M:%S'),
                entry.contract.title if entry.contract else '',
                entry.user.username if entry.user else 'System',
                entry.action,
                entry.action_type,
            ])
        response = HttpResponse(output.getvalue(), content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="audit_trail_export.csv"'
        return response


# ─── Obligation ViewSets ────────────────────────────────────────

class ObligationViewSet(BaseRBACViewSet):
    queryset = Obligation.objects.all().order_by('due_date')
    serializer_class = ObligationSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['contract', 'status', 'assignee']
    search_fields = ['title', 'description']


class ReminderViewSet(BaseRBACViewSet):
    queryset = Reminder.objects.all().order_by('trigger_date')
    serializer_class = ReminderSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['obligation', 'is_sent']


# ─── Workflow Template Views ────────────────────────────────────

class WorkflowTemplateViewSet(BaseRBACViewSet):
    queryset = WorkflowTemplate.objects.all()
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'description']

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return WorkflowTemplateCreateSerializer
        return WorkflowTemplateSerializer

    @action(detail=True, methods=['post'])
    def instantiate(self, request, pk=None):
        """Create a live ApprovalWorkflow from a template for a given contract."""
        template = self.get_object()
        contract_id = request.data.get('contract_id')
        if not contract_id:
            return Response({'error': 'contract_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            contract = Contract.objects.get(id=contract_id)
        except Contract.DoesNotExist:
            return Response({'error': 'Contract not found'}, status=status.HTTP_404_NOT_FOUND)

        workflow = ApprovalWorkflow.objects.create(contract=contract)

        steps_created = 0
        steps_skipped = 0

        for tmpl_step in template.steps.all():
            if tmpl_step.is_conditional and tmpl_step.conditions.exists():
                if not self._evaluate_conditions(tmpl_step, contract):
                    steps_skipped += 1
                    continue

            sla_deadline = None
            if tmpl_step.sla_hours:
                from datetime import timedelta
                sla_deadline = timezone.now() + timedelta(hours=tmpl_step.sla_hours)

            WorkflowStep.objects.create(
                workflow=workflow,
                approver_id=None if not request.user.is_authenticated else request.user.id,
                role_required=tmpl_step.approver_role,
                sequence=tmpl_step.sequence,
                status='pending',
                sla_deadline=sla_deadline,
            )
            steps_created += 1

        return Response({
            'workflow_id': str(workflow.id),
            'steps_created': steps_created,
            'steps_skipped': steps_skipped,
        }, status=status.HTTP_201_CREATED)

    def _evaluate_conditions(self, tmpl_step, contract):
        conditions = tmpl_step.conditions.all()
        if not conditions:
            return True

        results = []
        for cond in conditions:
            actual = self._get_field_value(cond.field, contract)
            expected = cond.value
            result = self._compare(actual, cond.operator, expected)
            results.append((cond.logic_group, result))

        if not results:
            return True
        final = results[0][1]
        for i in range(1, len(results)):
            logic, result = results[i]
            if logic == 'AND':
                final = final and result
            else:
                final = final or result
        return final

    def _get_field_value(self, field, contract):
        if field == 'contract_value':
            return float(contract.value) if contract.value else 0
        elif field == 'contract_status':
            return contract.status
        elif field == 'document_count':
            return contract.documents.count()
        return None

    def _compare(self, actual, operator, expected):
        try:
            if operator in ('gt', 'lt', 'gte', 'lte'):
                actual = float(actual) if actual is not None else 0
                expected = float(expected)
            if operator == 'gt':
                return actual > expected
            elif operator == 'lt':
                return actual < expected
            elif operator == 'gte':
                return actual >= expected
            elif operator == 'lte':
                return actual <= expected
            elif operator == 'eq':
                return str(actual).lower() == str(expected).lower()
            elif operator == 'contains':
                return str(expected).lower() in str(actual).lower()
        except (ValueError, TypeError):
            return False
        return False


class WorkflowTemplateStepViewSet(BaseRBACViewSet):
    queryset = WorkflowTemplateStep.objects.all()
    serializer_class = WorkflowTemplateStepSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['template']


class StepConditionViewSet(BaseRBACViewSet):
    queryset = StepCondition.objects.all()
    serializer_class = StepConditionSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['step']


# ─── Tag ViewSet ────────────────────────────────────────────────

class TagViewSet(BaseRBACViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace']
    search_fields = ['name']


# ─── Contract Template ViewSet ──────────────────────────────────

class ContractTemplateViewSet(BaseRBACViewSet):
    queryset = ContractTemplate.objects.all()
    serializer_class = ContractTemplateSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace', 'category', 'is_active']
    search_fields = ['name', 'description', 'category']

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user if self.request.user.is_authenticated else None)

    @action(detail=True, methods=['post'])
    def instantiate(self, request, pk=None):
        """Create a new contract from this template with variable substitution."""
        import re
        template = self.get_object()
        workspace_id = request.data.get('workspace')
        variables = request.data.get('variables', {})
        title = request.data.get('title', '')

        if not workspace_id:
            return Response({'error': 'workspace is required'}, status=status.HTTP_400_BAD_REQUEST)

        # Substitute variables in content_html
        content = template.content_html
        if content and variables:
            for var_name, var_value in variables.items():
                # Replace {{Variable_Name}} patterns
                content = re.sub(
                    r'\{\{\s*' + re.escape(var_name) + r'\s*\}\}',
                    str(var_value),
                    content
                )

        # Also substitute in JSON content if present
        content_json = template.content
        if content_json and variables and isinstance(content_json, dict):
            import json
            json_str = json.dumps(content_json)
            for var_name, var_value in variables.items():
                json_str = re.sub(
                    r'\{\{\s*' + re.escape(var_name) + r'\s*\}\}',
                    str(var_value).replace('"', '\\"'),
                    json_str
                )
            try:
                content_json = json.loads(json_str)
            except Exception:
                pass

        contract = Contract.objects.create(
            workspace_id=workspace_id,
            title=title or f"{template.name} - {timezone.now().strftime('%Y-%m-%d')}",
            category=template.category,
            content_html=content,
            owner=request.user if request.user.is_authenticated else None,
            status='draft',
        )

        AuditTrail.objects.create(
            contract=contract,
            user=request.user if request.user.is_authenticated else None,
            action=f"Contract created from template '{template.name}'",
            action_type='created',
            metadata={'template_id': str(template.id), 'variables': variables},
        )

        serializer = ContractSerializer(contract)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# ─── Clause Library ViewSet ─────────────────────────────────────

class ClauseLibraryViewSet(BaseRBACViewSet):
    queryset = ClauseLibrary.objects.all()
    serializer_class = ClauseLibrarySerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace', 'category', 'is_standard']
    search_fields = ['title', 'content', 'category']

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user if self.request.user.is_authenticated else None)


# ─── Comment ViewSet ────────────────────────────────────────────

class CommentViewSet(BaseRBACViewSet):
    queryset = Comment.objects.filter(parent__isnull=True)
    serializer_class = CommentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract']

    def perform_create(self, serializer):
        user = self.request.user
        comment = serializer.save(user=user)

        # Log audit trail
        AuditTrail.objects.create(
            contract=comment.contract,
            user=user,
            action=f"Comment added: {comment.content[:100]}",
            action_type='comment',
        )

        # Notify contract owner
        if comment.contract.owner and comment.contract.owner != user:
            create_notification(
                user=comment.contract.owner,
                notification_type='comment',
                title=f"New comment on '{comment.contract.title}'",
                message=comment.content[:200],
                contract=comment.contract,
            )


# ─── Amendment ViewSet ──────────────────────────────────────────

class AmendmentViewSet(BaseRBACViewSet):
    queryset = Amendment.objects.all()
    serializer_class = AmendmentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['original_contract']

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        amendment = serializer.save(created_by=user)

        AuditTrail.objects.create(
            contract=amendment.original_contract,
            user=user,
            action=f"Amendment created: {amendment.title or 'Untitled'}",
            action_type='amendment',
        )


# ─── Notification ViewSet ───────────────────────────────────────

class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save()
        return Response({'status': 'marked as read'})

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({'status': 'all marked as read'})

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({'count': count})


class NotificationPreferenceViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationPreferenceSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return NotificationPreference.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


# ─── Risk / Clause ViewSet ──────────────────────────────────────

class ContractClauseViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsViewerOrHigherRole]
    queryset = ContractClause.objects.all()
    serializer_class = ContractClauseSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'clause_type', 'risk_level']


# ─── Signature ViewSets ─────────────────────────────────────────

class SignatureRequestViewSet(BaseRBACViewSet):
    queryset = SignatureRequest.objects.all()
    serializer_class = SignatureRequestSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'status']

    @action(detail=False, methods=['post'])
    def send(self, request):
        """Create a signature request and individual signature records for each signer."""
        contract_id = request.data.get('contract')
        signer_ids = request.data.get('signer_ids', [])
        message = request.data.get('message', '')

        if not contract_id or not signer_ids:
            return Response({'error': 'contract and signer_ids are required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            contract = Contract.objects.get(id=contract_id)
        except Contract.DoesNotExist:
            return Response({'error': 'Contract not found'}, status=status.HTTP_404_NOT_FOUND)

        from django.contrib.auth import get_user_model
        User = get_user_model()

        sig_request = SignatureRequest.objects.create(
            contract=contract,
            requested_by=request.user,
            message=message,
        )

        for signer_id in signer_ids:
            try:
                signer = User.objects.get(id=signer_id)
                Signature.objects.create(
                    signature_request=sig_request,
                    signer=signer,
                )
                # Notify signer
                create_notification(
                    user=signer,
                    notification_type='signature_required',
                    title=f"Signature requested on '{contract.title}'",
                    message=message,
                    contract=contract,
                )
            except User.DoesNotExist:
                continue

        AuditTrail.objects.create(
            contract=contract,
            user=request.user,
            action=f"Signature request sent to {len(signer_ids)} signer(s)",
            action_type='signature',
        )

        serializer = SignatureRequestSerializer(sig_request)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class SignatureViewSet(BaseRBACViewSet):
    queryset = Signature.objects.all()
    serializer_class = SignatureSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['signature_request', 'signer', 'status']

    @action(detail=True, methods=['post'])
    def sign(self, request, pk=None):
        signature = self.get_object()
        if signature.signer != request.user:
            return Response({'error': 'You can only sign your own signature'}, status=status.HTTP_403_FORBIDDEN)

        signature.status = 'signed'
        signature.signed_name = request.data.get('signed_name', request.user.get_full_name() or request.user.username)
        signature.ip_address = request.META.get('REMOTE_ADDR')
        signature.signed_at = timezone.now()
        signature.save()

        # Check if all signatures are complete
        sig_request = signature.signature_request
        all_signed = all(s.status == 'signed' for s in sig_request.signatures.all())
        if all_signed:
            sig_request.status = 'completed'
            sig_request.completed_at = timezone.now()
            sig_request.save()

            # Auto-update contract to executed
            contract = sig_request.contract
            contract.status = 'executed'
            contract.save()

            AuditTrail.objects.create(
                contract=contract,
                user=request.user,
                action="All signatures collected - contract executed",
                action_type='signature',
            )

            # Notify requester
            create_notification(
                user=sig_request.requested_by,
                notification_type='signature_completed',
                title=f"All signatures collected on '{contract.title}'",
                contract=contract,
            )

        return Response({'status': 'signed'})

    @action(detail=True, methods=['post'])
    def decline(self, request, pk=None):
        signature = self.get_object()
        if signature.signer != request.user:
            return Response({'error': 'You can only decline your own signature'}, status=status.HTTP_403_FORBIDDEN)

        signature.status = 'declined'
        signature.save()

        sig_request = signature.signature_request
        sig_request.status = 'declined'
        sig_request.save()

        # Notify requester
        create_notification(
            user=sig_request.requested_by,
            notification_type='signature_completed',
            title=f"Signature declined on '{sig_request.contract.title}'",
            message=f"{request.user.username} declined to sign",
            contract=sig_request.contract,
        )

        return Response({'status': 'declined'})


# ─── Redline ViewSets ───────────────────────────────────────────

class RedlineSessionViewSet(BaseRBACViewSet):
    queryset = RedlineSession.objects.all()
    serializer_class = RedlineSessionSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'status']

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        session = serializer.save(created_by=user)

        AuditTrail.objects.create(
            contract=session.contract,
            user=user,
            action=f"Redline session started: {session.title or 'Untitled'}",
            action_type='updated',
        )

    @action(detail=True, methods=['post'])
    def accept_all(self, request, pk=None):
        """Accept all pending suggestions and apply them to the contract."""
        session = self.get_object()
        pending = session.suggestions.filter(status='pending')
        user = request.user if request.user.is_authenticated else None

        count = 0
        for suggestion in pending:
            suggestion.status = 'accepted'
            suggestion.resolved_by = user
            suggestion.resolved_at = timezone.now()
            suggestion.save()
            count += 1

        # Apply revised HTML to the contract
        if session.revised_html:
            session.contract.content_html = session.revised_html
            session.contract.save()

        session.status = 'resolved'
        session.save()

        return Response({'accepted': count})

    @action(detail=True, methods=['post'])
    def reject_all(self, request, pk=None):
        """Reject all pending suggestions."""
        session = self.get_object()
        user = request.user if request.user.is_authenticated else None

        count = session.suggestions.filter(status='pending').update(
            status='rejected',
            resolved_by=user,
            resolved_at=timezone.now(),
        )

        session.status = 'resolved'
        session.save()

        return Response({'rejected': count})


class RedlineSuggestionViewSet(BaseRBACViewSet):
    queryset = RedlineSuggestion.objects.all()
    serializer_class = RedlineSuggestionSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['session', 'status', 'suggestion_type']

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        serializer.save(suggested_by=user)

    @action(detail=True, methods=['post'])
    def accept(self, request, pk=None):
        suggestion = self.get_object()
        suggestion.status = 'accepted'
        suggestion.resolved_by = request.user if request.user.is_authenticated else None
        suggestion.resolved_at = timezone.now()
        suggestion.save()
        return Response({'status': 'accepted'})

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        suggestion = self.get_object()
        suggestion.status = 'rejected'
        suggestion.resolved_by = request.user if request.user.is_authenticated else None
        suggestion.resolved_at = timezone.now()
        suggestion.save()
        return Response({'status': 'rejected'})


# ─── Contract Sharing / External Portal ─────────────────────────

class ContractShareViewSet(BaseRBACViewSet):
    queryset = ContractShare.objects.all()
    serializer_class = ContractShareSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'is_active']

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        share = serializer.save(shared_by=user)

        # Notify via email
        from .notification_utils import create_notification
        if share.contract.owner:
            create_notification(
                user=share.contract.owner,
                notification_type='status_change',
                title=f"Contract '{share.contract.title}' shared with {share.email}",
                contract=share.contract,
            )

        AuditTrail.objects.create(
            contract=share.contract,
            user=user,
            action=f"Contract shared with {share.email} ({share.permission})",
            action_type='updated',
        )

    @action(detail=True, methods=['post'])
    def revoke(self, request, pk=None):
        share = self.get_object()
        share.is_active = False
        share.save()
        return Response({'status': 'Share link revoked'})


class SharedContractView(viewsets.ViewSet):
    """Public endpoint for external parties accessing shared contracts via token."""
    permission_classes = [AllowAny]

    def retrieve(self, request, pk=None):
        """Access a shared contract via token."""
        try:
            share = ContractShare.objects.select_related('contract').get(token=pk)
        except ContractShare.DoesNotExist:
            return Response({'error': 'Invalid or expired share link'}, status=status.HTTP_404_NOT_FOUND)

        if not share.is_active:
            return Response({'error': 'This share link has been revoked'}, status=status.HTTP_403_FORBIDDEN)

        if share.is_expired:
            return Response({'error': 'This share link has expired'}, status=status.HTTP_403_FORBIDDEN)

        # Update access tracking
        share.last_accessed_at = timezone.now()
        share.access_count = (share.access_count or 0) + 1
        share.save(update_fields=['last_accessed_at', 'access_count'])

        contract = share.contract
        serializer = SharedContractSerializer(contract)

        # Include external comments
        external_comments = ExternalComment.objects.filter(
            contract=contract, share=share, parent__isnull=True
        )
        comments_data = ExternalCommentSerializer(external_comments, many=True).data

        return Response({
            'contract': serializer.data,
            'permission': share.permission,
            'share_id': str(share.id),
            'comments': comments_data,
        })

    @action(detail=True, methods=['post'])
    def comment(self, request, pk=None):
        """Post a comment as an external party."""
        try:
            share = ContractShare.objects.get(token=pk, is_active=True)
        except ContractShare.DoesNotExist:
            return Response({'error': 'Invalid share link'}, status=status.HTTP_404_NOT_FOUND)

        if share.is_expired:
            return Response({'error': 'Share link expired'}, status=status.HTTP_403_FORBIDDEN)

        if share.permission not in ('comment', 'negotiate'):
            return Response({'error': 'You do not have permission to comment'}, status=status.HTTP_403_FORBIDDEN)

        content = request.data.get('content', '')
        if not content.strip():
            return Response({'error': 'Comment content is required'}, status=status.HTTP_400_BAD_REQUEST)

        comment = ExternalComment.objects.create(
            share=share,
            contract=share.contract,
            author_name=share.name or share.email,
            author_email=share.email,
            content=content,
            parent_id=request.data.get('parent'),
        )

        AuditTrail.objects.create(
            contract=share.contract,
            user=None,
            action=f"External comment by {comment.author_name}: {content[:100]}",
            action_type='comment',
            metadata={'external': True, 'share_id': str(share.id)},
        )

        # Notify contract owner
        if share.contract.owner:
            from .notification_utils import create_notification
            create_notification(
                user=share.contract.owner,
                notification_type='comment',
                title=f"External comment on '{share.contract.title}' from {comment.author_name}",
                message=content[:200],
                contract=share.contract,
            )

        serializer = ExternalCommentSerializer(comment)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# ─── Intake Form ViewSets ───────────────────────────────────────

class IntakeFormViewSet(BaseRBACViewSet):
    queryset = IntakeForm.objects.all()
    serializer_class = IntakeFormSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace', 'is_active']
    search_fields = ['name', 'description']

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user if self.request.user.is_authenticated else None)


class IntakeSubmissionViewSet(BaseRBACViewSet):
    queryset = IntakeSubmission.objects.all()
    serializer_class = IntakeSubmissionSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['form', 'status', 'submitted_by']

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        submission = serializer.save(submitted_by=user)

        # Auto-create contract from submission
        form = submission.form
        data = submission.data or {}

        title = data.get('title') or data.get('contract_title') or f"{form.name} Request - {timezone.now().strftime('%Y-%m-%d')}"

        contract_data = {
            'workspace': form.workspace,
            'title': title,
            'category': form.default_category or '',
            'owner': user,
            'status': 'draft',
        }

        # Map common fields from submission data
        if 'value' in data or 'contract_value' in data:
            try:
                contract_data['value'] = float(data.get('value') or data.get('contract_value', 0))
            except (ValueError, TypeError):
                pass
        if 'effective_date' in data:
            contract_data['effective_date'] = data['effective_date'] or None
        if 'expiration_date' in data:
            contract_data['expiration_date'] = data['expiration_date'] or None

        contract = Contract.objects.create(**contract_data)
        submission.contract = contract
        submission.status = 'in_review'
        submission.save()

        # Auto-instantiate workflow template if linked
        if form.workflow_template:
            workflow = ApprovalWorkflow.objects.create(contract=contract)
            for tmpl_step in form.workflow_template.steps.all():
                WorkflowStep.objects.create(
                    workflow=workflow,
                    approver=user,
                    role_required=tmpl_step.approver_role,
                    sequence=tmpl_step.sequence,
                    status='pending',
                )

        AuditTrail.objects.create(
            contract=contract,
            user=user,
            action=f"Contract created via intake form '{form.name}'",
            action_type='created',
            metadata={'intake_form_id': str(form.id), 'submission_id': str(submission.id)},
        )

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        submission = self.get_object()
        submission.status = 'approved'
        submission.save()
        return Response({'status': 'approved'})

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        submission = self.get_object()
        submission.status = 'rejected'
        submission.notes = request.data.get('notes', '')
        submission.save()
        return Response({'status': 'rejected'})


# ─── Custom Fields ViewSets ─────────────────────────────────────

class CustomFieldDefinitionViewSet(BaseRBACViewSet):
    queryset = CustomFieldDefinition.objects.all()
    serializer_class = CustomFieldDefinitionSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace', 'is_active', 'field_type']
    search_fields = ['name', 'label']


class CustomFieldValueViewSet(BaseRBACViewSet):
    queryset = CustomFieldValue.objects.all()
    serializer_class = CustomFieldValueSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'field_definition']

    @action(detail=False, methods=['post'])
    def bulk_set(self, request):
        """Set multiple custom field values for a contract at once."""
        contract_id = request.data.get('contract')
        fields = request.data.get('fields', {})  # {field_definition_id: value}

        if not contract_id or not fields:
            return Response({'error': 'contract and fields are required'}, status=status.HTTP_400_BAD_REQUEST)

        results = []
        for field_def_id, value in fields.items():
            obj, created = CustomFieldValue.objects.update_or_create(
                contract_id=contract_id,
                field_definition_id=field_def_id,
                defaults={'value': str(value)},
            )
            results.append({'field': field_def_id, 'value': str(value), 'created': created})

        return Response({'updated': results})


# ─── Playbook ViewSets ──────────────────────────────────────────

class PlaybookViewSet(BaseRBACViewSet):
    queryset = Playbook.objects.all()
    serializer_class = PlaybookSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace', 'contract_category', 'is_active']
    search_fields = ['name', 'description']

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user if self.request.user.is_authenticated else None)

    @action(detail=False, methods=['get'])
    def for_clause(self, request):
        """Get playbook entries for a specific clause type."""
        clause_type = request.query_params.get('clause_type', '')
        category = request.query_params.get('category', '')
        if not clause_type:
            return Response({'error': 'clause_type is required'}, status=status.HTTP_400_BAD_REQUEST)

        qs = PlaybookEntry.objects.filter(clause_type=clause_type)
        if category:
            qs = qs.filter(playbook__contract_category=category)
        qs = qs.filter(playbook__is_active=True)

        serializer = PlaybookEntrySerializer(qs, many=True)
        return Response(serializer.data)


class PlaybookEntryViewSet(BaseRBACViewSet):
    queryset = PlaybookEntry.objects.all()
    serializer_class = PlaybookEntrySerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['playbook', 'clause_type', 'position']


# ─── Bulk Import ────────────────────────────────────────────────

class BulkImportView(viewsets.ViewSet):
    """Bulk import contracts from uploaded files."""
    permission_classes = [IsAuthenticated, IsCreatorOrAdminRole]

    @action(detail=False, methods=['post'])
    def upload(self, request):
        """Import multiple contracts from uploaded files. Each file becomes a contract with a document."""
        files = request.FILES.getlist('files')
        workspace_id = request.data.get('workspace')
        category = request.data.get('category', '')

        if not files:
            return Response({'error': 'No files provided'}, status=status.HTTP_400_BAD_REQUEST)
        if not workspace_id:
            return Response({'error': 'workspace is required'}, status=status.HTTP_400_BAD_REQUEST)

        from .extraction import extract_text_from_file

        created = []
        errors = []
        user = request.user if request.user.is_authenticated else None

        for f in files:
            try:
                # Create contract from filename
                name = f.name.rsplit('.', 1)[0].replace('_', ' ').replace('-', ' ')
                contract = Contract.objects.create(
                    workspace_id=workspace_id,
                    title=name,
                    category=category,
                    owner=user,
                    status='draft',
                )

                # Create document
                doc = Document.objects.create(
                    contract=contract,
                    file=f,
                    filename=f.name,
                    uploaded_by=user,
                )

                # Extract text
                try:
                    text = extract_text_from_file(doc.file)
                    if text:
                        doc.extracted_text = text
                        doc.save()
                except Exception:
                    pass

                # Trigger AI processing
                from .tasks import extract_contract_details_task
                extract_contract_details_task.delay(str(contract.id))

                AuditTrail.objects.create(
                    contract=contract,
                    user=user,
                    action=f"Contract bulk imported from '{f.name}'",
                    action_type='created',
                )

                created.append({'id': str(contract.id), 'title': name, 'filename': f.name})
            except Exception as e:
                errors.append({'filename': f.name, 'error': str(e)})

        return Response({
            'created': len(created),
            'errors': len(errors),
            'contracts': created,
            'error_details': errors,
        }, status=status.HTTP_201_CREATED)


# ─── Contract Access Controls ───────────────────────────────────

class ContractAccessViewSet(BaseRBACViewSet):
    queryset = ContractAccess.objects.all()
    serializer_class = ContractAccessSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['contract', 'user', 'permission']

    def perform_create(self, serializer):
        serializer.save(granted_by=self.request.user if self.request.user.is_authenticated else None)


# ─── Webhook ViewSets ───────────────────────────────────────────

class WebhookViewSet(BaseRBACViewSet):
    queryset = Webhook.objects.all()
    serializer_class = WebhookSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['workspace', 'is_active']
    search_fields = ['name', 'url']

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user if self.request.user.is_authenticated else None)

    @action(detail=True, methods=['post'])
    def test(self, request, pk=None):
        """Send a test webhook event."""
        webhook = self.get_object()
        from .webhook_utils import dispatch_webhook
        dispatch_webhook(
            event='test',
            payload={'message': 'Test webhook from ES-CLM', 'webhook_id': str(webhook.id)},
            workspace=webhook.workspace,
        )
        return Response({'status': 'Test webhook sent'})


class WebhookDeliveryViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsAdminRole]
    queryset = WebhookDelivery.objects.all()
    serializer_class = WebhookDeliverySerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['webhook', 'event', 'success']


# ─── Batch Document Generation ──────────────────────────────────

class BatchGenerateView(viewsets.ViewSet):
    """Generate multiple contracts from a template with different variable sets."""
    permission_classes = [IsAuthenticated, IsCreatorOrAdminRole]

    @action(detail=False, methods=['post'])
    def generate(self, request):
        """
        Accept a template ID and a list of variable sets.
        Creates one contract per variable set.
        Body: { template_id: str, workspace: str, entries: [{title: str, variables: {}}] }
        """
        import re
        template_id = request.data.get('template_id')
        workspace_id = request.data.get('workspace')
        entries = request.data.get('entries', [])

        if not template_id or not workspace_id or not entries:
            return Response(
                {'error': 'template_id, workspace, and entries are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            from .template_models import ContractTemplate
            template = ContractTemplate.objects.get(id=template_id)
        except Exception:
            return Response({'error': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user if request.user.is_authenticated else None
        created = []
        errors = []

        for i, entry in enumerate(entries):
            try:
                variables = entry.get('variables', {})
                title = entry.get('title', f"{template.name} - #{i+1}")

                content = template.content_html
                if content and variables:
                    for var_name, var_value in variables.items():
                        content = re.sub(
                            r'\{\{\s*' + re.escape(var_name) + r'\s*\}\}',
                            str(var_value),
                            content
                        )

                contract = Contract.objects.create(
                    workspace_id=workspace_id,
                    title=title,
                    category=template.category,
                    content_html=content,
                    owner=user,
                    status='draft',
                )

                AuditTrail.objects.create(
                    contract=contract,
                    user=user,
                    action=f"Batch generated from template '{template.name}'",
                    action_type='created',
                )

                created.append({'id': str(contract.id), 'title': title})
            except Exception as e:
                errors.append({'index': i, 'title': entry.get('title', ''), 'error': str(e)})

        return Response({
            'created': len(created),
            'errors': len(errors),
            'contracts': created,
            'error_details': errors,
        }, status=status.HTTP_201_CREATED)
