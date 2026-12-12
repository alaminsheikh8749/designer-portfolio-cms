"""Lightweight service metadata endpoints for uptime probes and visitors."""
from django.http import HttpResponse, JsonResponse
from django.views.decorators.http import require_http_methods

SERVICE_INFO = {
    "service": "Portfolio CMS API",
    "status": "ok",
    "api": "/api/v1/",
    "docs": "/api/docs/",
    "schema": "/api/schema/",
}


@require_http_methods(["GET", "HEAD"])
def service_info(request):
    """Describe the API at /, and answer HEAD / with an empty 200 for probes."""
    if request.method == "HEAD":
        return HttpResponse(status=200)
    return JsonResponse(SERVICE_INFO)
