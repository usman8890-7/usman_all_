import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { crypto } from "https://deno.land/std@0.224.0/crypto/mod.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ─── Type Definitions ───

interface NewOrderRequest {
  mode: "paper" | "demo" | "live";
  exchange?: string;
  symbol: string;
  side: "BUY" | "SELL";
  type: "LIMIT" | "MARKET" | "STOP_LIMIT" | "OCO" | "TRAILING_STOP";
  quantity: number;
  price?: number;
  stop_price?: number;
  time_in_force?: "GTC" | "IOC" | "FOK" | "GTD";
  reduce_only?: boolean;
  post_only?: boolean;
  leverage?: number;
  bot_id?: string;
  strategy_id?: string;
  metadata?: Record<string, unknown>;
}

// ─── Validation ───

function validateNewOrder(order: NewOrderRequest): string | null {
  if (!order.symbol || typeof order.symbol !== "string") return "Symbol is required";
  if (!["BUY", "SELL"].includes(order.side)) return "Side must be BUY or SELL";
  if (!["LIMIT", "MARKET", "STOP_LIMIT", "OCO", "TRAILING_STOP"].includes(order.type)) {
    return "Invalid order type";
  }
  if (!order.quantity || order.quantity <= 0) return "Quantity must be positive";
  if (Number.isNaN(order.quantity) || !Number.isFinite(order.quantity)) return "Quantity must be a valid number";
  if (order.quantity.toString().includes("e")) return "Quantity must not use scientific notation";

  if (order.type === "LIMIT" || order.type === "STOP_LIMIT") {
    if (!order.price || order.price <= 0) return "Price is required for LIMIT orders";
  }
  if (order.type === "STOP_LIMIT" || order.type === "OCO") {
    if (!order.stop_price || order.stop_price <= 0) return "Stop price is required";
  }

  if (order.leverage && (order.leverage < 1 || order.leverage > 125)) {
    return "Leverage must be between 1 and 125";
  }

  if (!["paper", "demo", "live"].includes(order.mode)) return "Invalid trading mode";

  return null;
}

// ─── Client Order ID Generation ───

function generateClientOrderId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `dfbx_${hex}`;
}

// ─── Order State Machine ───

type OrderStatus = "pending" | "open" | "partially_filled" | "filled" | "canceled" | "rejected" | "expired" | "canceling";

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["open", "rejected"],
  open: ["partially_filled", "filled", "canceling", "expired"],
  partially_filled: ["partially_filled", "filled", "canceling", "expired"],
  filled: [],
  canceled: [],
  rejected: [],
  expired: [],
  canceling: ["canceled", "partially_filled"],
};

