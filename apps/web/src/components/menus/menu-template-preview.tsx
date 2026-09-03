"use client";

// 菜单预览核心组件：4 套模板渲染（minimal / retro / sketch / neon）。
// 编辑器实时预览与「查看已有菜单」共用；背景图 + 滤镜在保存前已烘焙进
// background_image_url（见 menu-background.ts），这里只负责原样渲染。
//
// 缩放方案：容器 [container-type:inline-size]，内部全部用 cqw 单位，
// 9:16 竖版在任意宽度下等比缩放。

import Image from "next/image";

import type { CocktailSummary, Template } from "@/lib/types";
import { cn } from "@/lib/utils";

export const TEMPLATE_LABELS: Record<Template, string> = {
  minimal: "极简",
  retro: "复古",
  sketch: "手绘",
  neon: "夜店霓虹",
};

const SERIF_FONT = 'Georgia, "Times New Roman", "Songti SC", "SimSun", serif';
const HAND_FONT = '"Segoe Print", "Kaiti SC", "KaiTi", cursive';

// 每杯酒至少显示 name；其余信息按模板取舍（详见各子组件注释）。
function spiritLine(cocktail: CocktailSummary): string {
  const parts =
    cocktail.base_spirits.length > 0 ? [...cocktail.base_spirits] : ["无酒精"];
  if (cocktail.abv != null) parts.push(`${cocktail.abv}%`);
  return parts.join(" · ");
}

function ingredientLine(cocktail: CocktailSummary): string {
  if (cocktail.key_ingredients.length > 0) {
    return cocktail.key_ingredients.join(" · ");
  }
  return spiritLine(cocktail);
}

interface TemplateBodyProps {
  name: string;
  cocktails: CocktailSummary[];
}

function EmptyHint({ className }: { className?: string }) {
  return (
    <p className={cn("m-auto text-[3.5cqw] opacity-40", className)}>
      （还没有选酒）
    </p>
  );
}

