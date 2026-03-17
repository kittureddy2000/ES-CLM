from django.db import models
from django.conf import settings
from core.models import Workspace, Organization
import uuid
from pgvector.django import VectorField


class Contract(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('review', 'In Review'),
        ('approved', 'Approved'),
        ('executed', 'Executed'),
        ('archived', 'Archived')
    ]

    CATEGORY_CHOICES = [
        ('nda', 'Non-Disclosure Agreement'),
        ('msa', 'Master Services Agreement'),
        ('sow', 'Statement of Work'),
        ('employment', 'Employment Agreement'),
        ('vendor', 'Vendor Agreement'),
        ('lease', 'Lease Agreement'),
        ('licensing', 'Licensing Agreement'),
        ('partnership', 'Partnership Agreement'),
        ('other', 'Other'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='contracts')
    title = models.CharField(max_length=255)
    organization = models.ForeignKey(Organization, on_delete=models.SET_NULL, null=True, blank=True, related_name='contracts')
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='owned_contracts')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='draft')
    category = models.CharField(max_length=100, choices=CATEGORY_CHOICES, blank=True, default='')
    value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    effective_date = models.DateField(null=True, blank=True)
    expiration_date = models.DateField(null=True, blank=True)

    # Tags
    tags = models.ManyToManyField('contracts.Tag', blank=True, related_name='contracts')

    # Renewal fields
    renewal_date = models.DateField(null=True, blank=True)
    auto_renew = models.BooleanField(default=False)
    renewal_notice_days = models.IntegerField(null=True, blank=True)
    parent_contract = models.ForeignKey(
        'self', on_delete=models.SET_NULL, null=True, blank=True, related_name='child_contracts'
    )

    # AI Search fields
    summary = models.TextField(blank=True, null=True)
    embedding = VectorField(dimensions=768, null=True, blank=True)

    # AI Risk fields
    risk_score = models.IntegerField(null=True, blank=True)
    risk_summary = models.TextField(blank=True, null=True)

    # Contract content (for template-based contracts)
    content_html = models.TextField(blank=True, default='')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


class Document(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey(Contract, on_delete=models.CASCADE, related_name='documents')
    file = models.FileField(upload_to='contracts/documents/%Y/%m/%d/')
    filename = models.CharField(max_length=255)
    version = models.IntegerField(default=1)
    content_hash = models.CharField(max_length=64, blank=True, default='')

    # AI Extraction
    extracted_text = models.TextField(blank=True, null=True)
    embedding = VectorField(dimensions=768, null=True, blank=True)

    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.filename} (v{self.version})"


# Import all related models so Django picks them up
from .workflow_models import ApprovalWorkflow, WorkflowStep, AuditTrail
from .obligation_models import Obligation, Reminder
from .workflow_template_models import WorkflowTemplate, WorkflowTemplateStep, StepCondition
from .tag_models import Tag
from .template_models import ContractTemplate, ClauseLibrary
from .comment_models import Comment
from .amendment_models import Amendment
from .notification_models import Notification, NotificationPreference
from .risk_models import ContractClause
from .signature_models import SignatureRequest, Signature
from .redline_models import RedlineSession, RedlineSuggestion
from .share_models import ContractShare, ExternalComment
from .intake_models import IntakeForm, IntakeSubmission
from .custom_field_models import CustomFieldDefinition, CustomFieldValue
from .playbook_models import Playbook, PlaybookEntry
from .access_models import ContractAccess
from .webhook_models import Webhook, WebhookDelivery
