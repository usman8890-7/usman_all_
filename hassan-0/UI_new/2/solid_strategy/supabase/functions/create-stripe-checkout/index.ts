import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY")!;

const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const PLANS: Record<string, { name: string; monthly: number; annual: number }> = {
  business: { name: "Business", monthly: 99, annual: 79 },
  pro: { name: "Pro", monthly: 49, annual: 39 },
  enterprise: { name: "Enterprise", monthly: 299, annual: 239 },
};

interface CheckoutRequest {
  plan: string;
  billingCycle: "monthly" | "annual";
  basePath: string;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "http://localhost:5173";

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
    }

    const body: CheckoutRequest = await req.json();
    const { plan, billingCycle, basePath } = body;

    if (!plan || !PLANS[plan]) {
      return new Response(JSON.stringify({ error: "Invalid plan. Choose: business, pro, enterprise" }), {
        status: 400,
        headers,
      });
    }

    if (!billingCycle || !["monthly", "annual"].includes(billingCycle)) {
      return new Response(JSON.stringify({ error: "Invalid billing cycle. Choose: monthly, annual" }), {
        status: 400,
        headers,
      });
    }

    const planData = PLANS[plan];
    const unitPrice = billingCycle === "annual" ? planData.annual : planData.monthly;
    const unitAmount = Math.round(unitPrice * 100); // Stripe uses cents
    const taxAmount = Math.round(unitPrice * 0.08 * 100);

    const planLabel = `${planData.name} Plan (${billingCycle === "annual" ? "Annual" : "Monthly"})`;
    const billingLabel = billingCycle === "annual" ? "Annual billing (20% off)" : "Monthly billing";

    const pathPrefix = basePath ? `/${basePath}` : "";
    const successUrl = `${origin}${pathPrefix}/app/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}${pathPrefix}/app/checkout/failure`;

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "hosted",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: planLabel,
              description: billingLabel,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        },
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Tax (8%)",
              description: "Applicable sales tax",
            },
            unit_amount: taxAmount,
          },
          quantity: 1,
        },
      ],
      payment_method_types: ["card", "us_bank_account", "link"],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        plan,
        billingCycle,
      },
    });

    if (!session.url || !session.id) {
      return new Response(JSON.stringify({ error: "Failed to create Stripe checkout session" }), {
        status: 500,
        headers,
      });
    }

    const taxInDollars = Math.round(unitPrice * 0.08 * 100) / 100;

    // Insert order into database
    const { data: orderHeader, error: orderError } = await supabase
      .from("order_headers")
      .insert({
        currency: "USD",
        payment_provider: "stripe",
        checkout_session_id: session.id,
        status: "pending_payment",
        subtotal_items: unitPrice,
        tax_total: taxInDollars,
        shipping_total: 0,
        discount_price: 0,
        recipient: {},
      })
      .select("id")
      .single();

    if (orderError) {
      console.error("Order header insert error:", orderError);
      return new Response(JSON.stringify({ error: "Failed to create order", detail: orderError.message }), {
        status: 500,
        headers,
      });
    }

    // Insert order items
    const { error: itemError } = await supabase
      .from("order_items")
      .insert([
        {
          order_id: orderHeader.id,
          product_id: `plan_${plan}`,
          product_name: planLabel,
          quantity: 1,
          unit_price: unitPrice,
          final_price: unitPrice,
          subtotal: unitPrice,
        },
        {
          order_id: orderHeader.id,
          product_id: "tax",
          product_name: "Tax (8%)",
          quantity: 1,
          unit_price: taxInDollars,
          final_price: taxInDollars,
          subtotal: taxInDollars,
        },
      ]);

    if (itemError) {
      console.error("Order items insert error:", itemError);
    }

    return new Response(
      JSON.stringify({
        url: session.url,
        sessionId: session.id,
      }),
      { status: 200, headers }
    );
  } catch (err) {
    console.error("Stripe checkout error:", err);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        detail: err instanceof Error ? err.message : "Unknown error",
      }),
      { status: 500, headers }
    );
  }
});