// minimal 极简：大量留白、细字、克制。name + 基酒/ABV 小字。
function MinimalBody({ name, cocktails }: TemplateBodyProps) {
  return (
    <div className="flex h-full flex-col px-[10cqw] py-[14cqw] text-neutral-900">
      <p className="text-center text-[2.8cqw] tracking-[0.5em] text-neutral-400">
        MENU
      </p>
      <h2 className="mt-[4cqw] text-center text-[6.5cqw] font-light tracking-[0.2em]">
        {name || "未命名菜单"}
      </h2>
      <div className="mx-auto mt-[6cqw] h-px w-[24cqw] bg-neutral-300" />
      {cocktails.length === 0 ? (
        <EmptyHint />
      ) : (
        <ul className="mt-[10cqw] flex flex-col gap-[7cqw]">
          {cocktails.map((cocktail) => (
            <li key={cocktail.id} className="text-center">
              <p className="text-[4.6cqw] font-light tracking-[0.12em]">
                {cocktail.name}
              </p>
              <p className="mt-[1.5cqw] text-[2.9cqw] tracking-[0.08em] text-neutral-400">
                {spiritLine(cocktail)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// retro 复古：暖色纸面、衬线、双线边框 + 装饰符号。name + 基酒/ABV 斜体。
function RetroBody({ name, cocktails }: TemplateBodyProps) {
  return (
    <div
      className="flex h-full flex-col p-[4cqw]"
      style={{ fontFamily: SERIF_FONT }}
    >
      <div className="flex h-full flex-col border-[0.9cqw] border-double border-[#8a6a3b] px-[6cqw] py-[9cqw] text-[#46351c]">
        <p className="text-center text-[3cqw] tracking-[0.4em] text-[#a4834f]">
          ❦
        </p>
        <h2 className="mt-[3cqw] text-center text-[6.2cqw] font-bold tracking-[0.12em]">
          {name || "未命名菜单"}
        </h2>
        <p className="mt-[3cqw] text-center text-[2.8cqw] tracking-[0.3em] text-[#a4834f]">
          — COCKTAILS —
        </p>
        {cocktails.length === 0 ? (
          <EmptyHint />
        ) : (
          <ul className="mt-[7cqw] flex flex-col">
            {cocktails.map((cocktail, index) => (
              <li key={cocktail.id} className="text-center">
                {index > 0 ? (
                  <p className="my-[2.5cqw] text-[2.6cqw] text-[#c0a068]">✦</p>
                ) : null}
                <p className="text-[4.6cqw] font-bold tracking-[0.06em]">
                  {cocktail.name}
                </p>
                <p className="mt-[1cqw] text-[3cqw] italic text-[#7a6a4a]">
                  {spiritLine(cocktail)}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-auto text-center text-[2.6cqw] tracking-[0.35em] text-[#a4834f]">
          ❦
        </p>
      </div>
    </div>
  );
}

// sketch 手绘：纸张底、圆角虚线框、楷体感。name + 关键材料。
function SketchBody({ name, cocktails }: TemplateBodyProps) {
  return (
    <div
      className="flex h-full flex-col p-[4cqw]"
      style={{ fontFamily: HAND_FONT }}
    >
      <div className="flex h-full flex-col rounded-[4cqw] border-[0.5cqw] border-dashed border-[#9a9186] px-[6cqw] py-[8cqw] text-[#3f3a33]">
        <h2 className="text-center text-[6.2cqw] underline decoration-wavy decoration-[#c9a86a] underline-offset-[2.5cqw]">
          {name || "未命名菜单"}
        </h2>
        {cocktails.length === 0 ? (
          <EmptyHint />
        ) : (
          <ul className="mt-[8cqw] flex flex-col gap-[5cqw]">
            {cocktails.map((cocktail) => (
              <li key={cocktail.id} className="flex items-start gap-[2.5cqw]">
                <span className="mt-[1.2cqw] text-[3.4cqw] text-[#c9a86a]">
                  ✎
                </span>
                <div className="min-w-0">
                  <p className="text-[4.6cqw] leading-snug">{cocktail.name}</p>
                  <p className="mt-[0.8cqw] text-[2.9cqw] text-[#8d8578]">
                    {ingredientLine(cocktail)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-auto text-right text-[3cqw] text-[#b0a796]">♪</p>
      </div>
    </div>
  );
}

// neon 夜店霓虹：深底、霓虹光效、高对比。name 发光 + ABV/基酒 品红小字。
function NeonBody({ name, cocktails }: TemplateBodyProps) {
  return (
    <div className="flex h-full flex-col px-[8cqw] py-[10cqw] text-[#d8f6ff]">
      <div className="pointer-events-none absolute inset-[3cqw] rounded-[3cqw] border-[0.4cqw] border-cyan-400/70 [box-shadow:0_0_4cqw_rgba(34,211,238,0.45),inset_0_0_4cqw_rgba(34,211,238,0.25)]" />
      <h2 className="text-center text-[6.8cqw] font-bold tracking-[0.1em] text-cyan-200 [text-shadow:0_0_2cqw_rgba(34,211,238,0.95),0_0_6cqw_rgba(34,211,238,0.55)]">
        {name || "未命名菜单"}
      </h2>
      <p className="mt-[2.5cqw] text-center text-[2.8cqw] tracking-[0.45em] text-fuchsia-300 [text-shadow:0_0_1.5cqw_rgba(232,121,249,0.9)]">
        TONIGHT
      </p>
      {cocktails.length === 0 ? (
        <EmptyHint className="text-cyan-100" />
      ) : (
        <ul className="mt-[8cqw] flex flex-col gap-[5.5cqw]">
          {cocktails.map((cocktail) => (
            <li key={cocktail.id} className="text-center">
              <p className="text-[4.8cqw] font-semibold tracking-[0.08em] text-[#eafcff] [text-shadow:0_0_1.6cqw_rgba(125,211,252,0.9)]">
                {cocktail.name}
              </p>
              <p className="mt-[1cqw] text-[2.9cqw] tracking-[0.15em] text-fuchsia-300/90">
                {spiritLine(cocktail)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className="mx-auto mt-auto h-[0.4cqw] w-[40cqw] rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-cyan-400 [box-shadow:0_0_2.5cqw_rgba(232,121,249,0.8)]" />
    </div>
  );
}

const TEMPLATE_SHELL: Record<
  Template,
  { base: string; overlay: string }
> = {
  minimal: { base: "bg-[#fdfdfc]", overlay: "bg-white/85" },
  retro: { base: "bg-[#f4ecd8]", overlay: "bg-[#f4ecd8]/85" },
  sketch: { base: "bg-[#fbf8f1]", overlay: "bg-[#fbf8f1]/80" },
  neon: { base: "bg-[#0a0a18]", overlay: "bg-black/60" },
};

export interface MenuPreviewProps {
  name: string;
  template: Template;
  cocktails: CocktailSummary[];
  backgroundImageUrl?: string | null;
  className?: string;
}

export function MenuPreview({
  name,
  template,
  cocktails,
  backgroundImageUrl,
  className,
}: MenuPreviewProps) {
  const shell = TEMPLATE_SHELL[template];
  return (
    <div
      className={cn(
        "relative aspect-[9/16] w-full overflow-hidden [container-type:inline-size]",
        shell.base,
        className,
      )}
    >
      {backgroundImageUrl ? (
        <>
          <Image
            src={backgroundImageUrl}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 480px) 100vw, 480px"
            className="object-cover"
          />
          {/* 压暗/提亮背景层，保证文字可读性 */}
          <div className={cn("absolute inset-0", shell.overlay)} />
        </>
      ) : null}
      {/* relative 保证内容绘制在背景图/遮罩层之上 */}
      <div className="relative h-full">
        {template === "minimal" ? (
          <MinimalBody name={name} cocktails={cocktails} />
        ) : template === "retro" ? (
          <RetroBody name={name} cocktails={cocktails} />
        ) : template === "sketch" ? (
          <SketchBody name={name} cocktails={cocktails} />
        ) : (
          <NeonBody name={name} cocktails={cocktails} />
        )}
      </div>
    </div>
  );
}
