# Ticket 4b — 菜单导出 PNG（4 套模板 canvas 渲染）

- 状态：待 Kimi 实现（纯前端）
- 前置：Ticket 4a 已完成（菜单库 + 编辑器 + 4 套模板预览，commit 8526ed5）
- 服务：后端 :8001、前端 :3000 已跑
- 范围：只动 `apps/web/src/app/menus/**`、`apps/web/src/components/**`
- 禁止：不写 fetch、不动 `apps/web/src/lib/**`、不动 `apps/api/**`

## 目标
在 4a 的菜单预览基础上，加「导出 PNG」：把菜单按 4 套模板渲染成 PNG 并下载，内容与预览一致。

## 实现要求
- 用**原生 canvas** 绘制（复用 4a 的模板视觉规则与 `menu-background.ts` 的滤镜烘焙），不要引入 html-to-image / html2canvas（4a 模板用了 text-shadow / box-shadow / 渐变，这些库支持不完整，会导致导出与预览不一致）
- 背景图 + 滤镜：`ctx.filter` 与 CSS filter 同语法，合成进导出图
- 4 套模板（minimal / retro / sketch / neon）都要能导出，视觉与 4a 预览一致

## 功能
1. 导出入口：
   - 编辑器预览区 + 查看已有菜单时，放「导出 PNG」按钮
2. 尺寸选择：
   - 竖版 1080×1920
   - 方形 1080×1080
3. 下载：
   - `canvas.toBlob` → 下载，文件名含菜单名 + 尺寸（如 `周末小聚_1080x1920.png`）
4. 内容：菜单名 + 每杯酒（name + 各模板按需展示的 ABV/基酒/关键材料）+ 背景图/滤镜，与 4a 预览一致

## 视觉 + L1 自检（强制）
- 导出的是最终 PNG 文件，直接核对 PNG 内容（不是截图预览）
- 4 套模板 × 2 尺寸都要验证；背景图 + 滤镜合成验证
- 导出的 PNG 放 apps/web/screenshots/ 或单独 export/ 目录，并列出文件名
- 遵守 docs/VISUAL-QA.md

## 交付
- 改动文件清单 + 导出 PNG 样例文件清单 + L1 自检报告
- `tsc --noEmit` 与 `npm run lint` 全绿

## 验收标准
- 4 套模板导出 PNG 内容与 4a 预览一致
- 竖版 1080×1920 与方形 1080×1080 尺寸正确
- 背景图 + 滤镜正确合成进 PNG
- 未写 fetch，未改 lib/** 与 apps/api/**
- tsc + lint 0 error
