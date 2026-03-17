from rest_framework import serializers
from .workflow_template_models import WorkflowTemplate, WorkflowTemplateStep, StepCondition


class StepConditionSerializer(serializers.ModelSerializer):
    class Meta:
        model = StepCondition
        fields = '__all__'
        read_only_fields = ['id']


class WorkflowTemplateStepSerializer(serializers.ModelSerializer):
    conditions = StepConditionSerializer(many=True, read_only=True)

    class Meta:
        model = WorkflowTemplateStep
        fields = '__all__'
        read_only_fields = ['id']


class WorkflowTemplateSerializer(serializers.ModelSerializer):
    steps = WorkflowTemplateStepSerializer(many=True, read_only=True)
    step_count = serializers.SerializerMethodField()

    class Meta:
        model = WorkflowTemplate
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_step_count(self, obj):
        return obj.steps.count()


class WorkflowTemplateCreateSerializer(serializers.ModelSerializer):
    """Serializer that accepts nested steps and conditions for bulk creation."""
    steps = serializers.ListField(child=serializers.DictField(), write_only=True, required=False, default=[])

    class Meta:
        model = WorkflowTemplate
        fields = ['name', 'description', 'is_active', 'steps']

    def create(self, validated_data):
        steps_data = validated_data.pop('steps', [])
        template = WorkflowTemplate.objects.create(**validated_data)

        for step_data in steps_data:
            conditions_data = step_data.pop('conditions', [])
            step_data['template'] = template
            step = WorkflowTemplateStep.objects.create(**step_data)

            for condition_data in conditions_data:
                condition_data['step'] = step
                StepCondition.objects.create(**condition_data)

        return template

    def update(self, instance, validated_data):
        steps_data = validated_data.pop('steps', None)
        instance.name = validated_data.get('name', instance.name)
        instance.description = validated_data.get('description', instance.description)
        instance.is_active = validated_data.get('is_active', instance.is_active)
        instance.save()

        if steps_data is not None:
            # Clear existing steps and re-create
            instance.steps.all().delete()
            for step_data in steps_data:
                conditions_data = step_data.pop('conditions', [])
                step_data['template'] = instance
                step = WorkflowTemplateStep.objects.create(**step_data)

                for condition_data in conditions_data:
                    condition_data['step'] = step
                    StepCondition.objects.create(**condition_data)

        return instance
