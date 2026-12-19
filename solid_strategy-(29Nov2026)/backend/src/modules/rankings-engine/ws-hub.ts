import crypto from 'node:crypto';
import type { Server as HttpServer, IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_BYTES = 1024 * 1024; // 1 MB incoming cap
const MAX_SOCKET_BACKPRESSURE = 4 * 1024 * 1024; // 4 MB slow-client protection

export type ChangeWindow = '1h' | '4h' | '24h';
export type RankingsMode = 'gainers' | 'losers' | 'movers' | 'hot' | 'volume';

export interface WsSubscribeMessage {
  type: 'subscribe';
  exchange: string;
  timeframe?: ChangeWindow;
  mode?: RankingsMode;
}

export interface RankingsWsClient {
  id: string;
  socket: Duplex;
  exchange: string | null;
  timeframe: ChangeWindow;
  mode: RankingsMode;
  recvBuffer: Buffer;
  fragmentChunks: Buffer[];
  fragmentOpcode: number | null;
  lastActivityAt: number;
  closed: boolean;
}

export interface RankingsHubHooks {
  onSubscribe: (
    client: RankingsWsClient,
    prevExchange: string | null,
    exchange: string,
    timeframe: ChangeWindow,
    mode: RankingsMode
  ) => void;
  onDisconnect: (client: RankingsWsClient) => void;
}

function encodeWsFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;

  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 0xffff) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

function normalizeTimeframe(tf: unknown): ChangeWindow {
  if (tf === '1h' || tf === '4h' || tf === '24h') return tf;
  return '24h';
}

function normalizeMode(mode: unknown): RankingsMode {
  if (mode === 'gainers' || mode === 'losers' || mode === 'movers' || mode === 'hot' || mode === 'volume') {
    return mode;
  }
  return 'gainers';
}

export class RankingsWsHub {
  private clients = new Map<string, RankingsWsClient>();
  private hooks: RankingsHubHooks | null = null;
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  private nextClientSeq = 1;

