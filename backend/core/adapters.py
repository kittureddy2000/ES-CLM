from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.account.adapter import DefaultAccountAdapter
from .models import Workspace


class WorkspaceSocialAccountAdapter(DefaultSocialAccountAdapter):
    """
    Custom adapter that auto-assigns users to a workspace based on their
    Google email domain. Creates the workspace if it doesn't exist.

    Example: user@elementscience.com → Workspace "elementscience.com"
    """

    def save_user(self, request, sociallogin, form=None):
        user = super().save_user(request, sociallogin, form)
        self._assign_workspace(user, sociallogin)
        return user

    def _assign_workspace(self, user, sociallogin):
        """Map the user's email domain to a workspace."""
        email = user.email or ''
        if '@' not in email:
            return

        domain = email.split('@')[1].lower()

        # Find or create workspace for this domain
        workspace, created = Workspace.objects.get_or_create(
            domain=domain,
            defaults={'name': domain.split('.')[0].title()},
        )
        user.workspace = workspace

        # First user in a workspace becomes admin
        if created or workspace.users.count() <= 1:
            user.role = 'admin'
        else:
            user.role = 'creator'

        # Set name from Google profile
        extra_data = sociallogin.account.extra_data or {}
        if not user.first_name and extra_data.get('given_name'):
            user.first_name = extra_data['given_name']
        if not user.last_name and extra_data.get('family_name'):
            user.last_name = extra_data['family_name']

        user.save()


class WorkspaceAccountAdapter(DefaultAccountAdapter):
    """
    Custom account adapter for email/password signups.
    Auto-assigns workspace by email domain.
    """

    def save_user(self, request, user, form, commit=True):
        user = super().save_user(request, user, form, commit=False)
        email = user.email or ''
        if '@' in email:
            domain = email.split('@')[1].lower()
            workspace, created = Workspace.objects.get_or_create(
                domain=domain,
                defaults={'name': domain.split('.')[0].title()},
            )
            user.workspace = workspace
            if created or workspace.users.count() == 0:
                user.role = 'admin'
            else:
                user.role = 'creator'
        if commit:
            user.save()
        return user
