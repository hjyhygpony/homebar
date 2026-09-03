// 备货清单导出工具：纯文本 + PNG（原生 canvas 绘制，无新增依赖）。

import { CATEGORY_LABELS } from "@/lib/types";
import type { ShoppingListItem, ShoppingListResponse } from "@/lib/types";

export function countShoppingItems(result: ShoppingListResponse): number {
  return result.groups.reduce((sum, group) => sum + group.items.length, 0);
}

function itemSuffix(item: ShoppingListItem): string {
  if (item.is_garnish) return "（装饰）";
  if (!item.is_required) return "（可选）";
  return "";
}

// 纯文本格式：组标题【中文分类】+ 每行一个材料（装饰/可选后缀与页面 badge 一致）。
export function buildShoppingListText(result: ShoppingListResponse): string {
  const lines: string[] = ["备货清单", ""];
  result.groups.forEach((group, index) => {
    if (index > 0) lines.push("");
    lines.push(`【${CATEGORY_LABELS[group.category]}】`);
    for (const item of group.items) {
      lines.push(`- ${item.name}${itemSuffix(item)}`);
    }
  });
  return lines.join("\n");
}

const PNG_WIDTH = 1080;
const PNG_PAD_X = 72;
const PNG_PAD_Y = 64;
const PNG_FONT =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

const PNG_COLORS = {
  background: "#ffffff",
  foreground: "#171717",
  muted: "#737373",
  border: "#e5e5e5",
};

type PngLine =
  | { kind: "title"; text: string }
  | { kind: "meta"; text: string }
  | { kind: "group"; text: string }
  | { kind: "item"; name: string; suffix: string };

function pngLineHeight(line: PngLine): number {
  switch (line.kind) {
    case "title":
      return 68;
    case "meta":
      return 48;
    case "group":
      return 64;
    case "item":
      return 52;
  }
}

// 把清单渲染成竖版 PNG（宽 1080，高随内容），内容与页面分组/badge 一致。
export function renderShoppingListPng(
  result: ShoppingListResponse,
): Promise<Blob> {
  const total = countShoppingItems(result);
  const dateText = new Date().toLocaleDateString("zh-CN");

  const lines: PngLine[] = [
    { kind: "title", text: "备货清单" },
    { kind: "meta", text: `共 ${total} 项 · Homebar · ${dateText}` },
  ];
  for (const group of result.groups) {
    lines.push({
      kind: "group",
      text: `${CATEGORY_LABELS[group.category]}（${group.items.length}）`,
    });
    for (const item of group.items) {
      lines.push({ kind: "item", name: item.name, suffix: itemSuffix(item) });
    }
  }

  const height =
    PNG_PAD_Y * 2 + lines.reduce((sum, line) => sum + pngLineHeight(line), 0);

  const canvas = document.createElement("canvas");
  canvas.width = PNG_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("当前浏览器不支持导出图片"));

  ctx.fillStyle = PNG_COLORS.background;
  ctx.fillRect(0, 0, PNG_WIDTH, height);
  ctx.textBaseline = "middle";

  let y = PNG_PAD_Y;
  for (const line of lines) {
    const lineHeight = pngLineHeight(line);
    const mid = y + lineHeight / 2;
    if (line.kind === "title") {
      ctx.font = `600 46px ${PNG_FONT}`;
      ctx.fillStyle = PNG_COLORS.foreground;
      ctx.fillText(line.text, PNG_PAD_X, mid);
    } else if (line.kind === "meta") {
      ctx.font = `24px ${PNG_FONT}`;
      ctx.fillStyle = PNG_COLORS.muted;
      ctx.fillText(line.text, PNG_PAD_X, mid);
      ctx.strokeStyle = PNG_COLORS.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PNG_PAD_X, y + lineHeight);
      ctx.lineTo(PNG_WIDTH - PNG_PAD_X, y + lineHeight);
      ctx.stroke();
    } else if (line.kind === "group") {
      ctx.font = `600 30px ${PNG_FONT}`;
      ctx.fillStyle = PNG_COLORS.foreground;
      ctx.fillText(line.text, PNG_PAD_X, mid);
    } else {
      ctx.font = `28px ${PNG_FONT}`;
      ctx.fillStyle = PNG_COLORS.foreground;
      const nameX = PNG_PAD_X + 24;
      ctx.fillText(`· ${line.name}`, nameX, mid);
      if (line.suffix) {
        const nameWidth = ctx.measureText(`· ${line.name}`).width;
        ctx.font = `24px ${PNG_FONT}`;
        ctx.fillStyle = PNG_COLORS.muted;
        ctx.fillText(line.suffix, nameX + nameWidth + 10, mid);
      }
    }
    y += lineHeight;
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("导出图片失败，请重试"));
    }, "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
