"""Tests for DATABASE_URL handling used by hosted deployments."""
import socket

from config.settings import _database_config, _normalize_database_url

URL = "postgres://alice:p%40ss@db.example.com:5432/mydb"


def test_normalize_database_url_encodes_unescaped_password():
    raw = "postgres://alice:p@ss:w0rd@db.example.com:5432/mydb?sslmode=require"
    assert _normalize_database_url(raw) == (
        "postgres://alice:p%40ss%3Aw0rd@db.example.com:5432/mydb?sslmode=require"
    )


def test_normalize_database_url_is_idempotent():
    raw = "postgres://alice:secret@db.example.com:5432/mydb?sslmode=require"
    assert _normalize_database_url(raw) == raw
    assert _normalize_database_url(_normalize_database_url(raw)) == raw


def test_database_config_forces_ipv4_hostaddr(monkeypatch):
    seen = {}

    def fake_getaddrinfo(host, port, family, socktype):
        seen["args"] = (host, port, family, socktype)
        return [(family, socktype, 6, "", ("203.0.113.10", port))]

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)
    monkeypatch.setenv("DB_PREFER_IPV4", "true")

    config = _database_config(URL)

    assert config["HOST"] == "db.example.com"
    assert config["OPTIONS"]["hostaddr"] == "203.0.113.10"
    assert seen["args"][2] == socket.AF_INET


def test_database_config_keeps_options_when_no_ipv4(monkeypatch):
    monkeypatch.setattr(socket, "getaddrinfo", lambda *args, **kwargs: [])
    config = _database_config(f"{URL}?sslmode=require")
    assert config["OPTIONS"]["sslmode"] == "require"
    assert "hostaddr" not in config["OPTIONS"]


def test_database_config_can_opt_out_of_ipv4(monkeypatch):
    def fail(*args, **kwargs):
        raise AssertionError("DNS should not be queried when IPv4 forcing is disabled")

    monkeypatch.setattr(socket, "getaddrinfo", fail)
    monkeypatch.setenv("DB_PREFER_IPV4", "false")
    config = _database_config(URL)
    assert "hostaddr" not in config.get("OPTIONS", {})
