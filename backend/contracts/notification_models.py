from django.db import models
from django.conf import settings
import uuid


class Notification(models.Model):
    TYPE_CHOICES = [
        ('approval_required', 'Approval Required'),
        ('approval_completed', 'Approval Completed'),
        ('comment', 'New Comment'),
        ('document_uploaded', 'Document Uploaded'),
        ('contract_expiring', 'Contract Expiring'),
        ('obligation_due', 'Obligation Due'),
        ('renewal_upcoming', 'Renewal Upcoming'),
        ('risk_alert', 'Risk Alert'),
        ('status_change', 'Status Change'),
        ('signature_required', 'Signature Required'),
        ('signature_completed', 'Signature Completed'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=50, choices=TYPE_CHOICES)
    title = models.CharField(max_length=255)
    message = models.TextField(blank=True, default='')
    is_read = models.BooleanField(default=False)
    link = models.CharField(max_length=500, blank=True, default='')
    contract = models.ForeignKey(
        'contracts.Contract', on_delete=models.CASCADE, null=True, blank=True, related_name='notifications'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.notification_type}: {self.title}"


class NotificationPreference(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notification_preferences'
    )
    email_on_approval = models.BooleanField(default=True)
    email_on_comment = models.BooleanField(default=True)
    email_on_expiry = models.BooleanField(default=True)
    email_on_obligation = models.BooleanField(default=True)

    def __str__(self):
        return f"Preferences for {self.user}"
