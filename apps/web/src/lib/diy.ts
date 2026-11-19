// DIY 任务数据层（对应 docs/API.md 的 DIY 接口）。

import { apiFetch } from "./api";
import type { CocktailDetail, DiyTask } from "./types";

// POST /api/diy/tasks body { prompt, center_node_id? } → DiyTask
export async function createDiyTask(
  prompt: string,
  center_node_id?: number,
): Promise<DiyTask> {
  return apiFetch<DiyTask>("/api/diy/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, center_node_id }),
  });
}

// GET /api/diy/tasks/{id} → DiyTask
export async function getDiyTask(id: number): Promise<DiyTask> {
  return apiFetch<DiyTask>(`/api/diy/tasks/${id}`);
}

// POST /api/diy/tasks/{id}/apply → CocktailDetail
export async function applyDiyTask(id: number): Promise<CocktailDetail> {
  return apiFetch<CocktailDetail>(`/api/diy/tasks/${id}/apply`, {
    method: "POST",
  });
}
