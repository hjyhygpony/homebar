# 前端数据层契约（Frontend Data Contract）

- 状态：v1（W1 起生效；v1-a 增加材料 abv / 酒 computed_abv）
- 实现方：Claude（只动 apps/web/src/lib/**）
- 消费方：Kimi（只动 apps/web/src/app/**、components/**）
- 后端契约：docs/API.md

## 规则
1. 字段一律 snake_case，严格等于 docs/API.md，禁止自造字段。
2. base URL：process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8001"
3. 所有函数返回 Promise；非 2xx 抛 Error，message 取后端 detail（对象则 JSON.stringify）。
4. 现有 src/lib/ingredients.ts 的公开导出保持不变（Kimi 已依赖），只把内部 mock 换成 fetch。
5. 数据层不 import 任何 UI 组件、不写 JSX。

## 模块
- src/lib/types.ts —— 共享类型与枚举
- src/lib/api.ts —— fetch 封装 + getMeta
- src/lib/ingredients.ts —— 材料（保留现有导出，内部改 fetch，re-export types）
- src/lib/cocktails.ts —— 酒
- src/lib/shopping.ts —— 备货清单
- src/lib/menus.ts —— 菜单
- src/lib/flavors.ts —— 风味图谱
- src/lib/knowledge.ts —— 知识检索
- src/lib/diy.ts —— DIY 配方生成

## 类型（src/lib/types.ts）
```ts
export const CATEGORIES = ["base_spirit","liqueur","syrup","fruit_juice","dairy","soda","bitters","garnish_other"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  base_spirit: "基酒", liqueur: "利口酒", syrup: "糖浆·酱", fruit_juice: "水果·果汁",
  dairy: "奶·乳品", soda: "气泡水·软饮", bitters: "苦精", garnish_other: "装饰·其他",
};
export type Source = "manual" | "diy";
export type Template = "minimal" | "retro" | "sketch" | "neon";

export interface Ingredient {
  id: number; name: string; category: Category; in_stock: boolean; flavor_tags: string[];
  abv: number | null;
}
export interface IngredientPayload {
  name: string; category: Category; in_stock: boolean; flavor_tags?: string[];
  abv?: number | null;
}

export interface CocktailSummary {
  id: number; name: string; sweet_sour: number; richness: number;
  alcohol_perception: number; abv: number | null; computed_abv: number | null;
  source: Source;
  tags: string[]; base_spirits: string[]; key_ingredients: string[];
  image_url: string | null;
}
export interface RecipeIngredientOut {
  ingredient_id: number; name: string; category: Category;
  amount: number | null; unit: string; is_required: boolean;
  is_garnish: boolean; note: string | null; in_stock: boolean;
}
export interface RecipeIngredientIn {
  ingredient_id: number; amount: number | null; unit: string;
  is_required: boolean; is_garnish: boolean; note?: string | null;
}
export interface CocktailDetail extends CocktailSummary {
  method: string | null; glassware: string | null; garnish: string | null;
  steps: string | null; notes: string | null; ingredients: RecipeIngredientOut[];
}
export interface CocktailPayload {
  name: string; method?: string | null; glassware?: string | null;
  garnish?: string | null; steps?: string | null;
  sweet_sour: number; richness: number; alcohol_perception: number;
  abv?: number | null; tags?: string[]; image_url?: string | null;
  source?: Source; notes?: string | null; ingredients: RecipeIngredientIn[];
}
export interface CocktailFilters {
  q?: string; ingredient_id?: number; ingredient_filter?: "include" | "exclude";
  sweet_sour_min?: number; sweet_sour_max?: number;
  richness_min?: number; richness_max?: number;
  base_spirit?: string; alcohol_free?: boolean; source?: Source;
}

export interface ShoppingListRequest {
  cocktail_ids: number[]; include_optional?: boolean;
}
export interface ShoppingListItem {
  ingredient_id: number; name: string; is_required: boolean; is_garnish: boolean;
}
export interface ShoppingListGroup { category: Category; items: ShoppingListItem[]; }
export interface ShoppingListResponse { groups: ShoppingListGroup[]; }

export interface Menu {
  id: number; name: string; template: Template;
  background_image_url: string | null; cocktail_ids: number[]; created_at: string;
}
export interface MenuPayload {
  name: string; template: Template;
  background_image_url?: string | null; cocktail_ids?: number[];
}

export interface Meta {
  categories: Category[]; templates: Template[]; units: string[];
}

export interface FlavorNode {
  id: number; name: string; name_zh: string | null;
  category: string | null; description: string | null;
}
export interface FlavorNodeCreate {
  name: string; name_zh?: string | null; category?: string | null;
}
export interface FlavorEdge {
  id: number; source_id: number; target_id: number;
  strength: number; source_ref: string; note: string | null;
}
export interface FlavorEdgeCreate {
  source_id: number; target_id: number;
  strength?: number; note?: string | null;
}
export interface FlavorNeighbors {
  nodes: FlavorNode[]; edges: FlavorEdge[];
}

export interface KnowledgeSearchItem {
  book: string; chapter: string; content: string; score: number;
}
export interface KnowledgeSearchResponse {
  items: KnowledgeSearchItem[];
}

export type DiyTaskStatus = "queued" | "running" | "done" | "failed";
export type DiyTaskKind = "discuss" | "generate";
export interface DiyTask {
  id: number; prompt: string; center_node_id: number | null;
  kind: DiyTaskKind; conversation_id: number | null; parent_task_id: number | null;
  status: DiyTaskStatus; result_json: string | null; error: string | null;
  cost_usd: number | null; attempts: number; applied_cocktail_id: number | null;
  created_at: string; updated_at: string;
}
export interface DiyRecipeIngredient {
  name: string; category: string; amount: number | null; unit: string;
  is_required: boolean; is_garnish: boolean; note: string | null;
}
export interface DiyRecipe {
  name: string; reasoning: string; ingredients: DiyRecipeIngredient[];
  steps: string; sweet_sour: number; richness: number; alcohol_perception: number;
  abv: number | null; sources: string[];
}
// kind=discuss 的 result_json 解析为 DiyDiscussion
export interface DiySuggestion { title: string; description: string; }
export interface DiySimilarCocktail { name: string; structure: string; why: string; }
export interface DiyDiscussion {
  reply: string; suggestions: DiySuggestion[];
  similar_cocktails: DiySimilarCocktail[]; sources: string[];
}
```

## 函数签名
```ts
// ingredients.ts（保留现有导出）
listIngredients(params?: { q?: string; category?: Category; in_stock?: boolean }): Promise<{ items: Ingredient[] }>
createIngredient(payload: IngredientPayload): Promise<Ingredient>
updateIngredient(id: number, patch: Partial<IngredientPayload>): Promise<Ingredient>
deleteIngredient(id: number): Promise<void>

// cocktails.ts
listCocktails(filters?: CocktailFilters): Promise<{ items: CocktailSummary[] }>
getCocktail(id: number): Promise<CocktailDetail>
createCocktail(payload: CocktailPayload): Promise<CocktailDetail>
updateCocktail(id: number, patch: Partial<CocktailPayload> & { ingredients?: RecipeIngredientIn[] }): Promise<CocktailDetail>
deleteCocktail(id: number): Promise<void>

// shopping.ts
getShoppingList(req: ShoppingListRequest): Promise<ShoppingListResponse>

// menus.ts
listMenus(): Promise<{ items: Menu[] }>
createMenu(payload: MenuPayload): Promise<Menu>
getMenu(id: number): Promise<Menu>
updateMenu(id: number, patch: Partial<MenuPayload>): Promise<Menu>
deleteMenu(id: number): Promise<void>

// api.ts
getMeta(): Promise<Meta>

// flavors.ts
listFlavorNodes(params?: { q?: string; category?: string }): Promise<{ items: FlavorNode[] }>
getFlavorNode(id: number): Promise<FlavorNode>
getFlavorNeighbors(id: number, depth?: 1 | 2): Promise<FlavorNeighbors>
createFlavorNode(payload: FlavorNodeCreate): Promise<FlavorNode>
createFlavorEdge(payload: FlavorEdgeCreate): Promise<FlavorEdge>

// knowledge.ts
searchKnowledge(query: string, limit?: number): Promise<KnowledgeSearchResponse>

// diy.ts
createDiyTask(input: { prompt: string; center_node_id?: number; kind?: DiyTaskKind; conversation_id?: number; parent_task_id?: number }): Promise<DiyTask>
getDiyTask(id: number): Promise<DiyTask>
getDiyTasksByConversation(conversationId: number): Promise<DiyTask[]>
applyDiyTask(id: number): Promise<CocktailDetail>
```