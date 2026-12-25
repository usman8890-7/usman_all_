"""
Tests for Database Backup & Restore API Router (Phase 8D.6)
============================================================

Verifies:
  1. Generate database backups (SQLite file replication).
  2. Write metadata logs into `backup_metadata` table.
  3. Validate checksum generation and size profiling.
  4. Perform administrative database restoration.
  5. Close existing database pool connections on restore (`engine.dispose`).
  6. Register critical system incidents automatically for restore events.
"""
from __future__ import annotations

import datetime
import os
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from app.api.v1.admin import list_backups, create_backup, restore_backup
from app.database.models import User, BackupMetadata, SystemIncident, AuditLog


class TestBackupRestoreAPI:
    """Verifies backups replication, catalog records, and disaster recovery."""

    @pytest.mark.asyncio
    async def test_list_backups(self):
        """Should retrieve list of backups with operator details."""
        mock_db = AsyncMock()
        
        meta = BackupMetadata(
            id=1,
            filename="backup_1.db",
            size_bytes=1024,
            checksum="abc",
            created_by=10,
            created_at=datetime.datetime.utcnow()
        )
        mock_res = MagicMock()
        mock_res.all.return_value = [(meta, "operator_u")]
        mock_db.execute.return_value = mock_res
        
        backups = await list_backups(db=mock_db)
        assert len(backups) == 1
        assert backups[0]["filename"] == "backup_1.db"
        assert backups[0]["username"] == "operator_u"

    @pytest.mark.asyncio
    @patch("os.path.exists")
    @patch("os.makedirs")
    @patch("shutil.copy2")
    @patch("os.path.getsize")
    async def test_create_backup(self, mock_getsize, mock_copy, mock_makedirs, mock_exists):
        """Should copy file, calculate sha256 checksum, and write metadata and audit entries."""
        mock_db = AsyncMock()
        current_user = User(id=10, username="ceo_user", role="CEO")
        
        mock_exists.return_value = True
        mock_getsize.return_value = 50000
        
        # Mock file reading for hash generation
        mock_open_data = b"sqlite database bytes content dummy"
        with patch("builtins.open", MagicMock()) as mock_open:
            mock_file = MagicMock()
            mock_file.read.side_effect = [mock_open_data, b""]
            mock_open.return_value.__enter__.return_value = mock_file
            
            res = await create_backup(db=mock_db, current_user=current_user)
            
            assert res["status"] == "success"
            assert "backup_" in res["filename"]
            assert res["size_bytes"] == 50000
            assert res["checksum"] is not None
            
            # Verify file copy and directory check
            mock_copy.assert_called_once()
            mock_makedirs.assert_called_once()
            
            # Verify DB operations: BackupMetadata and AuditLog inserts
            assert mock_db.add.call_count == 2
            mock_db.commit.assert_called_once()

    @pytest.mark.asyncio
    @patch("os.path.exists")
    @patch("shutil.copy2")
    @patch("app.database.session.engine")
    async def test_restore_backup(self, mock_engine, mock_copy, mock_exists):
        """Should close ORM connections pool, restore file, and log a critical safety incident."""
        mock_db = AsyncMock()
        current_user = User(id=10, username="ceo_user", role="CEO")
        
        from app.api.v1.admin import RestoreBackupRequest
        req = RestoreBackupRequest(filename="backup_1.db")
        
        mock_exists.return_value = True # Backup file exists
        mock_engine.dispose = AsyncMock()
        
        res = await restore_backup(req=req, db=mock_db, current_user=current_user)
        
        assert res["status"] == "success"
        
        # Verify db pool connection was disposed to release file handles
        mock_engine.dispose.assert_called()
        
        # Verify filesystem copy was executed
        mock_copy.assert_called_once()
        
        # Verify DB logs: SystemIncident and AuditLog inserts
        assert mock_db.add.call_count == 2
        mock_db.commit.assert_called_once()
        
        # Verify SystemIncident was marked CRITICAL and resolved
        incident = [call[0][0] for call in mock_db.add.call_args_list if isinstance(call[0][0], SystemIncident)][0]
        assert incident.title == "Database Restore Triggered"
        assert incident.severity == "CRITICAL"
        assert incident.status == "resolved"
