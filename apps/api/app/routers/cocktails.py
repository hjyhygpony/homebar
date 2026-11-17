from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..db import get_db
from ..models import Category, Cocktail, Ingredient, RecipeIngredient, Source
from ..schemas import CocktailCreate, CocktailDetail, CocktailList, CocktailUpdate

router = APIRouter(prefix="/cocktails", tags=["cocktails"])

LOAD_OPTIONS = selectinload(Cocktail.ingredients).selectinload(
    RecipeIngredient.ingredient
)


def _base_spirits(cocktail: Cocktail) -> list[str]:
    names: list[str] = []
    for ri in cocktail.ingredients:
        ing = ri.ingredient
        if (
            ing is not None
            and ing.category == Category.base_spirit
            and ing.name not in names
        ):
            names.append(ing.name)
    return names


def _key_ingredients(cocktail: Cocktail) -> list[str]:
    names: list[str] = []
    for ri in sorted(cocktail.ingredients, key=lambda ri: ri.position):
        ing = ri.ingredient
        if (
            ing is not None
            and ri.is_required
            and not ri.is_garnish
            and ing.category != Category.base_spirit
        ):
            names.append(ing.name)
    return names


def _computed_abv(cocktail: Cocktail) -> float | None:
    total = 0.0
    alcohol = 0.0
    has_abv = False
    for ri in cocktail.ingredients:
        if ri.amount is None or ri.is_garnish:
            continue
        if ri.unit not in ("ml", "g"):
            continue
        total += ri.amount
        abv = ri.ingredient.abv if ri.ingredient is not None else None
        if abv is not None:
            has_abv = True
            alcohol += ri.amount * abv / 100
    if total == 0 or not has_abv:
        return None
    return round(alcohol / total * 100, 1)


def _summary(cocktail: Cocktail) -> dict:
    return {
        "id": cocktail.id,
        "name": cocktail.name,
        "sweet_sour": cocktail.sweet_sour,
        "richness": cocktail.richness,
        "alcohol_perception": cocktail.alcohol_perception,
        "abv": cocktail.abv,
        "computed_abv": _computed_abv(cocktail),
        "source": cocktail.source,
        "tags": cocktail.tags,
        "base_spirits": _base_spirits(cocktail),
        "key_ingredients": _key_ingredients(cocktail),
        "image_url": cocktail.image_url,
    }


def _detail(cocktail: Cocktail) -> dict:
    data = _summary(cocktail)
    data.update(
        method=cocktail.method,
        glassware=cocktail.glassware,
        garnish=cocktail.garnish,
        steps=cocktail.steps,
        notes=cocktail.notes,
    )
    data["ingredients"] = [
        {
            "ingredient_id": ri.ingredient_id,
            "name": ri.ingredient.name,
            "category": ri.ingredient.category,
            "amount": ri.amount,
            "unit": ri.unit,
            "is_required": ri.is_required,
            "is_garnish": ri.is_garnish,
            "note": ri.note,
            "in_stock": ri.ingredient.in_stock,
        }
        for ri in cocktail.ingredients
        if ri.ingredient is not None
    ]
    return data


async def _load_cocktail(cocktail_id: int, db: AsyncSession) -> Cocktail | None:
    stmt = (
        select(Cocktail)
        .options(LOAD_OPTIONS)
        .where(Cocktail.id == cocktail_id)
    )
    return await db.scalar(stmt)


async def _ensure_ingredients_exist(
    db: AsyncSession, ingredient_ids: list[int]
) -> None:
    if not ingredient_ids:
        return
    stmt = select(Ingredient.id).where(Ingredient.id.in_(ingredient_ids))
    found = set((await db.execute(stmt)).scalars().all())
    missing = [i for i in ingredient_ids if i not in found]
    if missing:
        raise HTTPException(status_code=400, detail=f"材料不存在: {missing}")


def _ingredient_filter_condition(
    ingredient_id: int, filter_mode: str
):
    cond = (
        select(RecipeIngredient.id)
        .where(
            RecipeIngredient.cocktail_id == Cocktail.id,
            RecipeIngredient.ingredient_id == ingredient_id,
        )
        .exists()
    )
    return ~cond if filter_mode == "exclude" else cond


