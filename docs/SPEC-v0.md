# Homebar v0 规格说明（SPEC）

- 状态：草案 v0
- 日期：2026-08-28
- 维护：Codex（PM）

## 1. 目标
做一个个人鸡尾酒管理 Web 应用。第一版先单用户跑通核心价值：管材料与库存、管酒单（配方库 + 坐标视图 + 查询 + 备货清单 + 菜单渲染），并为 v1 的 DIY/RAG 留好数据基础。

## 2. 范围

### v0 做
- 材料模块：分类、CRUD、in_stock、搜索筛选
- 酒单模块：酒 CRUD、材料明细、等比例缩放、缺料变暗、坐标视图（一期散点）、查询（名字/材料/坐标区间/基酒）
- 备货清单：选酒 → 按分类汇总缺货；一键复制纯文本 + 导出图片
- 菜单渲染：选酒 + 模板 + 可选背景图滤镜 → 导出 PNG
- 数据种子：录入《小调一下.docx》配方

### v0 不做（进 backlog）
- DIY RAG、风味图谱（v1）
- 多用户 / 登录（v1.5）
- 坐标拼贴画、制作动画（v2）
- AI 图片重绘（v2）
- 手机 App（先做响应式网页）

## 3. 分工
- Codex：PM，维护本 spec + 术语表 + ADR，拆 ticket，验收，合并
- Claude：全栈实现（apps/api 后端 + apps/web 前端与数据层）
- Kimi：已停用（v0 验收后评估：前端成本/速度不划算，前端统一交 Claude）

## 4. 数据模型

实体与关系：

- Ingredient（材料）
  - id, name, category(enum), in_stock(bool), flavor_tags(string[])
- Cocktail（酒）
  - id, name, method(可选), glassware(可选), garnish(可选), steps(可选文本)
  - sweet_sour(0-10), richness(0-10), alcohol_perception(0-10), abv(百分比数值)
  - tags, image_url, source(manual|diy), notes, created_at, updated_at
- RecipeIngredient（配方材料，多对多中间表）
  - id, cocktail_id(FK), ingredient_id(FK)
  - amount(decimal 可空), unit(text), is_required(bool 默认 true), is_garnish(bool), note(text), position(int)
  - amount 为空 ⇒ 定性量，不参与缩放
  - is_required=false 或 is_garnish=true ⇒ 不影响“可制作”
- Menu（菜单渲染任务）
  - id, name, template(enum), background_image_url(可空), created_at
- MenuCocktail（菜单-酒 有序关系）
  - id, menu_id(FK), cocktail_id(FK), position(int)
- FlavorNode / FlavorEdge：v1 引入，v0 不建

分类枚举：
基酒 / 利口酒 / 糖浆·酱 / 水果·果汁 / 奶·乳品 / 气泡水·软饮 / 苦精 / 装饰·其他

坐标维度（每杯酒 4 个值）：
- sweet_sour 0-10（0=极酸，5=平衡，10=极甜）
- richness 0-10（0=极清爽，10=极浓郁）
- alcohol_perception 0-10（0=喝不出，10=很冲；与 ABV 独立）
- abv 百分比数值（v0 手动填，v1 可由材料加权自动算）

## 5. 功能规格

### 5.1 材料模块
- 分类下拉 / 筛选
- 增删改查
- in_stock 开关
- 名称搜索
- 字段：name, category, in_stock, flavor_tags（无别名/备注）

### 5.2 酒单模块

#### 5.2.1 酒的库
- CRUD；详情含材料明细（每行：材料名 + 数量 + 单位 + 装饰/可选标记）
- 等比例缩放：倍数滑杆/输入（0.5/1/1.5/2…），数值量乘倍数，定性量不变并提示“按口味”
- 缺料变暗：in_stock=false 的材料行置灰（仅该行）
- 详情可选字段：method / glassware / garnish / steps（要加才加，可空）

#### 5.2.2 坐标视图
- v0 散点图：默认 X=sweet_sour, Y=richness
- 颜色 = alcohol_perception，点大小 = abv（hover 显示数值）
- 坐标轴可切换（从 4 维任选 2 个作 X/Y）
- v2 升级为拼贴画卡片

#### 5.2.3 查询
- 名字模糊搜索
- 按材料筛选（含 / 不含某材料）
- 坐标区间筛选
- 按基酒筛选（自动推导：配方中 category=基酒 的材料；无基酒 ⇒ “无酒精”）

### 5.3 备货清单
- 选若干酒 → 汇总所有材料（可选排除装饰/可选）
- 减去 in_stock=true ⇒ 缺货清单
- 按分类分组展示
- 导出：一键复制纯文本 + 导出图片

### 5.4 菜单渲染
- 选若干酒（有序）+ 选模板（极简/复古/手绘/夜店霓虹）+ 可选上传背景图
- 模板与数据分离；背景图应用滤镜/色罩（黑白/暖调/胶片/低饱和等）
- 导出 PNG：竖版 1080×1920、方形 1:1；PDF 后置

## 6. 验收标准（v0）
- 能完整录入、编辑、删除一个材料和一杯酒
- 缩放倍数正确作用到所有数值量，定性量不变化
- 缺料材料行变暗；“可制作”逻辑只按必需材料（后期接入）
- 坐标视图能按 4 维中的任意 2 维绘图
- 按基酒筛选自动归类正确（含“无酒精”）
- 备货清单能复制文本 + 导出图片
- 菜单能选模板 + 背景图并导出 PNG

## 7. Backlog
- v1：DIY（风味图谱 + RAG 对话 + 生成配方入库）；材料加 abv 字段以自动算酒精度
- v1.5：多用户 / 登录
- v2：坐标拼贴画、制作动画、AI 图片重绘、PDF 导出
- 持续：手机端（响应式先行）

## 8. 数据种子
- 将《小调一下.docx》配方录入为种子数据，重点覆盖：定性量、多基酒、无酒精/低酒精、装饰材料缺料场景。