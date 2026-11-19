# 产品路线图（Roadmap）

> 本文是 Homebar 产品方向与版本计划的唯一事实来源。技术契约见 `docs/API.md`，术语见 `docs/GLOSSARY.md`。

## 定位

- **短期**：个人自用（单用户），把核心功能与 DIY/RAG 跑通。
- **长期**：开源推广（GitHub + 小红书），让更多调酒爱好者能用上。

## 分层策略

### 第一层：核心功能（必须零门槛）
- 材料管理 / 酒单 / 备货清单 / 菜单渲染与导出
- 普通用户的使用方式目标：**Docker 一键启动** 或 **在线 Demo**
- 这层决定「大家能不能用上」，不依赖任何 LLM。

### 第二层：DIY / RAG（可选高级功能）
- **Self-hosted runner**：Homebar 作为 Claude Code 的调度面板，用户本机跑 worker + Claude Code（适合技术用户 / 自己）
- **云端 API 模式**（v1.5）：登录即用，普通用户零配置（需要 API 成本、用户认证、多租户隔离）
- 这层决定「产品有多亮眼」，但不该成为使用门槛。

## 版本计划

### v1（进行中）
- 材料 ABV 字段 + 酒精度自动计算（v1-a，已完成）
- 风味图谱（FlavorNode / FlavorEdge）+ 初始数据（Claude 从书籍提取，人工确认）
- RAG 知识库构建（书籍 → 分块 → 嵌入 → 检索）
- AI 对话 + 配方生成（RAG 检索 + 结构化输出）
- Self-hosted runner（Claude Code headless 调度）
- 验收：自己用能跑通「输入风味 → 扩散图 → 对话 → 生成配方 → 入酒单」

### v1.5（推广前）
- Docker 化：`docker compose up` 一键启动前后端
- 在线 Demo（可选：只读或带限制）
- 云端 API 模式：普通用户零配置使用 DIY
- 多用户 / 登录
- 推广素材：README 截图与 GIF、小红书内容

### v2（长期）
- 坐标拼贴画、制作动画
- AI 菜单重绘、PDF 导出
- 配方拍照录入、DIY 拍照还原/创新

## 技术决策记录

| 决策 | 选择 | 理由 |
|---|---|---|
| LLM 接入 | `LLMProvider` 抽象：`ClaudeCodeProvider`（self-hosted）/ `ApiProvider`（云端） | 两套共存，按配置切换 |
| 向量库 | v1 用 SQLite + numpy 手搓；v1.5 视规模切 pgvector | 几本书几千 chunk，无需专用向量库 |
| 知识库格式 | EPUB 优先，其次文字版 PDF，MOBI 需转 EPUB | 文本提取质量决定 RAG 效果 |
| 版权红线 | 书籍、向量索引不进 GitHub（`.gitignore` 已覆盖 `books/`、`电子书/`、`knowledge_base/`） | 版权合规 |
| 前端分工 | 当前 Claude 全栈；高审美视觉阶段再启用 Kimi K3.1 | 成本/速度权衡 |

## 推广检查清单（v1.5 前完成）

- [ ] README 视觉素材：菜单成品图、GIF 演示
- [ ] Docker compose 一键启动
- [ ] `.env.example` 完整可复制
- [ ] FAQ：没有 API key / 不跑 runner 怎么使用核心功能
- [ ] 在线 Demo（可选，视托管成本）
- [ ] 小红书内容：菜单成品图、DIY 过程、风味扩散图
