// 风味图谱数据层（对应 docs/API.md 的 Flavors 接口）。

import { apiFetch } from "./api";
import type {
  FlavorEdge,
  FlavorEdgeCreate,
  FlavorNeighbors,
  FlavorNode,
  FlavorNodeCreate,
} from "./types";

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

// POST /api/flavors/nodes body { name, name_zh?, category? } → FlavorNode
// name 重复返回 409；category 必须是 16 个风味类别之一或 null
export async function createFlavorNode(
  payload: FlavorNodeCreate,
): Promise<FlavorNode> {
  return apiFetch<FlavorNode>("/api/flavors/nodes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// POST /api/flavors/edges body { source_id, target_id, strength?, note? } → FlavorEdge
// 节点不存在返回 404；同一对节点重复建边返回 409
export async function createFlavorEdge(
  payload: FlavorEdgeCreate,
): Promise<FlavorEdge> {
  return apiFetch<FlavorEdge>("/api/flavors/edges", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
