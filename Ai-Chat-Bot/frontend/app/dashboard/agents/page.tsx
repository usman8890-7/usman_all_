'use client';

import * as React from 'react';
import { 
  Bot, 
  Play, 
  CheckCircle2, 
  XCircle, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  Activity, 
  Sparkles, 
  Layers, 
  Send, 
  Terminal, 
  Lock,
  RefreshCw,
  Search,
  Check,
  AlertTriangle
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
import { agentService, Agent, Workflow, ApprovalRequest, EvaluationLog } from '../../../services/agent.service';
import { toast } from 'sonner';

export default function AgentPlatformPage() {
  const [activeTab, setActiveTab] = React.useState('registry');
  
  // State for Agents
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [loadingAgents, setLoadingAgents] = React.useState(true);
  const [isAgentModalOpen, setIsAgentModalOpen] = React.useState(false);
  const [newAgent, setNewAgent] = React.useState<Partial<Agent>>({
    name: '',
    description: '',
    role: 'customer_support',
    capabilities: [],
    allowed_tools: [],
    prompt_template: ''
  });
  const [capInput, setCapInput] = React.useState('');
  
  // State for Workflows
  const [workflows, setWorkflows] = React.useState<Workflow[]>([]);
  const [loadingWorkflows, setLoadingWorkflows] = React.useState(true);
  const [isWorkflowModalOpen, setIsWorkflowModalOpen] = React.useState(false);
  const [newWorkflow, setNewWorkflow] = React.useState<Partial<Workflow>>({
    name: '',
    description: '',
    definition: { nodes: [] }
  });
  
  // State for Run Playground
  const [selectedWorkflow, setSelectedWorkflow] = React.useState<string>('');
  const [goal, setGoal] = React.useState('');
  const [runningGoal, setRunningGoal] = React.useState(false);
  const [runResult, setRunResult] = React.useState<any>(null);
  
  // State for Approvals
  const [approvals, setApprovals] = React.useState<ApprovalRequest[]>([]);
  const [loadingApprovals, setLoadingApprovals] = React.useState(true);
  const [reviewComment, setReviewComment] = React.useState('');
  const [selectedApproval, setSelectedApproval] = React.useState<ApprovalRequest | null>(null);

  // State for Evaluations
  const [evalLogs, setEvalLogs] = React.useState<EvaluationLog[]>([]);
  const [loadingEvals, setLoadingEvals] = React.useState(true);
  
  // State for MCP
  const [mcpClientName, setMcpClientName] = React.useState('EnterpriseDashboard');
  const [mcpSessionId, setMcpSessionId] = React.useState('');
  const [mcpTools, setMcpTools] = React.useState<any[]>([]);
  const [connectingMcp, setConnectingMcp] = React.useState(false);

  // Load Data
  const fetchData = async () => {
    try {
      setLoadingAgents(true);
      const fetchedAgents = await agentService.getAgents();
      setAgents(fetchedAgents);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAgents(false);
    }

    try {
      setLoadingWorkflows(true);
      const fetchedWorkflows = await agentService.getWorkflows();
      setWorkflows(fetchedWorkflows);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingWorkflows(false);
    }

    try {
      setLoadingApprovals(true);
      const fetchedApprovals = await agentService.getPendingApprovals();
      setApprovals(fetchedApprovals);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingApprovals(false);
    }

    try {
      setLoadingEvals(true);
      const fetchedEvals = await agentService.getEvaluationLogs();
      setEvalLogs(fetchedEvals);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEvals(false);
    }
  };

  React.useEffect(() => {
    fetchData();
  }, []);

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgent.name || !newAgent.role) {
      toast.error('Agent Name and Role are required.');
      return;
    }
    try {
      const created = await agentService.createAgent(newAgent);
      toast.success(`Agent "${created.name}" created successfully!`);
      setAgents([created, ...agents]);
      setIsAgentModalOpen(false);
      setNewAgent({
        name: '',
        description: '',
        role: 'customer_support',
        capabilities: [],
        allowed_tools: [],
        prompt_template: ''
      });
    } catch (err) {
      toast.error('Failed to create agent.');
    }
  };

  const handleDeleteAgent = async (id: string) => {
    if (!confirm('Are you sure you want to delete this agent?')) return;
    try {
      await agentService.deleteAgent(id);
      toast.success('Agent deleted.');
      setAgents(agents.filter(a => a.id !== id));
    } catch (err) {
      toast.error('Failed to delete agent preset.');
    }
  };

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkflow.name) {
      toast.error('Workflow Name is required.');
      return;
    }
    try {
      const created = await agentService.createWorkflow(newWorkflow);
      toast.success(`Workflow "${created.name}" created!`);
      setWorkflows([created, ...workflows]);
      setIsWorkflowModalOpen(false);
      setNewWorkflow({ name: '', description: '', definition: { nodes: [] } });
    } catch (err) {
      toast.error('Failed to create workflow.');
    }
  };

  const handleRunGoal = async () => {
    if (!goal.trim()) {
      toast.error('Please specify a goal for the orchestrator.');
      return;
    }
    setRunningGoal(true);
    setRunResult(null);
    try {
      const res = await agentService.runWorkflowGoal(goal);
      setRunResult(res);
      if (res.status === 'needs_approval') {
        toast.warning('Workflow paused: Needs human authorization.');
        // Refresh approvals list
        const fetched = await agentService.getPendingApprovals();
        setApprovals(fetched);
      } else {
        toast.success('Goal execution completed!');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Execution failed.');
    } finally {
      setRunningGoal(false);
    }
  };

  const handleReviewApproval = async (approved: boolean) => {
    if (!selectedApproval) return;
    try {
      await agentService.reviewApproval(selectedApproval.id, approved, reviewComment);
      toast.success(`Request ${approved ? 'approved' : 'rejected'}.`);
      setApprovals(approvals.filter(a => a.id !== selectedApproval.id));
      setSelectedApproval(null);
      setReviewComment('');
    } catch (err) {
      toast.error('Failed to submit approval review.');
    }
  };

  const handleConnectMcp = async () => {
    setConnectingMcp(true);
    try {
      const res = await agentService.establishMcpSession(mcpClientName, ['mcp:search', 'mcp:write']);
      setMcpSessionId(res.session_id);
      const tools = await agentService.discoverMcpTools(res.session_id);
      setMcpTools(tools);
      toast.success('MCP handshake completed!');
    } catch (err) {
      toast.error('Failed to establish Model Context Protocol handshake.');
    } finally {
      setConnectingMcp(false);
    }
  };

  // Aggregated evaluation stats
  const avgGroundedness = evalLogs.length ? (evalLogs.reduce((acc, curr) => acc + curr.groundedness, 0) / evalLogs.length) * 100 : 0;
  const avgRelevance = evalLogs.length ? (evalLogs.reduce((acc, curr) => acc + curr.relevance, 0) / evalLogs.length) * 100 : 0;
  const avgAccuracy = evalLogs.length ? (evalLogs.reduce((acc, curr) => acc + curr.accuracy, 0) / evalLogs.length) * 100 : 0;
  const avgConfidence = evalLogs.length ? (evalLogs.reduce((acc, curr) => acc + curr.confidence_score, 0) / evalLogs.length) * 100 : 0;

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in text-slate-300">
      
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-primary" />
            Agent Orchestration Platform
          </h1>
          <p className="text-xs text-text-muted mt-1">
            Manage specialized multi-agent teams, orchestrate automated workflows, review security approvals, and inspect self-evaluation telemetry.
          </p>
        </div>
        <div className="flex space-x-2.5">
          <Button size="sm" variant="outline" onClick={fetchData} className="space-x-1">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync Stats</span>
          </Button>
          <Button size="sm" onClick={() => setIsAgentModalOpen(true)} className="space-x-1.5">
            <Plus className="w-4 h-4" />
            <span>Register Agent</span>
          </Button>
        </div>
      </div>

      {/* Tabs Menu */}
      <Tabs 
        tabs={[
          { id: 'registry', label: 'Agent Registry' },
          { id: 'workflows', label: 'Workflows & Playground' },
          { id: 'approvals', label: `Pending Approvals (${approvals.length})` },
          { id: 'evaluations', label: 'Self-Evaluations' },
          { id: 'mcp', label: 'MCP Connectors' }
        ]} 
        activeTab={activeTab} 
        onChange={setActiveTab} 
      />

      {/* 1. AGENT REGISTRY TAB */}
      {activeTab === 'registry' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {loadingAgents ? (
              <div className="col-span-full py-12 flex justify-center"><LoadingSpinner /></div>
            ) : agents.length === 0 ? (
              <div className="col-span-full">
                <EmptyState 
                  title="No Custom Agents Registered" 
                  description="Pre-seeded default agent personas are generated automatically. Register custom agents to extend capabilities." 
                  icon={<Bot className="w-10 h-10" />}
                  actionLabel="Register Custom Agent"
                  onAction={() => setIsAgentModalOpen(true)}
                />
              </div>
            ) : (
              agents.map((agent) => (
                <Card key={agent.id} className="relative flex flex-col justify-between hover:border-primary/40 transition-all">
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2.5 bg-blue-500/10 rounded-sm text-blue-500">
                          <Bot className="w-5.5 h-5.5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white truncate max-w-[150px]">{agent.name}</h3>
                          <Badge variant="primary" className="mt-0.5 text-[8.5px] uppercase font-mono tracking-wider">{agent.role}</Badge>
                        </div>
                      </div>
                      <Badge variant="success" className="text-[9px]">{agent.status}</Badge>
                    </div>

                    <p className="text-xs text-text-muted leading-relaxed line-clamp-3 mb-4">{agent.description}</p>
                    
                    <div className="space-y-3 pt-3 border-t border-slate-800">
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase text-text-muted tracking-wider">Capabilities</h4>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {agent.capabilities?.map((cap) => (
                            <span key={cap} className="px-1.5 py-0.5 rounded-sm bg-slate-800 text-[10px] text-slate-300 border border-slate-700">
                              {cap}
                            </span>
                          )) || <span className="text-[10px] text-slate-500">None</span>}
                        </div>
                      </div>

                      <div>
                        <h4 className="text-[10px] font-semibold uppercase text-text-muted tracking-wider">Allowed Tools</h4>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {agent.allowed_tools?.map((tool) => (
                            <Badge key={tool} variant="secondary" className="py-0 px-1 text-[8.5px] font-mono">{tool}</Badge>
                          )) || <span className="text-[10px] text-slate-500">None</span>}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center mt-5 pt-3 border-t border-slate-800">
                    <span className="text-[10px] text-slate-500">Version: {agent.version || '1.0.0'}</span>
                    {/* Only show delete if it is not pre-seeded */}
                    {!['customer_support', 'sales', 'technical_support', 'hr', 'finance', 'research', 'supervisor'].includes(agent.role) && (
                      <button 
                        onClick={() => handleDeleteAgent(agent.id)} 
                        className="text-red-500 hover:text-red-400 p-1 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2. WORKFLOWS & PLAYGROUND TAB */}
      {activeTab === 'workflows' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left panel: List Workflows */}
          <div className="space-y-6 lg:col-span-1">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4.5 h-4.5 text-primary" />
                Workflows List
              </h2>
              <Button size="sm" variant="outline" onClick={() => setIsWorkflowModalOpen(true)} className="space-x-1">
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </Button>
            </div>

            <div className="space-y-4">
              {loadingWorkflows ? (
                <div className="flex justify-center py-6"><LoadingSpinner /></div>
              ) : workflows.length === 0 ? (
                <div className="text-xs text-slate-500 p-4 border border-dashed border-slate-800 rounded-sm text-center">
                  No automated workflows defined.
                </div>
              ) : (
                workflows.map((wf) => (
                  <Card 
                    key={wf.id} 
                    onClick={() => setSelectedWorkflow(wf.id)}
                    className={`cursor-pointer transition-all border ${selectedWorkflow === wf.id ? 'border-primary bg-primary/5' : 'hover:border-slate-700'}`}
                  >
                    <h3 className="text-xs font-bold text-white">{wf.name}</h3>
                    <p className="text-[11px] text-text-muted mt-1 leading-relaxed">{wf.description}</p>
                    <div className="flex items-center gap-1 mt-3">
                      <span className="text-[9px] text-slate-500">Nodes:</span>
                      {wf.definition?.nodes?.map((node: string) => (
                        <span key={node} className="px-1 py-0.5 rounded-sm bg-slate-800 text-[8px] text-slate-400 border border-slate-700 font-mono">
                          {node}
                        </span>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          </div>

          {/* Right panel: Orchestrator Playground */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-850">
                <div className="flex items-center space-x-2">
                  <Terminal className="w-5 h-5 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">Goal execution Playground</h2>
                    <p className="text-[11px] text-text-muted mt-0.5">Submit high-level goals and observe real-time agent coordination.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-2">
                <div>
                  <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1.5">User Goal / Instruction</label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="e.g. Calculate my budget value of 500 + 400 - 50..." 
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                    />
                    <Button onClick={handleRunGoal} disabled={runningGoal} className="shrink-0 space-x-1.5">
                      {runningGoal ? <LoadingSpinner size="sm" /> : <Play className="w-4 h-4 fill-white" />}
                      <span>Execute</span>
                    </Button>
                  </div>
                </div>
              </div>

              {/* Run Results and Trace */}
              {runResult && (
                <div className="space-y-4 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Execution Summary</h3>
                    <Badge variant={runResult.status === 'completed' ? 'success' : 'warning'}>
                      {runResult.status}
                    </Badge>
                  </div>

                  <div className="p-3 bg-slate-900 rounded-sm border border-slate-800 space-y-2">
                    <div className="flex items-start justify-between">
                      <span className="text-[10px] text-slate-500 font-semibold uppercase">Supervisor Verdict</span>
                    </div>
                    <p className="text-xs text-white leading-relaxed">{runResult.supervisor_review || 'Goal registered.'}</p>
                  </div>

                  {runResult.status === 'needs_approval' && (
                    <div className="p-4 border border-amber-500/20 bg-amber-500/5 rounded-sm flex items-start space-x-3">
                      <Lock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-semibold text-amber-400">Security Gate Triggered</h4>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          This request contains database query parameters. The transaction is held in a secure state until a system administrator reviews and confirms execution.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Trace Steps */}
                  {runResult.steps && runResult.steps.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-semibold uppercase text-text-muted tracking-wider">Agent Trace Map</h4>
                      <div className="space-y-3">
                        {runResult.steps.map((step: any, idx: number) => (
                          <div key={idx} className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center justify-center font-bold">
                                {idx + 1}
                              </div>
                              {idx < runResult.steps.length - 1 && <div className="w-0.5 flex-1 bg-slate-800" />}
                            </div>
                            <div className="flex-1 p-3.5 bg-slate-950/40 border border-slate-850 rounded-sm space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-white">{step.agent}</span>
                                {step.tool_used && (
                                  <Badge variant="accent" className="text-[9px] font-mono">{step.tool_used}</Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-300 leading-relaxed font-mono bg-slate-900/60 p-2 rounded-xs border border-slate-900">
                                {step.answer}
                              </p>
                              {step.result && (
                                <div className="text-[10px] text-text-muted">
                                  <span className="font-semibold text-slate-400">Tool Result:</span> {JSON.stringify(step.result)}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* 3. PENDING APPROVALS TAB */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-850">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                <div>
                  <h2 className="text-sm font-semibold text-white">Pending Human-in-the-loop Approvals</h2>
                  <p className="text-[11px] text-text-muted mt-0.5">Authorise or deny sensitive workflow actions (e.g. system SQL database access).</p>
                </div>
              </div>
            </div>

            {loadingApprovals ? (
              <div className="flex justify-center py-12"><LoadingSpinner /></div>
            ) : approvals.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No pending security approval requests found.
              </div>
            ) : (
              <div className="border border-slate-800 rounded-sm overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900/50 text-slate-400 border-b border-slate-800 font-semibold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Request ID</th>
                      <th className="p-3">Action Type</th>
                      <th className="p-3">Payload Data</th>
                      <th className="p-3">Created At</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-950/20">
                    {approvals.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-900/20 transition-colors">
                        <td className="p-3 font-mono text-[10px] text-slate-400">{req.id.slice(0, 8)}...</td>
                        <td className="p-3"><Badge variant="warning" className="text-[10px]">{req.action_type}</Badge></td>
                        <td className="p-3 font-mono text-[10px] text-slate-300 max-w-[200px] truncate">
                          {JSON.stringify(req.payload)}
                        </td>
                        <td className="p-3 text-slate-500">{new Date(req.created_at).toLocaleTimeString()}</td>
                        <td className="p-3 text-right">
                          <Button 
                            size="sm" 
                            variant="primary" 
                            onClick={() => setSelectedApproval(req)}
                          >
                            Review
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* 4. SELF-EVALUATIONS TAB */}
      {activeTab === 'evaluations' && (
        <div className="space-y-8">
          {/* Metrics summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <Card className="flex items-center space-x-4">
              <div className="p-3 bg-blue-500/10 rounded-sm text-blue-500"><ShieldCheck className="w-5.5 h-5.5" /></div>
              <div>
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Avg Groundedness</p>
                <h3 className="text-xl font-bold text-white mt-0.5">{avgGroundedness.toFixed(1)}%</h3>
              </div>
            </Card>

            <Card className="flex items-center space-x-4">
              <div className="p-3 bg-purple-500/10 rounded-sm text-purple-500"><Activity className="w-5.5 h-5.5" /></div>
              <div>
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Context Relevance</p>
                <h3 className="text-xl font-bold text-white mt-0.5">{avgRelevance.toFixed(1)}%</h3>
              </div>
            </Card>

            <Card className="flex items-center space-x-4">
              <div className="p-3 bg-emerald-500/10 rounded-sm text-emerald-500"><CheckCircle2 className="w-5.5 h-5.5" /></div>
              <div>
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Semantic Accuracy</p>
                <h3 className="text-xl font-bold text-white mt-0.5">{avgAccuracy.toFixed(1)}%</h3>
              </div>
            </Card>

            <Card className="flex items-center space-x-4">
              <div className="p-3 bg-amber-500/10 rounded-sm text-amber-500"><Sparkles className="w-5.5 h-5.5" /></div>
              <div>
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Confidence Score</p>
                <h3 className="text-xl font-bold text-white mt-0.5">{avgConfidence.toFixed(1)}%</h3>
              </div>
            </Card>
          </div>

          {/* Evaluations log table */}
          <Card className="space-y-4">
            <h2 className="text-xs font-semibold text-white uppercase tracking-wider">Self-Evaluation Telemetry Log</h2>
            
            {loadingEvals ? (
              <div className="flex justify-center py-8"><LoadingSpinner /></div>
            ) : evalLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No evaluation logs collected yet. Execute workflows to gather automated quality logs.
              </div>
            ) : (
              <div className="border border-slate-800 rounded-sm overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900/50 text-slate-400 border-b border-slate-800 font-semibold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Log ID</th>
                      <th className="p-3">Groundedness</th>
                      <th className="p-3">Relevance</th>
                      <th className="p-3">Completeness</th>
                      <th className="p-3">Accuracy</th>
                      <th className="p-3">Citation Quality</th>
                      <th className="p-3">Latency</th>
                      <th className="p-3">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-950/20 font-mono text-[11px]">
                    {evalLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-900/20 transition-colors">
                        <td className="p-3 text-[10px] text-slate-500">{log.id.slice(0, 8)}...</td>
                        <td className="p-3 text-blue-400">{(log.groundedness * 100).toFixed(0)}%</td>
                        <td className="p-3 text-purple-400">{(log.relevance * 100).toFixed(0)}%</td>
                        <td className="p-3 text-slate-300">{(log.completeness * 100).toFixed(0)}%</td>
                        <td className="p-3 text-emerald-400">{(log.accuracy * 100).toFixed(0)}%</td>
                        <td className="p-3 text-slate-300">{(log.citation_quality * 100).toFixed(0)}%</td>
                        <td className="p-3 text-slate-400">{log.latency_ms}ms</td>
                        <td className="p-3 text-amber-500 font-bold">{(log.confidence_score * 100).toFixed(0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* 5. MCP CONNECTORS TAB */}
      {activeTab === 'mcp' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Handshake Config */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="space-y-4">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4.5 h-4.5 text-primary" />
                MCP client Handshake
              </h3>
              
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Client Name</label>
                  <Input 
                    value={mcpClientName} 
                    onChange={(e) => setMcpClientName(e.target.value)} 
                    disabled={!!mcpSessionId}
                  />
                </div>

                {mcpSessionId ? (
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-sm space-y-1">
                    <span className="text-[9px] uppercase font-bold text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Session Active
                    </span>
                    <p className="text-[10px] text-slate-400 font-mono break-all mt-1">ID: {mcpSessionId}</p>
                  </div>
                ) : (
                  <Button onClick={handleConnectMcp} disabled={connectingMcp} className="w-full space-x-1.5">
                    {connectingMcp ? <LoadingSpinner size="sm" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>Initialize Session</span>
                  </Button>
                )}
              </div>
            </Card>
          </div>

          {/* Discovered Tools list */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="space-y-4">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Terminal className="w-4.5 h-4.5 text-primary" />
                Discovered Protocol Tools
              </h3>

              {!mcpSessionId ? (
                <div className="p-8 text-center border border-dashed border-slate-800 rounded-sm text-xs text-slate-500">
                  Connect MCP session to fetch available client tools.
                </div>
              ) : mcpTools.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No protocol tools discovered.
                </div>
              ) : (
                <div className="space-y-3">
                  {mcpTools.map((tool, idx) => (
                    <div key={idx} className="p-4 bg-slate-950/40 border border-slate-850 rounded-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white font-mono">{tool.name}</span>
                        <Badge variant="primary">Active</Badge>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{tool.description}</p>
                      {tool.input_schema && (
                        <div className="text-[10px] font-mono text-slate-500 bg-slate-900/60 p-2 rounded-xs border border-slate-900 mt-2">
                          <span className="font-semibold text-slate-400">Schema:</span> {JSON.stringify(tool.input_schema)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* CREATE AGENT MODAL */}
      <Modal isOpen={isAgentModalOpen} onClose={() => setIsAgentModalOpen(false)} title="Register Custom Agent Persona">
        <form onSubmit={handleCreateAgent} className="space-y-4">
          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Agent Name</label>
            <Input 
              placeholder="e.g. Advanced Sales Assistant" 
              value={newAgent.name}
              onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Agent Role (Identifier)</label>
            <Input 
              placeholder="e.g. sales_adv" 
              value={newAgent.role}
              onChange={(e) => setNewAgent({ ...newAgent, role: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Description</label>
            <Textarea 
              placeholder="Enter details on what this agent covers..." 
              value={newAgent.description}
              onChange={(e) => setNewAgent({ ...newAgent, description: e.target.value })}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Capabilities (Comma Separated)</label>
            <Input 
              placeholder="e.g. lead qualification, custom quotes" 
              value={capInput}
              onChange={(e) => {
                setCapInput(e.target.value);
                setNewAgent({ 
                  ...newAgent, 
                  capabilities: e.target.value.split(',').map(c => c.trim()).filter(Boolean) 
                });
              }}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Prompt Template</label>
            <Textarea 
              placeholder="System prompt instruction override..." 
              value={newAgent.prompt_template}
              onChange={(e) => setNewAgent({ ...newAgent, prompt_template: e.target.value })}
            />
          </div>

          <div className="pt-4 flex justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={() => setIsAgentModalOpen(false)}>Cancel</Button>
            <Button type="submit">Register Agent</Button>
          </div>
        </form>
      </Modal>

      {/* CREATE WORKFLOW MODAL */}
      <Modal isOpen={isWorkflowModalOpen} onClose={() => setIsWorkflowModalOpen(false)} title="Define Automated Workflow">
        <form onSubmit={handleCreateWorkflow} className="space-y-4">
          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Workflow Name</label>
            <Input 
              placeholder="e.g. ERP Inventory Verification" 
              value={newWorkflow.name}
              onChange={(e) => setNewWorkflow({ ...newWorkflow, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Description</label>
            <Textarea 
              placeholder="Describe what automated goals this workflow fulfills..." 
              value={newWorkflow.description}
              onChange={(e) => setNewWorkflow({ ...newWorkflow, description: e.target.value })}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-text-muted tracking-wider block mb-1">Execution nodes (Comma Separated)</label>
            <Input 
              placeholder="e.g. check_stock, calculate_total, notify_hr" 
              onChange={(e) => {
                const nodes = e.target.value.split(',').map(n => n.trim()).filter(Boolean);
                setNewWorkflow({ ...newWorkflow, definition: { nodes } });
              }}
            />
          </div>

          <div className="pt-4 flex justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={() => setIsWorkflowModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Workflow</Button>
          </div>
        </form>
      </Modal>

      {/* HITL REVIEW MODAL */}
      {selectedApproval && (
        <Modal 
          isOpen={!!selectedApproval} 
          onClose={() => setSelectedApproval(null)} 
          title="Review security Approval Request"
        >
          <div className="space-y-4">
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-sm space-y-2">
              <span className="text-[10px] text-slate-500 font-semibold uppercase">Action Type</span>
              <p className="text-xs font-bold text-white">{selectedApproval.action_type}</p>
            </div>

            <div className="p-3 bg-slate-900 border border-slate-800 rounded-sm space-y-2">
              <span className="text-[10px] text-slate-500 font-semibold uppercase">Payload / Target Args</span>
              <pre className="text-[10px] font-mono text-slate-300 whitespace-pre-wrap overflow-x-auto leading-relaxed max-h-[150px]">
                {JSON.stringify(selectedApproval.payload, null, 2)}
              </pre>
            </div>

            <div>
              <label className="text-[10px] font-semibold uppercase text-slate-500 tracking-wider block mb-1">Authorization Comment</label>
              <Textarea 
                placeholder="Provide a rationale for approving or denying this execution..." 
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />
            </div>

            <div className="pt-4 flex justify-end gap-2.5">
              <Button 
                type="button" 
                variant="danger" 
                onClick={() => handleReviewApproval(false)}
              >
                Reject Request
              </Button>
              <Button 
                type="button" 
                variant="success" 
                onClick={() => handleReviewApproval(true)}
              >
                Approve Request
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
