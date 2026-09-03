// 菜单数据层（对应 docs/API.md 的 Menus 接口）。

import { apiFetch } from "./api";
import type { Menu, MenuPayload } from "./types";

export async function listMenus(): Promise<{ items: Menu[] }> {
  return apiFetch<{ items: Menu[] }>("/api/menus");
}

export async function createMenu(payload: MenuPayload): Promise<Menu> {
  return apiFetch<Menu>("/api/menus", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function getMenu(id: number): Promise<Menu> {
  return apiFetch<Menu>(`/api/menus/${id}`);
}

export async function updateMenu(
  id: number,
  patch: Partial<MenuPayload>,
): Promise<Menu> {
  return apiFetch<Menu>(`/api/menus/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

export async function deleteMenu(id: number): Promise<void> {
  await apiFetch<void>(`/api/menus/${id}`, { method: "DELETE" });
}
