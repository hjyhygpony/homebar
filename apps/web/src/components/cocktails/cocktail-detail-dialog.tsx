"use client";

import { useEffect, useState } from "react";

import { getCocktail } from "@/lib/cocktails";
import type { CocktailDetail, RecipeIngredientOut } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const SCALE_OPTIONS = [0.5, 1, 1.5, 2] as const;

const SOURCE_LABELS: Record<CocktailDetail["source"], string> = {
  manual: "手动录入",
  diy: "DIY",
};

function formatAmount(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

interface CocktailDetailDialogProps {
  cocktailId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (detail: CocktailDetail) => void;
}

// 依赖父组件在每次打开时重新挂载（key = cocktailId），缩放倍数等状态随挂载重置
export function CocktailDetailDialog({
  cocktailId,
  open,
  onOpenChange,
  onEdit,
}: CocktailDetailDialogProps) {
  const [detail, setDetail] = useState<CocktailDetail | null>(null);
  const [error, setError] = useState("");
  const [factor, setFactor] = useState<number>(1);

  useEffect(() => {
    let cancelled = false;
    getCocktail(cocktailId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "加载失败");
      });
    return () => {
      cancelled = true;
    };
  }, [cocktailId]);

  function renderAmount(item: RecipeIngredientOut): string {
    if (item.amount === null) {
      return item.unit ? `${item.unit}（按口味）` : "按口味";
    }
    return `${formatAmount(item.amount * factor)} ${item.unit}`.trim();
  }

  const optionalFields: Array<{ label: string; value: string | null }> = detail
    ? [
        { label: "手法", value: detail.method },
        { label: "酒杯", value: detail.glassware },
        { label: "装饰", value: detail.garnish },
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {detail?.name ?? "加载中…"}
            {detail ? (
              <Badge variant="secondary">{SOURCE_LABELS[detail.source]}</Badge>
            ) : null}
          </DialogTitle>
        </DialogHeader>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {!detail && !error ? (
          <p className="py-8 text-center text-sm text-muted-foreground">加载中…</p>
        ) : null}

        {detail ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-1.5">
              {detail.base_spirits.length > 0 ? (
                detail.base_spirits.map((spirit) => (
                  <Badge key={spirit} variant="outline">
                    {spirit}
                  </Badge>
                ))
              ) : (
                <Badge variant="outline">无酒精</Badge>
              )}
              {detail.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: "甜酸", value: detail.sweet_sour },
                  { label: "浓郁", value: detail.richness },
                  { label: "酒精感", value: detail.alcohol_perception },
                  {
                    label: "ABV",
                    value: detail.abv != null ? `${detail.abv}%` : "—",
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-md border py-2">
                    <div className="text-base font-semibold tabular-nums">{item.value}</div>
                    <div className="text-xs text-muted-foreground">{item.label}</div>
                  </div>
                ))}
              </div>
              {detail.computed_abv != null ? (
                <p className="text-xs text-muted-foreground">
                  自动计算 ABV {detail.computed_abv}%
                  {detail.abv != null ? `（手动填写 ${detail.abv}%）` : ""}
                  ：按配方中 ml / g 用量估算，不含装饰与定性量。
                </p>
              ) : null}
            </div>

            {optionalFields.some((field) => field.value) ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {optionalFields
                  .filter((field) => field.value)
                  .map((field) => (
                    <span key={field.label}>
                      <span className="text-muted-foreground">{field.label}：</span>
                      {field.value}
                    </span>
                  ))}
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">材料</h3>
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="等比例缩放倍数"
                >
                  <span className="mr-1 text-xs text-muted-foreground">倍数</span>
                  {SCALE_OPTIONS.map((option) => (
                    <Button
                      key={option}
                      type="button"
                      size="sm"
                      variant={factor === option ? "default" : "outline"}
                      onClick={() => setFactor(option)}
                    >
                      ×{option}
                    </Button>
                  ))}
                </div>
              </div>
              <ul className="flex flex-col divide-y rounded-md border">
                {detail.ingredients.map((item) => (
                  <li
                    key={item.ingredient_id}
                    className={cn(
                      "flex items-center justify-between gap-2 px-3 py-2 text-sm",
                      !item.in_stock && "opacity-50",
                    )}
                  >
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className={cn(!item.in_stock && "text-muted-foreground")}>
                        {item.name}
                      </span>
                      {item.is_garnish ? <Badge variant="outline">装饰</Badge> : null}
                      {!item.is_required ? <Badge variant="outline">可选</Badge> : null}
                      {!item.in_stock ? (
                        <Badge variant="destructive">缺料</Badge>
                      ) : null}
                      {item.note ? (
                        <span className="text-xs text-muted-foreground">{item.note}</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {renderAmount(item)}
                    </span>
                  </li>
                ))}
              </ul>
              {factor !== 1 ? (
                <p className="text-xs text-muted-foreground">
                  数值量已按 ×{factor} 缩放；定性量不变，按口味调整。
                </p>
              ) : null}
            </div>

            {detail.steps ? (
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-medium">步骤</h3>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                  {detail.steps}
                </p>
              </div>
            ) : null}
            {detail.notes ? (
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-medium">备注</h3>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                  {detail.notes}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          <Button
            type="button"
            disabled={!detail}
            onClick={() => detail && onEdit(detail)}
          >
            编辑
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
