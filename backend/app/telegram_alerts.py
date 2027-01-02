"""Poll shop data and deliver alerts to one explicitly paired Telegram chat."""
import asyncio
import logging
import os
import sqlite3
from pathlib import Path

import httpx
from sqlalchemy import select

from app import db_models
from app.core.config import settings
from app.core.database import SessionLocal
from app.modules.orders.models import Order
from app.modules.orders.service import list_order_products


class TelegramError(Exception):
    def __init__(self, status, retry_after):
        self.status = status
        self.retry_after = retry_after


async def call(client, method, **body):
    response = await client.post(method, json=body)
    data = response.json()
    if not data.get("ok"):
        raise TelegramError(response.status_code, data.get("parameters", {}).get("retry_after", 30))
    return data["result"]


def pairing_chat(updates, code):
    matches = {str(msg["chat"]["id"]) for upd in updates
               if (msg := upd.get("message")) and not msg.get("forward_origin")
               and msg.get("text", "").strip() in (code, "/start " + code)}
    return matches.pop() if len(matches) == 1 else None


async def notify(state, chat, orders, low, send):
    initialized = state.execute("SELECT 1 FROM events WHERE chat=? AND key='ready'", (chat,)).fetchone()
    keys = {row[0] for row in state.execute("SELECT key FROM events WHERE chat=?", (chat,))}

    def remember(events):
        with state:
            state.executemany("INSERT OR IGNORE INTO events VALUES (?,?)", [(chat, key) for key in events])

    if not initialized:
        await send("Đã kết nối cảnh báo Mộc Chi Thảo. Bot sẽ báo đơn hàng mới và SKU chạm ngưỡng nhập hàng.")
        remember(["ready", *("order:" + code for code in orders)])
    else:
        for code, amount in orders.items():
            key = "order:" + code
            if key not in keys:
                money = f"{amount:,.0f}".replace(",", ".")
                await send(f"Đơn hàng mới · {code}\nGiá trị sản phẩm: {money} ₫")
                remember([key])

    active = {"sku:" + sku for sku in low}
    with state:
        state.executemany("DELETE FROM events WHERE chat=? AND key=?",
                          [(chat, key) for key in keys if key.startswith("sku:") and key not in active])
    for sku, (quantity, unit) in low.items():
        key = "sku:" + sku
        if key not in keys:
            await send(f"Cảnh báo tồn kho · {sku}\nCòn {quantity:g} {unit}. Ngưỡng nhập hàng: {settings.reorder_point}.")
            remember([key])


async def main():
    token = os.environ["TELEGRAM_BOT_TOKEN"]
    bot_id = token.split(":", 1)[0]
    folder = Path(os.getenv("TELEGRAM_STATE_DIR", "/var/lib/mct-alerts"))
    folder.mkdir(exist_ok=True, parents=True)
    state = sqlite3.connect(folder / f"{int(bot_id)}.sqlite3")
    state.executescript("CREATE TABLE IF NOT EXISTS binding(chat TEXT PRIMARY KEY);"
                        "CREATE TABLE IF NOT EXISTS events(chat TEXT,key TEXT,PRIMARY KEY(chat,key));")
    row = state.execute("SELECT chat FROM binding").fetchone()
    chat = os.getenv("TELEGRAM_CHAT_ID") or (row[0] if row else None)
    code = os.getenv("TELEGRAM_PAIR_CODE", "").strip()
    if not chat and not code:
        raise SystemExit("Set TELEGRAM_CHAT_ID or TELEGRAM_PAIR_CODE")
    offset = 0
    print("Telegram: monitoring" if chat else "Telegram: waiting for pairing code", flush=True)
    async with httpx.AsyncClient(base_url=f"https://api.telegram.org/bot{token}/", timeout=20) as client:
        while True:
            delay = 30
            try:
                if not chat:
                    updates = await call(client, "getUpdates", offset=offset, timeout=5,
                                         allowed_updates=["message"])
                    chat = pairing_chat(updates, code)
                    if updates:
                        offset = updates[-1]["update_id"] + 1
                    if not chat:
                        await asyncio.sleep(2)
                        continue
                    with state:
                        state.execute("INSERT INTO binding VALUES (?)", (chat,))
                    print("Telegram: paired", flush=True)
                async with SessionLocal() as db:
                    orders = dict((await db.execute(select(Order.order_code, Order.total_amount)
                                                    .order_by(Order.id))).all())
                    products = await list_order_products(db)
                low = {p.sku: (p.available_quantity, p.unit) for p in products
                       if p.available_quantity <= settings.reorder_point}
                async def send(message):
                    await call(client, "sendMessage", chat_id=chat, text=message)
                await notify(state, chat, orders, low, send)
            except TelegramError as exc:
                logging.warning("Telegram API status %d", exc.status)
                delay = max(delay, exc.retry_after)
            except Exception as exc:
                logging.warning("Alert cycle failed (%s); will retry", type(exc).__name__)
            await asyncio.sleep(delay)


if __name__ == "__main__":
    asyncio.run(main())
