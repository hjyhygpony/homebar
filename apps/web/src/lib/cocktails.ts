// 酒模块数据层（对应 docs/API.md 的 Cocktails 接口）。

import { apiFetch } from "./api";
import type {
  CocktailDetail,
  CocktailFilters,
  CocktailPayload,
  CocktailSummary,
  RecipeIngredientIn,
} from "./types";

export async function listCocktails(
  filters: CocktailFilters = {},
): Promise<{ items: CocktailSummary[] }> {
  const qs = new URLSearchParams();
  if (filters.q) qs.set("q", filters.q);
  if (filters.ingredient_id !== undefined)
    qs.set("ingredient_id", String(filters.ingredient_id));
  if (filters.ingredient_filter) qs.set("ingredient_filter", filters.ingredient_filter);
  if (filters.sweet_sour_min !== undefined)
    qs.set("sweet_sour_min", String(filters.sweet_sour_min));
  if (filters.sweet_sour_max !== undefined)
    qs.set("sweet_sour_max", String(filters.sweet_sour_max));
  if (filters.richness_min !== undefined)
    qs.set("richness_min", String(filters.richness_min));
  if (filters.richness_max !== undefined)
    qs.set("richness_max", String(filters.richness_max));
  if (filters.base_spirit) qs.set("base_spirit", filters.base_spirit);
  if (filters.alcohol_free !== undefined)
    qs.set("alcohol_free", String(filters.alcohol_free));
  if (filters.source) qs.set("source", filters.source);
  const query = qs.toString();
  return apiFetch<{ items: CocktailSummary[] }>(
    `/api/cocktails${query ? `?${query}` : ""}`,
  );
}

export async function getCocktail(id: number): Promise<CocktailDetail> {
  return apiFetch<CocktailDetail>(`/api/cocktails/${id}`);
}

export async function createCocktail(
  payload: CocktailPayload,
): Promise<CocktailDetail> {
  return apiFetch<CocktailDetail>("/api/cocktails", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function updateCocktail(
  id: number,
  patch: Partial<CocktailPayload> & { ingredients?: RecipeIngredientIn[] },
): Promise<CocktailDetail> {
  return apiFetch<CocktailDetail>(`/api/cocktails/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

export async function deleteCocktail(id: number): Promise<void> {
  await apiFetch<void>(`/api/cocktails/${id}`, { method: "DELETE" });
}
