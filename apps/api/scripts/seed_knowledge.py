"""Seed knowledge_chunks from data/knowledge_chunks.json (idempotent).

Usage (from apps/api):
    python scripts/seed_knowledge.py

FTS triggers auto-populate knowledge_fts on insert.
"""
import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import SessionLocal  # noqa: E402
from app.models import KnowledgeChunk  # noqa: E402

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "knowledge_chunks.json"


async def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))

    async with SessionLocal() as session:
        existing: set[tuple[str, str, int]] = set()
        result = await session.execute(
            select(
                KnowledgeChunk.book,
                KnowledgeChunk.chapter,
                KnowledgeChunk.position,
            )
        )
        for book, chapter, position in result:
            existing.add((book, chapter, position))

        inserted = 0
        for item in data:
            key = (item["book"], item["chapter"], item["position"])
            if key in existing:
                continue
            session.add(
                KnowledgeChunk(
                    book=item["book"],
                    chapter=item["chapter"],
                    content=item["content"],
                    position=item["position"],
                )
            )
            inserted += 1

        await session.commit()
        print(f"inserted {inserted} chunks (skipped {len(data) - inserted} existing)")


if __name__ == "__main__":
    asyncio.run(main())
