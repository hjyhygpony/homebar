from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import Category, Ingredient
from ..schemas import IngredientCreate, IngredientList, IngredientOut, IngredientUpdate

router = APIRouter(prefix="/ingredients", tags=["ingredients"])


@router.get("", response_model=IngredientList)
async def list_ingredients(
    q: str | None = Query(default=None),
    category: Category | None = Query(default=None),
    in_stock: bool | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Ingredient)
    if q:
        stmt = stmt.where(Ingredient.name.ilike(f"%{q}%"))
    if category is not None:
        stmt = stmt.where(Ingredient.category == category)
    if in_stock is not None:
        stmt = stmt.where(Ingredient.in_stock == in_stock)
    stmt = stmt.order_by(Ingredient.id)
    result = await db.execute(stmt)
    return {"items": result.scalars().all()}


@router.post("", response_model=IngredientOut)
async def create_ingredient(
    payload: IngredientCreate, db: AsyncSession = Depends(get_db)
):
    exists = await db.scalar(select(Ingredient).where(Ingredient.name == payload.name))
    if exists is not None:
        raise HTTPException(status_code=409, detail="材料名已存在")
    ingredient = Ingredient(**payload.model_dump())
    db.add(ingredient)
    await db.commit()
    await db.refresh(ingredient)
    return ingredient


@router.get("/{ingredient_id}", response_model=IngredientOut)
async def get_ingredient(ingredient_id: int, db: AsyncSession = Depends(get_db)):
    ingredient = await db.get(Ingredient, ingredient_id)
    if ingredient is None:
        raise HTTPException(status_code=404, detail="材料不存在")
    return ingredient


@router.patch("/{ingredient_id}", response_model=IngredientOut)
async def update_ingredient(
    ingredient_id: int, payload: IngredientUpdate, db: AsyncSession = Depends(get_db)
):
    ingredient = await db.get(Ingredient, ingredient_id)
    if ingredient is None:
        raise HTTPException(status_code=404, detail="材料不存在")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] != ingredient.name:
        exists = await db.scalar(
            select(Ingredient).where(
                Ingredient.name == data["name"], Ingredient.id != ingredient_id
            )
        )
        if exists is not None:
            raise HTTPException(status_code=409, detail="材料名已存在")

    for key, value in data.items():
        setattr(ingredient, key, value)
    await db.commit()
    await db.refresh(ingredient)
    return ingredient


@router.delete("/{ingredient_id}", status_code=204)
async def delete_ingredient(ingredient_id: int, db: AsyncSession = Depends(get_db)):
    ingredient = await db.get(Ingredient, ingredient_id)
    if ingredient is None:
        raise HTTPException(status_code=404, detail="材料不存在")
    await db.delete(ingredient)
    await db.commit()
    return Response(status_code=204)
