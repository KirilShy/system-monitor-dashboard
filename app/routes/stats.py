from fastapi import APIRouter, Query
from app.services.system_stats import get_stats, get_processes

router = APIRouter(tags=["Stats"])


@router.get("/stats", summary="Current system metrics")
async def stats():
    return get_stats()


@router.get("/processes", summary="Top processes by CPU usage")
async def processes(limit: int = Query(default=12, ge=1, le=50)):
    return {"processes": get_processes(limit=limit)}
