# DeFiBotX — Enterprise Backend Architecture Blueprint (Part 1 of 2)

**Classification:** CONFIDENTIAL — Proprietary Architecture
**Version:** 1.0.0 | **Date:** 2026-07-30 | **Architect:** CTO Office

---

## 1. Executive Summary

DeFiBotX is an AI-powered algorithmic crypto trading platform supporting Spot, Futures, Paper, Demo, and Live trading modes across 8+ exchanges. This document defines the complete enterprise-grade backend architecture designed to support millions of concurrent users with sub-millisecond order execution.

### Core Design Principles

| Principle | Description |
|-----------|-------------|
| Event-Driven | All inter-service communication via Apache Kafka |
| CQRS | Write path (PostgreSQL OLTP) separated from read path (TimescaleDB, Redis) |
| Polyglot Persistence | PostgreSQL, TimescaleDB, Redis, S3 |
| Zero-Downtime | Blue-green deployments, rolling updates, graceful degradation |
| Defense-in-Depth | WAF → API Gateway → Auth → RBAC → Rate Limit → mTLS |
| Observability-First | Metrics, traces, and structured logs from every service |

### Scale Targets

| Metric | Target |
|--------|--------|
| Concurrent WebSocket Connections | 5,000,000+ |
| Order Throughput | 100,000+ orders/sec |
| Market Data Events/sec | 10,000,000+ |
| API Requests/sec | 500,000+ |
| P99 Order Ack Latency | < 10ms |
| Uptime SLA | 99.99% |

---

## 2. System Overview & High-Level Architecture

```
EXTERNAL CLIENTS (Web, Mobile, API, Webhooks)
        │
        ▼
CLOUDFLARE / AWS WAF (DDoS, Bot Detection)
        │
        ▼
API GATEWAY — Kong Cluster (Auth, Rate Limit, Routing)
   ┌────┼────┬────────┐
   ▼    ▼    ▼        ▼
 REST  WS  GraphQL  Admin
        │
        ▼
SERVICE MESH — Istio (mTLS, Traffic Split, Telemetry)
        │
        ▼
EVENT BUS — Apache Kafka (12 brokers, RF=3)
   ┌────┼────────┬────────┐
   ▼    ▼        ▼        ▼
TRADING   MARKET DATA   AI/ML   PLATFORM
SERVICES  SERVICES      SVCS    SERVICES
   │        │            │        │
   └────────┴────────────┴────────┘
              │
              ▼
DATA LAYER: PostgreSQL | TimescaleDB | Redis Cluster | S3
```

---

## 3. Microservice Decomposition (32 Services)

| # | Service | Domain | Language | Criticality | Min Replicas |
|---|---------|--------|----------|-------------|-------------|
| 1 | api-gateway (Kong) | Gateway | Lua | Critical | 3 |
| 2 | ws-gateway | Gateway | TypeScript | Critical | 5 |
| 3 | auth-service | Platform | TypeScript | Critical | 3 |
| 4 | user-service | Platform | TypeScript | High | 2 |
| 5 | admin-service | Platform | TypeScript | High | 2 |
| 6 | billing-service | Platform | TypeScript | High | 2 |
| 7 | notification-svc | Platform | TypeScript | High | 2 |
| 8 | analytics-svc | Platform | TypeScript | Medium | 2 |
| 9 | scheduler-svc | Platform | TypeScript | High | 3 |
| 10 | webhook-service | Platform | TypeScript | Medium | 2 |
| 11 | marketplace-svc | Platform | TypeScript | Medium | 2 |
| 12 | affiliate-svc | Platform | TypeScript | Medium | 2 |
| 13 | referral-svc | Platform | TypeScript | Medium | 2 |
| 14 | leaderboard-svc | Platform | TypeScript | Medium | 2 |
| 15 | order-manager | Core | **Rust** | Critical | 5 |
| 16 | execution-engine | Core | **Rust** | Critical | 5 |
| 17 | risk-engine | Core | **Rust** | Critical | 3 |
| 18 | position-manager | Core | **Rust** | Critical | 3 |
| 19 | portfolio-service | Core | TypeScript | High | 2 |
| 20 | exchange-connector | Core | **Rust** | Critical | 5 |
| 21 | market-data-svc | Core | **Rust** | Critical | 8 |
| 22 | ohlcv-aggregator | Core | **Rust** | High | 3 |
| 23 | orderbook-service | Core | **Rust** | Critical | 5 |
| 24 | paper-trading-svc | Core | TypeScript | High | 2 |
| 25 | demo-trading-svc | Core | TypeScript | High | 2 |
| 26 | ai-engine | AI | **Python** | High | 3 |
| 27 | strategy-builder | AI | **Python** | High | 3 |
| 28 | backtest-engine | AI | **Python** | High | 5 |
| 29 | signal-generator | AI | **Python** | High | 3 |
| 30 | ml-training-svc | AI | **Python** | Medium | 2 |
| 31 | sentiment-svc | AI | **Python** | Medium | 2 |
| 32 | data-warehouse-svc | Data | TypeScript | Medium | 1 |

