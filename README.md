# Homebar

个人鸡尾酒管理应用：管理材料库存、维护酒单配方、按坐标维度浏览与筛选，并生成备货清单和可导出的酒单海报。

前后端分离，单用户起步，后续可扩展多用户与 AI 能力。

## 功能

- **材料管理**：8 类材料分类、库存开关、搜索与筛选、增删改查
- **酒单**：配方 CRUD、材料明细（数值量 / 定性量）、等比例缩放、缺料材料置灰、关键材料摘要
- **查询与坐标视图**：名字 / 基酒 / 材料（含·不含）/ 甜酸·浓郁区间筛选；4 维坐标散点（甜酸 / 浓郁 / 酒精感 / ABV）
- **备货清单**：选酒 → 汇总缺货材料 → 按分类分组 → 复制文本 / 导出 PNG
- **菜单渲染**：4 套模板（极简 / 复古 / 手绘 / 夜店霓虹）、背景图 + 滤镜、实时预览、导出 PNG（竖版 1080×1920 / 方形 1080×1080）

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Next.js 16 (App Router)、React 19、TypeScript、Tailwind CSS 4、shadcn/ui |
| 后端 | FastAPI、SQLAlchemy 2 (async)、Alembic、Pydantic |
| 数据库 | SQLite（v0，单用户）；后续可切 PostgreSQL |
| 质量 | Playwright + axe-core（视觉/无障碍）、ESLint、TypeScript |

## 快速开始

### 环境要求

- Node.js 20+
- Python 3.13+
- npm

### 后端

```bash
cd apps/api
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python seed.py
uvicorn app.main:app --reload --port 8001
```

API 文档：http://localhost:8001/docs

### 前端

```bash
cd apps/web
npm install
cp .env.example .env.local
npm run dev
```

打开 http://localhost:3000

## 环境变量

| 文件 | 变量 | 说明 |
|---|---|---|
| `apps/web/.env.example` | `NEXT_PUBLIC_API_BASE_URL` | 后端 API 地址，默认 `http://localhost:8001` |
| `apps/api/.env.example` | `DATABASE_URL` | 数据库连接串，默认 SQLite |

## 目录结构

```
.
├── apps
│   ├── api            # FastAPI 后端
│   │   ├── app        # 应用代码（models / schemas / routers）
│   │   ├── alembic    # 数据库迁移
│   │   └── seed.py    # 种子数据
│   └── web            # Next.js 前端
│       ├── src/app    # 路由页面
│       ├── src/components  # UI 与业务组件
│       ├── src/lib    # 数据层（fetch / 类型）
│       └── scripts    # 视觉/无障碍检查
└── docs               # SPEC / API 契约 / 术语表 / 视觉 QA
```

## 开发命令

```bash
# 前端
cd apps/web
npm run dev
npm run lint
npx tsc --noEmit
npm run visual-check   # 路由 / 控制台 / 溢出 / axe 检查

# 后端
cd apps/api
uvicorn app.main:app --reload --port 8001
alembic upgrade head
python seed.py
```

## 数据模型（简述）

- `Ingredient`：材料、分类、库存状态、风味标签
- `Cocktail`：酒名、甜酸 / 浓郁 / 酒精感 / ABV、可选做法/杯型/装饰/步骤
- `RecipeIngredient`：酒与材料的多对多关系，支持数值量、定性量、必需 / 装饰 / 可选
- `Menu`：菜单名、模板、背景图、有序的 `cocktail_ids`

契约以 [`docs/API.md`](docs/API.md) 为准。

## 路线图

完整产品路线见 [docs/ROADMAP.md](docs/ROADMAP.md)。

- **v0（已完成）**：材料 / 酒单 / 查询 / 坐标视图 / 备货清单 / 菜单渲染与导出
- **v1（进行中）**：材料 ABV 自动计算、风味图谱、RAG 知识库、AI 对话、self-hosted runner
- **v1.5**：Docker 一键部署、在线 Demo、云端 API 模式、多用户
- **v2**：坐标拼贴画、制作动画、AI 菜单重绘、配方拍照录入、PDF 导出

## License

待定（建议 MIT）。
