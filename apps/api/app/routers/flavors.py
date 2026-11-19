from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import FlavorEdge, FlavorNode
from ..schemas import FlavorNeighbors, FlavorNodeList, FlavorNodeOut

router = APIRouter(prefix="/flavors", tags=["flavors"])


@router.get("/nodes", response_model=FlavorNodeList)
async def list_flavor_nodes(
    q: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(FlavorNode)
    if q:
        stmt = stmt.where(FlavorNode.name.ilike(f"%{q}%"))
    if category is not None:
        stmt = stmt.where(FlavorNode.category == category)
    stmt = stmt.order_by(FlavorNode.id)
    result = await db.execute(stmt)
    return {"items": result.scalars().all()}


@router.get("/nodes/{node_id}", response_model=FlavorNodeOut)
async def get_flavor_node(node_id: int, db: AsyncSession = Depends(get_db)):
    node = await db.get(FlavorNode, node_id)
    if node is None:
        raise HTTPException(status_code=404, detail="风味节点不存在")
    return node


@router.get("/nodes/{node_id}/neighbors", response_model=FlavorNeighbors)
async def get_flavor_neighbors(
    node_id: int,
    depth: int = Query(default=1, ge=1, le=2),
    db: AsyncSession = Depends(get_db),
):
    center = await db.get(FlavorNode, node_id)
    if center is None:
        raise HTTPException(status_code=404, detail="风味节点不存在")

    node_ids: set[int] = {node_id}
    frontier: set[int] = {node_id}
    edge_by_id: dict[int, FlavorEdge] = {}

    for _ in range(depth):
        if not frontier:
            break
        stmt = select(FlavorEdge).where(
            or_(
                FlavorEdge.source_id.in_(frontier),
                FlavorEdge.target_id.in_(frontier),
            )
        )
        batch = (await db.execute(stmt)).scalars().all()
        next_frontier: set[int] = set()
        for edge in batch:
            edge_by_id[edge.id] = edge
            next_frontier.add(edge.source_id)
            next_frontier.add(edge.target_id)
        frontier = next_frontier - node_ids
        node_ids |= next_frontier

    nodes = (
        await db.execute(select(FlavorNode).where(FlavorNode.id.in_(node_ids)))
    ).scalars().all()
    nodes = sorted(nodes, key=lambda n: n.id)
    edges = sorted(edge_by_id.values(), key=lambda e: e.id)
    return {"nodes": nodes, "edges": edges}
