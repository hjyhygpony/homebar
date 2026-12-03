"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ReactFlow, { Background, Controls, type Edge } from "reactflow";
import "reactflow/dist/style.css";

import { getFlavorNeighbors, listFlavorNodes } from "@/lib/flavors";
import type { FlavorEdge, FlavorNode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { AddFlavorDialog } from "@/components/diy/add-flavor-dialog";
import {
  categoryColor,
  categoryLabel,
  computeFlavorLayout,
  edgeKey,
  isCoreDrinkingCategory,
  type FlavorGraphNode,
} from "@/components/diy/flavor-layout";

const nodeTypes = { flavor: FlavorNodeComponent };
const ALL = "all";
const CONVERSATION_STORAGE_KEY = "diy_conversation_id";

export default function DiyPage() {
  const [allNodes, setAllNodes] = useState<FlavorNode[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>(ALL);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nodes, setNodes] = useState<FlavorGraphNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [nodeMap, setNodeMap] = useState<Map<number, FlavorNode>>(new Map());
  const [edgeMap, setEdgeMap] = useState<Map<string, FlavorEdge>>(new Map());
  const [rootId, setRootId] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [selected, setSelected] = useState<FlavorNode | null>(null);
  const [busy, setBusy] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [chatNode, setChatNode] = useState<FlavorNode | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [basket, setBasket] = useState<FlavorNode[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(CONVERSATION_STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  });

  const addToBasket = useCallback((flavor: FlavorNode) => {
    setBasket((prev) =>
      prev.some((b) => b.id === flavor.id) ? prev : [...prev, flavor],
    );
  }, []);
  const removeFromBasket = useCallback((id: number) => {
    setBasket((prev) => prev.filter((b) => b.id !== id));
  }, []);
  const clearBasket = useCallback(() => setBasket([]), []);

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

  // conversationId 变化时写回 / 清除 localStorage（刷新后据此恢复历史）
  useEffect(() => {
    if (conversationId == null) {
      window.localStorage.removeItem(CONVERSATION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        CONVERSATION_STORAGE_KEY,
        String(conversationId),
      );
    }
  }, [conversationId]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const n of allNodes) if (n.category) set.add(n.category);
    return [...set].sort();
  }, [allNodes]);

  const legendCategories = useMemo(
    () => (showAll ? categories : categories.filter(isCoreDrinkingCategory)),
    [categories, showAll],
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return allNodes.filter((n) => {
      if (category !== ALL && n.category !== category) return false;
      // 搜索覆盖全部节点：有搜索词时不受分组过滤影响，牛肉等也能找到
      if (term) {
        return (
          n.name.toLowerCase().includes(term) ||
          (n.name_zh ?? "").toLowerCase().includes(term)
        );
      }
      // 无搜索词时：默认只看「调酒核心」；显示全部或已选具体类别时不过滤
      if (!showAll && category === ALL && !isCoreDrinkingCategory(n.category)) {
        return false;
      }
      return true;
    });
  }, [allNodes, q, category, showAll]);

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

  async function centerOn(id: number, select = false) {
    setBusy(true);
    setError(null);
    try {
      const res = await getFlavorNeighbors(id, 1);
      const nm = new Map<number, FlavorNode>();
      for (const n of res.nodes) nm.set(n.id, n);
      const em = new Map<string, FlavorEdge>();
      for (const e of res.edges) em.set(edgeKey(e.source_id, e.target_id), e);
      setRootId(id);
      applyGraph(nm, em, id);
      setSelected(select ? nm.get(id) ?? null : null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  // 从左侧列表开始：清空历史，以该节点为中心
  function start(id: number) {
    setHistory([]);
    void centerOn(id);
  }

  // 点击图中节点：以它为中心重新请求并替换当前图（不再合并），记录历史
  function onNodeClick(id: number) {
    if (rootId !== null && id === rootId) {
      const flavor = nodeMap.get(id);
      if (flavor) setSelected(flavor);
      return;
    }
    if (rootId !== null) setHistory((prev) => [...prev, rootId]);
    void centerOn(id, true);
  }

  function goBack() {
    if (history.length === 0) return;
    const target = history[history.length - 1];
    setHistory(history.slice(0, -1));
    void centerOn(target);
  }

  function jumpToHistory(index: number) {
    const target = history[index];
    if (target === undefined) return;
    setHistory(history.slice(0, index));
    void centerOn(target);
  }

  function reset() {
    setHistory([]);
    setRootId(null);
    setNodeMap(new Map());
    setEdgeMap(new Map());
    setNodes([]);
    setEdges([]);
    setSelected(null);
    setLayoutVersion((v) => v + 1);
  }

  function toggleShowAll() {
    // 收起到「只看调酒核心」时，若当前类别是烹饪向则重置为全部，避免列表空
    if (showAll && category !== ALL && !isCoreDrinkingCategory(category)) {
      setCategory(ALL);
    }
    setShowAll((prev) => !prev);
  }

  const nameOf = useMemo(() => {
    const map = new Map<number, string>();
    for (const n of allNodes) map.set(n.id, n.name_zh ?? n.name);
    return (id: number) => map.get(id) ?? `#${id}`;
  }, [allNodes]);

  const selectedNeighborCount = useMemo(() => {
    if (!selected) return 0;
    let count = 0;
    for (const e of edgeMap.values()) {
      if (e.source_id === selected.id || e.target_id === selected.id) count++;
    }
    return count;
  }, [selected, edgeMap]);

  const basketIds = useMemo(() => new Set(basket.map((b) => b.id)), [basket]);

  // 布局节点 + 篮子状态合成实际渲染节点（篮子变化时无需重跑布局）
  const displayNodes = useMemo(
    () =>
      nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          onAdd: addToBasket,
          inBasket: basketIds.has(n.data.flavor.id),
        },
      })),
    [nodes, addToBasket, basketIds],
  );

  function openChat() {
    const center =
      selected ??
      (rootId !== null ? nodeMap.get(rootId) ?? null : null);
    setChatNode(center);
    setChatOpen(true);
  }

  // 自动挂接对象：图谱当前的根节点（保证重新聚焦根时新节点位于第 1 层可见）
  const addCenter = rootId !== null ? nodeMap.get(rootId) ?? null : null;

  // 新风味创建后刷新列表；若已有中心则把新节点挂到中心下并重绘图谱
  async function handleFlavorCreated(node: FlavorNode) {
    const res = await listFlavorNodes();
    setAllNodes(res.items);
    if (rootId !== null) {
      await centerOn(rootId);
    } else {
      await centerOn(node.id, true);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">DIY 风味扩散</h1>
        <div className="flex items-center gap-2">
          {busy ? (
            <span className="text-xs text-muted-foreground">加载中…</span>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={goBack}
            disabled={history.length === 0}
          >
            返回上一中心
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={reset}
            disabled={rootId === null}
          >
            重置
          </Button>
        </div>
      </div>

      {rootId !== null ? (
        <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
          {history.map((id, i) => (
            <span key={`${id}-${i}`} className="flex items-center gap-1">
              <button
                type="button"
                className="hover:text-foreground hover:underline"
                onClick={() => jumpToHistory(i)}
              >
                {nameOf(id)}
              </button>
              <span aria-hidden>›</span>
            </span>
          ))}
          <span className="font-medium text-foreground">{nameOf(rootId)}</span>
        </div>
      ) : null}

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
              {(value: string) =>
                value === ALL ? "全部类别" : categoryLabel(value)
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>全部类别</SelectItem>
            {legendCategories.map((c) => (
              <SelectItem key={c} value={c}>
                {categoryLabel(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={toggleShowAll}>
          {showAll ? "只看调酒核心" : "显示全部风味"}
        </Button>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          添加风味
        </Button>
      </div>

      {legendCategories.length > 0 ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {legendCategories.map((c) => (
            <span
              key={c}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
              title={c}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: categoryColor(c) }}
              />
              {categoryLabel(c)}
            </span>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row">
        <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-64">
          <div className="rounded-md border">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-sm font-medium">
                风味篮子（{basket.length}）
              </span>
              {basket.length > 0 ? (
                <button
                  type="button"
                  onClick={clearBasket}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  清空
                </button>
              ) : null}
            </div>
            {basket.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted-foreground">
                点击图中风味右上角「+」加入
              </p>
            ) : (
              <ul className="max-h-44 divide-y overflow-auto">
                {basket.map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: categoryColor(b.category) }}
                    />
                    <span className="truncate font-medium">
                      {b.name_zh ?? b.name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {b.name}
                    </span>
                    <button
                      type="button"
                      aria-label={`移除 ${b.name_zh ?? b.name}`}
                      onClick={() => removeFromBasket(b.id)}
                      className="ml-auto shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t px-3 py-2">
              <Button
                size="sm"
                className="w-full"
                onClick={openChat}
                disabled={basket.length === 0}
              >
                和 AI 讨论
              </Button>
            </div>
          </div>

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
              nodes={displayNodes}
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
              onDiscuss={openChat}
            />
          ) : null}
        </div>
      </div>

      {addOpen ? (
        <AddFlavorDialog
          open
          onOpenChange={setAddOpen}
          centerNode={addCenter}
          onCreated={handleFlavorCreated}
        />
      ) : null}

      {chatOpen ? (
        <DiyChatDialog
          open={chatOpen}
          onOpenChange={setChatOpen}
          centerNode={chatNode}
          basket={basket}
          conversationId={conversationId}
          onConversationId={setConversationId}
        />
      ) : null}
    </div>
  );
}
