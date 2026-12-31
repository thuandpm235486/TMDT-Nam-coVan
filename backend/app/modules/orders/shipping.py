"""Local delivery estimates, independent of any carrier integration."""

from collections.abc import Iterable

SHIPPING_METHOD = "standard"
SHIPPING_LABEL = "Giao nhanh"
ETA_MIN_DAYS = 2
ETA_MAX_DAYS = 4
BASE_FEE = 30_000
ADDITIONAL_FEE = 5_000
FALLBACK_WEIGHT_GRAMS = 500
MAX_TOTAL_WEIGHT_GRAMS = 1_000_000
CARRIERS = {"ghn": "Giao Hàng Nhanh (GHN)", "ghtk": "Giao Hàng Tiết Kiệm (GHTK)"}


def estimate_shipping(items: Iterable[tuple[int, int]]) -> dict:
    total_weight = 0
    assumed_weight = False
    for weight, quantity in items:
        if weight <= 0:
            weight = FALLBACK_WEIGHT_GRAMS
            assumed_weight = True
        total_weight += weight * quantity
    extra_steps = (max(0, total_weight - 1000) + 499) // 500
    return {"code": SHIPPING_METHOD, "label": SHIPPING_LABEL, "fee": BASE_FEE + extra_steps * ADDITIONAL_FEE,
            "total_weight_grams": total_weight, "weight_estimated": assumed_weight,
            "eta_min_days": ETA_MIN_DAYS, "eta_max_days": ETA_MAX_DAYS}
