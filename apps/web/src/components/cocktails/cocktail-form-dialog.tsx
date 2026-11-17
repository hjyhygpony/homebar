"use client";

import { useMemo, useState } from "react";

import type {
  CocktailDetail,
  CocktailPayload,
  Ingredient,
  Source,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";

const SOURCE_LABELS: Record<Source, string> = {
  manual: "手动录入",
  diy: "DIY",
};

const COORD_FIELDS = [
  { key: "sweet_sour", label: "甜酸", low: "极酸", high: "极甜" },
  { key: "richness", label: "浓郁度", low: "极清爽", high: "极浓郁" },
  { key: "alcohol_perception", label: "酒精感", low: "喝不出", high: "很冲" },
] as const;

interface IngredientRow {
  key: number;
  ingredient_id: number | null;
  amount: string;
  unit: string;
  is_required: boolean;
  is_garnish: boolean;
  note: string;
}

let rowKeyCounter = 0;

function makeRow(partial?: Partial<IngredientRow>): IngredientRow {
  return {
    key: ++rowKeyCounter,
    ingredient_id: null,
    amount: "",
    unit: "ml",
    is_required: true,
    is_garnish: false,
    note: "",
    ...partial,
  };
}

interface CocktailFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 传入则为编辑，否则为新增 */
  initial?: CocktailDetail | null;
  ingredientOptions: Ingredient[];
  onSubmit: (payload: CocktailPayload) => Promise<void>;
}

function orNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

