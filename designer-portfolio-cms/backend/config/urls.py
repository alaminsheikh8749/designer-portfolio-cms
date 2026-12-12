from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core.views import service_info

urlpatterns = [
    path("", service_info, name="service-info"),
    path("health/", service_info, name="health"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/v1/", include("apps.core.urls")),
    # Uploaded media is normally served by Next.js from public/uploads. On
    # managed hosting the frontend is read-only, so it proxies /uploads/* here.
    # django.views.static.serve blocks path traversal and does not expose dirs.
    re_path(r"^uploads/(?P<path>.*)$", serve, {"document_root": settings.UPLOAD_ROOT}),
]
