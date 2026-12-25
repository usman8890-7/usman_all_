import { useState, useRef, useEffect, useCallback } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
}

const chatHistory = [
  { id: 'h1', title: 'BTC price analysis', time: '2h ago' },
  { id: 'h2', title: 'Risk management tips', time: 'Yesterday' },
  { id: 'h3', title: 'Portfolio optimization', time: '3 days ago' },
  { id: 'h4', title: 'ETH market outlook', time: '1 week ago' },
];

const suggestions = [
  'What\'s the best entry point for BTC right now?',
  'Analyze my portfolio risk',
  'Explain the Fear & Greed Index',
  'Should I use leverage for SOL trade?',
  'Best strategy for bear market',
];

const presetResponses: Record<string, string> = {
  default: "Based on current market conditions and your portfolio data, I can provide detailed analysis. The crypto market is showing signs of consolidation after the recent rally.\n\n**Key observations:**\n• BTC dominance at 56.2% suggests altcoins may underperform short term\n• Fear & Greed at 72 (Greed territory) — consider taking some profits\n• Volume is trending lower, which could indicate a pullback\n\nWould you like me to run a deeper analysis or suggest specific trade setups?",
};

function getTime() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'w1',
      role: 'assistant',
      content: "Hello! I'm your AI Trading Assistant. I have access to your portfolio, market data, and trading history.\n\nI can help you with:\n• Market analysis & price predictions\n• Portfolio optimization\n• Risk assessment\n• Strategy recommendations\n• Trade journaling\n\nWhat would you like to know?",
      time: getTime(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const sendMessage = useCallback((text?: string) => {
    const content = (text || input).trim();
    if (!content || isTyping) return;
    setInput('');

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content, time: getTime() };
    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    const response = presetResponses.default;
    let i = 0;
    const aiId = `ai-${Date.now()}`;
    setMessages((prev) => [...prev, { id: aiId, role: 'assistant', content: '', time: getTime() }]);

    const interval = setInterval(() => {
      i += Math.floor(Math.random() * 6) + 2;
      if (i >= response.length) {
        clearInterval(interval);
        setMessages((prev) => prev.map((m) => m.id === aiId ? { ...m, content: response } : m));
        setIsTyping(false);
      } else {
        setMessages((prev) => prev.map((m) => m.id === aiId ? { ...m, content: response.slice(0, i) + '▊' } : m));
      }
    }, 35);
  }, [input, isTyping]);

  return (
    <AppLayout>
      <div className="flex h-[calc(100vh-64px)] -m-6">
        {/* Sidebar */}
        <div className="w-60 border-r border-background-200 flex flex-col flex-shrink-0">
          <div className="p-4 border-b border-background-200 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-foreground-400 uppercase tracking-wider">Chats</h3>
            <button className="w-7 h-7 rounded-lg bg-primary-500/15 flex items-center justify-center hover:bg-primary-500/25 transition-colors cursor-pointer">
              <i className="ri-add-line text-primary-400 text-sm" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {chatHistory.map((h) => (
              <button key={h.id} className="w-full text-left p-3 rounded-xl hover:bg-background-200/40 transition-colors cursor-pointer">
                <p className="text-xs font-medium text-foreground-300 truncate">{h.title}</p>
                <p className="text-[10px] text-foreground-500 mt-0.5">{h.time}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Main Chat */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex gap-3 animate-slide-up ${msg.role === 'user' ? 'justify-end' : ''}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-brain-line text-primary-400 text-sm" />
                  </div>
                )}
                <div className={`max-w-[80%] ${msg.role === 'user' ? 'bg-primary-500/10 border border-primary-500/20 rounded-2xl rounded-br-md' : ''} px-4 py-3 rounded-2xl rounded-tl-md`}>
                  <p className="text-sm text-foreground-100 leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  <p className="text-[10px] text-foreground-500 mt-1.5">{msg.time}</p>
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-foreground-800/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-user-line text-foreground-400 text-sm" />
                  </div>
                )}
              </div>
            ))}
            {isTyping && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                  <i className="ri-brain-line text-primary-400 text-sm" />
                </div>
                <div className="flex items-center gap-1 px-4 py-3">
                  <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse-soft" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse-soft" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse-soft" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Suggestions */}
          {messages.length <= 1 && (
            <div className="px-6 pb-3 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => sendMessage(s)} className="px-3 py-1.5 rounded-xl bg-background-200/60 border border-background-300/50 text-xs text-foreground-400 hover:text-foreground-200 hover:bg-background-300/60 transition-all cursor-pointer whitespace-nowrap">
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="p-4 border-t border-background-200">
            <div className="relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder="Ask me anything about trading..."
                rows={1}
                className="w-full bg-background-200/60 border border-background-300/50 rounded-2xl px-5 py-3.5 pr-14 text-sm text-foreground-100 placeholder-foreground-500 resize-none focus:outline-none focus:border-primary-500/40 transition-all"
                style={{ minHeight: '52px', maxHeight: '120px' }}
              />
              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || isTyping}
                className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-xl bg-primary-500 flex items-center justify-center hover:bg-primary-600 transition-all disabled:opacity-30 cursor-pointer"
              >
                <i className="ri-send-plane-fill text-white text-sm" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Context */}
        <div className="w-64 border-l border-background-200 flex flex-col overflow-y-auto">
          <div className="p-4 border-b border-background-200">
            <h3 className="text-xs font-semibold text-foreground-400 uppercase tracking-wider">Live Context</h3>
          </div>
          <div className="p-3 space-y-3">
            <div className="glass-card p-3">
              <p className="text-[11px] font-semibold text-foreground-400 mb-2">Portfolio</p>
              <p className="text-base font-bold text-foreground-50">$128,492.30</p>
              <p className="text-xs text-accent-400 mt-0.5">+$1,842.50 today</p>
            </div>
            <div className="glass-card p-3">
              <p className="text-[11px] font-semibold text-foreground-400 mb-2">Market</p>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-foreground-500">BTC</span><span className="text-accent-400">+2.34%</span></div>
                <div className="flex justify-between"><span className="text-foreground-500">ETH</span><span className="text-accent-400">+1.82%</span></div>
                <div className="flex justify-between"><span className="text-foreground-500">F&G Index</span><span className="text-secondary-400">72 Greed</span></div>
              </div>
            </div>
            <div className="glass-card p-3">
              <p className="text-[11px] font-semibold text-foreground-400 mb-2">Running Bots</p>
              <p className="text-2xl font-bold text-foreground-50">4</p>
              <p className="text-xs text-foreground-500 mt-0.5">All healthy</p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}