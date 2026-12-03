# API 契约（v0.1）

- 状态：草案 v0.1
- 后端（Claude）必须按本契约实现；前端（Kimi）按本契约 mock。
- 最终以 FastAPI 自动生成的 OpenAPI 为准，但路径、字段名、枚举值必须与本文件一致。

## 约定
- 基路径：/api
- 字段：snake_case，与 docs/SPEC-v0.md 数据模型一致
- 错误：FastAPI 默认 `{ "detail": "..." }`
- id：整数自增
- v0 列表不分页

## 枚举
- category: base_spirit | liqueur | syrup | fruit_juice | dairy | soda | bitters | garnish_other
- source: manual | diy
- template: minimal | retro | sketch | neon

## 材料 Ingredients

Ingredient:
{ "id": 1, "name": "白朗姆", "category": "base_spirit", "in_stock": true, "flavor_tags": ["甜","香草"], "abv": 40 }

- GET /api/ingredients?q=&category=&in_stock= → { "items": [Ingredient] }
- POST /api/ingredients  body { name, category, in_stock, flavor_tags?, abv? } → Ingredient
- GET /api/ingredients/{id} → Ingredient
- PATCH /api/ingredients/{id} → Ingredient
- DELETE /api/ingredients/{id} → 204

- abv：材料酒精度，百分比 0–100，可空（null = 未知 / 非酒精）。

## 酒 Cocktails

CocktailSummary:
{ "id":1, "name":"桂花烤奶威士忌", "sweet_sour":6, "richness":7, "alcohol_perception":5, "abv":18.0, "computed_abv":18.5, "source":"manual", "tags":[], "base_spirits":["威士忌"], "key_ingredients":["桂花蜜","牛奶"], "image_url":null }
（base_spirits 由配方中 category=base_spirit 的材料名去重得到；无基酒则为 []）
（key_ingredients 由配方中 is_required=true 且 is_garnish=false 且 category≠base_spirit 的材料按 position 排序取名得到；可为空数组）
（computed_abv 只读，后端按配方自动计算：Σ(amount×材料abv/100) / Σ(amount) × 100，保留 1 位小数；只统计 amount≠null、is_garnish=false、单位为 ml 或 g（1g≈1ml）的条目，材料 abv 为 null 视为 0；总量为 0 时为 null。手动 abv 作为覆盖值保留，两者互不影响。）

- GET /api/cocktails?q=&ingredient_id=&ingredient_filter=include|exclude&sweet_sour_min=&sweet_sour_max=&richness_min=&richness_max=&base_spirit=&alcohol_free=&source=
  → { "items":[CocktailSummary] }
  - base_spirit：基酒材料名（如“威士忌”），返回包含该基酒的酒
  - alcohol_free=true：只返回无基酒的酒
- POST /api/cocktails → CocktailDetail
- GET /api/cocktails/{id} → CocktailDetail
- PATCH /api/cocktails/{id} → CocktailDetail
- DELETE /api/cocktails/{id} → 204

CocktailDetail = CocktailSummary + { method, glassware, garnish, steps, notes, ingredients:[RecipeIngredient] }

RecipeIngredient:
{ "ingredient_id":1, "name":"威士忌", "category":"base_spirit", "amount":45, "unit":"ml", "is_required":true, "is_garnish":false, "note":null, "in_stock":true }
注意：amount 为 null 表示定性量，unit 存描述（如“补满”）。

校验：
- sweet_sour / richness / alcohol_perception ∈ [0,10]
- 材料 abv ∈ [0,100]（可空）
- abv ≥ 0（可空，无酒精或未知时 null）
- ingredients 至少 1 条
- 每条 RecipeIngredient：unit 必填；amount 可空（空=定性量）

POST /api/cocktails body:
{ name, method?, glassware?, garnish?, steps?, sweet_sour, richness, alcohol_perception, abv?, tags?, image_url?, source, notes?, ingredients:[{ ingredient_id, amount?, unit, is_required?, is_garnish?, note? }] }