---

## 4. Folder Structure

```
defibotx-backend/
├── services/
│   ├── gateway/          (api-gateway kong config, ws-gateway)
│   ├── platform/         (auth, user, admin, billing, notification, analytics, scheduler, webhook, marketplace, affiliate, referral, leaderboard)
│   ├── core/             (order-manager, execution-engine, risk-engine, position-manager, portfolio, exchange-connector, market-data, ohlcv, orderbook, paper, demo)
│   └── ai/               (ai-engine, strategy-builder, backtest-engine, signal-generator, ml-training, sentiment)
├── libs/                 (shared: @defibotx/common, db, redis, kafka, exchange, auth, monitoring, logging)
├── infra/                (terraform, kubernetes manifests, helm charts, docker)
├── scripts/              (deploy, migrate, backup, restore, seed, health-check)
├── config/               (app-config.yaml per environment)
├── docs/                 (architecture, api-reference, runbooks, ADRs)
├── tests/                (e2e, integration, load/k6, chaos)
└── .github/workflows/    (CI/CD pipelines)
```

---

## 5. Service Responsibilities (Key Services)

### 5.1 Auth Service
Registration, login, 2FA (TOTP), OAuth2, JWT issuance (access 15min + refresh 7d), API key management (SHA-256 hashed), session management, anti-phishing code, login history.

### 5.2 Admin Service
Platform config, user management (suspend/ban), promo code CRUD, offer management, trading pair enable/disable, fee configuration, maintenance mode, global rate limits, audit log access.

### 5.3 Order Manager (CRITICAL — Rust)
Order CRUD, validation, state machine (PENDING→OPEN→PARTIALLY_FILLED→FILLED/CANCELED/REJECTED/EXPIRED), internal matching for paper/demo, order history, cancellation. P99 < 5ms. 100K+ orders/sec.

### 5.4 Execution Engine (CRITICAL — Rust)
Order routing to exchanges, smart order routing (best price), execution algorithms (TWAP, VWAP, Iceberg), fill processing, partial fill handling, fill reconciliation.

### 5.5 Risk Engine (CRITICAL — Rust)
Pre-trade checks (balance, margin, position limits, leverage, exposure), in-flight monitoring, post-trade analysis, liquidation price monitoring, circuit breakers, VaR/CVaR calculation, stress testing.

### 5.6 Exchange Connector (CRITICAL — Rust)
REST + WebSocket clients for Binance, Bybit, OKX, KuCoin, Coinbase, Kraken, Bitget, Gate.io. Rate limit management, API key encryption (AES-256-GCM), connection pooling, auto-reconnect, order placement, balance queries.

### 5.7 Market Data Service (CRITICAL — Rust)
Real-time tick ingestion from 20+ exchange WebSocket feeds, normalization to unified schema, order book maintenance, trade stream processing. 10M+ events/sec.

