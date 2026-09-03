import asyncio

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Category, Cocktail, Ingredient, RecipeIngredient, Source

# 材料：(name, category, in_stock)
# 装饰/可选类材料 in_stock=False，覆盖「装饰缺料不影响可制作」场景。
INGREDIENTS = [
    # 原有（Ticket 3 及更早）
    ("白朗姆", Category.base_spirit, True),
    ("威士忌", Category.base_spirit, True),
    ("桂花蜜", Category.syrup, False),
    ("柠檬汁", Category.fruit_juice, True),
    ("蛋清", Category.garnish_other, False),
    # Ticket 5b 新增（#2–#9）
    ("金酒", Category.base_spirit, True),
    ("白酒", Category.base_spirit, True),
    ("泸州老窖", Category.base_spirit, True),
    ("朗姆", Category.base_spirit, True),
    ("萨诺蒂", Category.liqueur, True),
    ("百利甜", Category.liqueur, True),
    ("咖啡利口酒", Category.liqueur, False),
    ("蜜多利", Category.liqueur, True),
    ("香蕉利口酒", Category.liqueur, True),
    ("牛奶", Category.dairy, True),
    ("奶砖", Category.dairy, False),
    ("可尔必思", Category.dairy, True),
    ("炭烧酸奶", Category.dairy, True),
    ("淡奶油", Category.dairy, True),
    ("蜂蜜", Category.syrup, True),
    ("接骨木糖浆", Category.syrup, True),
    ("黄瓜糖浆", Category.syrup, True),
    ("百香果玫瑰栀子花糖浆", Category.syrup, True),
    ("扁桃仁糖浆", Category.syrup, True),
    ("青瓜糖浆", Category.syrup, True),
    ("梨", Category.fruit_juice, True),
    ("黄瓜汁", Category.fruit_juice, True),
    ("苹果汁", Category.fruit_juice, True),
    ("蔓越莓汁", Category.fruit_juice, True),
    ("青柠汁", Category.fruit_juice, True),
    ("冰块", Category.garnish_other, False),
    ("巧克力碎冰", Category.garnish_other, False),
    ("焙茶", Category.garnish_other, True),
    ("气泡水", Category.soda, True),
]

