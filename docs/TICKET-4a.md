# Ticket 4a — 菜单库 + 编辑器（新建/编辑）+ 4 套模板实时预览

- 状态：待 Kimi 实现（纯前端）
- 前置：`updateMenu` 数据层由 Ticket 4-pre（Claude）补齐；若未就绪，先做新建/预览，编辑入口接好但可后联调
- 服务：后端 :8001、前端 :3000 已跑
- 范围：只动 `apps/web/src/app/menus/**`、`apps/web/src/components/**`
- 禁止：不写 fetch、不动 `apps/web/src/lib/**`、不动 `apps/api/**`

## 数据层（只许调用，不许重写）
- `listMenus()` / `createMenu(payload)` / `getMenu(id)` / `updateMenu(id, patch)` / `deleteMenu(id)`：`apps/web/src/lib/menus.ts`
- `listCocktails()`：`apps/web/src/lib/cocktails.ts` → 选酒
- `Template` 枚举：`minimal | retro | sketch | neon`（中文：极简 / 复古 / 手绘 / 夜店霓虹）
- 字段 snake_case，严格等于 docs/API.md

## 重要约束
- 支持「新建 / 编辑 / 查看 / 删除」；编辑走 `updateMenu(id, Partial<MenuPayload>)`
- 菜单渲染数据来源：`cocktail_ids` 是 number[]，按这个顺序去 `listCocktails()` 结果里 match；匹配不到的酒（已删除）直接跳过，不报错

## 功能要求

### 1. 菜单库（/menus 列表）
- `listMenus()` 展示已有菜单：名称、模板中文名、酒数、创建时间
- 「新建菜单」按钮打开编辑器（空表单）
- 每个菜单项：查看（渲染预览）+ 编辑（回填编辑器）+ 删除（确认弹窗）

### 2. 编辑器（新建 / 编辑）
- 菜单名输入（必填）
- 模板选择：4 套（极简/复古/手绘/夜店霓虹），选中高亮
- 选酒（有序）：
  - `listCocktails()` 全量勾选；按勾选顺序加入酒单
  - 每项显示酒名 + 基酒 badge（无基酒显示「无酒精」）
  - 已选列表支持「上移 / 下移」调整顺序（v0 不用拖拽库）
- 背景图（可选）：
  - 上传图片 → FileReader 转 dataURL 存入 `background_image_url`（v0 单用户，不上传后端）
  - 支持移除背景图（移除后传 `null`）
- 滤镜（可选，作用于背景图）：原图 / 黑白 / 暖调 / 胶片 / 低饱和
  - 对应 CSS filter：none / grayscale(1) / sepia(.45) / contrast(1.15) saturate(1.15) / saturate(.45)
- 新建保存：`createMenu({ name, template, background_image_url, cocktail_ids })`
- 编辑保存：`updateMenu(id, { name, template, background_image_url, cocktail_ids })`

### 3. 实时预览（核心，炫技主场）
- 编辑器右侧/下方实时渲染菜单预览（竖版 9:16 比例），随 选酒/模板/背景图/滤镜 变化
- 4 套模板视觉要有明显区分（供 Kimi 发挥）：
  - minimal 极简：大量留白、细字、克制
  - retro 复古：暖色、衬线感、装饰线/边框
  - sketch 手绘：纸张/手绘感、圆润、轻松
  - neon 夜店霓虹：深底、霓虹光效、高对比
- 每杯酒至少显示 name；ABV / 基酒 / 关键材料按模板需要取舍
- 背景图 + 滤镜叠加在背景层，不影响文字可读性

### 4. 查看已有菜单
- 点击菜单项 → 按该 Menu（template + background_image_url + cocktail_ids）渲染预览

## 视觉 + L1 自检（强制）
- 遵守 docs/VISUAL-QA.md，真实 Chrome 截图 + 自检报告
- 桌面 1440 与手机 390 都正常
- 截图放 apps/web/screenshots/：
  - t4a-menu-list.png（菜单库）
  - t4a-editor.png（编辑器 + 预览）
  - t4a-preview-minimal.png / t4a-preview-retro.png / t4a-preview-sketch.png / t4a-preview-neon.png（4 套模板）
  - t4a-mobile.png（390 宽）

## 交付
- 改动文件清单 + 截图 + L1 自检报告
- `tsc --noEmit` 与 `npm run lint` 全绿

## 验收标准
- 菜单新建 / 编辑 / 列表 / 查看 / 删除正常
- 4 套模板预览明显区分、美观、文字可读
- 选酒有序 + 上移下移生效；背景图上传/移除/滤镜生效
- 新建与编辑的 cocktail_ids 顺序一致
- 未写 fetch，未改 lib/** 与 apps/api/**
- L1 截图 + 报告齐全，tsc + lint 0 error
