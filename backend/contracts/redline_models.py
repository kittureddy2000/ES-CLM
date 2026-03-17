from django.db import models
from django.conf import settings
import uuid


class RedlineSession(models.Model):
    """A redlining session on a contract, tracking all suggested changes."""
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('resolved', 'Resolved'),
        ('archived', 'Archived'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey('contracts.Contract', on_delete=models.CASCADE, related_name='redline_sessions')
    title = models.CharField(max_length=255, blank=True, default='')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='active')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    original_html = models.TextField(blank=True, default='')
    revised_html = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Redline on {self.contract}: {self.title}"


class RedlineSuggestion(models.Model):
    """An individual change suggestion within a redline session."""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('rejected', 'Rejected'),
    ]
    TYPE_CHOICES = [
        ('insertion', 'Insertion'),
        ('deletion', 'Deletion'),
        ('replacement', 'Replacement'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.ForeignKey(RedlineSession, on_delete=models.CASCADE, related_name='suggestions')
    suggestion_type = models.CharField(max_length=50, choices=TYPE_CHOICES)
    original_text = models.TextField(blank=True, default='')
    suggested_text = models.TextField(blank=True, default='')
    comment = models.TextField(blank=True, default='')
    position = models.IntegerField(default=0, help_text='Character offset in the document')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='pending')
    suggested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='redline_suggestions')
    resolved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='resolved_suggestions')
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['position', 'created_at']

    def __str__(self):
        return f"{self.suggestion_type}: {self.original_text[:50]} → {self.suggested_text[:50]}"
