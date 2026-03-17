from rest_framework import serializers
from .obligation_models import Obligation, Reminder

class ReminderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reminder
        fields = '__all__'
        read_only_fields = ['is_sent', 'created_at']

class ObligationSerializer(serializers.ModelSerializer):
    reminders = ReminderSerializer(many=True, read_only=True)
    assignee_name = serializers.CharField(source='assignee.username', read_only=True)

    class Meta:
        model = Obligation
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at']
