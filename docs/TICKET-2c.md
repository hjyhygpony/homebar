# Ticket 2c — 酒单列表页展示「关键材料」

- 状态：待实现（拆两段，先 Claude 后 Kimi）
- 依赖：Ticket 2b 已提交（commit 6c60c84）
- 契约：docs/API.md 已更新到 v0.2（CocktailSummary 增加 key_ingredients）；docs/FRONTEND-DATA-CONTRACT.md 已同步

## 关键材料定义（已与用户锁定）
- = 配方中 `is_required=true` 且 `is_garnish=false` 且对应材料 `category != base_spirit` 的材料名
- 按 `position` 升序
- 基酒不重复（列表行已有 base_spirits badge）
- 无酒精酒 = 其全部「必需 + 非装饰」材料
- 列表页最多显示前 4 个，超出显示 `等 N 项`（N=剩余未显示数量）；空数组则整段不渲染
- 缺料置灰/标「缺」：二期，本次不做

---

## 2c-a（Claude：后端 + 数据层）

### 范围
只动 `apps/api/**` 与 `apps/web/src/lib/**`；禁止动 `apps/web/src/app/**`、`src/components/**`。

### 后端（apps/api）
- `GET /api/cocktails` 返回的 CocktailSummary 增加 `key_ingredients: string[]`。
- 聚合规则：对每杯酒，join 配方材料与材料表，筛选：
  - `is_required == true`
  - `is_garnish == false`
  - 材料 `category != "base_spirit"`
  - 按 RecipeIngredient `position` 升序取 `name`
- 返回为 string[]（无则为 []），字段名与顺序严格等于 docs/API.md。
- `GET /api/cocktails/{id}` 的 CocktailDetail 已含 ingredients，不需要加（detail 已有完整明细）。

### 数据层（apps/web/src/lib）
- `types.ts` 的 `CocktailSummary` 增加 `key_ingredients: string[]`（放在 base_spirits 与 image_url 之间，位置与 API 返回无关，类型一致即可）。
- `cocktails.ts` 无需改逻辑（字段自动透传）。

### 交付
- 改完跑 `GET /api/cocktails`，展示返回体里每杯酒的 `key_ingredients` 正确（含无酒精、无基酒、空数组场景）。
- 后端自测输出 + 文件清单 + 说明哪些文件改动。
- 不写前端、不改 docs（契约我已更新）。

## 2c-b（Kimi：前端渲染）

### 范围
只动 `apps/web/src/app/**`、`apps/web/src/components/**`；禁止写 fetch、禁止动 `apps/web/src/lib/**`、`apps/api/**`。

### 依赖
依赖 2c-a 的 `CocktailSummary.key_ingredients`；字段未就绪前可先按空数组渲染（列表行不崩）。

### 功能
- 在 `/cocktails` 列表视图每行，名称/基酒 badge 下方或旁边，渲染关键材料。
- 样式：灰字小号（`text-sm text-muted-foreground`），材料名用 ` · ` 分隔。
- 最多显示前 4 个；超过 4 个显示 `等 N 项`（N=剩余数量）。
- 空数组：该行不渲染关键材料段（保持现有布局不回退）。
- 坐标视图不受影响；详情弹窗不受影响。

### 视觉与 L1 自检（强制）
- 遵守 docs/VISUAL-QA.md，真实 Chrome 截图 + 自检报告。
- 桌面 1440 与手机 390 均正常，关键材料多时换行不溢出。
- 截图：`t2c-list-key-ingredients.png`、`t2c-mobile.png`。
- `tsc --noEmit` 与 `npm run lint` 全绿。

### 交付
- 改动文件清单 + 截图 + L1 自检报告。
