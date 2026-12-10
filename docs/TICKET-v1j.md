# Ticket v1-j — 讨论/生成参考现有原料 + 配方 + 工艺

- 状态：待 Claude 实现
- 范围：`apps/api/**`（models/schemas/routers/worker/migration）、`apps/web/src/**`（表单/详情）、`docs`
- 前置：v1-i 已完成

## 1. 现有原料（★ 标记）

- worker 获取 `GET /api/ingredients`
- 格式化：`in_stock=true` → 标 ★；`in_stock=false` → 不标
- prompt 加入「现有材料（★ = 家里有）」列表

## 2. 现有配方（按风味相关性筛选）

- worker 获取 `GET /api/cocktails`（CocktailSummary）
- 相关性算法：
  - 篮子/邻居风味 vs 配方 `key_ingredients` / `base_spirits`：命中 +2
  - `base_spirits` 出现在 prompt 或现有材料中：+1
  - `tags` 出现在 prompt 中：+1
- 取 score > 0 的 top 5；不足时补最近 3 杯（按 id 倒序）
- prompt 加入「现有配方参考（可学习结构，不必照搬）」

## 3. 工艺支持

- `Cocktail` 加 `techniques: list[str]`（JSON 列，默认 []）
  - 例：`["奶洗", "摇和"]`、`["油洗", "搅拌"]`、`["浸泡", "直调"]`
- Alembic migration
- schemas 加 `techniques`（创建/更新/输出）
- 前端：
  - 酒表单加「工艺」输入（多选或逗号分隔，候选：奶洗/油洗/浸泡/澄清/摇和/搅拌/直调/分层）
  - 酒详情显示工艺标签
- prompt 让 AI 参考现有配方工艺，生成时可在 `techniques` 给出建议

## 4. prompt 增强（discuss + generate 都生效）

- 两部分都带上：现有材料（★）+ 相关配方 + 工艺
- 明确要求：
  - 优先考虑现有材料（★），但不强制；可以建议补充新材料
  - 可以参考现有配方的结构和工艺（如奶洗/油洗/浸泡），但不必照搬

## 验收

- 讨论/生成时 prompt 包含现有材料（★）和 3–5 杯相关配方
- 生成结果能体现「优先用现有材料」+「参考结构/工艺」
- 工艺字段能录入/显示，AI 生成时可返回 techniques
- 成本增加可控（约 +500–1000 tokens）
- tsc/lint/visual-check 全绿
- 端到端验证一次（discuss + generate）

## 交付

- 改动文件清单
- 相关性筛选算法说明
- prompt 前后对比（可选）
- 端到端验证结果 + 成本
