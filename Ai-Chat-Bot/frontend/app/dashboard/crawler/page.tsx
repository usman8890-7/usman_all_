'use client';

import * as React from 'react';
import { Card, Button } from '../../../components/ui/core';
import { 
  Globe, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  Play, 
  ExternalLink,
  Loader2,
  Trash2 as TrashIcon,
  Folder,
  Rss,
  Link2,
  Calendar,
  AlertCircle,
  History
} from 'lucide-react';
import { toast } from 'sonner';
import { CrawlerService, CrawlerDto, SyncJobDto } from '../../../services/crawler.service';
import { api } from '../../../services/api';

export default function KnowledgeSyncDashboard() {
  // Lists
  const [crawlers, setCrawlers] = React.useState<CrawlerDto[]>([]);
  const [connectors, setConnectors] = React.useState<any[]>([]);
  const [jobs, setJobs] = React.useState<SyncJobDto[]>([]);
  
  // Loading states
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  
  // Tab control
  const [activeFormTab, setActiveFormTab] = React.useState<'crawler' | 'connector'>('crawler');

  // Crawler Form State
  const [crawlerUrl, setCrawlerUrl] = React.useState('');
  const [crawlerName, setCrawlerName] = React.useState('');
  const [depthLimit, setDepthLimit] = React.useState(3);
  const [pageLimit, setPageLimit] = React.useState(100);
  const [crawlerSchedule, setCrawlerSchedule] = React.useState('manual');

  // Connector Form State
  const [connectorName, setConnectorName] = React.useState('');
  const [connectorType, setConnectorType] = React.useState<'local_folder' | 'rss_feed' | 'REST_api'>('local_folder');
  const [folderPath, setFolderPath] = React.useState('');
  const [feedUrl, setFeedUrl] = React.useState('');
  const [apiUrl, setApiUrl] = React.useState('');
  const [connectorSchedule, setConnectorSchedule] = React.useState('manual');

  // Fetch all data
  const fetchData = async () => {
    try {
      const [cList, conResp, jList] = await Promise.all([
        CrawlerService.getCrawlers(),
        api.get('/connectors/'),
        CrawlerService.getSyncJobs()
      ]);
      setCrawlers(cList);
      setConnectors(conResp.data);
      setJobs(jList);
    } catch (err) {
      console.error('Error fetching synchronization sources:', err);
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    fetchData();
    
    // Set up polling for active crawling/syncing jobs every 5 seconds
    const interval = setInterval(() => {
      fetchData();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleCreateCrawler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crawlerUrl.trim() || !crawlerName.trim()) {
      toast.error('Please input a name and valid URL.');
      return;
    }

    try {
      new URL(crawlerUrl);
    } catch (_) {
      toast.error('Please input a valid URL starting with http:// or https://');
      return;
    }

    setIsSubmitting(true);
    try {
      await CrawlerService.createCrawler(
        crawlerName,
        crawlerUrl,
        depthLimit,
        pageLimit,
        crawlerSchedule === 'manual' ? null : crawlerSchedule
      );
      toast.success(`Crawler "${crawlerName}" created successfully!`);
      setCrawlerUrl('');
      setCrawlerName('');
      fetchData();
    } catch (err) {
      toast.error('Failed to create web crawler');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectorName.trim()) {
      toast.error('Please input a connector name.');
      return;
    }

    const config: any = {};
    if (connectorType === 'local_folder') {
      if (!folderPath.trim()) {
        toast.error('Please input folder path.');
        return;
      }
      config.folder_path = folderPath;
    } else if (connectorType === 'rss_feed') {
      if (!feedUrl.trim()) {
        toast.error('Please input RSS feed URL.');
        return;
      }
      config.feed_url = feedUrl;
    } else if (connectorType === 'REST_api') {
      if (!apiUrl.trim()) {
        toast.error('Please input API endpoint URL.');
        return;
      }
      config.api_url = apiUrl;
    }

    setIsSubmitting(true);
    try {
      await api.post('/connectors/', {
        name: connectorName,
        type: connectorType,
        config,
        schedule: connectorSchedule === 'manual' ? null : connectorSchedule
      });
      toast.success(`Connector "${connectorName}" created successfully!`);
      setConnectorName('');
      setFolderPath('');
      setFeedUrl('');
      setApiUrl('');
      fetchData();
    } catch (err) {
      toast.error('Failed to create data connector');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerCrawlerSync = async (id: string, name: string) => {
    try {
      await CrawlerService.triggerSync(id);
      toast.success(`Sync triggered for crawler: ${name}`);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to trigger crawler sync');
    }
  };

  const handleTriggerConnectorSync = async (id: string, name: string) => {
    try {
      await api.post(`/connectors/${id}/sync`);
      toast.success(`Sync triggered for connector: ${name}`);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to trigger connector sync');
    }
  };

  const handleDeleteCrawler = async (id: string) => {
    if (confirm('Are you sure you want to delete this crawler? All crawled article segments will remain but the schedule will be removed.')) {
      try {
        await CrawlerService.deleteCrawler(id);
        toast.success('Crawler deleted');
        fetchData();
      } catch (err) {
        toast.error('Failed to delete crawler');
      }
    }
  };

  const handleDeleteConnector = async (id: string) => {
    if (confirm('Are you sure you want to delete this data connector?')) {
      try {
        await api.delete(`/connectors/${id}`);
        toast.success('Connector deleted');
        fetchData();
      } catch (err) {
        toast.error('Failed to delete connector');
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-main">Knowledge Synchronization Engine</h1>
        <p className="text-xs text-text-muted mt-1">Configure automated crawlers and external pipeline connectors to index enterprise docs and websites.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Setup Forms */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="p-6">
            <div className="flex border-b border-border-light mb-4">
              <button 
                onClick={() => setActiveFormTab('crawler')}
                className={`pb-2 text-xs font-semibold uppercase tracking-wider flex-1 text-center transition-colors ${activeFormTab === 'crawler' ? 'border-b-2 border-primary text-primary' : 'text-text-muted hover:text-text-main'}`}
              >
                Web Crawler
              </button>
              <button 
                onClick={() => setActiveFormTab('connector')}
                className={`pb-2 text-xs font-semibold uppercase tracking-wider flex-1 text-center transition-colors ${activeFormTab === 'connector' ? 'border-b-2 border-primary text-primary' : 'text-text-muted hover:text-text-main'}`}
              >
                Data Connector
              </button>
            </div>

            {activeFormTab === 'crawler' ? (
              <form onSubmit={handleCreateCrawler} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Crawler Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Company Help Center"
                    value={crawlerName}
                    onChange={(e) => setCrawlerName(e.target.value)}
                    className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main placeholder-text-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Root URL</label>
                  <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-2 rounded-sm focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all">
                    <Globe className="w-4 h-4 text-text-muted mr-2 shrink-0" />
                    <input
                      type="text"
                      required
                      placeholder="https://docs.yourcompany.com"
                      value={crawlerUrl}
                      onChange={(e) => setCrawlerUrl(e.target.value)}
                      className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Depth Limit</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={depthLimit}
                      onChange={(e) => setDepthLimit(parseInt(e.target.value) || 3)}
                      className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main placeholder-text-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Max Page Limit</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={pageLimit}
                      onChange={(e) => setPageLimit(parseInt(e.target.value) || 100)}
                      className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main placeholder-text-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Sync Schedule</label>
                  <select
                    value={crawlerSchedule}
                    onChange={(e) => setCrawlerSchedule(e.target.value)}
                    className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  >
                    <option value="manual">Manual Trigger Only</option>
                    <option value="hourly">Hourly Interval</option>
                    <option value="daily">Daily Interval</option>
                    <option value="weekly">Weekly Interval</option>
                    <option value="monthly">Monthly Interval</option>
                  </select>
                </div>

                <Button type="submit" disabled={isSubmitting} className="w-full py-2.5">
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Play className="w-4 h-4 mr-1.5 fill-white" />}
                  <span>Create & Register Crawler</span>
                </Button>
              </form>
            ) : (
              <form onSubmit={handleCreateConnector} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Connector Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Local KB Files"
                    value={connectorName}
                    onChange={(e) => setConnectorName(e.target.value)}
                    className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main placeholder-text-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Source Feed Type</label>
                  <select
                    value={connectorType}
                    onChange={(e) => setConnectorType(e.target.value as any)}
                    className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  >
                    <option value="local_folder">Local Server Directory Path</option>
                    <option value="rss_feed">RSS Feed URL</option>
                    <option value="REST_api">REST JSON API Endpoint</option>
                  </select>
                </div>

                {connectorType === 'local_folder' && (
                  <div className="space-y-1 animate-fade-in">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Folder Path</label>
                    <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-2 rounded-sm focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all">
                      <Folder className="w-4 h-4 text-text-muted mr-2 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="/home/user/my-kb-docs"
                        value={folderPath}
                        onChange={(e) => setFolderPath(e.target.value)}
                        className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
                      />
                    </div>
                  </div>
                )}

                {connectorType === 'rss_feed' && (
                  <div className="space-y-1 animate-fade-in">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">RSS Feed URL</label>
                    <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-2 rounded-sm focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all">
                      <Rss className="w-4 h-4 text-text-muted mr-2 shrink-0" />
                      <input
                        type="url"
                        required
                        placeholder="https://hnrss.org/frontpage"
                        value={feedUrl}
                        onChange={(e) => setFeedUrl(e.target.value)}
                        className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
                      />
                    </div>
                  </div>
                )}

                {connectorType === 'REST_api' && (
                  <div className="space-y-1 animate-fade-in">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">API Url</label>
                    <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-2 rounded-sm focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all">
                      <Link2 className="w-4 h-4 text-text-muted mr-2 shrink-0" />
                      <input
                        type="url"
                        required
                        placeholder="https://api.mycompany.com/v1/posts"
                        value={apiUrl}
                        onChange={(e) => setApiUrl(e.target.value)}
                        className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Sync Schedule</label>
                  <select
                    value={connectorSchedule}
                    onChange={(e) => setConnectorSchedule(e.target.value)}
                    className="w-full bg-bg-base border border-border-light px-3 py-2 rounded-sm text-xs text-text-main focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  >
                    <option value="manual">Manual Trigger Only</option>
                    <option value="hourly">Hourly Interval</option>
                    <option value="daily">Daily Interval</option>
                    <option value="weekly">Weekly Interval</option>
                    <option value="monthly">Monthly Interval</option>
                  </select>
                </div>

                <Button type="submit" disabled={isSubmitting} className="w-full py-2.5">
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Play className="w-4 h-4 mr-1.5 fill-white" />}
                  <span>Connect Data Source</span>
                </Button>
              </form>
            )}
          </Card>
        </div>

        {/* Right Side: Active Sources & Jobs */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Active Sources List */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-border-light bg-bg-base/30 flex items-center justify-between">
              <h4 className="font-semibold text-xs text-text-main">Connected Ingestion Sources</h4>
              <span className="text-[10px] font-semibold text-text-muted uppercase">
                Active Sources: {crawlers.length + connectors.length}
              </span>
            </div>

            <div className="divide-y divide-border-light max-h-[300px] overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 text-primary animate-spin" />
                </div>
              ) : crawlers.length === 0 && connectors.length === 0 ? (
                <div className="text-center py-10 text-xs text-text-muted">
                  No active web crawlers or data feeds configured yet.
                </div>
              ) : (
                <>
                  {/* Crawlers */}
                  {crawlers.map((crawler) => (
                    <div key={crawler.id} className="flex items-center justify-between px-5 py-4 hover:bg-bg-base/20 transition-colors">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="p-2 bg-blue-500/10 rounded-sm text-blue-500">
                          <Globe className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-xs text-text-main truncate">{crawler.name}</p>
                          <p className="text-[10px] text-text-muted font-mono truncate">{crawler.root_url}</p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3 shrink-0 ml-4">
                        <div className="text-right hidden sm:block">
                          <p className="text-[10px] text-text-muted">Schedule: <span className="font-semibold text-text-main capitalize">{crawler.schedule || 'manual'}</span></p>
                          <p className="text-[9px] text-text-muted font-mono">Last run: {crawler.last_run ? new Date(crawler.last_run).toLocaleTimeString() : 'Never'}</p>
                        </div>

                        {crawler.status === 'crawling' ? (
                          <div className="flex items-center space-x-1 text-primary font-semibold text-xs px-2.5 py-1 bg-primary/10 rounded-full">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Crawling</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleTriggerCrawlerSync(crawler.id, crawler.name)}
                            className="p-2 bg-primary/10 hover:bg-primary text-primary hover:text-white rounded-sm transition-all cursor-pointer"
                            title="Trigger Sync Now"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        )}

                        <button
                          onClick={() => handleDeleteCrawler(crawler.id)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-sm transition-all cursor-pointer"
                          title="Remove Source"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Connectors */}
                  {connectors.map((conn) => (
                    <div key={conn.id} className="flex items-center justify-between px-5 py-4 hover:bg-bg-base/20 transition-colors">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="p-2 bg-amber-500/10 rounded-sm text-amber-500">
                          {conn.type === 'local_folder' ? <Folder className="w-4 h-4" /> : <Rss className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-xs text-text-main truncate">{conn.name}</p>
                          <p className="text-[10px] text-text-muted font-mono truncate">
                            {conn.type === 'local_folder' ? conn.config?.folder_path : conn.type === 'rss_feed' ? conn.config?.feed_url : conn.config?.api_url}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3 shrink-0 ml-4">
                        <div className="text-right hidden sm:block">
                          <p className="text-[10px] text-text-muted">Schedule: <span className="font-semibold text-text-main capitalize">{conn.schedule || 'manual'}</span></p>
                          <p className="text-[9px] text-text-muted font-mono">Last run: {conn.last_run ? new Date(conn.last_run).toLocaleTimeString() : 'Never'}</p>
                        </div>

                        {conn.status === 'syncing' ? (
                          <div className="flex items-center space-x-1 text-primary font-semibold text-xs px-2.5 py-1 bg-primary/10 rounded-full">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Syncing</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleTriggerConnectorSync(conn.id, conn.name)}
                            className="p-2 bg-primary/10 hover:bg-primary text-primary hover:text-white rounded-sm transition-all cursor-pointer"
                            title="Trigger Sync Now"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        )}

                        <button
                          onClick={() => handleDeleteConnector(conn.id)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-sm transition-all cursor-pointer"
                          title="Remove Source"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </Card>

          {/* Sync Jobs Audit History */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-border-light bg-bg-base/30 flex items-center space-x-2">
              <History className="w-4 h-4 text-text-muted" />
              <h4 className="font-semibold text-xs text-text-main">Synchronization Audit Logs</h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
                  <tr>
                    <th className="px-6 py-3">Started</th>
                    <th className="px-6 py-3">Source Name</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Changes Sync</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light text-xs text-text-muted font-mono">
                  {jobs.length > 0 ? (
                    jobs.slice(0, 10).map((job) => {
                      // Lookup source name
                      const cName = crawlers.find((c) => c.id === job.crawler_id)?.name;
                      const conName = connectors.find((c) => c.id === job.connector_id)?.name;
                      const sourceName = cName || conName || 'Unknown Sync Source';

                      return (
                        <tr key={job.id} className="hover:bg-bg-base/10 transition-colors">
                          <td className="px-6 py-3 whitespace-nowrap text-[10px] text-text-muted">
                            {new Date(job.started_at).toLocaleString()}
                          </td>
                          <td className="px-6 py-3 font-semibold text-text-main">
                            {sourceName}
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap">
                            {job.status === 'completed' && (
                              <span className="inline-flex items-center text-emerald-500 font-semibold space-x-1 text-[10px]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Completed</span>
                              </span>
                            )}
                            {job.status === 'running' && (
                              <span className="inline-flex items-center text-blue-500 font-semibold space-x-1 text-[10px]">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Running</span>
                              </span>
                            )}
                            {job.status === 'failed' && (
                              <div className="flex flex-col">
                                <span className="inline-flex items-center text-rose-500 font-semibold space-x-1 text-[10px]">
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Failed</span>
                                </span>
                                {job.error_message && (
                                  <span className="text-[8px] text-rose-400 max-w-[200px] truncate" title={job.error_message}>
                                    {job.error_message}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap text-[10px]">
                            {job.status === 'completed' ? (
                              <div className="flex space-x-2">
                                <span className="text-emerald-500 font-semibold">+{job.pages_added} added</span>
                                <span className="text-blue-500 font-semibold">*{job.pages_updated} mod</span>
                                <span className="text-rose-500 font-semibold">-{job.pages_deleted} del</span>
                              </div>
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center py-6 text-xs text-text-muted">
                        No synchronization jobs logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
