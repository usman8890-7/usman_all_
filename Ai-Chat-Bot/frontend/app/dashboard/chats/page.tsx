'use client';

import * as React from 'react';
import { useStore } from '../../../store/useStore';
import { Card, Button, Badge } from '../../../components/ui/core';
import { 
  Pin, 
  Trash2, 
  Plus, 
  Search, 
  Send, 
  Paperclip, 
  Mic, 
  Smile, 
  RefreshCw, 
  ThumbsUp, 
  ThumbsDown, 
  Copy, 
  Check, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Bot,
  Square
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { toast } from 'sonner';
import { useSocket } from '../../../providers/SocketProvider';

export default function ChatConsole() {
  const { 
    chats, 
    activeChatId, 
    isTyping, 
    loadChats,
    selectChat, 
    createChat, 
    deleteChat, 
    togglePin, 
    sendMessage, 
    regenerateMessage,
    rateMessage,
    setTyping,
    appendStreamingToken,
    setStreamingCitations,
    finalizeStreamingMessage
  } = useStore();

  const { socket } = useSocket();
  const [input, setInput] = React.useState('');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const chatBottomRef = React.useRef<HTMLDivElement>(null);

  const activeChat = chats.find((c) => c.id === activeChatId);

  // Load chat list on mount
  React.useEffect(() => {
    loadChats();
  }, [loadChats]);

  // Scroll to bottom on new messages
  React.useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages?.length, isTyping]);

  React.useEffect(() => {
    if (!socket) return;

    const handleTyping = (data: { chatId: string; isTyping: boolean }) => {
      if (data.chatId === activeChatId) {
        setTyping(data.isTyping);
      }
    };

    const handleToken = (data: { chatId: string; token: string }) => {
      if (data.chatId === activeChatId) {
        appendStreamingToken(data.chatId, data.token);
      }
    };

    const handleCitations = (data: { chatId: string; citations: any[] }) => {
      if (data.chatId === activeChatId) {
        setStreamingCitations(data.chatId, data.citations);
      }
    };

    const handleReply = (data: { chatId: string; message: any }) => {
      if (data.chatId === activeChatId) {
        finalizeStreamingMessage(data.chatId, data.message.id, data.message.content, data.message.citations);
      }
    };

    const handleError = (data: { chatId: string; error: string }) => {
      if (data.chatId === activeChatId) {
        setTyping(false);
        toast.error(data.error || 'Streaming error occurred.');
      }
    };

    socket.on('typing', handleTyping);
    socket.on('token', handleToken);
    socket.on('citations', handleCitations);
    socket.on('chat_reply', handleReply);
    socket.on('error', handleError);

    return () => {
      socket.off('typing', handleTyping);
      socket.off('token', handleToken);
      socket.off('citations', handleCitations);
      socket.off('chat_reply', handleReply);
      socket.off('error', handleError);
    };
  }, [socket, activeChatId, setTyping, appendStreamingToken, setStreamingCitations, finalizeStreamingMessage]);

  const handleSend = () => {
    if (!input.trim()) return;
    if (socket && socket.emit) {
      sendMessage(input, undefined, true);
      socket.emit('chat_message', { chatId: activeChatId, message: input });
    } else {
      sendMessage(input);
    }
    setInput('');
  };

  const handleStop = () => {
    if (socket && socket.disconnect) {
      socket.disconnect();
      setTyping(false);
      toast.info('Generation stopped.');
    }
  };

  const handleCopyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Code copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePromptClick = (label: string) => {
    if (socket && socket.emit) {
      sendMessage(label, undefined, true);
      socket.emit('chat_message', { chatId: activeChatId, message: label });
    } else {
      sendMessage(label);
    }
  };

  const filteredChats = chats.filter((c) => 
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderMessageContent = (content: string, messageId: string) => {
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      const textBefore = content.substring(lastIndex, match.index);
      if (textBefore) {
        parts.push(<span key={`text-${lastIndex}`} className="whitespace-pre-line leading-relaxed">{textBefore}</span>);
      }

      const lang = match[1] || 'code';
      const code = match[2].trim();
      const partId = `${messageId}-code-${match.index}`;

      parts.push(
        <div key={partId} className="my-4 border border-border-light rounded-sm overflow-hidden bg-slate-900 shadow-md">
          {/* Code block Header */}
          <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-[10px] font-semibold text-slate-400">
            <span className="uppercase">{lang}</span>
            <button
              onClick={() => handleCopyCode(code, partId)}
              className="flex items-center space-x-1 hover:text-white transition-colors cursor-pointer"
            >
              {copiedId === partId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy code</span>
                </>
              )}
            </button>
          </div>
          {/* Code content */}
          <pre className="p-4 text-xs font-mono overflow-x-auto text-slate-200">
            <code>{code}</code>
          </pre>
        </div>
      );
      lastIndex = codeBlockRegex.lastIndex;
    }

    const textEnd = content.substring(lastIndex);
    if (textEnd) {
      parts.push(<span key={`text-end-${lastIndex}`} className="whitespace-pre-line leading-relaxed">{textEnd}</span>);
    }

    return parts.length > 0 ? parts : <span className="whitespace-pre-line leading-relaxed">{content}</span>;
  };

  const suggestedChips = [
    { label: 'Configure redirect callback URIs', icon: 'key' },
    { label: 'Provide clean CSS flexbox examples', icon: 'file-text' },
    { label: 'Web crawler maximum ingestion limit', icon: 'globe' },
  ];

  return (
    <div className="h-[calc(100vh-140px)] flex border border-border-light bg-bg-surface rounded-md overflow-hidden relative">
      
      {/* Chats Sidebar */}
      <div 
        className={cn(
          "h-full border-r border-border-light bg-bg-base/30 shrink-0 transition-all duration-300 flex flex-col z-10 absolute md:relative",
          sidebarOpen ? "w-64 translate-x-0" : "w-0 -translate-x-full md:w-0 md:translate-x-0 overflow-hidden"
        )}
      >
        {/* Sidebar Header */}
        <div className="p-3 border-b border-border-light flex items-center justify-between">
          <h3 className="font-bold text-xs text-text-main">Sessions</h3>
          <button 
            onClick={createChat}
            className="p-1.5 hover:bg-border-light rounded-sm text-text-muted hover:text-text-main transition-colors cursor-pointer"
            title="New chat session"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 py-2 border-b border-border-light flex items-center space-x-2 bg-bg-surface/20">
          <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
          <input
            type="text"
            placeholder="Search chat logs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none text-[11px] text-text-main placeholder-text-muted focus:outline-none w-full py-0.5"
          />
        </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChats.map((c) => {
            const isActive = c.id === activeChatId;
            return (
              <div
                key={c.id}
                onClick={() => {
                  selectChat(c.id);
                  // Auto close sidebar on mobile
                  if (window.innerWidth < 768) setSidebarOpen(false);
                }}
                className={cn(
                  "group flex items-center justify-between px-3 py-2.5 rounded-sm cursor-pointer transition-colors relative",
                  isActive ? "bg-primary/10 text-primary border border-primary/20" : "hover:bg-border-light/50 text-text-muted hover:text-text-main"
                )}
              >
                <div className="flex-1 min-w-0 flex flex-col space-y-0.5">
                  <span className="text-xs font-semibold truncate pr-6">{c.title}</span>
                  <span className="text-[9px] text-text-muted">{c.updatedAt}</span>
                </div>
                
                {/* Actions */}
                <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePin(c.id);
                    }}
                    className={cn("p-1 rounded-xs hover:bg-border-light cursor-pointer", c.pinned ? "text-primary" : "text-text-muted")}
                  >
                    <Pin className="w-3 h-3" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteChat(c.id);
                    }}
                    className="p-1 rounded-xs hover:bg-red-500/10 text-text-muted hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Console Box */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Toggle Sidebar Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="absolute left-2.5 top-2.5 z-20 p-2 rounded-sm bg-bg-surface border border-border-light text-text-muted hover:text-text-main transition-colors cursor-pointer"
        >
          {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {/* Chat Header */}
        <div className="h-14 border-b border-border-light bg-bg-base/10 px-14 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <h2 className="font-bold text-xs text-text-main">
              {activeChat ? activeChat.title : 'No chat session selected'}
            </h2>
            {activeChat?.pinned && <Badge variant="primary" className="py-0 px-1 text-[8px]">Pinned</Badge>}
          </div>
          {activeChat && activeChat.messages.length > 0 && (
            <Button size="sm" variant="outline" className="space-x-1" onClick={() => {
              const prompt = regenerateMessage();
              if (prompt && socket && socket.emit) {
                socket.emit('chat_message', { chatId: activeChatId, message: prompt });
              }
            }}>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate</span>
            </Button>
          )}
        </div>

        {/* Messages Body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-bg-base/10">
          {activeChat && activeChat.messages.length > 0 ? (
            activeChat.messages.map((m) => (
              <div 
                key={m.id}
                className={cn(
                  "flex items-start space-x-3.5 p-4 rounded-sm border max-w-3xl",
                  m.role === 'user'
                    ? "bg-primary/5 border-primary/10 ml-auto"
                    : "bg-bg-surface border-border-light"
                )}
              >
                {/* Avatar icon */}
                <div className={cn(
                  "w-8 h-8 rounded-sm flex items-center justify-center shrink-0 shadow-xs",
                  m.role === 'user' ? "bg-primary text-white" : "bg-secondary text-white"
                )}>
                  {m.role === 'user' ? 'UR' : <Bot className="w-4.5 h-4.5" />}
                </div>

                {/* Text Content */}
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="text-xs text-text-main leading-relaxed">
                    {renderMessageContent(m.content, m.id)}
                  </div>
                  
                  {/* Citations section */}
                  {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
                    <div className="mt-3.5 pt-3 border-t border-border-light/40">
                      <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mb-2">Sources & Context</p>
                      <div className="flex flex-wrap gap-2">
                        {m.citations.map((cite: any, idx: number) => {
                          const Tag = cite.source_url ? 'a' : 'div';
                          const extraProps = cite.source_url ? {
                            href: cite.source_url,
                            target: cite.source_url.startsWith('/') ? undefined : '_blank',
                            rel: cite.source_url.startsWith('/') ? undefined : 'noopener noreferrer'
                          } : {};

                          return (
                            <Tag 
                              key={idx} 
                              title={cite.content_snippet}
                              className="flex items-center space-x-1.5 px-2 py-1 bg-bg-surface border border-border-light text-[10px] text-text-main rounded-sm shadow-xs hover:border-primary/50 hover:text-primary transition-all cursor-pointer"
                              {...extraProps}
                            >
                              <span className="shrink-0">{cite.source_type === 'document' ? '📄' : '📝'}</span>
                              <span className="font-medium truncate max-w-[150px]">
                                {cite.source_name || `Source ${idx + 1}`}
                              </span>
                              {cite.confidence_score !== undefined && (
                                <span className="text-[9px] text-text-muted shrink-0">
                                  ({(cite.confidence_score * 100).toFixed(0)}%)
                                </span>
                              )}
                            </Tag>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Assistant Footer Controls */}
                  {m.role === 'assistant' && (
                    <div className="flex items-center space-x-4 mt-4 pt-3 border-t border-border-light/60 text-[10px] text-text-muted">
                      <span className="mr-auto">{m.timestamp}</span>
                      <button 
                        onClick={() => {
                          rateMessage(m.id, 'like');
                          toast.success('Thank you for the feedback!');
                        }}
                        className={cn("p-1 hover:bg-bg-base rounded-xs cursor-pointer", m.rating === 'like' && "text-emerald-500")}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => {
                          rateMessage(m.id, 'dislike');
                          toast.success('Thank you for the feedback!');
                        }}
                        className={cn("p-1 hover:bg-bg-base rounded-xs cursor-pointer", m.rating === 'dislike' && "text-rose-500")}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(m.content);
                          toast.success('Message content copied!');
                        }}
                        className="p-1 hover:bg-bg-base rounded-xs cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            // Suggested Prompts on Empty Chat
            <div className="h-full flex flex-col items-center justify-center text-center space-y-6 max-w-lg mx-auto py-12">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-text-main">Welcome to your AI Agent playground</h3>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                  Type a prompt below, sync files in the Knowledge Base, or select one of these suggested query prompts to test parameters.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 w-full">
                {suggestedChips.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handlePromptClick(chip.label)}
                    className="flex items-center space-x-3 p-3 border border-border-light bg-bg-surface hover:border-primary/30 hover:bg-bg-base rounded-sm transition-all text-left text-xs text-text-main cursor-pointer"
                  >
                    <span className="p-1.5 bg-primary/10 text-primary rounded-sm">⚡</span>
                    <span className="font-medium">{chip.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Typing Indicator Bubble */}
          {isTyping && (
            <div className="flex items-start space-x-3.5 p-4 rounded-sm border border-border-light bg-bg-surface max-w-xl">
              <div className="w-8 h-8 rounded-sm bg-secondary text-white flex items-center justify-center shrink-0 shadow-xs">
                <Bot className="w-4.5 h-4.5" />
              </div>
              <div className="flex items-center space-x-1.5 py-2">
                <span className="w-1.5 h-1.5 bg-text-muted rounded-full animate-typing" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-text-muted rounded-full animate-typing" style={{ animationDelay: '200ms' }} />
                <span className="w-1.5 h-1.5 bg-text-muted rounded-full animate-typing" style={{ animationDelay: '400ms' }} />
              </div>
            </div>
          )}
          <div ref={chatBottomRef} />
        </div>

        {/* Input Footer Area */}
        <div className="p-4 border-t border-border-light bg-bg-surface shrink-0">
          <div className="flex items-center space-x-2">
            {/* Attachment */}
            <button 
              onClick={() => toast.info('File attachment simulation.')}
              className="p-2 hover:bg-bg-base rounded-sm text-text-muted hover:text-text-main transition-colors cursor-pointer"
            >
              <Paperclip className="w-4.5 h-4.5" />
            </button>
            
            {/* Text Input wrapper */}
            <div className="flex-1 flex items-center bg-bg-base border border-border-light rounded-sm px-3 py-1.5 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={isTyping ? "Generating response..." : "Ask your agent something..."}
                className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full py-1"
                disabled={!activeChat || isTyping}
              />
              {isTyping ? (
                <button 
                  onClick={handleStop}
                  title="Stop generating"
                  className="p-1.5 hover:bg-red-500/10 rounded-full text-red-500 hover:text-red-600 transition-colors cursor-pointer animate-pulse shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button className="p-1 hover:bg-bg-surface rounded-full text-text-muted hover:text-text-main transition-colors cursor-pointer">
                  <Smile className="w-4.5 h-4.5" />
                </button>
              )}
            </div>

            {/* Voice toggle */}
            <button 
              onClick={() => toast.info('Voice dictation simulation.')}
              className="p-2 hover:bg-bg-base rounded-sm text-text-muted hover:text-text-main transition-colors cursor-pointer"
            >
              <Mic className="w-4.5 h-4.5" />
            </button>

            {/* Send Button */}
            <Button
              onClick={handleSend}
              className="px-4 py-2 shrink-0"
              disabled={!activeChat || !input.trim() || isTyping}
            >
              <Send className="w-4 h-4 mr-1.5" />
              <span>Send</span>
            </Button>
          </div>
        </div>

      </div>

    </div>
  );
}
