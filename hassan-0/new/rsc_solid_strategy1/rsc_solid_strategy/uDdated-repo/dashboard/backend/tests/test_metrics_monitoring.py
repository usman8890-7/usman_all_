"""
Tests for System Metrics & Monitoring Daemon (Phase 8D.6)
=========================================================

Verifies:
  1. Retrieve real-time CPU, RAM, database pool, and WebSocket client connections.
  2. periodic metrics sampler background daemon execution.
  3. Query historical system metrics from database (ascending chronological chart sort).
  4. Database latency profiling.
  5. WebSocket broadcast system_health_update events to administrators.
"""
from __future__ import annotations

import asyncio
import datetime
from unittest.mock import AsyncMock, MagicMock, patch, PropertyMock

import pytest
from app.api.v1.admin import get_system_metrics, get_metrics_history
from app.core.observability import run_metrics_sampler_loop, get_db_latency, get_redis_latency
from app.database.models import SystemMetrics
from app.ws.connection_manager import ConnectionManager


class TestMetricsMonitoringAPI:
    """Verifies backend observability engine and system metrics reporting."""

    @pytest.mark.asyncio
    @patch("psutil.cpu_percent")
    @patch("psutil.virtual_memory")
    @patch.object(ConnectionManager, "connection_count", new_callable=PropertyMock)
    async def test_get_realtime_metrics(self, mock_count, mock_virtual_memory, mock_cpu):
        """Should retrieve current system telemetry from OS level cleanly."""
        mock_cpu.return_value = 15.5
        mock_count.return_value = 5
        
        mock_ram = MagicMock()
        mock_ram.total = 16 * (1024 ** 3)
        mock_ram.used = 8 * (1024 ** 3)
        mock_ram.percent = 50.0
        mock_virtual_memory.return_value = mock_ram
        
        metrics = await get_system_metrics()
        
        assert metrics["cpu_percent"] == 15.5
        assert metrics["ram_total"] == 16.0
        assert metrics["ram_used"] == 8.0
        assert metrics["ram_percent"] == 50.0
        assert metrics["ws_clients"] == 5

    @pytest.mark.asyncio
    async def test_get_metrics_history(self):
        """Should retrieve and reverse sorted metrics entries for charting."""
        mock_db = AsyncMock()
        
        metric_1 = SystemMetrics(id=1, cpu_percent=10.0, ram_percent=45.0, disk_percent=20.0, db_latency_ms=1.5, redis_latency_ms=0.8, exchange_latency_ms={}, timestamp=datetime.datetime.utcnow() - datetime.timedelta(minutes=1))
        metric_2 = SystemMetrics(id=2, cpu_percent=12.0, ram_percent=46.0, disk_percent=20.0, db_latency_ms=1.7, redis_latency_ms=0.9, exchange_latency_ms={}, timestamp=datetime.datetime.utcnow())
        
        mock_res = MagicMock()
        # Mock rows returned in desc timestamp order
        mock_res.scalars.return_value.all.return_value = [metric_2, metric_1]
        mock_db.execute.return_value = mock_res
        
        # Call history API
        history = await get_metrics_history(limit=60, db=mock_db)
        
        # Assertions (should be reversed back to ascending chronological order)
        assert len(history) == 2
        assert history[0]["id"] == 1
        assert history[0]["cpu_percent"] == 10.0
        assert history[1]["id"] == 2
        assert history[1]["cpu_percent"] == 12.0

    @pytest.mark.asyncio
    @patch("app.core.observability.AsyncSessionLocal")
    async def test_get_db_latency(self, mock_session_class):
        """Should measure ORM query latency cleanly in milliseconds."""
        mock_db = AsyncMock()
        mock_session_class.return_value.__aenter__.return_value = mock_db
        
        latency = await get_db_latency()
        assert latency > 0.0
        assert latency < 500.0  # Simulated fast ORM execute
        mock_db.execute.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.core.observability.get_cache")
    async def test_get_redis_latency(self, mock_get_cache):
        """Should measure cache client ping latency cleanly."""
        mock_cache = AsyncMock()
        mock_get_cache.return_value = mock_cache
        
        latency = await get_redis_latency()
        assert latency > 0.0
        mock_cache.ping.assert_called_once()

    @pytest.mark.asyncio
    @patch("psutil.cpu_percent")
    @patch("psutil.virtual_memory")
    @patch("app.core.observability.get_db_latency")
    @patch("app.core.observability.get_redis_latency")
    @patch("app.core.observability.get_exchanges_latency")
    @patch("app.core.observability.AsyncSessionLocal")
    @patch("app.ws.connection_manager.manager.broadcast_to_admins", new_callable=AsyncMock)
    async def test_metrics_sampler_daemon_loop(
        self,
        mock_ws_broadcast,
        mock_session_class,
        mock_ex_lat,
        mock_redis_lat,
        mock_db_lat,
        mock_virtual_memory,
        mock_cpu,
    ):
        """Should run periodic checks, save to database, and broadcast system_health_update WebSocket alerts."""
        mock_cpu.return_value = 10.0
        
        mock_ram = MagicMock()
        mock_ram.percent = 40.0
        mock_virtual_memory.return_value = mock_ram
        
        mock_db_lat.return_value = 2.5
        mock_redis_lat.return_value = 1.1
        mock_ex_lat.return_value = {"binance": 30.0}
        
        mock_db = AsyncMock()
        mock_session_class.return_value.__aenter__.return_value = mock_db
        
        shutdown_event = asyncio.Event()
        
        # Start sampler background loop
        loop_task = asyncio.create_task(run_metrics_sampler_loop(shutdown_event))
        
        # Allow loop to execute once (it has a 5 second initial pause, let's sleep briefly)
        await asyncio.sleep(5.5)
        
        # Shutdown daemon
        shutdown_event.set()
        await loop_task
        
        # Verify db insert was called for SystemMetrics
        assert mock_db.add.call_count >= 1
        metrics_added = mock_db.add.call_args[0][0]
        assert isinstance(metrics_added, SystemMetrics)
        assert metrics_added.cpu_percent == 10.0
        assert metrics_added.ram_percent == 40.0
        assert metrics_added.db_latency_ms == 2.5
        
        # Verify database commit
        assert mock_db.commit.call_count >= 1
        
        # Verify WebSocket broadcast was sent to administrators
        assert mock_ws_broadcast.call_count >= 1
        broadcast_arg = mock_ws_broadcast.call_args[0][0]
        assert broadcast_arg["type"] == "system_health_update"
        assert broadcast_arg["data"]["cpu_percent"] == 10.0
        assert broadcast_arg["data"]["db_latency_ms"] == 2.5
