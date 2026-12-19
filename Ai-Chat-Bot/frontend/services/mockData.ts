import { Chat, Article, FAQItem, DocItem, CrawledPage, TrainingJob, SystemStats } from '../types';

export const mockStats: SystemStats = {
  messagesCount: 48250,
  messagesChange: 12.8,
  visitorsCount: 18400,
  visitorsChange: 8.2,
  docsCount: 324,
  docsChange: 24.1,
  accuracyRate: 94.6,
  accuracyChange: 1.5,
};

export const initialChats: Chat[] = [
  {
    id: 'chat-1',
    title: 'How to configure OAuth2?',
    pinned: true,
    category: 'Integrations',
    updatedAt: '10 mins ago',
    messages: [
      {
        id: 'msg-1-1',
        role: 'user',
        content: 'Hi, I need help setting up OAuth2 authentication for the Enterprise AI Chatbot. What are the key redirect URIs?',
        timestamp: '10:15 AM'
      },
      {
        id: 'msg-1-2',
        role: 'assistant',
        content: 'Hello! To set up OAuth2, you need to configure the redirect URIs in your identity provider (e.g., Auth0, Okta, or Azure AD). \n\nHere is the default format:\n\n```bash\nhttps://api.enterprise-ai.com/v1/auth/oauth2/callback\n```\n\n### Step-by-step configuration:\n1. Register your client application in your OAuth provider.\n2. Obtain the `Client ID` and `Client Secret`.\n3. Add the callback URI mentioned above in the authorized redirection field.\n4. Input the keys into the Settings panel of the chatbot dashboard.',
        timestamp: '10:16 AM'
      }
    ]
  },
  {
    id: 'chat-2',
    title: 'CSS flexbox centering issues',
    pinned: false,
    category: 'Layouts',
    updatedAt: '2 hours ago',
    messages: [
      {
        id: 'msg-2-1',
        role: 'user',
        content: 'How do I center a div using CSS flexbox? Provide a code example.',
        timestamp: '8:30 AM'
      },
      {
        id: 'msg-2-2',
        role: 'assistant',
        content: 'Centering a div with Flexbox is highly efficient. You can achieve both horizontal and vertical alignment by setting the container to `display: flex`, and then using `justify-content` and `align-items` properties.\n\nHere is the CSS snippet:\n\n```css\n.container {\n  display: flex;\n  justify-content: center; /* Horizontally centers children */\n  align-items: center;     /* Vertically centers children */\n  height: 100vh;           /* Give the container height */\n}\n```\n\nOr if you are using **Tailwind CSS**:\n```html\n<div class="flex items-center justify-center h-screen">\n  <div>Centered content!</div>\n</div>\n```',
        timestamp: '8:31 AM'
      }
    ]
  },
  {
    id: 'chat-3',
    title: 'Billing questions on Enterprise plan',
    pinned: true,
    category: 'Billing',
    updatedAt: '1 day ago',
    messages: [
      {
        id: 'msg-3-1',
        role: 'user',
        content: 'Is there a limit to how many crawling jobs I can run on the Enterprise plan?',
        timestamp: 'Yesterday'
      },
      {
        id: 'msg-3-2',
        role: 'assistant',
        content: 'On the **Enterprise plan**, website crawling jobs are virtually unlimited. However, to prevent overloading target servers, we apply a rate limit of 10 concurrent domain crawls per workspace. If you require higher concurrency, please contact support and we can whitelist your domains.',
        timestamp: 'Yesterday'
      }
    ]
  }
];

export const initialArticles: Article[] = [
  {
    id: 'art-1',
    title: 'Getting Started with Enterprise AI Agent API',
    category: 'Developer API',
    content: 'Welcome to the Developer API guide. This document explains how to generate API Keys, execute chats programmatically, and customize your agent parameters.',
    tags: ['api', 'sdk', 'quickstart'],
    status: 'published',
    updatedAt: '2026-07-20'
  },
  {
    id: 'art-2',
    title: 'Training models with custom PDF data',
    category: 'Model Training',
    content: 'Learn how to upload PDFs, run custom parsing scripts, chunk content, and feed it into our RAG fine-tuning pipeline to achieve over 95% response accuracy.',
    tags: ['training', 'pdf', 'rag'],
    status: 'published',
    updatedAt: '2026-07-22'
  },
  {
    id: 'art-3',
    title: 'Billing FAQs & Subscription Plans',
    category: 'Billing & Settings',
    content: 'Details about billing cycles, seat counts, data ingestion costs, and payment methods available for corporate and enterprise customers.',
    tags: ['billing', 'invoice', 'enterprise'],
    status: 'draft',
    updatedAt: '2026-07-24'
  }
];

export const initialFAQs: FAQItem[] = [
  {
    id: 'faq-1',
    question: 'How secure is my data in the AI platform?',
    answer: 'All data is encrypted in transit using TLS 1.3 and at rest with AES-256. We comply with SOC2 Type II, GDPR, and HIPAA compliance protocols.',
    category: 'Security',
    status: 'active',
    updatedAt: '2026-07-25'
  },
  {
    id: 'faq-2',
    question: 'Can I integrate custom database tables for RAG?',
    answer: 'Yes! Using our website crawler, custom API hooks, or direct PostgreSQL/MongoDB connector, you can synchronize database rows into the knowledge base.',
    category: 'Integrations',
    status: 'active',
    updatedAt: '2026-07-24'
  },
  {
    id: 'faq-3',
    question: 'How do I cancel my plan?',
    answer: 'Go to Settings > Billing, and click "Cancel Subscription". You will retain access until the end of your billing cycle.',
    category: 'Billing',
    status: 'inactive',
    updatedAt: '2026-07-15'
  }
];

