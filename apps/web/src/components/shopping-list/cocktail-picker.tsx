"use client";

import Link from "next/link";

import type { CocktailSummary } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

interface CocktailPickerProps {
  items: CocktailSummary[];
  loaded: boolean;
  error: string;
  selected: ReadonlySet<number>;
  onToggle: (id: number, checked: boolean) => void;
  onSelectAll: () => void;
  onClear: () => void;
}

export function CocktailPicker({
  items,
  loaded,
  error,
  selected,
  onToggle,
  onSelectAll,
  onClear,
}: CocktailPickerProps) {
  return (
    <section className="rounded-md border">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
        <h2 className="text-sm font-medium">
          选择要做的酒{selected.size > 0 ? `（已选 ${selected.size}）` : ""}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onSelectAll}
            disabled={items.length === 0}
          >
            全选
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            disabled={selected.size === 0}
          >
            清空
          </Button>
        </div>
      </div>
      <div className="px-4 py-3">
        {!loaded ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            加载酒单中…
          </p>
        ) : error ? (
          <p className="py-4 text-center text-sm text-destructive">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            还没有酒，请先到
            <Link href="/cocktails" className="underline underline-offset-4">
              酒单
            </Link>
            录入。
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
              >
                <Checkbox
                  checked={selected.has(item.id)}
                  onCheckedChange={(checked) => onToggle(item.id, checked)}
                  aria-label={item.name}
                />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {item.name}
                </span>
                {item.base_spirits.length > 0 ? (
                  item.base_spirits.map((spirit) => (
                    <Badge key={spirit} variant="outline">
                      {spirit}
                    </Badge>
                  ))
                ) : (
                  <Badge variant="outline">无酒精</Badge>
                )}
              </label>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
