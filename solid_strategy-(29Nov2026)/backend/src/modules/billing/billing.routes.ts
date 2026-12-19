import { Router, Request, Response } from 'express';

const router = Router();

// GET /api/billing/subscription - Get current user active plan
router.get('/subscription', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      planId: 'pro',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      cancelAtPeriodEnd: false,
    },
    timestamp: new Date().toISOString(),
  });
});

// POST /api/billing/create-checkout-session - Stripe Checkout Link
router.post('/create-checkout-session', (req: Request, res: Response) => {
  const { planId, cycle } = req.body;

  res.json({
    success: true,
    checkoutUrl: `https://checkout.stripe.com/pay/mock_session_${planId}_${cycle || '1y'}`,
    timestamp: new Date().toISOString(),
  });
});

// POST /api/billing/webhook - Stripe Webhook Receiver
router.post('/webhook', (req: Request, res: Response) => {
  // Stripe webhook payload verification logic
  res.json({ received: true });
});

export default router;
