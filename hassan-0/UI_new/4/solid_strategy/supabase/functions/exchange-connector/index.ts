import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

// ─── Supabase Client ───
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ─── Types ───

interface Balance {
  asset: string;
  free: string;
  locked: string;
}

interface Ticker {
  symbol: string;
  price: string;
  bid: string;
  ask: string;
  volume: string;
  change24h: string;
  changePct24h: string;
  high24h: string;
  low24h: string;
}

interface OrderParams {
  symbol: string;
  side: "BUY" | "SELL";
  type: "LIMIT" | "MARKET" | "STOP_LOSS" | "STOP_LOSS_LIMIT" | "TAKE_PROFIT" | "TAKE_PROFIT_LIMIT";
  quantity: string;
  price?: string;
  stopPrice?: string;
  timeInForce?: "GTC" | "IOC" | "FOK";
  clientOrderId?: string;
}

interface OrderResult {
  orderId: string;
  clientOrderId: string;
  symbol: string;
  status: string;
  side: string;
  type: string;
  price: string;
  quantity: string;
  executedQty: string;
  transactTime: number;
}

interface OrderStatus {
  orderId: string;
  clientOrderId: string;
  symbol: string;
  status: string;
  side: string;
  type: string;
  price: string;
  origQty: string;
  executedQty: string;
  cummulativeQuoteQty: string;
  time: number;
  updateTime: number;
}

// ─── Base Exchange Interface ───

abstract class ExchangeAdapter {
  abstract readonly name: string;
  abstract readonly baseUrl: string;

  abstract getBalances(apiKey: string, secret: string, passphrase?: string): Promise<Balance[]>;
  abstract getTicker(symbol: string): Promise<Ticker>;
  abstract placeOrder(params: OrderParams, apiKey: string, secret: string, passphrase?: string): Promise<OrderResult>;
  abstract cancelOrder(orderId: string, symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<boolean>;
  abstract getOrderStatus(orderId: string, symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<OrderStatus>;

  protected async signHmacSha256(message: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
    return Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  protected async signHmacSha256Base64(message: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
    return btoa(String.fromCharCode(...new Uint8Array(signature)));
  }

  protected async signHmacSha512Base64(message: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]
    );
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
    return btoa(String.fromCharCode(...new Uint8Array(signature)));
  }

  protected async fetchJson(url: string, options?: RequestInit): Promise<unknown> {
    const res = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
    const body = await res.text();
    if (!res.ok) {
      let parsed: unknown;
      try { parsed = JSON.parse(body); } catch { /* ignore */ }
      throw new ExchangeApiError(
        (parsed && typeof parsed === "object" && "msg" in parsed ? String((parsed as Record<string, unknown>).msg) :
         parsed && typeof parsed === "object" && "retMsg" in parsed ? String((parsed as Record<string, unknown>).retMsg) :
         parsed && typeof parsed === "object" && "error" in parsed ? String((parsed as Record<string, unknown>).error) : body) || `HTTP ${res.status}`,
        res.status,
        parsed as Record<string, unknown> | undefined
      );
    }
    try { return JSON.parse(body); } catch { return body; }
  }
}

class ExchangeApiError extends Error {
  constructor(message: string, public readonly statusCode: number, public readonly response?: Record<string, unknown>) {
    super(message);
    this.name = "ExchangeApiError";
  }
}

// ─── Binance Adapter ───

class BinanceAdapter extends ExchangeAdapter {
  readonly name = "binance";
  readonly baseUrl = "https://api.binance.com";

  private normSym(symbol: string) { return symbol.replace("/", "").toUpperCase(); }

  async getTicker(symbol: string): Promise<Ticker> {
    const sym = this.normSym(symbol);
    const [priceData, bookData, statsData] = await Promise.all([
      this.fetchJson(`${this.baseUrl}/api/v3/ticker/price?symbol=${sym}`),
      this.fetchJson(`${this.baseUrl}/api/v3/ticker/bookTicker?symbol=${sym}`),
      this.fetchJson(`${this.baseUrl}/api/v3/ticker/24hr?symbol=${sym}`),
    ]);
    const pd = priceData as Record<string, unknown>;
    const bd = bookData as Record<string, unknown>;
    const sd = statsData as Record<string, unknown>;
    return {
      symbol, price: String(pd.price ?? "0"), bid: String(bd.bidPrice ?? "0"), ask: String(bd.askPrice ?? "0"),
      volume: String(sd.volume ?? "0"), change24h: String(sd.priceChange ?? "0"), changePct24h: String(sd.priceChangePercent ?? "0"),
      high24h: String(sd.highPrice ?? "0"), low24h: String(sd.lowPrice ?? "0"),
    };
  }

  async getBalances(apiKey: string, secret: string): Promise<Balance[]> {
    const ts = Date.now();
    const query = `timestamp=${ts}&recvWindow=10000`;
    const sig = await this.signHmacSha256(query, secret);
    const data = await this.fetchJson(`${this.baseUrl}/api/v3/account?${query}&signature=${sig}`, { headers: { "X-MBX-APIKEY": apiKey } }) as Record<string, unknown>;
    const balances = (data.balances ?? []) as Array<Record<string, unknown>>;
    return balances
      .filter((b) => parseFloat(String(b.free || "0")) > 0 || parseFloat(String(b.locked || "0")) > 0)
      .map((b) => ({ asset: String(b.asset), free: String(b.free), locked: String(b.locked) }));
  }

