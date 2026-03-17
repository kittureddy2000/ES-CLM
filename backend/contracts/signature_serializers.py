from rest_framework import serializers
from .signature_models import SignatureRequest, Signature


class SignatureSerializer(serializers.ModelSerializer):
    signer_name = serializers.CharField(source='signer.username', read_only=True)
    signer_email = serializers.CharField(source='signer.email', read_only=True)

    class Meta:
        model = Signature
        fields = '__all__'
        read_only_fields = ['id', 'signed_at', 'ip_address']


class SignatureRequestSerializer(serializers.ModelSerializer):
    signatures = SignatureSerializer(many=True, read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.username', read_only=True)
    contract_title = serializers.CharField(source='contract.title', read_only=True)

    class Meta:
        model = SignatureRequest
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'completed_at', 'status']
