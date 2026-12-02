"""本机 agent worker：领取 DIY 任务，调 Claude Code 生成结构化配方。

用法（从 apps/api）：
    python scripts/agent_worker.py --once        # 处理一个任务后退出
    python scripts/agent_worker.py --poll 3      # 每 3 秒轮询（默认）
    python scripts/agent_worker.py --base-url http://127.0.0.1:8001

依赖：claude CLI 已在 PATH 中，且已登录计费。
"""
import argparse
import json
import re
import sqlite3
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Windows 控制台默认 GBK，统一 stdout/stderr 为 UTF-8，避免特殊字符（如 ↔）打印崩溃
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

DEFAULT_BASE_URL = "http://127.0.0.1:8001"
MAX_BUDGET_USD = "0.25"
CLAUDE_TIMEOUT = 180
MAX_HISTORY_TASKS = 6  # 历史只取最近 6 条任务（约 3 轮对话），控制多轮成本

# 知识库 6 本书：动态读取失败时的兜底白名单（sources 只允许引用这些书）
KNOWLEDGE_BOOKS_FALLBACK = [
    "On Food and Cooking",
    "Cocktail Codex",
    "Liquid Intelligence",
    "The Bar Book",
    "The Flavor Bible",
    "The Flavor Thesaurus",
]

RECIPE_SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "reasoning": {"type": "string"},
        "ingredients": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "category": {"type": "string"},
                    "amount": {"type": ["number", "null"]},
                    "unit": {"type": "string"},
                    "is_required": {"type": "boolean"},
                    "is_garnish": {"type": "boolean"},
                    "note": {"type": ["string", "null"]},
                },
                "required": [
                    "name", "category", "amount", "unit",
                    "is_required", "is_garnish", "note",
                ],
            },
        },
        "steps": {"type": "string"},
        "sweet_sour": {"type": "integer"},
        "richness": {"type": "integer"},
        "alcohol_perception": {"type": "integer"},
        "abv": {"type": ["number", "null"]},
        "sources": {"type": "array", "items": {"type": "string"}},
    },
    "required": [
        "name", "reasoning", "ingredients", "steps",
        "sweet_sour", "richness", "alcohol_perception", "abv", "sources",
    ],
}

DISCUSS_SCHEMA = {
    "type": "object",
    "properties": {
        "reply": {"type": "string"},
        "suggestions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                },
                "required": ["title", "description"],
            },
        },
        "similar_cocktails": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "structure": {"type": "string"},
                    "why": {"type": "string"},
                },
                "required": ["name", "structure", "why"],
            },
        },
        "sources": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["reply", "suggestions", "similar_cocktails", "sources"],
}


class ApiClient:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")

    def request(self, method: str, path: str, body: dict | None = None) -> dict:
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(
            self.base_url + path,
            data=data,
            method=method,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"API {method} {path} -> {e.code}: {detail}")


def fetch_queued_task(api: ApiClient) -> dict | None:
    res = api.request("GET", "/api/diy/tasks?status=queued&limit=1")
    items = res.get("items", [])
    return items[0] if items else None


def patch_task(api: ApiClient, task_id: int, fields: dict) -> None:
    api.request("PATCH", f"/api/diy/tasks/{task_id}", fields)


def get_neighbors(api: ApiClient, center_node_id: int) -> list[dict]:
    res = api.request(
        "GET", f"/api/flavors/nodes/{center_node_id}/neighbors?depth=1"
    )
    nodes = res.get("nodes", [])
    # 排除中心节点本身，上限 20
    neighbors = [n for n in nodes if n["id"] != center_node_id][:20]
    return neighbors


