import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import (
    Category,
    Cocktail,
    DiyTask,
    DiyTaskKind,
    DiyTaskStatus,
    FlavorNode,
    Ingredient,
    RecipeIngredient,
    Source,
)
from ..schemas import DiyTaskCreate, DiyTaskList, DiyTaskOut, DiyTaskUpdate
from .cocktails import _detail, _load_cocktail

router = APIRouter(prefix="/diy", tags=["diy"])


@router.post("/tasks", response_model=DiyTaskOut)
async def create_diy_task(
    payload: DiyTaskCreate, db: AsyncSession = Depends(get_db)
):
    if payload.center_node_id is not None:
        node = await db.get(FlavorNode, payload.center_node_id)
        if node is None:
            raise HTTPException(status_code=404, detail="风味节点不存在")

    task = DiyTask(
        prompt=payload.prompt,
        center_node_id=payload.center_node_id,
        kind=payload.kind,
        conversation_id=payload.conversation_id,
        parent_task_id=payload.parent_task_id,
        status=DiyTaskStatus.queued,
    )
    db.add(task)
    await db.flush()
    # 首条 discuss 任务用自己的 id 作为 conversation_id，后续轮次复用
    if task.conversation_id is None and task.kind == DiyTaskKind.discuss:
        task.conversation_id = task.id
    await db.commit()
    await db.refresh(task)
    return task


@router.get("/tasks", response_model=DiyTaskList)
async def list_diy_tasks(
    status: DiyTaskStatus | None = Query(default=None),
    conversation_id: int | None = Query(default=None),
    limit: int = Query(default=5, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(DiyTask)
    if status is not None:
        stmt = stmt.where(DiyTask.status == status)
    if conversation_id is not None:
        stmt = stmt.where(DiyTask.conversation_id == conversation_id)
    stmt = stmt.order_by(DiyTask.id).limit(limit)
    result = await db.execute(stmt)
    return {"items": result.scalars().all()}


@router.get("/tasks/{task_id}", response_model=DiyTaskOut)
async def get_diy_task(task_id: int, db: AsyncSession = Depends(get_db)):
    task = await db.get(DiyTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="任务不存在")
    return task


@router.patch("/tasks/{task_id}", response_model=DiyTaskOut)
async def update_diy_task(
    task_id: int, payload: DiyTaskUpdate, db: AsyncSession = Depends(get_db)
):
    task = await db.get(DiyTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="任务不存在")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(task, key, value)
    await db.commit()
    await db.refresh(task)
    return task


def _map_category(value: str | None) -> Category:
    v = (value or "").strip().lower().replace(" ", "_")
    try:
        return Category(v)
    except ValueError:
        pass
    if "spirit" in v or v in ("gin", "vodka", "rum", "whiskey", "whisky", "tequila", "brandy"):
        return Category.base_spirit
    if "juice" in v or "citrus" in v or "fruit" in v:
        return Category.fruit_juice
    if "milk" in v or "cream" in v or "dairy" in v or "egg" in v:
        return Category.dairy
    if "soda" in v or "water" in v or "tonic" in v:
        return Category.soda
    if "liqueur" in v or "cordial" in v or "amaro" in v or "vermouth" in v:
        return Category.liqueur
    if "syrup" in v or "sugar" in v or "honey" in v:
        return Category.syrup
    if "bitter" in v:
        return Category.bitters
    return Category.garnish_other


@router.post("/tasks/{task_id}/apply")
async def apply_diy_task(task_id: int, db: AsyncSession = Depends(get_db)):
    task = await db.get(DiyTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="任务不存在")

    if task.applied_cocktail_id is not None:
        existing = await _load_cocktail(task.applied_cocktail_id, db)
        if existing is not None:
            return _detail(existing)

    if task.status != DiyTaskStatus.done or not task.result_json:
        raise HTTPException(status_code=400, detail="任务尚未完成")

    try:
        recipe = json.loads(task.result_json)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="配方 JSON 无效")

    ingredients = recipe.get("ingredients") or []
    if not ingredients:
        raise HTTPException(status_code=400, detail="配方缺少材料")

    name_to_ingredient: dict[str, Ingredient] = {}
    for item in ingredients:
        name = (item.get("name") or "").strip()
        if not name:
            raise HTTPException(status_code=400, detail="材料名不能为空")
        ingredient = await db.scalar(
            select(Ingredient).where(Ingredient.name == name)
        )
        if ingredient is None:
            ingredient = Ingredient(
                name=name,
                category=_map_category(item.get("category")),
                in_stock=False,
                flavor_tags=[],
                abv=None,
            )
            db.add(ingredient)
            await db.flush()
        name_to_ingredient[name] = ingredient

    cocktail = Cocktail(
        name=recipe.get("name") or "DIY 配方",
        sweet_sour=recipe.get("sweet_sour", 5),
        richness=recipe.get("richness", 5),
        alcohol_perception=recipe.get("alcohol_perception", 5),
        abv=recipe.get("abv"),
        tags=[],
        image_url=None,
        source=Source.diy,
        notes=recipe.get("reasoning"),
        steps=recipe.get("steps"),
    )
    db.add(cocktail)
    await db.flush()

    for idx, item in enumerate(ingredients):
        name = (item.get("name") or "").strip()
        db.add(
            RecipeIngredient(
                cocktail_id=cocktail.id,
                ingredient_id=name_to_ingredient[name].id,
                amount=item.get("amount"),
                unit=item.get("unit") or "适量",
                is_required=bool(item.get("is_required", True)),
                is_garnish=bool(item.get("is_garnish", False)),
                note=item.get("note"),
                position=idx,
            )
        )

    task.applied_cocktail_id = cocktail.id
    await db.commit()

    loaded = await _load_cocktail(cocktail.id, db)
    return _detail(loaded)
