"""Extract text from 6 EPUB books into data/knowledge_chunks.json.

Usage (from apps/api):
    python scripts/extract_books.py

Reads 电子书/*.epub, extracts paragraph/heading text (filtering front/back
matter + page-number noise), chunks to ~500-1000 chars, and writes
apps/api/data/knowledge_chunks.json (gitignored).
"""
import glob
import html
import json
import re
import zipfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
EPUB_DIR = REPO_ROOT / "电子书"
OUT_PATH = REPO_ROOT / "apps" / "api" / "data" / "knowledge_chunks.json"

# (glob pattern, display book name)
BOOKS = [
    ("Cocktail Codex*.epub", "Cocktail Codex"),
    ("Liquid Intelligence*.epub", "Liquid Intelligence"),
    ("The Bar Book*.epub", "The Bar Book"),
    ("The Flavor Bible*.epub", "The Flavor Bible"),
    ("The Flavor Thesaurus*.epub", "The Flavor Thesaurus"),
    ("[The Science*.epub", "On Food and Cooking"),
]

FRONT_MATTER = re.compile(
    r"(cover|title_page|imprint|copyright|contents|toc|index|bibliograph|"
    r"colophon|about_the_author|a_note_on_the_author|dedicat|"
    r"(?:^|[-_])ack|_fm|further|(?:^|[-_])ata|bm\d+)",
    re.IGNORECASE,
)

BLOCK_RE = re.compile(
    r"<(p|h[1-6]|li|blockquote|td|figcaption|dd|dt)[^>]*>(.*?)</\1>",
    re.DOTALL | re.IGNORECASE,
)

PAGE_NUM = re.compile(r"^\d{1,4}$")

CHUNK_MIN = 500
CHUNK_MAX = 1000


def clean(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    text = text.replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def is_noise(text: str) -> bool:
    if not text or len(text) < 3:
        return True
    if PAGE_NUM.match(text):
        return True
    if text.startswith("Copyright") or "©" in text[:50]:
        return True
    return False


def chunk_blocks(blocks: list[str]) -> list[str]:
    chunks: list[str] = []
    current = ""
    for text in blocks:
        if not current:
            current = text
        elif len(current) + 1 + len(text) <= CHUNK_MAX:
            current += " " + text
        else:
            chunks.append(current)
            current = text
    if current:
        chunks.append(current)
    return chunks


def extract_book(epub_path: str, book_name: str) -> list[dict]:
    chunks: list[dict] = []
    zf = zipfile.ZipFile(epub_path)
    html_files = [n for n in zf.namelist() if n.lower().endswith((".html", ".htm", ".xhtml"))]

    for file in html_files:
        basename = file.rsplit("/", 1)[-1]
        if FRONT_MATTER.search(basename):
            continue

        data = zf.read(file).decode("utf-8", errors="replace")
        blocks: list[tuple[str, str]] = []
        for m in BLOCK_RE.finditer(data):
            text = clean(m.group(2))
            if not is_noise(text):
                blocks.append((m.group(1).lower(), text))

        if not blocks:
            continue

        # chapter = first meaningful heading, else file basename
        chapter = basename.rsplit(".", 1)[0]
        for tag, text in blocks:
            if tag in ("h1", "h2", "h3"):
                chapter = text
                break

        content_blocks = [text for _, text in blocks]
        for chunk in chunk_blocks(content_blocks):
            chunks.append(
                {
                    "book": book_name,
                    "chapter": chapter,
                    "content": chunk,
                    "position": 0,  # patched below per (book, chapter)
                }
            )

    return chunks


def main() -> None:
    all_chunks: list[dict] = []
    for pattern, book_name in BOOKS:
        matches = sorted(glob.glob(str(EPUB_DIR / pattern)))
        if not matches:
            raise SystemExit(f"EPUB not found: {pattern}")
        book_chunks = extract_book(matches[0], book_name)
        all_chunks.extend(book_chunks)
        print(f"{book_name}: {len(book_chunks)} chunks")

    # assign per-(book, chapter) positions in deterministic order
    from collections import Counter

    counter: Counter[tuple[str, str]] = Counter()
    for item in all_chunks:
        key = (item["book"], item["chapter"])
        item["position"] = counter[key]
        counter[key] += 1

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(
        json.dumps(all_chunks, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"\ntotal chunks: {len(all_chunks)} -> {OUT_PATH}")


if __name__ == "__main__":
    main()