## 备货清单
- POST /api/shopping-list
  body { "cocktail_ids":[1,2], "include_optional": true }
  → { "groups":[ { "category":"base_spirit", "items":[ { "ingredient_id":1, "name":"威士忌", "is_required":true, "is_garnish":false } ] } ] }
  - 只返回缺货项（in_stock=false）
  - 同一材料跨多杯只出现一次
  - 按 8 类固定顺序分组，组内按 name 排序
  - include_optional=false 时排除 is_required=false 或 is_garnish=true 的项

## 菜单
Menu: { "id":1, "name":"周末酒单", "template":"retro", "background_image_url":null, "cocktail_ids":[1,2], "created_at":"..." }
- GET /api/menus → { "items":[Menu] }
- POST /api/menus body { name, template, background_image_url?, cocktail_ids? } → Menu
- GET /api/menus/{id} → Menu
- PATCH /api/menus/{id} body { name?, template?, background_image_url?, cocktail_ids? } → Menu
- DELETE /api/menus/{id} → 204

## 元数据
- GET /api/meta → { "categories":[...], "templates":[...], "units":[...] }

## 风味图谱 Flavors

FlavorNode:
{ "id":1, "name":"Mushroom", "name_zh":"蘑菇", "category":"Earthy", "description":null }

FlavorEdge:
{ "id":1, "source_id":1, "target_id":2, "strength":1, "source_ref":"The Flavor Thesaurus", "note":null }

- GET /api/flavors/nodes?q=&category= → { "items":[FlavorNode] }
  - q：按 name 模糊匹配（ilike）；category：精确匹配风味类别
- GET /api/flavors/nodes/{id} → FlavorNode
- GET /api/flavors/nodes/{id}/neighbors?depth=1 → { "nodes":[FlavorNode], "edges":[FlavorEdge] }
  - depth=1：直接邻居；depth=2：两跳（供扩散图使用）；depth 仅 1 或 2，默认 1
  - nodes 含中心节点及 depth 跳内的邻居（按 id 升序）
  - edges 为沿 BFS 从中心访问到的边（去重，按 id 升序）
- POST /api/flavors/nodes → 201 + FlavorNode
  - body: `{ "name":"Kiwi", "name_zh":"奇异果", "category":"Fresh Fruity" }`
  - name 必填（首尾空白会去掉）且唯一，重复返回 409「风味名已存在」；name_zh / category 可空
  - category 必须是下方 16 个风味类别之一，否则 422
- POST /api/flavors/edges → 201 + FlavorEdge
  - body: `{ "source_id":1, "target_id":2, "strength":1, "note":null }`
  - 校验两节点均存在（缺失返回 404），source_id 不能等于 target_id（否则 400）
  - 边无向，按 source_id < target_id 规范化存储；同一对节点重复建边返回 409「这两个风味已存在关系」
  - source_ref 固定为 "manual"

- category：16 个风味类别（Roasted / Meaty / Cheesy / Earthy / Mustardy / Sulfurous / Marine / Brine & Salt / Green & Grassy / Spicy / Woodland / Fresh Fruity / Creamy Fruity / Citrusy / Berry & Bush / Floral Fruity），可空
- name_zh：食材中文名（可空）；description / note：暂为 null
- 边为无向关系，同一对节点只保留一条（source_id < target_id）；数据规模 99 节点 + 1089 关系（本地生成，来自 The Flavor Thesaurus）

## 知识检索 Knowledge

KnowledgeSearchItem:
{ "book":"The Flavor Thesaurus", "chapter":"earthy", "content":"Mushroom & Beef See Beef & Mushroom. …", "score":5.74 }

- POST /api/knowledge/search
  body { "query": "Mushroom", "limit": 5 }
  → { "items":[KnowledgeSearchItem] }
  - query 必填（空串 → 400）
  - limit 可选，默认 5，范围 1–20
  - 中文查询：先按 FlavorNode.name_zh 精确匹配转成英文 name 再检索；匹配不到则原样检索
  - score 为 FTS5 bm25 相关性分（越大越相关，做了取反与保留 2 位小数）
  - 数据规模：6 本 EPUB（Cocktail Codex / Liquid Intelligence / The Bar Book / The Flavor Bible / The Flavor Thesaurus / On Food and Cooking）共 6633 个 chunk，FTS5 关键词检索（porter unicode61 分词，含英文词干）；向量语义检索留待 v1-d-2

