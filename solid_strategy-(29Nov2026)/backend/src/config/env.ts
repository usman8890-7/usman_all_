import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from root or backend directory
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  supabase: {
    url: process.env.SUPABASE_URL || process.env.VITE_PUBLIC_SUPABASE_URL || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_PUBLIC_SUPABASE_ANON_KEY || '',
  },

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },

  encryption: {
    secret: process.env.ENCRYPTION_SECRET || 'solid-strategy-enterprise-secret-key-32b',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },

  smtp: {
    host: process.env.SMTP_HOST || 'mail.spacemail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    username: process.env.SMTP_USERNAME || 'hassan@solid-strategy.com',
    password: process.env.SMTP_PASSWORD || '',
    useTls: process.env.SMTP_USE_TLS !== 'false', // Default to true if not explicitly set to false
  },
  defaultFromEmail: process.env.DEFAULT_FROM_EMAIL || 'noreply@solid-strategy.com',
  adminEmail: process.env.ADMIN_EMAIL || 'hassan@solid-strategy.com',
};

export default config;
