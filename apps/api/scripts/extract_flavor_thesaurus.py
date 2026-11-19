"""Extract flavor pairings from The Flavor Thesaurus EPUB into data/flavors.json.

Usage (from apps/api):
    python scripts/extract_flavor_thesaurus.py

Produces apps/api/data/flavors.json with 99 nodes + 1089 undirected edges.
"""
import glob
import html
import json
import re
import zipfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
EPUB_GLOB = str(REPO_ROOT / "电子书" / "The Flavor Thesaurus*.epub")
OUT_PATH = REPO_ROOT / "apps" / "api" / "data" / "flavors.json"

CATEGORY_BY_FILE = {
    "roasted.html": "Roasted",
    "meaty.html": "Meaty",
    "cheesy.html": "Cheesy",
    "earthy.html": "Earthy",
    "mustardy.html": "Mustardy",
    "sulfurous.html": "Sulfurous",
    "marine.html": "Marine",
    "brine__salt.html": "Brine & Salt",
    "green__grassy.html": "Green & Grassy",
    "spicy.html": "Spicy",
    "woodland.html": "Woodland",
    "fresh_fruity.html": "Fresh Fruity",
    "creamy_fruity.html": "Creamy Fruity",
    "citrusy.html": "Citrusy",
    "berry__bush.html": "Berry & Bush",
    "floral_fruity.html": "Floral Fruity",
}
CHAPTERS = list(CATEGORY_BY_FILE)

# English → 中文 (LLM-translated; Anise has two common translations).
NAME_ZH = {
    "Mushroom": "蘑菇",
    "Eggplant": "茄子",
    "Cumin": "孜然",
    "Beet": "甜菜",
    "Potato": "土豆",
    "Celery": "芹菜",
    "Cherry": "樱桃",
    "Watermelon": "西瓜",
    "Grape": "葡萄",
    "Rhubarb": "大黄",
    "Tomato": "番茄",
    "Strawberry": "草莓",
    "Pineapple": "菠萝",
    "Apple": "苹果",
    "Pear": "梨",
    "Goat Cheese": "山羊奶酪",
    "Washed-rind Cheese": "洗皮奶酪",
    "Blue Cheese": "蓝纹奶酪",
    "Hard Cheese": "硬质奶酪",
    "Soft Cheese": "软质奶酪",
    "Anchovy": "鳀鱼",
    "Smoked Fish": "烟熏鱼",
    "Bacon": "培根",
    "Prosciutto": "帕尔玛火腿",
    "Olive": "橄榄",
    "Rosemary": "迷迭香",
    "Sage": "鼠尾草",
    "Juniper": "杜松子",
    "Thyme": "百里香",
    "Mint": "薄荷",
    "Black Currant": "黑醋栗",
    "Blackberry": "黑莓",
    "Shellfish": "贝类",
    "White Fish": "白肉鱼",
    "Oyster": "牡蛎",
    "Caviar": "鱼子酱",
    "Oily Fish": "油性鱼",
    "Chicken": "鸡肉",
    "Pork": "猪肉",
    "Black Pudding": "血肠",
    "Liver": "肝脏",
    "Beef": "牛肉",
    "Lamb": "羊肉",
    "Carrot": "胡萝卜",
    "Butternut Squash": "冬南瓜",
    "Chestnut": "栗子",
    "Walnut": "核桃",
    "Hazelnut": "榛子",
    "Almond": "杏仁",
    "Watercress": "西洋菜",
    "Caper": "刺山柑",
    "Horseradish": "辣根",
    "Orange": "橙子",
    "Grapefruit": "葡萄柚",
    "Lime": "青柠",
    "Lemon": "柠檬",
    "Ginger": "生姜",
    "Cardamom": "小豆蔻",
    "Raspberry": "树莓",
    "Fig": "无花果",
    "Rose": "玫瑰",
    "Blueberry": "蓝莓",
    "Coriander Seed": "芫荽籽",
    "Vanilla": "香草",
    "White Chocolate": "白巧克力",
    "Banana": "香蕉",
    "Melon": "甜瓜",
    "Apricot": "杏",
    "Peach": "桃子",
    "Coconut": "椰子",
    "Mango": "芒果",
    "Basil": "罗勒",
    "Cinnamon": "肉桂",
    "Clove": "丁香",
    "Nutmeg": "肉豆蔻",
    "Parsnip": "欧防风",
    "Onion": "洋葱",
    "Garlic": "大蒜",
    "Truffle": "松露",
    "Cabbage": "卷心菜",
    "Rutabaga": "芜菁甘蓝",
    "Cauliflower": "花椰菜",
    "Broccoli": "西兰花",
    "Globe Artichoke": "洋蓟",
    "Asparagus": "芦笋",
    "Egg": "鸡蛋",
    "Chocolate": "巧克力",
    "Coffee": "咖啡",
    "Peanut": "花生",
    "Saffron": "藏红花",
    "Anise": "八角/茴香",
    "Cucumber": "黄瓜",
    "Dill": "莳萝",
    "Parsley": "欧芹",
    "Cilantro": "香菜",
    "Avocado": "牛油果",
    "Pea": "豌豆",
    "Bell Pepper": "甜椒",
    "Chili": "辣椒",
}

# Book typos / drop-cap artifacts in pairing endpoints → canonical headword.
NAME_FIX = {
    "utmeg": "Nutmeg",
    "Coridander Seed": "Coriander Seed",
}


def clean(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    return text.replace("\xa0", " ").strip()


def main() -> None:
    matches = glob.glob(EPUB_GLOB)
    if not matches:
        raise SystemExit(f"EPUB not found: {EPUB_GLOB}")
    zf = zipfile.ZipFile(matches[0])

    nodes: list[dict] = []
    for chapter in CHAPTERS:
        data = zf.read(f"OPF/{chapter}").decode("utf-8", errors="replace")
        for m in re.finditer(
            r'<span class="f_AHeadingsub1"[^>]*>(.*?)</span>', data, re.DOTALL
        ):
            name = clean(m.group(1))
            nodes.append(
                {
                    "name": name,
                    "name_zh": NAME_ZH.get(name),
                    "category": CATEGORY_BY_FILE[chapter],
                    "description": None,
                }
            )

    node_names = {n["name"] for n in nodes}

    edge_set: set[tuple[str, str]] = set()
    for chapter in CHAPTERS:
        data = zf.read(f"OPF/{chapter}").decode("utf-8", errors="replace")
        for m in re.finditer(
            r'<p class="p_Cheadword"[^>]*>(.*?)</p>', data, re.DOTALL
        ):
            spans = re.findall(
                r'<span class="f_Cheadword"[^>]*>(.*?)</span>', m.group(1), re.DOTALL
            )
            title = " ".join(clean(s) for s in spans).strip()
            parts = [p.strip() for p in title.split("&")]
            x = NAME_FIX.get(parts[0], parts[0])
            y = NAME_FIX.get("&".join(parts[1:]).strip(), "&".join(parts[1:]).strip())
            if x not in node_names or y not in node_names:
                raise SystemExit(f"Unmapped endpoint in {title!r}: {x!r} / {y!r}")
            edge_set.add(tuple(sorted([x, y])))

    edges = [
        {
            "source": a,
            "target": b,
            "strength": 1,
            "source_ref": "The Flavor Thesaurus",
            "note": None,
        }
        for a, b in sorted(edge_set)
    ]

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(
        json.dumps({"nodes": nodes, "edges": edges}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"nodes: {len(nodes)}, edges: {len(edges)} -> {OUT_PATH}")


if __name__ == "__main__":
    main()
