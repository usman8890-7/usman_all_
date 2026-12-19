import { api } from './api';

export interface Channel {
  id: string;
  name: string;
  type: string;
  is_enabled: boolean;
  config: any;
  created_at: string;
}

export interface Contact {
  id: string;
  channel: string;
  external_id: string;
  display_name?: string;
  phone?: string;
  email?: string;
  language: string;
  timezone: string;
  status: string;
  conversation_count: number;
  last_seen: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  mode: string;
  status: string;
  contact_id?: string;
  channel_id?: string;
  assigned_to?: string;
  created_at: string;
}

export interface Broadcast {
  id: string;
  name: string;
  channels: string[];
  message_template: string;
  status: string;
  scheduled_at?: string;
  sent_at?: string;
  created_at: string;
}

export interface WebhookConfiguration {
  id: string;
  url: string;
  secret_key: string;
  events: string[];
  is_enabled: boolean;
  created_at: string;
}

export interface WebhookLog {
  id: string;
  webhook_config_id: string;
  event_type: string;
  payload: any;
  response_status?: number;
  response_body?: string;
  retry_count: number;
  status: string;
  created_at: string;
}

export interface MessageTemplate {
  id: string;
  name: string;
  category: string;
  language: string;
  content: string;
  variables: string[];
  status: string;
  created_at: string;
}

export const omnichannelService = {
  // Channels
  getChannels: async (): Promise<Channel[]> => {
    const res = await api.get('/channels');
    return res.data;
  },
  createChannel: async (payload: Partial<Channel>): Promise<Channel> => {
    const res = await api.post('/channels', payload);
    return res.data;
  },
  deleteChannel: async (channelId: string): Promise<void> => {
    await api.delete(`/channels/${channelId}`);
  },
  testChannelConnection: async (channelId: string): Promise<any> => {
    const res = await api.post(`/channels/${channelId}/test`);
    return res.data;
  },

  // Contacts
  getContacts: async (): Promise<Contact[]> => {
    const res = await api.get('/contacts');
    return res.data;
  },
  createContact: async (payload: Partial<Contact>): Promise<Contact> => {
    const res = await api.post('/contacts', payload);
    return res.data;
  },

  // Conversations & Messages
  getConversations: async (): Promise<Conversation[]> => {
    const res = await api.get('/conversations');
    return res.data;
  },
  getConversationMessages: async (conversationId: string): Promise<Message[]> => {
    const res = await api.get(`/conversations/${conversationId}/messages`);
    return res.data;
  },
  updateConversation: async (conversationId: string, payload: Partial<Conversation>): Promise<Conversation> => {
    const res = await api.put(`/conversations/${conversationId}`, payload);
    return res.data;
  },

  // Templates
  getTemplates: async (): Promise<MessageTemplate[]> => {
    const res = await api.get('/templates');
    return res.data;
  },
  createTemplate: async (payload: Partial<MessageTemplate>): Promise<MessageTemplate> => {
    const res = await api.post('/templates', payload);
    return res.data;
  },

  // Broadcasts
  getBroadcasts: async (): Promise<Broadcast[]> => {
    const res = await api.get('/broadcast');
    return res.data;
  },
  createBroadcast: async (payload: Partial<Broadcast>): Promise<Broadcast> => {
    const res = await api.post('/broadcast', payload);
    return res.data;
  },

  // Webhooks
  getWebhooks: async (): Promise<WebhookConfiguration[]> => {
    const res = await api.get('/webhooks');
    return res.data;
  },
  registerWebhook: async (payload: Partial<WebhookConfiguration>): Promise<WebhookConfiguration> => {
    const res = await api.post('/webhooks', payload);
    return res.data;
  },
  getWebhookLogs: async (): Promise<WebhookLog[]> => {
    const res = await api.get('/webhooks/logs');
    return res.data;
  },

  // Voice AI
  transcribeVoice: async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/voice/transcribe', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },
  synthesizeVoice: async (text: string): Promise<any> => {
    const formData = new FormData();
    formData.append('text', text);
    const res = await api.post('/voice/synthesize', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  // Live Chat Takeover
  escalateConversation: async (conversationId: string): Promise<Conversation> => {
    const res = await api.post(`/livechat/${conversationId}/escalate`);
    return res.data;
  },
  restoreAITakeover: async (conversationId: string): Promise<Conversation> => {
    const res = await api.post(`/livechat/${conversationId}/restore-ai`);
    return res.data;
  },
  assignAgent: async (conversationId: string, agentId: string): Promise<Conversation> => {
    const formData = new FormData();
    formData.append('agent_id', agentId);
    const res = await api.post(`/livechat/${conversationId}/assign`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },
  getLiveChatTickets: async (): Promise<Conversation[]> => {
    const res = await api.get('/livechat/tickets');
    return res.data;
  }
};
