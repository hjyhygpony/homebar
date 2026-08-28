import enum

from sqlalchemy import JSON, Boolean, Enum, String
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Category(str, enum.Enum):
    base_spirit = "base_spirit"
    liqueur = "liqueur"
    syrup = "syrup"
    fruit_juice = "fruit_juice"
    dairy = "dairy"
    soda = "soda"
    bitters = "bitters"
    garnish_other = "garnish_other"


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True)
    category: Mapped[Category] = mapped_column(
        Enum(Category, native_enum=False, length=32), index=True
    )
    in_stock: Mapped[bool] = mapped_column(Boolean, default=False)
    flavor_tags: Mapped[list] = mapped_column(JSON, default=list)
