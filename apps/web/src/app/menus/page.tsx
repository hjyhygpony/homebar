"use client";

// 菜单库：列表 / 编辑器（新建·编辑）/ 查看预览 三种模式同页切换。

import { useCallback, useEffect, useState } from "react";

import { listCocktails } from "@/lib/cocktails";
import { createMenu, deleteMenu, listMenus, updateMenu } from "@/lib/menus";
import type {
  CocktailSummary,
  Menu,
  MenuPayload,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteMenuDialog } from "@/components/menus/delete-menu-dialog";
import { MenuEditor } from "@/components/menus/menu-editor";
import { MenuExportControls } from "@/components/menus/menu-export-controls";
import { MenuPreview, TEMPLATE_LABELS } from "@/components/menus/menu-template-preview";

type Mode =
  | { kind: "list" }
  | { kind: "editor"; menu: Menu | null }
  | { kind: "view"; menu: Menu };

function formatCreatedAt(value: string): string {
  return value.slice(0, 16).replace("T", " ");
}

export default function MenusPage() {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [cocktails, setCocktails] = useState<CocktailSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [deleting, setDeleting] = useState<Menu | null>(null);

  const load = useCallback(() => {
    return Promise.all([listMenus(), listCocktails()])
      .then(([menuRes, cocktailRes]) => {
        setMenus(menuRes.items);
        setCocktails(cocktailRes.items);
        setError("");
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "加载失败"),
      );
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listMenus(), listCocktails()])
      .then(([menuRes, cocktailRes]) => {
        if (!cancelled) {
          setMenus(menuRes.items);
          setCocktails(cocktailRes.items);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "加载失败");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cocktailsById = new Map(cocktails.map((c) => [c.id, c]));

  // cocktail_ids 有序 match listCocktails() 结果；已删除的酒直接跳过
  function resolveMenuCocktails(menu: Menu): CocktailSummary[] {
    return menu.cocktail_ids
      .map((id) => cocktailsById.get(id))
      .filter((c): c is CocktailSummary => c !== undefined);
  }

  async function handleSave(editing: Menu | null, payload: MenuPayload) {
    if (editing) {
      await updateMenu(editing.id, payload);
    } else {
      await createMenu(payload);
    }
    await load();
    setMode({ kind: "list" });
  }

  async function handleDelete(menu: Menu) {
    try {
      await deleteMenu(menu.id);
      setDeleting(null);
      if (mode.kind === "view" && mode.menu.id === menu.id) {
        setMode({ kind: "list" });
      }
      await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof Error ? err.message : "删除失败");
    }
  }

  if (mode.kind === "editor") {
    const editing = mode.menu;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMode({ kind: "list" })}
          >
            ← 返回
          </Button>
          <h1 className="text-lg font-semibold">
            {editing ? "编辑菜单" : "新建菜单"}
          </h1>
        </div>
        <MenuEditor
          key={editing?.id ?? "new"}
          availableCocktails={cocktails}
          initial={editing}
          onSave={(payload) => handleSave(editing, payload)}
          onCancel={() => setMode({ kind: "list" })}
        />
      </div>
    );
  }

  if (mode.kind === "view") {
    const menu = mode.menu;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMode({ kind: "list" })}
            >
              ← 返回
            </Button>
            <h1 className="text-lg font-semibold">{menu.name}</h1>
            <Badge variant="secondary">{TEMPLATE_LABELS[menu.template]}</Badge>
            <span className="text-sm text-muted-foreground">
              {menu.cocktail_ids.length} 杯酒 · {formatCreatedAt(menu.created_at)}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleting(menu)}
          >
            删除
          </Button>
        </div>
        <MenuPreview
          name={menu.name}
          template={menu.template}
          cocktails={resolveMenuCocktails(menu)}
          backgroundImageUrl={menu.background_image_url}
          className="mx-auto w-full max-w-[400px] rounded-lg border shadow-sm"
        />
        <MenuExportControls
          name={menu.name}
          template={menu.template}
          cocktails={resolveMenuCocktails(menu)}
          backgroundImageUrl={menu.background_image_url}
          className="justify-center"
        />
        <DeleteMenuDialog
          menu={deleting}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          onConfirm={handleDelete}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">菜单</h1>
        <Button onClick={() => setMode({ kind: "editor", menu: null })}>
          新建菜单
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col divide-y rounded-md border">
        {loaded && menus.length === 0 && !error ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            还没有菜单，点击右上角「新建菜单」创建第一份。
          </p>
        ) : (
          menus.map((menu) => (
            <div
              key={menu.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    className="font-medium hover:underline"
                    onClick={() => setMode({ kind: "view", menu })}
                  >
                    {menu.name}
                  </button>
                  <Badge variant="secondary">
                    {TEMPLATE_LABELS[menu.template]}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {menu.cocktail_ids.length} 杯酒 · {formatCreatedAt(menu.created_at)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMode({ kind: "view", menu })}
                >
                  查看
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMode({ kind: "editor", menu })}
                >
                  编辑
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleting(menu)}
                >
                  删除
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <DeleteMenuDialog
        menu={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
