from django.db import models
from django.conf import settings
import uuid


class Amendment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    original_contract = models.ForeignKey(
        'contracts.Contract', on_delete=models.CASCADE, related_name='amendments'
    )
    amended_contract = models.ForeignKey(
        'contracts.Contract', on_delete=models.CASCADE,
        related_name='amendment_source', null=True, blank=True
    )
    title = models.CharField(max_length=255, blank=True, default='')
    reason = models.TextField(blank=True, default='')
    effective_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Amendment to {self.original_contract}"