  async placeOrder(params: OrderParams, apiKey: string, secret: string): Promise<OrderResult> {
    const ts = Date.now();
    const sym = this.normSym(params.symbol);
    const parts: string[] = [`symbol=${sym}`, `side=${params.side}`, `type=${params.type}`, `quantity=${params.quantity}`, `timestamp=${ts}`, `recvWindow=10000`];
    if (params.price) parts.push(`price=${params.price}`);
    if (params.stopPrice) parts.push(`stopPrice=${params.stopPrice}`);
    if (params.timeInForce) parts.push(`timeInForce=${params.timeInForce}`);
    if (params.clientOrderId) parts.push(`newClientOrderId=${params.clientOrderId}`);
    const query = parts.join("&");
    const sig = await this.signHmacSha256(query, secret);
    const data = await this.fetchJson(`${this.baseUrl}/api/v3/order?${query}&signature=${sig}`, {
      method: "POST", headers: { "X-MBX-APIKEY": apiKey, "Content-Type": "application/x-www-form-urlencoded" },
    }) as Record<string, unknown>;
    return {
      orderId: String(data.orderId ?? ""), clientOrderId: String(data.clientOrderId ?? ""), symbol: params.symbol,
      status: String(data.status ?? ""), side: String(data.side ?? ""), type: String(data.type ?? ""),
      price: String(data.price ?? "0"), quantity: String(data.origQty ?? "0"), executedQty: String(data.executedQty ?? "0"), transactTime: Number(data.transactTime ?? 0),
    };
  }

  async cancelOrder(orderId: string, symbol: string, apiKey: string, secret: string): Promise<boolean> {
    const ts = Date.now();
    const sym = this.normSym(symbol);
    const query = `symbol=${sym}&orderId=${orderId}&timestamp=${ts}&recvWindow=10000`;
    const sig = await this.signHmacSha256(query, secret);
    try {
      await this.fetchJson(`${this.baseUrl}/api/v3/order?${query}&signature=${sig}`, { method: "DELETE", headers: { "X-MBX-APIKEY": apiKey } });
      return true;
    } catch { return false; }
  }

  async getOrderStatus(orderId: string, symbol: string, apiKey: string, secret: string): Promise<OrderStatus> {
    const ts = Date.now();
    const sym = this.normSym(symbol);
    const query = `symbol=${sym}&orderId=${orderId}&timestamp=${ts}&recvWindow=10000`;
    const sig = await this.signHmacSha256(query, secret);
    const data = await this.fetchJson(`${this.baseUrl}/api/v3/order?${query}&signature=${sig}`, { headers: { "X-MBX-APIKEY": apiKey } }) as Record<string, unknown>;
    return {
      orderId: String(data.orderId ?? ""), clientOrderId: String(data.clientOrderId ?? ""), symbol,
      status: String(data.status ?? ""), side: String(data.side ?? ""), type: String(data.type ?? ""),
      price: String(data.price ?? "0"), origQty: String(data.origQty ?? "0"), executedQty: String(data.executedQty ?? "0"),
      cummulativeQuoteQty: String(data.cummulativeQuoteQty ?? "0"), time: Number(data.time ?? 0), updateTime: Number(data.updateTime ?? 0),
    };
  }
}

// ─── Bybit Adapter ───

class BybitAdapter extends ExchangeAdapter {
  readonly name = "bybit";
  readonly baseUrl = "https://api.bybit.com";

  private normSym(symbol: string) { return symbol.replace("/", "").toUpperCase(); }

  private async bybitSign(ts: string, apiKey: string, recvWindow: string, payload: string, secret: string): Promise<string> {
    return this.signHmacSha256(ts + apiKey + recvWindow + payload, secret);
  }

  async getTicker(symbol: string): Promise<Ticker> {
    const sym = this.normSym(symbol);
    const data = await this.fetchJson(`${this.baseUrl}/v5/market/tickers?category=spot&symbol=${sym}`) as Record<string, unknown>;
    const list = (data.result as Record<string, unknown>)?.list as Array<Record<string, unknown>>;
    const t = list?.[0] ?? {};
    const lastPrice = Number(t.lastPrice ?? "0");
    const open = Number(t.prevPrice24h ?? "0");
    const change24h = open > 0 ? (lastPrice - open).toFixed(2) : "0";
    const changePct24h = open > 0 ? ((lastPrice - open) / open * 100).toFixed(2) : "0";
    return {
      symbol, price: String(t.lastPrice ?? "0"), bid: String(t.bid1Price ?? "0"), ask: String(t.ask1Price ?? "0"),
      volume: String(t.volume24h ?? "0"), change24h, changePct24h, high24h: String(t.highPrice24h ?? "0"), low24h: String(t.lowPrice24h ?? "0"),
    };
  }

  async getBalances(apiKey: string, secret: string): Promise<Balance[]> {
    const ts = String(Date.now());
    const rw = "5000";
    const query = `accountType=UNIFIED`;
    const sign = await this.bybitSign(ts, apiKey, rw, query, secret);
    const data = await this.fetchJson(`${this.baseUrl}/v5/account/wallet-balance?${query}`, {
      headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": ts, "X-BAPI-RECV-WINDOW": rw, "X-BAPI-SIGN": sign },
    }) as Record<string, unknown>;
    const list = (data.result as Record<string, unknown>)?.list as Array<Record<string, unknown>>;
    const coins = (list?.[0]?.coin as Array<Record<string, unknown>>) ?? [];
    return coins
      .filter((c) => parseFloat(String(c.walletBalance || "0")) > 0)
      .map((c) => {
        const total = Number(c.walletBalance ?? "0");
        const free = Number(c.availableToWithdraw ?? c.availableBalance ?? "0");
        return { asset: String(c.coin), free: String(free), locked: String(total - free) };
      });
  }

  async placeOrder(params: OrderParams, apiKey: string, secret: string): Promise<OrderResult> {
    const ts = String(Date.now());
    const rw = "5000";
    const body = JSON.stringify({
      category: "spot", symbol: this.normSym(params.symbol), side: params.side,
      orderType: params.type === "MARKET" ? "Market" : "Limit", qty: params.quantity,
      price: params.price, timeInForce: params.timeInForce ?? "GTC", orderLinkId: params.clientOrderId,
    });
    const sign = await this.bybitSign(ts, apiKey, rw, body, secret);
    const data = await this.fetchJson(`${this.baseUrl}/v5/order/create`, {
      method: "POST", headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": ts, "X-BAPI-RECV-WINDOW": rw, "X-BAPI-SIGN": sign, "Content-Type": "application/json" }, body,
    }) as Record<string, unknown>;
    const result = (data.result as Record<string, unknown>) ?? {};
    return {
      orderId: String(result.orderId ?? ""), clientOrderId: String(result.orderLinkId ?? ""), symbol: params.symbol,
      status: "NEW", side: params.side, type: params.type, price: params.price ?? "0", quantity: params.quantity, executedQty: "0", transactTime: Date.now(),
    };
  }

