from rest_framework import serializers
from .amendment_models import Amendment


class AmendmentSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)
    original_contract_title = serializers.CharField(source='original_contract.title', read_only=True)
    amended_contract_title = serializers.CharField(source='amended_contract.title', read_only=True)

    class Meta:
        model = Amendment
        fields = '__all__'
        read_only_fields = ['id', 'created_at']
