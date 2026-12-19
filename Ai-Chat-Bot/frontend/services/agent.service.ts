import { api } from './api';

export interface Agent {
  id: string;
  name: string;
  description: string;
  role: string;
  capabilities: string[];
  allowed_tools: string[];
  prompt_template?: string;
  status: string;
  version: string;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  definition: any;
  created_at: string;
}

export interface ApprovalRequest {
  id: string;
  action_type: string;
  payload: any;
  status: string;
  created_at: string;
}

export interface EvaluationLog {
  id: string;
  groundedness: number;
  relevance: number;
  completeness: number;
  accuracy: number;
  citation_quality: number;
  confidence_score: number;
  latency_ms: number;
  evaluator: string;
}

export const agentService = {
  getAgents: async (): Promise<Agent[]> => {
    const res = await api.get('/agents');
    return res.data;
  },

  createAgent: async (payload: Partial<Agent>): Promise<Agent> => {
    const res = await api.post('/agents', payload);
    return res.data;
  },

  deleteAgent: async (agentId: string): Promise<void> => {
    await api.delete(`/agents/${agentId}`);
  },

  getWorkflows: async (): Promise<Workflow[]> => {
    const res = await api.get('/workflows');
    return res.data;
  },

  createWorkflow: async (payload: Partial<Workflow>): Promise<Workflow> => {
    const res = await api.post('/workflows', payload);
    return res.data;
  },

  runWorkflowGoal: async (goal: string): Promise<any> => {
    const res = await api.post('/workflows/run', { goal });
    return res.data;
  },

  getTools: async (): Promise<any[]> => {
    const res = await api.get('/tools');
    return res.data;
  },

  getPromptTemplates: async (): Promise<any[]> => {
    const res = await api.get('/prompts/templates');
    return res.data;
  },

  savePromptTemplate: async (payload: any): Promise<any> => {
    const res = await api.post('/prompts/templates', payload);
    return res.data;
  },

  getFeedback: async (): Promise<any[]> => {
    const res = await api.get('/feedback');
    return res.data;
  },

  submitFeedback: async (payload: any): Promise<any> => {
    const res = await api.post('/feedback', payload);
    return res.data;
  },

  getEvaluationLogs: async (): Promise<EvaluationLog[]> => {
    const res = await api.get('/evaluation');
    return res.data;
  },

  getPendingApprovals: async (): Promise<ApprovalRequest[]> => {
    const res = await api.get('/tasks/approvals');
    return res.data;
  },

  reviewApproval: async (requestId: string, approved: boolean, comment?: string): Promise<any> => {
    const res = await api.post(`/tasks/approvals/${requestId}/review`, { approved, comment });
    return res.data;
  },

  establishMcpSession: async (clientName: string, scopes: string[]): Promise<any> => {
    const res = await api.post('/mcp/session', { client_name: clientName, scopes });
    return res.data;
  },

  discoverMcpTools: async (sessionId: string): Promise<any[]> => {
    const res = await api.get(`/mcp/session/${sessionId}/tools`);
    return res.data;
  }
};