  async cancelOrder(orderId: string, symbol: string, apiKey: string, secret: string): Promise<boolean> {
    const ts = String(Date.now());
    const rw = "5000";
    const body = JSON.stringify({ category: "spot", symbol: this.normSym(symbol), orderId });
    const sign = await this.bybitSign(ts, apiKey, rw, body, secret);
    try {
      await this.fetchJson(`${this.baseUrl}/v5/order/cancel`, {
        method: "POST", headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": ts, "X-BAPI-RECV-WINDOW": rw, "X-BAPI-SIGN": sign, "Content-Type": "application/json" }, body,
      });
      return true;
    } catch { return false; }
  }

  async getOrderStatus(orderId: string, symbol: string, apiKey: string, secret: string): Promise<OrderStatus> {
    const ts = String(Date.now());
    const rw = "5000";
    const query = `category=spot&symbol=${this.normSym(symbol)}&orderId=${orderId}`;
    const sign = await this.bybitSign(ts, apiKey, rw, query, secret);
    const data = await this.fetchJson(`${this.baseUrl}/v5/order/realtime?${query}`, {
      headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": ts, "X-BAPI-RECV-WINDOW": rw, "X-BAPI-SIGN": sign },
    }) as Record<string, unknown>;
    const list = (data.result as Record<string, unknown>)?.list as Array<Record<string, unknown>>;
    const o = list?.[0] ?? {};
    return {
      orderId: String(o.orderId ?? ""), clientOrderId: String(o.orderLinkId ?? ""), symbol,
      status: String(o.orderStatus ?? ""), side: String(o.side ?? "").toUpperCase(), type: String(o.orderType ?? "").toUpperCase(),
      price: String(o.price ?? "0"), origQty: String(o.qty ?? "0"), executedQty: String(o.cumExecQty ?? "0"),
      cummulativeQuoteQty: String(o.cumExecValue ?? "0"), time: Number(o.createdTime ?? 0), updateTime: Number(o.updatedTime ?? 0),
    };
  }
}

// ─── OKX Adapter ───

class OKXAdapter extends ExchangeAdapter {
  readonly name = "okx";
  readonly baseUrl = "https://www.okx.com";

  private normSym(symbol: string) { return symbol.replace("/", "-").toUpperCase(); }

  private async okxSign(ts: string, method: string, path: string, body: string, secret: string): Promise<string> {
    return this.signHmacSha256Base64(ts + method.toUpperCase() + path + body, secret);
  }

  async getTicker(symbol: string): Promise<Ticker> {
    const sym = this.normSym(symbol);
    const data = await this.fetchJson(`${this.baseUrl}/api/v5/market/ticker?instId=${sym}`) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    const t = list[0] ?? {};
    const last = Number(t.last ?? "0");
    const open = Number(t.sodUtc8 ?? "0");
    const change24h = open > 0 ? (last - open).toFixed(2) : "0";
    const changePct24h = open > 0 ? ((last - open) / open * 100).toFixed(2) : "0";
    return {
      symbol, price: String(t.last ?? "0"), bid: String(t.bidPx ?? "0"), ask: String(t.askPx ?? "0"),
      volume: String(t.vol24h ?? "0"), change24h, changePct24h, high24h: String(t.high24h ?? "0"), low24h: String(t.low24h ?? "0"),
    };
  }

  async getBalances(apiKey: string, secret: string, passphrase?: string): Promise<Balance[]> {
    const ts = new Date().toISOString();
    const path = "/api/v5/account/balance";
    const sign = await this.okxSign(ts, "GET", path, "", secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      headers: { "OK-ACCESS-KEY": apiKey, "OK-ACCESS-SIGN": sign, "OK-ACCESS-TIMESTAMP": ts, "OK-ACCESS-PASSPHRASE": passphrase || "" },
    }) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    const details = (list[0]?.details as Array<Record<string, unknown>>) ?? [];
    return details
      .filter((d) => parseFloat(String(d.availBal || "0")) > 0 || parseFloat(String(d.frozenBal || "0")) > 0)
      .map((d) => ({ asset: String(d.ccy), free: String(d.availBal ?? "0"), locked: String(d.frozenBal ?? "0") }));
  }

