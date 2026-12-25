# Trade-X AI — Enterprise Crypto Algo Trading SaaS

## 1. Project Description
Trade-X AI is a premium enterprise-grade AI-powered cryptocurrency algorithmic trading platform. It targets professional traders, fund managers, and institutional investors who want to automate their trading strategies using AI, visual strategy builders, and advanced analytics. The core value is: democratizing institutional-grade algo trading with a minimal, Apple-Stripe-Linear-TradingView-Binance level UX.

**Design Philosophy:** Minimal UI + Premium Feel + Enterprise Features + Fast UX
**Theme:** Dark mode default, soft glassmorphism (limited), 8pt spacing system, 18px rounded corners
**Typography:** Inter (body), Geist (headings)
**Colors:** Background #0A0A0B, Cards #141416, Primary #4F7CFF, Green #00E676, Red #FF4D6D, Yellow #FFC107

## 2. Page Structure
```
/                          — Landing Page
/auth/login                — Login (email + 4 social providers)
/auth/register             — Register (email + 4 social providers)
/auth/forgot-password      — Forgot Password → email OTP flow
/auth/otp                  — 6-digit OTP Verification
/auth/reset-password       — Reset Password (strength checker)
/app/dashboard             — Dashboard (main hub)
/app/markets               — Markets overview
/app/markets/signals       — Trading signals
/app/trading/strategies    — Strategy list
/app/trading/bots          — Bot manager
/app/trading/portfolio     — Portfolio overview
/app/trading/orders        — Active orders
/app/trading/positions     — Open positions
/app/analytics/performance — Performance analytics
/app/analytics/pnl         — PnL analytics
/app/analytics/risk        — Risk analysis
/app/analytics/journal     — Trade journal
/app/ai/assistant          — AI assistant (ChatGPT-style)
/app/ai/strategy-builder   — AI strategy builder
/app/ai/backtesting        — AI backtesting
/app/ai/insights           — AI insights
/app/automation/tasks      — Scheduled tasks
/app/automation/alerts     — Alert center
/app/automation/notifications — Notification center
/app/automation/webhooks   — Webhook management
/app/wallet/overview       — Wallet overview
/app/wallet/assets         — Asset list
/app/wallet/transfers      — Transfer history
/app/wallet/staking        — Staking
/app/exchange/api-keys     — API key management
/app/exchange/connections  — Connected exchanges
/app/community/marketplace — Strategy marketplace
/app/community/leaderboard — Leaderboard
/app/community/copy-trading — Copy trading
/app/settings/profile      — Profile settings
/app/settings/security     — Security settings
/app/settings/billing      — Billing & subscription
/app/settings/workspace    — Workspace settings
/app/settings/team         — Team management
/app/settings/api          — API management
/app/settings/logs         — Audit logs
```

## 3. Core Features
- [ ] Landing page with premium dark design
- [ ] Authentication (login, register, forgot password)
- [ ] Global sidebar navigation
- [ ] Dashboard with portfolio overview, charts, stats
- [ ] AI strategy builder (GPT-style prompt → strategy → backtest → deploy)
- [ ] Visual strategy builder (drag-and-drop, no-code)
- [ ] Bot manager with real-time status
- [ ] Backtesting engine with equity curves and metrics
- [ ] Portfolio tracking and analytics
- [ ] Order management with professional tables
- [ ] Risk center with warnings and recommendations
- [ ] AI assistant (ChatGPT-style chat interface)
- [ ] Market scanner and signals
- [ ] Notification center
- [ ] Exchange API key management
- [ ] Wallet overview with asset allocation
- [ ] Strategy marketplace
- [ ] Copy trading with leaderboard
- [ ] Team & workspace management
- [ ] Billing & subscription
- [ ] Audit logs
- [ ] Settings (profile, security, API)

## 4. Data Model Design
(To be detailed when Supabase is connected)

### Core Tables (planned):
- users — User profiles and auth metadata
- strategies — User-created trading strategies
- bots — Active/running bot instances
- trades — Historical trade records
- orders — Active and completed orders
- portfolios — Portfolio snapshots
- api_keys — Exchange API keys (encrypted)
- notifications — User notifications
- subscriptions — Billing subscription data

## 5. Backend / Third-party Integration Plan
- **Supabase:** For authentication, database, and real-time updates ✅ Connected
- **Stripe:** For subscription billing ✅ Connected
- **Exchange APIs:** Binance, Bybit, OKX, Bitget, KuCoin, Kraken via user-provided API keys
- **TradingView:** Chart integration via iframe/widget

## 6. Backend Architecture Blueprint — COMPLETE ✅

The complete CTO-level architecture has been designed and documented across two files:

- **ARCHITECTURE_BLUEPRINT_PART1.md** — Sections 1-18: System Architecture, Service Decomposition (32 microservices), Folder Structure, Service Responsibilities, Database Architecture (PostgreSQL + TimescaleDB + Redis + S3), PostgreSQL Schema, Redis Architecture, Kafka Architecture (13 topics), WebSocket Strategy, API Gateway (Kong), Authentication & RBAC (4 roles), Security Architecture (8 defense layers), Logging & Monitoring, Notification Architecture, AI Decision Engine (6 models)

