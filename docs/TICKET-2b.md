# Ticket 2b — 酒单查询工具栏 + 列表/坐标视图切换

- 状态：待 Kimi 实现
- 前置：Ticket 2a 已完成（/cocktails 列表 + 详情 + 缩放 + 缺料变暗）
- 后端：:8001 已跑；前端：:3000 已跑
- 范围：只动 `apps/web/src/app/**`、`apps/web/src/components/**`
- 禁止：不要写 fetch、不要动 `apps/web/src/lib/**`、不要动 `apps/api/**`

## 目标
在 `/cocktails`（酒单页）加上查询工具栏，并支持在「列表视图」和「坐标视图」之间切换。查询与坐标都基于真实 API 数据。

## 数据层（只许调用，不许重写）
- `listCocktails(filters)`：`apps/web/src/lib/cocktails.ts`
- `getCocktail(id)`：详情弹窗已用，保持不变
- `listIngredients(params)`：`apps/web/src/lib/ingredients.ts`
- `CocktailFilters` 已支持：`q`、`ingredient_id`、`ingredient_filter`(`include|exclude`)、`sweet_sour_min/max`、`richness_min/max`、`base_spirit`、`alcohol_free`、`source`
- 字段一律 snake_case，严格等于 `docs/API.md`，禁止自造字段

## 功能要求

### 1. 查询工具栏（放在列表/坐标视图上方）
- 名字模糊搜索：`q`，输入防抖
- 基酒筛选：`base_spirit`
  - 选项来源：`listIngredients({ category: "base_spirit" })` 的名字去重
  - 额外一项「无酒精」→ 走 `alcohol_free: true`
  - 「全部基酒」为默认（不传 base_spirit / alcohol_free）
- 材料筛选（含 / 不含）：`ingredient_id` + `ingredient_filter`
  - 选项来源：`listIngredients()` 全量材料
  - 一个材料选择器 + include/exclude 切换
- 坐标区间：甜酸 `sweet_sour_min/max`、浓郁 `richness_min/max`，用滑杆（已有 `slider.tsx`），范围 0–10
- 「重置筛选」按钮：清空上述全部条件回到默认
- 所有筛选结果实时反映到下方视图；无结果时显示空态文案

### 2. 视图切换（列表 / 坐标）
- 顶部一个切换控件：列表视图 ↔ 坐标视图，两个视图共用同一份筛选结果
- 列表视图：保留 Ticket 2a 现有渲染与增删改详情逻辑不变

### 3. 坐标视图（v0 用散点，拼贴画二期）
- X / Y 轴可从 4 个维度任选：`sweet_sour`、`richness`、`alcohol_perception`、`abv`
- 默认 X=`sweet_sour`、Y=`richness`
- 默认视觉编码：点色=`alcohol_perception`（0–10 映射色阶，需有图例）、点大小=`abv`
- `abv` 为 `null` 时：作为轴时该酒不绘入（提示「ABV 未知已隐藏」）；作为点大小时用固定小点并在 hover 标注「ABV 未知」
- hover 显示：名称 + 四维数值（甜酸 / 浓郁 / 酒精感 / ABV）
- 点击点：打开现有 `CocktailDetailDialog`
- 坐标轴刻度 0–10（ABV 轴用实际百分比数值，自动取 min–max 合理刻度）
- 无酒时显示空态

### 4. 视觉与交互
- 响应式：桌面 1440 与手机 390 都正常
- 工具栏在手机上合理堆叠，不横向溢出
- 色阶图例清晰；点可点选（hover 有反馈）
- 遵守 `docs/VISUAL-QA.md` 视觉检查表

## 交付物
- 修改后的 `/cocktails` 页 + 新增的查询/坐标组件
- 截图：`apps/web/screenshots/` 下
  - `t2b-list-filters.png`（列表 + 筛选生效）
  - `t2b-scatter.png`（坐标视图默认）
  - `t2b-scatter-axis.png`（切换轴后的坐标视图）
  - `t2b-mobile.png`（390 宽）
- L1 自检报告（看到什么 / 修了什么 / 拿不准什么）
- `tsc --noEmit` 与 `npm run lint` 全绿

## 验收标准
- 所有筛选都通过 `listCocktails(filters)` 正确传参，列表/坐标同步刷新
- 基酒筛选「无酒精」走 `alcohol_free`，具体基酒走 `base_spirit`
- 坐标轴可任意切 4 维，点色/点大小编码正确，hover/点击正常
- 未写任何 fetch，未改 `src/lib/**` 与 `apps/api/**`
- L1 自检截图 + 报告齐全，`tsc` + `lint` 0 error