@router.get("", response_model=CocktailList)
async def list_cocktails(
    q: str | None = Query(default=None),
    ingredient_id: int | None = Query(default=None),
    ingredient_filter: Literal["include", "exclude"] = Query(default="include"),
    sweet_sour_min: int | None = Query(default=None),
    sweet_sour_max: int | None = Query(default=None),
    richness_min: int | None = Query(default=None),
    richness_max: int | None = Query(default=None),
    base_spirit: str | None = Query(default=None),
    alcohol_free: bool | None = Query(default=None),
    source: Source | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Cocktail).options(LOAD_OPTIONS)

    if q:
        stmt = stmt.where(Cocktail.name.ilike(f"%{q}%"))
    if ingredient_id is not None:
        stmt = stmt.where(_ingredient_filter_condition(ingredient_id, ingredient_filter))
    if base_spirit:
        has_base_spirit = (
            select(RecipeIngredient.id)
            .join(Ingredient, Ingredient.id == RecipeIngredient.ingredient_id)
            .where(
                RecipeIngredient.cocktail_id == Cocktail.id,
                Ingredient.category == Category.base_spirit,
                Ingredient.name == base_spirit,
            )
            .exists()
        )
        stmt = stmt.where(has_base_spirit)
    if alcohol_free is True:
        has_base_spirit = (
            select(RecipeIngredient.id)
            .join(Ingredient, Ingredient.id == RecipeIngredient.ingredient_id)
            .where(
                RecipeIngredient.cocktail_id == Cocktail.id,
                Ingredient.category == Category.base_spirit,
            )
            .exists()
        )
        stmt = stmt.where(~has_base_spirit)
    if sweet_sour_min is not None:
        stmt = stmt.where(Cocktail.sweet_sour >= sweet_sour_min)
    if sweet_sour_max is not None:
        stmt = stmt.where(Cocktail.sweet_sour <= sweet_sour_max)
    if richness_min is not None:
        stmt = stmt.where(Cocktail.richness >= richness_min)
    if richness_max is not None:
        stmt = stmt.where(Cocktail.richness <= richness_max)
    if source is not None:
        stmt = stmt.where(Cocktail.source == source)

    stmt = stmt.order_by(Cocktail.id)
    cocktails = (await db.execute(stmt)).scalars().all()
    return {"items": [_summary(c) for c in cocktails]}


@router.post("", response_model=CocktailDetail)
async def create_cocktail(
    payload: CocktailCreate, db: AsyncSession = Depends(get_db)
):
    data = payload.model_dump()
    ingredients = data.pop("ingredients")

    await _ensure_ingredients_exist(db, [ri["ingredient_id"] for ri in ingredients])

    cocktail = Cocktail(**data)
    db.add(cocktail)
    await db.flush()

    for idx, ri in enumerate(ingredients):
        db.add(
            RecipeIngredient(
                cocktail_id=cocktail.id,
                ingredient_id=ri["ingredient_id"],
                amount=ri["amount"],
                unit=ri["unit"],
                is_required=ri["is_required"],
                is_garnish=ri["is_garnish"],
                note=ri["note"],
                position=idx,
            )
        )
    await db.commit()

    return _detail(await _load_cocktail(cocktail.id, db))


@router.get("/{cocktail_id}", response_model=CocktailDetail)
async def get_cocktail(cocktail_id: int, db: AsyncSession = Depends(get_db)):
    cocktail = await _load_cocktail(cocktail_id, db)
    if cocktail is None:
        raise HTTPException(status_code=404, detail="酒不存在")
    return _detail(cocktail)


@router.patch("/{cocktail_id}", response_model=CocktailDetail)
async def update_cocktail(
    cocktail_id: int, payload: CocktailUpdate, db: AsyncSession = Depends(get_db)
):
    cocktail = await db.get(Cocktail, cocktail_id)
    if cocktail is None:
        raise HTTPException(status_code=404, detail="酒不存在")

    data = payload.model_dump(exclude_unset=True, exclude={"ingredients"})

    for key, value in data.items():
        setattr(cocktail, key, value)

    if payload.ingredients is not None:
        ingredients = payload.ingredients
        await _ensure_ingredients_exist(db, [ri.ingredient_id for ri in ingredients])
        await db.execute(
            delete(RecipeIngredient).where(RecipeIngredient.cocktail_id == cocktail_id)
        )
        for idx, ri in enumerate(ingredients):
            db.add(
                RecipeIngredient(
                    cocktail_id=cocktail_id,
                    ingredient_id=ri.ingredient_id,
                    amount=ri.amount,
                    unit=ri.unit,
                    is_required=ri.is_required,
                    is_garnish=ri.is_garnish,
                    note=ri.note,
                    position=idx,
                )
            )

    await db.commit()
    return _detail(await _load_cocktail(cocktail_id, db))


@router.delete("/{cocktail_id}", status_code=204)
async def delete_cocktail(cocktail_id: int, db: AsyncSession = Depends(get_db)):
    cocktail = await db.scalar(
        select(Cocktail)
        .options(selectinload(Cocktail.ingredients))
        .where(Cocktail.id == cocktail_id)
    )
    if cocktail is None:
        raise HTTPException(status_code=404, detail="酒不存在")
    await db.delete(cocktail)
    await db.commit()
    return Response(status_code=204)