def expand_query(api: ApiClient, query: str) -> str:
    """把查询中出现的中文风味词（name_zh）追加对应英文 name，便于命中英文书籍。

    例：「偏甜一点 焦糖」→「偏甜一点 焦糖 Caramel」。
    """
    try:
        res = api.request("GET", "/api/flavors/nodes?limit=500")
    except Exception:  # noqa: BLE001
        return query
    extras: list[str] = []
    low = query.lower()
    for n in res.get("items", []):
        zh = (n.get("name_zh") or "").strip()
        name = (n.get("name") or "").strip()
        if not zh or not name:
            continue
        if zh in query and name.lower() not in low:
            extras.append(name)
    if not extras:
        return query
    return f"{query} {' '.join(extras)}"


def _ascii_terms(text: str) -> list[str]:
    return [
        w
        for w in re.split(r"\s+", text)
        if w and w.isascii() and any(c.isalpha() for c in w)
    ]


def search_knowledge(api: ApiClient, query: str) -> list[dict]:
    """检索知识库。整句短语匹配落空时，退化为逐个英文词检索并合并去重。"""
    res = api.request("POST", "/api/knowledge/search", {"query": query, "limit": 3})
    items = res.get("items", [])
    if items:
        return items
    terms = _ascii_terms(query)
    if not terms:
        return items
    merged: list[dict] = []
    seen: set[tuple] = set()
    for term in terms:
        try:
            sub = api.request(
                "POST", "/api/knowledge/search", {"query": term, "limit": 3}
            ).get("items", [])
        except Exception:  # noqa: BLE001
            continue
        for it in sub:
            key = (it.get("book"), it.get("chapter"), (it.get("content") or "")[:80])
            if key not in seen:
                seen.add(key)
                merged.append(it)
    return merged[:3]


def get_ingredient_names(api: ApiClient) -> list[str]:
    res = api.request("GET", "/api/ingredients")
    return [item["name"] for item in res.get("items", [])]


def fetch_conversation(api: ApiClient, conversation_id: int) -> list[dict]:
    res = api.request(
        "GET", f"/api/diy/tasks?conversation_id={conversation_id}&limit=100"
    )
    return res.get("items", [])


def _truncate(text: str, limit: int) -> str:
    text = (text or "").strip()
    return text if len(text) <= limit else text[:limit] + "…"


def build_history_text(tasks: list[dict], exclude_id: int) -> str:
    """最近的对话上下文（最多 MAX_HISTORY_TASKS 条），压缩后拼接以控制多轮成本。

    discuss 仅保留 reply（截断 200 字），generate 仅保留配方名 + 材料名列表
    （截断 150 字）；不拼接完整 suggestions / similar_cocktails / sources。
    """
    eligible: list[tuple[dict, dict]] = []
    for t in tasks:
        if t.get("id") == exclude_id:
            continue
        if t.get("status") != "done" or not t.get("result_json"):
            continue
        try:
            r = json.loads(t["result_json"])
        except (json.JSONDecodeError, TypeError):
            continue
        if not isinstance(r, dict):
            continue
        eligible.append((t, r))
    eligible = eligible[-MAX_HISTORY_TASKS:]

    lines: list[str] = []
    for t, r in eligible:
        tid = t.get("id")
        lines.append(f"【轮次 {tid} · 用户】{t.get('prompt', '')}")
        if t.get("kind", "generate") == "discuss":
            lines.append(f"【轮次 {tid} · 助手】{_truncate(r.get('reply', ''), 200)}")
        else:
            names = "、".join(
                ing.get("name", "")
                for ing in (r.get("ingredients") or [])
                if isinstance(ing, dict) and ing.get("name")
            )
            summary = f"{r.get('name', '')}：{names}"
            lines.append(f"【轮次 {tid} · 助手（配方）】{_truncate(summary, 150)}")
    return "\n".join(lines)


