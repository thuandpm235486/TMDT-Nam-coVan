from __future__ import annotations

import secrets
import string
from pathlib import Path


ROOT = Path(__file__).resolve().parent
ENV_FILE = ROOT / ".env"
ENV_EXAMPLE = ROOT / ".env.example"


def random_password(length: int = 20) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def random_secret(length: int = 64) -> str:
    return secrets.token_urlsafe(length)


def read_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip()
    return values


def get_defaults(postgres_user: str, postgres_password: str, postgres_db: str) -> dict[str, str]:
    return {
        "COMPOSE_PROJECT_NAME": "tmdt_covan",
        "DATABASE_URL": (
            f"postgresql+asyncpg://{postgres_user}:{postgres_password}@db:5432/{postgres_db}"
        ),
        "SECRET_KEY": random_secret(),
        "COOKIE_SECURE": "false",
        "FIRST_ADMIN_EMAIL": "admin@mekonggreenai.vn",
        "FIRST_ADMIN_PASSWORD": random_password(),
        "CORS_ORIGINS": "http://localhost:3001",
        "ACCESS_TOKEN_MINUTES": "30",
        "REFRESH_TOKEN_DAYS": "7",
        "POSTGRES_USER": postgres_user,
        "POSTGRES_PASSWORD": postgres_password,
        "POSTGRES_DB": postgres_db,
        "THINGSBOARD_URL": "",
        "THINGSBOARD_TOKEN": "",
        "THINGSBOARD_USERNAME": "",
        "THINGSBOARD_PASSWORD": "",
        "THINGSBOARD_DEVICE_ID": "",
        "REDIS_URL": "redis://redis:6379/0",
        "TRACE_BASE_URL": "https://trace.mekonggreenai.vn",
        "THINGSBOARD_TIMEOUT_SECONDS": "5",
        "IOT_CACHE_TTL_SECONDS": "45",
        "NEXT_PUBLIC_API_URL": "http://localhost:8001/api/v1",
        "SEED_DEV_USERS": "false",
        "STORE_DEMO_ORDERS": "false",
        "REORDER_POINT": "10",
        "DEV_USER_PASSWORD": random_password(),
        "REFRESH_COOKIE_NAME": "tmdt_covan_refresh_token",
    }


def create_or_update_env() -> tuple[bool, list[str]]:
    existing = read_env(ENV_FILE)
    postgres_user = existing.get("POSTGRES_USER") or "mgai"
    postgres_password = existing.get("POSTGRES_PASSWORD") or random_password()
    postgres_db = existing.get("POSTGRES_DB") or "mgai_erp"
    defaults = get_defaults(postgres_user, postgres_password, postgres_db)

    if not ENV_EXAMPLE.exists():
        raise FileNotFoundError(f"Missing template: {ENV_EXAMPLE}")

    lines = ENV_EXAMPLE.read_text(encoding="utf-8").splitlines()
    template_keys = {
        line.strip().split("=", 1)[0]
        for line in lines
        if line.strip() and not line.lstrip().startswith("#") and "=" in line
    }

    result: dict[str, str] = dict(existing)
    generated: list[str] = []
    for key in template_keys:
        if key not in result or not result[key].strip():
            value = defaults.get(key, "")
            if key in {"SECRET_KEY", "POSTGRES_PASSWORD", "FIRST_ADMIN_PASSWORD", "DEV_USER_PASSWORD"}:
                generated.append(key)
            result[key] = value

    for key, value in defaults.items():
        if key not in result or not result[key].strip():
            result[key] = value
            if key in {"SECRET_KEY", "POSTGRES_PASSWORD", "FIRST_ADMIN_PASSWORD", "DEV_USER_PASSWORD"}:
                generated.append(key)

    # Keep the template comments and replace/example values while preserving the key order.
    output: list[str] = []
    emitted: set[str] = set()
    for raw_line in lines:
        line = raw_line.strip()
        if line and not line.startswith("#") and "=" in line:
            key = line.split("=", 1)[0].strip()
            output.append(f"{key}={result[key]}")
            emitted.add(key)
        else:
            output.append(raw_line)

    for key, value in result.items():
        if key not in emitted:
            output.append(f"{key}={value}")

    ENV_FILE.write_text("\n".join(output).rstrip() + "\n", encoding="utf-8")
    return not existing, generated


if __name__ == "__main__":
    created, generated = create_or_update_env()
    print(f"{'Da tao' if created else 'Da cap nhat'}: {ENV_FILE}")
    if generated:
        print("Da sinh gia tri cho:")
        for key in generated:
            print(f"  - {key}")
