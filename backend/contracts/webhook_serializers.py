from rest_framework import serializers
from .webhook_models import Webhook, WebhookDelivery


class WebhookSerializer(serializers.ModelSerializer):
    delivery_count = serializers.SerializerMethodField()

    class Meta:
        model = Webhook
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_delivery_count(self, obj):
        return obj.deliveries.count()


class WebhookDeliverySerializer(serializers.ModelSerializer):
    class Meta:
        model = WebhookDelivery
        fields = '__all__'
        read_only_fields = ['id', 'created_at']