function isValidTransition(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

// ─── Main Handler ───

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/$/, "");
  const method = req.method;

  // CORS
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    // Auth: extract JWT from Authorization header
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Missing authorization header" } }), {
        status: 401,
        headers,
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Invalid token" } }), {
        status: 401,
        headers,
      });
    }

    const userId = user.id;

    // ─── POST /orders — Create Order ───
    if (method === "POST" && (path.endsWith("/orders") || path.endsWith("/create-order"))) {
      const body: NewOrderRequest = await req.json();

      const validationError = validateNewOrder(body);
      if (validationError) {
        return new Response(JSON.stringify({ error: { code: "VALIDATION_ERROR", message: validationError } }), {
          status: 400,
          headers,
        });
      }

      const clientOrderId = generateClientOrderId();

      const { data: order, error: insertError } = await supabase
        .from("trading_orders")
        .insert({
          user_id: userId,
          mode: body.mode,
          exchange: body.exchange || "binance",
          symbol: body.symbol.toUpperCase(),
          side: body.side,
          type: body.type,
          quantity: body.quantity,
          price: body.price ?? null,
          stop_price: body.stop_price ?? null,
          time_in_force: body.time_in_force || "GTC",
          reduce_only: body.reduce_only ?? false,
          post_only: body.post_only ?? false,
          leverage: body.leverage ?? 1,
          client_order_id: clientOrderId,
          status: "pending",
          bot_id: body.bot_id ?? null,
          strategy_id: body.strategy_id ?? null,
          metadata: body.metadata ?? null,
        })
        .select("*")
        .single();

      if (insertError) {
        console.error("Order insert error:", insertError);
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: insertError.message } }), {
          status: 500,
          headers,
        });
      }

      return new Response(JSON.stringify({ data: order }), { status: 201, headers });
    }

    // ─── GET /orders — List Orders ───
    if (method === "GET" && (path.endsWith("/orders") || path.endsWith("/create-order"))) {
      const mode = url.searchParams.get("mode");
      const status = url.searchParams.get("status");
      const symbol = url.searchParams.get("symbol");
      const limit = parseInt(url.searchParams.get("limit") || "50");
      const offset = parseInt(url.searchParams.get("offset") || "0");

      let query = supabase
        .from("trading_orders")
        .select("*", { count: "exact" })
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (mode) query = query.eq("mode", mode);
      if (status) query = query.eq("status", status);
      if (symbol) query = query.eq("symbol", symbol.toUpperCase());

      const { data: orders, count, error: listError } = await query;

      if (listError) {
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: listError.message } }), {
          status: 500,
          headers,
        });
      }

      return new Response(JSON.stringify({ data: orders, meta: { total: count ?? 0, limit, offset } }), {
        status: 200,
        headers,
      });
    }

    // ─── GET /orders/:id — Get Single Order ───
    const orderIdMatch = path.match(/\/orders\/(\d+)$/);
    if (method === "GET" && orderIdMatch) {
      const orderId = orderIdMatch[1];

      const { data: order, error: getError } = await supabase
        .from("trading_orders")
        .select("*, trade_fills(*)")
        .eq("id", orderId)
        .eq("user_id", userId)
        .maybeSingle();

      if (getError) {
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: getError.message } }), {
          status: 500,
          headers,
        });
      }

      if (!order) {
        return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Order not found" } }), {
          status: 404,
          headers,
        });
      }

      return new Response(JSON.stringify({ data: order }), { status: 200, headers });
    }

    // ─── PUT /orders/:id/cancel — Cancel Order ───
    const cancelMatch = path.match(/\/orders\/(\d+)\/cancel$/);
    if (method === "PUT" && cancelMatch) {
      const orderId = cancelMatch[1];

      // Fetch current order
      const { data: order, error: fetchError } = await supabase
        .from("trading_orders")
        .select("id, status, mode")
        .eq("id", orderId)
        .eq("user_id", userId)
        .maybeSingle();

      if (fetchError || !order) {
        return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Order not found" } }), {
          status: 404,
          headers,
        });
      }

      const currentStatus = order.status as OrderStatus;

      // State machine: only open/partially_filled orders can be canceled
      if (!isValidTransition(currentStatus, "canceling")) {
        return new Response(
          JSON.stringify({
            error: { code: "INVALID_TRANSITION", message: `Cannot cancel order in ${currentStatus} state` },
          }),
          { status: 409, headers }
        );
      }

      // Transition to canceling first, then canceled
      const { data: updated, error: updateError } = await supabase
        .from("trading_orders")
        .update({ status: "canceled", updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .select("*")
        .single();

      if (updateError) {
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: updateError.message } }), {
          status: 500,
          headers,
        });
      }

      return new Response(JSON.stringify({ data: updated }), { status: 200, headers });
    }

    // ─── PUT /orders/:id/status — Update Order Status (state machine enforced) ───
    const statusMatch = path.match(/\/orders\/(\d+)\/status$/);
    if (method === "PUT" && statusMatch) {
      const orderId = statusMatch[1];
      const { status: newStatus } = await req.json();

      if (!newStatus) {
        return new Response(JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "Status is required" } }), {
          status: 400,
          headers,
        });
      }

      const { data: order, error: fetchError } = await supabase
        .from("trading_orders")
        .select("id, status")
        .eq("id", orderId)
        .eq("user_id", userId)
        .maybeSingle();

      if (fetchError || !order) {
        return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Order not found" } }), {
          status: 404,
          headers,
        });
      }

      if (!isValidTransition(order.status as OrderStatus, newStatus as OrderStatus)) {
        return new Response(
          JSON.stringify({
            error: {
              code: "INVALID_TRANSITION",
              message: `Cannot transition from ${order.status} to ${newStatus}`,
            },
          }),
          { status: 409, headers }
        );
      }

      const { data: updated, error: updateError } = await supabase
        .from("trading_orders")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .select("*")
        .single();

      if (updateError) {
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: updateError.message } }), {
          status: 500,
          headers,
        });
      }

      return new Response(JSON.stringify({ data: updated }), { status: 200, headers });
    }

    return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Route not found" } }), {
      status: 404,
      headers,
    });
  } catch (err) {
    console.error("Order Manager error:", err);
    return new Response(
      JSON.stringify({ error: { code: "INTERNAL", message: err instanceof Error ? err.message : "Unknown error" } }),
      { status: 500, headers }
    );
  }
});
