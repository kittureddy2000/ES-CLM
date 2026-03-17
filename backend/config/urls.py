from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie


@ensure_csrf_cookie
def csrf_token_view(request):
    """Endpoint that ensures the CSRF cookie is set. Call on app load."""
    return JsonResponse({'status': 'ok'})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('contracts.urls')),
    path('api/', include('core.urls')),
    path('api/csrf/', csrf_token_view, name='csrf-token'),
    # django-allauth (Google OAuth + email auth)
    path('accounts/', include('allauth.urls')),
]

# Serve uploaded media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
