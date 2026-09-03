# Ticket 3 — 备货清单页

- 状态：待 Kimi 实现（纯前端，后端与数据层已就绪）
- 前置：数据层 `getShoppingList` 已存在（apps/web/src/lib/shopping.ts）；后端 POST /api/shopping-list 已完成
- 服务：后端 :8001、前端 :3000 已跑
- 范围：只动 `apps/web/src/app/shopping-list/**`、`apps/web/src/components/**`
- 禁止：不写 fetch、不动 `apps/web/src/lib/**`、不动 `apps/api/**`

## 数据层（只许调用，不许重写）
- `listCocktails()`：`apps/web/src/lib/cocktails.ts` → 选酒列表
- `getShoppingList(req)`：`apps/web/src/lib/shopping.ts` → 生成清单
- `CATEGORY_LABELS`（8 类中文标签）：从 `@/lib/types` 或 `@/lib/ingredients` 引入
- 字段 snake_case，严格等于 docs/API.md

## 契约速览
- `POST /api/shopping-list` body：`{ cocktail_ids: number[], include_optional?: boolean }`
- 返回：`{ groups: [{ category, items: [{ ingredient_id, name, is_required, is_garnish }] }] }`
- 只返回缺货项（in_stock=false）；同材料跨多杯只出现一次；按 8 类固定顺序分组，组内按 name 排序
- `include_optional=false` 时排除 `is_required=false` 或 `is_garnish=true` 的项

## 功能要求

### 1. 选酒
- 用 `listCocktails()` 加载全部酒，checkbox 多选（已有 checkbox.tsx）
- 每项显示：酒名 + 基酒 badge（可选，便于识别）；提供「全选 / 清空」
- 无酒时提示先到酒单录入

### 2. include_optional 开关
- 一个 Switch 或 Checkbox：「包含装饰 / 可选材料」，默认开启
- 关闭 → `include_optional: false`

### 3. 生成清单
- 「生成清单」按钮触发 `getShoppingList({ cocktail_ids, include_optional })`
- 加载中 / 错误态都要有反馈
- 未选酒时按钮禁用或点击提示

### 4. 展示（按分类分组）
- 每个 group 显示 `CATEGORY_LABELS[category]` 中文标题 + 该组 items
- item 显示 name；若 `is_garnish` 标「装饰」，若 `!is_required` 标「可选」
- 空态：选了酒但无缺货 → 「所需材料都齐了」的友好文案；未选酒 → 引导选酒

### 5. 导出
- 一键复制纯文本：按分组生成多行文本（组标题 + 材料名），`navigator.clipboard.writeText`，复制后给成功/失败反馈
- 导出 PNG：把清单渲染成图片并下载，内容与页面一致；建议竖版（宽约 1080px，高随内容），实现可用 `html-to-image` / `html2canvas` / 原生 canvas（选你顺手的，需新增依赖时在交付里说明）

## 视觉 + L1 自检（强制）
- 遵守 docs/VISUAL-QA.md，真实 Chrome 截图 + 自检报告
- 桌面 1440 与手机 390 都正常，分组/开关/按钮不溢出
- 截图放 apps/web/screenshots/：
  - t3-shopping-list.png（分组清单）
  - t3-shopping-copy.png（复制反馈）
  - t3-shopping-export.png（导出 PNG 内容）
  - t3-mobile.png（390 宽）

## 交付
- 改动文件清单 + 截图 + L1 自检报告
- `tsc --noEmit` 与 `npm run lint` 全绿

## 验收标准
- 选酒 → 生成 → 分组正确、只显示缺货项
- include_optional 开关生效（关闭排除装饰/可选）
- 复制文本格式正确；导出 PNG 可下载、内容与页面一致
- 未写 fetch，未改 lib/** 与 apps/api/**
- L1 截图 + 报告齐全，tsc + lint 0 error
