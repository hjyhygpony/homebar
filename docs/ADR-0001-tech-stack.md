# ADR-0001：技术栈与关键架构决策

- 状态：已接受
- 日期：2026-08-28
- 决策人：Codex（PM）+ 用户

## 背景
Homebar 从网页端起步，后续上手机端、公开到 GitHub、作为全栈经历。三模块中 DIY 依赖 RAG。需要确定前后端技术栈与协作方式。

## 决策

### 1. 前端：Next.js（App Router）+ React + TypeScript
- 样式：Tailwind CSS + shadcn/ui
- 可视化：React Flow（扩散图、坐标散点）
- 理由：生态成熟，Kimi 前端代理可直接编辑，SSR/导出友好。

### 2. 后端：Python + FastAPI
- ORM：SQLAlchemy 2.0（async）+ Alembic
- 校验：Pydantic v2
- 理由：DIY 的 RAG 生态（LangChain/LlamaIndex/pypdf/嵌入模型）Python 最强；用户已有 FastAPI 经验。

### 3. 数据库：PostgreSQL
- v1 挂 pgvector 扩展用于向量检索
- 理由：关系数据与向量数据一个库，部署简单。

### 4. 前后端契约：OpenAPI
- FastAPI 自动产出 /openapi.json
- 用 openapi-typescript 生成前端 TS 类型到 packages/contracts
- 理由：两端类型永远一致，减少跨代理上下文失真。

### 5. 仓库：monorepo
```
homebar/
  apps/web            # 前端（Kimi）
  apps/api            # 后端（Claude）
  packages/contracts  # OpenAPI 生成的前端 TS 类型
  docs/               # 术语表、ADR、Spec
  infra/              # docker-compose（PostgreSQL）
```

### 6. 用户模型：MVP 单用户
- 不建 User 表；材料直接带 in_stock
- 预留 user_id 字段策略，避免将来加登录返工

### 7. 分工
- Codex：项目管理，维护 spec/ADR/术语表，拆 ticket，验收，合并
- Kimi Code CLI：前端（web）实现与视觉
- Claude：后端（api）与代码修改

### 8. RAG 知识库
- 本地构建，向量索引不进入 GitHub（版权）
- 只提交构建脚本与免责说明

### 9. 菜单导出
- v0 前端渲染导出 PNG；PDF 后置

## 后果
- 两套语言，契约靠 OpenAPI 生成衔接（已自动化）。
- RAG 能力上限最高；前端视觉闭环由 Kimi 承担。
- 后端在 v0 不涉及向量检索，复杂度可控。