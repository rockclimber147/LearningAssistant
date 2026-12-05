import os
from urllib.parse import urlsplit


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
