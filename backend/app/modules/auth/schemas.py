from pydantic import BaseModel, EmailStr, Field

from app.modules.users.schemas import UserOut


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RegisterIn(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=72)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MeOut(UserOut):
    permissions: list[str]   # dạng "warehouse:view"
