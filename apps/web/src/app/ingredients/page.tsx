"use client";

import { useCallback, useEffect, useState } from "react";

import {
  CATEGORIES,
  CATEGORY_LABELS,
  createIngredient,
  deleteIngredient,
  listIngredients,
  updateIngredient,
  type Category,
  type Ingredient,
  type IngredientPayload,
} from "@/lib/ingredients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IngredientFormDialog } from "@/components/ingredients/ingredient-form-dialog";
import { DeleteIngredientDialog } from "@/components/ingredients/delete-ingredient-dialog";

const ALL_CATEGORIES = "all";

export default function IngredientsPage() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [deleting, setDeleting] = useState<Ingredient | null>(null);

  const load = useCallback(() => {
    const params = {
      q: q || undefined,
      category: category === ALL_CATEGORIES ? undefined : (category as Category),
    };
    return listIngredients(params).then((res) => setItems(res.items));
  }, [q, category]);

  useEffect(() => {
    let cancelled = false;
    const params = {
      q: q || undefined,
      category: category === ALL_CATEGORIES ? undefined : (category as Category),
    };
    listIngredients(params).then((res) => {
      if (!cancelled) setItems(res.items);
    });
    return () => {
      cancelled = true;
    };
  }, [q, category]);

  async function handleToggleStock(item: Ingredient, value: boolean) {
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, in_stock: value } : it)),
    );
    await updateIngredient(item.id, { in_stock: value });
  }

  async function handleSubmit(payload: IngredientPayload) {
    if (editing) {
      await updateIngredient(editing.id, payload);
    } else {
      await createIngredient(payload);
    }
    await load();
  }

  async function handleDelete(item: Ingredient) {
    await deleteIngredient(item.id);
    setDeleting(null);
    await load();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">材料</h1>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          新增材料
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="搜索名称…"
          className="w-56"
        />
        <Select
          value={category}
          onValueChange={(value) => {
            if (value) setCategory(value);
          }}
        >
          <SelectTrigger className="w-44" aria-label="筛选分类">
            <SelectValue>
              {(value: string) =>
                value === ALL_CATEGORIES
                  ? "全部分类"
                  : CATEGORY_LABELS[value as Category]}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CATEGORIES}>全部分类</SelectItem>
            {CATEGORIES.map((item) => (
              <SelectItem key={item} value={item}>
                {CATEGORY_LABELS[item]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead className="w-32">分类</TableHead>
              <TableHead className="w-20">ABV</TableHead>
              <TableHead className="w-28">库存</TableHead>
              <TableHead className="w-36 text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  没有符合条件的材料
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="font-medium">{item.name}</span>
                      {item.flavor_tags.length > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          {item.flavor_tags.join(" · ")}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{CATEGORY_LABELS[item.category]}</Badge>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {item.abv != null ? `${item.abv}%` : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={item.in_stock}
                        onCheckedChange={(value) => handleToggleStock(item, value)}
                        aria-label={`${item.name} 库存开关`}
                      />
                      <span className="text-sm text-muted-foreground">
                        {item.in_stock ? "有" : "缺"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(item);
                          setFormOpen(true);
                        }}
                      >
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleting(item)}
                      >
                        删除
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {formOpen ? (
        <IngredientFormDialog
          key={editing?.id ?? "new"}
          open={formOpen}
          onOpenChange={setFormOpen}
          initial={editing}
          onSubmit={handleSubmit}
        />
      ) : null}
      <DeleteIngredientDialog
        ingredient={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