  async placeOrder(params: OrderParams, apiKey: string, secret: string, passphrase?: string): Promise<OrderResult> {
    const ts = new Date().toISOString();
    const path = "/api/v5/trade/order";
    const body = JSON.stringify({
      instId: this.normSym(params.symbol), tdMode: "cash", side: params.side.toLowerCase(),
      ordType: params.type === "MARKET" ? "market" : "limit", sz: params.quantity, px: params.price, clOrdId: params.clientOrderId,
    });
    const sign = await this.okxSign(ts, "POST", path, body, secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      method: "POST", headers: { "OK-ACCESS-KEY": apiKey, "OK-ACCESS-SIGN": sign, "OK-ACCESS-TIMESTAMP": ts, "OK-ACCESS-PASSPHRASE": passphrase || "", "Content-Type": "application/json" }, body,
    }) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    const r = list[0] ?? {};
    return {
      orderId: String(r.ordId ?? ""), clientOrderId: String(r.clOrdId ?? ""), symbol: params.symbol,
      status: String(r.sCode === "0" ? "live" : "rejected"), side: params.side, type: params.type,
      price: params.price ?? "0", quantity: params.quantity, executedQty: "0", transactTime: Date.now(),
    };
  }

  async cancelOrder(orderId: string, symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<boolean> {
    const ts = new Date().toISOString();
    const path = "/api/v5/trade/cancel-order";
    const body = JSON.stringify({ instId: this.normSym(symbol), ordId: orderId });
    const sign = await this.okxSign(ts, "POST", path, body, secret);
    try {
      await this.fetchJson(`${this.baseUrl}${path}`, {
        method: "POST", headers: { "OK-ACCESS-KEY": apiKey, "OK-ACCESS-SIGN": sign, "OK-ACCESS-TIMESTAMP": ts, "OK-ACCESS-PASSPHRASE": passphrase || "", "Content-Type": "application/json" }, body,
      });
      return true;
    } catch { return false; }
  }

  async getOrderStatus(orderId: string, symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<OrderStatus> {
    const ts = new Date().toISOString();
    const path = `/api/v5/trade/order?ordId=${orderId}&instId=${this.normSym(symbol)}`;
    const sign = await this.okxSign(ts, "GET", path, "", secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      headers: { "OK-ACCESS-KEY": apiKey, "OK-ACCESS-SIGN": sign, "OK-ACCESS-TIMESTAMP": ts, "OK-ACCESS-PASSPHRASE": passphrase || "" },
    }) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    const o = list[0] ?? {};
    return {
      orderId: String(o.ordId ?? ""), clientOrderId: String(o.clOrdId ?? ""), symbol,
      status: String(o.state ?? ""), side: String(o.side ?? "").toUpperCase(), type: String(o.ordType ?? "").toUpperCase(),
      price: String(o.px ?? "0"), origQty: String(o.sz ?? "0"), executedQty: String(o.accFillSz ?? "0"),
      cummulativeQuoteQty: String(o.fillPx ?? "0"), time: Number(o.cTime ?? 0), updateTime: Number(o.uTime ?? 0),
    };
  }
}

// ─── Bitget Adapter ───

class BitgetAdapter extends ExchangeAdapter {
  readonly name = "bitget";
  readonly baseUrl = "https://api.bitget.com";

  private normSym(symbol: string) { return symbol.replace("/", "").toUpperCase(); }

  private async bitgetSign(ts: string, method: string, path: string, body: string, secret: string): Promise<string> {
    return this.signHmacSha256Base64(ts + method.toUpperCase() + path + body, secret);
  }

  async getTicker(symbol: string): Promise<Ticker> {
    const sym = this.normSym(symbol);
    const data = await this.fetchJson(`${this.baseUrl}/api/v2/spot/market/tickers?symbol=${sym}`) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    const t = list[0] ?? {};
    const last = Number(t.close ?? "0");
    const open = Number(t.open ?? "0");
    const change24h = open > 0 ? (last - open).toFixed(2) : "0";
    const changePct24h = String(t.changeRatio ? (Number(t.changeRatio) * 100).toFixed(2) : "0");
    return {
      symbol, price: String(t.close ?? "0"), bid: String(t.bidPr ?? "0"), ask: String(t.askPr ?? "0"),
      volume: String(t.baseVol ?? "0"), change24h, changePct24h, high24h: String(t.high24h ?? "0"), low24h: String(t.low24h ?? "0"),
    };
  }

  async getBalances(apiKey: string, secret: string, passphrase?: string): Promise<Balance[]> {
    const ts = String(Date.now());
    const path = "/api/v2/spot/account/assets";
    const sign = await this.bitgetSign(ts, "GET", path, "", secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      headers: { "ACCESS-KEY": apiKey, "ACCESS-SIGN": sign, "ACCESS-TIMESTAMP": ts, "ACCESS-PASSPHRASE": passphrase || "", "Content-Type": "application/json" },
    }) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    return list
      .filter((b) => parseFloat(String(b.available ?? "0")) > 0 || parseFloat(String(b.frozen ?? "0")) > 0)
      .map((b) => ({ asset: String(b.coin), free: String(b.available ?? "0"), locked: String(b.frozen ?? "0") }));
  }

  async placeOrder(params: OrderParams, apiKey: string, secret: string, passphrase?: string): Promise<OrderResult> {
    const ts = String(Date.now());
    const path = "/api/v2/spot/trade/placeOrder";
    const body = JSON.stringify({
      symbol: this.normSym(params.symbol), side: params.side.toLowerCase(),
      orderType: params.type === "MARKET" ? "market" : "limit", size: params.quantity,
      price: params.price, force: (params.timeInForce ?? "gtc").toLowerCase(), clientOid: params.clientOrderId,
    });
    const sign = await this.bitgetSign(ts, "POST", path, body, secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      method: "POST", headers: { "ACCESS-KEY": apiKey, "ACCESS-SIGN": sign, "ACCESS-TIMESTAMP": ts, "ACCESS-PASSPHRASE": passphrase || "", "Content-Type": "application/json" }, body,
    }) as Record<string, unknown>;
    const result = (data.data as Record<string, unknown>) ?? {};
    return {
      orderId: String(result.orderId ?? ""), clientOrderId: String(result.clientOid ?? ""), symbol: params.symbol,
      status: "NEW", side: params.side, type: params.type, price: params.price ?? "0", quantity: params.quantity, executedQty: "0", transactTime: Date.now(),
    };
  }

  async cancelOrder(orderId: string, symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<boolean> {
    const ts = String(Date.now());
    const path = "/api/v2/spot/trade/cancelOrder";
    const body = JSON.stringify({ symbol: this.normSym(symbol), orderId });
    const sign = await this.bitgetSign(ts, "POST", path, body, secret);
    try {
      await this.fetchJson(`${this.baseUrl}${path}`, {
        method: "POST", headers: { "ACCESS-KEY": apiKey, "ACCESS-SIGN": sign, "ACCESS-TIMESTAMP": ts, "ACCESS-PASSPHRASE": passphrase || "", "Content-Type": "application/json" }, body,
      });
      return true;
    } catch { return false; }
  }

  async getOrderStatus(orderId: string, symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<OrderStatus> {
    const ts = String(Date.now());
    const path = `/api/v2/spot/trade/unfilled-orders?symbol=${this.normSym(symbol)}`;
    const sign = await this.bitgetSign(ts, "GET", path, "", secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      headers: { "ACCESS-KEY": apiKey, "ACCESS-SIGN": sign, "ACCESS-TIMESTAMP": ts, "ACCESS-PASSPHRASE": passphrase || "" },
    }) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    const o = list.find((item) => String(item.orderId) === orderId) ?? {};
    return {
      orderId: String(o.orderId ?? ""), clientOrderId: String(o.clientOid ?? ""), symbol,
      status: String(o.status ?? ""), side: String(o.side ?? "").toUpperCase(), type: String(o.orderType ?? "").toUpperCase(),
      price: String(o.priceAvg ?? o.price ?? "0"), origQty: String(o.size ?? "0"), executedQty: String(o.baseVolume ?? "0"),
      cummulativeQuoteQty: String(o.quoteVolume ?? "0"), time: Number(o.cTime ?? 0), updateTime: Number(o.uTime ?? 0),
    };
  }
}

