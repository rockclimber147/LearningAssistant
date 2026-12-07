import os
from dataclasses import dataclass
from typing import Literal, Mapping
from urllib.parse import urlsplit

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError


@dataclass(frozen=True)
class AuthSettings:
    password_hash: str
    session_secret: str
    cookie_secure: bool
    cookie_samesite: Literal["lax", "strict", "none"]


def get_cors_origins(value: str | None = None) -> list[str]:
    configured_origins = (
        value
        if value is not None
        else os.getenv("LEARNING_ASSISTANT_CORS_ORIGINS", "http://localhost:4200")
    )
    origins: list[str] = []

    for configured_origin in configured_origins.split(","):
        origin = configured_origin.strip().rstrip("/")
        if not origin:
            continue

        parsed_origin = urlsplit(origin)
        if (
            parsed_origin.scheme not in {"http", "https"}
            or not parsed_origin.netloc
            or parsed_origin.path
            or parsed_origin.query
            or parsed_origin.fragment
            or parsed_origin.username
            or parsed_origin.password
        ):
            raise ValueError(
                "LEARNING_ASSISTANT_CORS_ORIGINS must contain HTTP(S) origins "
                "without paths, credentials, query strings, or fragments."
            )
        origins.append(origin)

    if not origins:
        raise ValueError("LEARNING_ASSISTANT_CORS_ORIGINS must contain at least one origin.")

    return list(dict.fromkeys(origins))


def get_auth_settings(environ: Mapping[str, str] | None = None) -> AuthSettings:
    configured_environment = os.environ if environ is None else environ
    password_hash = configured_environment.get("LEARNING_ASSISTANT_PASSWORD_HASH", "").strip()
    session_secret = configured_environment.get("LEARNING_ASSISTANT_SESSION_SECRET", "")
    cookie_secure_value = configured_environment.get("LEARNING_ASSISTANT_COOKIE_SECURE", "true")
    cookie_samesite_value = configured_environment.get(
        "LEARNING_ASSISTANT_COOKIE_SAMESITE", "lax"
    ).lower()

    if not password_hash.startswith("$argon2id$"):
        raise ValueError(
            "LEARNING_ASSISTANT_PASSWORD_HASH must be an Argon2id password hash."
        )
    try:
        PasswordHasher().check_needs_rehash(password_hash)
    except InvalidHashError as error:
        raise ValueError(
            "LEARNING_ASSISTANT_PASSWORD_HASH must be a valid Argon2id password hash."
        ) from error
    if len(session_secret.encode("utf-8")) < 32:
        raise ValueError(
            "LEARNING_ASSISTANT_SESSION_SECRET must be at least 32 bytes."
        )
    if cookie_secure_value.lower() not in {"true", "false"}:
        raise ValueError("LEARNING_ASSISTANT_COOKIE_SECURE must be true or false.")
    if cookie_samesite_value == "lax":
        cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    elif cookie_samesite_value == "strict":
        cookie_samesite = "strict"
    elif cookie_samesite_value == "none":
        cookie_samesite = "none"
    else:
        raise ValueError(
            "LEARNING_ASSISTANT_COOKIE_SAMESITE must be lax, strict, or none."
        )
    if cookie_samesite == "none" and cookie_secure_value.lower() != "true":
        raise ValueError("SameSite=None requires LEARNING_ASSISTANT_COOKIE_SECURE=true.")

    return AuthSettings(
        password_hash=password_hash,
        session_secret=session_secret,
        cookie_secure=cookie_secure_value.lower() == "true",
        cookie_samesite=cookie_samesite,
    )
