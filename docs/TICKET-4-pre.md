# Ticket 4-pre — 菜单编辑接口（PATCH）

- 状态：待 Claude 实现（后端 + 数据层）
- 前置：菜单 CRUD（list/create/get/delete）已完成（Ticket 3 后端）；契约 docs/API.md 已更新到 v0.3、docs/FRONTEND-DATA-CONTRACT.md 已同步
- 范围：只动 `apps/api/**` 与 `apps/web/src/lib/**`；禁止动 `apps/web/src/app/**`、`src/components/**`

## 后端（apps/api）
- `schemas.py` 新增 `MenuUpdate`：
  - `name: str | None`、`template: Template | None`、`background_image_url: str | None`、`cocktail_ids: list[int] | None`
  - 全部可选；PATCH 用 `model_dump(exclude_unset=True)` 区分「不传」与「显式传 null/[]」
- `routers/menus.py` 新增 `PATCH /api/menus/{menu_id}`：
  - 找不到菜单 → 404（detail 与现有风格一致）
  - 更新字段后 commit，返回 `MenuOut`
  - 校验由 pydantic 负责（template 非法 → 422）
- 字段严格等于 docs/API.md；不引入新字段

## 数据层（apps/web/src/lib）
- `menus.ts` 新增：
  ```ts
  export async function updateMenu(id: number, patch: Partial<MenuPayload>): Promise<Menu>
  ```
  - PATCH 请求 `/api/menus/${id}`，透传 `patch`
- `types.ts` 无需新增类型（用 `Partial<MenuPayload>`）

## 自测要求
- PATCH 更新 name / template / cocktail_ids / background_image_url（含显式传 null 清空背景图）各验证一次
- PATCH 不存在的 id → 404；非法 template → 422
- 自测输出 + 改动文件清单；不写前端、不改 docs（契约 PM 已更新）
