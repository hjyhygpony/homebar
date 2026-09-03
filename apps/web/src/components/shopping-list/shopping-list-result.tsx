"use client";

import type { ReactNode } from "react";

import { CATEGORY_LABELS } from "@/lib/types";
import type { ShoppingListResponse } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

import { countShoppingItems } from "./shopping-list-export";

interface ShoppingListResultProps {
  result: ShoppingListResponse | null;
  generated: boolean;
  generating: boolean;
  actions?: ReactNode;
}

export function ShoppingListResult({
  result,
  generated,
  generating,
  actions,
}: ShoppingListResultProps) {
  const total = result ? countShoppingItems(result) : 0;

  return (
    <section className="rounded-md border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <h2 className="text-sm font-medium">
          缺货材料{generated && total > 0 ? `（共 ${total} 项）` : ""}
        </h2>
        {actions}
      </div>
      <div className="px-4 py-3">
        {generating ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            生成中…
          </p>
        ) : !generated ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            先在上方勾选想做的酒，再点「生成清单」。
          </p>
        ) : total === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            所需材料都齐了
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {result?.groups.map((group) => (
              <div key={group.category} className="flex flex-col gap-1.5">
                <h3 className="text-sm font-medium">
                  {CATEGORY_LABELS[group.category]}
                  <span className="ml-1 text-muted-foreground">
                    （{group.items.length}）
                  </span>
                </h3>
                <ul className="flex flex-col gap-1">
                  {group.items.map((item) => (
                    <li
                      key={item.ingredient_id}
                      className="flex flex-wrap items-center gap-1.5 text-sm"
                    >
                      <span>{item.name}</span>
                      {item.is_garnish ? (
                        <Badge variant="outline">装饰</Badge>
                      ) : null}
                      {!item.is_required ? (
                        <Badge variant="secondary">可选</Badge>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
