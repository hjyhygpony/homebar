# API 契约（v0）

- 状态：草案 v0
- 后端（Claude）必须按本契约实现；前端（Kimi）按本契约做本地 mock。
- 最终以 FastAPI 自动生成的 OpenAPI 为准，但路径、字段名、枚举值必须与本文件一致。

## 约定
- 基路径：/api
- 字段：snake_case，与 docs/SPEC-v0.md 数据模型一致
- 错误：FastAPI 默认 `{ "detail": "..." }`
- id：整数自增
- v0 列表不分页（数据量小）

## 枚举
- category: base_spirit | liqueur | syrup | fruit_juice | dairy | soda | bitters | garnish_other
- source: manual | diy
- template: minimal | retro | sketch | neon

## 材料 Ingredients

Ingredient:
{ "id": 1, "name": "白朗姆", "category": "base_spirit", "in_stock": true, "flavor_tags": ["甜","香草"] }

- GET /api/ingredients?q=&category=&in_stock= → { "items": [Ingredient] }
- POST /api/ingredients  body { name, category, in_stock, flavor_tags? } → Ingredient
- GET /api/ingredients/{id} → Ingredient
- PATCH /api/ingredients/{id} → Ingredient
- DELETE /api/ingredients/{id} → 204

## 酒 Cocktails

CocktailSummary:
{ "id":1, "name":"桂花烤奶威士忌", "sweet_sour":6, "richness":7, "alcohol_perception":5, "abv":18.0, "source":"manual", "tags":[], "base_spirits":["威士忌"], "image_url":null }

- GET /api/cocktails?q=&ingredient_id=&ingredient_filter=include|exclude&sweet_sour_min=&sweet_sour_max=&richness_min=&richness_max=&base_spirit=&source= → { "items":[CocktailSummary] }
- POST /api/cocktails → CocktailDetail
- GET /api/cocktails/{id} → CocktailDetail
- PATCH /api/cocktails/{id} → CocktailDetail
- DELETE /api/cocktails/{id} → 204

CocktailDetail = CocktailSummary + { method, glassware, garnish, steps, notes, ingredients:[RecipeIngredient] }

RecipeIngredient:
{ "ingredient_id":1, "name":"威士忌", "category":"base_spirit", "amount":45, "unit":"ml", "is_required":true, "is_garnish":false, "note":null, "in_stock":true }
注意：amount 为 null 表示定性量，unit 存描述（如“补满”）。

POST /api/cocktails body:
{ name, method?, glassware?, garnish?, steps?, sweet_sour, richness, alcohol_perception, abv, tags?, image_url?, source, notes?, ingredients:[{ ingredient_id, amount?, unit?, is_required?, is_garnish?, note? }] }

## 备货清单
- POST /api/shopping-list
  body { "cocktail_ids":[1,2], "include_optional": true }
  → { "groups":[ { "category":"base_spirit", "items":[ { "ingredient_id":1, "name":"威士忌", "is_required":true, "is_garnish":false } ] } ] }
  （只返回缺货项：in_stock=false）

## 菜单
Menu: { "id":1, "name":"周末酒单", "template":"retro", "background_image_url":null, "cocktail_ids":[1,2], "created_at":"..." }
- GET /api/menus → { "items":[Menu] }
- POST /api/menus body { name, template, background_image_url?, cocktail_ids } → Menu
- GET /api/menus/{id} → Menu
- DELETE /api/menus/{id} → 204

## 元数据
- GET /api/meta → { "categories":[...], "templates":[...], "units":[...] }