import asyncio

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Category, Ingredient

SEED = [
    ("白朗姆", Category.base_spirit, True),
    ("威士忌", Category.base_spirit, True),
    ("桂花蜜", Category.syrup, False),
    ("柠檬汁", Category.fruit_juice, True),
    ("蛋清", Category.garnish_other, False),
]


async def main() -> None:
    async with SessionLocal() as session:
        for name, category, in_stock in SEED:
            exists = await session.scalar(
                select(Ingredient).where(Ingredient.name == name)
            )
            if exists is None:
                session.add(
                    Ingredient(name=name, category=category, in_stock=in_stock)
                )
        await session.commit()


if __name__ == "__main__":
    asyncio.run(main())
