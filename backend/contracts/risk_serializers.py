from rest_framework import serializers
from .risk_models import ContractClause


class ContractClauseSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContractClause
        fields = '__all__'
        read_only_fields = ['id', 'created_at']
