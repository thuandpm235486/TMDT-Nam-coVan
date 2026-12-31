from typing import Literal

import jwt
from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.request import client_ip
from app.modules.auth import service
from app.modules.auth.deps import get_current_user
from app.modules.auth.schemas import (
    LoginIn,
    RegisterIn,
    MeOut,
    MfaCodeIn,
    MfaDisableIn,
    MfaLoginIn,
    MfaSetupOut,
    TokenOut,
)
from app.modules.users.models import Role, User
from app.core.security import decode_token, hash_password
from app.core.errors import ConflictError, UnprocessableError

router = APIRouter(prefix="/auth", tags=["auth"])
COOKIE = settings.refresh_cookie_name
Scope = Literal["admin", "store"]


def _cookie_name(scope: Scope) -> str:
    return COOKIE if scope == "admin" else f"{COOKIE}_store"


async def _token_scope(db: AsyncSession, token: str) -> Scope:
    try:
        user_id = int(decode_token(token)["sub"])
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        raise HTTPException(401, "Phiên đăng nhập không hợp lệ")
    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(401, "Phiên đăng nhập không hợp lệ")
    return "store" if user.role.code == "customer" else "admin"


def _check_scope(actual: Scope, requested: Scope | None) -> Scope:
    if requested is not None and requested != actual:
        raise HTTPException(403, "Vui lòng dùng đúng tài khoản khách hàng hoặc nhân viên cho khu vực này")
    return actual


@router.post("/register", status_code=201)
async def register(body: RegisterIn, db: AsyncSession = Depends(get_db)):
    name = body.full_name.strip()
    if len(name) < 2:
        raise UnprocessableError("Vui lòng nhập họ tên")
    email = body.email.lower()
    if await db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise ConflictError("Email đã tồn tại")
    role = await db.scalar(select(Role).where(Role.code == "customer"))
    if not role:
        raise UnprocessableError("Chưa cấu hình vai trò khách hàng")
    db.add(User(email=email, full_name=name, password_hash=hash_password(body.password), role_id=role.id))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise ConflictError("Email đã tồn tại")
    return {"message": "Đăng ký thành công"}


def _set_refresh_cookie(response: Response, refresh: str, scope: Scope) -> None:
    cookie = _cookie_name(scope)
    response.delete_cookie(cookie, path="/api/v1/auth")
    response.set_cookie(
        cookie,
        refresh,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.refresh_token_days * 86400,
        path="/",
    )


@router.post("/login", response_model=TokenOut)
async def login(body: LoginIn, request: Request, response: Response, db: AsyncSession = Depends(get_db),
                scope: Scope | None = Header(default=None, alias="X-Session-Scope")):
    access, refresh, mfa_token = await service.login(db, body.email, body.password, client_ip(request))
    actual_scope = _check_scope(await _token_scope(db, mfa_token or refresh), scope)
    if mfa_token:
        return TokenOut(mfa_required=True, mfa_token=mfa_token)
    assert access and refresh
    _set_refresh_cookie(response, refresh, actual_scope)
    return TokenOut(access_token=access)


@router.post("/mfa/verify-login", response_model=TokenOut)
async def verify_mfa_login(
    body: MfaLoginIn, request: Request, response: Response, db: AsyncSession = Depends(get_db),
    scope: Scope | None = Header(default=None, alias="X-Session-Scope")
):
    access, refresh = await service.verify_mfa_login(db, body.mfa_token, body.code, client_ip(request))
    actual_scope = _check_scope(await _token_scope(db, refresh), scope)
    _set_refresh_cookie(response, refresh, actual_scope)
    return TokenOut(access_token=access)


@router.post("/refresh", response_model=TokenOut)
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    scope: Scope = Header(default="admin", alias="X-Session-Scope"),
):
    refresh_token = request.cookies.get(_cookie_name(scope))
    access = await service.refresh_access_token(db, refresh_token)
    if await _token_scope(db, access) != scope:
        raise HTTPException(401, "Phiên đăng nhập không phù hợp với khu vực này")
    if refresh_token:
        _set_refresh_cookie(response, refresh_token, scope)
    return TokenOut(access_token=access)


@router.post("/logout", status_code=204)
async def logout(response: Response, scope: Scope = Header(default="admin", alias="X-Session-Scope")):
    response.delete_cookie(_cookie_name(scope), path="/")
    response.delete_cookie(_cookie_name(scope), path="/api/v1/auth")


@router.get("/me", response_model=MeOut)
async def me(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await service.build_me(db, user)


@router.post("/mfa/setup", response_model=MfaSetupOut)
async def setup_mfa(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await service.setup_mfa(db, user)


@router.post("/mfa/enable", response_model=MeOut)
async def enable_mfa(
    body: MfaCodeIn,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.enable_mfa(db, user, body.code, client_ip(request))


@router.post("/mfa/disable", response_model=MeOut)
async def disable_mfa(
    body: MfaDisableIn,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.disable_mfa(db, user, body.password, body.code, client_ip(request))
