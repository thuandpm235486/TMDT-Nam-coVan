from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import Boolean, DateTime, String, func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Mapped, mapped_column

from app.core.base import Base
from app.core.config import settings
from app.core.database import get_db


class StoreVisit(Base):
    __tablename__ = "store_visits"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    channel: Mapped[str] = mapped_column(String(20))
    demo: Mapped[bool] = mapped_column(Boolean)
    converted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class VisitIn(BaseModel):
    id: UUID
    channel: Literal["direct", "search", "social", "email", "referral", "campaign"]


router = APIRouter()


@router.post("/store/visit", status_code=204)
async def visit(body: VisitIn, db=Depends(get_db)):
    await db.execute(insert(StoreVisit).values(id=str(body.id), channel=body.channel,
                     demo=settings.store_demo_orders, converted=False).on_conflict_do_nothing(index_elements=["id"]))
    await db.commit()
