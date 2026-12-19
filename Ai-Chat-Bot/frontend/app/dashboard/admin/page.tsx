'use client';

import * as React from 'react';
import { 
  Activity, 
  Database, 
  Cpu, 
  Terminal, 
  Settings, 
  Play, 
  Volume2, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  HardDrive,
  FileArchive,
  Lock,
  Unlock,
  Radio,
  Server
} from 'lucide-react';
import { 
  Card, 
  Button, 
  Badge, 
  Input, 
  Tabs, 
  Modal, 
  EmptyState, 
  LoadingSpinner 
} from '../../../components/ui/core';
import { 
  systemService, 
  HealthCheckResponse, 
  SystemStatus, 
  BackupRecord 
} from '../../../services/system.service';
import { toast } from 'sonner';

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = React.useState('telemetry');
  
  // States
  const [health, setHealth] = React.useState<HealthCheckResponse | null>(null);
  const [statusReport, setStatusReport] = React.useState<SystemStatus | null>(null);
  const [backups, setBackups] = React.useState<BackupRecord[]>([]);
  const [loadingHealth, setLoadingHealth] = React.useState(true);
  const [loadingStatus, setLoadingStatus] = React.useState(true);
  const [loadingBackups, setLoadingBackups] = React.useState(true);
  const [triggeringBackup, setTriggeringBackup] = React.useState(false);
  const [restoringBackupId, setRestoringBackupId] = React.useState<string | null>(null);

  // Maintenance Dialog
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = React.useState(false);
  const [targetMaintenanceState, setTargetMaintenanceState] = React.useState(false);

  const fetchHealth = async () => {
    try {
      setLoadingHealth(true);
      const data = await systemService.getHealth();
      setHealth(data);
    } catch (err: any) {
      // In case of 503, health status is returned in error response
      if (err.response?.data?.detail) {
        setHealth(err.response.data.detail);
      } else {
        toast.error('System health query failed.');
      }
    } finally {
      setLoadingHealth(false);
    }
  };

  const fetchStatus = async () => {
    try {
      setLoadingStatus(true);
      const data = await systemService.getSystemStatus();
      setStatusReport(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const fetchBackups = async () => {
    try {
      setLoadingBackups(true);
      const data = await systemService.listBackups();
      setBackups(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBackups(false);
    }
  };

  const loadData = () => {
    fetchHealth();
    fetchStatus();
    fetchBackups();
  };

  React.useEffect(() => {
    loadData();
    // Auto-refresh telemetry stats every 10 seconds
    const timer = setInterval(() => {
      fetchStatus();
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const handleMaintenanceToggle = async () => {
    try {
      await systemService.setMaintenanceMode(targetMaintenanceState);
      toast.success(
        targetMaintenanceState 
          ? 'Maintenance mode activated cluster-wide.' 
          : 'Maintenance mode deactivated. Services online.'
      );
      if (statusReport) {
        setStatusReport({ ...statusReport, maintenance_mode: targetMaintenanceState });
      }
      setIsMaintenanceModalOpen(false);
    } catch (err) {
      toast.error('Failed to change maintenance configurations.');
    }
  };

  const handleTriggerBackup = async () => {
    setTriggeringBackup(true);
    try {
      const record = await systemService.triggerBackup();
      toast.success(`Backup archive "${record.id}" created.`);
      setBackups([record, ...backups]);
    } catch (err) {
      toast.error('Failed to capture backup archive.');
    } finally {
      setTriggeringBackup(false);
    }
  };

  const handleRestoreBackup = async (backupId: string) => {
    if (!confirm(`Are you sure you want to restore "${backupId}"? This will overwrite the database and uploaded media assets.`)) return;
    setRestoringBackupId(backupId);
    try {
      await systemService.restoreBackup(backupId);
      toast.success('Disaster recovery restoration finished successfully!');
      loadData();
    } catch (err) {
      toast.error('Restoration failed.');
    } finally {
      setRestoringBackupId(null);
    }
  };

  const getServiceStatusIcon = (statusStr?: string) => {
    if (statusStr === 'healthy') {
      return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    }
    return <XCircle className="w-4 h-4 text-rose-400" />;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Server className="w-6 h-6 text-primary" /> DevOps & Cluster Control
          </h1>
          <p className="text-sm text-slate-400">
            Monitor cluster health, review Prometheus metrics targets, configure backups, and update maintenance modes.
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="neutral" onClick={loadData} className="flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4" /> Refresh Stats
          </Button>

          {statusReport?.maintenance_mode ? (
            <Button 
              className="bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1.5"
              onClick={() => {
                setTargetMaintenanceState(false);
                setIsMaintenanceModalOpen(true);
              }}
            >
              <Unlock className="w-4 h-4" /> Disable Maintenance
            </Button>
          ) : (
            <Button 
              variant="danger" 
              className="flex items-center gap-1.5"
              onClick={() => {
                setTargetMaintenanceState(true);
                setIsMaintenanceModalOpen(true);
              }}
            >
              <Lock className="w-4 h-4" /> Go to Maintenance
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'telemetry', label: 'Cluster Telemetry' },
          { id: 'backups', label: 'Backups & DR' }
        ]}
      />

      {/* Main Tab Content */}
      {activeTab === 'telemetry' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column: Health Checks & Service Status */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="p-5 border-slate-800 bg-slate-900/40 space-y-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-400" /> Service Probes
              </h2>
              
              {loadingHealth ? (
                <div className="py-10 flex justify-center"><LoadingSpinner /></div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-sm bg-slate-950/60">
                    <span className="text-sm font-semibold text-slate-300">Database (PostgreSQL)</span>
                    {getServiceStatusIcon(health?.services?.database)}
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-sm bg-slate-950/60">
                    <span className="text-sm font-semibold text-slate-300">Cache (Redis)</span>
                    {getServiceStatusIcon(health?.services?.redis)}
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-sm bg-slate-950/60">
                    <span className="text-sm font-semibold text-slate-300">Vector Store (NumPy)</span>
                    {getServiceStatusIcon(health?.services?.vector_store)}
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-sm bg-slate-950/60">
                    <span className="text-sm font-semibold text-slate-300">AI LLM Engine (Ollama)</span>
                    {getServiceStatusIcon(health?.services?.ai_engine)}
                  </div>
                </div>
              )}
            </Card>

            {/* Ingress / Gateway Configurations info */}
            <Card className="p-5 border-slate-800 bg-slate-900/40 space-y-3">
              <h2 className="text-sm font-bold tracking-wider text-slate-400 uppercase">Routing Configurations</h2>
              <div className="space-y-2 text-xs font-mono text-slate-300">
                <div className="p-2.5 rounded-sm bg-slate-950/60">
                  <div className="text-slate-500 mb-1">TLS Standards</div>
                  <div className="text-emerald-400 font-bold">TLS 1.3 enforced</div>
                </div>
                <div className="p-2.5 rounded-sm bg-slate-950/60">
                  <div className="text-slate-500 mb-1">Rate Limiter Threshold</div>
                  <div>50 requests / sec per client IP</div>
                </div>
                <div className="p-2.5 rounded-sm bg-slate-950/60">
                  <div className="text-slate-500 mb-1">Sticky Session Header</div>
                  <div>sticky-session cookie</div>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column: Real-time Telemetry Metrics */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-5 border-slate-800 bg-slate-900/40 space-y-6">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Cpu className="w-5 h-5 text-emerald-400" /> Host Telemetry Metrics
              </h2>
              
              {loadingStatus ? (
                <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
              ) : statusReport ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* CPU Usage progress bar */}
                  <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-sm space-y-2.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">CPU Usage</span>
                      <span className="text-white font-bold">{statusReport.cpu_usage_percent}%</span>
                    </div>
                    <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-primary h-full rounded-full" style={{ width: `${statusReport.cpu_usage_percent}%` }}></div>
                    </div>
                  </div>

                  {/* RAM usage */}
                  <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-sm space-y-2.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">RAM Allocated</span>
                      <span className="text-white font-bold">{statusReport.memory_usage_mb} MB / {statusReport.memory_total_mb} MB</span>
                    </div>
                    <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-500 h-full rounded-full" 
                        style={{ width: `${(statusReport.memory_usage_mb / statusReport.memory_total_mb) * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Pool connections */}
                  <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-sm space-y-1">
                    <span className="text-xs text-slate-500 font-bold uppercase block">DB Connection Pool</span>
                    <div className="text-2xl font-bold text-white">
                      {statusReport.db_active_connections} <span className="text-sm font-normal text-slate-400">active / {statusReport.db_connection_pool_size} pool max</span>
                    </div>
                  </div>

                  {/* Worker threads */}
                  <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-sm space-y-1">
                    <span className="text-xs text-slate-500 font-bold uppercase block">Worker Exec Threads</span>
                    <div className="text-2xl font-bold text-white">
                      {statusReport.active_worker_threads} <span className="text-sm font-normal text-slate-400">threads active</span>
                    </div>
                  </div>

                  {/* Socket Connections */}
                  <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-sm space-y-1">
                    <span className="text-xs text-slate-500 font-bold uppercase block">WebSocket Stream Connections</span>
                    <div className="text-2xl font-bold text-indigo-400">
                      {statusReport.active_socket_connections} <span className="text-sm font-normal text-slate-400">clients connected</span>
                    </div>
                  </div>

                  {/* System Uptime */}
                  <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-sm space-y-1">
                    <span className="text-xs text-slate-500 font-bold uppercase block">System Host Uptime</span>
                    <div className="text-xl font-bold text-slate-200">
                      {Math.floor(statusReport.uptime_seconds / 3600)}h {Math.floor((statusReport.uptime_seconds % 3600) / 60)}m
                    </div>
                  </div>
                </div>
              ) : null}
            </Card>

            {/* Prometheus metrics target endpoint */}
            <Card className="p-5 border-slate-800 bg-slate-900/40 space-y-3">
              <h2 className="text-md font-semibold text-white flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-primary" /> Metrics Target Exporter
              </h2>
              <p className="text-xs text-slate-400">
                Configure your Prometheus agent to scrape raw application-level tokens, latency, and queue lengths.
              </p>
              <div className="p-3 bg-slate-950/80 rounded-sm font-mono text-xs text-indigo-300 flex items-center justify-between">
                <span>GET /api/v1/metrics</span>
                <Badge variant="neutral">OpenMetrics Text Format</Badge>
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'backups' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <FileArchive className="w-5 h-5 text-indigo-400" /> Disaster Recovery Backups
            </h2>
            
            <Button onClick={handleTriggerBackup} disabled={triggeringBackup} className="flex items-center gap-1.5">
              {triggeringBackup ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Capture New Backup Archive
            </Button>
          </div>

          {loadingBackups ? (
            <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
          ) : backups.length === 0 ? (
            <EmptyState
              title="No backup archives found"
              description="Capture manual backups of database schema, assets, configurations, and tenant vector indices."
              icon={<FileArchive className="w-12 h-12 text-slate-600" />}
              actionLabel="Capture New Backup"
              onAction={handleTriggerBackup}
            />
          ) : (
            <Card className="border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-xs font-semibold text-slate-400">
                      <th className="p-3">Backup ID</th>
                      <th className="p-3">Trigger Type</th>
                      <th className="p-3">Archives Components</th>
                      <th className="p-3">Size (KB)</th>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs text-slate-300">
                    {backups.map(b => (
                      <tr key={b.id} className="hover:bg-slate-900/20">
                        <td className="p-3 font-semibold text-slate-200 flex items-center gap-2">
                          <FileArchive className="w-4 h-4 text-slate-400 shrink-0" />
                          {b.id}
                        </td>
                        <td className="p-3 capitalize">{b.type}</td>
                        <td className="p-3">
                          <div className="flex gap-1 flex-wrap">
                            {b.components.map(c => (
                              <Badge key={c} variant="neutral" className="text-[10px] py-0 px-1 capitalize">
                                {c}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 font-mono">{(b.size_bytes / 1024).toFixed(1)}</td>
                        <td className="p-3 text-slate-400">{new Date(b.timestamp).toLocaleString()}</td>
                        <td className="p-3 text-right">
                          <Button
                            size="sm"
                            variant="neutral"
                            disabled={restoringBackupId === b.id}
                            onClick={() => handleRestoreBackup(b.id)}
                            className="bg-indigo-900/20 border-indigo-500/20 text-indigo-300 hover:bg-indigo-900/40"
                          >
                            {restoringBackupId === b.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : 'Restore'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Modal - Maintenance Confirmation */}
      <Modal 
        isOpen={isMaintenanceModalOpen} 
        onClose={() => setIsMaintenanceModalOpen(false)} 
        title={targetMaintenanceState ? "Enable Maintenance Mode?" : "Disable Maintenance Mode?"}
      >
        <div className="space-y-4 pt-2">
          {targetMaintenanceState ? (
            <>
              <div className="flex gap-3 p-3 bg-rose-950/40 border border-rose-500/20 rounded-sm text-sm text-rose-200">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                <p>
                  <strong>Warning:</strong> Enforcing maintenance mode will restrict and block all client-facing dashboard and bot execution APIs with HTTP 503 Service Unavailable.
                </p>
              </div>
              <p className="text-sm text-slate-300">
                Only administration system health checks and metrics targets will remain accessible.
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-300">
              This will restore standard routes and restore active customer bot conversations.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="neutral" onClick={() => setIsMaintenanceModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant={targetMaintenanceState ? "danger" : "default"}
              onClick={handleMaintenanceToggle}
            >
              Confirm State Override
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
