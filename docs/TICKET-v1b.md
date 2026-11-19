# Ticket v1-b — 风味图谱：数据模型 + 初始数据 + API

- 状态：待 Claude 实现
- 范围：`apps/api/**`、`docs/API.md`、`docs/FRONTEND-DATA-CONTRACT.md`
- 前置：v1-a 已完成；书籍在 `电子书/` 目录（已 gitignore）
- 本票只做 The Flavor Thesaurus（结构最清晰）；其他书作为 v1-b-2 扩展

## 数据模型

- `FlavorNode`
  - `id`、`name`（英文原名，唯一）、`name_zh`（中文名，可空）、`category`（可空）、`description`（可空）
- `FlavorEdge`
  - `id`、`source_id`（FK FlavorNode）、`target_id`（FK FlavorNode）、`strength`（默认 1）、`source_ref`（出处，如 "The Flavor Thesaurus"）、`note`（可空）
  - 同一对节点只保留一条（无向关系，source_id < target_id 归一化）

## 初始数据（已由 PM 验证提取质量）

- 来源：`电子书/The Flavor Thesaurus (Niki Segnit) ....epub`
- 结构：EPUB 内 `<span class="f_Cheadword">` 里的 `X & Y` 配对标题
- 规模：**105 个唯一食材节点 + 2175 条配对关系**
- 提取脚本：`apps/api/scripts/extract_flavor_thesaurus.py`
  - 用 zipfile + 正则读取 EPUB（无需新依赖）
  - 提取 `X & Y` 配对标题
  - 节点去重；关系去重、归一化（source/target 排序）
  - 输出 `apps/api/data/flavors.json`（本地，不入 git）
- 中文名：105 个食材用 LLM 批量翻译，写入 `name_zh`（如 Mushroom → 蘑菇、Anise → 八角/茴香）
- 灌库脚本：`apps/api/scripts/seed_flavors.py`，幂等（按 name 查重）

## API

- `GET /api/flavors/nodes?q=&category=` → `{ items: FlavorNode[] }`
- `GET /api/flavors/nodes/{id}` → `FlavorNode`
- `GET /api/flavors/nodes/{id}/neighbors?depth=1` → `{ nodes: FlavorNode[], edges: FlavorEdge[] }`
  - depth=1：直接邻居；depth=2：两跳（供扩散图使用）
- 字段严格等于 `docs/API.md`（本票同步更新契约）

## 验收

- 105 个节点 + 2175 条关系入库
- 以 Mushroom 为中心，`neighbors?depth=1` 返回 Anise / Apricot / Bacon / Beef 等邻居
- 关系无重复、无自环；中文名已填
- 幂等重跑不产生重复数据
- `tsc`/`lint`/`visual-check` 不回归

## 交付

- 改动文件清单
- 提取脚本 + 灌库脚本
- 节点/关系数量、抽样验证（Mushroom 邻居）
- 契约文档更新
