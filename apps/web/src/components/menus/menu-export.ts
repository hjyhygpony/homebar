// 菜单导出 PNG：原生 canvas 逐模板绘制，视觉规则与 4a DOM 预览一致
// （字体/文案行来自 menu-template-spec.ts；滤镜常量来自 menu-background.ts）。
//
// 为什么不用 html-to-image / html2canvas：4a 模板用了 text-shadow /
// box-shadow / 渐变 / 波浪线，这些库支持不完整，导出会与预览不一致。
//
// 尺寸体系与预览对齐：预览里 1cqw = 宽度/100，导出宽度固定 1080，
// 因此预览中的 N cqw 直接等于 N×10.8 px。竖版 1080×1920 与预览同构；
// 方形 1080×1080 通过压缩间隙/留白适配，字号保持不变。
//
// 背景图：4a 已在保存时把滤镜烘焙进 background_image_url，这里原样绘制
// （object-cover 等价裁剪）+ 每模板遮罩层；如调用方传入未烘焙的原图，
// 可用 backgroundFilterCss（ctx.filter 与 CSS filter 同语法）现场合成。

import type { CocktailSummary, Template } from "@/lib/types";

import {
  MENU_FONT_HAND,
  MENU_FONT_SANS,
  MENU_FONT_SERIF,
  ingredientLine,
  spiritLine,
} from "./menu-template-spec";

export type MenuPngSize = "1080x1920" | "1080x1080";

export const MENU_PNG_SIZES: { key: MenuPngSize; label: string; w: number; h: number }[] =
  [
    { key: "1080x1920", label: "竖版", w: 1080, h: 1920 },
    { key: "1080x1080", label: "方形", w: 1080, h: 1080 },
  ];

export interface MenuExportInput {
  name: string;
  template: Template;
  cocktails: CocktailSummary[];
  backgroundImageUrl?: string | null;
  backgroundFilterCss?: string;
  size: MenuPngSize;
}

// cqw → px（导出宽 1080）
function cw(cqw: number, W: number): number {
  return (cqw * W) / 100;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("背景图加载失败"));
    img.src = src;
  });
}

// object-cover 等价：等比放大居中裁剪
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  W: number,
  H: number,
  filterCss: string,
): void {
  const scale = Math.max(W / img.width, H / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.save();
  ctx.filter = filterCss;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  ctx.restore();
}

// 逐字绘制实现字间距（canvas 无 CSS letter-spacing 等价物），返回总宽
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  spacing: number,
): number {
  const chars = [...text];
  if (chars.length === 0) return 0;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + spacing;
  });
  return total;
}

interface Gap {
  natural: number;
  min: number;
  flex?: boolean;
}

// 竖版多余空间：有 flex 间隙（mt-auto 等价物）归它吸收；否则间隙在自然值
// 范围内均分，剩余留白沉底（与 DOM 预览一致）。方形空间不足时间隙收到 min。
function solveGaps(available: number, gaps: Gap[]): number[] {
  const result = gaps.map((g) => g.min);
  let free = available - gaps.reduce((s, g) => s + g.min, 0);
  const flexIndex = gaps.findIndex((g) => g.flex);
  if (flexIndex >= 0 && free > 0) {
    result[flexIndex] += free;
    return result;
  }
  while (free > 0.5) {
    let grew = false;
    const share = free / gaps.length;
    for (let i = 0; i < gaps.length; i++) {
      if (free <= 0.5) break;
      const room = gaps[i].natural - result[i];
      if (room > 0) {
        const add = Math.min(room, share);
        result[i] += add;
        free -= add;
        grew = true;
      }
    }
    if (!grew) break;
  }
  return result;
}

// 方形放不下时整体等比缩小（字号随块收缩，保持比例）
function fitScale(needed: number, available: number): number {
  return needed <= available ? 1 : Math.max(0.45, available / needed);
}

interface PainterData {
  name: string;
  cocktails: CocktailSummary[];
}

type Painter = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  data: PainterData,
) => void;

