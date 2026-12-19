'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Paperclip, Mic, Smile, Bot, Sparkles } from 'lucide-react';
import { Button } from './ui/core';
import { cn } from '../lib/utils';

interface WidgetMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
}

export const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [input, setInput] = React.useState('');
  const [isTyping, setIsTyping] = React.useState(false);
  const [messages, setMessages] = React.useState<WidgetMessage[]>([
    {
      id: 'w-msg-1',
      role: 'assistant',
      content: 'Hi there! 👋 I am the Enterprise AI virtual assistant. How can I help you customize your settings or setup data pipelines today?',
      time: 'Just now'
    }
  ]);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  React.useEffect(() => {
    if (isOpen) {
      setTimeout(scrollToBottom, 100);
    }
  }, [isOpen, messages, isTyping]);

  const handleSend = (text: string) => {
    if (!text.trim()) return;

    const userMsg: WidgetMessage = {
      id: `w-user-${Date.now()}`,
      role: 'user',
      content: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Simulated response
    setTimeout(() => {
      let botText = "That sounds interesting! To integrate that in your app, check the Settings > API Keys tab in your dashboard, or crawl your pages.";
      
      const lowerText = text.toLowerCase();
      if (lowerText.includes('price') || lowerText.includes('plan')) {
        botText = "We offer a Free Tier, Pro Plan ($49/mo), and customized Enterprise options. You can view all features on our Landing Page pricing grid.";
      } else if (lowerText.includes('crawl') || lowerText.includes('crawler')) {
        botText = "Our crawler scrapes HTML pages, chunks the textual content, and loads embeddings into a secure vector space for real-time RAG context.";
      } else if (lowerText.includes('help') || lowerText.includes('hi')) {
        botText = "I'm here to answer dashboard and setup questions. Try clicking on one of the quick suggestions below!";
      }

      const botMsg: WidgetMessage = {
        id: `w-bot-${Date.now()}`,
        role: 'assistant',
        content: botText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 1200);
  };

  const quickReplies = [
    'How do I crawl a website?',
    'What are your pricing plans?',
    'Setup API integrations'
  ];

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Chat Window Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.9 }}
            transition={{ type: 'spring', damping: 22, stiffness: 220 }}
            className="w-80 md:w-96 h-[500px] bg-bg-surface border border-border-light rounded-md shadow-2xl flex flex-col overflow-hidden mb-4"
          >
            {/* Header */}
            <div className="bg-linear-to-r from-primary to-secondary p-4 text-white flex items-center justify-between shadow-md">
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                    <Bot className="w-5 h-5 text-white" />
                  </div>
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 border-2 border-primary rounded-full" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs leading-none">Enterprise AI Support</h4>
                  <span className="text-[10px] opacity-75 mt-1 block">Online • Typically replies instantly</span>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-white/10 rounded-full transition-colors text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-bg-base/20 scroll-smooth">
              {messages.map((m) => (
                <div 
                  key={m.id} 
                  className={cn(
                    "flex flex-col max-w-[80%] rounded-sm p-3 text-xs leading-relaxed shadow-xs",
                    m.role === 'user' 
                      ? "bg-primary text-white ml-auto rounded-br-none" 
                      : "bg-bg-surface border border-border-light text-text-main mr-auto rounded-bl-none"
                  )}
                >
                  <p className="whitespace-pre-line">{m.content}</p>
                  <span className={cn(
                    "text-[8px] block text-right mt-1.5",
                    m.role === 'user' ? "text-white/60" : "text-text-muted"
                  )}>
                    {m.time}
                  </span>
                </div>
              ))}

              {isTyping && (
                <div className="bg-bg-surface border border-border-light text-text-main mr-auto rounded-sm rounded-bl-none p-3 text-xs flex items-center space-x-1.5 shadow-xs max-w-[80%]">
                  <span className="w-1.5 h-1.5 bg-text-muted rounded-full animate-typing" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-text-muted rounded-full animate-typing" style={{ animationDelay: '200ms' }} />
                  <span className="w-1.5 h-1.5 bg-text-muted rounded-full animate-typing" style={{ animationDelay: '400ms' }} />
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick replies & Inputs */}
            <div className="p-3 border-t border-border-light bg-bg-surface">
              {/* Quick Replies Panel */}
              {messages.length === 1 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {quickReplies.map((reply) => (
                    <button
                      key={reply}
                      onClick={() => handleSend(reply)}
                      className="text-[10px] font-medium text-primary bg-primary/10 border border-primary/20 hover:bg-primary/20 rounded-full px-2.5 py-1 transition-all cursor-pointer"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              )}

              {/* Text Input Row */}
              <div className="flex items-center space-x-2">
                <button className="p-1.5 hover:bg-bg-base rounded-full text-text-muted hover:text-text-main transition-colors cursor-pointer">
                  <Paperclip className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center bg-bg-base border border-border-light rounded-sm px-2.5 py-1 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend(input)}
                    placeholder="Send a message..."
                    className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full py-1"
                  />
                  <button className="p-1 hover:bg-bg-surface rounded-full text-text-muted hover:text-text-main transition-colors cursor-pointer">
                    <Smile className="w-4 h-4" />
                  </button>
                </div>
                <button className="p-1.5 hover:bg-bg-base rounded-full text-text-muted hover:text-text-main transition-colors cursor-pointer">
                  <Mic className="w-4 h-4" />
                </button>
                <Button 
                  size="sm"
                  onClick={() => handleSend(input)}
                  className="rounded-full w-8 h-8 p-0 shrink-0"
                >
                  <Send className="w-4.5 h-4.5" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Bubble */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="w-14 h-14 rounded-full bg-linear-to-tr from-primary to-secondary text-white flex items-center justify-center shadow-xl hover:shadow-2xl hover:shadow-primary/25 cursor-pointer relative"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close"
              initial={{ rotate: -45, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 45, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <X className="w-6 h-6" />
            </motion.div>
          ) : (
            <motion.div
              key="chat"
              initial={{ rotate: 45, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -45, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="relative"
            >
              <MessageSquare className="w-6 h-6" />
              <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[8px] font-bold w-4 h-4 flex items-center justify-center rounded-full border border-white">
                1
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
};
