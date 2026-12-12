FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential libpq-dev \
    && rm -rf /var/lib/apt/lists/*

RUN python -m venv .venv

# Render, Railway, docker-compose and local builds all send a different build
# context (repo root, project folder, or backend folder). Copy whatever was
# sent and locate the files by name instead of assuming a directory layout.
COPY . /src

RUN set -eu; \
    REQ=$(find /src -type f -name requirements.txt -not -path '*/node_modules/*' -print -quit); \
    if [ -z "$REQ" ]; then echo "requirements.txt not found in build context" >&2; exit 1; fi; \
    BACKEND_DIR=$(dirname "$REQ"); \
    cp -r "$BACKEND_DIR/." /app/; \
    .venv/bin/pip install --no-cache-dir -r "$REQ"; \
    mkdir -p /opt/seed-uploads; \
    UPLOADS=$(find /src -type d -path '*/public/uploads' -print -quit || true); \
    if [ -n "$UPLOADS" ]; then cp -r "$UPLOADS/." /opt/seed-uploads/; fi

EXPOSE 8000

CMD ["sh", "-c", "\
    set -e; \
    mkdir -p /app/public/uploads; \
    cp -rn /opt/seed-uploads/. /app/public/uploads/ 2>/dev/null || true; \
    .venv/bin/python manage.py migrate --noinput; \
    if [ \"$SEED_DEMO\" != \"0\" ]; then .venv/bin/python manage.py seed_demo; fi; \
    exec .venv/bin/gunicorn config.wsgi:application \
        --bind 0.0.0.0:8000 --workers 3 --timeout 120 \
        --access-logfile - --error-logfile -"]
