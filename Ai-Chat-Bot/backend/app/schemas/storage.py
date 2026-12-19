from pydantic import BaseModel


class StorageUsageResponse(BaseModel):
    organization_id: str
    total_bytes: int
    total_mb: float
    document_count: int
    limit_mb: int
    usage_percentage: float
