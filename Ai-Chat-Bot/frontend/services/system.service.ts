import { api } from './api';

export interface HealthCheckResponse {
  status: string;
  timestamp: number;
  services: {
    database: string;
    redis: string;
    vector_store: string;
    ai_engine: string;
  };
}

export interface SystemStatus {
  cpu_usage_percent: number;
  memory_usage_mb: number;
  memory_total_mb: number;
  disk_usage_percent: number;
  db_connection_pool_size: number;
  db_active_connections: number;
  active_worker_threads: number;
  uptime_seconds: number;
  active_socket_connections: number;
  maintenance_mode: boolean;
}

export interface BackupRecord {
  id: string;
  timestamp: string;
  size_bytes: number;
  status: string;
  type: string;
  components: string[];
}

export const systemService = {
  getHealth: async (): Promise<HealthCheckResponse> => {
    const res = await api.get('/health');
    return res.data;
  },

  getSystemStatus: async (): Promise<SystemStatus> => {
    const res = await api.get('/system/status');
    return res.data;
  },

  setMaintenanceMode: async (enabled: boolean): Promise<any> => {
    const res = await api.post('/admin/maintenance', { maintenance_mode: enabled });
    return res.data;
  },

  triggerBackup: async (): Promise<BackupRecord> => {
    const res = await api.post('/backups/trigger');
    return res.data;
  },

  listBackups: async (): Promise<BackupRecord[]> => {
    const res = await api.get('/backups/list');
    return res.data;
  },

  restoreBackup: async (backupId: string): Promise<any> => {
    const res = await api.post('/backups/restore', { backup_id: backupId });
    return res.data;
  }
};
