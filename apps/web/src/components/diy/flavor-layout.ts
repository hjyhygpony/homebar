import type { Edge, Node } from "reactflow";

import type { FlavorEdge, FlavorNode } from "@/lib/types";

export const FLAVOR_CATEGORY_COLORS: Record<string, string> = {
  Roasted: "#92400e",
  Meaty: "#b91c1c",
  Cheesy: "#ca8a04",
  Earthy: "#78716c",
  Mustardy: "#d97706",
  Sulfurous: "#a16207",
  Marine: "#0e7490",
  "Brine & Salt": "#64748b",
  "Green & Grassy": "#16a34a",
  Spicy: "#dc2626",
  Woodland: "#78350f",
  "Fresh Fruity": "#10b981",
  "Creamy Fruity": "#f59e0b",
  Citrusy: "#eab308",
  "Berry & Bush": "#a21caf",
  "Floral Fruity": "#ec4899",
};

export function categoryColor(category: string | null): string {
  if (!category) return "#9ca3af";
  return FLAVOR_CATEGORY_COLORS[category] ?? "#9ca3af";
}

export const FLAVOR_CATEGORY_LABELS: Record<string, string> = {
  Roasted: "烘烤",
  Meaty: "肉香",
  Cheesy: "奶酪",
  Earthy: "大地",
  Mustardy: "芥末",
  Sulfurous: "硫香",
  Marine: "海洋",
  "Brine & Salt": "盐渍",
  "Green & Grassy": "青草",
  Spicy: "辛香",
  Woodland: "林地",
  "Fresh Fruity": "清新果香",
  "Creamy Fruity": "奶香果味",
  Citrusy: "柑橘",
  "Berry & Bush": "浆果",
  "Floral Fruity": "花香果味",
};

export function categoryLabel(category: string | null): string {
  if (!category) return "";
  return FLAVOR_CATEGORY_LABELS[category] ?? category;
}

// 调酒向分组：默认只展示「调酒核心」，其余为「可选食材 / 烹饪向」。
export const CORE_DRINKING_CATEGORIES = [
  "Fresh Fruity",
  "Berry & Bush",
  "Floral Fruity",
  "Citrusy",
  "Creamy Fruity",
  "Spicy",
  "Roasted",
] as const;

export const OPTIONAL_INGREDIENT_CATEGORIES = [
  "Green & Grassy",
  "Earthy",
  "Woodland",
  "Sulfurous",
] as const;

export const CULINARY_CATEGORIES = [
  "Meaty",
  "Cheesy",
  "Marine",
  "Mustardy",
  "Brine & Salt",
] as const;

const CORE_DRINKING_SET = new Set<string>(CORE_DRINKING_CATEGORIES);

export function isCoreDrinkingCategory(category: string | null): boolean {
  return !!category && CORE_DRINKING_SET.has(category);
}

const SPACING = 110; // px arc between adjacent nodes in a ring
const RING_GAP = 280; // px between consecutive rings
const RING_MIN = 260; // minimum ring radius

export type FlavorGraphNode = Node<
  {
    flavor: FlavorNode;
    color: string;
    onAdd?: (flavor: FlavorNode) => void;
    inBasket?: boolean;
  },
  "flavor"
>;

// Radial layout: BFS from root, concentric rings by depth.
export function computeFlavorLayout(
  rootId: number,
  nodeMap: Map<number, FlavorNode>,
  edgeMap: Map<string, FlavorEdge>,
): { nodes: FlavorGraphNode[]; edges: Edge[] } {
  const adj = new Map<number, number[]>();
  for (const e of edgeMap.values()) {
    if (!adj.has(e.source_id)) adj.set(e.source_id, []);
    if (!adj.has(e.target_id)) adj.set(e.target_id, []);
    adj.get(e.source_id)!.push(e.target_id);
    adj.get(e.target_id)!.push(e.source_id);
  }

  const depth = new Map<number, number>();
  depth.set(rootId, 0);
  const queue = [rootId];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const nb of adj.get(cur) ?? []) {
      if (!depth.has(nb)) {
        depth.set(nb, depth.get(cur)! + 1);
        queue.push(nb);
      }
    }
  }

  const byDepth = new Map<number, number[]>();
  for (const id of nodeMap.keys()) {
    const d = depth.get(id) ?? 0;
    if (!byDepth.has(d)) byDepth.set(d, []);
    byDepth.get(d)!.push(id);
  }

  // cumulative radii so rings never overlap
  const radiusByDepth = new Map<number, number>();
  let prev = 0;
  const depths = [...byDepth.keys()].filter((d) => d > 0).sort((a, b) => a - b);
  for (const d of depths) {
    const n = byDepth.get(d)!.length;
    const ideal = Math.max(RING_MIN, (n * SPACING) / (2 * Math.PI));
    const radius = Math.max(ideal, prev + RING_GAP);
    radiusByDepth.set(d, radius);
    prev = radius;
  }

  const nodes: FlavorGraphNode[] = [];
  for (const [d, ids] of byDepth) {
    const n = ids.length;
    const radius = d === 0 ? 0 : radiusByDepth.get(d)!;
    ids.forEach((id, i) => {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      const flavor = nodeMap.get(id)!;
      nodes.push({
        id: String(id),
        type: "flavor",
        position: {
          x: d === 0 ? 0 : radius * Math.cos(angle),
          y: d === 0 ? 0 : radius * Math.sin(angle),
        },
        data: { flavor, color: categoryColor(flavor.category) },
      });
    });
  }

  const edges: Edge[] = [...edgeMap.values()].map((e) => ({
    id: String(e.id),
    source: String(e.source_id),
    target: String(e.target_id),
  }));

  return { nodes, edges };
}

export function edgeKey(sourceId: number, targetId: number): string {
  return sourceId < targetId
    ? `${sourceId}-${targetId}`
    : `${targetId}-${sourceId}`;
}
