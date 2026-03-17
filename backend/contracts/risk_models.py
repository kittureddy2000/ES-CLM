from django.db import models
import uuid


class ContractClause(models.Model):
    RISK_LEVELS = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('critical', 'Critical'),
    ]
    CLAUSE_TYPES = [
        ('indemnification', 'Indemnification'),
        ('limitation_of_liability', 'Limitation of Liability'),
        ('termination', 'Termination'),
        ('confidentiality', 'Confidentiality'),
        ('ip_rights', 'IP Rights'),
        ('payment_terms', 'Payment Terms'),
        ('governing_law', 'Governing Law'),
        ('force_majeure', 'Force Majeure'),
        ('non_compete', 'Non-Compete'),
        ('data_protection', 'Data Protection'),
        ('warranties', 'Warranties'),
        ('dispute_resolution', 'Dispute Resolution'),
        ('insurance', 'Insurance'),
        ('other', 'Other'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey('contracts.Contract', on_delete=models.CASCADE, related_name='clauses')
    clause_type = models.CharField(max_length=50, choices=CLAUSE_TYPES)
    title = models.CharField(max_length=255, blank=True, default='')
    text = models.TextField()
    risk_level = models.CharField(max_length=20, choices=RISK_LEVELS, default='low')
    risk_explanation = models.TextField(blank=True, default='')
    position_start = models.IntegerField(null=True, blank=True)
    position_end = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['clause_type']

    def __str__(self):
        return f"{self.clause_type}: {self.title}"
