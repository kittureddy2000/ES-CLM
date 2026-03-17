from rest_framework import serializers
from .workflow_models import ApprovalWorkflow, WorkflowStep, AuditTrail

class WorkflowStepSerializer(serializers.ModelSerializer):
    approver_name = serializers.CharField(source='approver.username', read_only=True, default='')
    is_sla_breached = serializers.BooleanField(read_only=True)

    class Meta:
        model = WorkflowStep
        fields = '__all__'
        read_only_fields = ['status', 'action_taken_at', 'sla_deadline']

class ApprovalWorkflowSerializer(serializers.ModelSerializer):
    steps = WorkflowStepSerializer(many=True, read_only=True)

    class Meta:
        model = ApprovalWorkflow
        fields = '__all__'

class AuditTrailSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = AuditTrail
        fields = '__all__'
        read_only_fields = ['timestamp']