function emptyHint(
  ctx: CanvasRenderingContext2D,
  W: number,
  y: number,
  color: string,
  font: string,
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.4;
  ctx.fillText("（还没有选酒）", W / 2 - ctx.measureText("（还没有选酒）").width / 2, y);
  ctx.globalAlpha = 1;
}

// ---------- minimal 极简：留白、细字、克制 ----------
const paintMinimal: Painter = (ctx, W, H, { name, cocktails }) => {
  const u = (v: number) => cw(v, W);
  const text = "#171717";
  const muted = "#a3a3a3";

  const titleFont = `300 ${u(6.5)}px ${MENU_FONT_SANS}`;
  const nameFont = `300 ${u(4.6)}px ${MENU_FONT_SANS}`;
  const smallFont = `${u(2.8)}px ${MENU_FONT_SANS}`;
  const detailFont = `${u(2.9)}px ${MENU_FONT_SANS}`;

  const itemH = u(4.6) * 1.4 + u(1.5) + u(2.9) * 1.4;
  const blocks =
    u(2.8) * 1.4 + // MENU
    u(6.5) * 1.5 + // 菜单名
    1 + // 分隔线
    (cocktails.length > 0
      ? cocktails.length * itemH
      : u(3.5) * 1.4);
  const gaps: Gap[] = [
    { natural: u(4), min: u(2) }, // MENU → 名
    { natural: u(6), min: u(3) }, // 名 → 分隔线
    { natural: u(10), min: u(4) }, // 分隔线 → 列表
    ...cocktails.slice(1).map((): Gap => ({ natural: u(7), min: u(3) })),
  ];
  const padTop = u(14);
  const padBottom = u(10);
  const s = fitScale(blocks + gaps.reduce((a, g) => a + g.min, 0), H - padTop - padBottom);
  const solved = solveGaps(H - padTop - padBottom - blocks * s, gaps.map((g) => ({ ...g, natural: g.natural * s, min: g.min * s })));

  ctx.textBaseline = "top";
  let y = padTop;

  ctx.font = smallFont;
  ctx.fillStyle = muted;
  drawTracked(ctx, "MENU", W / 2, y, u(2.8) * 0.5 * s);
  y += u(2.8) * 1.4 * s + solved[0];

  ctx.font = titleFont.replace(`${u(6.5)}px`, `${u(6.5) * s}px`);
  ctx.fillStyle = text;
  drawTracked(ctx, name || "未命名菜单", W / 2, y, u(6.5) * 0.2 * s);
  y += u(6.5) * 1.5 * s + solved[1];

  ctx.fillStyle = "#d4d4d4";
  ctx.fillRect(W / 2 - u(12), y, u(24), 1);
  y += 1 + solved[2];

  if (cocktails.length === 0) {
    emptyHint(ctx, W, y + u(6), muted, `${u(3.5)}px ${MENU_FONT_SANS}`);
    return;
  }
  cocktails.forEach((cocktail, i) => {
    ctx.font = nameFont.replace(`${u(4.6)}px`, `${u(4.6) * s}px`);
    ctx.fillStyle = text;
    drawTracked(ctx, cocktail.name, W / 2, y, u(4.6) * 0.12 * s);
    y += u(4.6) * 1.4 * s + u(1.5) * s;
    ctx.font = detailFont.replace(`${u(2.9)}px`, `${u(2.9) * s}px`);
    ctx.fillStyle = muted;
    drawTracked(ctx, spiritLine(cocktail), W / 2, y, u(2.9) * 0.08 * s);
    y += u(2.9) * 1.4 * s + (i < cocktails.length - 1 ? solved[3 + i] : 0);
  });
};

