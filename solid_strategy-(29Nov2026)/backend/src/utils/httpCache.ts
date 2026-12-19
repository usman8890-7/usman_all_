import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

/**
 * Lightweight, zero-dependency Express JSON gzip middleware (`node:zlib`).
 * - Compresses JSON payloads >= 1024 bytes using fast zlib level 4 (~4x faster CPU
 *   than level 6 while cutting JSON payload size by ~75-85%).
 * - Automatically skips SSE streams, HEAD requests, already-encoded responses, and tiny JSONs.
 */
export function createJsonCompressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (req.method === 'HEAD' || !/\bgzip\b/i.test(acceptEnc)) {
      next();
      return;
    }

    const origJson = res.json.bind(res);

    res.json = ((body: any) => {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return origJson(body);
      }

      const contentType = String(res.getHeader('Content-Type') || '');
      if (contentType.includes('text/event-stream')) {
        return origJson(body);
      }

      const serialized = JSON.stringify(body);
      if (serialized === undefined) {
        return origJson(body);
      }

      const rawBuf = Buffer.from(serialized, 'utf8');
      if (rawBuf.length < 1024) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Length', rawBuf.length);
        res.end(rawBuf);
        return res;
      }

      zlib.gzip(rawBuf, { level: 4 }, (err, compressed) => {
        if (res.headersSent || res.writableEnded) return;
        if (err || !compressed || compressed.length >= rawBuf.length) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Content-Length', rawBuf.length);
          res.end(rawBuf);
          return;
        }
        res.vary('Accept-Encoding');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Length', compressed.length);
        res.end(compressed);
      });

      return res;
    }) as any;

    next();
  };
}

interface CachedSnapshotEntry {
  revision: string;
  etag: string;
  jsonBuf: Buffer;
  gzipBuf: Buffer;
}

/**
 * Pre-serialized & pre-compressed response snapshot cache keyed by monotonic revision string.
 * Designed for high-concurrency read-heavy endpoints (e.g. `/api/signals/audit`, `/live`, `/cycle-ledger`)
 * so 1,000+ concurrent users share one already-serialized & gzipped Buffer with zero GC or JSON CPU cost.
 */
export class VersionedJsonCache {
  private current: CachedSnapshotEntry | null = null;
  private maxAgeMs: number;
  private builtAt = 0;

  constructor(maxAgeMs = 0) {
    this.maxAgeMs = maxAgeMs;
  }

  public invalidate(): void {
    this.current = null;
    this.builtAt = 0;
  }

  public has(revision: string | number): boolean {
    const revStr = String(revision);
    const expired = this.maxAgeMs > 0 && Date.now() - this.builtAt > this.maxAgeMs;
    return Boolean(this.current && this.current.revision === revStr && !expired);
  }

  public serveIfCached(
    req: Request,
    res: Response,
    revision: string | number,
    cacheControl = 'no-cache, must-revalidate'
  ): boolean {
    if (!this.has(revision) || !this.current) {
      return false;
    }
    this.sendEntry(req, res, this.current, cacheControl);
    return true;
  }

  public getOrBuild(revision: string | number, buildPayload: () => unknown): CachedSnapshotEntry {
    const revStr = String(revision);
    const now = Date.now();
    const expired = this.maxAgeMs > 0 && now - this.builtAt > this.maxAgeMs;

    if (this.current && this.current.revision === revStr && !expired) {
      return this.current;
    }

    const payload = buildPayload();
    const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
    const gzipBuf = zlib.gzipSync(jsonBuf, { level: 4 });

    this.current = {
      revision: revStr,
      etag: `W/"rev-${revStr}-${jsonBuf.length}"`,
      jsonBuf,
      gzipBuf,
    };
    this.builtAt = now;
    return this.current;
  }

  public serve(
    req: Request,
    res: Response,
    revision: string | number,
    buildPayload: () => unknown,
    cacheControl = 'no-cache, must-revalidate'
  ): void {
    const entry = this.getOrBuild(revision, buildPayload);
    this.sendEntry(req, res, entry, cacheControl);
  }

  private sendEntry(
    req: Request,
    res: Response,
    entry: CachedSnapshotEntry,
    cacheControl: string
  ): void {

    res.setHeader('ETag', entry.etag);
    res.setHeader('X-Data-Revision', entry.revision);
    res.setHeader('Cache-Control', cacheControl);
    res.vary('Accept-Encoding');

    // 1. Standard HTTP ETag conditional check -> 0-byte 304 Not Modified
    const ifNoneMatch = String(req.headers['if-none-match'] || '').trim();
    if (ifNoneMatch && ifNoneMatch === entry.etag) {
      res.status(304).end();
      return;
    }

    // 2. Explicit revision check -> tiny 45-byte unchanged envelope for polling clients
    const sinceRev = String(req.query.sinceRev || '').trim();
    if (sinceRev && sinceRev === entry.revision) {
      res.status(200);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ success: true, unchanged: true, revision: entry.revision }));
      return;
    }

    const acceptEnc = String(req.headers['accept-encoding'] || '');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (/\bgzip\b/i.test(acceptEnc) && entry.jsonBuf.length >= 1024 && entry.gzipBuf.length < entry.jsonBuf.length) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', entry.gzipBuf.length);
      res.status(200).end(entry.gzipBuf);
      return;
    }

    res.setHeader('Content-Length', entry.jsonBuf.length);
    res.status(200).end(entry.jsonBuf);
  }
}