  public attach(server: HttpServer, hooks: RankingsHubHooks): void {
    this.hooks = hooks;

    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const urlRaw = req.url || '/';
      const pathname = urlRaw.split('?')[0];
      if (pathname !== '/ws/market-rankings') {
        return;
      }

      // Guard raw socket errors immediately to prevent ECONNRESET / ECONNABORTED crashes on mid-handshake reloads
      socket.on('error', () => {
        try {
          if (!socket.destroyed) socket.destroy();
        } catch {}
      });

      const keyHeader = req.headers['sec-websocket-key'];
      const wsKey = Array.isArray(keyHeader) ? keyHeader[0] : keyHeader;
      if (!wsKey || typeof wsKey !== 'string') {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      const acceptKey = crypto
        .createHash('sha1')
        .update(wsKey + WS_MAGIC_GUID)
        .digest('base64');

      const responseHeaders = [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${acceptKey}`,
        '\r\n',
      ].join('\r\n');

      socket.write(responseHeaders);
      if ('setNoDelay' in socket && typeof (socket as any).setNoDelay === 'function') {
        (socket as any).setNoDelay(true);
      }

      const client: RankingsWsClient = {
        id: `rc_${this.nextClientSeq++}`,
        socket,
        exchange: null,
        timeframe: '24h',
        mode: 'gainers',
        recvBuffer: head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0),
        fragmentChunks: [],
        fragmentOpcode: null,
        lastActivityAt: Date.now(),
        closed: false,
      };

      this.clients.set(client.id, client);

      this.sendJson(client, {
        type: 'connected',
        clientId: client.id,
        serverTime: Date.now(),
      });

      if (client.recvBuffer.length > 0) {
        this.drainFrames(client);
      }

      socket.on('data', (chunk: Buffer) => {
        if (client.closed) return;
        client.lastActivityAt = Date.now();
        client.recvBuffer =
          client.recvBuffer.length > 0 ? Buffer.concat([client.recvBuffer, chunk]) : chunk;

        if (client.recvBuffer.length > MAX_FRAME_BYTES) {
          this.closeClient(client, 1009, 'Frame too large');
          return;
        }
        this.drainFrames(client);
      });

      socket.on('close', () => this.cleanupClient(client));
      socket.on('error', () => this.cleanupClient(client));
    });

    if (!this.keepaliveTimer) {
      this.keepaliveTimer = setInterval(() => {
        const now = Date.now();
        const pingFrame = encodeWsFrame(0x9, Buffer.alloc(0));
        for (const client of this.clients.values()) {
          if (client.closed || client.socket.destroyed) {
            this.cleanupClient(client);
            continue;
          }
          if (now - client.lastActivityAt > 65_000) {
            this.closeClient(client, 1001, 'Idle timeout');
            continue;
          }
          try {
            if (client.socket.writable) {
              client.socket.write(pingFrame);
            }
          } catch {
            this.cleanupClient(client);
          }
        }
      }, 20_000);
    }
  }

  private drainFrames(client: RankingsWsClient): void {
    while (client.recvBuffer.length >= 2 && !client.closed) {
      const b0 = client.recvBuffer[0];
      const b1 = client.recvBuffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (client.recvBuffer.length < 4) return;
        payloadLen = client.recvBuffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (client.recvBuffer.length < 10) return;
        const bigLen = client.recvBuffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_FRAME_BYTES)) {
          this.closeClient(client, 1009, 'Payload too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + payloadLen;
      if (client.recvBuffer.length < totalLen) return;

      let payload: Buffer;
      if (masked) {
        const maskKey = client.recvBuffer.subarray(offset, offset + 4);
        const maskedData = client.recvBuffer.subarray(offset + 4, totalLen);
        payload = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          payload[i] = maskedData[i] ^ maskKey[i & 3];
        }
      } else {
        payload = client.recvBuffer.subarray(offset, totalLen);
      }

      client.recvBuffer = client.recvBuffer.subarray(totalLen);

      // Control frames (Close, Ping, Pong)
      if (opcode === 0x8) {
        this.closeClient(client, 1000, 'Client closed');
        return;
      }
      if (opcode === 0x9) {
        this.writeRawFrame(client, 0xa, payload);
        continue;
      }
      if (opcode === 0xa) {
        continue;
      }

      // Data frames (Text, Binary, Continuation)
      if (opcode === 0x0) {
        client.fragmentChunks.push(payload);
        if (fin && client.fragmentOpcode !== null) {
          const assembled = Buffer.concat(client.fragmentChunks);
          const origOpcode = client.fragmentOpcode;
          client.fragmentChunks = [];
          client.fragmentOpcode = null;
          if (origOpcode === 0x1) {
            this.handleTextMessage(client, assembled.toString('utf8'));
          }
        }
      } else if (opcode === 0x1 || opcode === 0x2) {
        if (!fin) {
          client.fragmentOpcode = opcode;
          client.fragmentChunks = [payload];
        } else if (opcode === 0x1) {
          this.handleTextMessage(client, payload.toString('utf8'));
        }
      }
    }
  }

  private handleTextMessage(client: RankingsWsClient, text: string): void {
    try {
      const msg = JSON.parse(text);
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ping') {
        this.sendJson(client, { type: 'pong', serverTime: Date.now() });
        return;
      }

      if (msg.type === 'unsubscribe') {
        client.exchange = '';
        return;
      }

      if (msg.type === 'subscribe' && typeof msg.exchange === 'string') {
        const nextExchange = msg.exchange.toLowerCase().trim();
        const nextTimeframe = normalizeTimeframe(msg.timeframe);
        const nextMode = normalizeMode(msg.mode);
        const prevExchange = client.exchange;

        client.exchange = nextExchange;
        client.timeframe = nextTimeframe;
        client.mode = nextMode;

        if (this.hooks) {
          this.hooks.onSubscribe(client, prevExchange, nextExchange, nextTimeframe, nextMode);
        }
      }
    } catch {
      // Ignore malformed JSON frames
    }
  }

  private writeRawFrame(client: RankingsWsClient, opcode: number, payload: Buffer): void {
    if (client.closed || client.socket.destroyed || !client.socket.writable) return;
    try {
      client.socket.write(encodeWsFrame(opcode, payload));
    } catch {
      this.cleanupClient(client);
    }
  }

  public sendJson(client: RankingsWsClient, data: unknown): void {
    if (client.closed || client.socket.destroyed || !client.socket.writable) return;
    try {
      const jsonBuf = Buffer.from(JSON.stringify(data), 'utf8');
      client.socket.write(encodeWsFrame(0x1, jsonBuf));
    } catch {
      this.cleanupClient(client);
    }
  }

  public broadcastExchange(exchange: string, data: unknown, allowDropOnBackpressure = false): number {
    const key = exchange.toLowerCase();
    let targets: RankingsWsClient[] = [];
    for (const client of this.clients.values()) {
      if (!client.closed && !client.socket.destroyed && client.exchange === key) {
        targets.push(client);
      }
    }
    if (targets.length === 0) return 0;

    const frame = encodeWsFrame(0x1, Buffer.from(JSON.stringify(data), 'utf8'));
    let sent = 0;

    for (const client of targets) {
      try {
        if (!client.socket.writable) continue;
        if (allowDropOnBackpressure && client.socket.writableLength > MAX_SOCKET_BACKPRESSURE) {
          continue;
        }
        client.socket.write(frame);
        sent++;
      } catch {
        this.cleanupClient(client);
      }
    }
    return sent;
  }

  public getConnectedCount(exchange?: string): number {
    if (!exchange) return this.clients.size;
    const key = exchange.toLowerCase();
    let count = 0;
    for (const client of this.clients.values()) {
      if (!client.closed && client.exchange === key) count++;
    }
    return count;
  }

  public getSubscriberPreferences(exchange: string): Array<{ timeframe: ChangeWindow; mode: RankingsMode }> {
    const key = exchange.toLowerCase();
    const seen = new Set<string>();
    const prefs: Array<{ timeframe: ChangeWindow; mode: RankingsMode }> = [];
    for (const client of this.clients.values()) {
      if (!client.closed && client.exchange === key) {
        const sig = `${client.timeframe}:${client.mode}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          prefs.push({ timeframe: client.timeframe, mode: client.mode });
        }
      }
    }
    return prefs;
  }

  private closeClient(client: RankingsWsClient, code: number, reason: string): void {
    if (client.closed) return;
    client.closed = true;
    this.clients.delete(client.id);
    try {
      const reasonBuf = Buffer.from(reason, 'utf8');
      const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
      payload.writeUInt16BE(code, 0);
      reasonBuf.copy(payload, 2);
      if (!client.socket.destroyed && client.socket.writable) {
        // Flush close frame cleanly with TCP FIN rather than immediate RST destroy
        client.socket.end(encodeWsFrame(0x8, payload));
      }
    } catch {
      // Ignore write errors during close
    }
    const forceTimer = setTimeout(() => {
      try {
        if (!client.socket.destroyed) client.socket.destroy();
      } catch {
        // Ignore destroy errors
      }
    }, 250);
    forceTimer.unref?.();
    if (this.hooks) {
      this.hooks.onDisconnect(client);
    }
  }

  private cleanupClient(client: RankingsWsClient): void {
    if (client.closed) return;
    client.closed = true;
    this.clients.delete(client.id);
    try {
      if (!client.socket.destroyed) client.socket.destroy();
    } catch {
      // Ignore destroy errors
    }
    if (this.hooks) {
      this.hooks.onDisconnect(client);
    }
  }
}

export const rankingsWsHub = new RankingsWsHub();
