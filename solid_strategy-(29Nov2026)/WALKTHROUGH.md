# Solid Strategy — Production Authentication & Deployment Guide

This document guides you through finalizing the database schemas, configuring OAuth providers, styling auth templates in Supabase, and deploying both the frontend and backend services onto a production VPS.

---

## 1. Database Schema & RLS Setup

We have created the full SQL schema file: [`supabase_schema.sql`](file:///home/usman/111222/Hassan_Trade_Ai_Boot/1/1/solid_strategy/supabase_schema.sql).

### Steps to Run:
1. Open your **Supabase Dashboard**.
2. Navigate to the **SQL Editor** on the left menu.
3. Click **New Query**.
4. Copy the entire contents of [`supabase_schema.sql`](file:///home/usman/111222/Hassan_Trade_Ai_Boot/1/1/solid_strategy/supabase_schema.sql) and paste it.
5. Click **Run**.

> [!IMPORTANT]  
> This script automatically configures **Row Level Security (RLS)** for all trading tables and sets up database triggers. When a new user registers via Supabase Auth, the database automatically provisions their Profile, Paper Trading account, and Demo Trading account, guaranteeing isolated user spaces.

---

## 2. Supabase Custom SMTP Integration

To ensure all system-generated verification emails are sent using your professional Spacemail identity (`noreply@solid-strategy.com` or `security@solid-strategy.com`):

1. Go to **Supabase Dashboard** -> **Project Settings** -> **Auth**.
2. Scroll down to **SMTP Settings** and toggle **Enable SMTP** to **ON**.
3. Fill in the following details:
   - **Sender Email:** `noreply@solid-strategy.com`
   - **Sender Name:** `Solid Strategy`
   - **SMTP Host:** `mail.spacemail.com`
   - **SMTP Port:** `465`
   - **Secure connection:** TLS/SSL (ON)
   - **SMTP Username:** `hassan@solid-strategy.com` *(or your dedicated authentication SMTP user)*
   - **SMTP Password:** *(your SMTP mailbox password)*
4. Click **Save**.

---

## 3. Configuring Social OAuth Providers

We have built native OAuth triggers into the Login and Registration components. To activate them:

1. Go to **Supabase Dashboard** -> **Authentication** -> **Providers**.
2. Configure the following providers:

### A. Google OAuth
- Enable **Google Enabled**.
- Set **Client ID** and **Client Secret** (obtained from the [Google Cloud Console](https://console.cloud.google.com/)).
- Add Authorized Redirect URI: Copy the redirect URI shown in Supabase and paste it into the Google OAuth Credentials console.

### B. GitHub OAuth
- Enable **GitHub Enabled**.
- Set **Client ID** and **Client Secret** (obtained from Developer Settings in GitHub).
- Add the redirect URI back to GitHub settings.

### C. LinkedIn OAuth
- Enable **LinkedIn Enabled** (use `LinkedIn (OIDC)`).
- Provide the Client ID and Client Secret from your LinkedIn Developer portal.

### D. Twitter / X OAuth
- Enable **Twitter Enabled**.
- Provide the Client ID and Client Secret from the Twitter Developer Portal.

---

## 4. Production VPS Deployment

Once authentication and the database are configured, follow these steps to deploy the application to your VPS.

### 1. Transfer Code base to VPS
Using Git or SCP, transfer the workspace files to your VPS.
```bash
git clone <your-repo-url> /var/www/solid-strategy
```

### 2. Environment Variables (.env)
Create the production environment files on the VPS:

**Backend (`backend/.env`):**
```ini
PORT=5000
SUPABASE_URL=https://your-supabase-url.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

SMTP_HOST=mail.spacemail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=hassan@solid-strategy.com
SMTP_PASS=your-smtp-password
```

**Frontend (`frontend/.env`):**
```ini
VITE_PUBLIC_SUPABASE_URL=https://your-supabase-url.supabase.co
VITE_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Build & Run Frontend (Nginx Static hosting)
Build the production-ready frontend Bundle:
```bash
cd /var/www/solid-strategy/frontend
npm install
npm run build
```
Copy the contents of the `/dist` directory to your Nginx root path:
```bash
sudo cp -r dist/* /var/www/html/
```

### 4. Daemonize Backend (PM2 Process Manager)
Install PM2 globally and start the backend service:
```bash
cd /var/www/solid-strategy/backend
npm install
npm run build
pm2 start dist/app.js --name "solid-strategy-backend"
pm2 save
pm2 startup
```

This keeps the backend running continuously in the background and automatically restarts it if the VPS reboots.
