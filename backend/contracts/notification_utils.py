import logging
from django.core.mail import send_mail
from django.conf import settings

logger = logging.getLogger(__name__)

EMAIL_TEMPLATES = {
    'approval_required': {
        'subject': 'Action Required: Approval needed on "{title}"',
        'body': '''<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1e3a5f; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                <h2 style="margin: 0;">ES-CLM Notification</h2>
            </div>
            <div style="padding: 24px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                <h3 style="color: #111827;">Approval Required</h3>
                <p style="color: #6b7280;">{message}</p>
                <p style="margin-top: 16px;">
                    <a href="{link}" style="background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">Review Contract</a>
                </p>
            </div>
        </div>''',
    },
    'comment': {
        'subject': 'New comment on "{title}"',
        'body': '''<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1e3a5f; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                <h2 style="margin: 0;">ES-CLM Notification</h2>
            </div>
            <div style="padding: 24px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                <h3 style="color: #111827;">New Comment</h3>
                <div style="background: #f9fafb; padding: 12px; border-radius: 6px; border-left: 3px solid #3b82f6; margin: 12px 0;">
                    <p style="color: #374151; margin: 0;">{message}</p>
                </div>
            </div>
        </div>''',
    },
    'default': {
        'subject': '[ES-CLM] {title}',
        'body': '''<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1e3a5f; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                <h2 style="margin: 0;">ES-CLM Notification</h2>
            </div>
            <div style="padding: 24px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                <h3 style="color: #111827;">{title}</h3>
                <p style="color: #6b7280;">{message}</p>
            </div>
        </div>''',
    },
}


def create_notification(user, notification_type, title, message='', contract=None, link=''):
    """Create an in-app notification and optionally send email."""
    from .notification_models import Notification, NotificationPreference

    notification = Notification.objects.create(
        user=user,
        notification_type=notification_type,
        title=title,
        message=message,
        contract=contract,
        link=link,
    )

    # Check email preferences
    try:
        prefs = NotificationPreference.objects.get(user=user)
    except NotificationPreference.DoesNotExist:
        prefs = None

    should_email = False
    if prefs:
        if notification_type in ('approval_required', 'approval_completed') and prefs.email_on_approval:
            should_email = True
        elif notification_type == 'comment' and prefs.email_on_comment:
            should_email = True
        elif notification_type in ('contract_expiring', 'renewal_upcoming') and prefs.email_on_expiry:
            should_email = True
        elif notification_type == 'obligation_due' and prefs.email_on_obligation:
            should_email = True
    else:
        should_email = True

    if should_email and user.email:
        _send_notification_email(user.email, notification_type, title, message, link)

    return notification


def _send_notification_email(to_email, notification_type, title, message, link=''):
    """Send a styled HTML notification email."""
    template = EMAIL_TEMPLATES.get(notification_type, EMAIL_TEMPLATES['default'])
    subject = template['subject'].format(title=title, message=message)
    html_body = template['body'].format(
        title=title,
        message=message or title,
        link=link or '#',
    )

    try:
        send_mail(
            subject=subject,
            message=message or title,  # Plain text fallback
            from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@es-clm.com'),
            recipient_list=[to_email],
            html_message=html_body,
            fail_silently=True,
        )
    except Exception as e:
        logger.error(f"Failed to send notification email to {to_email}: {e}")
