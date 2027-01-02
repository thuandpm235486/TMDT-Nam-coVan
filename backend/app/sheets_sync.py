"""Sync PostgreSQL to the configured Apps Script deployment every minute."""
import asyncio
import logging
import os

import httpx
from sqlalchemy import text

from app import db_models
from app.core.database import SessionLocal
from app.reporting import snapshot


async def main():
    url = os.environ["SHEETS_WEBHOOK_URL"]
    token = os.environ["SHEETS_SYNC_TOKEN"]
    if not url.startswith("https://script.google.com/macros/s/") or not token:
        raise SystemExit("Configure SHEETS_WEBHOOK_URL and SHEETS_SYNC_TOKEN")
    async with httpx.AsyncClient(timeout=45, follow_redirects=True) as client:
        while True:
            try:
                async with SessionLocal() as db:
                    await db.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY"))
                    payload = await snapshot(db)
                response = await client.post(url, json={"token": token, **payload})
                response.raise_for_status()
                if response.json().get("ok") is not True:
                    raise ValueError("Apps Script did not confirm sync")
            except Exception as exc:
                logging.warning("Sheets sync failed (%s), retrying in 60s", type(exc).__name__)
            await asyncio.sleep(60)


if __name__ == "__main__":
    asyncio.run(main())
