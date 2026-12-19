-- ==============================================================================
-- SOLID STRATEGY PLATFORM: DATABASE SCHEMA (POSTGRESQL & SQLITE COMPATIBLE)
-- Version: 1.0.0
-- Roles Supported: OWNER, ADMIN, TRADER, VIEWER
-- ==============================================================================

-- 1. ROLES & PERMISSIONS TABLE
CREATE TABLE IF NOT EXISTS roles_permissions (
    role VARCHAR(50) PRIMARY KEY,
    description TEXT,
    can_view_dashboard BOOLEAN DEFAULT TRUE,
    can_view_signals BOOLEAN DEFAULT TRUE,
    can_trade BOOLEAN DEFAULT FALSE,
    can_manage_bots BOOLEAN DEFAULT FALSE,
    can_run_backtest BOOLEAN DEFAULT FALSE,
    can_access_admin BOOLEAN DEFAULT FALSE,
    can_manage_users BOOLEAN DEFAULT FALSE,
    can_modify_system BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'VIEWER' REFERENCES roles_permissions(role) ON UPDATE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'SUSPENDED', 'PENDING'
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    avatar VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. USER SESSIONS & REFRESH TOKENS TABLE (For Secure Token Rotation)
CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token VARCHAR(500) NOT NULL,
    ip_address VARCHAR(100),
    user_agent VARCHAR(500),
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. SEED DEFAULT 4-TIER ROLES
INSERT INTO roles_permissions (role, description, can_view_dashboard, can_view_signals, can_trade, can_manage_bots, can_run_backtest, can_access_admin, can_manage_users, can_modify_system)
VALUES 
    ('OWNER', 'Full root access to all system features, configs, and ledgers', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE),
    ('ADMIN', 'Platform operations manager (Admin Hub, Users, Analytics, Logs)', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, FALSE),
    ('TRADER', 'Active quantitative trader (Bots, Signals, Strategies, Backtests)', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE),
    ('VIEWER', 'Read-only investor/client (Signals feed, Dashboard, PnL analytics)', TRUE, TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE)
ON CONFLICT (role) DO NOTHING;

-- 5. SEED DEFAULT USERS (Passwords hashed with bcrypt cost 10)
-- Default Credentials:
-- OWNER:  owner@solid-strategy.com  / Owner123!#
-- ADMIN:  admin@solid-strategy.com  / Admin123!#
-- TRADER: trader@solid-strategy.com / Trader123!#
-- VIEWER: viewer@solid-strategy.com / Viewer123!#
INSERT INTO users (email, username, password_hash, role, status, first_name, last_name)
VALUES
    ('owner@solid-strategy.com', 'owner', '$2a$10$w81W2lVp8b6zV3.fXqPse.1Z1yA0p1mZ0c1C9fE8pG5xM9aB4wLyu', 'OWNER', 'ACTIVE', 'Platform', 'Owner'),
    ('admin@solid-strategy.com', 'admin', '$2a$10$2lK0Vb9Gk3qZ9P.fXqPse.1Z1yA0p1mZ0c1C9fE8pG5xM9aB4wLyu', 'ADMIN', 'ACTIVE', 'System', 'Admin'),
    ('trader@solid-strategy.com', 'trader', '$2a$10$5jL1WcVp8b6zV3.fXqPse.1Z1yA0p1mZ0c1C9fE8pG5xM9aB4wLyu', 'TRADER', 'ACTIVE', 'Alpha', 'Trader'),
    ('viewer@solid-strategy.com', 'viewer', '$2a$10$8kM2XdVp8b6zV3.fXqPse.1Z1yA0p1mZ0c1C9fE8pG5xM9aB4wLyu', 'VIEWER', 'ACTIVE', 'Client', 'Viewer')
ON CONFLICT (email) DO NOTHING;

