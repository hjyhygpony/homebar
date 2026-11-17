"use client";

import { useState } from "react";

import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  type Ingredient,
  type IngredientPayload,
} from "@/lib/ingredients";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";

interface IngredientFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 传入则为编辑，否则为新增 */
  initial?: Ingredient | null;
  onSubmit: (payload: IngredientPayload) => Promise<void>;
}

function parseTags(text: string): string[] {
  return text
    .split(/[,，、]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

// 依赖父组件在每次打开时重新挂载（key 区分编辑目标），状态在挂载时初始化
export function IngredientFormDialog({
  open,
  onOpenChange,
  initial,
  onSubmit,
}: IngredientFormDialogProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "base_spirit");
  const [inStock, setInStock] = useState(initial?.in_stock ?? true);
  const [abv, setAbv] = useState(initial?.abv != null ? String(initial.abv) : "");
  const [tagsText, setTagsText] = useState(initial?.flavor_tags.join(", ") ?? "");
  const [nameError, setNameError] = useState("");
  const [abvError, setAbvError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setNameError("请输入材料名称");
      return;
    }
    let abvValue: number | null = null;
    if (abv.trim() !== "") {
      abvValue = Number(abv);
      if (!Number.isFinite(abvValue) || abvValue < 0 || abvValue > 100) {
        setAbvError("ABV 需为 0–100 之间的数字，留空表示未知/非酒精");
        return;
      }
    }
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        category,
        in_stock: inStock,
        flavor_tags: parseTags(tagsText),
        abv: abvValue,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? "编辑材料" : "新增材料"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ingredient-name">名称</Label>
            <Input
              id="ingredient-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (event.target.value.trim()) setNameError("");
              }}
              placeholder="如：白朗姆"
            />
            {nameError ? <p className="text-sm text-destructive">{nameError}</p> : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label>分类</Label>
            <Select value={category} onValueChange={(value) => setCategory(value as Category)}>
              <SelectTrigger>
                <SelectValue>
                  {(value: Category) => CATEGORY_LABELS[value]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {CATEGORY_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="ingredient-in-stock">有库存</Label>
            <Switch id="ingredient-in-stock" checked={inStock} onCheckedChange={setInStock} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ingredient-abv">酒精度 ABV %（可选）</Label>
            <Input
              id="ingredient-abv"
              inputMode="decimal"
              value={abv}
              onChange={(event) => {
                setAbv(event.target.value);
                if (abvError) setAbvError("");
              }}
              placeholder="如 40"
            />
            {abvError ? (
              <p className="text-sm text-destructive">{abvError}</p>
            ) : (
              <p className="text-xs text-muted-foreground">留空表示未知或非酒精。</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ingredient-tags">风味标签（可选，逗号分隔）</Label>
            <Input
              id="ingredient-tags"
              value={tagsText}
              onChange={(event) => setTagsText(event.target.value)}
              placeholder="如：甜, 香草"
            />
          </div>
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
