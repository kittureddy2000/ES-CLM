from rest_framework import serializers
from .access_models import ContractAccess


class ContractAccessSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.username', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    granted_by_name = serializers.CharField(source='granted_by.username', read_only=True)

    class Meta:
        model = ContractAccess
        fields = '__all__'
        read_only_fields = ['id', 'granted_by', 'created_at']