- **ARCHITECTURE_BLUEPRINT_PART2.md** — Sections 19-43: Trading Engine Architecture, Risk Engine (3-layer protection), Portfolio Management, Order Management, Exchange Connector (adapter pattern), Market Data Engine, Backtesting Engine, Paper/Demo/Live Trading, Deployment Architecture (AWS EKS), Docker (Rust/Node/Python), Kubernetes (4 namespaces, 4 node groups), CI/CD (GitHub Actions + ArgoCD), Backup & Disaster Recovery, API Contract Design, Database Relationships, Event Flow, Request Lifecycle, User Lifecycle, Trading Lifecycle, **Scalability Strategy (§41)**, **Performance Strategy (§42)**, **Reliability Strategy (§43)**

### Architecture at a Glance:

| Dimension | Design Decision |
|-----------|----------------|
| **Architecture Style** | Event-driven microservices with CQRS |
| **Languages** | Rust (trading core), TypeScript (platform), Python (AI/ML) |
| **Services** | 32 independently deployable microservices across 4 domains |
| **Trading Modes** | Backtesting, Paper, Demo, Live — fully isolated engines |
| **Exchanges** | Binance, Bybit, OKX, Bitget, KuCoin, Kraken (adapter pattern) |
| **Event Bus** | Apache Kafka (12 brokers, 200+ partitions, Avro schemas) |
| **Database** | PostgreSQL 16 (OLTP), TimescaleDB (time-series), Redis 7 (cache), S3 (blobs) |
| **API Gateway** | Kong (JWT, rate limiting, request transformation) |
| **Service Mesh** | Istio (mTLS, circuit breakers, traffic splitting, telemetry) |
| **Orchestration** | Kubernetes EKS 1.30 (4 namespaces, HPA auto-scaling) |
| **CI/CD** | GitHub Actions + ArgoCD (GitOps, canary deployments) |
| **Observability** | Prometheus + Grafana + Jaeger + ELK |
| **Security** | 8 defense layers: Cloudflare → WAF → NLB → Kong → Istio mTLS → K8s Network Policies → RBAC → PostgreSQL RLS |
| **Scale Target** | 5M+ concurrent WebSocket, 100K+ orders/sec, 99.99% uptime |
| **Implementation** | 8 phases over ~37 weeks |

## 7. Development Phase Plan

### Phase 0: Infrastructure — Core Backend Scaffolding ✅ COMPLETE
- Goal: Establish the backend foundation for all trading services
- Deliverables:
  - **Database Schema**: Core trading tables created per ARCHITECTURE_BLUEPRINT
    - `exchange_connections` — Exchange API credential vault with AES-256 encryption fields
    - `strategies` — User-created trading strategies with config JSONB + code fields
    - Existing tables: `trading_orders`, `trading_positions`, `trading_bots`, `paper_accounts`, `demo_accounts`, `trade_fills`
  - **RLS Policies**: Row-level security on all new tables with per-user isolation
  - **Exchange Connector Edge Function** (`exchange-connector`):
    - Abstract `ExchangeAdapter` base interface with 5 core methods
    - `BinanceAdapter` — Full REST API integration (HMAC-SHA256 signing via Web Crypto)
    - Endpoints: `/ticker`, `/balance`, `/order`, `/cancel`, `/status`, `/supported`
    - Auto-records orders to `trading_orders` table on successful placement
    - JWT auth, CORS, 15s timeout, proper error handling with ExchangeApiError
  - Frontend polish: HeroSection macOS dots fixed for perfect circular rendering on mobile

### Phase 1: Foundation — Design System + Landing + Auth + Core Layout + Dashboard
- Goal: Establish the visual identity and core shell of the application
- Deliverables:
  - Tailwind design system (colors, fonts, spacing, rounded, shadows)
  - Landing page with premium dark hero
  - Login & Register pages
  - App shell with sidebar + topbar layout
  - Dashboard with stat cards, charts, recent activity
  - Routing setup for all pages

### Phase 2: Trading Core — Markets + Strategies + Bots + Portfolio
- Goal: Core trading functionality pages
- Deliverables: Markets, Signals, Strategy list, Bot manager, Portfolio, Orders, Positions

### Phase 3: Analytics Suite — Performance + PnL + Risk + Journal
- Goal: Complete analytics pages with charts and metrics
- Deliverables: Performance analytics, PnL analytics, Risk analysis, Trade journal

### Phase 4: AI Features — Assistant + Strategy Builder + Backtesting + Insights
- Goal: AI-powered trading tools
- Deliverables: AI chat assistant, AI strategy builder, Backtesting, AI insights

### Phase 5: Automation + Wallet + Exchange
- Goal: Automation and financial management
- Deliverables: Tasks, Alerts, Notifications, Webhooks, Wallet, Assets, Transfers, Staking, API Keys, Connections

### Phase 6: Community + Settings + Billing
- Goal: Social features, settings, and monetization
- Deliverables: Marketplace, Leaderboard, Copy Trading, Profile, Security, Billing, Workspace, Team, API, Logs