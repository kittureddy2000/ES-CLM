from django.db import models
from django.conf import settings
import uuid


class ContractAccess(models.Model):
    """Fine-grained per-contract access control beyond role-based."""
    PERMISSION_CHOICES = [
        ('view', 'View'),
        ('edit', 'Edit'),
        ('manage', 'Full Access'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey('contracts.Contract', on_delete=models.CASCADE, related_name='access_controls')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='contract_access')
    permission = models.CharField(max_length=50, choices=PERMISSION_CHOICES, default='view')
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='access_grants'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['contract', 'user']
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user} → {self.contract} ({self.permission})"
