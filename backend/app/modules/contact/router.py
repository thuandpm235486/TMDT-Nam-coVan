from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.contact.models import ContactMessage

router = APIRouter(prefix="/contact", tags=["contact"])


class ContactIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(min_length=2, max_length=100)
    email: EmailStr = Field(max_length=254)
    message: str = Field(min_length=10, max_length=2000)


@router.post("", status_code=status.HTTP_204_NO_CONTENT)
async def submit_contact(body: ContactIn, db: Annotated[AsyncSession, Depends(get_db)]) -> Response:
    db.add(ContactMessage(name=body.name, email=body.email, message=body.message))
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