def load_knowledge_books() -> list[str]:
    """从本地 knowledge_chunks 动态读取知识库书名；失败时回退到内置 6 本。"""
    db_path = Path(__file__).resolve().parents[1] / "homebar.db"
    try:
        con = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
        try:
            rows = con.execute(
                "SELECT DISTINCT book FROM knowledge_chunks WHERE book IS NOT NULL"
            ).fetchall()
        finally:
            con.close()
    except sqlite3.Error:
        return list(KNOWLEDGE_BOOKS_FALLBACK)
    books = [row[0] for row in rows if row[0]]
    return books or list(KNOWLEDGE_BOOKS_FALLBACK)


def _source_matches_book(source: str, books_lower: list[str]) -> bool:
    s = source.strip().lower()
    for book in books_lower:
        if s == book:
            return True
        if s.startswith(book):
            rest = s[len(book):]
            # 书名后必须是非字母数字分隔符（如「—」「/」「:」「空格」），避免前缀误匹配
            if rest and not rest[0].isalnum():
                return True
    return False


def load_flavor_names(api: ApiClient) -> tuple[list[str], list[str]]:
    """拉取风味节点名，返回 (英文名小写列表, 中文名列表)，用于校验风味搭配引用。"""
    try:
        res = api.request("GET", "/api/flavors/nodes?limit=500")
    except Exception:  # noqa: BLE001
        return [], []
    names_lower: list[str] = []
    zhs: list[str] = []
    for n in res.get("items", []):
        name = (n.get("name") or "").strip()
        zh = (n.get("name_zh") or "").strip()
        if name:
            names_lower.append(name.lower())
        if zh:
            zhs.append(zh)
    return names_lower, zhs


def _flavor_pairing_ok(
    source: str, names_lower: list[str], zhs: list[str]
) -> bool:
    """校验「风味搭配：X ↔ Y」格式，X/Y 必须是有效风味节点名（英文或中文）。"""
    s = source.strip()
    if not s.startswith("风味搭配"):
        return False
    body = s[len("风味搭配"):].lstrip("：: ").strip()
    for sep in ("——", "—"):
        if sep in body:
            body = body.split(sep, 1)[0]
    parts = [p.strip() for p in re.split(r"[↔+＋/]", body) if p.strip()]
    if len(parts) < 2:
        return False
    hits = 0
    for p in parts[:2]:
        low = p.lower()
        if any(n and n in low for n in names_lower) or any(z and z in p for z in zhs):
            hits += 1
    return hits == 2


def filter_sources(
    sources: list,
    allowed_books: list[str],
    flavor_names_lower: list[str] | None = None,
    flavor_zhs: list[str] | None = None,
) -> tuple[list[str], list[str]]:
    """按白名单过滤 sources：
    1) 知识库书名（大小写不敏感，允许「书名 — 章节」）
    2) 「风味搭配：X ↔ Y」，X/Y 必须是有效风味节点名
    """
    books_lower = [b.strip().lower() for b in allowed_books if b]
    names_lower = [n.lower() for n in (flavor_names_lower or [])]
    zhs = flavor_zhs or []
    kept: list[str] = []
    dropped: list[str] = []
    for src in sources:
        text = str(src).strip()
        if text and _source_matches_book(text, books_lower):
            kept.append(src)
        elif text and _flavor_pairing_ok(text, names_lower, zhs):
            kept.append(src)
        else:
            dropped.append(src)
    return kept, dropped


