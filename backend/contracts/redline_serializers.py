from rest_framework import serializers
from .redline_models import RedlineSession, RedlineSuggestion


class RedlineSuggestionSerializer(serializers.ModelSerializer):
    suggested_by_name = serializers.CharField(source='suggested_by.username', read_only=True)
    resolved_by_name = serializers.CharField(source='resolved_by.username', read_only=True)

    class Meta:
        model = RedlineSuggestion
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'resolved_at', 'resolved_by']


class RedlineSessionSerializer(serializers.ModelSerializer):
    suggestions = RedlineSuggestionSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)
    suggestion_count = serializers.SerializerMethodField()
    pending_count = serializers.SerializerMethodField()

    class Meta:
        model = RedlineSession
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_suggestion_count(self, obj):
        return obj.suggestions.count()

    def get_pending_count(self, obj):
        return obj.suggestions.filter(status='pending').count()
