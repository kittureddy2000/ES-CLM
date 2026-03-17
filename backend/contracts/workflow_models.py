from django.db import models
from django.conf import settings
from contracts.models import Contract
import uuid

class ApprovalWorkflow(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.OneToOneField(Contract, on_delete=models.CASCADE, related_name='approval_workflow')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

class WorkflowStep(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workflow = models.ForeignKey(ApprovalWorkflow, on_delete=models.CASCADE, related_name='steps')
    approver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    role_required = models.CharField(max_length=50, blank=True, null=True)
    status = models.CharField(max_length=50, choices=[
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected')
    ], default='pending')
    comments = models.TextField(blank=True, null=True)
    sequence = models.IntegerField(default=1)
    action_taken_at = models.DateTimeField(null=True, blank=True)
    sla_deadline = models.DateTimeField(null=True, blank=True, help_text='Deadline for this step based on SLA')

    class Meta:
        ordering = ['sequence']

    @property
    def is_sla_breached(self):
        if not self.sla_deadline or self.status != 'pending':
            return False
        from django.utils import timezone
        return timezone.now() > self.sla_deadline

class AuditTrail(models.Model):
    ACTION_TYPE_CHOICES = [
        ('created', 'Created'),
        ('updated', 'Updated'),
        ('status_change', 'Status Change'),
        ('comment', 'Comment'),
        ('document_upload', 'Document Upload'),
        ('approval', 'Approval'),
        ('rejection', 'Rejection'),
        ('signature', 'Signature'),
        ('amendment', 'Amendment'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey(Contract, on_delete=models.CASCADE, related_name='audit_trails')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    action = models.CharField(max_length=255)
    action_type = models.CharField(max_length=50, choices=ACTION_TYPE_CHOICES, default='updated')
    metadata = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']
