# Ticket 6 — 修复坐标散点快速点击丢失（P2）

- 状态：待 Claude 修复
- 发现：v0 整体验收（2026-11-17）
- 范围：只动 `apps/web/src/components/cocktails/cocktail-scatter-view.tsx`
- 禁止：不写 fetch、不动 `lib/**`、不动 `apps/api/**`

## 问题现象
坐标视图里，鼠标**快速掠过散点并立即点击**时，click 事件会丢：
- 瞬间点击：17 个点里只有 5 个能打开详情
- 正常悬停后点击（先移到点上停顿再按）：17/17 全部正常

## 根因
`cocktail-scatter-view.tsx` 里的 `orderedPoints`：
```ts
const orderedPoints = hoveredId === null ? points : [...points].sort(...)
```
hover 时会把当前 hovered 的 circle 重新排到数组最后，React 因此**移动 DOM 节点顺序**。快速点击时 mousedown/mouseup 之间元素被移动，浏览器判定目标不一致，click 不触发。

## 修复要求
1. **移除 hover 时的 DOM 重排**：不要用 `orderedPoints` 排序改变 circle 的渲染顺序，始终按原数组顺序渲染。
2. 保留现有 hover 视觉反馈：`r + 2`、`stroke` 加粗、tooltip 显示，全部不变。
3. 如果确实需要 hover 点视觉置顶：用**不移动 DOM** 的方式（例如额外的高亮覆盖 circle、或在 `pointerdown` 时处理选中），不能用重排。
4. 键盘可达性（Tab + Enter）保持现状。

## 验证要求
用真实鼠标事件逐点验证（Playwright `mouse.move` + `mouse.click` 连续调用，模拟快速点击）：
- 17 个散点应全部能打开详情（或至少从 5/17 大幅提升到接近全通过）
- 正常悬停后点击仍全部正常
- `tsc --noEmit`、`npm run lint`、`npm run visual-check` 全绿

## 交付
- 改动文件清单 + 逐点快速点击验证结果 + tsc/lint/visual-check 结果
