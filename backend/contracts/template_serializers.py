from rest_framework import serializers
from .template_models import ContractTemplate, ClauseLibrary


class ContractTemplateSerializer(serializers.ModelSerializer):
    creator_name = serializers.CharField(source='creator.username', read_only=True)

    class Meta:
        model = ContractTemplate
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class ClauseLibrarySerializer(serializers.ModelSerializer):
    creator_name = serializers.CharField(source='creator.username', read_only=True)

    class Meta:
        model = ClauseLibrary
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']
