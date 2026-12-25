import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ─── Types ───

interface OrderRow {
  id: number;
  user_id: string;
  mode: "paper" | "demo" | "live";
  exchange: string;
  symbol: string;
  side: "BUY" | "SELL";
  type: "LIMIT" | "MARKET" | "STOP_LIMIT" | "OCO" | "TRAILING_STOP";
  quantity: number;
  price: number | null;
  stop_price: number | null;
  filled_quantity: number;
  avg_fill_price: number;
  status: string;
  leverage: number;
  reduce_only: boolean;
  bot_id: string | null;
  strategy_id: string | null;
}

// ─── Simulated Price Feed ───

const BASE_PRICES: Record<string, number> = {
  "BTC/USDT": 84200,
  "ETH/USDT": 3200,
  "SOL/USDT": 175,
  "BNB/USDT": 580,
  "XRP/USDT": 0.62,
  "ADA/USDT": 0.45,
  "DOGE/USDT": 0.12,
  "AVAX/USDT": 35,
  "DOT/USDT": 7.2,
  "MATIC/USDT": 0.85,
};

function getCurrentPrice(symbol: string): number {
  const base = BASE_PRICES[symbol.toUpperCase()] ?? 100;
  const wiggle = (Math.random() - 0.48) * 0.004;
  return base * (1 + wiggle);
}

// ─── Simulated Execution ───

interface FillResult {
  filledQuantity: number;
  fillPrice: number;
  commission: number;
  isMaker: boolean;
}

function simulateExecution(order: OrderRow): FillResult {
  const currentPrice = getCurrentPrice(order.symbol);

  let fillPrice: number;
  let filledQuantity: number;
  let isMaker = true;

  if (order.type === "MARKET") {
    fillPrice = currentPrice * (1 + (Math.random() - 0.5) * 0.001);
    filledQuantity = order.quantity;
    isMaker = false;
  } else if (order.type === "LIMIT") {
    if (!order.price) {
      fillPrice = currentPrice;
      filledQuantity = order.quantity;
    } else if (order.side === "BUY" && currentPrice <= order.price) {
      fillPrice = Math.min(currentPrice, order.price);
      filledQuantity = order.quantity;
    } else if (order.side === "SELL" && currentPrice >= order.price) {
      fillPrice = Math.max(currentPrice, order.price);
      filledQuantity = order.quantity;
    } else {
      filledQuantity = Math.random() > 0.3 ? order.quantity * (0.3 + Math.random() * 0.5) : 0;
      fillPrice = currentPrice;
      isMaker = true;
    }
  } else {
    fillPrice = currentPrice;
    filledQuantity = order.quantity;
  }

  filledQuantity = Math.min(filledQuantity, order.quantity);
  const commission = filledQuantity * fillPrice * 0.001;

  return { filledQuantity, fillPrice, commission, isMaker };
}

// ─── Position Management ───

