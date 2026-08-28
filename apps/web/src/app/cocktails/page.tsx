"use client";

import { useCallback, useEffect, useState } from "react";

import {
  createCocktail,
  deleteCocktail,
  getCocktail,
  listCocktails,
  updateCocktail,
} from "@/lib/cocktails";
import { listIngredients } from "@/lib/ingredients";
import type {
  CocktailDetail,
  CocktailPayload,
  CocktailSummary,
  Ingredient,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CocktailFormDialog } from "@/components/cocktails/cocktail-form-dialog";
import { CocktailDetailDialog } from "@/components/cocktails/cocktail-detail-dialog";
import { DeleteCocktailDialog } from "@/components/cocktails/delete-cocktail-dialog";

const SOURCE_LABELS: Record<CocktailSummary["source"], string> = {
  manual: "手动",
  diy: "DIY",
};

export default function CocktailsPage() {
  const [items, setItems] = useState<CocktailSummary[]>([]);
  const [ingredientOptions, setIngredientOptions] = useState<Ingredient[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CocktailDetail | null>(null);
  const [deleting, setDeleting] = useState<CocktailSummary | null>(null);

  const load = useCallback(() => {
    return listCocktails()
      .then((res) => {
        setItems(res.items);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"));
  }, []);

  useEffect(() => {
    let cancelled = false;
    listCocktails()
      .then((res) => {
        if (!cancelled) {
          setItems(res.items);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "加载失败");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    listIngredients()
      .then((res) => {
        if (!cancelled) setIngredientOptions(res.items);
      })
      .catch(() => {
        // 材料选项加载失败不阻塞列表；表单打开时会提示
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleEdit(summary: CocktailSummary) {
    try {
      const detail = await getCocktail(summary.id);
      setEditing(detail);
      setFormOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    }
  }

  function handleEditFromDetail(detail: CocktailDetail) {
    setDetailId(null);
    setEditing(detail);
    setFormOpen(true);
  }

  async function handleSubmit(payload: CocktailPayload) {
    if (editing) {
      await updateCocktail(editing.id, payload);
    } else {
      await createCocktail(payload);
    }
    await load();
  }

  async function handleDelete(cocktail: CocktailSummary) {
    try {
      await deleteCocktail(cocktail.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof Error ? err.message : "删除失败");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">酒单</h1>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          新增酒
        </Button>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex flex-col divide-y rounded-md border">
        {loaded && items.length === 0 && !error ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            还没有酒，点击右上角「新增酒」录入第一杯。
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    className="font-medium hover:underline"
                    onClick={() => setDetailId(item.id)}
                  >
                    {item.name}
                  </button>
                  {item.base_spirits.length > 0 ? (
                    item.base_spirits.map((spirit) => (
                      <Badge key={spirit} variant="outline">
                        {spirit}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="outline">无酒精</Badge>
                  )}
                  <Badge variant="secondary">{SOURCE_LABELS[item.source]}</Badge>
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                  甜酸 {item.sweet_sour} · 浓郁 {item.richness} · 酒精感{" "}
                  {item.alcohol_perception}
                  {item.abv != null ? ` · ABV ${item.abv}%` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => setDetailId(item.id)}>
                  详情
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleEdit(item)}>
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
            </div>
          ))
        )}
      </div>

      {detailId !== null ? (
        <CocktailDetailDialog
          key={detailId}
          cocktailId={detailId}
          open={detailId !== null}
          onOpenChange={(open) => {
            if (!open) setDetailId(null);
          }}
          onEdit={handleEditFromDetail}
        />
      ) : null}
      {formOpen ? (
        <CocktailFormDialog
          key={editing?.id ?? "new"}
          open={formOpen}
          onOpenChange={setFormOpen}
          initial={editing}
          ingredientOptions={ingredientOptions}
          onSubmit={handleSubmit}
        />
      ) : null}
      <DeleteCocktailDialog
        cocktail={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
