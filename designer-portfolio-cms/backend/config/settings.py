"""
Django settings for the Portfolio CMS backend.

NOTE ON FIELD NAMING: model fields intentionally use camelCase names so that
DRF ModelSerializers emit JSON keys identical to the legacy Next.js API
contract consumed by the existing SPA frontend (photoUrl, clientName, ...).
The database lives at backend/db.sqlite3 in development; set DATABASE_URL
(e.g. postgres://...) for production — see docker-compose.yml.
"""
import os
import socket
from pathlib import Path
from urllib.parse import quote, unquote

import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-insecure-portfolio-secret-key")
DEBUG = os.environ.get("DJANGO_DEBUG", "true").lower() != "false"

def _allowed_hosts():
    """Hosts accepted when DEBUG is off.

    Render sets RENDER_EXTERNAL_HOSTNAME automatically, so the service URL is
    allowed without asking operators to repeat it in DJANGO_ALLOWED_HOSTS.
    Custom domains can still be added there as a comma-separated list.
    """
    hosts = {
        host.strip()
        for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",")
        if host.strip()
    }
    render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
    if render_host:
        hosts.add(render_host)
    hosts.update({"localhost", "127.0.0.1", "[::1]", "testserver"})
    return sorted(hosts)


if DEBUG:
    ALLOWED_HOSTS = ["*"]
else:
    ALLOWED_HOSTS = _allowed_hosts()

# Render and Caddy terminate TLS before the request reaches gunicorn.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.staticfiles",
    "rest_framework",
    "drf_spectacular",
    "apps.core",
    "apps.accounts",
    "apps.cms",
    "apps.portfolio",
    "apps.inquiries",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
    },
]

def _normalize_database_url(raw):
    """Percent-encode a DB password that was pasted without URL escaping.

    Managed Postgres dashboards (Supabase/Render) generate passwords with
    characters like @ # / ? : — an unescaped one makes urlparse fail before
    Django ever connects. Encoding only the userinfo keeps host, database name
    and query options (e.g. sslmode=require) untouched.
    """
    value = raw.strip()
    if "://" not in value or "@" not in value:
        return value
    scheme, rest = value.split("://", 1)
    userinfo, tail = rest.rsplit("@", 1)
    if ":" not in userinfo:
        return value
    user, password = userinfo.split(":", 1)
    return f"{scheme}://{quote(user, safe='')}:{quote(unquote(password), safe='')}@{tail}"


def _resolve_ipv4(host, port):
    """Return an IPv4 address for host, or None when none is available.

    Render web services have no IPv6 egress, so a hostname with an AAAA record
    can resolve to an address that fails with "Network is unreachable". Passing
    that address as libpq's ``hostaddr`` forces the TCP connection over IPv4
    while ``host`` is still used for TLS/SNI and certificate verification.
    """
    try:
        infos = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
    except (OSError, ValueError, UnicodeError):
        return None
    for info in infos:
        sockaddr = info[4]
        if sockaddr and sockaddr[0]:
            return sockaddr[0]
    return None


def _database_config(url):
    """Build DATABASES["default"] from a DATABASE_URL value."""
    config = dj_database_url.parse(_normalize_database_url(url), conn_max_age=60)
    if (
        os.environ.get("DB_PREFER_IPV4", "true").lower() != "false"
        and config.get("HOST")
        and not config.get("OPTIONS", {}).get("hostaddr")
    ):
        ipv4 = _resolve_ipv4(config["HOST"], config.get("PORT") or 5432)
        if ipv4:
            config.setdefault("OPTIONS", {})["hostaddr"] = ipv4
    return config


_db_url = os.environ.get("DATABASE_URL", "")
# Ignore Prisma-style sqlite URLs ("file:...") inherited from the Next.js .env —
# Django manages its own SQLite file; production points DATABASE_URL at Postgres.
if _db_url and not _db_url.strip().startswith("file:"):
    DATABASES = {"default": _database_config(_db_url)}
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
        "rest_framework.parsers.MultiPartParser",
        "rest_framework.parsers.FormParser",
    ],
    "EXCEPTION_HANDLER": "apps.core.envelope.exception_handler",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "UNAUTHENTICATED_USER": None,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Portfolio CMS API",
    "DESCRIPTION": "Public + admin API for the fully admin-controlled portfolio website.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
}

# --- Auth / JWT (mirrors legacy contract: HS256 token in av_admin_token cookie, 2h TTL) ---
JWT_SECRET = os.environ.get(
    "JWT_SECRET",
    "dev-portfolio-jwt-secret-9f2c4a8e1d7b3c6f5a0e9d8c7b6a5f4e3d2c1b0a-change-me-in-production",
)
JWT_TTL_SECONDS = int(os.environ.get("JWT_TTL_SECONDS", "7200"))
ADMIN_COOKIE_NAME = os.environ.get("ADMIN_COOKIE_NAME", "av_admin_token")

# --- Media uploads are written into the Next.js public folder so existing
#     /uploads/... URLs keep working for both static and DB-driven content ---
UPLOAD_ROOT = Path(os.environ.get("UPLOAD_ROOT", str(PROJECT_ROOT / "public" / "uploads")))
MAX_UPLOAD_SIZE = 5 * 1024 * 1024  # 5 MB

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"std": {"format": "[django] {levelname} {message}", "style": "{"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "std"}},
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {"api": {"level": "INFO", "propagate": True}},
}
