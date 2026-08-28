// 材料模块数据层（接真实 API，字段/端点对应 docs/API.md）。
// 公开导出与旧版保持一致：CATEGORIES / CATEGORY_LABELS / Category / Ingredient /
// IngredientPayload / ListIngredientsParams / listIngredients / createIngredient /
// updateIngredient / deleteIngredient，确保 Kimi 现有 import 不坏。

import { apiFetch } from "./api";
import type { Category, Ingredient, IngredientPayload } from "./types";

export { CATEGORIES, CATEGORY_LABELS } from "./types";
export type { Category, Ingredient, IngredientPayload } from "./types";

export interface ListIngredientsParams {
  q?: string;
  category?: Category;
  in_stock?: boolean;
}

// GET /api/ingredients?q=&category=&in_stock= → { "items": [Ingredient] }
export async function listIngredients(
  params: ListIngredientsParams = {},
): Promise<{ items: Ingredient[] }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.category) qs.set("category", params.category);
  if (params.in_stock !== undefined) qs.set("in_stock", String(params.in_stock));
  const query = qs.toString();
  return apiFetch<{ items: Ingredient[] }>(
    `/api/ingredients${query ? `?${query}` : ""}`,
  );
}

// POST /api/ingredients body { name, category, in_stock, flavor_tags? } → Ingredient
export async function createIngredient(
  payload: IngredientPayload,
): Promise<Ingredient> {
  return apiFetch<Ingredient>("/api/ingredients", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// PATCH /api/ingredients/{id} → Ingredient
export async function updateIngredient(
  id: number,
  patch: Partial<IngredientPayload>,
): Promise<Ingredient> {
  return apiFetch<Ingredient>(`/api/ingredients/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

// DELETE /api/ingredients/{id} → 204
export async function deleteIngredient(id: number): Promise<void> {
  await apiFetch<void>(`/api/ingredients/${id}`, { method: "DELETE" });
}
