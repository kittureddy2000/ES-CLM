from django.db import models
from django.conf import settings
from core.models import Workspace
import uuid


class ContractTemplate(models.Model):
    CATEGORY_CHOICES = [
        ('nda', 'Non-Disclosure Agreement'),
        ('msa', 'Master Services Agreement'),
        ('sow', 'Statement of Work'),
        ('employment', 'Employment Agreement'),
        ('vendor', 'Vendor Agreement'),
        ('lease', 'Lease Agreement'),
        ('licensing', 'Licensing Agreement'),
        ('partnership', 'Partnership Agreement'),
        ('other', 'Other'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='contract_templates')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    content = models.JSONField(default=dict)
    content_html = models.TextField(blank=True, default='')
    category = models.CharField(max_length=100, choices=CATEGORY_CHOICES, blank=True, default='')
    variables = models.JSONField(default=list)
    is_active = models.BooleanField(default=True)
    creator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return self.name


class ClauseLibrary(models.Model):
    CLAUSE_CATEGORY_CHOICES = [
        ('indemnification', 'Indemnification'),
        ('limitation_of_liability', 'Limitation of Liability'),
        ('termination', 'Termination'),
        ('confidentiality', 'Confidentiality'),
        ('ip_rights', 'Intellectual Property'),
        ('payment_terms', 'Payment Terms'),
        ('governing_law', 'Governing Law'),
        ('force_majeure', 'Force Majeure'),
        ('dispute_resolution', 'Dispute Resolution'),
        ('warranties', 'Warranties'),
        ('non_compete', 'Non-Compete'),
        ('data_protection', 'Data Protection'),
        ('insurance', 'Insurance'),
        ('other', 'Other'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='clauses')
    title = models.CharField(max_length=255)
    content = models.TextField()
    category = models.CharField(max_length=100, choices=CLAUSE_CATEGORY_CHOICES, blank=True, default='')
    tags = models.JSONField(default=list)
    is_standard = models.BooleanField(default=False)
    creator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        verbose_name_plural = 'Clause libraries'

    def __str__(self):
        return self.title
