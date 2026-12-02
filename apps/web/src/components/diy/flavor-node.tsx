"use client";

import { memo } from "react";
import { Handle, Position } from "reactflow";

import type { FlavorGraphNode } from "./flavor-layout";
import { categoryLabel } from "./flavor-layout";

// React Flow 自定义节点：中文名为主、英文名为次、左侧 category 色点。
function FlavorNodeInner({ data }: { data: FlavorGraphNode["data"] }) {
  const { flavor, color } = data;
  return (
    <div
      className="rounded-md border bg-card px-3 py-2 text-card-foreground shadow-sm"
      style={{ borderColor: color, minWidth: 92 }}
    >
      <Handle type="target" position={Position.Top} className="!bg-transparent" />
      <div className="flex items-center gap-1.5">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: color }}
          title={categoryLabel(flavor.category)}
        />
        <span className="truncate text-sm font-medium leading-tight">
          {flavor.name_zh ?? flavor.name}
        </span>
      </div>
      <p className="truncate text-[11px] text-muted-foreground">{flavor.name}</p>
      <Handle type="source" position={Position.Bottom} className="!bg-transparent" />
    </div>
  );
}

export const FlavorNodeComponent = memo(FlavorNodeInner);
