from django.db import models
from django.conf import settings
from core.models import Workspace
import uuid


class CustomFieldDefinition(models.Model):
    """Defines a custom metadata field that can be added to contracts."""
    FIELD_TYPES = [
        ('text', 'Text'),
        ('number', 'Number'),
        ('date', 'Date'),
        ('boolean', 'Yes/No'),
        ('select', 'Dropdown'),
        ('multiselect', 'Multi-Select'),
        ('url', 'URL'),
        ('email', 'Email'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='custom_fields')
    name = models.CharField(max_length=255)
    label = models.CharField(max_length=255)
    field_type = models.CharField(max_length=50, choices=FIELD_TYPES, default='text')
    description = models.TextField(blank=True, default='')
    is_required = models.BooleanField(default=False)
    options = models.JSONField(default=list, blank=True, help_text='Options for select/multiselect fields')
    display_order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['display_order', 'name']
        unique_together = ['workspace', 'name']

    def __str__(self):
        return f"{self.label} ({self.field_type})"


class CustomFieldValue(models.Model):
    """Stores a custom field value for a specific contract."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey('contracts.Contract', on_delete=models.CASCADE, related_name='custom_field_values')
    field_definition = models.ForeignKey(CustomFieldDefinition, on_delete=models.CASCADE, related_name='values')
    value = models.TextField(blank=True, default='')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ['contract', 'field_definition']

    def __str__(self):
        return f"{self.field_definition.label}: {self.value}"
