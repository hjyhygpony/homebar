"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { listCocktails } from "@/lib/cocktails";
import { getShoppingList } from "@/lib/shopping";
import type { CocktailSummary, ShoppingListResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CocktailPicker } from "@/components/shopping-list/cocktail-picker";
import { ShoppingListResult } from "@/components/shopping-list/shopping-list-result";
import {
  buildShoppingListText,
  countShoppingItems,
  downloadBlob,
  renderShoppingListPng,
} from "@/components/shopping-list/shopping-list-export";

export default function ShoppingListPage() {
  const [items, setItems] = useState<CocktailSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [includeOptional, setIncludeOptional] = useState(true);

  const [result, setResult] = useState<ShoppingListResponse | null>(null);
  const [generated, setGenerated] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    listCocktails()
      .then((res) => {
        if (!cancelled) {
          setItems(res.items);
          setLoadError("");
        }
      })
      .catch((err) => {
        if (!cancelled)
          setLoadError(err instanceof Error ? err.message : "加载失败");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const generate = useCallback((ids: number[], optional: boolean) => {
    setGenerating(true);
    setGenerateError("");
    return getShoppingList({ cocktail_ids: ids, include_optional: optional })
      .then((res) => {
        setResult(res);
        setGenerated(true);
      })
      .catch((err) => {
        setGenerateError(err instanceof Error ? err.message : "生成失败");
      })
      .finally(() => setGenerating(false));
  }, []);

  function handleToggle(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function handleGenerate() {
    if (selected.size === 0 || generating) return;
    generate(Array.from(selected), includeOptional);
  }

  function handleToggleOptional(value: boolean) {
    setIncludeOptional(value);
    // 已生成过清单时，开关切换立即按新条件重新生成
    if (generated && selected.size > 0) {
      generate(Array.from(selected), value);
    }
  }

  async function handleCopy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(buildShoppingListText(result));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2000);
  }

  async function handleExport() {
    if (!result || exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const blob = await renderShoppingListPng(result);
      downloadBlob(blob, "shopping-list.png");
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "导出失败");
    } finally {
      setExporting(false);
    }
  }

  const hasItems = result !== null && countShoppingItems(result) > 0;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">备货清单</h1>

      <CocktailPicker
        items={items}
        loaded={loaded}
        error={loadError}
        selected={selected}
        onToggle={handleToggle}
        onSelectAll={() => setSelected(new Set(items.map((item) => item.id)))}
        onClear={() => setSelected(new Set())}
      />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Switch
            checked={includeOptional}
            onCheckedChange={handleToggleOptional}
            aria-label="包含装饰 / 可选材料"
          />
          包含装饰 / 可选材料
        </label>
        <Button
          onClick={handleGenerate}
          disabled={selected.size === 0 || generating}
        >
          {generating ? "生成中…" : "生成清单"}
        </Button>
        {loaded && items.length > 0 && selected.size === 0 ? (
          <span className="text-sm text-muted-foreground">
            先勾选至少一杯酒
          </span>
        ) : null}
      </div>

      {generateError ? (
        <p className="text-sm text-destructive" role="alert">
          {generateError}
        </p>
      ) : null}

      <ShoppingListResult
        result={result}
        generated={generated}
        generating={generating}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
              disabled={!hasItems}
            >
              复制文本
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={!hasItems || exporting}
            >
              {exporting ? "导出中…" : "导出 PNG"}
            </Button>
            {copyState === "copied" ? (
              <span role="status" className="text-sm text-emerald-600">
                已复制
              </span>
            ) : null}
            {copyState === "failed" ? (
              <span role="alert" className="text-sm text-destructive">
                复制失败，请重试
              </span>
            ) : null}
            {exportError ? (
              <span role="alert" className="text-sm text-destructive">
                {exportError}
              </span>
            ) : null}
          </div>
        }
      />
    </div>
  );
}