## DIY 任务 DiyTask

DiyTask:
{ "id":1, "prompt":"…", "center_node_id":15, "kind":"generate", "conversation_id":null, "parent_task_id":null, "status":"queued", "result_json":null, "error":null, "cost_usd":null, "attempts":0, "applied_cocktail_id":null, "created_at":"…", "updated_at":"…" }

- status: queued | running | done | failed
- kind: discuss | generate（默认 generate）
- conversation_id: 可空，同一对话轮次共享；parent_task_id: 可空，追加上一轮任务
- POST /api/diy/tasks body { "prompt":"…", "center_node_id":15, "kind":"discuss", "conversation_id":null, "parent_task_id":null } → DiyTask
  - prompt 非空；center_node_id 可选（风味起点，须存在）
  - kind 可选，默认 generate；kind=discuss 且未给 conversation_id 时，后端把该任务 id 回填为 conversation_id（= 新对话起点）
- GET /api/diy/tasks/{id} → DiyTask
- GET /api/diy/tasks?status=queued&limit=5 → { "items":[DiyTask] }（worker 拉取；limit ≤ 100）
- GET /api/diy/tasks?conversation_id=7 → { "items":[DiyTask] }（该对话历史，按 id 升序；前端恢复对话）
- PATCH /api/diy/tasks/{id} body { status?, result_json?, error?, cost_usd?, attempts? } → DiyTask（worker 回写）
- POST /api/diy/tasks/{id}/apply → CocktailDetail（把 result_json 的配方写入酒单）
  - 材料按 name 精确匹配已有 Ingredient；不存在则创建（category 由 LLM 给出，无法映射时默认 garnish_other）
  - 创建 Cocktail：source=diy；reasoning → notes；steps → steps；坐标/abv 直取
  - 幂等：同一 task 只能 apply 一次（applied_cocktail_id 已存在时返回原 CocktailDetail）

配方 JSON Schema（worker 传给 claude --json-schema）：见 apps/api/scripts/agent_worker.py 的 RECIPE_SCHEMA；sweet_sour / richness / alcohol_perception ∈ [0,10]，sources 必须引用检索片段或图谱关系。

讨论 JSON Schema（kind=discuss）：见 agent_worker.py 的 DISCUSS_SCHEMA；reply（中文搭配思路）/ suggestions[{title,description}] / similar_cocktails[{name,structure,why}] / sources[]。

worker：apps/api/scripts/agent_worker.py（--once / --poll N / --base-url），调用 claude CLI（sonnet + bare + json-schema + max-budget-usd 0.1），单次约 $0.002–0.004，cost_usd 取自 total_cost_usd。worker 按 kind 分支：discuss 用讨论 schema+prompt（带对话历史、篮子风味、RAG、图谱邻居），generate 用配方 schema+prompt；两者都对 sources 做知识库书名白名单后处理。

## 变更记录
- v1.3（Ticket v1-e 起）：新增 DIY 任务 DiyTask 及 /api/diy/* 接口（AI 配方生成 + 入库）。
- v1.2（Ticket v1-d 起）：新增知识检索 POST /api/knowledge/search（FTS5 关键词检索 + 中文名映射）。
- v1.1（Ticket v1-b 起）：新增风味图谱 FlavorNode / FlavorEdge 及 /api/flavors/* 只读查询接口。
- v1.0（Ticket v1-a 起）：Ingredient 增加 abv（0–100，可空）；CocktailSummary 增加只读 computed_abv（后端按配方计算）。
- v0.3（Ticket 4 起）：菜单增加 PATCH /api/menus/{id} 更新接口。
- v0.2（Ticket 2c 起）：CocktailSummary 增加 key_ingredients（关键材料名列表）。
- v0.1（Ticket 2 起）：GET /api/cocktails 增加 alcohol_free；明确 base_spirit 为基酒材料名；补充校验规则与备货清单分组语义。