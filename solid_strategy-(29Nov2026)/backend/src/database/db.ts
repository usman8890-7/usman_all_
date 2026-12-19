import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import pg from 'pg';
import sqlite3 from 'sqlite3';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type UserRole = 'OWNER' | 'ADMIN' | 'TRADER' | 'VIEWER';

export interface UserRow {
  id: number;
  email: string;
  username: string;
  password_hash: string;
  role: UserRole;
  status: string;
  first_name?: string;
  last_name?: string;
  avatar?: string;
  created_at?: string;
  updated_at?: string;
}

export interface RolePermissionsRow {
  role: UserRole;
  description: string;
  can_view_dashboard: boolean;
  can_view_signals: boolean;
  can_trade: boolean;
  can_manage_bots: boolean;
  can_run_backtest: boolean;
  can_access_admin: boolean;
  can_manage_users: boolean;
  can_modify_system: boolean;
  created_at?: string;
}

export interface UserSessionRow {
  id: number;
  user_id: number;
  refresh_token: string;
  ip_address?: string;
  user_agent?: string;
  expires_at: string;
  created_at?: string;
}

class DatabaseService {
  private pgPool: pg.Pool | null = null;
  private sqliteDb: sqlite3.Database | null = null;
  private isPostgres: boolean = false;
  private isInitialized: boolean = false;

  constructor() {
    const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (dbUrl) {
      try {
        this.pgPool = new pg.Pool({
          connectionString: dbUrl,
          ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
        });
        this.isPostgres = true;
        console.log('[Database] 🐘 Using PostgreSQL Connection Pool');
      } catch (err) {
        console.warn('[Database] Failed to initialize PostgreSQL pool, falling back to SQLite:', err);
        this.initSqlite();
      }
    } else {
      this.initSqlite();
    }
  }

