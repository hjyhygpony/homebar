// 4 套菜单模板的共享视觉规则：字体栈 + 每杯酒的展示行。
// DOM 预览（menu-template-preview.tsx）与 canvas 导出（menu-export.ts）
// 都从这里取，保证两处内容一致；模板新增信息行时只改这里。

import type { CocktailSummary } from "@/lib/types";

export const MENU_FONT_SANS =
  '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export const MENU_FONT_SERIF =
  'Georgia, "Times New Roman", "Songti SC", "SimSun", serif';
export const MENU_FONT_HAND = '"Segoe Print", "Kaiti SC", "KaiTi", cursive';

// 基酒 + ABV 行（minimal / retro / neon 用）：威士忌 · 20%；无基酒显示「无酒精」
export function spiritLine(cocktail: CocktailSummary): string {
  const parts =
    cocktail.base_spirits.length > 0 ? [...cocktail.base_spirits] : ["无酒精"];
  if (cocktail.abv != null) parts.push(`${cocktail.abv}%`);
  return parts.join(" · ");
}

// 关键材料行（sketch 用），无关键材料时回退基酒行
export function ingredientLine(cocktail: CocktailSummary): string {
  if (cocktail.key_ingredients.length > 0) {
    return cocktail.key_ingredients.join(" · ");
  }
  return spiritLine(cocktail);
}
