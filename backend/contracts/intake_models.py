from django.db import models
from django.conf import settings
from core.models import Workspace
import uuid


class IntakeForm(models.Model):
    """A configurable intake form that business users fill out to request contracts."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='intake_forms')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    # JSON Schema defining the form fields
    # e.g. [{"name": "vendor_name", "label": "Vendor Name", "type": "text", "required": true},
    #       {"name": "contract_value", "label": "Contract Value", "type": "number", "required": true},
    #       {"name": "urgency", "label": "Urgency", "type": "select", "options": ["low", "medium", "high"], "required": true}]
    fields = models.JSONField(default=list)
    # Optionally link to a contract template for auto-population
    contract_template = models.ForeignKey(
        'contracts.ContractTemplate', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='intake_forms'
    )
    # Optionally link to a workflow template for auto-routing
    workflow_template = models.ForeignKey(
        'contracts.WorkflowTemplate', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='intake_forms'
    )
    default_category = models.CharField(max_length=100, blank=True, default='')
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return self.name


class IntakeSubmission(models.Model):
    """A submission of an intake form, which can auto-create a contract."""
    STATUS_CHOICES = [
        ('submitted', 'Submitted'),
        ('in_review', 'In Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('completed', 'Completed'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    form = models.ForeignKey(IntakeForm, on_delete=models.CASCADE, related_name='submissions')
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    data = models.JSONField(default=dict)
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='submitted')
    # The contract created from this submission (if any)
    contract = models.ForeignKey(
        'contracts.Contract', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='intake_submission'
    )
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Submission for {self.form.name} by {self.submitted_by}"
