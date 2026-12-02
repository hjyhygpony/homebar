"use client";

import type { FlavorNode } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { categoryColor, categoryLabel } from "./flavor-layout";

interface NodeDetailPanelProps {
  node: FlavorNode;
  neighborCount: number;
  onClose: () => void;
  onDiscuss: () => void;
}

export function NodeDetailPanel({
  node,
  neighborCount,
  onClose,
  onDiscuss,
}: NodeDetailPanelProps) {
  const color = categoryColor(node.category);
  return (
    <div className="absolute right-3 top-3 z-10 w-60 rounded-lg border bg-popover p-3 text-popover-foreground shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: color }}
          />
          <h3 className="text-base font-semibold leading-tight">
            {node.name_zh ?? node.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 leading-none text-muted-foreground hover:text-foreground"
          aria-label="关闭详情"
        >
          ×
        </button>
      </div>
      {node.name_zh ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{node.name}</p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {node.category ? (
          <Badge variant="secondary" title={node.category}>
            {categoryLabel(node.category)}
          </Badge>
        ) : null}
        <span className="text-xs text-muted-foreground">
          {neighborCount} 个邻居
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        来源 The Flavor Thesaurus
      </p>
      <Button variant="outline" size="sm" className="mt-2 w-full" onClick={onDiscuss}>
        和 AI 讨论
      </Button>
    </div>
  );
}
