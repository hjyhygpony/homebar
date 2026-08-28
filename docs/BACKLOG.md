# Backlog

> 非阻塞项与后续期次跟踪。来源：评审发现 / 用户想法。状态随推进更新。

## 已分流到当前 Ticket
- Ticket 2：`flavor_tags: Mapped[list]` → `Mapped[list[str]]`
- Ticket 2：requirements.txt 锁版本

## 待办（暂缓）
- `in_stock` 加 `server_default=sa.false()`（需迁移，低收益，暂缓）
- 端口 8000 被占用 / CORS 多端口：前后端对接时统一处理（前端 API 地址做成 env 可配）

## 产品期次
- v1：DIY（风味图谱 + RAG 对话 + 生成配方入库）；材料加 abv 字段自动算酒精度
- v1.5：多用户 / 登录
- v2：坐标拼贴画、制作动画、AI 图片重绘、PDF 导出
- 持续：手机端（响应式先行）