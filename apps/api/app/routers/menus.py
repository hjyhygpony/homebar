from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import Menu
from ..schemas import MenuCreate, MenuList, MenuOut, MenuUpdate

router = APIRouter(prefix="/menus", tags=["menus"])


@router.get("", response_model=MenuList)
async def list_menus(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Menu).order_by(Menu.id))
    return {"items": result.scalars().all()}


@router.post("", response_model=MenuOut)
async def create_menu(payload: MenuCreate, db: AsyncSession = Depends(get_db)):
    menu = Menu(**payload.model_dump())
    db.add(menu)
    await db.commit()
    await db.refresh(menu)
    return menu


@router.get("/{menu_id}", response_model=MenuOut)
async def get_menu(menu_id: int, db: AsyncSession = Depends(get_db)):
    menu = await db.get(Menu, menu_id)
    if menu is None:
        raise HTTPException(status_code=404, detail="菜单不存在")
    return menu


@router.patch("/{menu_id}", response_model=MenuOut)
async def update_menu(
    menu_id: int, payload: MenuUpdate, db: AsyncSession = Depends(get_db)
):
    menu = await db.get(Menu, menu_id)
    if menu is None:
        raise HTTPException(status_code=404, detail="菜单不存在")

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(menu, key, value)
    await db.commit()
    await db.refresh(menu)
    return menu


@router.delete("/{menu_id}", status_code=204)
async def delete_menu(menu_id: int, db: AsyncSession = Depends(get_db)):
    menu = await db.get(Menu, menu_id)
    if menu is None:
        raise HTTPException(status_code=404, detail="菜单不存在")
    await db.delete(menu)
    await db.commit()
    return Response(status_code=204)
