from rest_framework import permissions

class IsAdminRole(permissions.BasePermission):
    """
    Allows access only to users with the 'admin' role.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'admin')

class IsCreatorOrAdminRole(permissions.BasePermission):
    """
    Allows access to users with 'creator' or 'admin' roles.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.role in ['admin', 'creator']
        )

class IsViewerOrHigherRole(permissions.BasePermission):
    """
    Allows access to users with 'viewer', 'creator', or 'admin' roles.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.role in ['admin', 'creator', 'viewer']
        )
