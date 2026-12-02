# Ticket v1-f-2 — DIY 对话式协作（风味篮子 + 多轮讨论 + 草案确认）

- 状态：待 Claude 实现
- 范围：`apps/api/**`、`apps/web/src/**`、`docs/API.md`、`docs/FRONTEND-DATA-CONTRACT.md`
- 前置：v1-f-1 已完成；v1-b/c/d/e 已完成

## 目标

把「输入想法 → 直接生成成品」改成「选风味 → 多轮讨论 → 草案确认 → 生成」。

## 新交互流程

1. 用户在扩散图里点风味节点旁的「+」，加入**风味篮子**（侧边栏）
2. 篮子可移除/清空；篮子内容作为讨论上下文
3. 点「和 AI 讨论」→ 打开对话面板（不是直接生成）
4. 用户输入想法 → AI 回复讨论内容（含思考过程）
5. 多轮对话后，用户点「确认生成」→ 才生成完整配方
6. 生成后展示配方 → 「加入酒单」

## 1. 风味篮子（前端）

- 每个风味节点旁加「+」按钮（或节点 hover 显示）
- 右侧/底部侧边栏显示已选风味（中文名 + 英文名 + 移除按钮）
- 「清空篮子」
- 篮子内容随讨论发给 AI

## 2. 多轮对话（前端 + 后端）

- 对话面板：消息列表（用户/AI）+ 输入框 + 发送
- 每条用户消息创建一个 `discuss` 任务
- worker 处理后在对话里显示 AI 回复
- 保留对话历史（同一 conversation 内多轮）
- 对话面板可关闭，重新打开时恢复历史

## 3. 思考过程展示（讨论回复内容）

AI 讨论回复必须包含：

- **搭配思路**：这些风味为什么搭
- **参考书籍片段**：sources（book/chapter）
- **结构类似的经典酒**：如「类似 Whiskey Sour 的酸酒结构」「类似 Negroni 的三段式」
- **2–3 个方向建议**：让用户选

讨论回复用结构化 schema：

```json
{
  "type": "object",
  "properties": {
    "reply": {"type": "string"},
    "suggestions": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "title": {"type": "string"},
          "description": {"type": "string"}
        },
        "required": ["title", "description"]
      }
    },
    "similar_cocktails": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": {"type": "string"},
          "structure": {"type": "string"},
          "why": {"type": "string"}
        },
        "required": ["name", "structure", "why"]
      }
    },
    "sources": {"type": "array", "items": {"type": "string"}}
  },
  "required": ["reply", "suggestions", "similar_cocktails", "sources"]
}
```

## 4. 草案确认 + 生成

- 讨论中 AI 可给出方向建议；用户选定/补充后点「确认生成」
- 「确认生成」创建 `generate` 任务（复用现有配方 schema）
- 生成结果展示 + 「加入酒单」

## 数据模型

`DiyTask` 扩展：

- `kind`：`discuss | generate`（默认 generate 兼容旧数据）
- `conversation_id`（int，可空；同一对话共享）
- `parent_task_id`（可空，指向上一轮任务）
- 其余字段不变（status/result_json/cost_usd 等）

对话历史读取：worker 处理 discuss 任务时，按 `conversation_id` 拉取该对话的历史任务（按 id 升序），把历史消息拼进 prompt。

## 后端 API

- `POST /api/diy/tasks` 扩展 body：`{ prompt, center_node_id?, kind?, conversation_id?, parent_task_id? }`
  - 不传 kind 默认 `generate`（兼容旧逻辑）
- `GET /api/diy/tasks?conversation_id=` → 该对话历史任务列表
- 其余端点不变

## worker

- 按 `kind` 分支：
  - `discuss`：用讨论 schema + 讨论 prompt（带对话历史 + 篮子风味 + RAG top-3 + 图谱邻居）
  - `generate`：用现有配方 schema + 现有 prompt（可带上对话历史作为上下文）
- 成本控制不变：`--bare --tools "" --model sonnet --max-budget-usd 0.1`
- sources 白名单过滤对 discuss 也生效

## 前端

- 风味篮子侧边栏
- 对话面板（消息列表 + 输入 + 发送 + 确认生成）
- 讨论回复展示：reply、suggestions（可选按钮）、similar_cocktails、sources
- 生成结果展示（复用现有）
- 关闭对话后重新打开恢复历史
- 响应式：桌面 1440 + 手机 390

## 成本控制

- discuss 也用 `--bare --tools "" --model sonnet`
- RAG top-k=3，图谱邻居上限 20
- 每次任务记录 cost_usd，前端显示

## 验收

- 篮子选 2–3 个风味 → 和 AI 讨论 → 多轮 → 选方向 → 确认生成 → 入库
- 讨论回复含「结构类似的经典酒」+「sources」
- 对话历史保留（关闭重开不丢）
- 生成配方为中文，sources 全部在白名单内
- tsc/lint/visual-check 全绿
- 成本可控（discuss 单次 < $0.1）

## 交付

- 改动文件清单
- 后端 schema/API/worker 改动说明
- 端到端验证（讨论 → 生成 → 入库）
- 截图（篮子、对话、讨论回复、生成结果）
- 成本实测
