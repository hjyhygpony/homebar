"use client";

import { memo } from "react";
import { Handle, Position } from "reactflow";

import type { FlavorGraphNode } from "./flavor-layout";
import { categoryLabel } from "./flavor-layout";

// React Flow 自定义节点：中文名为主、英文名为次、左侧 category 色点，右上角「+」加入篮子。
function FlavorNodeInner({ data }: { data: FlavorGraphNode["data"] }) {
  const { flavor, color, onAdd, inBasket } = data;
  return (
    <div
      className="relative rounded-md border bg-card px-3 py-2 text-card-foreground shadow-sm"
      style={{ borderColor: color, minWidth: 92 }}
    >
      {onAdd ? (
        <button
          type="button"
          title={inBasket ? "已在篮子中" : `加入风味篮子：${flavor.name_zh ?? flavor.name}`}
          aria-label={`将 ${flavor.name_zh ?? flavor.name} 加入篮子`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onAdd(flavor);
          }}
          className={
            "absolute -right-2 -top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full border bg-background text-xs leading-none shadow-sm hover:bg-accent " +
            (inBasket ? "text-primary" : "")
          }
        >
          {inBasket ? "✓" : "+"}
        </button>
      ) : null}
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
