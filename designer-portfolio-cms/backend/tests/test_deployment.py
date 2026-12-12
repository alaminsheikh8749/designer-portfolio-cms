"""Deployment-facing behavior: host validation and root/health endpoints."""
from django.test import Client

from config.settings import _allowed_hosts


def test_allowed_hosts_includes_render_hostname(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "designer-portfolio-cms.onrender.com")
    monkeypatch.setenv("DJANGO_ALLOWED_HOSTS", "example.com, localhost")
    hosts = _allowed_hosts()
    assert "designer-portfolio-cms.onrender.com" in hosts
    assert "example.com" in hosts
    assert "localhost" in hosts
    assert "127.0.0.1" in hosts


def test_allowed_hosts_without_render_env(monkeypatch):
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME", raising=False)
    monkeypatch.setenv("DJANGO_ALLOWED_HOSTS", "backend,localhost")
    hosts = _allowed_hosts()
    assert "backend" in hosts
    assert not any("onrender.com" in host for host in hosts)


def test_root_returns_service_info():
    response = Client().get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["api"] == "/api/v1/"


def test_head_root_is_empty_200():
    response = Client().head("/")
    assert response.status_code == 200
    assert response.content == b""


def test_health_endpoint():
    assert Client().get("/health/").status_code == 200


def test_root_rejects_post():
    assert Client().post("/").status_code == 405