def build_prompt(
    user_prompt: str,
    neighbors: list[dict],
    rag_items: list[dict],
    existing_ingredients: list[str],
    history_text: str = "",
) -> str:
    lines = ["你是调酒师助手。根据用户想法，生成一款结构化鸡尾酒配方。", ""]
    if history_text:
        lines.append("对话历史（供参考，最终以用户最新想法为准）：")
        lines.append(history_text)
        lines.append("")
    lines.append(f"用户想法：{user_prompt}")
    lines.append("")
    if neighbors:
        lines.append("风味起点相邻风味（供风味搭配参考）：")
        for n in neighbors:
            zh = n.get("name_zh") or n.get("name")
            lines.append(f"- {zh}（{n.get('name')}）")
        lines.append("")
    if existing_ingredients:
        lines.append("现有材料名（优先复用，避免重复造英文名）：")
        lines.append("、".join(existing_ingredients))
        lines.append("")
    if rag_items:
        lines.append("参考书籍片段：")
        for it in rag_items:
            lines.append(f"- 【{it.get('book')} / {it.get('chapter')}】{it.get('content')}")
        lines.append("")
    lines += [
        "要求：",
        "- name（配方名）用中文（如「秋日烟熏蜂蜜酸」）",
        "- ingredients[].name（材料名）用中文；优先复用上面列出的现有材料名",
        "- steps / reasoning 用中文",
        "- sources 保留英文书名/章节原文",
        "- sources 必须引用上面「参考书籍片段」中的 book/chapter，或写成「风味搭配：<英文名> ↔ <英文名>」（两个都必须是上面相邻风味里的英文名）；不得编造书名或章节",
        "- category 取以下之一：base_spirit / liqueur / syrup / fruit_juice / dairy / soda / bitters / garnish_other",
        "- sweet_sour / richness / alcohol_perception 为 0-10 整数，abv 为百分比数值或 null",
        "- amount 为 null 表示定性量，此时 unit 写描述（如「适量」「补满」）",
        "- 只输出符合 schema 的 JSON，不要额外解释",
    ]
    return "\n".join(lines)


def build_discuss_prompt(
    user_prompt: str,
    history_text: str,
    neighbors: list[dict],
    rag_items: list[dict],
) -> str:
    lines = [
        "你是调酒师助手。用户想调一杯酒，正在和你讨论。请基于上下文给出讨论回复，不要直接给出完整配方。",
        "",
    ]
    if history_text:
        lines.append("对话历史：")
        lines.append(history_text)
        lines.append("")
    lines.append(f"用户本轮消息：{user_prompt}")
    lines.append("")
    if neighbors:
        lines.append("参考风味（相邻风味搭配）：")
        for n in neighbors:
            zh = n.get("name_zh") or n.get("name")
            lines.append(f"- {zh}（{n.get('name')}）")
        lines.append("")
    if rag_items:
        lines.append("参考书籍片段：")
        for it in rag_items:
            lines.append(f"- 【{it.get('book')} / {it.get('chapter')}】{it.get('content')}")
        lines.append("")
    lines += [
        "要求：",
        "- reply：用中文讲清楚「这些风味为什么搭」的搭配思路，可回应用户的问题；不要直接写出完整配方",
        "- suggestions：给出 2-3 个方向建议，每个含 title（中文短标题，如「烟熏蜂蜜酸」）与 description（中文一两句说明）",
        "- similar_cocktails：列出 1-3 个结构类似的经典鸡尾酒，name 用英文经典酒名（如 Whiskey Sour），structure 用中文说明结构（如「类似 Whiskey Sour 的酸酒结构」），why 用中文说明为什么类似",
        "- sources：引用上面「参考书籍片段」的 book/chapter，或「风味搭配：<英文名> ↔ <英文名>」（两个都必须是参考风味里的英文名）；不得编造书名",
        "- 只输出符合 schema 的 JSON，不要额外解释",
    ]
    return "\n".join(lines)