// ─── KuCoin Adapter ───

class KuCoinAdapter extends ExchangeAdapter {
  readonly name = "kucoin";
  readonly baseUrl = "https://api.kucoin.com";

  private normSym(symbol: string) { return symbol.replace("/", "-").toUpperCase(); }

  private async kucoinSign(ts: string, method: string, endpoint: string, body: string, secret: string): Promise<string> {
    return this.signHmacSha256Base64(ts + method.toUpperCase() + endpoint + body, secret);
  }

  async getTicker(symbol: string): Promise<Ticker> {
    const sym = this.normSym(symbol);
    const [tickData, statsData] = await Promise.all([
      this.fetchJson(`${this.baseUrl}/api/v1/market/orderbook/level1?symbol=${sym}`),
      this.fetchJson(`${this.baseUrl}/api/v1/market/stats?symbol=${sym}`),
    ]);
    const tick = (tickData as Record<string, unknown>).data as Record<string, unknown>;
    const stats = (statsData as Record<string, unknown>).data as Record<string, unknown>;
    return {
      symbol, price: String(tick.price ?? "0"), bid: String(tick.bestBid ?? "0"), ask: String(tick.bestAsk ?? "0"),
      volume: String(stats.vol ?? "0"), change24h: String(stats.changePrice ?? "0"),
      changePct24h: String(stats.changeRate ? (Number(stats.changeRate) * 100).toFixed(2) : "0"),
      high24h: String(stats.high ?? "0"), low24h: String(stats.low ?? "0"),
    };
  }

  async getBalances(apiKey: string, secret: string, passphrase?: string): Promise<Balance[]> {
    const ts = String(Date.now());
    const endpoint = "/api/v1/accounts";
    const sign = await this.kucoinSign(ts, "GET", endpoint, "", secret);
    const data = await this.fetchJson(`${this.baseUrl}${endpoint}`, {
      headers: {
        "KC-API-KEY": apiKey, "KC-API-SIGN": sign, "KC-API-TIMESTAMP": ts,
        "KC-API-PASSPHRASE": await this.signHmacSha256Base64(passphrase || "", secret), "KC-API-KEY-VERSION": "2",
      },
    }) as Record<string, unknown>;
    const list = (data.data as Array<Record<string, unknown>>) ?? [];
    return list
      .filter((b) => parseFloat(String(b.balance || "0")) > 0)
      .map((b) => {
        const bal = Number(b.balance ?? "0");
        const avail = Number(b.available ?? "0");
        return { asset: String(b.currency), free: String(avail), locked: String(bal - avail) };
      });
  }

  async placeOrder(params: OrderParams, apiKey: string, secret: string, passphrase?: string): Promise<OrderResult> {
    const ts = String(Date.now());
    const endpoint = "/api/v1/orders";
    const body = JSON.stringify({
      symbol: this.normSym(params.symbol), side: params.side.toLowerCase(),
      type: params.type === "MARKET" ? "market" : "limit", size: params.quantity,
      price: params.price, timeInForce: (params.timeInForce ?? "gtc").toLowerCase(),
      clientOid: params.clientOrderId ?? crypto.randomUUID(),
    });
    const sign = await this.kucoinSign(ts, "POST", endpoint, body, secret);
    const data = await this.fetchJson(`${this.baseUrl}${endpoint}`, {
      method: "POST", headers: {
        "KC-API-KEY": apiKey, "KC-API-SIGN": sign, "KC-API-TIMESTAMP": ts,
        "KC-API-PASSPHRASE": await this.signHmacSha256Base64(passphrase || "", secret), "KC-API-KEY-VERSION": "2", "Content-Type": "application/json",
      }, body,
    }) as Record<string, unknown>;
    const result = (data.data as Record<string, unknown>) ?? {};
    return {
      orderId: String(result.orderId ?? ""), clientOrderId: String(result.clientOid ?? ""), symbol: params.symbol,
      status: "active", side: params.side, type: params.type, price: params.price ?? "0", quantity: params.quantity, executedQty: "0", transactTime: Date.now(),
    };
  }

