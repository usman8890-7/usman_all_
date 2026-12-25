const http = require('http');
const net = require('net');

// Global crash prevention for unhandled local proxy network errors
process.on('uncaughtException', (err) => {
  console.error('\n[Reverse Proxy] Uncaught Exception:', err.message || err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('\n[Reverse Proxy] Unhandled Rejection at:', promise, 'reason:', reason);
});

const HTTP_PORT = 3004;
const FRONTEND_PORT = 3005;
const BACKEND_PORT = 8080;

const server = http.createServer((req, res) => {
  // Gracefully handle incoming stream errors to avoid process crashes
  req.on('error', (err) => {
    console.error('[Reverse Proxy] Incoming Request Error:', err.message);
  });
  res.on('error', (err) => {
    console.error('[Reverse Proxy] Client Response Error:', err.message);
  });

  const isBackend = req.url.startsWith('/api/v1/') || req.url.startsWith('/health');
  const targetPort = isBackend ? BACKEND_PORT : FRONTEND_PORT;

  const proxyReq = http.request({
    host: '127.0.0.1',
    port: targetPort,
    path: req.url,
    method: req.method,
    headers: req.headers
  }, (proxyRes) => {
    // Handle backend response stream errors
    proxyRes.on('error', (err) => {
      console.error('[Reverse Proxy] Backend Response Stream Error:', err.message);
    });

    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });
  
  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end(`SMC Reverse Proxy Gateway Error (Target Port ${targetPort}): ${err.message}`);
    }
  });
  
  req.pipe(proxyReq);
});

// Upgrade handler for WebSocket connections
server.on('upgrade', (req, socket, head) => {
  const isBackendWs = req.url.startsWith('/ws/') || req.url.startsWith('/ws');
  const targetPort = isBackendWs ? BACKEND_PORT : FRONTEND_PORT;

  console.log(`[Reverse Proxy] WS Upgrade: ${req.url} -> Routing to Port ${targetPort} (Backend WS: ${isBackendWs})`);

  let targetSocket = null;

  // Handle client socket errors
  socket.on('error', (err) => {
    console.error('[Reverse Proxy] Client WS Socket Error:', err.message);
    if (targetSocket) targetSocket.destroy();
  });
  
  try {
    targetSocket = net.connect(targetPort, '127.0.0.1', () => {
      // Forward the initial HTTP upgrade request headers to the target, correcting Host header
      let rawRequest = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
      for (const [key, value] of Object.entries(req.headers)) {
        if (key.toLowerCase() === 'host') {
          rawRequest += `Host: 127.0.0.1:${targetPort}\r\n`;
        } else {
          rawRequest += `${key}: ${value}\r\n`;
        }
      }
      rawRequest += '\r\n';
      
      if (targetSocket.writable) {
        targetSocket.write(rawRequest);
        targetSocket.write(head);
      }
      
      // Fully pipe both directions for real-time WebSocket communication
      targetSocket.pipe(socket);
      socket.pipe(targetSocket);
    });
    
    targetSocket.on('error', (err) => {
      console.error('[Reverse Proxy] Target WS Socket Error:', err.message);
      socket.destroy();
    });
  } catch (err) {
    console.error('[Reverse Proxy] WS net.connect setup failed:', err.message);
    socket.destroy();
  }
});

server.listen(HTTP_PORT, '0.0.0.0', () => {
  console.log(`\n======================================================`);
  console.log(`  SMC UNIFIED REVERSE PROXY ACTIVE`);
  console.log(`  Listening on: http://localhost:${HTTP_PORT}`);
  console.log(`  Routing /api/v1/* & /health -> Port ${BACKEND_PORT} (FastAPI Backend)`);
  console.log(`  Routing WebSockets (/ws/*)   -> Port ${BACKEND_PORT} (FastAPI WS)`);
  console.log(`  Routing all other requests   -> Port ${FRONTEND_PORT} (Next.js App)`);
  console.log(`======================================================\n`);
});

