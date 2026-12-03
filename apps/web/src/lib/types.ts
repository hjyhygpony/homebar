// 共享类型与枚举（严格对应 docs/API.md，字段一律 snake_case）。
// 消费方：src/lib/* 与 src/app/**、src/components/**（Kimi）。

export const CATEGORIES = [
  "base_spirit",
  "liqueur",
  "syrup",
  "fruit_juice",
  "dairy",
  "soda",
  "bitters",
  "garnish_other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  base_spirit: "基酒",
  liqueur: "利口酒",
  syrup: "糖浆·酱",
  fruit_juice: "水果·果汁",
  dairy: "奶·乳品",
  soda: "气泡水·软饮",
  bitters: "苦精",
  garnish_other: "装饰·其他",
};

export type Source = "manual" | "diy";
export type Template = "minimal" | "retro" | "sketch" | "neon";

export interface Ingredient {
  id: number;
  name: string;
  category: Category;
  in_stock: boolean;
  flavor_tags: string[];
  abv: number | null;
}

export interface IngredientPayload {
  name: string;
  category: Category;
  in_stock: boolean;
  flavor_tags?: string[];
  abv?: number | null;
}

export interface CocktailSummary {
  id: number;
  name: string;
  sweet_sour: number;
  richness: number;
  alcohol_perception: number;
  abv: number | null;
  computed_abv: number | null;
  source: Source;
  tags: string[];
  base_spirits: string[];
  key_ingredients: string[];
  image_url: string | null;
}

export interface RecipeIngredientOut {
  ingredient_id: number;
  name: string;
  category: Category;
  amount: number | null;
  unit: string;
  is_required: boolean;
  is_garnish: boolean;
  note: string | null;
  in_stock: boolean;
}

export interface RecipeIngredientIn {
  ingredient_id: number;
  amount: number | null;
  unit: string;
  is_required: boolean;
  is_garnish: boolean;
  note?: string | null;
}

export interface CocktailDetail extends CocktailSummary {
  method: string | null;
  glassware: string | null;
  garnish: string | null;
  steps: string | null;
  notes: string | null;
  ingredients: RecipeIngredientOut[];
}

export interface CocktailPayload {
  name: string;
  method?: string | null;
  glassware?: string | null;
  garnish?: string | null;
  steps?: string | null;
  sweet_sour: number;
  richness: number;
  alcohol_perception: number;
  abv?: number | null;
  tags?: string[];
  image_url?: string | null;
  source?: Source;
  notes?: string | null;
  ingredients: RecipeIngredientIn[];
}

export interface CocktailFilters {
  q?: string;
  ingredient_id?: number;
  ingredient_filter?: "include" | "exclude";
  sweet_sour_min?: number;
  sweet_sour_max?: number;
  richness_min?: number;
  richness_max?: number;
  base_spirit?: string;
  alcohol_free?: boolean;
  source?: Source;
}

export interface ShoppingListRequest {
  cocktail_ids: number[];
  include_optional?: boolean;
}

export interface ShoppingListItem {
  ingredient_id: number;
  name: string;
  is_required: boolean;
  is_garnish: boolean;
}

export interface ShoppingListGroup {
  category: Category;
  items: ShoppingListItem[];
}

export interface ShoppingListResponse {
  groups: ShoppingListGroup[];
}

export interface Menu {
  id: number;
  name: string;
  template: Template;
  background_image_url: string | null;
  cocktail_ids: number[];
  created_at: string;
}

export interface MenuPayload {
  name: string;
  template: Template;
  background_image_url?: string | null;
  cocktail_ids?: number[];
}

export interface Meta {
  categories: Category[];
  templates: Template[];
  units: string[];
}

export interface FlavorNode {
  id: number;
  name: string;
  name_zh: string | null;
  category: string | null;
  description: string | null;
}

export interface FlavorNodeCreate {
  name: string;
  name_zh?: string | null;
  category?: string | null;
}

export interface FlavorEdgeCreate {
  source_id: number;
  target_id: number;
  strength?: number;
  note?: string | null;
}

export interface FlavorEdge {
  id: number;
  source_id: number;
  target_id: number;
  strength: number;
  source_ref: string;
  note: string | null;
}

export interface FlavorNeighbors {
  nodes: FlavorNode[];
  edges: FlavorEdge[];
}

export type DiyTaskStatus = "queued" | "running" | "done" | "failed";
export type DiyTaskKind = "discuss" | "generate";

export interface DiyTask {
  id: number;
  prompt: string;
  center_node_id: number | null;
  kind: DiyTaskKind;
  conversation_id: number | null;
  parent_task_id: number | null;
  status: DiyTaskStatus;
  result_json: string | null;
  error: string | null;
  cost_usd: number | null;
  attempts: number;
  applied_cocktail_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface DiySuggestion {
  title: string;
  description: string;
}

export interface DiySimilarCocktail {
  name: string;
  structure: string;
  why: string;
}

export interface DiyDiscussion {
  reply: string;
  suggestions: DiySuggestion[];
  similar_cocktails: DiySimilarCocktail[];
  sources: string[];
}

export interface DiyRecipeIngredient {
  name: string;
  category: string;
  amount: number | null;
  unit: string;
  is_required: boolean;
  is_garnish: boolean;
  note: string | null;
}

export interface DiyRecipe {
  name: string;
  reasoning: string;
  ingredients: DiyRecipeIngredient[];
  steps: string;
  sweet_sour: number;
  richness: number;
  alcohol_perception: number;
  abv: number | null;
  sources: string[];
}
