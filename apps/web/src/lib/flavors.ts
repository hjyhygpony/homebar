// 风味图谱数据层（对应 docs/API.md 的 Flavors 接口）。

import { apiFetch } from "./api";
import type { FlavorNeighbors, FlavorNode } from "./types";

export interface ListFlavorNodesParams {
  q?: string;
  category?: string;
}

// GET /api/flavors/nodes?q=&category= → { "items": [FlavorNode] }
export async function listFlavorNodes(
  params: ListFlavorNodesParams = {},
): Promise<{ items: FlavorNode[] }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.category) qs.set("category", params.category);
  const query = qs.toString();
  return apiFetch<{ items: FlavorNode[] }>(
    `/api/flavors/nodes${query ? `?${query}` : ""}`,
  );
}

// GET /api/flavors/nodes/{id} → FlavorNode
export async function getFlavorNode(id: number): Promise<FlavorNode> {
  return apiFetch<FlavorNode>(`/api/flavors/nodes/${id}`);
}

// GET /api/flavors/nodes/{id}/neighbors?depth=1|2 → { nodes, edges }
export async function getFlavorNeighbors(
  id: number,
  depth: 1 | 2 = 1,
): Promise<FlavorNeighbors> {
  return apiFetch<FlavorNeighbors>(
    `/api/flavors/nodes/${id}/neighbors?depth=${depth}`,
  );
}