// ---------- retro 复古：暖色、衬线、双线框 + 装饰 ----------
const paintRetro: Painter = (ctx, W, H, { name, cocktails }) => {
  const u = (v: number) => cw(v, W);
  const text = "#46351c";
  const accent = "#a4834f";
  const sep = "#c0a068";
  const detail = "#7a6a4a";

  // 双线框（border-double 等价：两条描边矩形）
  const inset = u(4);
  ctx.strokeStyle = "#8a6a3b";
  ctx.lineWidth = Math.max(2, u(0.28));
  ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  ctx.strokeRect(inset + u(0.75), inset + u(0.75), W - (inset + u(0.75)) * 2, H - (inset + u(0.75)) * 2);

  const decoFont = `${u(3)}px ${MENU_FONT_SERIF}`;
  const titleFont = `700 ${u(6.2)}px ${MENU_FONT_SERIF}`;
  const labelFont = `${u(2.8)}px ${MENU_FONT_SERIF}`;
  const nameFont = `700 ${u(4.6)}px ${MENU_FONT_SERIF}`;
  const detailFont = `italic ${u(3)}px ${MENU_FONT_SERIF}`;
  const sepFont = `${u(2.6)}px ${MENU_FONT_SERIF}`;
  const footFont = `${u(2.6)}px ${MENU_FONT_SERIF}`;

  const itemH = u(4.6) * 1.4 + u(1) + u(3) * 1.35;
  const sepH = u(2.5) * 2 + u(2.6) * 1.4; // ✦ 行（含上下边距）
  const blocks =
    u(3) * 1.4 + // ❦
    u(6.2) * 1.5 + // 菜单名
    u(2.8) * 1.4 + // COCKTAILS
    (cocktails.length > 0
      ? cocktails.length * itemH + (cocktails.length - 1) * sepH
      : u(3.5) * 1.4) +
    u(2.6) * 1.4; // 底部 ❦
  const gaps: Gap[] = [
    { natural: u(3), min: u(1.5) }, // ❦ → 名
    { natural: u(3), min: u(1.5) }, // 名 → COCKTAILS
    { natural: u(7), min: u(3) }, // COCKTAILS → 列表
    { natural: u(3), min: u(1.5), flex: true }, // 列表 → 底部 ❦（mt-auto）
  ];
  const padTop = inset + u(9);
  const padBottom = inset + u(9);
  const s = fitScale(blocks + gaps.reduce((a, g) => a + g.min, 0), H - padTop - padBottom);
  const solved = solveGaps(H - padTop - padBottom - blocks * s, gaps.map((g) => ({ ...g, natural: g.natural * s, min: g.min * s })));

  ctx.textBaseline = "top";
  let y = padTop;

  ctx.font = decoFont.replace(`${u(3)}px`, `${u(3) * s}px`);
  ctx.fillStyle = accent;
  drawTracked(ctx, "❦", W / 2, y, 0);
  y += u(3) * 1.4 * s + solved[0];

  ctx.font = titleFont.replace(`${u(6.2)}px`, `${u(6.2) * s}px`);
  ctx.fillStyle = text;
  drawTracked(ctx, name || "未命名菜单", W / 2, y, u(6.2) * 0.12 * s);
  y += u(6.2) * 1.5 * s + solved[1];

  ctx.font = labelFont.replace(`${u(2.8)}px`, `${u(2.8) * s}px`);
  ctx.fillStyle = accent;
  drawTracked(ctx, "— COCKTAILS —", W / 2, y, u(2.8) * 0.3 * s);
  y += u(2.8) * 1.4 * s + solved[2];

  if (cocktails.length === 0) {
    emptyHint(ctx, W, y + u(6), detail, `${u(3.5)}px ${MENU_FONT_SERIF}`);
  } else {
    cocktails.forEach((cocktail, i) => {
      if (i > 0) {
        y += u(2.5) * s;
        ctx.font = sepFont.replace(`${u(2.6)}px`, `${u(2.6) * s}px`);
        ctx.fillStyle = sep;
        drawTracked(ctx, "✦", W / 2, y, 0);
        y += u(2.6) * 1.4 * s + u(2.5) * s;
      }
      ctx.font = nameFont.replace(`${u(4.6)}px`, `${u(4.6) * s}px`);
      ctx.fillStyle = text;
      drawTracked(ctx, cocktail.name, W / 2, y, u(4.6) * 0.06 * s);
      y += u(4.6) * 1.4 * s + u(1) * s;
      ctx.font = detailFont.replace(`${u(3)}px`, `${u(3) * s}px`);
      ctx.fillStyle = detail;
      drawTracked(ctx, spiritLine(cocktail), W / 2, y, 0);
      y += u(3) * 1.35 * s;
    });
  }
  y += solved[3];

  ctx.font = footFont.replace(`${u(2.6)}px`, `${u(2.6) * s}px`);
  ctx.fillStyle = accent;
  drawTracked(ctx, "❦", W / 2, y, 0);
};

