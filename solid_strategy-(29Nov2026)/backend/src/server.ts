import app from './app.js';
import config from './config/env.js';
import db from './database/db.js';
import backupService from './services/backup.service.js';
import { rankingsWsHub } from './modules/rankings-engine/ws-hub.js';
import { dedicatedRankingsEngine } from './modules/rankings-engine/rankings-engine.service.js';

const PORT = config.port;

const server = app.listen(PORT, async () => {
  console.log(`\n  Solid Strategy API Engine v1.0.0 (${config.nodeEnv})`);
  console.log(`  ➜ Local:   http://localhost:${PORT}/`);
  console.log(`  ➜ Health:  http://localhost:${PORT}/api/health`);
  console.log(`  ➜ WS Hub:  ws://localhost:${PORT}/ws/market-rankings\n`);

  try {
    await db.initDatabase();
    await backupService.start();
  } catch (err) {
    console.error('❌ Failed to initialize database or backup service on startup:', err);
  }
});

// High-concurrency HTTP Keep-Alive tuning (prevents transient ECONNRESET under load / proxy reuse)
// Leave server.maxConnections unset (undefined = unlimited; setting 0 rejects all connections in Node net.Server)
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 45_000;

rankingsWsHub.attach(server, dedicatedRankingsEngine.getHubHooks());

server.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Error: Port ${PORT} is already in use by another process.`);
    console.error(`👉 Close the process using port ${PORT} or change PORT in .env\n`);
  } else {
    console.error(`❌ Server Error:`, err);
  }
});