def call_claude(prompt: str, schema: dict) -> tuple[dict, float | None]:
    cmd = [
        "claude", "-p", prompt,
        "--output-format", "json",
        "--json-schema", json.dumps(schema),
        "--bare",
        "--tools", "",
        "--model", "sonnet",
        "--no-session-persistence",
        "--max-budget-usd", MAX_BUDGET_USD,
    ]
    proc = None
    for attempt in range(2):
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            stdin=subprocess.DEVNULL,
            timeout=CLAUDE_TIMEOUT,
        )
        if proc.returncode == 0:
            break
        # 偶发 transient 失败（empty stderr 的非零退出）重试一次
        if attempt == 0:
            time.sleep(2)
    if proc is None or proc.returncode != 0:
        rc = proc.returncode if proc else "?"
        detail = (proc.stderr or proc.stdout or "").strip()[:500] if proc else ""
        raise RuntimeError(f"claude 调用失败(rc={rc}): {detail}")
    try:
        out = json.loads(proc.stdout)
    except json.JSONDecodeError:
        raise RuntimeError(f"claude 输出不是合法 JSON: {proc.stdout[:300]}")
    cost = out.get("total_cost_usd")
    recipe = out.get("structured_output")
    if recipe is None:
        result = out.get("result")
        recipe = json.loads(result) if isinstance(result, str) else result
    if not isinstance(recipe, dict):
        raise RuntimeError("claude 未返回结构化配方")
    return recipe, cost


def process_task(api: ApiClient, task: dict) -> None:
    task_id = task["id"]
    kind = task.get("kind", "generate")
    attempts = int(task.get("attempts", 0)) + 1
    patch_task(api, task_id, {"status": "running", "attempts": attempts})
    print(f"[task {task_id}] running ({kind}, attempt {attempts})")

    try:
        neighbors: list[dict] = []
        center = task.get("center_node_id")
        if center:
            neighbors = get_neighbors(api, center)

        history_text = ""
        conversation_id = task.get("conversation_id")
        if conversation_id is not None:
            try:
                hist = fetch_conversation(api, conversation_id)
                history_text = build_history_text(hist, task_id)
            except Exception as he:  # noqa: BLE001
                print(f"[task {task_id}] 拉取对话历史失败: {he}")

        rag_items = search_knowledge(api, expand_query(api, task.get("prompt", "")))

        if kind == "discuss":
            prompt = build_discuss_prompt(
                task.get("prompt", ""), history_text, neighbors, rag_items
            )
            result, cost = call_claude(prompt, DISCUSS_SCHEMA)
        else:
            existing_ingredients = get_ingredient_names(api)
            prompt = build_prompt(
                task.get("prompt", ""),
                neighbors,
                rag_items,
                existing_ingredients,
                history_text,
            )
            result, cost = call_claude(prompt, RECIPE_SCHEMA)

        raw_sources = result.get("sources")
        if not isinstance(raw_sources, list):
            raw_sources = []
        names_lower, zhs = load_flavor_names(api)
        kept, dropped = filter_sources(
            raw_sources, load_knowledge_books(), names_lower, zhs
        )
        if dropped:
            print(f"[task {task_id}] 过滤非知识库来源 {len(dropped)} 条: {dropped}")
        result["sources"] = kept

        patch_task(
            api,
            task_id,
            {
                "status": "done",
                "result_json": json.dumps(result, ensure_ascii=False),
                "cost_usd": cost,
                "attempts": attempts,
            },
        )
        print(f"[task {task_id}] done ({kind}, cost ${cost})")
    except Exception as exc:  # noqa: BLE001
        patch_task(
            api,
            task_id,
            {"status": "failed", "error": str(exc)[:2000], "attempts": attempts},
        )
        print(f"[task {task_id}] failed: {exc}")


def main() -> None:
    parser = argparse.ArgumentParser(description="DIY agent worker")
    parser.add_argument("--once", action="store_true", help="处理一个任务后退出")
    parser.add_argument("--poll", type=float, default=3.0, help="轮询间隔秒（默认 3）")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL, help="API 地址")
    args = parser.parse_args()

    api = ApiClient(args.base_url)
    print(f"worker 启动，API={args.base_url}，once={args.once}，poll={args.poll}s")

    while True:
        try:
            task = fetch_queued_task(api)
        except Exception as exc:  # noqa: BLE001
            print(f"拉取任务失败: {exc}")
            task = None

        if task is None:
            if args.once:
                print("无待处理任务，退出")
                return
            time.sleep(args.poll)
            continue

        process_task(api, task)
        if args.once:
            return


if __name__ == "__main__":
    main()
