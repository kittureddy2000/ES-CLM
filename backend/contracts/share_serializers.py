from rest_framework import serializers
from .share_models import ContractShare, ExternalComment


class ContractShareSerializer(serializers.ModelSerializer):
    shared_by_name = serializers.CharField(source='shared_by.username', read_only=True)
    contract_title = serializers.CharField(source='contract.title', read_only=True)
    is_expired = serializers.BooleanField(read_only=True)
    share_url = serializers.SerializerMethodField()

    class Meta:
        model = ContractShare
        fields = '__all__'
        read_only_fields = ['id', 'token', 'created_at', 'last_accessed_at', 'access_count']

    def get_share_url(self, obj):
        return f"/shared/{obj.token}"


class ExternalCommentSerializer(serializers.ModelSerializer):
    replies = serializers.SerializerMethodField()

    class Meta:
        model = ExternalComment
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def get_replies(self, obj):
        if obj.replies.exists():
            return ExternalCommentSerializer(obj.replies.all(), many=True).data
        return []


class SharedContractSerializer(serializers.Serializer):
    """Read-only serializer for the public shared contract view."""
    id = serializers.UUIDField()
    title = serializers.CharField()
    status = serializers.CharField()
    category = serializers.CharField()
    value = serializers.DecimalField(max_digits=12, decimal_places=2, allow_null=True)
    effective_date = serializers.DateField(allow_null=True)
    expiration_date = serializers.DateField(allow_null=True)
    summary = serializers.CharField(allow_null=True)
    organization_name = serializers.CharField(source='organization.name', default='')
    documents = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField()

    def get_documents(self, obj):
        return [
            {'id': str(d.id), 'filename': d.filename, 'version': d.version, 'uploaded_at': str(d.uploaded_at)}
            for d in obj.documents.all()
        ]