function parseTags(text: string): string[] {
  return text
    .split(/[,，、]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

// 依赖父组件在每次打开时重新挂载（key 区分编辑目标），状态在挂载时初始化
export function CocktailFormDialog({
  open,
  onOpenChange,
  initial,
  ingredientOptions,
  onSubmit,
}: CocktailFormDialogProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [source, setSource] = useState<Source>(initial?.source ?? "manual");
  const [method, setMethod] = useState(initial?.method ?? "");
  const [glassware, setGlassware] = useState(initial?.glassware ?? "");
  const [garnish, setGarnish] = useState(initial?.garnish ?? "");
  const [steps, setSteps] = useState(initial?.steps ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [sweetSour, setSweetSour] = useState(initial?.sweet_sour ?? 5);
  const [richness, setRichness] = useState(initial?.richness ?? 5);
  const [alcoholPerception, setAlcoholPerception] = useState(
    initial?.alcohol_perception ?? 5,
  );
  const [abv, setAbv] = useState(initial?.abv != null ? String(initial.abv) : "");
  const [tagsText, setTagsText] = useState(initial?.tags.join(", ") ?? "");
  const [rows, setRows] = useState<IngredientRow[]>(() =>
    initial && initial.ingredients.length > 0
      ? initial.ingredients.map((item) =>
          makeRow({
            ingredient_id: item.ingredient_id,
            amount: item.amount != null ? String(item.amount) : "",
            unit: item.unit,
            is_required: item.is_required,
            is_garnish: item.is_garnish,
            note: item.note ?? "",
          }),
        )
      : [makeRow()],
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const coordValues: Record<(typeof COORD_FIELDS)[number]["key"], [number, (v: number) => void]> = {
    sweet_sour: [sweetSour, setSweetSour],
    richness: [richness, setRichness],
    alcohol_perception: [alcoholPerception, setAlcoholPerception],
  };

  // 与后端 computed_abv 规则一致：仅 ml / g 用量、非装饰参与，缺 abv 视为 0
  const computedAbvPreview = useMemo(() => {
    let total = 0;
    let alcohol = 0;
    for (const row of rows) {
      if (row.ingredient_id === null || row.is_garnish) continue;
      if (row.amount.trim() === "") continue;
      const amount = Number(row.amount);
      if (!Number.isFinite(amount)) continue;
      if (row.unit.trim() !== "ml" && row.unit.trim() !== "g") continue;
      total += amount;
      const abv =
        ingredientOptions.find((option) => option.id === row.ingredient_id)?.abv ?? null;
      if (abv != null) alcohol += (amount * abv) / 100;
    }
    if (total === 0) return null;
    return Math.round((alcohol / total) * 100 * 10) / 10;
  }, [rows, ingredientOptions]);

  function updateRow(key: number, patch: Partial<IngredientRow>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function removeRow(key: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("请输入酒的名称");
      return;
    }
    if (rows.length === 0 || rows.some((row) => row.ingredient_id === null)) {
      setError("每行材料都要选择一种材料（至少 1 行）");
      return;
    }
    for (const row of rows) {
      if (row.amount.trim() !== "" && Number.isNaN(Number(row.amount))) {
        setError("数量必须是数字；定性量（适量/补满等）请留空数量，把描述写进单位");
        return;
      }
    }
    if (abv.trim() !== "" && Number.isNaN(Number(abv))) {
      setError("ABV 必须是数字");
      return;
    }

    const payload: CocktailPayload = {
      name: name.trim(),
      method: orNull(method),
      glassware: orNull(glassware),
      garnish: orNull(garnish),
      steps: orNull(steps),
      sweet_sour: sweetSour,
      richness,
      alcohol_perception: alcoholPerception,
      abv: abv.trim() === "" ? null : Number(abv),
      tags: parseTags(tagsText),
      source,
      notes: orNull(notes),
      ingredients: rows.map((row) => ({
        ingredient_id: row.ingredient_id as number,
        amount: row.amount.trim() === "" ? null : Number(row.amount),
        unit: row.unit.trim(),
        is_required: row.is_required,
        is_garnish: row.is_garnish,
        note: orNull(row.note),
      })),
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? "编辑酒" : "新增酒"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cocktail-name">名称</Label>
              <Input
                id="cocktail-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="如：桂花烤奶威士忌"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>来源</Label>
              <Select
                value={source}
                onValueChange={(value) => {
                  if (value) setSource(value as Source);
                }}
              >
                <SelectTrigger aria-label="来源">
                  <SelectValue>{(value: Source) => SOURCE_LABELS[value]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SOURCE_LABELS) as Source[]).map((item) => (
                    <SelectItem key={item} value={item}>
                      {SOURCE_LABELS[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cocktail-method">手法（可选）</Label>
              <Input
                id="cocktail-method"
                value={method}
                onChange={(event) => setMethod(event.target.value)}
                placeholder="如：摇和 / 搅拌 / 直调"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cocktail-glassware">酒杯（可选）</Label>
              <Input
                id="cocktail-glassware"
                value={glassware}
                onChange={(event) => setGlassware(event.target.value)}
                placeholder="如：古典杯"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cocktail-garnish">装饰（可选）</Label>
              <Input
                id="cocktail-garnish"
                value={garnish}
                onChange={(event) => setGarnish(event.target.value)}
                placeholder="如：桂花一朵"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cocktail-abv">酒精度 ABV %（可选）</Label>
              <Input
                id="cocktail-abv"
                inputMode="decimal"
                value={abv}
                onChange={(event) => setAbv(event.target.value)}
                placeholder="如：18"
              />
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-md border p-3">
            {COORD_FIELDS.map((field) => {
              const [value, setValue] = coordValues[field.key];
              return (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span>{field.label}</span>
                    <span className="font-medium tabular-nums">{value}</span>
                  </div>
                  <Slider
                    aria-label={field.label}
                    min={0}
                    max={10}
                    step={1}
                    value={value}
                    onValueChange={(v) => setValue(v as number)}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>0 · {field.low}</span>
                    <span>10 · {field.high}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cocktail-steps">步骤（可选）</Label>
            <Textarea
              id="cocktail-steps"
              value={steps}
              onChange={(event) => setSteps(event.target.value)}
              placeholder="每行一步"
              rows={3}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cocktail-notes">备注（可选）</Label>
            <Textarea
              id="cocktail-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cocktail-tags">标签（可选，逗号分隔）</Label>
            <Input
              id="cocktail-tags"
              value={tagsText}
              onChange={(event) => setTagsText(event.target.value)}
              placeholder="如：经典, 秋冬"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label>材料明细</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRows((prev) => [...prev, makeRow()])}
              >
                添加一行
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {rows.map((row) => (
                <div
                  key={row.key}
                  className="flex flex-wrap items-center gap-2 rounded-md border p-2"
                >
                  <Select
                    value={row.ingredient_id != null ? String(row.ingredient_id) : null}
                    onValueChange={(value) => {
                      if (value) updateRow(row.key, { ingredient_id: Number(value) });
                    }}
                  >
                    <SelectTrigger aria-label="选择材料" className="min-w-36 flex-1">
                      <SelectValue placeholder="选择材料">
                        {(value: string | null) =>
                          value
                            ? (ingredientOptions.find((o) => String(o.id) === value)?.name ??
                              value)
                            : "选择材料"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ingredientOptions.map((option) => (
                        <SelectItem key={option.id} value={String(option.id)}>
                          {option.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    aria-label="数量"
                    inputMode="decimal"
                    className="w-20"
                    value={row.amount}
                    onChange={(event) => updateRow(row.key, { amount: event.target.value })}
                    placeholder="数量"
                  />
                  <Input
                    aria-label="单位"
                    className="w-20"
                    value={row.unit}
                    onChange={(event) => updateRow(row.key, { unit: event.target.value })}
                    placeholder="单位"
                  />
                  <label className="flex items-center gap-1.5 text-sm">
                    <Checkbox
                      aria-label="必需"
                      checked={row.is_required}
                      onCheckedChange={(checked) =>
                        updateRow(row.key, { is_required: checked === true })
                      }
                    />
                    必需
                  </label>
                  <label className="flex items-center gap-1.5 text-sm">
                    <Checkbox
                      aria-label="装饰"
                      checked={row.is_garnish}
                      onCheckedChange={(checked) =>
                        updateRow(row.key, { is_garnish: checked === true })
                      }
                    />
                    装饰
                  </label>
                  <Input
                    aria-label="备注"
                    className="w-24"
                    value={row.note}
                    onChange={(event) => updateRow(row.key, { note: event.target.value })}
                    placeholder="备注"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={rows.length <= 1}
                    onClick={() => removeRow(row.key)}
                  >
                    删除
                  </Button>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              定性量（适量 / 补满 / 顶部 等）：数量留空，把描述写进单位。
            </p>
            <p className="text-xs text-muted-foreground" data-testid="computed-abv-preview">
              {computedAbvPreview != null
                ? `按配方自动计算 ABV ≈ ${computedAbvPreview}%（仅统计 ml / g 用量，不含装饰）`
                : "按配方自动计算 ABV：暂无可计算用量"}
            </p>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={submitting}>
              {initial ? "保存" : "新增"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
