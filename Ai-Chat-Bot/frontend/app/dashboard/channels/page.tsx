'use client';

import * as React from 'react';
import { 
  Radio, 
  Plus, 
  Trash2, 
  Send, 
  Terminal, 
  Activity, 
  Sparkles, 
  Layers, 
  Settings, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Globe,
  MessageSquare,
  FileCode,
  Calendar,
  Lock
} from 'lucide-react';
import { 
  Card, 
  Button, 
  Badge, 
  Input, 
  Textarea, 
  Tabs, 
  Modal, 
  EmptyState, 
  LoadingSpinner 
} from '../../../components/ui/core';
import { 
  omnichannelService, 
  Channel, 
  WebhookConfiguration, 
  WebhookLog, 
  MessageTemplate, 
  Broadcast 
} from '../../../services/omnichannel.service';
import { toast } from 'sonner';

export default function OmnichannelPage() {
  const [activeTab, setActiveTab] = React.useState('channels');
  
  // Channels State
  const [channels, setChannels] = React.useState<Channel[]>([]);
  const [loadingChannels, setLoadingChannels] = React.useState(true);
  const [isChannelModalOpen, setIsChannelModalOpen] = React.useState(false);
  const [testingChannelId, setTestingChannelId] = React.useState<string | null>(null);
  const [newChannel, setNewChannel] = React.useState<Partial<Channel>>({
    name: '',
    type: 'telegram',
    config: {}
  });

  // Webhooks State
  const [webhooks, setWebhooks] = React.useState<WebhookConfiguration[]>([]);
  const [webhookLogs, setWebhookLogs] = React.useState<WebhookLog[]>([]);
  const [loadingWebhooks, setLoadingWebhooks] = React.useState(true);
  const [loadingWebhookLogs, setLoadingWebhookLogs] = React.useState(true);
  const [isWebhookModalOpen, setIsWebhookModalOpen] = React.useState(false);
  const [newWebhook, setNewWebhook] = React.useState<Partial<WebhookConfiguration>>({
    url: '',
    secret_key: '',
    events: ['message.received', 'message.sent']
  });

  // Templates & Broadcasts State
  const [templates, setTemplates] = React.useState<MessageTemplate[]>([]);
  const [broadcasts, setBroadcasts] = React.useState<Broadcast[]>([]);
  const [loadingTemplates, setLoadingTemplates] = React.useState(true);
  const [loadingBroadcasts, setLoadingBroadcasts] = React.useState(true);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = React.useState(false);
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = React.useState(false);
  
  const [newTemplate, setNewTemplate] = React.useState<Partial<MessageTemplate>>({
    name: '',
    category: 'utility',
    content: '',
    variables: []
  });
  const [varInput, setVarInput] = React.useState('');

  const [newBroadcast, setNewBroadcast] = React.useState<Partial<Broadcast>>({
    name: '',
    channels: [],
    message_template: '',
    scheduled_at: ''
  });

  // Load Initial Data
  const fetchChannels = async () => {
    try {
      setLoadingChannels(true);
      const data = await omnichannelService.getChannels();
      setChannels(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load channels.');
    } finally {
      setLoadingChannels(false);
    }
  };

  const fetchWebhooks = async () => {
    try {
      setLoadingWebhooks(true);
      const data = await omnichannelService.getWebhooks();
      setWebhooks(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingWebhooks(false);
    }
  };

  const fetchWebhookLogs = async () => {
    try {
      setLoadingWebhookLogs(true);
      const data = await omnichannelService.getWebhookLogs();
      setWebhookLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingWebhookLogs(false);
    }
  };

  const fetchTemplatesAndBroadcasts = async () => {
    try {
      setLoadingTemplates(true);
      const data = await omnichannelService.getTemplates();
      setTemplates(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTemplates(false);
    }

    try {
      setLoadingBroadcasts(true);
      const data = await omnichannelService.getBroadcasts();
      setBroadcasts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBroadcasts(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'channels') {
      fetchChannels();
    } else if (activeTab === 'webhooks') {
      fetchWebhooks();
      fetchWebhookLogs();
    } else if (activeTab === 'marketing') {
      fetchTemplatesAndBroadcasts();
    }
  }, [activeTab]);

  // Channel Actions
  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannel.name || !newChannel.type) {
      toast.error('Name and Type are required.');
      return;
    }
    try {
      const created = await omnichannelService.createChannel(newChannel);
      toast.success(`Channel "${created.name}" connected!`);
      setChannels([created, ...channels]);
      setIsChannelModalOpen(false);
      setNewChannel({ name: '', type: 'telegram', config: {} });
    } catch (err) {
      toast.error('Failed to connect channel.');
    }
  };

  const handleDeleteChannel = async (id: string) => {
    if (!confirm('Are you sure you want to disconnect this channel?')) return;
    try {
      await omnichannelService.deleteChannel(id);
      toast.success('Channel disconnected.');
      setChannels(channels.filter(c => c.id !== id));
    } catch (err) {
      toast.error('Failed to delete channel.');
    }
  };

  const handleTestChannel = async (id: string) => {
    setTestingChannelId(id);
    try {
      const res = await omnichannelService.testChannelConnection(id);
      if (res.success) {
        toast.success(res.message || 'Handshake successful!');
      } else {
        toast.error(res.message || 'Handshake failed.');
      }
    } catch (err) {
      toast.error('Handshake failed.');
    } finally {
      setTestingChannelId(null);
    }
  };

  // Webhook Actions
  const handleRegisterWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWebhook.url || !newWebhook.secret_key) {
      toast.error('URL and secret signature key are required.');
      return;
    }
    try {
      const created = await omnichannelService.registerWebhook(newWebhook);
      toast.success('Webhook registered.');
      setWebhooks([created, ...webhooks]);
      setIsWebhookModalOpen(false);
      setNewWebhook({ url: '', secret_key: '', events: ['message.received', 'message.sent'] });
    } catch (err) {
      toast.error('Failed to register webhook.');
    }
  };

  // Template Actions
  const handleAddVariable = () => {
    if (varInput.trim()) {
      setNewTemplate(prev => ({
        ...prev,
        variables: [...(prev.variables || []), varInput.trim()]
      }));
      setVarInput('');
    }
  };

  const handleRemoveVariable = (index: number) => {
    setNewTemplate(prev => ({
      ...prev,
      variables: (prev.variables || []).filter((_, i) => i !== index)
    }));
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplate.name || !newTemplate.content) {
      toast.error('Name and template body content are required.');
      return;
    }
    try {
      const created = await omnichannelService.createTemplate(newTemplate);
      toast.success(`Template "${created.name}" created.`);
      setTemplates([created, ...templates]);
      setIsTemplateModalOpen(false);
      setNewTemplate({ name: '', category: 'utility', content: '', variables: [] });
    } catch (err) {
      toast.error('Failed to create template.');
    }
  };

  // Broadcast Actions
  const handleCreateBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBroadcast.name || !newBroadcast.message_template || !newBroadcast.channels?.length) {
      toast.error('Name, template, and target channel selections are required.');
      return;
    }
    try {
      const created = await omnichannelService.createBroadcast(newBroadcast);
      toast.success(`Broadcast blast "${created.name}" scheduled!`);
      setBroadcasts([created, ...broadcasts]);
      setIsBroadcastModalOpen(false);
      setNewBroadcast({ name: '', channels: [], message_template: '', scheduled_at: '' });
    } catch (err) {
      toast.error('Failed to dispatch broadcast.');
    }
  };

  const handleConfigChange = (key: string, value: any) => {
    setNewChannel(prev => ({
      ...prev,
      config: {
        ...prev.config,
        [key]: value
      }
    }));
  };

  const getChannelIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'website': return <Globe className="w-5 h-5 text-indigo-400" />;
      case 'telegram': return <MessageSquare className="w-5 h-5 text-sky-400" />;
      case 'slack': return <FileCode className="w-5 h-5 text-emerald-400" />;
      default: return <Radio className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Radio className="w-6 h-6 text-primary animate-pulse" /> Omnichannel Gateway
          </h1>
          <p className="text-sm text-slate-400">
            Unify multiple external messaging channels into a single AI automation and live chat queue.
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {activeTab === 'channels' && (
            <Button onClick={() => setIsChannelModalOpen(true)} className="flex items-center gap-1">
              <Plus className="w-4 h-4" /> Connect Channel
            </Button>
          )}
          {activeTab === 'webhooks' && (
            <Button onClick={() => setIsWebhookModalOpen(true)} className="flex items-center gap-1">
              <Plus className="w-4 h-4" /> Register Webhook
            </Button>
          )}
          {activeTab === 'marketing' && (
            <div className="flex gap-2">
              <Button variant="neutral" onClick={() => setIsTemplateModalOpen(true)} className="flex items-center gap-1">
                <Plus className="w-4 h-4" /> New Template
              </Button>
              <Button onClick={() => setIsBroadcastModalOpen(true)} className="flex items-center gap-1">
                <Send className="w-4 h-4" /> New Broadcast
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'channels', label: 'Active Channels' },
          { id: 'webhooks', label: 'Webhooks & Events' },
          { id: 'marketing', label: 'Templates & Broadcasts' }
        ]}
      />

      {/* Tab Contents */}
      {activeTab === 'channels' && (
        <div className="space-y-4">
          {loadingChannels ? (
            <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
          ) : channels.length === 0 ? (
            <EmptyState
              title="No channels connected"
              description="Integrate Website widget, Telegram Bot, Slack App, Discord, or WhatsApp to automatically reply to messages."
              icon={<Radio className="w-12 h-12 text-slate-500" />}
              actionLabel="Connect Channel"
              onAction={() => setIsChannelModalOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {channels.map(ch => (
                <Card key={ch.id} className="relative overflow-hidden group border-slate-800 bg-slate-900/40 backdrop-blur-md">
                  <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-sm bg-slate-800">
                          {getChannelIcon(ch.type)}
                        </div>
                        <div>
                          <h3 className="font-semibold text-white">{ch.name}</h3>
                          <span className="text-xs text-slate-400 capitalize">{ch.type}</span>
                        </div>
                      </div>
                      <Badge variant={ch.is_enabled ? 'success' : 'neutral'}>
                        {ch.is_enabled ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>

                    <div className="text-xs space-y-1 bg-slate-950/60 p-3 rounded-sm font-mono text-slate-400">
                      <div>ID: {ch.id}</div>
                      <div>Webhook Hook URL: <span className="text-indigo-400">/api/v1/messages</span></div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Button 
                        variant="neutral" 
                        size="sm"
                        disabled={testingChannelId === ch.id}
                        onClick={() => handleTestChannel(ch.id)}
                      >
                        {testingChannelId === ch.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : 'Test connection'}
                      </Button>

                      <Button 
                        variant="danger" 
                        size="sm"
                        onClick={() => handleDeleteChannel(ch.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'webhooks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Webhook Configs */}
          <div className="lg:col-span-1 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-1.5">
              <Settings className="w-4.5 h-4.5 text-indigo-400" /> Configurations
            </h2>
            {loadingWebhooks ? (
              <div className="py-10 flex justify-center"><LoadingSpinner /></div>
            ) : webhooks.length === 0 ? (
              <Card className="p-6 border-dashed border-slate-800 text-center text-slate-500">
                No webhooks configured.
              </Card>
            ) : (
              webhooks.map(wh => (
                <Card key={wh.id} className="p-4 border-slate-800 bg-slate-900/40">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant={wh.is_enabled ? 'success' : 'neutral'}>
                        {wh.is_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                      <span className="text-xs text-slate-500">HMAC-SHA256</span>
                    </div>
                    <div className="text-sm font-semibold text-white truncate">{wh.url}</div>
                    <div className="flex flex-wrap gap-1">
                      {wh.events.map(ev => (
                        <Badge key={ev} variant="neutral" className="text-[10px] py-0">
                          {ev}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>

          {/* Webhook Logs */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white flex items-center gap-1.5">
                <Terminal className="w-4.5 h-4.5 text-emerald-400" /> Event Delivery Logs
              </h2>
              <Button variant="neutral" size="sm" onClick={fetchWebhookLogs}>
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>

            {loadingWebhookLogs ? (
              <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
            ) : webhookLogs.length === 0 ? (
              <Card className="p-10 text-center text-slate-500 border-slate-800">
                No delivery logs recorded yet.
              </Card>
            ) : (
              <Card className="border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/60 text-xs font-semibold text-slate-400">
                        <th className="p-3">Event Type</th>
                        <th className="p-3">URL</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">Retries</th>
                        <th className="p-3 text-right">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-xs text-slate-300">
                      {webhookLogs.map(log => (
                        <tr key={log.id} className="hover:bg-slate-900/20">
                          <td className="p-3 font-mono font-bold text-slate-200">{log.event_type}</td>
                          <td className="p-3 truncate max-w-[200px]">{log.payload?.url || 'Outgoing Destination'}</td>
                          <td className="p-3">
                            <span className="flex items-center gap-1">
                              {log.status === 'success' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                              )}
                              {log.response_status || log.status}
                            </span>
                          </td>
                          <td className="p-3 text-center">{log.retry_count}</td>
                          <td className="p-3 text-right text-slate-400">{new Date(log.created_at).toLocaleTimeString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {activeTab === 'marketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Templates Section */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-1.5">
              <FileCode className="w-4.5 h-4.5 text-indigo-400" /> Message Templates
            </h2>
            {loadingTemplates ? (
              <div className="py-10 flex justify-center"><LoadingSpinner /></div>
            ) : templates.length === 0 ? (
              <Card className="p-6 text-center text-slate-500 border-dashed border-slate-800">
                No outbound templates configured.
              </Card>
            ) : (
              templates.map(tmp => (
                <Card key={tmp.id} className="p-4 border-slate-800 bg-slate-900/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200">{tmp.name}</span>
                    <Badge variant="neutral">{tmp.category}</Badge>
                  </div>
                  <p className="text-xs text-slate-400 bg-slate-950 p-2.5 rounded-sm font-mono whitespace-pre-wrap">
                    {tmp.content}
                  </p>
                  {tmp.variables.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {tmp.variables.map(v => (
                        <Badge key={v} variant="neutral" className="text-[10px] bg-slate-800 text-indigo-300">
                          {`{{${v}}}`}
                        </Badge>
                      ))}
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>

          {/* Broadcasts Section */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-1.5">
              <Calendar className="w-4.5 h-4.5 text-emerald-400" /> Scheduled Broadcasts
            </h2>
            {loadingBroadcasts ? (
              <div className="py-10 flex justify-center"><LoadingSpinner /></div>
            ) : broadcasts.length === 0 ? (
              <Card className="p-6 text-center text-slate-500 border-dashed border-slate-800">
                No active or scheduled broadcast lists.
              </Card>
            ) : (
              broadcasts.map(brd => (
                <Card key={brd.id} className="p-4 border-slate-800 bg-slate-900/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">{brd.name}</span>
                    <Badge variant={brd.status === 'completed' ? 'success' : 'neutral'}>
                      {brd.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 space-y-1">
                    <div>Template: <span className="text-indigo-300">{brd.message_template}</span></div>
                    <div>Targets: <span className="capitalize">{brd.channels.join(', ')}</span></div>
                    {brd.sent_at && <div>Dispatched: {new Date(brd.sent_at).toLocaleString()}</div>}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modal - Connect Channel */}
      <Modal isOpen={isChannelModalOpen} onClose={() => setIsChannelModalOpen(false)} title="Connect Channel">
        <form onSubmit={handleCreateChannel} className="space-y-4 pt-2">
          <Input
            label="Channel Name"
            placeholder="e.g. Telegram Support Bot"
            value={newChannel.name}
            onChange={e => setNewChannel({ ...newChannel, name: e.target.value })}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Channel Type</label>
            <select
              value={newChannel.type}
              onChange={e => setNewChannel({ ...newChannel, type: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-sm py-2 px-3 text-sm text-white focus:outline-none focus:border-primary"
            >
              <option value="telegram">Telegram Bot</option>
              <option value="slack">Slack Application</option>
              <option value="website">Website Chat Widget</option>
              <option value="discord">Discord Webhook/Bot</option>
              <option value="whatsapp">WhatsApp Business API</option>
            </select>
          </div>

          {newChannel.type === 'telegram' && (
            <Input
              label="Bot Secret Token"
              placeholder="e.g. 123456789:ABCDefGhI"
              type="password"
              onChange={e => handleConfigChange('token', e.target.value)}
              required
            />
          )}

          {newChannel.type === 'slack' && (
            <div className="space-y-3">
              <Input
                label="Bot User OAuth Token"
                placeholder="xoxb-..."
                type="password"
                onChange={e => handleConfigChange('bot_token', e.target.value)}
                required
              />
              <Input
                label="Signing Secret"
                type="password"
                onChange={e => handleConfigChange('signing_secret', e.target.value)}
                required
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="neutral" type="button" onClick={() => setIsChannelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              Save Integration
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal - Register Webhook */}
      <Modal isOpen={isWebhookModalOpen} onClose={() => setIsWebhookModalOpen(false)} title="Register Webhook">
        <form onSubmit={handleRegisterWebhook} className="space-y-4 pt-2">
          <Input
            label="Webhook URL Endpoint"
            placeholder="https://yourdomain.com/webhooks/bot-events"
            value={newWebhook.url}
            onChange={e => setNewWebhook({ ...newWebhook, url: e.target.value })}
            required
          />

          <Input
            label="HMAC Signature Secret Key"
            placeholder="super-secure-secret-token"
            value={newWebhook.secret_key}
            onChange={e => setNewWebhook({ ...newWebhook, secret_key: e.target.value })}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Events Subscribe</label>
            <div className="space-y-2 text-sm text-slate-300">
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                <span>message.received (Incoming user messages)</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                <span>message.sent (Replies dispatched by AI/Agent)</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                <span>conversation.escalated (Escalated to human operator)</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="neutral" type="button" onClick={() => setIsWebhookModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              Register Webhook
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal - Create Template */}
      <Modal isOpen={isTemplateModalOpen} onClose={() => setIsTemplateModalOpen(false)} title="Create Template">
        <form onSubmit={handleCreateTemplate} className="space-y-4 pt-2">
          <Input
            label="Template Name"
            placeholder="e.g. system_outage_alert"
            value={newTemplate.name}
            onChange={e => setNewTemplate({ ...newTemplate, name: e.target.value })}
            required
          />

          <Textarea
            label="Content Body"
            placeholder="Hi {{name}}, we are experiencing scheduled downtime until {{time}}."
            value={newTemplate.content}
            onChange={e => setNewTemplate({ ...newTemplate, content: e.target.value })}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">Template Placeholders (Variables)</label>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. name"
                value={varInput}
                onChange={e => setVarInput(e.target.value)}
              />
              <Button type="button" variant="neutral" onClick={handleAddVariable}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {newTemplate.variables?.map((v, i) => (
                <Badge key={i} variant="neutral" className="flex items-center gap-1">
                  {v}
                  <button type="button" className="text-rose-400 font-bold" onClick={() => handleRemoveVariable(i)}>×</button>
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="neutral" type="button" onClick={() => setIsTemplateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Template</Button>
          </div>
        </form>
      </Modal>

      {/* Modal - Create Broadcast */}
      <Modal isOpen={isBroadcastModalOpen} onClose={() => setIsBroadcastModalOpen(false)} title="New Broadcast Campaign">
        <form onSubmit={handleCreateBroadcast} className="space-y-4 pt-2">
          <Input
            label="Campaign Name"
            placeholder="e.g. Product Update Blast"
            value={newBroadcast.name}
            onChange={e => setNewBroadcast({ ...newBroadcast, name: e.target.value })}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Select Template</label>
            <select
              value={newBroadcast.message_template}
              onChange={e => setNewBroadcast({ ...newBroadcast, message_template: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-sm py-2 px-3 text-sm text-white focus:outline-none focus:border-primary"
              required
            >
              <option value="">Select a template...</option>
              {templates.map(tmp => (
                <option key={tmp.id} value={tmp.name}>{tmp.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Target Channels</label>
            <div className="flex flex-wrap gap-3 text-sm text-slate-300">
              {['telegram', 'slack', 'website', 'whatsapp'].map(ch => (
                <label key={ch} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newBroadcast.channels?.includes(ch) || false}
                    onChange={e => {
                      const selected = newBroadcast.channels || [];
                      if (e.target.checked) {
                        setNewBroadcast({ ...newBroadcast, channels: [...selected, ch] });
                      } else {
                        setNewBroadcast({ ...newBroadcast, channels: selected.filter(x => x !== ch) });
                      }
                    }}
                  />
                  <span className="capitalize">{ch}</span>
                </label>
              ))}
            </div>
          </div>

          <Input
            label="Schedule At (Optional - leave empty for immediate dispatch)"
            type="datetime-local"
            value={newBroadcast.scheduled_at}
            onChange={e => setNewBroadcast({ ...newBroadcast, scheduled_at: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="neutral" type="button" onClick={() => setIsBroadcastModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Dispatch Broadcast</Button>
          </div>
        </form>
      </Modal>

    </div>
  );
}