export const initialDocs: DocItem[] = [
  {
    id: 'doc-1',
    name: 'security_audit_report_2026.pdf',
    size: 2450000,
    type: 'application/pdf',
    status: 'indexed',
    progress: 100,
    updatedAt: '1 hr ago'
  },
  {
    id: 'doc-2',
    name: 'onboarding_guide_customer_support.docx',
    size: 1120000,
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    status: 'processing',
    progress: 45,
    updatedAt: '5 mins ago'
  },
  {
    id: 'doc-3',
    name: 'product_catalog_raw.csv',
    size: 450000,
    type: 'text/csv',
    status: 'uploaded',
    progress: 100,
    updatedAt: 'Just now'
  }
];

export const initialCrawlerPages: CrawledPage[] = [
  { id: 'crawl-1', url: 'https://docs.enterprise-ai.com/introduction', status: 'success', wordCount: 1240, updatedAt: '3 mins ago' },
  { id: 'crawl-2', url: 'https://docs.enterprise-ai.com/getting-started', status: 'success', wordCount: 940, updatedAt: '3 mins ago' },
  { id: 'crawl-3', url: 'https://docs.enterprise-ai.com/api-reference', status: 'success', wordCount: 3820, updatedAt: '2 mins ago' },
  { id: 'crawl-4', url: 'https://docs.enterprise-ai.com/broken-link', status: 'failed', errorMessage: '404 Page Not Found', updatedAt: '2 mins ago' }
];

export const initialTrainingJobs: TrainingJob[] = [
  {
    id: 'job-1',
    name: 'Support Model v1.2 Fine-tune',
    status: 'completed',
    progress: 100,
    epochs: 10,
    loss: 0.12,
    accuracy: 96.4,
    logs: [
      'Initializing custom fine-tune job on GPU cluster...',
      'Injesting 45,000 chat pairs and FAQ files...',
      'Starting training - 10 Epochs scheduled.',
      'Epoch 1/10 - Loss: 0.85 - Accuracy: 78.4%',
      'Epoch 5/10 - Loss: 0.34 - Accuracy: 89.2%',
      'Epoch 10/10 - Loss: 0.12 - Accuracy: 96.4%',
      'Training completed successfully. Base model deployed to staging.'
    ],
    createdAt: '3 hours ago'
  },
  {
    id: 'job-2',
    name: 'RAG Knowledge Ingestion Scheduler',
    status: 'running',
    progress: 60,
    epochs: 1,
    loss: 0.22,
    accuracy: 94.1,
    logs: [
      'Scanning knowledge base documents for dirty elements...',
      'Detected 3 new PDF resources. Ingesting chunks...',
      'Creating embeddings using text-embedding-3-large...',
      'Upserting vector metadata. 600 vectors processed...'
    ],
    createdAt: 'Just now'
  }
];

export const mockFAQCategories = ['Security', 'Integrations', 'Billing', 'General', 'Model Parameters'];
export const mockArticleCategories = ['Developer API', 'Model Training', 'Billing & Settings', 'General Support'];
export const mockTags = ['api', 'sdk', 'quickstart', 'training', 'pdf', 'rag', 'billing', 'invoice', 'enterprise', 'security', 'oauth2'];

export const suggestedPrompts = [
  { label: 'Setup OAuth2 Redirection', icon: 'key' },
  { label: 'Optimize custom vector chunks', icon: 'file-text' },
  { label: 'Check crawler rate limits', icon: 'globe' },
  { label: 'How does fine-tuning work?', icon: 'cpu' }
];

// Helper to simulate chatbot response
export const generateBotResponse = (userPrompt: string): string => {
  const promptLower = userPrompt.toLowerCase();
  
  if (promptLower.includes('hello') || promptLower.includes('hi')) {
    return 'Hello! I am your Enterprise AI Assistant. How can I assist you with your customer support integration, RAG pipeline, or settings today?';
  }
  if (promptLower.includes('oauth') || promptLower.includes('api')) {
    return 'To configure integrations or access keys:\n1. Navigate to **Settings > API Keys** to generate a token.\n2. Go to **Settings > Integrations** to link Slack, HubSpot, or Zendesk.\n\nLet me know if you need code snippets!';
  }
  if (promptLower.includes('craw') || promptLower.includes('website')) {
    return 'To scan website details, enter a URL on the **Crawler** page. The system will ingest text, strip HTML markup, index the keywords, and load it into your active vector database context automatically.';
  }
  if (promptLower.includes('code') || promptLower.includes('example')) {
    return 'Here is a quick Javascript snippet showing how to fetch completion lists from the agent API:\n\n```javascript\nconst response = await fetch("https://api.enterprise-ai.com/v1/chat", {\n  method: "POST",\n  headers: {\n    "Authorization": "Bearer YOUR_API_KEY",\n    "Content-Type": "application/json"\n  },\n  body: JSON.stringify({\n    message: "How can I import billing logs?",\n    stream: false\n  })\n});\nconst data = await response.json();\nconsole.log(data.reply);\n```';
  }
  
  return `Thanks for asking! I've received your query: "${userPrompt}". Since this is a frontend prototype, I'm simulating a response. In Phase 2, this text will connect to our live LLM backend using your RAG knowledge base.`;
};
