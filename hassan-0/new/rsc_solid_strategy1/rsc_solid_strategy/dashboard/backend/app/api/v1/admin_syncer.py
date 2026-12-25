from __future__ import annotations

from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
import time
import threading
import asyncio

from app.core.auth import get_current_user, require_permission
from app.database.models import User, CandleSyncerConfig
from app.database.session import get_db

router = APIRouter(prefix="/admin/syncer", tags=["Admin Syncer"])

class ToggleRequest(BaseModel):
    id: int
    is_active: bool

class ConfigureRequest(BaseModel):
    id: int
    sync_interval_mins: int
    market_types: List[str]
    timeframes: List[str]
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    symbols_mode: str
    custom_symbols: List[str]

class RunRequest(BaseModel):
    id: int

@router.get("/")
async def list_syncers(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    """List all candle syncer configurations."""
    result = await db.execute(
        select(CandleSyncerConfig).order_by(CandleSyncerConfig.exchange.asc())
    )
    return result.scalars().all()

@router.post("/toggle")
async def toggle_syncer(
    req: ToggleRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_modify_settings")),
):
    """Enable or disable a specific syncer scheduler."""
    syncer = await db.get(CandleSyncerConfig, req.id)
    if not syncer:
        raise HTTPException(status_code=404, detail="Syncer config not found")
    syncer.is_active = req.is_active
    await db.commit()
    return {"status": "ok", "id": syncer.id, "is_active": syncer.is_active}

@router.post("/configure")
async def configure_syncer(
    req: ConfigureRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_modify_settings")),
):
    """Configure synchronization parameters for an exchange syncer."""
    syncer = await db.get(CandleSyncerConfig, req.id)
    if not syncer:
        raise HTTPException(status_code=404, detail="Syncer config not found")
    if req.sync_interval_mins < 1 or req.sync_interval_mins > 1440:
        raise HTTPException(status_code=400, detail="Interval must be between 1 and 1440 minutes")
    
    if req.symbols_mode not in ("all", "custom"):
        raise HTTPException(status_code=400, detail="symbols_mode must be 'all' or 'custom'")

    syncer.sync_interval_mins = req.sync_interval_mins
    syncer.market_types = [m.lower().strip() for m in req.market_types]
    syncer.timeframes = [t.strip() for t in req.timeframes]
    syncer.date_from = req.date_from.strip() if req.date_from else None
    syncer.date_to = req.date_to.strip() if req.date_to else None
    syncer.symbols_mode = req.symbols_mode
    syncer.custom_symbols = [s.upper().strip() for s in req.custom_symbols if s.strip()]
    
    await db.commit()
    return {"status": "ok", "id": syncer.id}

class ActionRequest(BaseModel):
    id: int

@router.post("/run")
async def run_syncer_now(
    req: RunRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_modify_settings")),
):
    """Manually trigger background sync immediately."""
    syncer = await db.get(CandleSyncerConfig, req.id)
    if not syncer:
        raise HTTPException(status_code=404, detail="Syncer config not found")
    
    syncer.progress_info = {**(syncer.progress_info or {}), "status": "pending_manual"}
    await db.commit()
    return {"status": "ok", "id": syncer.id}

@router.post("/pause")
async def pause_syncer(
    req: ActionRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_modify_settings")),
):
    """Pause an active synchronization run."""
    syncer = await db.get(CandleSyncerConfig, req.id)
    if not syncer:
        raise HTTPException(status_code=404, detail="Syncer config not found")
    prog = dict(syncer.progress_info or {})
    prog["status"] = "paused"
    syncer.progress_info = prog
    await db.commit()
    return {"status": "ok", "id": syncer.id}

@router.post("/resume")
async def resume_syncer(
    req: ActionRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_modify_settings")),
):
    """Resume a paused synchronization run or force restart sync."""
    syncer = await db.get(CandleSyncerConfig, req.id)
    if not syncer:
        raise HTTPException(status_code=404, detail="Syncer config not found")
    prog = dict(syncer.progress_info or {})
    if prog.get("status") == "paused":
        prog["status"] = "syncing"
    else:
        prog["status"] = "pending_manual"
    syncer.progress_info = prog
    await db.commit()
    return {"status": "ok", "id": syncer.id}

@router.post("/stop")
async def stop_syncer(
    req: ActionRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_modify_settings")),
):
    """Explicitly stop and cancel an active synchronization run."""
    syncer = await db.get(CandleSyncerConfig, req.id)
    if not syncer:
        raise HTTPException(status_code=404, detail="Syncer config not found")
    prog = dict(syncer.progress_info or {})
    prog["status"] = "stopped"
    prog["current"] = "Stopping..."
    syncer.progress_info = prog
    await db.commit()
    return {"status": "ok", "id": syncer.id}

@router.get("/status")
async def get_syncer_status(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    """Get status and current progress info of all syncers, along with active pause window state."""
    now = datetime.now(timezone.utc)
    current_minute = now.minute
    
    # Pause syncer activities 2 minutes before and after the 15m candle close boundaries (minutes 13, 14, 15, 16, 17)
    is_paused = (current_minute % 15) in [13, 14, 0, 1, 2]
    
    result = await db.execute(
        select(CandleSyncerConfig).order_by(CandleSyncerConfig.exchange.asc())
    )
    configs = result.scalars().all()
    
    return {
        "is_paused_window": is_paused,
        "current_minute": current_minute,
        "syncers": [
            {
                "id": c.id,
                "exchange": c.exchange,
                "is_active": c.is_active,
                "sync_interval_mins": c.sync_interval_mins,
                "market_types": c.market_types or [],
                "timeframes": c.timeframes or [],
                "date_from": c.date_from,
                "date_to": c.date_to,
                "symbols_mode": c.symbols_mode,
                "custom_symbols": c.custom_symbols or [],
                "last_sync_at": c.last_sync_at.isoformat() if c.last_sync_at else None,
                "progress_info": c.progress_info or {},
            }
            for c in configs
        ]
    }

class CleanCacheRequest(BaseModel):
    exchange: str
    market_types: List[str]
    clean_mode: str  # "all" or "range"
    timeframe: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None

_CACHE_STATS_MEMORY_CACHE = {}  # exchange_key -> (stats_dict, timestamp)
_CACHE_STATS_LOCK = threading.Lock()


def _fetch_cache_stats_sync(exchange: str, data_dir_str: str) -> dict:
    from pathlib import Path
    import json
    
    data_dir = Path(data_dir_str)
    ex_clean = exchange.lower().strip()
    
    stats = {
        "spot": {},
        "futures": {}
    }
    for m_type in ["spot", "futures"]:
        folder = data_dir / "cache" / ex_clean / m_type
        if not folder.exists() or not folder.is_dir():
            continue
            
        for tf_dir in folder.iterdir():
            if tf_dir.is_dir():
                tf = tf_dir.name
                all_starts = []
                all_ends = []
                unique_symbols = set()
                
                for p in tf_dir.glob("*.json"):
                    try:
                        with open(p, "r", encoding="utf-8") as f:
                            meta = json.loads(f.read())
                        if meta.get("synced_from"):
                            all_starts.append(meta["synced_from"])
                        if meta.get("synced_to"):
                            all_ends.append(meta["synced_to"])
                        unique_symbols.add(p.stem.upper())
                    except Exception:
                        pass
                
                if unique_symbols:
                    stats[m_type][tf] = {
                        "count": len(unique_symbols),
                        "start": min(all_starts)[:10] if all_starts else None,
                        "end": max(all_ends)[:10] if all_ends else None
                    }
    return stats


@router.get("/cache-stats")
async def get_cache_stats(
    exchange: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    from app.core.candle_cache import DATA_DIR
    
    ex_clean = exchange.lower().strip()
    
    # 1. Get last sync time from db config (very fast)
    result = await db.execute(
        select(CandleSyncerConfig).where(CandleSyncerConfig.exchange == ex_clean)
    )
    config = result.scalar_one_or_none()
    last_sync_at = config.last_sync_at.replace(tzinfo=timezone.utc).isoformat() if (config and config.last_sync_at) else None

    # 2. Check memory cache first
    now = time.time()
    with _CACHE_STATS_LOCK:
        cached_data = _CACHE_STATS_MEMORY_CACHE.get(ex_clean)
    
    if cached_data and (now - cached_data[1] < 30.0):
        stats = dict(cached_data[0])
        stats["last_sync_at"] = last_sync_at
        return stats

    # 3. Cache miss — run file scan in worker thread pool
    loop = asyncio.get_running_loop()
    raw_stats = await loop.run_in_executor(
        None,
        _fetch_cache_stats_sync,
        ex_clean,
        str(DATA_DIR)
    )
    
    # Update memory cache
    with _CACHE_STATS_LOCK:
        _CACHE_STATS_MEMORY_CACHE[ex_clean] = (raw_stats, now)
        
    stats = dict(raw_stats)
    stats["last_sync_at"] = last_sync_at
    return stats

@router.post("/clean-cache")
async def clean_cache(
    req: CleanCacheRequest,
    _: User = Depends(require_permission("can_modify_settings")),
):
    from app.core.candle_cache import DATA_DIR
    import shutil
    import pandas as pd
    import json
    import logging
    
    logger = logging.getLogger(__name__)
    exchange = req.exchange.lower().strip()
    market_types = [m.lower().strip() for m in req.market_types]
    
    deleted_files_count = 0
    
    for m_type in market_types:
        folder = DATA_DIR / "cache" / exchange / m_type
        
        # Decide which folders to clean
        if req.timeframe:
            target_folders = [folder / req.timeframe.strip()]
        else:
            if folder.exists() and folder.is_dir():
                subdirs = [d for d in folder.iterdir() if d.is_dir()]
                target_folders = subdirs if subdirs else [folder]
            else:
                target_folders = []
                
        for target_folder in target_folders:
            if not target_folder.exists() or not target_folder.is_dir():
                continue
                
            if req.clean_mode == "all":
                try:
                    shutil.rmtree(target_folder)
                    target_folder.mkdir(parents=True, exist_ok=True)
                    deleted_files_count += 1
                except Exception as e:
                    raise HTTPException(status_code=500, detail=f"Failed to delete cache folder: {e}")
            else:
                if not req.date_from or not req.date_to:
                    raise HTTPException(status_code=400, detail="date_from and date_to are required for range cleaning")
                
                try:
                    start_clean = pd.Timestamp(req.date_from, tz="UTC")
                    end_clean = pd.Timestamp(req.date_to, tz="UTC").replace(hour=23, minute=59, second=59)
                except Exception as e:
                    raise HTTPException(status_code=400, detail=f"Invalid date format: {e}")
                
                for pkl_file in target_folder.glob("**/*.pkl"):
                    try:
                        df = pd.read_pickle(pkl_file)
                        if df.index.tz is None:
                            df.index = df.index.tz_localize("UTC")
                        else:
                            df.index = df.index.tz_convert("UTC")
                            
                        df_filtered = df[(df.index < start_clean) | (df.index > end_clean)]
                        
                        if df_filtered.empty:
                            pkl_file.unlink()
                            meta_p = pkl_file.with_suffix(".json")
                            if meta_p.exists():
                                meta_p.unlink()
                        else:
                            df_filtered.to_pickle(pkl_file)
                            meta_p = pkl_file.with_suffix(".json")
                            if meta_p.exists():
                                try:
                                    with open(meta_p, "r") as f:
                                        meta = json.load(f)
                                    meta["synced_from"] = df_filtered.index[0].isoformat()
                                    meta["synced_to"] = df_filtered.index[-1].isoformat()
                                    with open(meta_p, "w") as f:
                                        json.dump(meta, f, indent=2)
                                except Exception:
                                    pass
                        deleted_files_count += 1
                    except Exception as ex:
                        logger.warning(f"Failed to prune cache file {pkl_file}: {ex}")
                        
    return {"status": "ok", "message": f"Successfully cleaned cache for {deleted_files_count} files/directories."}