  async cancelOrder(orderId: string, _symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<boolean> {
    const ts = String(Date.now());
    const endpoint = `/api/v1/orders/${orderId}`;
    const sign = await this.kucoinSign(ts, "DELETE", endpoint, "", secret);
    try {
      await this.fetchJson(`${this.baseUrl}${endpoint}`, {
        method: "DELETE", headers: {
          "KC-API-KEY": apiKey, "KC-API-SIGN": sign, "KC-API-TIMESTAMP": ts,
          "KC-API-PASSPHRASE": await this.signHmacSha256Base64(passphrase || "", secret), "KC-API-KEY-VERSION": "2",
        },
      });
      return true;
    } catch { return false; }
  }

  async getOrderStatus(orderId: string, _symbol: string, apiKey: string, secret: string, passphrase?: string): Promise<OrderStatus> {
    const ts = String(Date.now());
    const endpoint = `/api/v1/orders/${orderId}`;
    const sign = await this.kucoinSign(ts, "GET", endpoint, "", secret);
    const data = await this.fetchJson(`${this.baseUrl}${endpoint}`, {
      headers: {
        "KC-API-KEY": apiKey, "KC-API-SIGN": sign, "KC-API-TIMESTAMP": ts,
        "KC-API-PASSPHRASE": await this.signHmacSha256Base64(passphrase || "", secret), "KC-API-KEY-VERSION": "2",
      },
    }) as Record<string, unknown>;
    const o = (data.data as Record<string, unknown>) ?? {};
    const isActive = o.isActive === true;
    const cancelExist = o.cancelExist === true;
    const status = isActive ? "active" : cancelExist ? "cancelled" : "done";
    return {
      orderId: String(o.id ?? ""), clientOrderId: String(o.clientOid ?? ""), symbol: String(o.symbol ?? "").replace("-", "/"),
      status, side: String(o.side ?? "").toUpperCase(), type: String(o.type ?? "").toUpperCase(),
      price: String(o.price ?? "0"), origQty: String(o.size ?? "0"), executedQty: String(o.dealSize ?? "0"),
      cummulativeQuoteQty: String(o.dealFunds ?? "0"), time: Number(o.createdAt ?? 0), updateTime: Number(o.updatedAt ?? 0),
    };
  }
}

// ─── Kraken Adapter ───

class KrakenAdapter extends ExchangeAdapter {
  readonly name = "kraken";
  readonly baseUrl = "https://api.kraken.com";

  private krakenPairs: Record<string, string> = {
    "BTC/USDT": "XBTUSDT", "ETH/USDT": "ETHUSDT", "SOL/USDT": "SOLUSDT", "BNB/USDT": "BNBUSDT",
    "XRP/USDT": "XRPUSDT", "DOGE/USDT": "DOGEUSDT", "ADA/USDT": "ADAUSDT", "AVAX/USDT": "AVAXUSDT",
    "LINK/USDT": "LINKUSDT", "DOT/USDT": "DOTUSDT",
  };

  private normSym(symbol: string): string {
    return this.krakenPairs[symbol.toUpperCase()] || symbol.replace("/", "").toUpperCase();
  }

  private async krakenSign(path: string, nonce: string, postData: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const sha256 = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(nonce + postData)));
    const key = await crypto.subtle.importKey(
      "raw", Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]
    );
    const msg = encoder.encode(path);
    const combined = new Uint8Array(msg.length + sha256.length);
    combined.set(msg, 0); combined.set(sha256, msg.length);
    const signature = await crypto.subtle.sign("HMAC", key, combined);
    return btoa(String.fromCharCode(...new Uint8Array(signature)));
  }

  async getTicker(symbol: string): Promise<Ticker> {
    const sym = this.normSym(symbol);
    const data = await this.fetchJson(`${this.baseUrl}/0/public/Ticker?pair=${sym}`) as Record<string, unknown>;
    const result = (data.result as Record<string, unknown>) ?? {};
    const tick = result[sym] as Array<unknown>;
    let price = "0", bid = "0", ask = "0", volume = "0", change24h = "0", changePct24h = "0", high24h = "0", low24h = "0";
    if (Array.isArray(tick)) {
      price = String(tick[2] ?? "0"); bid = String(tick[1] ?? "0"); ask = String(tick[0] ?? "0");
      volume = String(tick[3] ?? "0"); high24h = String(tick[5] ?? "0"); low24h = String(tick[6] ?? "0");
      const open = Number(tick[7] ?? "0"); const last = Number(tick[2] ?? "0");
      if (open > 0) { change24h = String((last - open).toFixed(2)); changePct24h = String(((last - open) / open * 100).toFixed(2)); }
    }
    return { symbol, price, bid, ask, volume, change24h, changePct24h, high24h, low24h };
  }

  async getBalances(apiKey: string, secret: string): Promise<Balance[]> {
    const nonce = String(Date.now() * 1000);
    const path = "/0/private/Balance";
    const postData = `nonce=${nonce}`;
    const sign = await this.krakenSign(path, nonce, postData, secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      method: "POST", headers: { "API-Key": apiKey, "API-Sign": sign, "Content-Type": "application/x-www-form-urlencoded" }, body: postData,
    }) as Record<string, unknown>;
    const result = (data.result as Record<string, unknown>) ?? {};
    return Object.entries(result)
      .filter(([_, v]) => parseFloat(String(v)) > 0)
      .map(([k, v]) => ({ asset: k.replace(/^Z/, "").replace(/^X/, ""), free: String(v), locked: "0" }));
  }

  async placeOrder(params: OrderParams, apiKey: string, secret: string): Promise<OrderResult> {
    const nonce = String(Date.now() * 1000);
    const path = "/0/private/AddOrder";
    const parts = [`nonce=${nonce}`, `pair=${this.normSym(params.symbol)}`, `type=${params.side.toLowerCase()}`, `ordertype=${params.type === "MARKET" ? "market" : "limit"}`, `volume=${params.quantity}`];
    if (params.price) parts.push(`price=${params.price}`);
    if (params.clientOrderId) parts.push(`userref=${params.clientOrderId}`);
    const postData = parts.join("&");
    const sign = await this.krakenSign(path, nonce, postData, secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      method: "POST", headers: { "API-Key": apiKey, "API-Sign": sign, "Content-Type": "application/x-www-form-urlencoded" }, body: postData,
    }) as Record<string, unknown>;
    const result = (data.result as Record<string, unknown>) ?? {};
    const txids = (result.txid as string[]) ?? [];
    return {
      orderId: txids[0] ?? "", clientOrderId: params.clientOrderId ?? "", symbol: params.symbol,
      status: "open", side: params.side, type: params.type, price: params.price ?? "0", quantity: params.quantity, executedQty: "0", transactTime: Date.now(),
    };
  }

  async cancelOrder(orderId: string, _symbol: string, apiKey: string, secret: string): Promise<boolean> {
    const nonce = String(Date.now() * 1000);
    const path = "/0/private/CancelOrder";
    const postData = `nonce=${nonce}&txid=${orderId}`;
    const sign = await this.krakenSign(path, nonce, postData, secret);
    try {
      await this.fetchJson(`${this.baseUrl}${path}`, {
        method: "POST", headers: { "API-Key": apiKey, "API-Sign": sign, "Content-Type": "application/x-www-form-urlencoded" }, body: postData,
      });
      return true;
    } catch { return false; }
  }

  async getOrderStatus(orderId: string, symbol: string, apiKey: string, secret: string): Promise<OrderStatus> {
    const nonce = String(Date.now() * 1000);
    const path = "/0/private/QueryOrders";
    const postData = `nonce=${nonce}&txid=${orderId}`;
    const sign = await this.krakenSign(path, nonce, postData, secret);
    const data = await this.fetchJson(`${this.baseUrl}${path}`, {
      method: "POST", headers: { "API-Key": apiKey, "API-Sign": sign, "Content-Type": "application/x-www-form-urlencoded" }, body: postData,
    }) as Record<string, unknown>;
    const result = (data.result as Record<string, unknown>) ?? {};
    const o = (result[orderId] as Record<string, unknown>) ?? {};
    const descr = (o.descr as Record<string, unknown>) ?? {};
    return {
      orderId, clientOrderId: String(o.userref ?? ""), symbol,
      status: String(o.status ?? ""), side: String(descr.type ?? "").toUpperCase(), type: String(descr.ordertype ?? "").toUpperCase(),
      price: String(o.price ?? "0"), origQty: String(o.vol ?? "0"), executedQty: String(o.vol_exec ?? "0"),
      cummulativeQuoteQty: String(o.cost ?? "0"), time: Number(o.opentm ?? 0) * 1000, updateTime: Number(o.closetm ?? 0) * 1000 || Date.now(),
    };
  }
}

