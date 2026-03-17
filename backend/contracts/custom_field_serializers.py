from rest_framework import serializers
from .custom_field_models import CustomFieldDefinition, CustomFieldValue


class CustomFieldDefinitionSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomFieldDefinition
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class CustomFieldValueSerializer(serializers.ModelSerializer):
    field_name = serializers.CharField(source='field_definition.name', read_only=True)
    field_label = serializers.CharField(source='field_definition.label', read_only=True)
    field_type = serializers.CharField(source='field_definition.field_type', read_only=True)

    class Meta:
        model = CustomFieldValue
        fields = '__all__'
        read_only_fields = ['id', 'updated_at']
