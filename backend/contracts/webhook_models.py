from django.db import models
from django.conf import settings
from core.models import Workspace
import uuid


class Webhook(models.Model):
    """Webhook configuration for sending events to external systems."""
    EVENT_CHOICES = [
        ('contract.created', 'Contract Created'),
        ('contract.updated', 'Contract Updated'),
        ('contract.status_changed', 'Contract Status Changed'),
        ('contract.executed', 'Contract Executed'),
        ('document.uploaded', 'Document Uploaded'),
        ('approval.completed', 'Approval Completed'),
        ('approval.rejected', 'Approval Rejected'),
        ('signature.completed', 'Signature Completed'),
        ('comment.created', 'Comment Created'),
        ('obligation.due', 'Obligation Due'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='webhooks')
    name = models.CharField(max_length=255)
    url = models.URLField(max_length=500)
    secret = models.CharField(max_length=255, blank=True, default='', help_text='HMAC secret for payload signing')
    events = models.JSONField(default=list, help_text='List of event types to trigger on')
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} → {self.url}"


class WebhookDelivery(models.Model):
    """Log of webhook delivery attempts."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    webhook = models.ForeignKey(Webhook, on_delete=models.CASCADE, related_name='deliveries')
    event = models.CharField(max_length=100)
    payload = models.JSONField(default=dict)
    response_status = models.IntegerField(null=True, blank=True)
    response_body = models.TextField(blank=True, default='')
    success = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
