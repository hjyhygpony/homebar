from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .models import (
    FLAVOR_CATEGORIES,
    Category,
    DiyTaskKind,
    DiyTaskStatus,
    Source,
    Template,
)


class IngredientBase(BaseModel):
    name: str
    category: Category
    in_stock: bool = False
    flavor_tags: list[str] = []
    abv: float | None = Field(default=None, ge=0, le=100)


class IngredientCreate(IngredientBase):
    pass


class IngredientUpdate(BaseModel):
    name: str | None = None
    category: Category | None = None
    in_stock: bool | None = None
    flavor_tags: list[str] | None = None
    abv: float | None = Field(default=None, ge=0, le=100)


class IngredientOut(IngredientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class IngredientList(BaseModel):
    items: list[IngredientOut]


class MetaOut(BaseModel):
    categories: list[str]
    templates: list[str]
    units: list[str]


class RecipeIngredientIn(BaseModel):
    ingredient_id: int
    amount: float | None = None
    unit: str
    is_required: bool = True
    is_garnish: bool = False
    note: str | None = None


class CocktailBase(BaseModel):
    name: str
    sweet_sour: int = Field(ge=0, le=10)
    richness: int = Field(ge=0, le=10)
    alcohol_perception: int = Field(ge=0, le=10)
    abv: float | None = Field(default=None, ge=0)
    tags: list[str] = []
    image_url: str | None = None
    source: Source = Source.manual


class CocktailCreate(CocktailBase):
    method: str | None = None
    glassware: str | None = None
    garnish: str | None = None
    steps: str | None = None
    notes: str | None = None
    ingredients: list[RecipeIngredientIn] = Field(min_length=1)


class CocktailUpdate(BaseModel):
    name: str | None = None
    method: str | None = None
    glassware: str | None = None
    garnish: str | None = None
    steps: str | None = None
    sweet_sour: int | None = Field(default=None, ge=0, le=10)
    richness: int | None = Field(default=None, ge=0, le=10)
    alcohol_perception: int | None = Field(default=None, ge=0, le=10)
    abv: float | None = Field(default=None, ge=0)
    tags: list[str] | None = None
    image_url: str | None = None
    source: Source | None = None
    notes: str | None = None
    ingredients: list[RecipeIngredientIn] | None = Field(default=None, min_length=1)


class CocktailSummary(BaseModel):
    id: int
    name: str
    sweet_sour: int
    richness: int
    alcohol_perception: int
    abv: float | None
    computed_abv: float | None
    source: Source
    tags: list[str]
    base_spirits: list[str]
    key_ingredients: list[str]
    image_url: str | None


class RecipeIngredientOut(BaseModel):
    ingredient_id: int
    name: str
    category: Category
    amount: float | None
    unit: str
    is_required: bool
    is_garnish: bool
    note: str | None
    in_stock: bool


class CocktailDetail(CocktailSummary):
    method: str | None
    glassware: str | None
    garnish: str | None
    steps: str | None
    notes: str | None
    ingredients: list[RecipeIngredientOut]


class CocktailList(BaseModel):
    items: list[CocktailSummary]


class ShoppingListRequest(BaseModel):
    cocktail_ids: list[int]
    include_optional: bool = True


class ShoppingListItem(BaseModel):
    ingredient_id: int
    name: str
    is_required: bool
    is_garnish: bool


class ShoppingListGroup(BaseModel):
    category: Category
    items: list[ShoppingListItem]


class ShoppingListResponse(BaseModel):
    groups: list[ShoppingListGroup]


class MenuCreate(BaseModel):
    name: str
    template: Template
    background_image_url: str | None = None
    cocktail_ids: list[int] = []


class MenuUpdate(BaseModel):
    name: str | None = None
    template: Template | None = None
    background_image_url: str | None = None
    cocktail_ids: list[int] | None = None


class MenuOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    template: Template
    background_image_url: str | None
    cocktail_ids: list[int]
    created_at: datetime


class MenuList(BaseModel):
    items: list[MenuOut]


class FlavorNodeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    name_zh: str | None
    category: str | None
    description: str | None


class FlavorNodeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    name_zh: str | None = Field(default=None, max_length=255)
    category: str | None = None

    @field_validator("name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("风味名不能为空")
        return stripped

    @field_validator("name_zh")
    @classmethod
    def _normalize_name_zh(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None

    @field_validator("category")
    @classmethod
    def _check_category(cls, value: str | None) -> str | None:
        if value is not None and value not in FLAVOR_CATEGORIES:
            raise ValueError("分类必须是 16 个风味类别之一")
        return value


class FlavorEdgeCreate(BaseModel):
    source_id: int
    target_id: int
    strength: int = Field(default=1, ge=1)
    note: str | None = None


class FlavorNodeList(BaseModel):
    items: list[FlavorNodeOut]


class FlavorEdgeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: int
    target_id: int
    strength: int
    source_ref: str
    note: str | None


class FlavorNeighbors(BaseModel):
    nodes: list[FlavorNodeOut]
    edges: list[FlavorEdgeOut]


class KnowledgeSearchRequest(BaseModel):
    query: str
    limit: int = Field(default=5, ge=1, le=20)


class KnowledgeSearchItem(BaseModel):
    book: str
    chapter: str
    content: str
    score: float


class KnowledgeSearchResponse(BaseModel):
    items: list[KnowledgeSearchItem]


class DiyTaskCreate(BaseModel):
    prompt: str = Field(min_length=1)
    center_node_id: int | None = None
    kind: DiyTaskKind = DiyTaskKind.generate
    conversation_id: int | None = None
    parent_task_id: int | None = None


class DiyTaskUpdate(BaseModel):
    status: DiyTaskStatus | None = None
    result_json: str | None = None
    error: str | None = None
    cost_usd: float | None = None
    attempts: int | None = None


class DiyTaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    prompt: str
    center_node_id: int | None
    kind: DiyTaskKind
    conversation_id: int | None
    parent_task_id: int | None
    status: DiyTaskStatus
    result_json: str | None
    error: str | None
    cost_usd: float | None
    attempts: int
    applied_cocktail_id: int | None
    created_at: datetime
    updated_at: datetime


class DiyTaskList(BaseModel):
    items: list[DiyTaskOut]