### 5.8 AI Engine (Python + GPU)
Model inference serving: LSTM (sequence prediction) + Transformer (attention) + XGBoost (tabular) ensemble. Market regime detection, anomaly detection, confidence scoring. NVIDIA A10G GPUs.

### 5.9 Strategy Builder (Python + LLM)
Natural language → strategy code generation via GPT-4o/Claude, strategy validation, indicator optimization, template management, strategy CRUD.

### 5.10 Backtest Engine (Python)
Event-driven historical replay, vectorized mode (NumPy/Numba), distributed workers (Celery), Monte Carlo simulation, parameter optimization, 20+ metrics output.

---

## 6. Database Architecture

### Strategy
| Database | Purpose | Data Type |
|----------|---------|-----------|
| PostgreSQL 16 | Primary OLTP | Users, orders, positions, strategies, configs |
| TimescaleDB (PG ext) | Time-series | OHLCV, ticks, PnL snapshots, sentiment, metrics |
| Redis 7 Cluster | Cache + PubSub + Queues | Active orders, positions, latest prices, sessions, rate limits |
| S3 / MinIO | Blob storage | KYC documents, ML models, log archives, backups |

### PostgreSQL Topology
- Primary (r6g.4xlarge, Multi-AZ) → 2 Read Replicas (r6g.2xlarge / r6g.4xlarge)
- Connection Pooling: pgBouncer (transaction mode), 500 max connections

### TimescaleDB
- Chunk Interval: 1 day (ticks), 7 days (OHLCV)
- Compression: After 7 days (90%+ ratio)
- Retention: 30d hot → 2yr warm → 5yr cold (S3 tiered)

---

## 7. PostgreSQL Schema (Core Tables)

