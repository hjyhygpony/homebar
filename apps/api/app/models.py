import enum
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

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


class Source(str, enum.Enum):
    manual = "manual"
    diy = "diy"


class Template(str, enum.Enum):
    minimal = "minimal"
    retro = "retro"
    sketch = "sketch"
    neon = "neon"


class DiyTaskStatus(str, enum.Enum):
    queued = "queued"
    running = "running"
    done = "done"
    failed = "failed"


class DiyTaskKind(str, enum.Enum):
    discuss = "discuss"
    generate = "generate"


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True)
    category: Mapped[Category] = mapped_column(
        Enum(Category, native_enum=False, length=32), index=True
    )
    in_stock: Mapped[bool] = mapped_column(Boolean, default=False)
    flavor_tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    abv: Mapped[float | None] = mapped_column(Float, nullable=True)


class Cocktail(Base):
    __tablename__ = "cocktails"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), index=True)
    method: Mapped[str | None] = mapped_column(String(255), nullable=True)
    glassware: Mapped[str | None] = mapped_column(String(255), nullable=True)
    garnish: Mapped[str | None] = mapped_column(String(255), nullable=True)
    steps: Mapped[str | None] = mapped_column(Text, nullable=True)
    sweet_sour: Mapped[int] = mapped_column(Integer)
    richness: Mapped[int] = mapped_column(Integer)
    alcohol_perception: Mapped[int] = mapped_column(Integer)
    abv: Mapped[float | None] = mapped_column(Float, nullable=True)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    image_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    source: Mapped[Source] = mapped_column(
        Enum(Source, native_enum=False, length=16), default=Source.manual
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    ingredients: Mapped[list["RecipeIngredient"]] = relationship(
        back_populates="cocktail",
        order_by="RecipeIngredient.position",
        cascade="all, delete-orphan",
    )


class RecipeIngredient(Base):
    __tablename__ = "recipe_ingredients"

    id: Mapped[int] = mapped_column(primary_key=True)
    cocktail_id: Mapped[int] = mapped_column(
        ForeignKey("cocktails.id", ondelete="CASCADE"), index=True
    )
    ingredient_id: Mapped[int] = mapped_column(
        ForeignKey("ingredients.id"), index=True
    )
    amount: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(64))
    is_required: Mapped[bool] = mapped_column(Boolean, default=True)
    is_garnish: Mapped[bool] = mapped_column(Boolean, default=False)
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)

    cocktail: Mapped["Cocktail"] = relationship(back_populates="ingredients")
    ingredient: Mapped["Ingredient"] = relationship()


class Menu(Base):
    __tablename__ = "menus"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    template: Mapped[Template] = mapped_column(
        Enum(Template, native_enum=False, length=16)
    )
    background_image_url: Mapped[str | None] = mapped_column(
        String(1024), nullable=True
    )
    cocktail_ids: Mapped[list[int]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


FLAVOR_CATEGORIES: tuple[str, ...] = (
    "Roasted",
    "Meaty",
    "Cheesy",
    "Earthy",
    "Mustardy",
    "Sulfurous",
    "Marine",
    "Brine & Salt",
    "Green & Grassy",
    "Spicy",
    "Woodland",
    "Fresh Fruity",
    "Creamy Fruity",
    "Citrusy",
    "Berry & Bush",
    "Floral Fruity",
)


class FlavorNode(Base):
    __tablename__ = "flavor_nodes"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True)
    name_zh: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


class FlavorEdge(Base):
    __tablename__ = "flavor_edges"
    __table_args__ = (UniqueConstraint("source_id", "target_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    source_id: Mapped[int] = mapped_column(
        ForeignKey("flavor_nodes.id", ondelete="CASCADE"), index=True
    )
    target_id: Mapped[int] = mapped_column(
        ForeignKey("flavor_nodes.id", ondelete="CASCADE"), index=True
    )
    strength: Mapped[int] = mapped_column(Integer, default=1)
    source_ref: Mapped[str] = mapped_column(
        String(255), default="The Flavor Thesaurus"
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"
    __table_args__ = (UniqueConstraint("book", "chapter", "position"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    book: Mapped[str] = mapped_column(String(255), index=True)
    chapter: Mapped[str] = mapped_column(String(255), index=True)
    content: Mapped[str] = mapped_column(Text)
    position: Mapped[int] = mapped_column(Integer, default=0)


class DiyTask(Base):
    __tablename__ = "diy_tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    prompt: Mapped[str] = mapped_column(Text)
    center_node_id: Mapped[int | None] = mapped_column(
        ForeignKey("flavor_nodes.id", ondelete="SET NULL"), nullable=True
    )
    kind: Mapped[DiyTaskKind] = mapped_column(
        Enum(DiyTaskKind, native_enum=False, length=16),
        default=DiyTaskKind.generate,
        server_default=DiyTaskKind.generate.value,
    )
    conversation_id: Mapped[int | None] = mapped_column(
        Integer, nullable=True, index=True
    )
    parent_task_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[DiyTaskStatus] = mapped_column(
        Enum(DiyTaskStatus, native_enum=False, length=16),
        default=DiyTaskStatus.queued,
        index=True,
    )
    result_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    cost_usd: Mapped[float | None] = mapped_column(Float, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    applied_cocktail_id: Mapped[int | None] = mapped_column(
        ForeignKey("cocktails.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
