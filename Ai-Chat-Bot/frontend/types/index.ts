export interface Attachment {
  name: string;
  size: string;
  type: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  rating?: 'like' | 'dislike' | null;
  attachments?: Attachment[];
  citations?: any[];
}

export interface Chat {
  id: string;
  title: string;
  category?: string;
  pinned: boolean;
  messages: Message[];
  updatedAt: string;
}

export interface Article {
  id: string;
  title: string;
  category: string;
  content: string;
  tags: string[];
  status: 'published' | 'draft';
  updatedAt: string;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  status: 'active' | 'inactive';
  updatedAt: string;
}

export interface DocItem {
  id: string;
  name: string;
  size: number;
  type: string;
  status: 'uploaded' | 'processing' | 'indexed' | 'failed';
  progress: number;
  updatedAt: string;
}

export interface CrawledPage {
  id: string;
  url: string;
  status: 'success' | 'failed' | 'crawling';
  wordCount?: number;
  errorMessage?: string;
  updatedAt: string;
}

export interface TrainingJob {
  id: string;
  name: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'paused';
  progress: number;
  epochs: number;
  loss?: number;
  accuracy?: number;
  logs: string[];
  createdAt: string;
}

export interface SystemStats {
  messagesCount: number;
  messagesChange: number;
  visitorsCount: number;
  visitorsChange: number;
  docsCount: number;
  docsChange: number;
  accuracyRate: number;
  accuracyChange: number;
}

// Phase 2 Type Additions

export type UserRole = 'owner' | 'admin' | 'agent';
export type UserStatus = 'active' | 'inactive' | 'pending';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  companyName?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  createdAt: string;
}

export interface Invoice {
  id: string;
  date: string;
  amount: number;
  status: 'paid' | 'pending' | 'failed';
  downloadUrl: string;
}

export interface BillingDetails {
  planName: 'Free' | 'Pro' | 'Enterprise';
  price: number;
  billingPeriod: 'monthly' | 'yearly';
  nextBillingDate: string;
  usage: {
    agents: { current: number; limit: number };
    crawls: { current: number; limit: number };
    queries: { current: number; limit: number };
  };
  invoices: Invoice[];
}

export interface WorkspaceSettings {
  appName: string;
  primaryColor: string;
  language: string;
  theme: 'light' | 'dark' | 'system';
  chatWidgetHeader: string;
  chatWidgetAvatar: string;
  chatWelcomeMessage: string;
  apiKeyList: { id: string; name: string; key: string; createdAt: string }[];
  notifications: {
    emailAlerts: boolean;
    weeklySummary: boolean;
    systemUpdates: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
    ipWhitelist: string;
    sessionTimeout: number;
  };
}