```sql
-- Users & Auth
CREATE TABLE users (id UUID PK, email VARCHAR(255) UNIQUE, password_hash VARCHAR(255), full_name VARCHAR(150), email_verified BOOLEAN, two_fa_enabled BOOLEAN, two_fa_secret VARCHAR(64), anti_phishing VARCHAR(50), status VARCHAR(20) DEFAULT 'active', last_login_at TIMESTAMPTZ, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ);

CREATE TABLE api_keys (id UUID PK, user_id UUID FK, name VARCHAR(100), key_hash VARCHAR(255) UNIQUE, key_prefix VARCHAR(16), scope VARCHAR(50) DEFAULT 'full', ip_whitelist TEXT[], rate_limit INT DEFAULT 100, is_active BOOLEAN, last_used_at TIMESTAMPTZ, expires_at TIMESTAMPTZ);

CREATE TABLE sessions (id UUID PK, user_id UUID FK, refresh_token VARCHAR(512) UNIQUE, device_info JSONB, ip_address INET, location VARCHAR(100), is_active BOOLEAN, expires_at TIMESTAMPTZ);

CREATE TABLE login_history (id BIGSERIAL PK, user_id UUID FK, ip_address INET, location VARCHAR(100), device VARCHAR(200), status VARCHAR(20), failure_reason VARCHAR(100), created_at TIMESTAMPTZ);

-- Profiles & Preferences
CREATE TABLE user_profiles (user_id UUID PK FK, bio TEXT, timezone VARCHAR(50) DEFAULT 'UTC', language VARCHAR(10) DEFAULT 'en', country VARCHAR(2), phone VARCHAR(30), kyc_status VARCHAR(20) DEFAULT 'none', trading_exp VARCHAR(20));

CREATE TABLE user_preferences (user_id UUID PK FK, theme VARCHAR(20) DEFAULT 'dark', default_exchange VARCHAR(50), default_timeframe VARCHAR(10), default_order_type VARCHAR(20), risk_per_trade_pct NUMERIC(5,2) DEFAULT 2.0, default_leverage INT DEFAULT 3, chart_prefs JSONB, notification_prefs JSONB);

-- Billing
CREATE TABLE subscription_plans (id SERIAL PK, name VARCHAR(50), slug VARCHAR(50) UNIQUE, monthly_price NUMERIC(10,2), annual_price NUMERIC(10,2), features JSONB, limits JSONB, is_active BOOLEAN, sort_order INT);

CREATE TABLE subscriptions (id UUID PK, user_id UUID FK, plan_id INT FK, status VARCHAR(20), billing_cycle VARCHAR(10), current_period_start TIMESTAMPTZ, current_period_end TIMESTAMPTZ, cancel_at_period_end BOOLEAN, stripe_subscription_id VARCHAR(100));

CREATE TABLE invoices (id UUID PK, user_id UUID FK, subscription_id UUID FK, amount NUMERIC(12,2), currency VARCHAR(3) DEFAULT 'USD', status VARCHAR(20), stripe_invoice_id VARCHAR(100), invoice_number VARCHAR(50) UNIQUE, paid_at TIMESTAMPTZ);

-- Exchange
CREATE TABLE exchange_connections (id UUID PK, user_id UUID FK, exchange VARCHAR(50), api_key_encrypted TEXT, secret_encrypted TEXT, passphrase_encrypted TEXT, label VARCHAR(100), mode VARCHAR(20) DEFAULT 'live', is_active BOOLEAN, permissions TEXT[], UNIQUE(user_id, exchange, mode));

-- Trading
CREATE TABLE strategies (id UUID PK, user_id UUID FK, name VARCHAR(200), description TEXT, mode VARCHAR(20), type VARCHAR(20), exchange VARCHAR(50), symbol VARCHAR(30), timeframe VARCHAR(10), config JSONB, code TEXT, status VARCHAR(20) DEFAULT 'draft', is_public BOOLEAN);

CREATE TABLE bots (id UUID PK, user_id UUID FK, strategy_id UUID FK, name VARCHAR(200), mode VARCHAR(20), exchange VARCHAR(50), symbol VARCHAR(30), status VARCHAR(20) DEFAULT 'stopped', capital_allocation NUMERIC(16,4), leverage INT DEFAULT 1, stats JSONB);

CREATE TABLE orders (id UUID PK, user_id UUID FK, bot_id UUID FK, strategy_id UUID FK, mode VARCHAR(20), exchange VARCHAR(50), exchange_order_id VARCHAR(100), client_order_id VARCHAR(100) UNIQUE, symbol VARCHAR(30), side VARCHAR(10), type VARCHAR(20), quantity NUMERIC(20,8), price NUMERIC(20,8), stop_price NUMERIC(20,8), filled_quantity NUMERIC(20,8), avg_fill_price NUMERIC(20,8), status VARCHAR(20) DEFAULT 'pending', time_in_force VARCHAR(10) DEFAULT 'GTC', reduce_only BOOLEAN, post_only BOOLEAN, leverage INT DEFAULT 1, commission NUMERIC(16,8), error_reason TEXT, metadata JSONB);

CREATE TABLE order_fills (id UUID PK, order_id UUID FK, exchange_trade_id VARCHAR(100), price NUMERIC(20,8), quantity NUMERIC(20,8), commission NUMERIC(16,8), commission_asset VARCHAR(10), is_maker BOOLEAN, filled_at TIMESTAMPTZ);

CREATE TABLE positions (id UUID PK, user_id UUID FK, mode VARCHAR(20), exchange VARCHAR(50), symbol VARCHAR(30), side VARCHAR(10), quantity NUMERIC(20,8), entry_price NUMERIC(20,8), mark_price NUMERIC(20,8), liquidation_price NUMERIC(20,8), leverage INT, margin_type VARCHAR(20) DEFAULT 'isolated', unrealized_pnl NUMERIC(16,4), realized_pnl NUMERIC(16,4), status VARCHAR(20) DEFAULT 'open', UNIQUE(user_id, mode, exchange, symbol, side));

-- Paper & Demo
CREATE TABLE paper_accounts (user_id UUID PK FK, spot_balance NUMERIC(16,4) DEFAULT 50000, futures_balance NUMERIC(16,4) DEFAULT 100000, currency VARCHAR(10) DEFAULT 'USDT', is_active BOOLEAN);

CREATE TABLE demo_accounts (user_id UUID PK FK, spot_balance NUMERIC(16,4) DEFAULT 100000, futures_balance NUMERIC(16,4) DEFAULT 200000, currency VARCHAR(10) DEFAULT 'USDT', is_active BOOLEAN);

-- Admin
CREATE TABLE promo_codes (id SERIAL PK, code VARCHAR(50) UNIQUE, discount_type VARCHAR(20), discount_value NUMERIC(10,2), applies_to VARCHAR(50), plan_ids INT[], max_uses INT DEFAULT 0, current_uses INT DEFAULT 0, is_active BOOLEAN, starts_at TIMESTAMPTZ, expires_at TIMESTAMPTZ);

CREATE TABLE offers (id SERIAL PK, title VARCHAR(200), description TEXT, offer_type VARCHAR(50), config JSONB, target_audience VARCHAR(50), is_active BOOLEAN, starts_at TIMESTAMPTZ, expires_at TIMESTAMPTZ);

-- Marketplace
CREATE TABLE marketplace_listings (id UUID PK, seller_id UUID FK, strategy_id UUID FK, title VARCHAR(200), description TEXT, price_monthly NUMERIC(10,2), category VARCHAR(50), tags TEXT[], rating_avg NUMERIC(3,2) DEFAULT 0, rating_count INT DEFAULT 0, purchase_count INT DEFAULT 0, is_active BOOLEAN);

CREATE TABLE marketplace_reviews (id UUID PK, listing_id UUID FK, user_id UUID FK, rating INT CHECK(1-5), comment TEXT, UNIQUE(listing_id, user_id));

-- Affiliate & Referral
CREATE TABLE affiliate_links (id UUID PK, user_id UUID FK UNIQUE, link_code VARCHAR(50) UNIQUE, tier VARCHAR(20) DEFAULT 'silver', commission_rate NUMERIC(5,2) DEFAULT 10.00, total_earned NUMERIC(16,4) DEFAULT 0, pending_payout NUMERIC(16,4) DEFAULT 0);

CREATE TABLE referral_codes (id UUID PK, user_id UUID FK UNIQUE, code VARCHAR(50) UNIQUE, total_invites INT DEFAULT 0, signed_up INT DEFAULT 0, active_users INT DEFAULT 0, total_earned NUMERIC(16,4) DEFAULT 0);

-- Notifications
CREATE TABLE in_app_notifications (id UUID PK, user_id UUID FK, title VARCHAR(200), body TEXT, type VARCHAR(50), data JSONB, is_read BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ);

-- Time-Series (TimescaleDB hypertables)
CREATE TABLE ohlcv_1m (time TIMESTAMPTZ, exchange VARCHAR(50), symbol VARCHAR(30), open NUMERIC(20,8), high NUMERIC(20,8), low NUMERIC(20,8), close NUMERIC(20,8), volume NUMERIC(20,8), trades_count INT, PRIMARY KEY(time, exchange, symbol));
SELECT create_hypertable('ohlcv_1m', 'time', chunk_time_interval => INTERVAL '1 day');

CREATE TABLE ohlcv_1h (LIKE ohlcv_1m);
SELECT create_hypertable('ohlcv_1h', 'time', chunk_time_interval => INTERVAL '7 days');

CREATE TABLE ohlcv_1d (LIKE ohlcv_1m);
SELECT create_hypertable('ohlcv_1d', 'time', chunk_time_interval => INTERVAL '30 days');

CREATE TABLE ticks (time TIMESTAMPTZ, exchange VARCHAR(50), symbol VARCHAR(30), price NUMERIC(20,8), quantity NUMERIC(20,8), is_buyer_maker BOOLEAN);
SELECT create_hypertable('ticks', 'time', chunk_time_interval => INTERVAL '1 hour');
CREATE INDEX idx_ticks_symbol_time ON ticks (symbol, time DESC);

CREATE TABLE portfolio_snapshots (time TIMESTAMPTZ, user_id UUID, mode VARCHAR(20), total_value NUMERIC(16,4), pnl_24h NUMERIC(16,4), pnl_total NUMERIC(16,4), assets JSONB);
SELECT create_hypertable('portfolio_snapshots', 'time', chunk_time_interval => INTERVAL '1 day');

CREATE TABLE audit_logs (id BIGSERIAL, user_id UUID, action VARCHAR(100), resource VARCHAR(100), resource_id VARCHAR(100), details JSONB, ip_address INET, user_agent TEXT, created_at TIMESTAMPTZ);
SELECT create_hypertable('audit_logs', 'created_at', chunk_time_interval => INTERVAL '1 day');
```

