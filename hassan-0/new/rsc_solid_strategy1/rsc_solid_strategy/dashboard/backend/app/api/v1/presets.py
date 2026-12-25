from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database.session import get_db
from app.database.models import User, StrategyPreset
from app.database.schemas import StrategyPresetCreate, StrategyPresetResponse
from app.api.v1.auth import get_current_user

router = APIRouter(prefix="/presets", tags=["Presets"])


@router.get("", response_model=List[StrategyPresetResponse])
async def get_presets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(StrategyPreset).where(StrategyPreset.user_id == current_user.id)
    res = await db.execute(stmt)
    presets = res.scalars().all()
    
    out = []
    for p in presets:
        out.append(StrategyPresetResponse(
            id=p.id,
            name=p.name,
            description=p.description,
            strategy_name=p.strategy_name,
            config_json=p.config_json or {},
            created_at=p.created_at.isoformat() if p.created_at else "",
        ))
    return out


@router.post("", response_model=StrategyPresetResponse)
async def create_preset(
    req: StrategyPresetCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    preset = StrategyPreset(
        name=req.name,
        description=req.description,
        user_id=current_user.id,
        strategy_name=req.strategy_name,
        config_json=req.config_json,
    )
    db.add(preset)
    await db.commit()
    await db.refresh(preset)
    
    return StrategyPresetResponse(
        id=preset.id,
        name=preset.name,
        description=preset.description,
        strategy_name=preset.strategy_name,
        config_json=preset.config_json or {},
        created_at=preset.created_at.isoformat() if preset.created_at else "",
    )


@router.delete("/{preset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_preset(
    preset_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    preset = await db.get(StrategyPreset, preset_id)
    if not preset:
        raise HTTPException(status_code=404, detail="Preset not found")
    if preset.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this preset")
        
    await db.delete(preset)
    await db.commit()
