"""Seed flavor_nodes and flavor_edges from data/flavors.json (idempotent).

Usage (from apps/api):
    python scripts/seed_flavors.py
"""
import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import SessionLocal  # noqa: E402
from app.models import FlavorEdge, FlavorNode  # noqa: E402

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "flavors.json"


async def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))

    async with SessionLocal() as session:
        name_to_id: dict[str, int] = {}
        for item in data["nodes"]:
            node = await session.scalar(
                select(FlavorNode).where(FlavorNode.name == item["name"])
            )
            if node is None:
                node = FlavorNode(
                    name=item["name"],
                    name_zh=item.get("name_zh"),
                    category=item.get("category"),
                    description=item.get("description"),
                )
                session.add(node)
                await session.flush()
            name_to_id[item["name"]] = node.id

        for item in data["edges"]:
            sid = name_to_id[item["source"]]
            tid = name_to_id[item["target"]]
            source_id, target_id = (sid, tid) if sid < tid else (tid, sid)
            exists = await session.scalar(
                select(FlavorEdge).where(
                    FlavorEdge.source_id == source_id,
                    FlavorEdge.target_id == target_id,
                )
            )
            if exists is None:
                session.add(
                    FlavorEdge(
                        source_id=source_id,
                        target_id=target_id,
                        strength=item.get("strength", 1),
                        source_ref=item.get("source_ref", "The Flavor Thesaurus"),
                        note=item.get("note"),
                    )
                )

        await session.commit()


if __name__ == "__main__":
    asyncio.run(main())