---

## 8. Redis Architecture

### Cluster: 6 Shards × 2 Replicas = 12 Nodes (r6g.xlarge, 26GB each)

| Key Pattern | Data Type | Purpose | TTL |
|-------------|-----------|---------|-----|
| `session:{id}` | String | Active sessions | 7d |
| `user:{id}:profile` | Hash | Cached profile | 1h |
| `rate:{userId}:{ep}` | Counter | Rate limiter | Window |
| `tick:{ex}:{sym}` | String | Latest tick | None |
| `candle:{ex}:{sym}:{tf}` | String | Latest candle | 1h |
| `orderbook:{ex}:{sym}` | Sorted Set | Order book | None |
| `orders:active:{uid}` | Set | Active orders | None |
| `positions:{uid}` | Hash | Active positions | None |
| `leaderboard:{p}` | Sorted Set | Rankings | Period+1h |
| `lock:{resource}` | Redlock | Dist. lock | 30s max |

### PubSub Channels
- `market.tick.{exchange}.{symbol}` — real-time price broadcast
- `order.update.{userId}` — order status push
- `position.update.{userId}` — position update push
- `ws.node.presence` — cross-pod user presence sync

---

## 9. Kafka Architecture (12 Brokers, RF=3)

| Topic | Partitions | Retention | Key Producers | Key Consumers |
|-------|-----------|-----------|--------------|--------------|
| `market.ticks` | 200 | 24h | market-data-svc | ohlcv, risk, signal, sentiment |
| `market.candles` | 100 | 7d | ohlcv-aggregator | signal, analytics, ws, backtest |
| `market.orderbook` | 200 | 1h | orderbook-service | risk, ws-gateway |
| `market.sentiment` | 50 | 7d | sentiment-svc | signal, analytics |
| `order.events` | 100 | 7d | order-manager | execution, position, analytics, notification |
| `order.fills` | 100 | 30d | execution-engine | position, portfolio, analytics, notification, leaderboard |
| `position.events` | 50 | 30d | position-manager | portfolio, risk, analytics, notification |
| `trading.signals` | 50 | 24h | signal-generator | ws, order-manager, notification |
| `bot.events` | 25 | 7d | bot-manager | notification, analytics, webhook |
| `user.events` | 25 | 30d | user, auth | notification, analytics, affiliate, referral |
| `system.audit` | 25 | 30d | all services | audit-log-ingester |
| `system.alerts` | 10 | 7d | monitoring, risk | notification, ops-oncall |
| `billing.events` | 10 | 30d | billing | notification, affiliate |

