// 材料模块：类型、枚举与本地 mock 数据层。
// 字段与端点严格对应 docs/API.md（snake_case，category 枚举一致），
// 后端就绪后仅需把本文件的 mock 实现替换为真实 fetch 调用。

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

export interface Ingredient {
  id: number;
  name: string;
  category: Category;
  in_stock: boolean;
  flavor_tags: string[];
}

export interface IngredientPayload {
  name: string;
  category: Category;
  in_stock: boolean;
  flavor_tags?: string[];
}

export interface ListIngredientsParams {
  q?: string;
  category?: Category;
  in_stock?: boolean;
}

// ---------------------------------------------------------------------------
// mock 实现（内存存储，模拟 GET/POST/PATCH/DELETE /api/ingredients）
// ---------------------------------------------------------------------------

const seed: Ingredient[] = [
  { id: 1, name: "白朗姆", category: "base_spirit", in_stock: true, flavor_tags: ["甜", "香草"] },
  { id: 2, name: "金酒", category: "base_spirit", in_stock: true, flavor_tags: ["杜松子", "草本"] },
  { id: 3, name: "威士忌", category: "base_spirit", in_stock: false, flavor_tags: ["烟熏", "焦糖"] },
  { id: 4, name: "伏特加", category: "base_spirit", in_stock: true, flavor_tags: [] },
  { id: 5, name: "君度橙酒", category: "liqueur", in_stock: true, flavor_tags: ["橙皮", "甜"] },
  { id: 6, name: "杏仁利口酒", category: "liqueur", in_stock: false, flavor_tags: ["杏仁", "甜"] },
  { id: 7, name: "单糖浆", category: "syrup", in_stock: true, flavor_tags: ["甜"] },
  { id: 8, name: "红石榴糖浆", category: "syrup", in_stock: false, flavor_tags: ["甜", "果香"] },
  { id: 9, name: "青柠汁", category: "fruit_juice", in_stock: true, flavor_tags: ["酸", "柑橘"] },
  { id: 10, name: "菠萝汁", category: "fruit_juice", in_stock: true, flavor_tags: ["甜", "热带"] },
  { id: 11, name: "淡奶油", category: "dairy", in_stock: false, flavor_tags: ["奶香"] },
  { id: 12, name: "汤力水", category: "soda", in_stock: true, flavor_tags: ["苦", "气泡"] },
  { id: 13, name: "苏打水", category: "soda", in_stock: true, flavor_tags: ["气泡"] },
  { id: 14, name: "安格斯特拉苦精", category: "bitters", in_stock: true, flavor_tags: ["苦", "香料"] },
  { id: 15, name: "新鲜薄荷", category: "garnish_other", in_stock: false, flavor_tags: ["清凉", "草本"] },
  { id: 16, name: "柠檬皮", category: "garnish_other", in_stock: true, flavor_tags: ["柑橘"] },
];

let store: Ingredient[] = [...seed];
let nextId = seed.reduce((max, item) => Math.max(max, item.id), 0) + 1;

function clone(item: Ingredient): Ingredient {
  return { ...item, flavor_tags: [...item.flavor_tags] };
}

// GET /api/ingredients?q=&category=&in_stock= → { "items": [Ingredient] }
export async function listIngredients(
  params: ListIngredientsParams = {},
): Promise<{ items: Ingredient[] }> {
  const q = params.q?.trim().toLowerCase();
  const items = store.filter((item) => {
    if (q && !item.name.toLowerCase().includes(q)) return false;
    if (params.category && item.category !== params.category) return false;
    if (params.in_stock !== undefined && item.in_stock !== params.in_stock) return false;
    return true;
  });
  return { items: items.map(clone) };
}

// POST /api/ingredients body { name, category, in_stock, flavor_tags? } → Ingredient
export async function createIngredient(payload: IngredientPayload): Promise<Ingredient> {
  const item: Ingredient = {
    id: nextId++,
    name: payload.name,
    category: payload.category,
    in_stock: payload.in_stock,
    flavor_tags: payload.flavor_tags ?? [],
  };
  store = [...store, item];
  return clone(item);
}

// PATCH /api/ingredients/{id} → Ingredient
export async function updateIngredient(
  id: number,
  patch: Partial<IngredientPayload>,
): Promise<Ingredient> {
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) throw new Error(`Ingredient ${id} not found`);
  store[index] = { ...store[index], ...patch };
  return clone(store[index]);
}

// DELETE /api/ingredients/{id} → 204
export async function deleteIngredient(id: number): Promise<void> {
  store = store.filter((item) => item.id !== id);
}
