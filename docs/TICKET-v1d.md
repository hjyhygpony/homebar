# Ticket v1-d — RAG 知识库（FTS5 全文检索）

- 状态：待 Claude 实现
- 范围：`apps/api/**`、`docs/API.md`、`docs/FRONTEND-DATA-CONTRACT.md`
- 前置：v1-b 已完成（99 风味节点，提供 `name_zh` → `name` 映射）
- 本票先做 FTS5 关键词检索；向量语义检索作为 v1-d-2 升级

## 技术选型（已由 PM 验证）

- FTS5 可用：Python `sqlite3` 自带，无需新依赖
- 文本提取：EPUB（zipfile + 正则）
- 分块：按章节/段落，约 500–1000 字符，保留 `book` + `chapter` 作为出处
- 检索：FTS5 关键词检索
- 中文查询：用 `FlavorNode.name_zh` → `name` 映射转英文（覆盖 99 个风味节点）
- 向量检索（语义）：v1-d-2，需 Ollama 或 OpenAI embedding

## 数据范围（v1-d）

先处理 6 本 EPUB（`电子书/`，已 gitignore）：

- On Food and Cooking
- Cocktail Codex
- Liquid Intelligence
- The Bar Book
- The Flavor Bible
- The Flavor Thesaurus

2 本 PDF（The Art & Science of Foodpairing、The Flavor Matrix）放 v1-d-2（需 pdftotext / OCR）。

## 任务

### 1. 提取脚本 `apps/api/scripts/extract_books.py`
- EPUB → 按 HTML 段落提取文本
- 过滤噪音：目录、索引、版权页、页眉页脚、纯页码
- 按章节组织，输出 `apps/api/data/knowledge_chunks.json`（本地，gitignore）
- 每本书输出 chunk 数，便于验收

### 2. 数据库
- `knowledge_chunks` 表：`id`、`book`、`chapter`、`content`、`position`
- FTS5 虚拟表 `knowledge_fts`（content, book, chapter）+ 同步触发器
- Alembic migration

### 3. 检索接口
- `POST /api/knowledge/search`
  - body: `{ query: string, limit?: number }`（默认 5，最大 20）
  - → `{ items: [{ book, chapter, content, score }] }`
- 中文查询：先查 `FlavorNode.name_zh` → `name`，用英文 name 检索；找不到则原样检索
- 查询为空 → 400 或空结果（二选一，交付说明）

### 4. 灌库脚本 `apps/api/scripts/seed_knowledge.py`
- 幂等：按 `book + chapter + position` 查重
- 支持重复运行不产生重复数据

### 5. 契约更新
- `docs/API.md`：新增 Knowledge 检索接口
- `docs/FRONTEND-DATA-CONTRACT.md`：新增检索函数签名（`searchKnowledge`）

## 验收

- 6 本 EPUB 文本入库，交付时列出每本 chunk 数
- 搜索 `Mushroom` 返回相关片段（The Flavor Thesaurus / The Flavor Bible 优先）
- 搜索 `蘑菇` 通过映射返回 Mushroom 相关片段
- 幂等重跑不重复
- `tsc` / `lint` 不回归

## 交付

- 改动文件清单
- 提取脚本 + 灌库脚本
- 每本书 chunk 数
- 中英文检索验证结果
- 契约文档更新
