"""
Local filesystem storage backend.
Interface designed for future swap to S3/GCS.
"""
import os
import hashlib
import shutil
from pathlib import Path
from typing import Optional
from app.core.config import settings


class LocalStorageBackend:
    def __init__(self):
        self.base_dir = Path(settings.UPLOAD_DIR).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _org_dir(self, organization_id: str) -> Path:
        d = self.base_dir / str(organization_id)
        d.mkdir(parents=True, exist_ok=True)
        return d

    def save_file(self, organization_id: str, filename: str, content: bytes) -> str:
        """Save file bytes and return the stored file path."""
        org_dir = self._org_dir(organization_id)
        file_path = org_dir / filename
        file_path.write_bytes(content)
        return str(file_path)

    def get_file_path(self, organization_id: str, filename: str) -> Optional[str]:
        """Return absolute path if file exists, else None."""
        file_path = self._org_dir(organization_id) / filename
        if file_path.exists():
            return str(file_path)
        return None

    def delete_file(self, organization_id: str, filename: str) -> bool:
        """Delete file. Returns True if deleted, False if not found."""
        file_path = self._org_dir(organization_id) / filename
        if file_path.exists():
            file_path.unlink()
            return True
        return False

    def get_org_usage_bytes(self, organization_id: str) -> int:
        """Calculate total storage used by an organization."""
        org_dir = self._org_dir(organization_id)
        total = 0
        for f in org_dir.rglob("*"):
            if f.is_file():
                total += f.stat().st_size
        return total

    @staticmethod
    def compute_checksum(content: bytes) -> str:
        """Compute SHA-256 checksum of file content."""
        return hashlib.sha256(content).hexdigest()


storage_backend = LocalStorageBackend()
