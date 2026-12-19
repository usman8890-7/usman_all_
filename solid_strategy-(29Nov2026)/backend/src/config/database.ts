// Polyfill WebSocket for older Node 18 environments where Supabase JS expects it
if (typeof global !== 'undefined' && !(global as any).WebSocket) {
  (global as any).WebSocket = class WebSocketMock {
    addEventListener() {}
    removeEventListener() {}
  };
}

import { createClient } from '@supabase/supabase-js';
import config from './env.js';

// Supabase Service Role Client (for admin / backend privileged operations)
export const supabaseAdmin = createClient(
  config.supabase.url,
  config.supabase.serviceKey || config.supabase.anonKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
