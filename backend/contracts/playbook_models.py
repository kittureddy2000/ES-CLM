from django.db import models
from django.conf import settings
from core.models import Workspace
import uuid


class Playbook(models.Model):
    """A negotiation playbook containing guidance for contract negotiation."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='playbooks')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    contract_category = models.CharField(max_length=100, blank=True, default='',
        help_text='Category of contracts this playbook applies to')
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class PlaybookEntry(models.Model):
    """An individual entry in a playbook for a specific clause type."""
    POSITION_CHOICES = [
        ('preferred', 'Preferred Position'),
        ('acceptable', 'Acceptable Alternative'),
        ('fallback', 'Fallback Position'),
        ('walk_away', 'Walk Away'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    playbook = models.ForeignKey(Playbook, on_delete=models.CASCADE, related_name='entries')
    clause_type = models.CharField(max_length=100, help_text='e.g. indemnification, termination, ip_rights')
    title = models.CharField(max_length=255)
    position = models.CharField(max_length=50, choices=POSITION_CHOICES, default='preferred')
    guidance = models.TextField(help_text='Negotiation guidance text')
    sample_language = models.TextField(blank=True, default='', help_text='Sample clause language for this position')
    display_order = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['clause_type', 'display_order']

    def __str__(self):
        return f"{self.clause_type} - {self.position}: {self.title}"
