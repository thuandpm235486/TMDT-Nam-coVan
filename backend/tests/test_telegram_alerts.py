import sqlite3
from decimal import Decimal
from unittest.mock import AsyncMock

import pytest

from app.telegram_alerts import notify, pairing_chat


def test_pair_only_explicit_unique_chat():
    def message(chat, text):
        return {"message": {"chat": {"id": chat}, "text": text}}
    assert pairing_chat([message(1, "/start"), message(2, "/start secret")], "secret") == "2"
    assert pairing_chat([message(1, "secret"), message(2, "secret")], "secret") is None


async def test_retry_and_stock_crossings():
    state = sqlite3.connect(":memory:")
    state.execute("CREATE TABLE events(chat TEXT,key TEXT,PRIMARY KEY(chat,key))")
    orders = {"old": Decimal(12300)}
    low = {"SKU": (Decimal(4), "hộp")}
    send = AsyncMock()
    await notify(state, "1", orders, low, send)
    assert send.await_count == 2
    await notify(state, "1", orders, low, send)
    assert send.await_count == 2
    orders["new"] = Decimal(4000)
    send.side_effect = RuntimeError("offline")
    with pytest.raises(RuntimeError):
        await notify(state, "1", orders, {}, send)
    send.side_effect = None
    await notify(state, "1", orders, {}, send)
    assert "new" in send.await_args.args[0]
    await notify(state, "1", orders, low, send)
    assert "SKU" in send.await_args.args[0]
