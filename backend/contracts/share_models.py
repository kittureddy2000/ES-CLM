from django.db import models
from django.conf import settings
import uuid
import secrets


def generate_share_token():
    return secrets.token_urlsafe(32)


class ContractShare(models.Model):
    PERMISSION_CHOICES = [
        ('view', 'View Only'),
        ('comment', 'View & Comment'),
        ('negotiate', 'View, Comment & Suggest Changes'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey('contracts.Contract', on_delete=models.CASCADE, related_name='shares')
    token = models.CharField(max_length=64, unique=True, default=generate_share_token)
    email = models.EmailField(help_text='Email of the external recipient')
    name = models.CharField(max_length=255, blank=True, default='')
    organization_name = models.CharField(max_length=255, blank=True, default='')
    permission = models.CharField(max_length=50, choices=PERMISSION_CHOICES, default='view')
    is_active = models.BooleanField(default=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    shared_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    last_accessed_at = models.DateTimeField(null=True, blank=True)
    access_count = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Share of {self.contract} to {self.email}"

    @property
    def is_expired(self):
        if not self.expires_at:
            return False
        from django.utils import timezone
        return timezone.now() > self.expires_at


class ExternalComment(models.Model):
    """Comment from an external party via a share link."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    share = models.ForeignKey(ContractShare, on_delete=models.CASCADE, related_name='external_comments')
    contract = models.ForeignKey('contracts.Contract', on_delete=models.CASCADE, related_name='external_comments')
    author_name = models.CharField(max_length=255)
    author_email = models.EmailField()
    content = models.TextField()
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='replies')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"External comment by {self.author_name}"
