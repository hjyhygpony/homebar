"use client";

// 菜单编辑器（新建 / 编辑）：名称 / 模板 / 有序选酒 / 背景图 + 滤镜，
// 右侧（移动端下方）实时预览。编辑时通过 initial 回填。

import { useEffect, useRef, useState } from "react";

import type { CocktailSummary, Menu, MenuPayload, Template } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import {
  MENU_FILTERS,
  applyImageFilter,
  type MenuFilterKey,
} from "./menu-background";
import { MenuExportControls } from "./menu-export-controls";
import { MenuPreview, TEMPLATE_LABELS } from "./menu-template-preview";

const TEMPLATES: Template[] = ["minimal", "retro", "sketch", "neon"];

interface MenuEditorProps {
  availableCocktails: CocktailSummary[];
  initial?: Menu | null;
  onSave: (payload: MenuPayload) => Promise<void>;
  onCancel: () => void;
}

export function MenuEditor({
  availableCocktails,
  initial = null,
  onSave,
  onCancel,
}: MenuEditorProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [template, setTemplate] = useState<Template>(
    initial?.template ?? "minimal",
  );
  const [selectedIds, setSelectedIds] = useState<number[]>(
    initial?.cocktail_ids ?? [],
  );
  // 编辑回填时，已存（已烘焙）的背景图作为新的「原图」基准
  const [bgOriginal, setBgOriginal] = useState<string | null>(
    initial?.background_image_url ?? null,
  );
  const [bgFilter, setBgFilter] = useState<MenuFilterKey>("none");
  const [bgBaked, setBgBaked] = useState<{
    source: string;
    filter: MenuFilterKey;
    url: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // 背景图 / 滤镜变化时异步重新烘焙；原图滤镜不经过 canvas，避免重复压缩
  useEffect(() => {
    if (!bgOriginal || bgFilter === "none") return;
    let cancelled = false;
    const css =
      MENU_FILTERS.find((filter) => filter.key === bgFilter)?.css ?? "none";
    applyImageFilter(bgOriginal, css)
      .then((url) => {
        if (!cancelled) setBgBaked({ source: bgOriginal, filter: bgFilter, url });
      })
      .catch(() => {
        if (!cancelled)
          setBgBaked({ source: bgOriginal, filter: bgFilter, url: bgOriginal });
      });
    return () => {
      cancelled = true;
    };
  }, [bgOriginal, bgFilter]);

  // 原图滤镜直接用原图；其余滤镜待烘焙结果与当前 原图+滤镜 匹配才采用，
  // 烘焙期间先用原图兜底
  const bgUrl = bgOriginal
    ? bgFilter === "none"
      ? bgOriginal
      : bgBaked && bgBaked.source === bgOriginal && bgBaked.filter === bgFilter
        ? bgBaked.url
        : bgOriginal
    : null;

  const cocktailsById = new Map(availableCocktails.map((c) => [c.id, c]));
  const selectedCocktails = selectedIds
    .map((id) => cocktailsById.get(id))
    .filter((c): c is CocktailSummary => c !== undefined);

  function toggleCocktail(id: number, checked: boolean) {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id),
    );
  }

  function move(index: number, delta: -1 | 1) {
    setSelectedIds((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setBgOriginal(reader.result);
    };
    reader.onerror = () => setError("图片读取失败，请换一张试试");
    reader.readAsDataURL(file);
  }

  async function handleSave() {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSave({
        name: name.trim(),
        template,
        background_image_url: bgUrl,
        cocktail_ids: selectedIds,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="menu-name" className="text-sm font-medium">
            菜单名 <span className="text-destructive">*</span>
          </label>
          <Input
            id="menu-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="例如：周末小聚"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">模板</span>
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="group"
            aria-label="模板选择"
          >
            {TEMPLATES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTemplate(item)}
                aria-pressed={template === item}
                className={cn(
                  "rounded-md border px-3 py-2 text-sm transition-colors",
                  template === item
                    ? "border-primary bg-accent font-medium"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {TEMPLATE_LABELS[item]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">
            选酒（按勾选顺序加入酒单）
          </span>
          {availableCocktails.length === 0 ? (
            <p className="rounded-md border px-4 py-3 text-sm text-muted-foreground">
              还没有酒，请先到「酒单」页录入。
            </p>
          ) : (
            <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto rounded-md border px-2 py-2 sm:grid-cols-2">
              {availableCocktails.map((item) => (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                >
                  <Checkbox
                    checked={selectedIds.includes(item.id)}
                    onCheckedChange={(checked) =>
                      toggleCocktail(item.id, checked)
                    }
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

        {selectedIds.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              酒单顺序（{selectedIds.length} 杯）
            </span>
            <ol className="flex flex-col divide-y rounded-md border">
              {selectedCocktails.map((item, index) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 px-3 py-1.5"
                >
                  <span className="w-6 text-sm text-muted-foreground tabular-nums">
                    {index + 1}.
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {item.name}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`上移 ${item.name}`}
                  >
                    上移
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index === selectedCocktails.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`下移 ${item.name}`}
                  >
                    下移
                  </Button>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">背景图（可选）</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
            >
              {bgOriginal ? "更换图片" : "上传图片"}
            </Button>
            {bgOriginal ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setBgOriginal(null)}
              >
                移除背景图
              </Button>
            ) : null}
          </div>
          {bgUrl ? (
            <div className="flex flex-col gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- 烘焙后的 dataURL 缩略图 */}
              <img
                src={bgUrl}
                alt="背景图预览"
                className="h-20 w-auto self-start rounded-md border object-cover"
              />
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="背景滤镜"
              >
                {MENU_FILTERS.map((filter) => (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setBgFilter(filter.key)}
                    aria-pressed={bgFilter === filter.key}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs transition-colors",
                      bgFilter === filter.key
                        ? "border-primary bg-accent font-medium"
                        : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex items-center gap-2">
          <Button onClick={handleSave} disabled={!name.trim() || saving}>
            {saving ? "保存中…" : "保存菜单"}
          </Button>
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            取消
          </Button>
          {!name.trim() ? (
            <span className="text-sm text-muted-foreground">
              先填菜单名才能保存
            </span>
          ) : null}
        </div>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">实时预览</p>
          <MenuExportControls
            name={name}
            template={template}
            cocktails={selectedCocktails}
            backgroundImageUrl={bgUrl}
          />
        </div>
        <MenuPreview
          name={name}
          template={template}
          cocktails={selectedCocktails}
          backgroundImageUrl={bgUrl}
          className="rounded-lg border shadow-sm"
        />
      </div>
    </div>
  );
}
