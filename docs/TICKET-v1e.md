# Ticket v1-e — DIY AI 对话 + 配方生成 + 入库（一次性交付）

- 状态：待 Claude 实现
- 范围：`apps/api/**`、`apps/web/src/**`、`docs/API.md`、`docs/FRONTEND-DATA-CONTRACT.md`
- 前置：v1-b（风味图谱）、v1-c（DIY 扩散图）、v1-d（RAG 检索）均已完成
- 用户 Claude Code 为 **API 计费**，成本控制是硬要求

## 目标

用户从风味节点出发 → 输入想法 → 本机 worker 调 Claude Code（RAG + 图谱约束）→ 生成结构化配方 → 前端预览 → 一键加入酒单（source=diy）。

## 架构

```
前端 /diy ──POST /api/diy/tasks──► 后端 diy_tasks 表（queued）
                                        ▲
                                        │ 轮询/回写
                                  本机 agent_worker
                                        │
                         RAG 检索(v1-d) + 图谱邻居(v1-b)
                                        │
                    claude -p --json-schema --bare --tools "" --model sonnet
                                        │
                              结构化配方 JSON + cost_usd
```

## 成本控制（必须）

worker 调用固定使用：

```bash
claude -p "<prompt>" \
  --output-format json \
  --json-schema '<配方 schema>' \
  --bare \
  --tools "" \
  --model sonnet \
  --no-session-persistence \
  --max-budget-usd 0.1
```

- 实测该模式约 350 input tokens / $0.0024 一次（普通模式 $0.081），成本降低约 33 倍
- RAG 片段 top-k = 3；图谱邻居上限 20
- 每次任务记录 `cost_usd`（取自 `total_cost_usd`），前端展示
- 同一任务不重复调用；失败可重试但记录次数

## 数据模型

`DiyTask`：

- `id`、`prompt`（用户输入）、`center_node_id`（风味起点，可空）
- `status`：`queued | running | done | failed`
- `result_json`（配方 JSON，文本）、`error`（可空）
- `cost_usd`（float，可空）、`attempts`（int，默认 0）
- `created_at`、`updated_at`

## 后端 API

- `POST /api/diy/tasks` body `{ prompt: string, center_node_id?: number }` → `DiyTask`
  - prompt 非空校验；创建 status=queued
- `GET /api/diy/tasks/{id}` → `DiyTask`
- `GET /api/diy/tasks?status=queued&limit=5` → `{ items: DiyTask[] }`（worker 拉取）
- `PATCH /api/diy/tasks/{id}` body `{ status, result_json?, error?, cost_usd?, attempts? }` → `DiyTask`（worker 回写）
- `POST /api/diy/tasks/{id}/apply` → 把生成的配方写入酒单，返回 `CocktailDetail`
  - 材料按 name 匹配已有 `Ingredient`；不存在则创建（category 由 LLM 给出或默认 `garnish_other`）
  - 创建 Cocktail，`source=diy`，写入 RecipeIngredient
  - 幂等：同一 task 只能 apply 一次（记录 `applied_cocktail_id`，可加字段）

## 配方 JSON Schema（worker 传给 --json-schema）

```json
{
  "type": "object",
  "properties": {
    "name": {"type": "string"},
    "reasoning": {"type": "string"},
    "ingredients": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": {"type": "string"},
          "category": {"type": "string"},
          "amount": {"type": ["number", "null"]},
          "unit": {"type": "string"},
          "is_required": {"type": "boolean"},
          "is_garnish": {"type": "boolean"},
          "note": {"type": ["string", "null"]}
        },
        "required": ["name", "category", "amount", "unit", "is_required", "is_garnish", "note"]
      }
    },
    "steps": {"type": "string"},
    "sweet_sour": {"type": "integer"},
    "richness": {"type": "integer"},
    "alcohol_perception": {"type": "integer"},
    "abv": {"type": ["number", "null"]},
    "sources": {"type": "array", "items": {"type": "string"}}
  },
  "required": ["name", "reasoning", "ingredients", "steps", "sweet_sour", "richness", "alcohol_perception", "abv", "sources"]
}
```

约束：sweet_sour / richness / alcohol_perception ∈ [0,10]；sources 必须引用检索片段或图谱关系。

## worker（本机脚本）

`apps/api/scripts/agent_worker.py`：

- 循环：`GET /api/diy/tasks?status=queued` → 领取任务 → `PATCH status=running`
- 处理：
  1. 若 `center_node_id`：`GET /api/flavors/nodes/{id}/neighbors?depth=1`（邻居上限 20）
  2. `POST /api/knowledge/search`（query = 用户 prompt，limit=3）
  3. 拼 prompt：用户需求 + 风味邻居约束 + 书籍片段（含 book/chapter）+ 输出要求
  4. 调 `claude -p ...`（上述固定参数）
  5. 解析 `result`（JSON）+ `total_cost_usd`
  6. `PATCH status=done, result_json, cost_usd`
  - 异常：`PATCH status=failed, error`，attempts+1
- 支持 `--once`（处理一个任务后退出）和 `--poll 3`（轮询间隔秒）
- worker 需要能配置 API base URL（默认 `http://127.0.0.1:8001`）

## 前端（/diy）

- 节点详情面板的「和 AI 讨论」按钮启用：打开对话面板
- 用户输入想法 → `POST /api/diy/tasks` → 轮询任务状态（queued/running/done/failed）
- 展示：
  - 处理中：状态提示（排队/生成中）
  - 完成：配方名、材料表、步骤、四维坐标、AI 推理、引用来源、本次成本
  - 「加入酒单」按钮 → `POST /api/diy/tasks/{id}/apply` → 成功后跳转/提示
  - 失败：错误信息 + 重试按钮（重新创建任务）
- 成本提示：显示单次约 $0.002（sonnet + bare 模式）

## 验收

- 创建任务 → worker 处理 → 前端展示结构化配方（含来源引用）
- 配方 JSON 符合 schema，坐标在 0–10
- 「加入酒单」成功创建 Cocktail（source=diy），材料匹配/创建正确，重复 apply 不重复创建
- 成本记录正确（cost_usd）
- worker `--once` 可测；失败任务有错误信息
- tsc / lint / visual-check 全绿

## 交付

- 改动文件清单
- 后端 API + worker 脚本
- 配方 JSON schema
- 端到端验证（创建任务 → 生成 → 入库）
- 成本实测（单次 cost_usd）
- 截图（对话面板、生成结果、入库成功）
