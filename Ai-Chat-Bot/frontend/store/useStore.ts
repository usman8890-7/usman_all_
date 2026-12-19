import { create } from 'zustand';
import { Chat, Message, Article, FAQItem, DocItem, CrawledPage, TrainingJob, SystemStats, Attachment } from '../types';
import { ChatService } from '../services/chat.service';
import { 
  initialChats, 
  initialArticles, 
  initialFAQs, 
  initialDocs, 
  initialCrawlerPages, 
  initialTrainingJobs, 
  mockStats,
  generateBotResponse
} from '../services/mockData';

interface AppState {
  // Stats
  stats: SystemStats;
  
  // Chats
  chats: Chat[];
  activeChatId: string | null;
  isTyping: boolean;
  
  // Knowledge Base Articles
  articles: Article[];
  
  // FAQs
  faqs: FAQItem[];
  
  // Documents
  documents: DocItem[];
  
  // Crawler
  crawlerPages: CrawledPage[];
  isCrawling: boolean;
  crawlingUrl: string;
  crawlingProgress: number;
  
  // Training
  trainingJobs: TrainingJob[];
  
  // Settings / Widget Customization
  settings: {
    appName: string;
    primaryColor: string;
    chatWidgetHeader: string;
    chatWidgetAvatar: string;
    chatWelcomeMessage: string;
    apiKeyList: { id: string; name: string; key: string; createdAt: string }[];
  };

  // Actions
  // Chats Actions
  loadChats: () => Promise<void>;
  selectChat: (id: string) => Promise<void>;
  createChat: () => Promise<void>;
  deleteChat: (id: string) => Promise<void>;
  togglePin: (id: string) => Promise<void>;
  sendMessage: (content: string, attachments?: Attachment[], skipBotReply?: boolean) => Promise<void>;
  regenerateMessage: () => string | null;
  rateMessage: (messageId: string, rating: 'like' | 'dislike') => void;
  addBotMessage: (chatId: string, message: Message) => void;
  setTyping: (isTyping: boolean) => void;
  appendStreamingToken: (chatId: string, token: string) => void;
  setStreamingCitations: (chatId: string, citations: any[]) => void;
  finalizeStreamingMessage: (chatId: string, messageId: string, finalContent?: string, citations?: any[]) => void;
  
  // Article Actions
  addArticle: (article: Omit<Article, 'id' | 'updatedAt'>) => void;
  updateArticle: (article: Article) => void;
  deleteArticle: (id: string) => void;
  
  // FAQ Actions
  addFAQ: (faq: Omit<FAQItem, 'id' | 'updatedAt'>) => void;
  updateFAQ: (faq: FAQItem) => void;
  deleteFAQ: (id: string) => void;
  bulkDeleteFAQs: (ids: string[]) => void;
  
  // Document Actions
  uploadDocument: (name: string, size: number, type: string) => void;
  deleteDocument: (id: string) => void;
  
  // Crawler Actions
  startCrawl: (url: string) => void;
  deleteCrawl: (id: string) => void;
  
  // Training Actions
  startTraining: (name: string, skipSimulation?: boolean) => string;
  pauseTraining: (id: string) => void;
  cancelTraining: (id: string) => void;
  updateJobProgress: (jobId: string, progress: number, log: string) => void;
  
  // Settings Actions
  updateSettings: (key: string, value: any) => void;
  generateApiKey: (name: string) => void;
  revokeApiKey: (id: string) => void;
}

import { getDb, saveDb } from '../mocks/db';

