# Ticket v1-c — DIY 风味扩散图（前端）

- 状态：待 Claude 实现
- 范围：`apps/web/src/**`、`docs/FRONTEND-DATA-CONTRACT.md`（如需）
- 前置：v1-b 已完成（99 节点 / 1089 边，API 已就绪）
- 本票只做「风味扩散图 + 节点详情」；AI 对话与配方生成放 v1-e

## 数据层

- 新增 `src/lib/flavors.ts`：
  - `listFlavorNodes(params?: { q?: string; category?: string })`
  - `getFlavorNode(id: number)`
  - `getFlavorNeighbors(id: number, depth?: 1 | 2)`
- `types.ts` 增加：`FlavorNode`、`FlavorEdge`、`FlavorNeighbors`
- 字段严格等于 `docs/API.md`（v1-b 已定义）

## 页面 `/diy`

### 1. 起点选择
- 搜索框（按 `name` / `name_zh` 模糊搜索）
- 或从节点列表选择（可按 category 分组/筛选）
- 选中后调用 `getFlavorNeighbors(id, 1)` 渲染扩散图

### 2. 扩散图（React Flow v11）
- 依赖已存在：`reactflow@^11`，用 `import ReactFlow, { Background, Controls } from "reactflow"` + `import "reactflow/dist/style.css"`
- 布局：径向布局（中心节点居中，邻居环绕），手动计算坐标，不新增依赖
- 节点显示：**中文名（主）** + 英文名（次）+ category 颜色
- 边：连线；`strength` 可映射粗细/透明度（可选）
- 点击邻居节点：
  - 展开它的 depth=1 邻居并**合并**进当前图（节点/边去重）
  - 或切换为以它为中心重新扩散（二选一，实现简单者优先）
- 画布可拖拽/缩放（React Flow 自带）

### 3. 节点详情面板
- 点击节点后显示：中文名、英文名、category、邻居数量、可选的来源说明
- 预留「和 AI 讨论」按钮位置（本票禁用/占位，v1-e 接）

### 4. 状态
- 加载态、空态（搜索无结果）、错误态（API 失败）
- 响应式：桌面 1440 与手机 390 都正常

## 视觉 + L1 自检（强制）

- 遵守 `docs/VISUAL-QA.md`
- 截图：`v1c/` 目录下：初始页、扩散图、节点详情、手机视图
- `tsc --noEmit`、`npm run lint`、`npm run visual-check` 全绿

## 验收

- 搜索/选择风味 → 扩散图正确渲染（中心 + 邻居）
- 点击节点 → 展开/深入正确，无重复节点、无重复边
- 节点详情显示中文名/英文名/category/邻居数
- 桌面与手机均可用
- 未写 fetch（走 `src/lib/flavors.ts`）

## 交付

- 改动文件清单 + 截图 + L1 自检报告
- tsc/lint/visual-check 结果