All events use Apache Avro schemas for strict type enforcement.

---

## 10. WebSocket Architecture

- **Technology:** Node.js + uWebSockets.js
- **Scaling:** NLB sticky sessions (source IP hash) + Redis PubSub bridge for cross-pod fanout
- **Connection Limit:** 50K/pod, auto-scale at 40K
- **Protocol:** JSON over WSS, heartbeat every 30s
- **Rooms:** Per-user room (private data) + per-market rooms (public data)

---

## 11. API Gateway (Kong)

- Rate limiting tiers: Starter (60/min), Pro (300/min), Business (1000/min), Enterprise (5000/min)
- JWT validation on all authenticated routes
- CORS, IP whitelisting, request transformation
- Prometheus metrics on all routes

---

## 12-13. Authentication & RBAC

### JWT Flow
Access Token (15min) + Refresh Token (7d). API: Bearer header. WS: query param.

### API Key Format
`dfbx_live_<32-chars>` or `dfbx_test_<32-chars>`. SHA-256 hashed in DB.

### Role Hierarchy: Owner → Admin → Trader → Viewer

| Permission | Owner | Admin | Trader | Viewer |
|-----------|-------|-------|--------|--------|
| trade:execute | Yes | Yes | Yes | No |
| bot:manage | Yes | Yes | Yes | No |
| strategy:create | Yes | Yes | Yes | No |
| billing:manage | Yes | No | No | No |
| team:manage | Yes | Yes | No | No |
| admin:access | Yes | Yes | No | No |

