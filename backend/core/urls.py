from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import WorkspaceViewSet, UserViewSet, OrganizationViewSet, LoginView, LogoutView

router = DefaultRouter()
router.register(r'workspaces', WorkspaceViewSet)
router.register(r'users', UserViewSet, basename='user')
router.register(r'organizations', OrganizationViewSet)

urlpatterns = [
    path('auth/login/', LoginView.as_view(), name='api-login'),
    path('auth/logout/', LogoutView.as_view(), name='api-logout'),
    path('', include(router.urls)),
]
