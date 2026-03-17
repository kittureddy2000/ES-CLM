from rest_framework import serializers
from .playbook_models import Playbook, PlaybookEntry


class PlaybookEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = PlaybookEntry
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class PlaybookSerializer(serializers.ModelSerializer):
    entries = PlaybookEntrySerializer(many=True, read_only=True)
    entry_count = serializers.SerializerMethodField()
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Playbook
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_entry_count(self, obj):
        return obj.entries.count()
