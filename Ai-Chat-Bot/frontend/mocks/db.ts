import { 
  User, 
  Chat, 
  Article, 
  FAQItem, 
  DocItem, 
  CrawledPage, 
  TrainingJob, 
  SystemStats, 
  NotificationItem, 
  BillingDetails, 
  WorkspaceSettings 
} from '../types';

import { 
  initialChats, 
  initialArticles, 
  initialFAQs, 
  initialDocs, 
  initialCrawlerPages, 
  initialTrainingJobs, 
  mockStats 
} from '../services/mockData';

export interface MockDatabase {
  users: User[];
  chats: Chat[];
  articles: Article[];
  faqs: FAQItem[];
  documents: DocItem[];
  crawlerPages: CrawledPage[];
  trainingJobs: TrainingJob[];
  stats: SystemStats;
  notifications: NotificationItem[];
  billing: BillingDetails;
  settings: WorkspaceSettings;
}

const STORAGE_KEY = 'enterprise_ai_mock_db';

const defaultUsers: User[] = [
  {
    id: 'u-1',
    name: 'Usman Rauf',
    email: 'admin@company.com',
    role: 'admin',
    status: 'active',
    companyName: 'Enterprise AI Corp',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80',
    createdAt: '2026-07-01'
  },
  {
    id: 'u-2',
    name: 'Jane Owner',
    email: 'owner@company.com',
    role: 'owner',
    status: 'active',
    companyName: 'Enterprise AI Corp',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80',
    createdAt: '2026-07-01'
  },
  {
    id: 'u-3',
    name: 'Sarah Agent',
    email: 'agent@company.com',
    role: 'agent',
    status: 'active',
    companyName: 'Enterprise AI Corp',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80',
    createdAt: '2026-07-15'
  }
];

const defaultNotifications: NotificationItem[] = [
  {
    id: 'n-1',
    title: 'Model Training Complete',
    message: 'Support Model v1.2 Fine-tune has compiled successfully on GPU node #4.',
    type: 'success',
    read: false,
    createdAt: '10 mins ago'
  },
  {
    id: 'n-2',
    title: 'Crawler Alert',
    message: 'Scraping target "https://docs.enterprise-ai.com/broken-link" failed with 404.',
    type: 'error',
    read: false,
    createdAt: '2 hours ago'
  },
  {
    id: 'n-3',
    title: 'Document Processing',
    message: 'Document "product_catalog_raw.csv" has been chunked and indexed.',
    type: 'info',
    read: true,
    createdAt: 'Yesterday'
  }
];

const defaultBilling: BillingDetails = {
  planName: 'Pro',
  price: 49,
  billingPeriod: 'monthly',
  nextBillingDate: '2026-08-25',
  usage: {
    agents: { current: 3, limit: 10 },
    crawls: { current: 124, limit: 2500 },
    queries: { current: 32410, limit: 50000 }
  },
  invoices: [
    { id: 'inv-1024', date: '2026-07-25', amount: 49, status: 'paid', downloadUrl: '#' },
    { id: 'inv-1023', date: '2026-06-25', amount: 49, status: 'paid', downloadUrl: '#' },
    { id: 'inv-1022', date: '2026-05-25', amount: 49, status: 'paid', downloadUrl: '#' }
  ]
};

const defaultSettings: WorkspaceSettings = {
  appName: 'Enterprise AI',
  primaryColor: '#3b82f6',
  language: 'en',
  theme: 'dark',
  chatWidgetHeader: 'Enterprise AI Support',
  chatWidgetAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=100&q=80',
  chatWelcomeMessage: 'Hi there! 👋 How can we help you today?',
  apiKeyList: [
    { id: 'key-1', name: 'Production Chatbot Integration', key: 'ea_live_8f3d...e4a7', createdAt: '2026-07-10' },
    { id: 'key-2', name: 'Testing Agent Playground', key: 'ea_test_901c...240b', createdAt: '2026-07-22' }
  ],
  notifications: {
    emailAlerts: true,
    weeklySummary: false,
    systemUpdates: true
  },
  security: {
    twoFactorEnabled: false,
    ipWhitelist: '',
    sessionTimeout: 60
  }
};

const initialDb: MockDatabase = {
  users: defaultUsers,
  chats: initialChats,
  articles: initialArticles,
  faqs: initialFAQs,
  documents: initialDocs,
  crawlerPages: initialCrawlerPages,
  trainingJobs: initialTrainingJobs,
  stats: mockStats,
  notifications: defaultNotifications,
  billing: defaultBilling,
  settings: defaultSettings
};

export const getDb = (): MockDatabase => {
  if (typeof window === 'undefined') return initialDb;
  
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDb));
    return initialDb;
  }
  
  try {
    return JSON.parse(saved);
  } catch (err) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDb));
    return initialDb;
  }
};

export const saveDb = (db: MockDatabase) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
};

export const resetDb = () => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDb));
};
