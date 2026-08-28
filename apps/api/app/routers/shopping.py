from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..db import get_db
from ..models import Category, Cocktail, RecipeIngredient
from ..schemas import ShoppingListRequest, ShoppingListResponse

router = APIRouter(prefix="/shopping-list", tags=["shopping-list"])

LOAD_OPTIONS = selectinload(Cocktail.ingredients).selectinload(
    RecipeIngredient.ingredient
)


@router.post("", response_model=ShoppingListResponse)
async def build_shopping_list(
    payload: ShoppingListRequest, db: AsyncSession = Depends(get_db)
):
    stmt = (
        select(Cocktail)
        .where(Cocktail.id.in_(payload.cocktail_ids))
        .options(LOAD_OPTIONS)
    )
    cocktails = (await db.execute(stmt)).scalars().all()

    agg: dict[int, dict] = {}
    for cocktail in cocktails:
        for ri in cocktail.ingredients:
            ing = ri.ingredient
            if ing is None or ing.in_stock:
                continue
            if not payload.include_optional and (not ri.is_required or ri.is_garnish):
                continue

            required = ri.is_required and not ri.is_garnish
            entry = agg.get(ing.id)
            if entry is None:
                agg[ing.id] = {
                    "ingredient_id": ing.id,
                    "name": ing.name,
                    "category": ing.category,
                    "is_required": required,
                    "is_garnish": ri.is_garnish,
                }
            else:
                entry["is_required"] = entry["is_required"] or required
                entry["is_garnish"] = entry["is_garnish"] or ri.is_garnish

    groups = []
    for cat in Category:
        items = [a for a in agg.values() if a["category"] == cat]
        if not items:
            continue
        items.sort(key=lambda x: x["name"])
        groups.append(
            {
                "category": cat,
                "items": [
                    {
                        "ingredient_id": a["ingredient_id"],
                        "name": a["name"],
                        "is_required": a["is_required"],
                        "is_garnish": a["is_garnish"],
                    }
                    for a in items
                ],
            }
        )

    return {"groups": groups}
