from rest_framework import serializers
from .models import Contract, Document
from .tag_models import Tag
from .tag_serializers import TagSerializer
from core.models import Workspace, Organization
from django.contrib.auth import get_user_model

User = get_user_model()

class DocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = '__all__'
        read_only_fields = ['uploaded_at', 'version', 'content_hash']

class ContractSerializer(serializers.ModelSerializer):
    documents = DocumentSerializer(many=True, read_only=True)
    owner_name = serializers.CharField(source='owner.username', read_only=True)
    organization_name = serializers.CharField(source='organization.name', read_only=True)
    tags_detail = TagSerializer(source='tags', many=True, read_only=True)
    tag_ids = serializers.PrimaryKeyRelatedField(
        queryset=Tag.objects.all(), many=True, write_only=True, required=False, source='tags'
    )
    comment_count = serializers.SerializerMethodField()
    clause_count = serializers.SerializerMethodField()

    class Meta:
        model = Contract
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'risk_score', 'risk_summary']

    def get_comment_count(self, obj):
        return obj.comments.count() if hasattr(obj, 'comments') else 0

    def get_clause_count(self, obj):
        return obj.clauses.count() if hasattr(obj, 'clauses') else 0
