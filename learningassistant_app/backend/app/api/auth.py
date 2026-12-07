from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from learningassistant_app.backend.app.api.dependencies import require_same_origin
from learningassistant_app.backend.app.config import get_auth_settings


router = APIRouter(prefix="/api/auth", tags=["auth"])
password_hasher = PasswordHasher()


class LoginRequest(BaseModel):
    password: str = Field(min_length=12, max_length=1024)


class SessionStatus(BaseModel):
    authenticated: bool


def require_authenticated(request: Request) -> None:
    if request.session.get("authenticated") is not True:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication is required.",
        )


@router.post("/login", response_model=SessionStatus, dependencies=[Depends(require_same_origin)])
async def login(request: Request, credentials: LoginRequest, response: Response) -> SessionStatus:
    password_hash = get_auth_settings().password_hash
    try:
        password_matches = password_hasher.verify(password_hash, credentials.password)
    except VerifyMismatchError:
        password_matches = False
    except InvalidHashError as error:
        raise RuntimeError("The configured password hash is invalid.") from error

    if not password_matches:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The password is incorrect.",
        )

    request.session.clear()
    request.session["authenticated"] = True
    response.headers["Cache-Control"] = "no-store"
    return SessionStatus(authenticated=True)


@router.get("/session", response_model=SessionStatus)
async def get_session(request: Request, response: Response) -> SessionStatus:
    response.headers["Cache-Control"] = "no-store"
    return SessionStatus(authenticated=request.session.get("authenticated") is True)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    _: None = Depends(require_same_origin),
) -> Response:
    request.session.clear()
    return Response(status_code=status.HTTP_204_NO_CONTENT, headers={"Cache-Control": "no-store"})
