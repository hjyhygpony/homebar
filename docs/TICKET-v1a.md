# Ticket v1-a — 材料 ABV 字段 + 酒精度自动计算

- 状态：待 Claude 实现
- 范围：`apps/api/**`、`apps/web/src/**`、`docs/API.md`、`docs/FRONTEND-DATA-CONTRACT.md`
- 前置：v0 已完成；当前分工 Claude 全栈

## 目标
材料支持录入酒精度（ABV）；酒的详情自动计算酒精度 `computed_abv`，保留手动 `abv` 作为覆盖值。

## 数据模型
- `Ingredient` 增加 `abv: float | None`（0–100，百分比；null = 未知/非酒精）
- `CocktailSummary` / `CocktailDetail` 增加 `computed_abv: float | None`（只读，后端计算）

## 计算规则（后端）
- 参与材料：`amount != null` 且 `is_garnish == false`
- 单位：`ml`、`g` 都参与（g 按 1g ≈ 1ml 近似）；其他单位（定性量）不参与
- `abv` 为 null 视为 0
- 公式：`computed_abv = Σ(amount × abv/100) / Σ(amount) × 100`
- 总量为 0 → `null`
- 结果保留 1 位小数

## 后端任务
1. `models.py`：`Ingredient.abv`（Float, nullable）
2. Alembic migration：新增 `abv` 列
3. `schemas.py`：
   - `IngredientBase` 加 `abv: float | None = Field(default=None, ge=0, le=100)`
   - `IngredientUpdate` 加 `abv: float | None = None`
   - `CocktailSummary` 加 `computed_abv: float | None`
4. `routers/ingredients.py`：读写 abv（继承 schema 自动生效）
5. `routers/cocktails.py`：`_summary()` 计算 `computed_abv`
6. 自测：创建带 abv 的材料 → 创建酒 → `GET /api/cocktails` 验证 `computed_abv`

## 前端任务
1. `types.ts`：`Ingredient` 加 `abv: number | null`；`CocktailSummary` 加 `computed_abv: number | null`
2. 材料表单（`ingredient-form-dialog.tsx`）：加 ABV 输入（可选，0-100，placeholder「如 40」）
3. 材料列表（`ingredients/page.tsx`）：显示 ABV（有值才显示）
4. 酒详情（`cocktail-detail-dialog.tsx`）：显示 `computed_abv`（如「自动计算 ABV 18.5%」），与手动 abv 区分
5. 酒表单（`cocktail-form-dialog.tsx`）：可选，配方编辑时实时预览计算 ABV（用 `listIngredients` 的 abv）
6. 契约文档更新：`docs/API.md`、`docs/FRONTEND-DATA-CONTRACT.md`

## 验收
- 材料 ABV 能录入 / 编辑 / 显示
- 酒详情显示 `computed_abv`，计算规则正确（定性量、装饰、缺 abv 场景）
- 手动 `abv` 仍可填，不冲突
- `tsc --noEmit`、`npm run lint`、`npm run visual-check` 全绿
- 截图：材料表单 ABV、酒详情 computed_abv

## 注意
- 保持 v0 兼容：abv 可选，老数据 null 不报错
- 不改动 v0 已有行为（缩放、缺料变暗等）
- 视觉按 `docs/VISUAL-QA.md` 自检（L1 由实现方 Claude 做）