---

## 14. Security Architecture

### Defense Layers
1. Cloudflare WAF (DDoS, bot, OWASP)
2. AWS WAF (geo-block, IP reputation)
3. NLB (TLS 1.3 termination)
4. Kong (JWT, rate limits)
5. Istio mTLS (service-to-service)
6. K8s Network Policies (namespace isolation)
7. App RBAC (controller-level)
8. PostgreSQL RLS (row-level)

### Encryption
- Passwords: bcrypt (cost=12)
- API keys & exchange creds: AES-256-GCM with KMS-wrapped keys
- All data in transit: TLS 1.3
- DB at rest: AES-256 (RDS encryption)
- Backups: AES-256 (S3 SSE-KMS)

---

## 15-16. Logging & Monitoring

### Stack
- **Logs:** Pino (structured JSON) → Fluentd → Elasticsearch → Kibana
- **Metrics:** Prometheus + Grafana + Alertmanager
- **Traces:** OpenTelemetry → Jaeger / Grafana Tempo
- **Alerts:** PagerDuty (P1/P2) + Slack (P2/P3)
- **SLO:** Sloth/Pyrra for burn rate alerts

### Key Alerts
- Order latency P99 > 100ms → P1 Critical
- Exchange API error rate > 5% → P2 High
- Kafka consumer lag > 10K → P2 High
- Auth failure spike > 50/min → P2 High
- DB connection pool > 80% → P3 Medium

---

## 17. Notification Architecture

Multi-channel: Email (Resend), SMS (Twilio), Push (FCM/APNs), In-App (WebSocket + DB).
Queued via BullMQ (Redis). Idempotency keys prevent duplicates.
Templates: order_filled, stop_loss_hit, liquidation_warning, bot_status, payment_receipt, weekly_report.

---

## 18. AI Decision Engine

### Pipeline
Market Data (Kafka) → Feature Engineering (Python) → Model Inference (GPU: LSTM + Transformer + XGBoost ensemble) → Signal Output / Regime Detection / Anomaly Detection → Kafka (trading.signals)

### Models
| Model | Type | Input | Output | GPU |
|-------|------|-------|--------|-----|
| Price Direction LSTM | Sequence | 100 candles + indicators | BUY/SELL/HOLD | A10G |
| Price Transformer | Attention | 200 candles + orderbook | Price prediction | A10G |
| Regime Classifier | XGBoost | 50 features | Trending/Ranging | No |
| Sentiment Scorer | FinBERT | News + Social text | -1 to 1 score | T4 |
| Anomaly Detector | Isolation Forest | Tick stats | Anomaly flag | No |

### Strategy Builder (LLM)
User prompt → GPT-4o/Claude → Strategy code → Validator → Quick Backtest → Save to DB

---

**END OF PART 1 — See ARCHITECTURE_BLUEPRINT_PART2.md for sections 19-40**