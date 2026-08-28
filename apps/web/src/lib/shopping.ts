// 备货清单数据层（对应 docs/API.md 的 POST /api/shopping-list）。

import { apiFetch } from "./api";
import type { ShoppingListRequest, ShoppingListResponse } from "./types";

export async function getShoppingList(
  req: ShoppingListRequest,
): Promise<ShoppingListResponse> {
  return apiFetch<ShoppingListResponse>("/api/shopping-list", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
}
