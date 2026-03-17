from rest_framework import serializers
from .intake_models import IntakeForm, IntakeSubmission


class IntakeFormSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)
    submission_count = serializers.SerializerMethodField()
    contract_template_name = serializers.CharField(source='contract_template.name', read_only=True)
    workflow_template_name = serializers.CharField(source='workflow_template.name', read_only=True)

    class Meta:
        model = IntakeForm
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_submission_count(self, obj):
        return obj.submissions.count()


class IntakeSubmissionSerializer(serializers.ModelSerializer):
    submitted_by_name = serializers.CharField(source='submitted_by.username', read_only=True)
    form_name = serializers.CharField(source='form.name', read_only=True)
    contract_title = serializers.CharField(source='contract.title', read_only=True)

    class Meta:
        model = IntakeSubmission
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at', 'contract']
