import hashlib
import hmac
import json
import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def dispatch_webhook(event: str, payload: dict, workspace=None):
    """Dispatch a webhook event to all matching registered webhooks."""
    from .webhook_models import Webhook, WebhookDelivery

    qs = Webhook.objects.filter(is_active=True)
    if workspace:
        qs = qs.filter(workspace=workspace)

    for webhook in qs:
        if event not in (webhook.events or []):
            continue

        try:
            headers = {
                'Content-Type': 'application/json',
                'X-ES-CLM-Event': event,
            }

            body = json.dumps({'event': event, 'data': payload})

            # Sign payload if secret is configured
            if webhook.secret:
                signature = hmac.new(
                    webhook.secret.encode(),
                    body.encode(),
                    hashlib.sha256,
                ).hexdigest()
                headers['X-ES-CLM-Signature'] = f"sha256={signature}"

            response = requests.post(
                webhook.url,
                data=body,
                headers=headers,
                timeout=10,
            )

            WebhookDelivery.objects.create(
                webhook=webhook,
                event=event,
                payload=payload,
                response_status=response.status_code,
                response_body=response.text[:1000],
                success=200 <= response.status_code < 300,
            )

        except Exception as e:
            logger.error(f"Webhook delivery failed for {webhook.name}: {e}")
            WebhookDelivery.objects.create(
                webhook=webhook,
                event=event,
                payload=payload,
                response_status=None,
                response_body=str(e)[:1000],
                success=False,
            )
