from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from learningassistant_app.backend.app.api.auth import require_authenticated, router as auth_router
from learningassistant_app.backend.app.config import get_auth_settings, get_cors_origins
from learningassistant_app.backend.app.api.files import router as files_router
from learningassistant_app.backend.app.api.dependencies import require_same_origin

auth_settings = get_auth_settings()
app = FastAPI()
protected_api = APIRouter(
    prefix="/api",
    dependencies=[Depends(require_same_origin), Depends(require_authenticated)],
)
protected_api.include_router(files_router)

app.add_middleware(
    SessionMiddleware,
    secret_key=auth_settings.session_secret,
    session_cookie="learning_assistant_session",
    max_age=60 * 60 * 12,
    same_site=auth_settings.cookie_samesite,
    https_only=auth_settings.cookie_secure,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@protected_api.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "message": "FastAPI backend is healthy!"}


@app.get("/health")
def liveness_check() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(auth_router)
app.include_router(protected_api)