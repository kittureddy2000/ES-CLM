from django.db import models
from django.conf import settings
from core.models import Workspace
import uuid


class Tag(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='tags')
    name = models.CharField(max_length=100)
    color = models.CharField(max_length=7, default='#3b82f6')

    class Meta:
        unique_together = ['workspace', 'name']
        ordering = ['name']

    def __str__(self):
        return self.name
