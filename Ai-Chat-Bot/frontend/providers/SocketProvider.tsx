'use client';

import * as React from 'react';

interface MockSocket {
  on: (event: string, callback: (...args: any[]) => void) => void;
  off: (event: string, callback: (...args: any[]) => void) => void;
  emit: (event: string, ...args: any[]) => void;
  disconnect: () => void;
}

interface SocketContextType {
  socket: MockSocket | null;
  isConnected: boolean;
}

const SocketContext = React.createContext<SocketContextType>({ socket: null, isConnected: false });

export default function SocketProvider({ children }: { children: React.ReactNode }) {
  const [isConnected, setIsConnected] = React.useState(false);
  
  const socketRef = React.useRef<MockSocket | null>(null);
  const wsRef = React.useRef<WebSocket | null>(null);
  const listenersRef = React.useRef<Record<string, ((...args: any[]) => void)[]>>({});

  React.useEffect(() => {
    let ws: WebSocket | null = null;
    let keepAliveInterval: any;
    let isDisposed = false;

    const connect = () => {
      if (typeof window === 'undefined' || isDisposed) return;
      
      const token = localStorage.getItem('enterprise_ai_token') || sessionStorage.getItem('enterprise_ai_token');
      const orgId = localStorage.getItem('enterprise_ai_organization_id');
      
      if (!token || !orgId) {
        // Retry connection once authentication/org id becomes available
        setTimeout(connect, 1000);
        return;
      }

      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = 'localhost:8000';
      const wsUrl = `${protocol}//${host}/api/v1/chat/ws?token=${encodeURIComponent(token)}&organization_id=${encodeURIComponent(orgId)}`;
      
      console.log('Connecting to Chat WebSocket:', wsUrl);
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        console.log('Chat WebSocket connection opened');
      };

      ws.onclose = () => {
        setIsConnected(false);
        console.log('Chat WebSocket connection closed, retrying...');
        if (!isDisposed) {
          setTimeout(connect, 2000);
        }
      };

      ws.onerror = (err) => {
        console.error('Chat WebSocket error:', err);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const listeners = listenersRef.current;
          
          if (data.event === 'typing') {
            const list = listeners['typing'];
            if (list) {
              list.forEach((cb) => cb({ chatId: data.conversation_id, isTyping: true }));
            }
          } else if (data.event === 'citations') {
            const list = listeners['citations'];
            if (list) {
              list.forEach((cb) => cb({ chatId: data.conversation_id, citations: data.citations }));
            }
          } else if (data.event === 'token') {
            const list = listeners['token'];
            if (list) {
              list.forEach((cb) => cb({ chatId: data.conversation_id, token: data.token }));
            }
          } else if (data.event === 'completed') {
            const list = listeners['chat_reply'];
            if (list) {
              list.forEach((cb) => cb({
                chatId: data.conversation_id,
                message: {
                  id: data.message_id,
                  role: 'assistant',
                  content: data.content,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  citations: data.citations || []
                }
              }));
            }
            const typingList = listeners['typing'];
            if (typingList) {
              typingList.forEach((cb) => cb({ chatId: data.conversation_id, isTyping: false }));
            }
          } else if (data.event === 'error') {
            const list = listeners['error'];
            if (list) {
              list.forEach((cb) => cb({ chatId: data.conversation_id, error: data.content }));
            }
            const typingList = listeners['typing'];
            if (typingList) {
              typingList.forEach((cb) => cb({ chatId: data.conversation_id, isTyping: false }));
            }
          }
        } catch (e) {
          console.error('Failed to parse Chat WebSocket message', e);
        }
      };
    };

    connect();

    keepAliveInterval = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 15000);

    return () => {
      isDisposed = true;
      clearInterval(keepAliveInterval);
      if (ws) {
        ws.close();
      }
    };
  }, []);

  if (!socketRef.current && typeof window !== 'undefined') {
    socketRef.current = {
      on: (event, callback) => {
        const listeners = listenersRef.current;
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(callback);
      },
      off: (event, callback) => {
        const listeners = listenersRef.current;
        if (!listeners[event]) return;
        listeners[event] = listeners[event].filter((cb) => cb !== callback);
      },
      emit: (event, ...args) => {
        if (event === 'chat_message') {
          const { chatId, message } = args[0] || {};
          
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              conversation_id: chatId,
              question: message
            }));
          } else {
            console.warn('Chat WebSocket is not open. Unable to emit chat_message.');
          }
        }

        // Keep training simulation logs working on dashboard
        if (event === 'request_training_logs') {
          const { jobId } = args[0] || {};
          let progress = 10;
          
          const interval = setInterval(() => {
            if (progress > 100) {
              clearInterval(interval);
              return;
            }
            const listeners = listenersRef.current;
            if (listeners['training_progress']) {
              listeners['training_progress'].forEach((cb) => cb({
                jobId,
                progress,
                log: `Epoch batch completed. Accuracy is ${(70 + progress * 0.25).toFixed(1)}%. Loss is ${(1.2 - progress * 0.01).toFixed(2)}.`
              }));
            }
            progress += 15;
          }, 1500);
        }
      },
      disconnect: () => {
        if (wsRef.current) {
          wsRef.current.close();
        }
      }
    };
  }

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => React.useContext(SocketContext);
