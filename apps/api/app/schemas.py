from pydantic import BaseModel, ConfigDict

from .models import Category


class IngredientBase(BaseModel):
    name: str
    category: Category
    in_stock: bool = False
    flavor_tags: list[str] = []


class IngredientCreate(IngredientBase):
    pass


class IngredientUpdate(BaseModel):
    name: str | None = None
    category: Category | None = None
    in_stock: bool | None = None
    flavor_tags: list[str] | None = None


class IngredientOut(IngredientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class IngredientList(BaseModel):
    items: list[IngredientOut]


class MetaOut(BaseModel):
    categories: list[str]
    templates: list[str]
    units: list[str]