// ─── Exchange Connector Registry ───

class ExchangeConnector {
  private adapters = new Map<string, ExchangeAdapter>();
  constructor() {
    this.register(new BinanceAdapter());
    this.register(new BybitAdapter());
    this.register(new OKXAdapter());
    this.register(new BitgetAdapter());
    this.register(new KuCoinAdapter());
    this.register(new KrakenAdapter());
  }
  register(adapter: ExchangeAdapter) { this.adapters.set(adapter.name, adapter); }
  get(name: string): ExchangeAdapter | undefined { return this.adapters.get(name.toLowerCase()); }
  supported(): string[] { return Array.from(this.adapters.keys()); }
}

const connector = new ExchangeConnector();

// ─── Auth Helper ───

async function getUserId(req: Request): Promise<{ userId: string | null; error: Response | null }> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) return { userId: null, error: jsonError("UNAUTHORIZED", "Missing authorization header", 401) };
  const token = authHeader.replace("Bearer ", "");
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return { userId: null, error: jsonError("UNAUTHORIZED", "Invalid token", 401) };
  return { userId: user.id, error: null };
}

// ─── Credential Helper ───

async function getCredentials(userId: string, exchange: string) {
  const { data, error } = await supabase
    .from("exchange_connections")
    .select("api_key_encrypted, secret_encrypted, passphrase_encrypted, mode, is_active")
    .eq("user_id", userId)
    .eq("exchange", exchange)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`DB error: ${error.message}`);
  if (!data) return null;
  return data;
}

// ─── Response Helpers ───