export const useStore = create<AppState>((originalSet, get) => {
  // Initialize from persistent mock database if available
  const db = typeof window !== 'undefined' ? getDb() : {
    stats: mockStats,
    chats: initialChats,
    articles: initialArticles,
    faqs: initialFAQs,
    documents: initialDocs,
    crawlerPages: initialCrawlerPages,
    trainingJobs: initialTrainingJobs,
    settings: {
      appName: 'Enterprise AI',
      primaryColor: '#3b82f6',
      chatWidgetHeader: 'Enterprise AI Support',
      chatWidgetAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=100&q=80',
      chatWelcomeMessage: 'Hi there! 👋 How can we help you today?',
      apiKeyList: [
        { id: 'key-1', name: 'Production Chatbot Integration', key: 'ea_live_8f3d...e4a7', createdAt: '2026-07-10' },
        { id: 'key-2', name: 'Testing Agent Playground', key: 'ea_test_901c...240b', createdAt: '2026-07-22' }
      ]
    }
  };

  const wrappedSet = (
    partial: AppState | Partial<AppState> | ((state: AppState) => AppState | Partial<AppState>),
    replace?: boolean
  ) => {
    originalSet(partial as any, replace as any);
    if (typeof window !== 'undefined') {
      const newState = get();
      const currentDb = getDb();
      currentDb.stats = newState.stats;
      currentDb.chats = newState.chats;
      currentDb.articles = newState.articles;
      currentDb.faqs = newState.faqs;
      currentDb.documents = newState.documents;
      currentDb.crawlerPages = newState.crawlerPages;
      currentDb.trainingJobs = newState.trainingJobs;
      currentDb.settings = newState.settings as any;
      saveDb(currentDb);
    }
  };

  return {
    stats: db.stats,
    chats: db.chats,
    activeChatId: db.chats[0]?.id || null,
    isTyping: false,
    articles: db.articles,
    faqs: db.faqs,
    documents: db.documents,
    crawlerPages: db.crawlerPages,
    isCrawling: false,
    crawlingUrl: '',
    crawlingProgress: 0,
    trainingJobs: db.trainingJobs,
    settings: db.settings as any,

    loadChats: async () => {
      try {
        const list = await ChatService.getChats();
        wrappedSet({ chats: list });
        if (list.length > 0) {
          const activeId = get().activeChatId;
          if (!activeId || !list.some((c) => c.id === activeId)) {
            await get().selectChat(list[0].id);
          } else {
            await get().selectChat(activeId);
          }
        }
      } catch (err) {
        console.error('Failed to load chats', err);
      }
    },

    selectChat: async (id) => {
      wrappedSet({ activeChatId: id, isTyping: false });
      try {
        const fullChat = await ChatService.getChat(id);
        if (fullChat) {
          wrappedSet((state) => ({
            chats: state.chats.map((c) => c.id === id ? { ...c, messages: fullChat.messages } : c)
          }));
        }
      } catch (err) {
        console.error('Failed to load chat messages', err);
      }
    },

    addBotMessage: (chatId, message) => wrappedSet((state: AppState) => ({
      chats: state.chats.map((c) => 
        c.id === chatId ? { ...c, messages: [...c.messages, message], updatedAt: 'Just now' } : c
      ),
      isTyping: false
    })),

    setTyping: (isTyping) => wrappedSet({ isTyping }),
    
    createChat: async () => {
      try {
        const newChat = await ChatService.createChat();
        wrappedSet((state: AppState) => ({
          chats: [newChat, ...state.chats],
          activeChatId: newChat.id
        }));
      } catch (err) {
        console.error('Failed to create chat', err);
      }
    },

    deleteChat: async (id) => {
      try {
        await ChatService.deleteChat(id);
        wrappedSet((state) => {
          const filtered = state.chats.filter((c) => c.id !== id);
          let nextActive = state.activeChatId;
          if (state.activeChatId === id) {
            nextActive = filtered.length > 0 ? filtered[0].id : null;
          }
          return { chats: filtered, activeChatId: nextActive };
        });
      } catch (err) {
        console.error('Failed to delete chat', err);
      }
    },

    togglePin: async (id) => {
      const chat = get().chats.find((c) => c.id === id);
      if (!chat) return;
      try {
        const updated = await ChatService.togglePin(id, !chat.pinned);
        wrappedSet((state) => ({
          chats: state.chats.map((c) => c.id === id ? { ...c, pinned: updated.pinned } : c)
        }));
      } catch (err) {
        console.error('Failed to toggle pin status', err);
      }
    },

    sendMessage: async (content, attachments, skipBotReply) => {
      const { activeChatId } = get();
      if (!activeChatId) return;

      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMsg: Message = {
        id: `msg-user-${Date.now()}`,
        role: 'user',
        content,
        timestamp,
        attachments
      };

      wrappedSet((state) => ({
        chats: state.chats.map((c) => {
          if (c.id === activeChatId) {
            const isDefaultTitle = c.title === 'New Chat Session';
            return {
              ...c,
              title: isDefaultTitle ? (content.substring(0, 30) + (content.length > 30 ? '...' : '')) : c.title,
              messages: [...c.messages, userMsg],
              updatedAt: 'Just now'
            };
          }
          return c;
        }),
        isTyping: true
      }));

      if (skipBotReply) return;

      // REST fallback mode (blocking response)
      try {
        const botMsg = await ChatService.sendMessage(activeChatId, content);
        wrappedSet((state) => ({
          chats: state.chats.map((c) => 
            c.id === activeChatId ? { ...c, messages: [...c.messages, botMsg], updatedAt: 'Just now' } : c
          ),
          isTyping: false
        }));
      } catch (err) {
        console.error('REST fallback send message failed', err);
        wrappedSet({ isTyping: false });
      }
    },

    regenerateMessage: () => {
      const { activeChatId, chats } = get();
      if (!activeChatId) return null;

      const activeChat = chats.find(c => c.id === activeChatId);
      if (!activeChat || activeChat.messages.length === 0) return null;

      const msgs = [...activeChat.messages];
      let lastUserIndex = -1;
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === 'user') {
          lastUserIndex = i;
          break;
        }
      }

      if (lastUserIndex === -1) return null;
      const userContent = msgs[lastUserIndex].content;
      const trimmedMessages = msgs.slice(0, lastUserIndex + 1);

      wrappedSet((state) => ({
        chats: state.chats.map((c) => 
          c.id === activeChatId ? { ...c, messages: trimmedMessages, updatedAt: 'Just now' } : c
        ),
        isTyping: true
      }));

      return userContent;
    },

    appendStreamingToken: (chatId, token) => wrappedSet((state: AppState) => {
      return {
        chats: state.chats.map((c) => {
          if (c.id === chatId) {
            const msgs = [...c.messages];
            const last = msgs[msgs.length - 1];
            if (last && last.role === 'assistant' && last.id.startsWith('stream-')) {
              msgs[msgs.length - 1] = {
                ...last,
                content: last.content + token
              };
            } else {
              msgs.push({
                id: `stream-${Date.now()}`,
                role: 'assistant',
                content: token,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                rating: null,
                citations: []
              });
            }
            return { ...c, messages: msgs, updatedAt: 'Just now' };
          }
          return c;
        }),
        isTyping: false
      };
    }),

    setStreamingCitations: (chatId, citations) => wrappedSet((state: AppState) => {
      return {
        chats: state.chats.map((c) => {
          if (c.id === chatId) {
            const msgs = [...c.messages];
            const last = msgs[msgs.length - 1];
            if (last && last.role === 'assistant') {
              msgs[msgs.length - 1] = {
                ...last,
                citations
              };
            } else {
              msgs.push({
                id: `stream-${Date.now()}`,
                role: 'assistant',
                content: '',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                rating: null,
                citations
              });
            }
            return { ...c, messages: msgs };
          }
          return c;
        })
      };
    }),

    finalizeStreamingMessage: (chatId, messageId, finalContent, citations) => wrappedSet((state: AppState) => {
      return {
        chats: state.chats.map((c) => {
          if (c.id === chatId) {
            const msgs = [...c.messages];
            const last = msgs[msgs.length - 1];
            if (last && last.role === 'assistant' && last.id.startsWith('stream-')) {
              msgs[msgs.length - 1] = {
                ...last,
                id: messageId,
                content: finalContent !== undefined ? finalContent : last.content,
                citations: citations !== undefined ? citations : last.citations
              };
            }
            return { ...c, messages: msgs };
          }
          return c;
        }),
        isTyping: false
      };
    }),

  rateMessage: (messageId, rating) => {
    const { activeChatId } = get();
    if (!activeChatId) return;
    wrappedSet((state) => ({
      chats: state.chats.map((c) => {
        if (c.id === activeChatId) {
          return {
            ...c,
            messages: c.messages.map((m) => m.id === messageId ? { ...m, rating: m.rating === rating ? null : rating } : m)
          };
        }
        return c;
      })
    }));
  },

  addArticle: (art) => wrappedSet((state) => {
    const newArt: Article = {
      ...art,
      id: `art-${Date.now()}`,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    return {
      articles: [newArt, ...state.articles],
      stats: { ...state.stats, docsCount: state.stats.docsCount + 1 }
    };
  }),

  updateArticle: (updatedArt) => wrappedSet((state) => ({
    articles: state.articles.map((a) => a.id === updatedArt.id ? { ...updatedArt, updatedAt: new Date().toISOString().split('T')[0] } : a)
  })),

  deleteArticle: (id) => wrappedSet((state) => ({
    articles: state.articles.filter((a) => a.id !== id),
    stats: { ...state.stats, docsCount: Math.max(0, state.stats.docsCount - 1) }
  })),

  addFAQ: (faq) => wrappedSet((state) => {
    const newFaq: FAQItem = {
      ...faq,
      id: `faq-${Date.now()}`,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    return { faqs: [newFaq, ...state.faqs] };
  }),

  updateFAQ: (updatedFaq) => wrappedSet((state) => ({
    faqs: state.faqs.map((f) => f.id === updatedFaq.id ? { ...updatedFaq, updatedAt: new Date().toISOString().split('T')[0] } : f)
  })),

  deleteFAQ: (id) => wrappedSet((state) => ({
    faqs: state.faqs.filter((f) => f.id !== id)
  })),

  bulkDeleteFAQs: (ids) => wrappedSet((state) => ({
    faqs: state.faqs.filter((f) => !ids.includes(f.id))
  })),

  uploadDocument: (name, size, type) => {
    const id = `doc-${Date.now()}`;
    const newDoc: DocItem = {
      id,
      name,
      size,
      type,
      status: 'uploaded',
      progress: 0,
      updatedAt: 'Just now'
    };

    wrappedSet((state) => ({
      documents: [newDoc, ...state.documents]
    }));

    // Simulate progress increments
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 15) + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          // Transition to processing -> indexed
          wrappedSet((state) => ({
            documents: state.documents.map((d) => 
              d.id === id ? { ...d, status: 'processing', progress: 100 } : d
            )
          }));
          setTimeout(() => {
            wrappedSet((state) => ({
              documents: state.documents.map((d) => 
                d.id === id ? { ...d, status: 'indexed' } : d
              ),
              stats: { ...state.stats, docsCount: state.stats.docsCount + 1 }
            }));
          }, 2000);
        }, 800);
      }
      wrappedSet((state) => ({
        documents: state.documents.map((d) => 
          d.id === id ? { ...d, progress, status: progress < 100 ? 'uploaded' : 'processing' } : d
        )
      }));
    }, 200);
  },

  deleteDocument: (id) => wrappedSet((state) => ({
    documents: state.documents.filter((d) => d.id !== id),
    stats: { ...state.stats, docsCount: Math.max(0, state.stats.docsCount - 1) }
  })),

  startCrawl: (url) => {
    const id = `crawl-${Date.now()}`;
    const newPage: CrawledPage = {
      id,
      url,
      status: 'crawling',
      updatedAt: 'Just now'
    };

    wrappedSet((state) => ({
      crawlerPages: [newPage, ...state.crawlerPages],
      isCrawling: true,
      crawlingUrl: url,
      crawlingProgress: 10
    }));

    // Crawler state machine simulation
    setTimeout(() => {
      wrappedSet({ crawlingProgress: 40 });
      setTimeout(() => {
        wrappedSet({ crawlingProgress: 75 });
        setTimeout(() => {
          const isSuccess = Math.random() > 0.15; // 85% success rate
          wrappedSet((state) => ({
            crawlerPages: state.crawlerPages.map((p) => {
              if (p.id === id) {
                return {
                  ...p,
                  status: isSuccess ? 'success' : 'failed',
                  wordCount: isSuccess ? Math.floor(Math.random() * 2500) + 300 : undefined,
                  errorMessage: isSuccess ? undefined : '503 Service Unavailable / Connection Timeout',
                  updatedAt: 'Just now'
                };
              }
              return p;
            }),
            isCrawling: false,
            crawlingProgress: 100,
            stats: { ...state.stats, docsCount: isSuccess ? state.stats.docsCount + 1 : state.stats.docsCount }
          }));
        }, 1500);
      }, 1000);
    }, 800);
  },

  deleteCrawl: (id) => wrappedSet((state) => ({
    crawlerPages: state.crawlerPages.filter((p) => p.id !== id)
  })),

  startTraining: (name, skipSimulation) => {
    const id = `job-${Date.now()}`;
    const newJob: TrainingJob = {
      id,
      name,
      status: 'queued',
      progress: 0,
      epochs: 5,
      logs: ['Preparing workspace...', 'Loading pre-trained checkpoint...'],
      createdAt: 'Just now'
    };

    wrappedSet((state) => ({
      trainingJobs: [newJob, ...state.trainingJobs]
    }));

    if (skipSimulation) return id;

    // Trigger queue to running
    setTimeout(() => {
      wrappedSet((state) => ({
        trainingJobs: state.trainingJobs.map((j) => 
          j.id === id ? { ...j, status: 'running', logs: [...j.logs, 'Connecting to compute node...', 'Batch size set to 64. Learning rate: 3e-5'] } : j
        )
      }));

      // Simulate training step loop
      let progress = 0;
      const interval = setInterval(() => {
        progress += 10;
        const epoch = Math.floor(progress / 20) + 1;
        const currentLoss = (0.9 - (progress * 0.008)).toFixed(3);
        const currentAcc = (75 + (progress * 0.22)).toFixed(1);

        wrappedSet((state) => ({
          trainingJobs: state.trainingJobs.map((j) => {
            if (j.id === id) {
              if (j.status === 'paused' || j.status === 'failed') {
                clearInterval(interval);
                return j;
              }
              const newLogs = [...j.logs];
              if (progress % 20 === 0 && progress < 100) {
                newLogs.push(`Epoch ${epoch}/5 - Loss: ${currentLoss} - Accuracy: ${currentAcc}%`);
              }
              if (progress >= 100) {
                newLogs.push('Final evaluation loss: 0.104 - accuracy: 96.8%');
                newLogs.push('Model export and indexing complete. Version deployed.');
                clearInterval(interval);
                return {
                  ...j,
                  status: 'completed',
                  progress: 100,
                  loss: 0.104,
                  accuracy: 96.8,
                  logs: newLogs
                };
              }
              return {
                ...j,
                progress,
                logs: newLogs
              };
            }
            return j;
          })
        }));
      }, 1000);
    }, 1500);

    return id;
  },

  updateJobProgress: (jobId, progress, log) => {
    wrappedSet((state: AppState) => ({
      trainingJobs: state.trainingJobs.map((j) => {
        if (j.id === jobId) {
          const currentAcc = (70 + progress * 0.25).toFixed(1);
          const currentLoss = (1.2 - progress * 0.01).toFixed(2);
          const isFinished = progress >= 100;
          const updatedLogs = [...j.logs, log];
          if (isFinished) {
            updatedLogs.push('Final evaluation loss: 0.104 - accuracy: 96.8%');
            updatedLogs.push('Model export and indexing complete. Version deployed.');
          }
          return {
            ...j,
            status: isFinished ? 'completed' : 'running',
            progress: Math.min(progress, 100),
            accuracy: parseFloat(currentAcc),
            loss: parseFloat(currentLoss),
            logs: updatedLogs
          };
        }
        return j;
      })
    }));
  },

  pauseTraining: (id) => wrappedSet((state) => ({
    trainingJobs: state.trainingJobs.map((j) => 
      j.id === id && j.status === 'running' 
        ? { ...j, status: 'paused', logs: [...j.logs, 'Training paused by operator.'] } 
        : j
    )
  })),

  cancelTraining: (id) => wrappedSet((state) => ({
    trainingJobs: state.trainingJobs.map((j) => 
      j.id === id && (j.status === 'running' || j.status === 'paused' || j.status === 'queued') 
        ? { ...j, status: 'failed', progress: 0, logs: [...j.logs, 'Job canceled by user command.'] } 
        : j
    )
  })),

  updateSettings: (key, value) => wrappedSet((state) => ({
    settings: { ...state.settings, [key]: value }
  })),

  generateApiKey: (name) => wrappedSet((state) => {
    const randomHex = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const newKey = {
      id: `key-${Date.now()}`,
      name,
      key: `ea_live_${randomHex.substring(0, 4)}...${randomHex.substring(12, 16)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    return {
      settings: {
        ...state.settings,
        apiKeyList: [...state.settings.apiKeyList, newKey]
      }
    };
  }),

  revokeApiKey: (id) => wrappedSet((state) => ({
    settings: {
      ...state.settings,
      apiKeyList: state.settings.apiKeyList.filter((k) => k.id !== id)
    }
  }))
  };
});
