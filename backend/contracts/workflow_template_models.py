from django.db import models
import uuid


class WorkflowTemplate(models.Model):
    """A reusable, named workflow template that can be applied to contracts."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return self.name


class WorkflowTemplateStep(models.Model):
    """A step within a workflow template."""
    STEP_TYPE_CHOICES = [
        ('approval', 'Approval'),
        ('review', 'Review'),
        ('signature', 'Signature'),
    ]
    APPROVER_ROLE_CHOICES = [
        ('legal', 'Legal'),
        ('finance', 'Finance'),
        ('executive', 'Executive'),
        ('admin', 'Admin'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    template = models.ForeignKey(WorkflowTemplate, on_delete=models.CASCADE, related_name='steps')
    name = models.CharField(max_length=255)
    step_type = models.CharField(max_length=50, choices=STEP_TYPE_CHOICES, default='approval')
    approver_role = models.CharField(max_length=50, choices=APPROVER_ROLE_CHOICES, default='legal')
    sequence = models.IntegerField(default=1)
    is_parallel = models.BooleanField(default=False, help_text='If true, runs concurrently with other parallel steps at the same sequence number.')
    is_conditional = models.BooleanField(default=False, help_text='If true, this step has conditions that must be met to activate.')
    sla_hours = models.IntegerField(null=True, blank=True, help_text='SLA deadline in hours for this step')
    escalation_role = models.CharField(max_length=50, blank=True, default='', help_text='Role to escalate to if SLA is breached')

    class Meta:
        ordering = ['sequence']

    def __str__(self):
        return f"{self.template.name} → Step {self.sequence}: {self.name}"


class StepCondition(models.Model):
    """A condition that determines whether a workflow step should be activated."""
    FIELD_CHOICES = [
        ('contract_value', 'Contract Value'),
        ('contract_status', 'Contract Status'),
        ('document_count', 'Document Count'),
    ]
    OPERATOR_CHOICES = [
        ('gt', 'Greater Than'),
        ('lt', 'Less Than'),
        ('eq', 'Equal To'),
        ('gte', 'Greater Than or Equal'),
        ('lte', 'Less Than or Equal'),
        ('contains', 'Contains'),
    ]
    LOGIC_CHOICES = [
        ('AND', 'AND'),
        ('OR', 'OR'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    step = models.ForeignKey(WorkflowTemplateStep, on_delete=models.CASCADE, related_name='conditions')
    field = models.CharField(max_length=100, choices=FIELD_CHOICES)
    operator = models.CharField(max_length=20, choices=OPERATOR_CHOICES)
    value = models.CharField(max_length=255)
    logic_group = models.CharField(max_length=10, choices=LOGIC_CHOICES, default='AND')

    def __str__(self):
        return f"{self.field} {self.operator} {self.value}"
