from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.request import client_ip
from app.modules.auth.deps import get_current_user, require_permission
from app.modules.users import service
from app.modules.users.models import User
from app.modules.users.schemas import UserCreate, UserOut

router = APIRouter(prefix="/users", tags=["users"])


class ProfileIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    full_name: str = Field(min_length=2, max_length=100)
    phone: str = Field(default="", max_length=30)
    address: str = Field(default="", max_length=500)


def profile_data(user: User) -> dict:
    return {"full_name": user.full_name, "email": user.email, "phone": user.phone or "", "address": user.address or ""}


@router.get("/me/profile")
async def get_profile(user: User = Depends(get_current_user)):
    return profile_data(user)


@router.put("/me/profile")
async def update_profile(body: ProfileIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user.full_name = body.full_name
    user.phone = body.phone or None
    user.address = body.address or None
    await db.commit()
    return profile_data(user)


@router.get("", response_model=list[UserOut])
async def list_users(_: User = Depends(require_permission("hr", "view")), db: AsyncSession = Depends(get_db)):
    return await service.list_users(db)


@router.post("", response_model=UserOut, status_code=201)
async def create_user(
    body: UserCreate, request: Request,
    actor: User = Depends(require_permission("hr", "create")), db: AsyncSession = Depends(get_db),
):
    return await service.create_user(db, actor, body, client_ip(request))
