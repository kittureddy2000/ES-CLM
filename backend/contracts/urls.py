from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ContractViewSet, DocumentViewSet, ApprovalWorkflowViewSet,
    WorkflowStepViewSet, AuditTrailViewSet, ObligationViewSet,
    ReminderViewSet, WorkflowTemplateViewSet, WorkflowTemplateStepViewSet,
    StepConditionViewSet, TagViewSet, ContractTemplateViewSet,
    ClauseLibraryViewSet, CommentViewSet, AmendmentViewSet,
    NotificationViewSet, NotificationPreferenceViewSet,
    ContractClauseViewSet, SignatureRequestViewSet, SignatureViewSet,
    RedlineSessionViewSet, RedlineSuggestionViewSet,
    ContractShareViewSet, SharedContractView,
    IntakeFormViewSet, IntakeSubmissionViewSet,
    CustomFieldDefinitionViewSet, CustomFieldValueViewSet,
    PlaybookViewSet, PlaybookEntryViewSet, BulkImportView,
    ContractAccessViewSet, WebhookViewSet, WebhookDeliveryViewSet, BatchGenerateView,
)

router = DefaultRouter()
router.register(r'contracts', ContractViewSet)
router.register(r'documents', DocumentViewSet)
router.register(r'workflows', ApprovalWorkflowViewSet)
router.register(r'workflow-steps', WorkflowStepViewSet)
router.register(r'audit-trails', AuditTrailViewSet)
router.register(r'obligations', ObligationViewSet)
router.register(r'reminders', ReminderViewSet)
router.register(r'workflow-templates', WorkflowTemplateViewSet)
router.register(r'workflow-template-steps', WorkflowTemplateStepViewSet)
router.register(r'step-conditions', StepConditionViewSet)
router.register(r'tags', TagViewSet)
router.register(r'contract-templates', ContractTemplateViewSet)
router.register(r'clauses', ClauseLibraryViewSet)
router.register(r'comments', CommentViewSet)
router.register(r'amendments', AmendmentViewSet)
router.register(r'notifications', NotificationViewSet, basename='notification')
router.register(r'notification-preferences', NotificationPreferenceViewSet, basename='notification-preference')
router.register(r'contract-clauses', ContractClauseViewSet)
router.register(r'signature-requests', SignatureRequestViewSet)
router.register(r'signatures', SignatureViewSet)
router.register(r'redline-sessions', RedlineSessionViewSet)
router.register(r'redline-suggestions', RedlineSuggestionViewSet)
router.register(r'contract-shares', ContractShareViewSet)
router.register(r'shared', SharedContractView, basename='shared')
router.register(r'intake-forms', IntakeFormViewSet)
router.register(r'intake-submissions', IntakeSubmissionViewSet)
router.register(r'custom-field-definitions', CustomFieldDefinitionViewSet)
router.register(r'custom-field-values', CustomFieldValueViewSet)
router.register(r'playbooks', PlaybookViewSet)
router.register(r'playbook-entries', PlaybookEntryViewSet)
router.register(r'bulk-import', BulkImportView, basename='bulk-import')
router.register(r'contract-access', ContractAccessViewSet)
router.register(r'webhooks', WebhookViewSet)
router.register(r'webhook-deliveries', WebhookDeliveryViewSet)
router.register(r'batch-generate', BatchGenerateView, basename='batch-generate')

urlpatterns = [
    path('', include(router.urls)),
]
