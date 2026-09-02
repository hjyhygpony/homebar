"use client";

// 酒单查询工具栏：名字搜索（防抖）、基酒/材料筛选、甜酸/浓郁区间滑杆、重置。
// 本组件是 filters 的唯一修改入口：内部控件状态自持，变更通过 onFiltersChange 提交，
// 因此不需要从 props 反向同步（reset 也在组件内完成）。

import { useEffect, useRef, useState } from "react";

import type { CocktailFilters, Ingredient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SPIRIT_ALL = "__all__";
const SPIRIT_ALCOHOL_FREE = "__alcohol_free__";
const INGREDIENT_ALL = "__all__";

const RANGE_MIN = 0;
const RANGE_MAX = 10;

type RangeValue = [number, number];

interface CocktailQueryBarProps {
  baseSpiritOptions: string[];
  ingredientOptions: Ingredient[];
  onFiltersChange: React.Dispatch<React.SetStateAction<CocktailFilters>>;
}

export function CocktailQueryBar({
  baseSpiritOptions,
  ingredientOptions,
  onFiltersChange,
}: CocktailQueryBarProps) {
  const [qText, setQText] = useState("");
  const [spirit, setSpirit] = useState<string>(SPIRIT_ALL);
  const [ingredientId, setIngredientId] = useState<string>(INGREDIENT_ALL);
  const [ingredientFilter, setIngredientFilter] = useState<"include" | "exclude">(
    "include",
  );
  const [sweetRange, setSweetRange] = useState<RangeValue>([RANGE_MIN, RANGE_MAX]);
  const [richRange, setRichRange] = useState<RangeValue>([RANGE_MIN, RANGE_MAX]);
  // 记录已提交的 q，避免防抖回环
  const committedQ = useRef("");

  // 输入防抖：停止输入 300ms 后才提交 q
  useEffect(() => {
    if (qText === committedQ.current) return;
    const timer = setTimeout(() => {
      committedQ.current = qText;
      onFiltersChange((prev) => ({ ...prev, q: qText === "" ? undefined : qText }));
    }, 300);
    return () => clearTimeout(timer);
  }, [qText, onFiltersChange]);

  function handleSpiritChange(value: string | null) {
    if (value === null) return;
    setSpirit(value);
    onFiltersChange((prev) => ({
      ...prev,
      base_spirit:
        value === SPIRIT_ALL || value === SPIRIT_ALCOHOL_FREE ? undefined : value,
      alcohol_free: value === SPIRIT_ALCOHOL_FREE ? true : undefined,
    }));
  }

  function applyIngredient(id: string, filter: "include" | "exclude") {
    onFiltersChange((prev) => ({
      ...prev,
      ingredient_id: id === INGREDIENT_ALL ? undefined : Number(id),
      ingredient_filter: id === INGREDIENT_ALL ? undefined : filter,
    }));
  }

  function handleIngredientChange(value: string | null) {
    if (value === null) return;
    setIngredientId(value);
    applyIngredient(value, ingredientFilter);
  }

  function handleIngredientFilterChange(filter: "include" | "exclude") {
    setIngredientFilter(filter);
    if (ingredientId !== INGREDIENT_ALL) applyIngredient(ingredientId, filter);
  }

  function commitRange(key: "sweet_sour" | "richness", range: RangeValue) {
    const [lo, hi] = range;
    onFiltersChange((prev) => ({
      ...prev,
      [`${key}_min`]: lo === RANGE_MIN ? undefined : lo,
      [`${key}_max`]: hi === RANGE_MAX ? undefined : hi,
    }));
  }

  function handleReset() {
    committedQ.current = "";
    setQText("");
    setSpirit(SPIRIT_ALL);
    setIngredientId(INGREDIENT_ALL);
    setIngredientFilter("include");
    setSweetRange([RANGE_MIN, RANGE_MAX]);
    setRichRange([RANGE_MIN, RANGE_MAX]);
    onFiltersChange({});
  }

  const ingredientName = (id: string) =>
    ingredientOptions.find((item) => String(item.id) === id)?.name ?? id;

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <Label htmlFor="cocktail-q">搜索</Label>
          <Input
            id="cocktail-q"
            value={qText}
            onChange={(event) => setQText(event.target.value)}
            placeholder="按名字模糊搜索"
          />
        </div>

        <div className="flex min-w-36 flex-1 flex-col gap-1.5">
          <Label>基酒</Label>
          <Select value={spirit} onValueChange={handleSpiritChange}>
            <SelectTrigger aria-label="基酒筛选" className="w-full">
              <SelectValue>
                {(value: string) =>
                  value === SPIRIT_ALL
                    ? "全部基酒"
                    : value === SPIRIT_ALCOHOL_FREE
                      ? "无酒精"
                      : value
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SPIRIT_ALL}>全部基酒</SelectItem>
              {baseSpiritOptions.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
              <SelectItem value={SPIRIT_ALCOHOL_FREE}>无酒精</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex min-w-36 flex-1 flex-col gap-1.5">
          <Label>材料</Label>
          <div className="flex items-center gap-1.5">
            <Select value={ingredientId} onValueChange={handleIngredientChange}>
              <SelectTrigger aria-label="材料筛选" className="min-w-0 flex-1">
                <SelectValue>
                  {(value: string) =>
                    value === INGREDIENT_ALL ? "全部材料" : ingredientName(value)
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={INGREDIENT_ALL}>全部材料</SelectItem>
                {ingredientOptions.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div
              className="flex shrink-0 overflow-hidden rounded-lg border"
              role="group"
              aria-label="材料包含/排除"
            >
              {(["include", "exclude"] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={ingredientFilter === mode ? "default" : "ghost"}
                  className="rounded-none"
                  disabled={ingredientId === INGREDIENT_ALL}
                  onClick={() => handleIngredientFilterChange(mode)}
                >
                  {mode === "include" ? "含" : "不含"}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={handleReset}>
          重置筛选
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label className="tabular-nums">
            甜酸 {sweetRange[0]}–{sweetRange[1]}
          </Label>
          <Slider
            value={sweetRange}
            onValueChange={(value) => setSweetRange(value as RangeValue)}
            onValueCommitted={(value) => commitRange("sweet_sour", value as RangeValue)}
            getAriaLabel={(index) => (index === 0 ? "甜酸下限" : "甜酸上限")}
            min={RANGE_MIN}
            max={RANGE_MAX}
            step={1}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="tabular-nums">
            浓郁 {richRange[0]}–{richRange[1]}
          </Label>
          <Slider
            value={richRange}
            onValueChange={(value) => setRichRange(value as RangeValue)}
            onValueCommitted={(value) => commitRange("richness", value as RangeValue)}
            getAriaLabel={(index) => (index === 0 ? "浓郁下限" : "浓郁上限")}
            min={RANGE_MIN}
            max={RANGE_MAX}
            step={1}
          />
        </div>
      </div>
    </div>
  );
}