# 配方：ingredients 为 (材料名, amount, unit, is_required, is_garnish, note)
# amount=None 表示定性量，unit 存描述。
COCKTAILS = [
    {
        "name": "威士忌 shot",
        "glassware": "shot杯",
        "sweet_sour": 7,
        "richness": 8,
        "alcohol_perception": 4,
        "abv": 13.0,
        "ingredients": [
            ("威士忌", 30.0, "ml", True, False, None),
            ("萨诺蒂", 5.0, "ml", True, False, "原文「萨诺蒂」，疑为 Sambuca（桑布卡茴香利口酒）"),
            ("牛奶", 60.0, "ml", True, False, None),
            ("百利甜", 30.0, "ml", True, False, None),
            ("奶砖", None, "顶部", False, True, None),
            ("冰块", None, "小碎冰", False, True, None),
            ("咖啡利口酒", None, "淋上", False, True, None),
            ("巧克力碎冰", None, "淋上", False, True, None),
        ],
    },
    {
        "name": "白酒可尔必思",
        "sweet_sour": 6,
        "richness": 4,
        "alcohol_perception": 6,
        "abv": 15.0,
        "ingredients": [
            ("金酒", 45.0, "ml", True, False, None),
            ("白酒", 45.0, "ml", True, False, None),
            ("蜂蜜", 20.0, "ml", True, False, None),
            ("柠檬汁", 20.0, "ml", True, False, None),
            ("可尔必思", 60.0, "ml", True, False, None),
            ("气泡水", None, "补满", True, False, None),
            ("梨", None, "半个", False, False, None),
        ],
    },
    {
        "name": "蜜多利黄瓜金酒",
        "sweet_sour": 6,
        "richness": 4,
        "alcohol_perception": 3,
        "abv": 12.0,
        "ingredients": [
            ("蜜多利", 30.0, "ml", True, False, None),
            ("金酒", 30.0, "ml", True, False, None),
            ("接骨木糖浆", 10.0, "ml", True, False, None),
            ("黄瓜糖浆", 10.0, "ml", True, False, None),
            ("黄瓜汁", 30.0, "ml", True, False, None),
            ("苹果汁", 30.0, "ml", True, False, None),
            ("柠檬汁", 25.0, "ml", True, False, None),
        ],
    },
    {
        "name": "焙茶酸奶奶洗",
        "notes": "奶洗",
        "sweet_sour": 4,
        "richness": 8,
        "alcohol_perception": 4,
        "abv": 10.0,
        "ingredients": [
            ("炭烧酸奶", 150.0, "g", True, False, None),
            ("泸州老窖", 30.0, "ml", True, False, None),
            ("焙茶", 3.0, "g", True, False, None),
            ("柠檬汁", 20.0, "ml", True, False, None),
            ("接骨木糖浆", None, "适量", True, False, None),
        ],
    },
    {
        "name": "蔓越莓蛋清金酒",
        "sweet_sour": 5,
        "richness": 6,
        "alcohol_perception": 5,
        "abv": 18.0,
        "ingredients": [
            ("金酒", 60.0, "ml", True, False, None),
            ("蔓越莓汁", 30.0, "ml", True, False, None),
            ("百香果玫瑰栀子花糖浆", 10.0, "ml", True, False, None),
            ("蛋清", None, "适量", False, False, None),
            ("淡奶油", None, "适量", False, False, None),
            ("柠檬汁", None, "适量", True, False, None),
        ],
    },
    {
        "name": "威士忌香蕉扁桃仁",
        "sweet_sour": 5,
        "richness": 5,
        "alcohol_perception": 6,
        "abv": 20.0,
        "ingredients": [
            ("威士忌", 45.0, "ml", True, False, None),
            ("香蕉利口酒", 10.0, "ml", True, False, None),
            ("扁桃仁糖浆", 10.0, "ml", True, False, None),
            ("柠檬汁", None, "适量", True, False, None),
        ],
    },
    {
        "name": "朗姆青瓜苹果",
        "sweet_sour": 6,
        "richness": 3,
        "alcohol_perception": 2,
        "abv": 8.0,
        "ingredients": [
            ("朗姆", 15.0, "ml", True, False, None),
            ("青瓜糖浆", 15.0, "ml", True, False, None),
            ("柠檬汁", 15.0, "ml", True, False, None),
            ("苹果汁", 45.0, "ml", True, False, None),
        ],
    },
    {
        "name": "香蕉朗姆青柠",
        "sweet_sour": 5,
        "richness": 3,
        "alcohol_perception": 3,
        "abv": 10.0,
        "ingredients": [
            ("香蕉利口酒", 30.0, "ml", True, False, None),
            ("朗姆", 30.0, "ml", True, False, None),
            ("青柠汁", 21.0, "ml", True, False, None),
            ("气泡水", None, "补满", True, False, None),
        ],
    },
]


async def main() -> None:
    async with SessionLocal() as session:
        for name, category, in_stock in INGREDIENTS:
            exists = await session.scalar(
                select(Ingredient).where(Ingredient.name == name)
            )
            if exists is None:
                session.add(
                    Ingredient(name=name, category=category, in_stock=in_stock)
                )
        await session.commit()

        for spec in COCKTAILS:
            exists = await session.scalar(
                select(Cocktail).where(Cocktail.name == spec["name"])
            )
            if exists is not None:
                continue

            cocktail = Cocktail(
                name=spec["name"],
                glassware=spec.get("glassware"),
                notes=spec.get("notes"),
                sweet_sour=spec["sweet_sour"],
                richness=spec["richness"],
                alcohol_perception=spec["alcohol_perception"],
                abv=spec["abv"],
                tags=[],
                image_url=None,
                source=Source.manual,
            )
            session.add(cocktail)
            await session.flush()

            for idx, (ing_name, amount, unit, is_required, is_garnish, note) in enumerate(
                spec["ingredients"]
            ):
                ingredient = await session.scalar(
                    select(Ingredient).where(Ingredient.name == ing_name)
                )
                if ingredient is None:
                    raise RuntimeError(f"材料未 seed: {ing_name}")
                session.add(
                    RecipeIngredient(
                        cocktail_id=cocktail.id,
                        ingredient_id=ingredient.id,
                        amount=amount,
                        unit=unit,
                        is_required=is_required,
                        is_garnish=is_garnish,
                        note=note,
                        position=idx,
                    )
                )
        await session.commit()


if __name__ == "__main__":
    asyncio.run(main())
