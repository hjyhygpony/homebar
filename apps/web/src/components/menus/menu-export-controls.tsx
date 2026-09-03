"use client";

// 「导出 PNG」控件：尺寸选择（竖版 1080×1920 / 方形 1080×1080）+ 导出按钮。
// 编辑器预览区与「查看已有菜单」共用；导出内容与当前预览一致。

import { useState } from "react";

import type { CocktailSummary, Template } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  MENU_PNG_SIZES,
  downloadBlob,
  menuPngFilename,
  renderMenuPng,
  type MenuPngSize,
} from "./menu-export";

interface MenuExportControlsProps {
  name: string;
  template: Template;
  cocktails: CocktailSummary[];
  backgroundImageUrl?: string | null;
  className?: string;
}

export function MenuExportControls({
  name,
  template,
  cocktails,
  backgroundImageUrl,
  className,
}: MenuExportControlsProps) {
  const [size, setSize] = useState<MenuPngSize>("1080x1920");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setError("");
    try {
      const blob = await renderMenuPng({
        name,
        template,
        cocktails,
        backgroundImageUrl,
        size,
      });
      downloadBlob(blob, menuPngFilename(name, size));
    } catch (err) {
      setError(err instanceof Error ? err.message : "导出失败");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div
        className="flex items-center gap-1 rounded-lg border p-0.5"
        role="group"
        aria-label="导出尺寸"
      >
        {MENU_PNG_SIZES.map((option) => (
          <Button
            key={option.key}
            type="button"
            size="sm"
            variant={size === option.key ? "default" : "ghost"}
            onClick={() => setSize(option.key)}
            aria-label={`${option.label} ${option.w}×${option.h}`}
          >
            {option.label}
          </Button>
        ))}
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={handleExport}
        disabled={exporting}
      >
        {exporting ? "导出中…" : "导出 PNG"}
      </Button>
      {error ? (
        <span role="alert" className="text-sm text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}