  private initSqlite() {
    const dataDir = path.resolve(__dirname, '../../data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'solid_strategy.db');
    this.sqliteDb = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('[Database] ❌ Failed to open SQLite database:', err);
      } else {
        console.log(`[Database] 🗄️  Using Embedded SQL Engine (Zero-Config SQLite at ${dbPath})`);
        this.sqliteDb?.run('PRAGMA busy_timeout = 10000;');
        this.sqliteDb?.run('PRAGMA journal_mode = WAL;');
      }
    });
    this.isPostgres = false;
  }

  /**
   * Initialize tables and seed default roles and users
   */
  public async initDatabase(): Promise<void> {
    if (this.isInitialized) return;

    if (this.isPostgres && this.pgPool) {
      await this.initPostgresTables();
    } else if (this.sqliteDb) {
      await this.initSqliteTables();
    }

    await this.seedDefaultData();
    this.isInitialized = true;
    console.log('[Database] ✅ Schema & User Tables verified and ready.');
  }

  private async initPostgresTables(): Promise<void> {
    const client = await this.pgPool!.connect();
    try {
      await client.query(`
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
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          username VARCHAR(100) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          role VARCHAR(50) NOT NULL DEFAULT 'VIEWER' REFERENCES roles_permissions(role) ON UPDATE CASCADE,
          status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
          first_name VARCHAR(100),
          last_name VARCHAR(100),
          avatar VARCHAR(500),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_sessions (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          refresh_token VARCHAR(500) NOT NULL,
          ip_address VARCHAR(100),
          user_agent VARCHAR(500),
          expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS exchange_connections (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL,
          exchange VARCHAR(50) NOT NULL,
          api_key_encrypted TEXT,
          secret_encrypted TEXT,
          passphrase_encrypted TEXT,
          label VARCHAR(150),
          is_primary BOOLEAN DEFAULT TRUE,
          mode VARCHAR(20) DEFAULT 'demo',
          is_active BOOLEAN DEFAULT TRUE,
          vault_scope_key VARCHAR(150),
          account_uid VARCHAR(100),
          permissions TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_profiles_state (
          user_id VARCHAR(100) PRIMARY KEY,
          primary_exchange_map TEXT DEFAULT '{}',
          active_gateway_connection_id VARCHAR(100),
          trading_mode VARCHAR(20) DEFAULT 'live',
          trading_type VARCHAR(20) DEFAULT 'spot',
          paper_config TEXT DEFAULT '{}',
          dashboard_settings TEXT DEFAULT '{}',
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_account_fills (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL,
          exchange VARCHAR(50) NOT NULL,
          symbol VARCHAR(50) NOT NULL,
          base_asset VARCHAR(20) NOT NULL,
          quote_asset VARCHAR(20) NOT NULL,
          side VARCHAR(10) NOT NULL,
          price DOUBLE PRECISION NOT NULL,
          qty DOUBLE PRECISION NOT NULL,
          quote_qty DOUBLE PRECISION NOT NULL,
          commission DOUBLE PRECISION DEFAULT 0,
          commission_asset VARCHAR(20),
          order_id VARCHAR(100),
          time BIGINT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_account_vaults (
          scope_key VARCHAR(150) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL,
          exchange VARCHAR(50) NOT NULL,
          environment VARCHAR(20) NOT NULL,
          label VARCHAR(150),
          account_uid VARCHAR(100),
          status VARCHAR(20) DEFAULT 'active',
          last_total_equity_usd DOUBLE PRECISION DEFAULT 0,
          last_available_stable_usd DOUBLE PRECISION DEFAULT 0,
          last_allocated_coin_usd DOUBLE PRECISION DEFAULT 0,
          last_assets_json TEXT DEFAULT '[]',
          last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_workspace_settings (
          user_id VARCHAR(100) PRIMARY KEY,
          dashboard_settings TEXT DEFAULT '{}',
          trading_settings TEXT DEFAULT '{}',
          signals_settings TEXT DEFAULT '{}',
          bots_settings TEXT DEFAULT '{}',
          journal_settings TEXT DEFAULT '{}',
          risk_settings TEXT DEFAULT '{}',
          exchange_settings TEXT DEFAULT '{}',
          theme_settings TEXT DEFAULT '{}',
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS portfolio_hourly_snapshots (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL,
          scope_key VARCHAR(150) NOT NULL,
          timestamp BIGINT NOT NULL,
          total_equity DOUBLE PRECISION NOT NULL,
          available_stable DOUBLE PRECISION NOT NULL,
          allocated_crypto DOUBLE PRECISION NOT NULL,
          hourly_pnl DOUBLE PRECISION DEFAULT 0,
          daily_pnl DOUBLE PRECISION DEFAULT 0,
          cumulative_pnl DOUBLE PRECISION DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_hourly_snapshots_user_time ON portfolio_hourly_snapshots(user_id, timestamp);

        CREATE TABLE IF NOT EXISTS portfolio_daily_closed_bars (
          id VARCHAR(150) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL,
          scope_key VARCHAR(150) NOT NULL,
          date_key VARCHAR(20) NOT NULL,
          day_start_time BIGINT NOT NULL,
          bar_midday_time BIGINT NOT NULL,
          open_equity DOUBLE PRECISION NOT NULL,
          close_equity DOUBLE PRECISION NOT NULL,
          pnl_usd DOUBLE PRECISION NOT NULL,
          pnl_pct DOUBLE PRECISION NOT NULL,
          cum_pnl_usd DOUBLE PRECISION NOT NULL,
          cum_pnl_pct DOUBLE PRECISION NOT NULL,
          is_profit BOOLEAN NOT NULL,
          locked BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_daily_closed_user_scope_date ON portfolio_daily_closed_bars(user_id, scope_key, date_key);

        CREATE TABLE IF NOT EXISTS portfolio_hourly_closed_bars (
          id VARCHAR(150) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL,
          scope_key VARCHAR(150) NOT NULL,
          hour_key VARCHAR(30) NOT NULL,
          hour_start_time BIGINT NOT NULL,
          hour_end_time BIGINT NOT NULL,
          open_equity DOUBLE PRECISION NOT NULL,
          close_equity DOUBLE PRECISION NOT NULL,
          pnl_usd DOUBLE PRECISION NOT NULL,
          pnl_pct DOUBLE PRECISION NOT NULL,
          cum_pnl_usd DOUBLE PRECISION NOT NULL,
          cum_pnl_pct DOUBLE PRECISION NOT NULL,
          is_profit BOOLEAN NOT NULL,
          locked BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_hourly_closed_user_scope_hour ON portfolio_hourly_closed_bars(user_id, scope_key, hour_key);
      `);
    } finally {
      client.release();
    }
  }

  private async initSqliteTables(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.sqliteDb!.serialize(() => {
        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS roles_permissions (
            role TEXT PRIMARY KEY,
            description TEXT,
            can_view_dashboard INTEGER DEFAULT 1,
            can_view_signals INTEGER DEFAULT 1,
            can_trade INTEGER DEFAULT 0,
            can_manage_bots INTEGER DEFAULT 0,
            can_run_backtest INTEGER DEFAULT 0,
            can_access_admin INTEGER DEFAULT 0,
            can_manage_users INTEGER DEFAULT 0,
            can_modify_system INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'VIEWER',
            status TEXT NOT NULL DEFAULT 'ACTIVE',
            first_name TEXT,
            last_name TEXT,
            avatar TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(role) REFERENCES roles_permissions(role)
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS user_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            refresh_token TEXT NOT NULL,
            ip_address TEXT,
            user_agent TEXT,
            expires_at DATETIME NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS exchange_connections (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            exchange TEXT NOT NULL,
            api_key_encrypted TEXT,
            secret_encrypted TEXT,
            passphrase_encrypted TEXT,
            label TEXT,
            is_primary INTEGER DEFAULT 1,
            mode TEXT DEFAULT 'demo',
            is_active INTEGER DEFAULT 1,
            vault_scope_key TEXT,
            account_uid TEXT,
            permissions TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS user_profiles_state (
            user_id TEXT PRIMARY KEY,
            primary_exchange_map TEXT DEFAULT '{}',
            active_gateway_connection_id TEXT,
            trading_mode TEXT DEFAULT 'live',
            trading_type TEXT DEFAULT 'spot',
            paper_config TEXT DEFAULT '{}',
            dashboard_settings TEXT DEFAULT '{}',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS user_account_fills (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            exchange TEXT NOT NULL,
            symbol TEXT NOT NULL,
            base_asset TEXT NOT NULL,
            quote_asset TEXT NOT NULL,
            side TEXT NOT NULL,
            price REAL NOT NULL,
            qty REAL NOT NULL,
            quote_qty REAL NOT NULL,
            commission REAL DEFAULT 0,
            commission_asset TEXT,
            order_id TEXT,
            time INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS user_account_vaults (
            scope_key TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            exchange TEXT NOT NULL,
            environment TEXT NOT NULL,
            label TEXT,
            account_uid TEXT,
            status TEXT DEFAULT 'active',
            last_total_equity_usd REAL DEFAULT 0,
            last_available_stable_usd REAL DEFAULT 0,
            last_allocated_coin_usd REAL DEFAULT 0,
            last_assets_json TEXT DEFAULT '[]',
            last_synced_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS user_workspace_settings (
            user_id TEXT PRIMARY KEY,
            dashboard_settings TEXT DEFAULT '{}',
            trading_settings TEXT DEFAULT '{}',
            signals_settings TEXT DEFAULT '{}',
            bots_settings TEXT DEFAULT '{}',
            journal_settings TEXT DEFAULT '{}',
            risk_settings TEXT DEFAULT '{}',
            exchange_settings TEXT DEFAULT '{}',
            theme_settings TEXT DEFAULT '{}',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS portfolio_hourly_snapshots (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            scope_key TEXT NOT NULL,
            timestamp INTEGER NOT NULL,
            total_equity REAL NOT NULL,
            available_stable REAL NOT NULL,
            allocated_crypto REAL NOT NULL,
            hourly_pnl REAL DEFAULT 0,
            daily_pnl REAL DEFAULT 0,
            cumulative_pnl REAL DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE INDEX IF NOT EXISTS idx_hourly_snapshots_user_time ON portfolio_hourly_snapshots(user_id, timestamp)
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS portfolio_daily_closed_bars (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            scope_key TEXT NOT NULL,
            date_key TEXT NOT NULL,
            day_start_time INTEGER NOT NULL,
            bar_midday_time INTEGER NOT NULL,
            open_equity REAL NOT NULL,
            close_equity REAL NOT NULL,
            pnl_usd REAL NOT NULL,
            pnl_pct REAL NOT NULL,
            cum_pnl_usd REAL NOT NULL,
            cum_pnl_pct REAL NOT NULL,
            is_profit INTEGER NOT NULL,
            locked INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE INDEX IF NOT EXISTS idx_daily_closed_user_scope_date ON portfolio_daily_closed_bars(user_id, scope_key, date_key)
        `);

        this.sqliteDb!.run(`
          CREATE TABLE IF NOT EXISTS portfolio_hourly_closed_bars (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            scope_key TEXT NOT NULL,
            hour_key TEXT NOT NULL,
            hour_start_time INTEGER NOT NULL,
            hour_end_time INTEGER NOT NULL,
            open_equity REAL NOT NULL,
            close_equity REAL NOT NULL,
            pnl_usd REAL NOT NULL,
            pnl_pct REAL NOT NULL,
            cum_pnl_usd REAL NOT NULL,
            cum_pnl_pct REAL NOT NULL,
            is_profit INTEGER NOT NULL,
            locked INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        this.sqliteDb!.run(`
          CREATE INDEX IF NOT EXISTS idx_hourly_closed_user_scope_hour ON portfolio_hourly_closed_bars(user_id, scope_key, hour_key)
        `, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    });
  }

  private async seedDefaultData(): Promise<void> {
    // 1. Seed Roles
    const roles: Array<{ role: UserRole; desc: string; d: boolean; s: boolean; t: boolean; b: boolean; bt: boolean; a: boolean; u: boolean; m: boolean }> = [
      { role: 'OWNER', desc: 'Full root access to all platform features & configs', d: true, s: true, t: true, b: true, bt: true, a: true, u: true, m: true },
      { role: 'ADMIN', desc: 'Platform operations manager (Admin Hub, Users, Analytics)', d: true, s: true, t: true, b: true, bt: true, a: true, u: true, m: false },
      { role: 'TRADER', desc: 'Active quantitative trader (Bots, Signals, Strategies)', d: true, s: true, t: true, b: true, bt: true, a: false, u: false, m: false },
      { role: 'VIEWER', desc: 'Read-only investor/client (Signals feed, PnL analytics)', d: true, s: true, t: false, b: false, bt: false, a: false, u: false, m: false },
    ];

    for (const r of roles) {
      if (this.isPostgres) {
        await this.query(
          `INSERT INTO roles_permissions (role, description, can_view_dashboard, can_view_signals, can_trade, can_manage_bots, can_run_backtest, can_access_admin, can_manage_users, can_modify_system)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (role) DO UPDATE SET description = EXCLUDED.description`,
          [r.role, r.desc, r.d, r.s, r.t, r.b, r.bt, r.a, r.u, r.m]
        );
      } else {
        await this.query(
          `INSERT OR IGNORE INTO roles_permissions (role, description, can_view_dashboard, can_view_signals, can_trade, can_manage_bots, can_run_backtest, can_access_admin, can_manage_users, can_modify_system)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [r.role, r.desc, r.d ? 1 : 0, r.s ? 1 : 0, r.t ? 1 : 0, r.b ? 1 : 0, r.bt ? 1 : 0, r.a ? 1 : 0, r.u ? 1 : 0, r.m ? 1 : 0]
        );
      }
    }

    // 2. Seed Default Accounts (OWNER, ADMIN, TRADER, VIEWER)
    const existingOwner = await this.queryOne<UserRow>('SELECT * FROM users WHERE role = $1 OR email = $2', ['OWNER', 'owner@solid-strategy.com']);
    if (!existingOwner) {
      const ownerPassHash = await bcrypt.hash('Owner123!#', 10);
      await this.execute(
        `INSERT INTO users (email, username, password_hash, role, status, first_name, last_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['owner@solid-strategy.com', 'owner', ownerPassHash, 'OWNER', 'ACTIVE', 'Platform', 'Owner']
      );
      console.log('  👑 OWNER:  owner@solid-strategy.com  (Password: Owner123!#)');
    }

    const existingAdmin = await this.queryOne<UserRow>('SELECT * FROM users WHERE role = $1 OR email = $2', ['ADMIN', 'admin@solid-strategy.com']);
    if (!existingAdmin) {
      const adminPassHash = await bcrypt.hash('Admin123!#', 10);
      await this.execute(
        `INSERT INTO users (email, username, password_hash, role, status, first_name, last_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['admin@solid-strategy.com', 'admin', adminPassHash, 'ADMIN', 'ACTIVE', 'System', 'Admin']
      );
      console.log('  🛡️ ADMIN:  admin@solid-strategy.com  (Password: Admin123!#)');
    }

    const existingTrader = await this.queryOne<UserRow>('SELECT * FROM users WHERE role = $1 OR email = $2', ['TRADER', 'trader@solid-strategy.com']);
    if (!existingTrader) {
      const traderPassHash = await bcrypt.hash('Trader123!#', 10);
      await this.execute(
        `INSERT INTO users (email, username, password_hash, role, status, first_name, last_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['trader@solid-strategy.com', 'trader', traderPassHash, 'TRADER', 'ACTIVE', 'Alpha', 'Trader']
      );
      console.log('  ⚡ TRADER: trader@solid-strategy.com (Password: Trader123!#)');
    }

    const existingViewer = await this.queryOne<UserRow>('SELECT * FROM users WHERE role = $1 OR email = $2', ['VIEWER', 'viewer@solid-strategy.com']);
    if (!existingViewer) {
      const viewerPassHash = await bcrypt.hash('Viewer123!#', 10);
      await this.execute(
        `INSERT INTO users (email, username, password_hash, role, status, first_name, last_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['viewer@solid-strategy.com', 'viewer', viewerPassHash, 'VIEWER', 'ACTIVE', 'Client', 'Viewer']
      );
      console.log('  👁️ VIEWER: viewer@solid-strategy.com (Password: Viewer123!#)');
    }

    // 3. Seed Owner & Hasnai3001 Profile State & Persistent Vaults
    try {
      const defaultState = JSON.stringify({
        binance: { id: '1793950792482', apiKey: 'TgW5s6CwPYyhEqMl47L9dCMVNc1KDxdjA1WTsCN0bZaHsiJMZrYhjDAEB50Lkrm3' }
      });
      for (const uId of ['owner', 'hasnai3001', '1', '10']) {
        const existingProf = await this.queryOne('SELECT user_id FROM user_profiles_state WHERE user_id = $1', [uId]);
        if (!existingProf) {
          await this.execute(
            `INSERT INTO user_profiles_state (user_id, primary_exchange_map, active_gateway_connection_id, trading_mode, trading_type)
             VALUES ($1, $2, $3, $4, $5)`,
            [uId, defaultState, '1793950792482', 'live', 'spot']
          );
        }

        const existingWs = await this.queryOne('SELECT user_id FROM user_workspace_settings WHERE user_id = $1', [uId]);
        if (!existingWs) {
          await this.execute(
            `INSERT INTO user_workspace_settings (user_id, dashboard_settings, trading_settings, signals_settings, bots_settings, journal_settings, risk_settings, exchange_settings, theme_settings)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              uId,
              JSON.stringify({ defaultView: 'overview', showPerformanceChart: true }),
              JSON.stringify({ defaultPair: 'BTC/USDT', defaultOrderType: 'LIMIT' }),
              JSON.stringify({ activeFilters: ['RSC', 'DB_001', 'IHS_001'], minVolumeUsd: 80000000 }),
              JSON.stringify({ activeBotsCount: 0, autoTradeEnabled: false }),
              JSON.stringify({ tags: ['breakout', 'reversal', 'wyckoff'] }),
              JSON.stringify({ maxDailyLossPct: 3.0, maxOpenPositions: 5 }),
              JSON.stringify({ activeGatewayId: '1793950792482', exchange: 'binance', mode: 'demo' }),
              JSON.stringify({ theme: 'amoled', accent: 'cyan' }),
            ]
          );
        }
      }

      // Seed Account Fills Cache to SQLite if present
      const fillsCachePath = path.resolve(__dirname, '../../data/account_fills_cache.json');
      if (fs.existsSync(fillsCachePath)) {
        try {
          const cacheData = JSON.parse(fs.readFileSync(fillsCachePath, 'utf8'));
          for (const hashKey of Object.keys(cacheData)) {
            const fills = cacheData[hashKey]?.fills || [];
            for (const f of fills) {
              const existingFill = await this.queryOne('SELECT id FROM user_account_fills WHERE id = $1', [f.id]);
              if (!existingFill) {
                await this.execute(
                  `INSERT INTO user_account_fills (id, user_id, exchange, symbol, base_asset, quote_asset, side, price, qty, quote_qty, commission, commission_asset, order_id, time)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
                  [
                    f.id,
                    'hasnai3001',
                    'binance',
                    f.symbol,
                    f.baseAsset,
                    f.quoteAsset,
                    f.side,
                    f.price,
                    f.qty,
                    f.quoteQty,
                    f.commission || 0,
                    f.commissionAsset || '',
                    f.orderId || '',
                    f.time,
                  ]
                );
              }
            }
          }
        } catch (e) {
          console.warn('[Database] Note: Could not auto-sync fills cache to db:', e);
        }
      }

      // Seed Account Vaults to SQLite if present
      const statePaths = [
        path.resolve(__dirname, '../../data/user_platform_state.json'),
        path.resolve(process.cwd(), 'backend', 'data', 'user_platform_state.json'),
        path.resolve(process.cwd(), 'data', 'user_platform_state.json'),
      ];
      for (const sp of statePaths) {
        if (fs.existsSync(sp)) {
          try {
            const stateData = JSON.parse(fs.readFileSync(sp, 'utf8'));
            if (Array.isArray(stateData.vaults) && stateData.vaults.length > 0) {
              for (const v of stateData.vaults) {
                const existingVault = await this.queryOne('SELECT scope_key FROM user_account_vaults WHERE scope_key = $1', [v.scopeKey]);
                if (!existingVault) {
                  await this.execute(
                    `INSERT INTO user_account_vaults (scope_key, user_id, exchange, environment, label, account_uid, status, last_total_equity_usd, last_available_stable_usd, last_allocated_coin_usd, last_assets_json, last_synced_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                    [
                      v.scopeKey,
                      'hasnai3001',
                      v.exchange,
                      v.environment,
                      v.label,
                      v.accountUid || null,
                      v.status || 'active',
                      v.lastTotalEquityUsd || 0,
                      v.lastAvailableStableUsd || 0,
                      v.lastAllocatedCoinUsd || 0,
                      JSON.stringify(v.lastAssets || []),
                      v.lastSyncedAt || new Date().toISOString(),
                    ]
                  );
                }
              }
              break;
            }
          } catch (e) {
            console.warn('[Database] Note: Could not auto-sync vaults to db:', e);
          }
        }
      }
    } catch (err) {
      console.warn('[Database] Seeding user profiles warning:', err);
    }
  }

  /**
   * Execute SELECT query returning array of rows
   */
  public async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    if (this.isPostgres && this.pgPool) {
      // Postgres natively uses $1, $2, ...
      const res = await this.pgPool.query(sql, params);
      return res.rows as T[];
    } else if (this.sqliteDb) {
      // Normalize parameter placeholders for SQLite ($1, $2 -> ?1, ?2) so repeat params work properly
      const sqliteSql = sql.replace(/\$(\d+)/g, '?$1');
      return new Promise<T[]>((resolve, reject) => {
        this.sqliteDb!.all(sqliteSql, params, (err, rows) => {
          if (err) reject(err);
          else resolve((rows || []) as T[]);
        });
      });
    }
    return [];
  }

  /**
   * Execute SELECT query returning single row or null
   */
  public async queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Execute INSERT, UPDATE, DELETE queries
   */
  public async execute(sql: string, params: any[] = []): Promise<{ rowCount: number; lastInsertId?: number }> {
    if (this.isPostgres && this.pgPool) {
      const res = await this.pgPool.query(sql, params);
      return { rowCount: res.rowCount || 0 };
    } else if (this.sqliteDb) {
      const sqliteSql = sql.replace(/\$(\d+)/g, '?$1');
      return new Promise((resolve, reject) => {
        this.sqliteDb!.run(sqliteSql, params, function (err) {
          if (err) reject(err);
          else resolve({ rowCount: this.changes, lastInsertId: this.lastID });
        });
      });
    }
    return { rowCount: 0 };
  }

  public getMode(): 'POSTGRES' | 'SQLITE' {
    return this.isPostgres ? 'POSTGRES' : 'SQLITE';
  }
}

export const db = new DatabaseService();
export default db;

