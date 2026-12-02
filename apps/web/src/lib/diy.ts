// DIY 任务数据层（对应 docs/API.md 的 DIY 接口）。

import { apiFetch } from "./api";
import type { CocktailDetail, DiyTask, DiyTaskKind } from "./types";

export interface CreateDiyTaskInput {
  prompt: string;
  center_node_id?: number;
  kind?: DiyTaskKind;
  conversation_id?: number;
  parent_task_id?: number;
}

// POST /api/diy/tasks body { prompt, center_node_id?, kind?, conversation_id?, parent_task_id? } → DiyTask
export async function createDiyTask(input: CreateDiyTaskInput): Promise<DiyTask> {
  return apiFetch<DiyTask>("/api/diy/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

// GET /api/diy/tasks/{id} → DiyTask
export async function getDiyTask(id: number): Promise<DiyTask> {
  return apiFetch<DiyTask>(`/api/diy/tasks/${id}`);
}

// GET /api/diy/tasks?conversation_id= → { items }（按 id 升序 = 对话历史）
export async function getDiyTasksByConversation(
  conversationId: number,
): Promise<DiyTask[]> {
  const res = await apiFetch<{ items: DiyTask[] }>(
    `/api/diy/tasks?conversation_id=${conversationId}&limit=100`,
  );
  return res.items;
}

// POST /api/diy/tasks/{id}/apply → CocktailDetail
export async function applyDiyTask(id: number): Promise<CocktailDetail> {
  return apiFetch<CocktailDetail>(`/api/diy/tasks/${id}/apply`, {
    method: "POST",
  });
}
