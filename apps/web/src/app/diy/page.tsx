"use client";

import { useEffect, useMemo, useState } from "react";
import ReactFlow, { Background, Controls, type Edge } from "reactflow";
import "reactflow/dist/style.css";

import { getFlavorNeighbors, listFlavorNodes } from "@/lib/flavors";
import type { FlavorEdge, FlavorNode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FlavorNodeComponent } from "@/components/diy/flavor-node";
import { NodeDetailPanel } from "@/components/diy/node-detail-panel";
import { DiyChatDialog } from "@/components/diy/diy-chat-dialog";
import {
  categoryColor,
  computeFlavorLayout,
  edgeKey,
  type FlavorGraphNode,
} from "@/components/diy/flavor-layout";

const nodeTypes = { flavor: FlavorNodeComponent };
const ALL = "all";

export default function DiyPage() {
  const [allNodes, setAllNodes] = useState<FlavorNode[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>(ALL);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nodes, setNodes] = useState<FlavorGraphNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [nodeMap, setNodeMap] = useState<Map<number, FlavorNode>>(new Map());
  const [edgeMap, setEdgeMap] = useState<Map<string, FlavorEdge>>(new Map());
  const [rootId, setRootId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<FlavorNode | null>(null);
  const [busy, setBusy] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [chatNode, setChatNode] = useState<FlavorNode | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listFlavorNodes()
      .then((res) => {
        if (!cancelled) setAllNodes(res.items);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const n of allNodes) if (n.category) set.add(n.category);
    return [...set].sort();
  }, [allNodes]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return allNodes.filter((n) => {
      if (category !== ALL && n.category !== category) return false;
      if (!term) return true;
      return (
        n.name.toLowerCase().includes(term) ||
        (n.name_zh ?? "").toLowerCase().includes(term)
      );
    });
  }, [allNodes, q, category]);

  function applyGraph(
    nextNodeMap: Map<number, FlavorNode>,
    nextEdgeMap: Map<string, FlavorEdge>,
    nextRootId: number,
  ) {
    setNodeMap(nextNodeMap);
    setEdgeMap(nextEdgeMap);
    const layout = computeFlavorLayout(nextRootId, nextNodeMap, nextEdgeMap);
    setNodes(layout.nodes);
    setEdges(layout.edges);
    setLayoutVersion((v) => v + 1);
  }

  async function start(id: number) {
    setBusy(true);
    setError(null);
    try {
      const res = await getFlavorNeighbors(id, 1);
      const nm = new Map<number, FlavorNode>();
      for (const n of res.nodes) nm.set(n.id, n);
      const em = new Map<string, FlavorEdge>();
      for (const e of res.edges) em.set(edgeKey(e.source_id, e.target_id), e);
      setRootId(id);
      setExpanded(new Set([id]));
      setSelected(null);
      applyGraph(nm, em, id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onNodeClick(id: number) {
    const flavor = nodeMap.get(id);
    if (flavor) setSelected(flavor);
    if (expanded.has(id) || rootId === null) return;
    setBusy(true);
    try {
      const res = await getFlavorNeighbors(id, 1);
      const nm = new Map(nodeMap);
      const em = new Map(edgeMap);
      for (const n of res.nodes) if (!nm.has(n.id)) nm.set(n.id, n);
      for (const e of res.edges) em.set(edgeKey(e.source_id, e.target_id), e);
      setNodeMap(nm);
      setEdgeMap(em);
      setExpanded((prev) => new Set(prev).add(id));
      applyGraph(nm, em, rootId);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const selectedNeighborCount = useMemo(() => {
    if (!selected) return 0;
    let count = 0;
    for (const e of edgeMap.values()) {
      if (e.source_id === selected.id || e.target_id === selected.id) count++;
    }
    return count;
  }, [selected, edgeMap]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">DIY 风味扩散</h1>
        {busy ? (
          <span className="text-xs text-muted-foreground">加载中…</span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="搜索风味（中 / 英）…"
          className="w-56"
        />
        <Select
          value={category}
          onValueChange={(value) => {
            if (value) setCategory(value);
          }}
        >
          <SelectTrigger className="w-44" aria-label="筛选类别">
            <SelectValue>
              {(value: string) => (value === ALL ? "全部类别" : value)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>全部类别</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <div className="max-h-[520px] overflow-auto rounded-md border">
            {loading ? (
              <p className="p-4 text-sm text-muted-foreground">加载中…</p>
            ) : filtered.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                没有找到匹配的风味
              </p>
            ) : (
              <ul className="divide-y">
                {filtered.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => start(n.id)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent",
                        n.id === rootId ? "bg-accent" : "",
                      )}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: categoryColor(n.category) }}
                      />
                      <span className="truncate font-medium">
                        {n.name_zh ?? n.name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {n.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <div className="relative min-h-[520px] flex-1 overflow-hidden rounded-md border">
          {rootId === null ? (
            <div className="flex h-full min-h-[520px] items-center justify-center text-sm text-muted-foreground">
              从左侧选择一个风味开始扩散
            </div>
          ) : (
            <ReactFlow
              key={layoutVersion}
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodeClick={(_, node) => onNodeClick(Number(node.id))}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.05}
            >
              <Background />
              <Controls />
            </ReactFlow>
          )}
          {selected ? (
            <NodeDetailPanel
              node={selected}
              neighborCount={selectedNeighborCount}
              onClose={() => setSelected(null)}
              onDiscuss={() => {
                setChatNode(selected);
                setChatOpen(true);
              }}
            />
          ) : null}
        </div>
      </div>

      {chatOpen ? (
        <DiyChatDialog
          open={chatOpen}
          onOpenChange={setChatOpen}
          centerNode={chatNode}
        />
      ) : null}
    </div>
  );
}