// ---------- sketch 手绘：纸张、圆角虚线框、楷体、波浪线 ----------
const paintSketch: Painter = (ctx, W, H, { name, cocktails }) => {
  const u = (v: number) => cw(v, W);
  const text = "#3f3a33";
  const accent = "#c9a86a";
  const detail = "#8d8578";

  // 圆角虚线框
  const inset = u(4);
  ctx.save();
  ctx.strokeStyle = "#9a9186";
  ctx.lineWidth = Math.max(2, u(0.5));
  ctx.setLineDash([u(1.4), u(1)]);
  ctx.beginPath();
  ctx.roundRect(inset, inset, W - inset * 2, H - inset * 2, u(4));
  ctx.stroke();
  ctx.restore();

  const titleFont = `${u(6.2)}px ${MENU_FONT_HAND}`;
  const bulletFont = `${u(3.4)}px ${MENU_FONT_HAND}`;
  const nameFont = `${u(4.6)}px ${MENU_FONT_HAND}`;
  const detailFont = `${u(2.9)}px ${MENU_FONT_HAND}`;
  const footFont = `${u(3)}px ${MENU_FONT_HAND}`;

  const itemH = u(4.6) * 1.35 + u(0.8) + u(2.9) * 1.35;
  const blocks =
    u(6.2) * 1.35 +
    u(2.5) + // 波浪线区
    (cocktails.length > 0 ? cocktails.length * itemH : u(3.5) * 1.4) +
    u(3) * 1.4; // ♪
  const gaps: Gap[] = [
    { natural: u(8), min: u(3.5) }, // 标题 → 列表
    ...cocktails.slice(1).map((): Gap => ({ natural: u(5), min: u(2.2) })),
    { natural: u(3), min: u(1.5), flex: true }, // → ♪
  ];
  const padTop = inset + u(8);
  const padBottom = inset + u(8);
  const padX = inset + u(6);
  const s = fitScale(blocks + gaps.reduce((a, g) => a + g.min, 0), H - padTop - padBottom);
  const solved = solveGaps(H - padTop - padBottom - blocks * s, gaps.map((g) => ({ ...g, natural: g.natural * s, min: g.min * s })));

  ctx.textBaseline = "top";
  let y = padTop;

  // 标题 + 波浪下划线（canvas 无 wavy underline，画正弦波）
  ctx.font = titleFont.replace(`${u(6.2)}px`, `${u(6.2) * s}px`);
  ctx.fillStyle = text;
  const title = name || "未命名菜单";
  const titleW = ctx.measureText(title).width;
  ctx.fillText(title, W / 2 - titleW / 2, y);
  const waveY = y + u(6.2) * 1.35 * s + u(1.2) * s;
  const waveX0 = W / 2 - titleW / 2;
  const waveX1 = W / 2 + titleW / 2;
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1.5, u(0.28));
  ctx.beginPath();
  for (let x = waveX0; x <= waveX1; x += 3) {
    const yy = waveY + Math.sin((x - waveX0) / u(0.9)) * u(0.35);
    if (x === waveX0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  ctx.restore();
  y += u(6.2) * 1.35 * s + u(2.5) * s + solved[0];

  if (cocktails.length === 0) {
    emptyHint(ctx, W, y + u(6), detail, `${u(3.5)}px ${MENU_FONT_HAND}`);
  } else {
    cocktails.forEach((cocktail, i) => {
      ctx.font = bulletFont.replace(`${u(3.4)}px`, `${u(3.4) * s}px`);
      ctx.fillStyle = accent;
      ctx.fillText("✎", padX, y + u(1.2) * s);
      ctx.font = nameFont.replace(`${u(4.6)}px`, `${u(4.6) * s}px`);
      ctx.fillStyle = text;
      ctx.fillText(cocktail.name, padX + u(6), y);
      y += u(4.6) * 1.35 * s + u(0.8) * s;
      ctx.font = detailFont.replace(`${u(2.9)}px`, `${u(2.9) * s}px`);
      ctx.fillStyle = detail;
      ctx.fillText(ingredientLine(cocktail), padX + u(6), y);
      y += u(2.9) * 1.35 * s + (i < cocktails.length - 1 ? solved[1 + i] : 0);
    });
  }
  y += solved[solved.length - 1];

  ctx.font = footFont.replace(`${u(3)}px`, `${u(3) * s}px`);
  ctx.fillStyle = "#b0a796";
  const note = "♪";
  ctx.fillText(note, W - padX - ctx.measureText(note).width, y);
};

// ---------- neon 夜店霓虹：深底、辉光、高对比 ----------
const paintNeon: Painter = (ctx, W, H, { name, cocktails }) => {
  const u = (v: number) => cw(v, W);
  const cyan = "34,211,238";
  const fuchsia = "232,121,249";

  // 辉光边框（外发光；内发光以一道淡描边近似）
  const inset = u(3);
  ctx.save();
  ctx.strokeStyle = `rgba(${cyan},0.7)`;
  ctx.lineWidth = Math.max(2, u(0.4));
  ctx.shadowColor = `rgba(${cyan},0.45)`;
  ctx.shadowBlur = u(4);
  ctx.beginPath();
  ctx.roundRect(inset, inset, W - inset * 2, H - inset * 2, u(3));
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = `rgba(${cyan},0.18)`;
  ctx.lineWidth = Math.max(1, u(0.2));
  ctx.beginPath();
  ctx.roundRect(inset + u(0.6), inset + u(0.6), W - (inset + u(0.6)) * 2, H - (inset + u(0.6)) * 2, u(2.6));
  ctx.stroke();
  ctx.restore();

  const titleFont = `700 ${u(6.8)}px ${MENU_FONT_SANS}`;
  const labelFont = `${u(2.8)}px ${MENU_FONT_SANS}`;
  const nameFont = `600 ${u(4.8)}px ${MENU_FONT_SANS}`;
  const detailFont = `${u(2.9)}px ${MENU_FONT_SANS}`;

  const itemH = u(4.8) * 1.4 + u(1) + u(2.9) * 1.35;
  const blocks =
    u(6.8) * 1.45 +
    u(2.8) * 1.4 +
    (cocktails.length > 0 ? cocktails.length * itemH : u(3.5) * 1.4) +
    u(0.4) + // 渐变光条
    u(3); // 光条辉光余量
  const gaps: Gap[] = [
    { natural: u(2.5), min: u(1.2) }, // 名 → TONIGHT
    { natural: u(8), min: u(3.5) }, // TONIGHT → 列表
    ...cocktails.slice(1).map((): Gap => ({ natural: u(5.5), min: u(2.4) })),
    { natural: u(3), min: u(1.5), flex: true }, // → 光条
  ];
  const padTop = u(10);
  const padBottom = u(10);
  const s = fitScale(blocks + gaps.reduce((a, g) => a + g.min, 0), H - padTop - padBottom);
  const solved = solveGaps(H - padTop - padBottom - blocks * s, gaps.map((g) => ({ ...g, natural: g.natural * s, min: g.min * s })));

  ctx.textBaseline = "top";
  let y = padTop;

  // 标题双层辉光
  ctx.font = titleFont.replace(`${u(6.8)}px`, `${u(6.8) * s}px`);
  ctx.save();
  ctx.fillStyle = "#a5f3fc";
  ctx.shadowColor = `rgba(${cyan},0.55)`;
  ctx.shadowBlur = u(6) * s;
  drawTracked(ctx, name || "未命名菜单", W / 2, y, u(6.8) * 0.1 * s);
  ctx.shadowColor = `rgba(${cyan},0.95)`;
  ctx.shadowBlur = u(2) * s;
  drawTracked(ctx, name || "未命名菜单", W / 2, y, u(6.8) * 0.1 * s);
  ctx.restore();
  y += u(6.8) * 1.45 * s + solved[0];

  ctx.font = labelFont.replace(`${u(2.8)}px`, `${u(2.8) * s}px`);
  ctx.save();
  ctx.fillStyle = "#f0abfc";
  ctx.shadowColor = `rgba(${fuchsia},0.9)`;
  ctx.shadowBlur = u(1.5) * s;
  drawTracked(ctx, "TONIGHT", W / 2, y, u(2.8) * 0.45 * s);
  ctx.restore();
  y += u(2.8) * 1.4 * s + solved[1];

  if (cocktails.length === 0) {
    emptyHint(ctx, W, y + u(6), "#d8f6ff", `${u(3.5)}px ${MENU_FONT_SANS}`);
  } else {
    cocktails.forEach((cocktail, i) => {
      ctx.font = nameFont.replace(`${u(4.8)}px`, `${u(4.8) * s}px`);
      ctx.save();
      ctx.fillStyle = "#eafcff";
      ctx.shadowColor = "rgba(125,211,252,0.9)";
      ctx.shadowBlur = u(1.6) * s;
      drawTracked(ctx, cocktail.name, W / 2, y, u(4.8) * 0.08 * s);
      ctx.restore();
      y += u(4.8) * 1.4 * s + u(1) * s;
      ctx.font = detailFont.replace(`${u(2.9)}px`, `${u(2.9) * s}px`);
      ctx.fillStyle = `rgba(240,171,252,0.9)`;
      drawTracked(ctx, spiritLine(cocktail), W / 2, y, u(2.9) * 0.15 * s);
      y += u(2.9) * 1.35 * s + (i < cocktails.length - 1 ? solved[2 + i] : 0);
    });
  }
  y += solved[solved.length - 1];

  // 底部渐变光条
  const barW = u(40);
  const barH = Math.max(3, u(0.4));
  const gradient = ctx.createLinearGradient(W / 2 - barW / 2, 0, W / 2 + barW / 2, 0);
  gradient.addColorStop(0, "#22d3ee");
  gradient.addColorStop(0.5, "#e879f9");
  gradient.addColorStop(1, "#22d3ee");
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.shadowColor = `rgba(${fuchsia},0.8)`;
  ctx.shadowBlur = u(2.5);
  ctx.beginPath();
  ctx.roundRect(W / 2 - barW / 2, y, barW, barH, barH / 2);
  ctx.fill();
  ctx.restore();
};

const PAINTERS: Record<Template, Painter> = {
  minimal: paintMinimal,
  retro: paintRetro,
  sketch: paintSketch,
  neon: paintNeon,
};

// 与 DOM 预览 TEMPLATE_SHELL 一致
const CANVAS_SHELL: Record<Template, { base: string; overlay: string }> = {
  minimal: { base: "#fdfdfc", overlay: "rgba(255,255,255,0.85)" },
  retro: { base: "#f4ecd8", overlay: "rgba(244,236,216,0.85)" },
  sketch: { base: "#fbf8f1", overlay: "rgba(251,248,241,0.8)" },
  neon: { base: "#0a0a18", overlay: "rgba(0,0,0,0.6)" },
};

export async function renderMenuPng(input: MenuExportInput): Promise<Blob> {
  const size = MENU_PNG_SIZES.find((s) => s.key === input.size);
  if (!size) return Promise.reject(new Error("未知导出尺寸"));
  const { w: W, h: H } = size;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("当前浏览器不支持导出图片"));

  const shell = CANVAS_SHELL[input.template];
  ctx.fillStyle = shell.base;
  ctx.fillRect(0, 0, W, H);

  if (input.backgroundImageUrl) {
    const img = await loadImage(input.backgroundImageUrl);
    drawCover(ctx, img, W, H, input.backgroundFilterCss ?? "none");
    ctx.fillStyle = shell.overlay;
    ctx.fillRect(0, 0, W, H);
  }

  PAINTERS[input.template](ctx, W, H, {
    name: input.name,
    cocktails: input.cocktails,
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("导出图片失败，请重试"));
    }, "image/png");
  });
}

export function menuPngFilename(name: string, size: MenuPngSize): string {
  const safe = name.trim().replace(/[\\/:*?"<>|]/g, "_") || "菜单";
  return `${safe}_${size}.png`;
}

// 触发浏览器下载（与 shopping-list 同款小工具，特性内自留一份避免跨特性耦合）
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
