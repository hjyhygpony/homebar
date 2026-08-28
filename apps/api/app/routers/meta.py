from fastapi import APIRouter

from ..models import Category
from ..schemas import MetaOut

router = APIRouter(tags=["meta"])

TEMPLATES = ["minimal", "retro", "sketch", "neon"]

UNITS = [
    "ml",
    "g",
    "片",
    "块",
    "个",
    "dash",
    "barspoon",
    "oz",
    "适量",
    "补满",
    "一个底",
    "淋上",
    "顶部",
]


@router.get("/meta", response_model=MetaOut)
async def get_meta():
    return {
        "categories": [c.value for c in Category],
        "templates": TEMPLATES,
        "units": UNITS,
    }