async function updatePosition(
  userId: string,
  mode: string,
  exchange: string,
  symbol: string,
  side: "BUY" | "SELL",
  fillQty: number,
  fillPrice: number,
  leverage: number,
  reduceOnly: boolean
): Promise<void> {
  const positionSide = side === "BUY" ? "LONG" : "SHORT";

  const { data: existingPos } = await supabase
    .from("trading_positions")
    .select("*")
    .eq("user_id", userId)
    .eq("mode", mode)
    .eq("exchange", exchange)
    .eq("symbol", symbol)
    .eq("side", positionSide)
    .eq("status", "open")
    .maybeSingle();

  if (existingPos) {
    if (reduceOnly) {
      const newQty = Number(existingPos.quantity) - fillQty;
      if (newQty <= 0) {
        const realizedPnl =
          positionSide === "LONG"
            ? (fillPrice - Number(existingPos.entry_price)) * Number(existingPos.quantity) * leverage
            : (Number(existingPos.entry_price) - fillPrice) * Number(existingPos.quantity) * leverage;

        await supabase
          .from("trading_positions")
          .update({
            quantity: 0,
            realized_pnl: Number(existingPos.realized_pnl) + realizedPnl,
            status: "closed",
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingPos.id);
      } else {
        const realizedPnl =
          positionSide === "LONG"
            ? (fillPrice - Number(existingPos.entry_price)) * fillQty * leverage
            : (Number(existingPos.entry_price) - fillPrice) * fillQty * leverage;

        await supabase
          .from("trading_positions")
          .update({
            quantity: newQty,
            realized_pnl: Number(existingPos.realized_pnl) + realizedPnl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingPos.id);
      }
    } else {
      const totalQty = Number(existingPos.quantity) + fillQty;
      const totalCost = Number(existingPos.entry_price) * Number(existingPos.quantity) + fillPrice * fillQty;
      const newEntryPrice = totalCost / totalQty;

      await supabase
        .from("trading_positions")
        .update({
          quantity: totalQty,
          entry_price: newEntryPrice,
          mark_price: fillPrice,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingPos.id);
    }
  } else if (!reduceOnly) {
    const { error: posError } = await supabase.from("trading_positions").insert({
      user_id: userId,
      mode,
      exchange,
      symbol,
      side: positionSide,
      quantity: fillQty,
      entry_price: fillPrice,
      mark_price: fillPrice,
      leverage,
      margin_type: "isolated",
      status: "open",
    });

    if (posError) {
      console.error("Position insert error:", posError);
    }
  }
}

// ─── Main Handler ───

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/$/, "");
  const method = req.method;

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Missing auth" } }), {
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

    // ─── POST /execute — Execute a pending order ───
    if (method === "POST" && (path.endsWith("/execute") || path.endsWith("/execution-engine"))) {
      const { orderId } = await req.json();

      if (!orderId) {
        return new Response(JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "orderId is required" } }), {
          status: 400,
          headers,
        });
      }

      const { data: order, error: fetchError } = await supabase
        .from("trading_orders")
        .select("*")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (fetchError || !order) {
        return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Order not found" } }), {
          status: 404,
          headers,
        });
      }

      const orderRow = order as OrderRow;

      if (orderRow.status !== "pending" && orderRow.status !== "open") {
        return new Response(
          JSON.stringify({ error: { code: "INVALID_STATE", message: `Order is ${orderRow.status}, not executable` } }),
          { status: 409, headers }
        );
      }

      // Transition to open if pending
      if (orderRow.status === "pending") {
        await supabase
          .from("trading_orders")
          .update({ status: "open", updated_at: new Date().toISOString() })
          .eq("id", orderId);
      }

      // Simulate execution for paper/demo; live would route to exchange
      const fill = simulateExecution(orderRow);

      if (fill.filledQuantity <= 0) {
        return new Response(
          JSON.stringify({
            data: { orderId, status: "open", message: "Order placed, waiting for fill" },
          }),
          { status: 200, headers }
        );
      }

      const newFilledQty = Number(orderRow.filled_quantity) + fill.filledQuantity;
      const totalCost = Number(orderRow.avg_fill_price) * Number(orderRow.filled_quantity) + fill.fillPrice * fill.filledQuantity;
      const newAvgPrice = newFilledQty > 0 ? totalCost / newFilledQty : 0;

      const newStatus = newFilledQty >= Number(orderRow.quantity) ? "filled" : "partially_filled";

      // Insert fill record
      const { error: fillError } = await supabase.from("trade_fills").insert({
        order_id: orderId,
        exchange_trade_id: `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        price: fill.fillPrice,
        quantity: fill.filledQuantity,
        commission: fill.commission,
        commission_asset: "USDT",
        is_maker: fill.isMaker,
        filled_at: new Date().toISOString(),
      });

      if (fillError) {
        console.error("Fill insert error:", fillError);
      }

      // Update order
      const { data: updatedOrder, error: updateError } = await supabase
        .from("trading_orders")
        .update({
          filled_quantity: newFilledQty,
          avg_fill_price: newAvgPrice,
          status: newStatus,
          commission: Number(orderRow.commission) + fill.commission,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select("*")
        .single();

      if (updateError) {
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: updateError.message } }), {
          status: 500,
          headers,
        });
      }

      // Update position
      await updatePosition(
        orderRow.user_id,
        orderRow.mode,
        orderRow.exchange,
        orderRow.symbol,
        orderRow.side,
        fill.filledQuantity,
        fill.fillPrice,
        orderRow.leverage,
        orderRow.reduce_only
      );

      return new Response(
        JSON.stringify({
          data: {
            order: updatedOrder,
            fill: {
              quantity: fill.filledQuantity,
              price: fill.fillPrice,
              commission: fill.commission,
              isMaker: fill.isMaker,
            },
          },
        }),
        { status: 200, headers }
      );
    }

    // ─── POST /batch-execute — Execute all pending/open orders ───
    if (method === "POST" && path.endsWith("/batch-execute")) {
      const { mode, botId } = await req.json();

      let query = supabase
        .from("trading_orders")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["pending", "open", "partially_filled"]);

      if (mode) query = query.eq("mode", mode);
      if (botId) query = query.eq("bot_id", botId);

      const { data: orders, error: listError } = await query;

      if (listError) {
        return new Response(JSON.stringify({ error: { code: "DB_ERROR", message: listError.message } }), {
          status: 500,
          headers,
        });
      }

      const results = [];
      for (const order of (orders || [])) {
        const orderRow = order as OrderRow;
        const fill = simulateExecution(orderRow);

        if (fill.filledQuantity > 0) {
          const newFilledQty = Number(orderRow.filled_quantity) + fill.filledQuantity;
          const totalCost = Number(orderRow.avg_fill_price) * Number(orderRow.filled_quantity) + fill.fillPrice * fill.filledQuantity;
          const newAvgPrice = newFilledQty > 0 ? totalCost / newFilledQty : 0;
          const newStatus = newFilledQty >= Number(orderRow.quantity) ? "filled" : "partially_filled";

          await supabase.from("trade_fills").insert({
            order_id: orderRow.id,
            exchange_trade_id: `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
            price: fill.fillPrice,
            quantity: fill.filledQuantity,
            commission: fill.commission,
            commission_asset: "USDT",
            is_maker: fill.isMaker,
            filled_at: new Date().toISOString(),
          });

          await supabase
            .from("trading_orders")
            .update({
              filled_quantity: newFilledQty,
              avg_fill_price: newAvgPrice,
              status: newStatus,
              commission: Number(orderRow.commission) + fill.commission,
              updated_at: new Date().toISOString(),
            })
            .eq("id", orderRow.id);

          await updatePosition(
            orderRow.user_id, orderRow.mode, orderRow.exchange, orderRow.symbol,
            orderRow.side, fill.filledQuantity, fill.fillPrice, orderRow.leverage, orderRow.reduce_only
          );

          results.push({ orderId: orderRow.id, status: newStatus, filledQty: fill.filledQuantity, price: fill.fillPrice });
        }
      }

      return new Response(JSON.stringify({ data: { executed: results.length, results } }), { status: 200, headers });
    }

    return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Route not found" } }), {
      status: 404,
      headers,
    });
  } catch (err) {
    console.error("Execution Engine error:", err);
    return new Response(
      JSON.stringify({ error: { code: "INTERNAL", message: err instanceof Error ? err.message : "Unknown error" } }),
      { status: 500, headers }
    );
  }
});