function jsonError(code: string, message: string, status = 400, detail?: unknown) {
  const body = JSON.stringify({ error: { code, message, detail } });
  return new Response(body, { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
}

function jsonSuccess(data: unknown, status = 200) {
  const body = JSON.stringify({ data });
  return new Response(body, { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
}

// ─── Main Handler ───

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/$/, "");

  // Read body once for all POST requests
  let body: Record<string, unknown> = {};
  if (req.method === "POST") {
    try {
      const cloned = req.clone();
      body = await cloned.json();
    } catch { /* ignore parse errors */ }
  }
  const action = body.action as string | undefined;

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    // ─── GET /supported or action: supported — List supported exchanges (public) ───
    if ((req.method === "GET" && path.endsWith("/supported")) || action === "supported") {
      const adapters = connector.supported().map((name) => {
        const a = connector.get(name);
        return { name, baseUrl: a?.baseUrl ?? "", supportedPairs: ["BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT", "XRP/USDT"], features: ["spot"] };
      });
      return jsonSuccess({ exchanges: connector.supported(), adapters });
    }

    // ─── All other routes require auth ───
    const { userId, error: authError } = await getUserId(req);
    if (authError || !userId) return authError || jsonError("UNAUTHORIZED", "Authentication required", 401);

    // ─── POST /ticker or action: ticker — Public ticker for any exchange ───
    if ((req.method === "POST" && path.endsWith("/ticker")) || action === "ticker") {
      const { exchange, symbol } = body;
      if (!exchange || !symbol) return jsonError("VALIDATION_ERROR", "exchange and symbol are required");
      const adapter = connector.get(exchange);
      if (!adapter) return jsonError("UNSUPPORTED_EXCHANGE", `Exchange '${exchange}' not supported`, 400);
      const ticker = await adapter.getTicker(symbol);
      return jsonSuccess(ticker);
    }

    // ─── POST /balance or action: balance — Requires saved credentials ───
    if ((req.method === "POST" && path.endsWith("/balance")) || action === "balance") {
      const { exchange } = body;
      if (!exchange) return jsonError("VALIDATION_ERROR", "exchange is required");
      const adapter = connector.get(exchange);
      if (!adapter) return jsonError("UNSUPPORTED_EXCHANGE", `Exchange '${exchange}' not supported`, 400);
      const creds = await getCredentials(userId, exchange);
      if (!creds) return jsonError("NO_CREDENTIALS", `No active API credentials found for ${exchange}`, 404);
      const balances = await adapter.getBalances(creds.api_key_encrypted || "", creds.secret_encrypted || "", creds.passphrase_encrypted || undefined);
      return jsonSuccess({ exchange, balances, mode: creds.mode });
    }

    // ─── POST /test or action: test — Test raw credentials WITHOUT saving ───
    if ((req.method === "POST" && path.endsWith("/test")) || action === "test") {
      const { exchange, apiKey, secret, passphrase, symbol } = body;
      if (!exchange || !apiKey || !secret) {
        return jsonError("VALIDATION_ERROR", "exchange, apiKey, and secret are required");
      }
      const adapter = connector.get(exchange);
      if (!adapter) return jsonError("UNSUPPORTED_EXCHANGE", `Exchange '${exchange}' not supported`, 400);

      try {
        const testSymbol = (symbol as string) || "BTC/USDT";
        // Validate credentials by fetching balances
        const balances = await adapter.getBalances(apiKey, secret, passphrase || undefined);
        // Confirm connectivity with a ticker
        const ticker = await adapter.getTicker(testSymbol);
        return jsonSuccess({
          valid: true,
          exchange,
          balances: balances.slice(0, 5),
          ticker: { symbol: testSymbol, price: ticker.price },
        });
      } catch (err) {
        if (err instanceof ExchangeApiError) {
          return jsonError("CREDENTIALS_INVALID", err.message, 401, err.response);
        }
        return jsonError("TEST_FAILED", err instanceof Error ? err.message : "Connection test failed", 500);
      }
    }

    // ─── POST /order or action: order — Place order ───
    if ((req.method === "POST" && path.endsWith("/order")) || action === "order") {
      const { exchange, symbol, side, type, quantity, price, stopPrice, timeInForce, clientOrderId } = body;
      if (!exchange || !symbol || !side || !type || !quantity) return jsonError("VALIDATION_ERROR", "exchange, symbol, side, type, quantity are required");
      const adapter = connector.get(exchange);
      if (!adapter) return jsonError("UNSUPPORTED_EXCHANGE", `Exchange '${exchange}' not supported`, 400);
      const creds = await getCredentials(userId, exchange);
      if (!creds) return jsonError("NO_CREDENTIALS", `No active API credentials found for ${exchange}`, 404);
      const orderParams: OrderParams = { symbol, side: side as "BUY" | "SELL", type: type as OrderParams["type"], quantity: String(quantity), price: price ? String(price) : undefined, stopPrice: stopPrice ? String(stopPrice) : undefined, timeInForce: (timeInForce as OrderParams["timeInForce"]) || "GTC", clientOrderId: clientOrderId || undefined };
      const result = await adapter.placeOrder(orderParams, creds.api_key_encrypted || "", creds.secret_encrypted || "", creds.passphrase_encrypted || undefined);
      const { error: dbError } = await supabase.from("trading_orders").insert({
        user_id: userId, exchange, exchange_order_id: result.orderId, client_order_id: result.clientOrderId,
        symbol, side: side.toUpperCase(), type: type.toUpperCase(), quantity: Number(quantity), price: price ? Number(price) : null, status: "open", mode: creds.mode || "live",
      });
      if (dbError) console.error("DB insert error:", dbError);
      return jsonSuccess({ order: result, recorded: !dbError });
    }

    // ─── POST /cancel or action: cancel — Cancel order ───
    if ((req.method === "POST" && path.endsWith("/cancel")) || action === "cancel") {
      const { exchange, orderId, symbol } = body;
      if (!exchange || !orderId || !symbol) return jsonError("VALIDATION_ERROR", "exchange, orderId, symbol are required");
      const adapter = connector.get(exchange);
      if (!adapter) return jsonError("UNSUPPORTED_EXCHANGE", `Exchange '${exchange}' not supported`, 400);
      const creds = await getCredentials(userId, exchange);
      if (!creds) return jsonError("NO_CREDENTIALS", `No active API credentials found for ${exchange}`, 404);
      const cancelled = await adapter.cancelOrder(orderId, symbol, creds.api_key_encrypted || "", creds.secret_encrypted || "", creds.passphrase_encrypted || undefined);
      if (cancelled) {
        await supabase.from("trading_orders").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("exchange_order_id", orderId).eq("user_id", userId);
      }
      return jsonSuccess({ cancelled });
    }

    // ─── POST /status or action: status — Get order status ───
    if ((req.method === "POST" && path.endsWith("/status")) || action === "status") {
      const { exchange, orderId, symbol } = body;
      if (!exchange || !orderId || !symbol) return jsonError("VALIDATION_ERROR", "exchange, orderId, symbol are required");
      const adapter = connector.get(exchange);
      if (!adapter) return jsonError("UNSUPPORTED_EXCHANGE", `Exchange '${exchange}' not supported`, 400);
      const creds = await getCredentials(userId, exchange);
      if (!creds) return jsonError("NO_CREDENTIALS", `No active API credentials found for ${exchange}`, 404);
      const status = await adapter.getOrderStatus(orderId, symbol, creds.api_key_encrypted || "", creds.secret_encrypted || "", creds.passphrase_encrypted || undefined);
      return jsonSuccess(status);
    }

    return jsonError("NOT_FOUND", "Route not found. Use 'action' field or correct path.", 404);
  } catch (err) {
    console.error("Exchange connector error:", err);
    if (err instanceof ExchangeApiError) return jsonError("EXCHANGE_API_ERROR", err.message, err.statusCode, err.response);
    return jsonError("INTERNAL", err instanceof Error ? err.message : "Unknown error", 500);
  }
});