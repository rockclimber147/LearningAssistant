from fastapi import HTTPException, Request, status

from learningassistant_app.backend.app.config import get_cors_origins
from learningassistant_app.backend.app.services.file_service import FileService


def get_file_service() -> FileService:
    return FileService()


def require_same_origin(request: Request) -> None:
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        origin = request.headers.get("origin")
        if origin not in get_cors_origins():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Requests must come from an allowed application origin.",
            )
