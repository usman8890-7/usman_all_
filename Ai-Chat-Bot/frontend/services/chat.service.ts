import { api } from './api';
import { Chat, Message, Attachment } from '../types';

const mapConversation = (conv: any): Chat => ({
  id: conv.id,
  title: conv.title,
  pinned: conv.is_pinned,
  updatedAt: new Date(conv.updated_at).toLocaleDateString(),
  messages: []
});

const mapMessage = (msg: any): Message => ({
  id: msg.id,
  role: msg.role === 'assistant' ? 'assistant' : 'user',
  content: msg.content,
  timestamp: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  rating: null,
  citations: msg.citations || []
});

export class ChatService {
  static async getChats(search?: string, pinnedOnly?: boolean): Promise<Chat[]> {
    const response = await api.get('/chat/conversations');
    let list = response.data.map(mapConversation);

    if (pinnedOnly) {
      list = list.filter((c: any) => c.pinned);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((c: any) => c.title.toLowerCase().includes(q));
    }

    return list;
  }

  static async getChat(id: string): Promise<Chat | null> {
    try {
      const response = await api.get(`/chat/conversations/${id}`);
      const conv = response.data;
      
      const msgsResponse = await api.get(`/chat/conversations/${id}/messages`);
      const messages = msgsResponse.data.map(mapMessage);

      return {
        ...mapConversation(conv),
        messages
      };
    } catch (err) {
      console.error('Failed to get chat', err);
      return null;
    }
  }

  static async createChat(): Promise<Chat> {
    const response = await api.post('/chat/conversations', {
      title: 'New Chat Session',
      model: 'qwen2.5-coder:1.5b'
    });
    return mapConversation(response.data);
  }

  static async deleteChat(id: string): Promise<void> {
    await api.delete(`/chat/conversations/${id}`);
  }

  static async togglePin(id: string, isPinned: boolean): Promise<Chat> {
    const response = await api.put(`/chat/conversations/${id}`, {
      is_pinned: isPinned
    });
    return mapConversation(response.data);
  }

  // REST fallback for blocking message sending
  static async sendMessage(id: string, content: string): Promise<Message> {
    const response = await api.post(`/chat/conversations/${id}/messages`, {
      content
    });
    return mapMessage(response.data);
  }

  static async rateMessage(chatId: string, messageId: string, rating: 'like' | 'dislike'): Promise<void> {
    // Keep it local/simulated as backend message model does not support rating columns
  }
}

