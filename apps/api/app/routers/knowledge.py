from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import FlavorNode
from ..schemas import KnowledgeSearchRequest, KnowledgeSearchResponse

router = APIRouter(prefix="/knowledge", tags=["knowledge"])


def to_fts_query(term: str) -> str:
    return '"' + term.replace('"', '""') + '"'


@router.post("/search", response_model=KnowledgeSearchResponse)
async def search_knowledge(
    payload: KnowledgeSearchRequest, db: AsyncSession = Depends(get_db)
):
    query = payload.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="查询不能为空")

    search_term = query
    node = await db.scalar(select(FlavorNode).where(FlavorNode.name_zh == query))
    if node is not None:
        search_term = node.name

    fts_query = to_fts_query(search_term)
    try:
        result = await db.execute(
            text(
                """
                SELECT book, chapter, content, -bm25(knowledge_fts) AS score
                FROM knowledge_fts
                WHERE knowledge_fts MATCH :q
                ORDER BY bm25(knowledge_fts)
                LIMIT :limit
                """
            ),
            {"q": fts_query, "limit": payload.limit},
        )
    except Exception:
        return {"items": []}

    items = [
        {
            "book": row.book,
            "chapter": row.chapter,
            "content": row.content,
            "score": round(float(row.score), 2),
        }
        for row in result
    ]
    return {"items": items}
