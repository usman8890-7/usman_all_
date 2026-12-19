import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useUserPlan } from '@/hooks/useUserPlan';
import SolidSpinner from '@/components/common/SolidSpinner';

interface BillingTaxDetails {
  fullName: string;
  company: string;
  email: string;
  address: string;
  city: string;
  country: string;
  postalCode: string;
  taxId: string;
}

interface PaymentMethod {
  id: string;
  type: 'card' | 'crypto';
  brand?: string;
  last4?: string;
  expiry?: string;
  cryptoNetwork?: string;
  cryptoAddress?: string;
  isDefault: boolean;
}

interface InvoiceRecord {
  id: string;
  date: string;
  amount: string;
  rawAmount: number;
  plan: string;
  status: 'Paid' | 'Processing';
  method: string;
  txHash: string;
}

const STORAGE_KEYS = {
  BILLING_TAX: 'ss_billing_tax_details_v2',
  PAYMENT_METHODS: 'ss_payment_methods_v2',
  AUTO_RENEW: 'ss_billing_auto_renew_v2',
  CURRENCY: 'ss_billing_currency_v2',
};

const defaultTaxDetails: BillingTaxDetails = {
  fullName: 'Hasnain Ali',
  company: 'Solid Quant Labs LLC',
  email: 'hasnain@solidstrategy.com',
  address: '3500 South DuPont Highway, Suite 102',
  city: 'Dover',
  country: 'United States',
  postalCode: 'DE 19901',
  taxId: 'US-EIN-9410293',
};

const initialPaymentMethods: PaymentMethod[] = [
  {
    id: 'pm-card-1',
    type: 'card',
    brand: 'Visa',
    last4: '4242',
    expiry: '12/2028',
    isDefault: true,
  },
  {
    id: 'pm-crypto-1',
    type: 'crypto',
    cryptoNetwork: 'TRC-20 (Tron)',
    cryptoAddress: 'TXfBk3n8pQ7mZ2rL9wV5s810293847aBC',
    isDefault: false,
  },
  {
    id: 'pm-crypto-2',
    type: 'crypto',
    cryptoNetwork: 'Arbitrum One (USDT)',
    cryptoAddress: '0x7F3a56D8b9410293C298e146Ab98C2F',
    isDefault: false,
  },
];

const initialInvoices: InvoiceRecord[] = [
  {
    id: 'INV-2026-0701',
    date: 'Jul 1, 2026',
    amount: '$49.00',
    rawAmount: 49.0,
    plan: 'Pro Plan — Monthly',
    status: 'Paid',
    method: 'Visa •••• 4242',
    txHash: 'ch_3N8x7F9102934242US',
  },
  {
    id: 'INV-2026-0601',
    date: 'Jun 1, 2026',
    amount: '$49.00',
    rawAmount: 49.0,
    plan: 'Pro Plan — Monthly',
    status: 'Paid',
    method: 'Visa •••• 4242',
    txHash: 'ch_3N6x1A8492014242US',
  },
  {
    id: 'INV-2026-0501',
    date: 'May 1, 2026',
    amount: '$49.00',
    rawAmount: 49.0,
    plan: 'Pro Plan — Monthly',
    status: 'Paid',
    method: 'USDT (TRC-20)',
    txHash: '0x9fa10283b7c8491029e847c29384b72',
  },
  {
    id: 'INV-2026-0401',
    date: 'Apr 1, 2026',
    amount: '$49.00',
    rawAmount: 49.0,
    plan: 'Pro Plan — Monthly',
    status: 'Paid',
    method: 'Visa •••• 4242',
    txHash: 'ch_3N4x2K7192034242US',
  },
  {
    id: 'INV-2026-0301',
    date: 'Mar 1, 2026',
    amount: '$49.00',
    rawAmount: 49.0,
    plan: 'Pro Plan — Monthly',
    status: 'Paid',
    method: 'Visa •••• 4242',
    txHash: 'ch_3N2x9L6182914242US',
  },
  {
    id: 'INV-2026-0201',
    date: 'Feb 1, 2026',
    amount: '$49.00',
    rawAmount: 49.0,
    plan: 'Pro Plan — Monthly',
    status: 'Paid',
    method: 'USDT (TRC-20)',
    txHash: '0x4ca829103847e192847c82910384b18',
  },
];

const availablePlans = [
  {
    id: 'starter',
    name: 'Starter',
    price: { monthly: 0, annual: 0 },
    period: '/month',
    features: [
      '1 Active Bot',
      'Paper Trading Engine',
      '3 Strategies Storage',
      'Basic Backtesting (1yr)',
      'Community Desk Access',
      'Basic Analytics Suite',
    ],
    color: 'bg-foreground-600/20',
    textColor: 'text-foreground-400',
    popular: false,
    cta: 'Downgrade to Free',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: { monthly: 49, annual: 39 },
    period: '/month',
    features: [
      '10 Active Quant Bots',
      'Live Trading — All Top Exchanges',
      'Unlimited Strategies',
      'AI Reversal Strategy Builder',
      'Full Backtesting (5yr Data)',
      'Advanced Analytics Suite',
      'Institutional Copy Trading',
      'Priority Support (4h SLA)',
      'REST & WebSocket API Access',
    ],
    color: 'bg-primary-500',
    textColor: 'text-primary-400',
    popular: true,
    cta: 'Current Plan',
  },
  {
    id: 'business',
    name: 'Business',
    price: { monthly: 99, annual: 79 },
    period: '/month',
    features: [
      '30 Active Quant Bots',
      'Everything in Pro Plan',
      'Team Workspace (5 Seats)',
      'Custom Model Hyperparameter Tuning',
      'Multi-Exchange Arbitrage Engine',
      'High-Frequency API (1000 req/min)',
      'Dedicated Slack & Telegram Desk',
      '99.5% Execution SLA Guarantee',
    ],
    color: 'bg-secondary-500/20',
    textColor: 'text-secondary-400',
    popular: false,
    cta: 'Upgrade to Business',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: { monthly: 299, annual: 239 },
    period: '/month',
    features: [
      'Unlimited Active Quant Bots',
      'Everything in Business Plan',
      'Dedicated VIP Account Executive',
      'Custom C++ Execution Engine',
      'Co-Located Low Latency Nodes',
      'SOC-2 Type II Compliance & Audit Logs',
      '99.99% Institutional Uptime SLA',
      'Private Custom API Endpoints',
    ],
    color: 'bg-accent-500/20',
    textColor: 'text-accent-400',
    popular: false,
    cta: 'Contact VIP Sales',
  },
];

export default function BillingPage() {
  const { currentPlan, displayName, userEmail } = useUserPlan();

  // Billing Interval
  const [annual, setAnnual] = useState(false);

  // Auto-renewal State
  const [autoRenew, setAutoRenew] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTO_RENEW);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Currency Selection
  const [currency, setCurrency] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CURRENCY) || 'USD ($)';
    } catch {
      return 'USD ($)';
    }
  });

  // Tax & Billing Details
  const [billingDetails, setBillingDetails] = useState<BillingTaxDetails>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BILLING_TAX);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      ...defaultTaxDetails,
      fullName: displayName || defaultTaxDetails.fullName,
      email: userEmail || defaultTaxDetails.email,
    };
  });

  // Payment Methods
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PAYMENT_METHODS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return initialPaymentMethods;
  });

  // Invoices
  const [invoices] = useState<InvoiceRecord[]>(initialInvoices);
  const [invoiceSearch, setInvoiceSearch] = useState('');

  // Modals & UI Controls
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [billingForm, setBillingForm] = useState<BillingTaxDetails>(billingDetails);
  const [billingSavedToast, setBillingSavedToast] = useState(false);

  const [showAddPaymentModal, setShowAddPaymentModal] = useState(false);
  const [paymentTab, setPaymentTab] = useState<'card' | 'crypto'>('card');
  const [newCardForm, setNewCardForm] = useState({
    name: displayName || 'Hasnain Ali',
    number: '',
    expiry: '',
    cvc: '',
  });
  const [newCryptoForm, setNewCryptoForm] = useState({
    network: 'TRC-20 (Tron)',
    address: '',
  });

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelStep, setCancelStep] = useState<'offer' | 'confirm'>('offer');
  const [pausedNotification, setPausedNotification] = useState(false);

  const [copiedAddressId, setCopiedAddressId] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  // Sync Auto-renew toggle
  const handleToggleAutoRenew = () => {
    const nextVal = !autoRenew;
    setAutoRenew(nextVal);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTO_RENEW, String(nextVal));
    } catch {}
  };

  // Sync Currency
  const handleCurrencyChange = (newCur: string) => {
    setCurrency(newCur);
    try {
      localStorage.setItem(STORAGE_KEYS.CURRENCY, newCur);
    } catch {}
  };

  // Save Billing Details
  const handleSaveBillingDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setBillingDetails(billingForm);
    try {
      localStorage.setItem(STORAGE_KEYS.BILLING_TAX, JSON.stringify(billingForm));
    } catch {}
    setShowBillingModal(false);
    setBillingSavedToast(true);
    setTimeout(() => setBillingSavedToast(false), 3000);
  };

  // Set Default Payment Method
  const handleSetDefaultPayment = (id: string) => {
    const updated = paymentMethods.map((pm) => ({
      ...pm,
      isDefault: pm.id === id,
    }));
    setPaymentMethods(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(updated));
    } catch {}
  };

  // Remove Payment Method
  const handleRemovePayment = (id: string) => {
    const remaining = paymentMethods.filter((pm) => pm.id !== id);
    if (remaining.length > 0 && !remaining.some((pm) => pm.isDefault)) {
      remaining[0].isDefault = true;
    }
    setPaymentMethods(remaining);
    try {
      localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(remaining));
    } catch {}
  };

  // Add Card Method
  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardForm.number || !newCardForm.expiry) return;
    const cleanNum = newCardForm.number.replace(/\s+/g, '');
    const last4 = cleanNum.slice(-4) || '8888';
    const brand = cleanNum.startsWith('5') ? 'Mastercard' : cleanNum.startsWith('3') ? 'Amex' : 'Visa';

    const newPm: PaymentMethod = {
      id: `pm-card-${Date.now()}`,
      type: 'card',
      brand,
      last4,
      expiry: newCardForm.expiry || '08/2029',
      isDefault: paymentMethods.length === 0,
    };
    const updated = [...paymentMethods, newPm];
    setPaymentMethods(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(updated));
    } catch {}
    setShowAddPaymentModal(false);
    setNewCardForm({ name: displayName || 'Hasnain Ali', number: '', expiry: '', cvc: '' });
  };

  // Add Crypto Method
  const handleAddCrypto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCryptoForm.address) return;
    const newPm: PaymentMethod = {
      id: `pm-crypto-${Date.now()}`,
      type: 'crypto',
      cryptoNetwork: newCryptoForm.network,
      cryptoAddress: newCryptoForm.address,
      isDefault: paymentMethods.length === 0,
    };
    const updated = [...paymentMethods, newPm];
    setPaymentMethods(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(updated));
    } catch {}
    setShowAddPaymentModal(false);
    setNewCryptoForm({ network: 'TRC-20 (Tron)', address: '' });
  };

  // Copy Crypto Address Helper
  const handleCopyAddress = (id: string, address: string) => {
    navigator.clipboard?.writeText(address);
    setCopiedAddressId(id);
    setTimeout(() => setCopiedAddressId(null), 2000);
  };

  // Export Invoices as CSV
  const handleExportCSV = () => {
    const headers = ['Invoice ID', 'Date', 'Plan', 'Amount', 'Status', 'Payment Method', 'Transaction Hash'];
    const rows = invoices.map((inv) => [
      inv.id,
      inv.date,
      `"${inv.plan}"`,
      inv.amount,
      inv.status,
      `"${inv.method}"`,
      inv.txHash,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Solid_Strategy_Invoices_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Genuine PDF Invoice Generator using jsPDF
  const handleDownloadInvoicePDF = async (inv: InvoiceRecord) => {
    setDownloadingPdfId(inv.id);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      // Theme Colors
      const primaryColor = [37, 99, 235]; // Indigo Blue
      const darkColor = [15, 23, 42]; // Slate 900
      const mutedColor = [100, 116, 139]; // Slate 500

      // 1. Top Banner / Header
      doc.setFillColor(darkColor[0], darkColor[1], darkColor[2]);
      doc.rect(0, 0, 210, 42, 'F');

      // Brand Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.setTextColor(255, 255, 255);
      doc.text('SOLID STRATEGY', 16, 18);

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text('AI Quantitative Algo Platform · Institutional Ledger', 16, 25);
      doc.text('Registration: Delaware Corp #9410293 · Delaware, USA', 16, 31);

      // Status Pill on top right
      doc.setFillColor(34, 197, 94); // Green
      doc.roundedRect(150, 12, 44, 18, 3, 3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text('OFFICIAL RECEIPT', 153, 20);
      doc.setFontSize(8);
      doc.text('STATUS: PAID', 162, 26);

      // 2. Invoice Details Grid
      let y = 54;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
      doc.text(`INVOICE: ${inv.id}`, 16, y);

      y += 8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
      doc.text(`Issue Date: ${inv.date}`, 16, y);
      doc.text(`Billing Cycle: Monthly Auto-Recurring`, 16, y + 5);
      doc.text(`Payment Instrument: ${inv.method}`, 16, y + 10);
      doc.text(`Transaction Reference: ${inv.txHash}`, 16, y + 15);

      // Customer Info Box
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(118, 48, 76, 32, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
      doc.text('BILLED TO (CUSTOMER):', 123, 55);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(billingDetails.fullName || 'Institutional Trader', 123, 61);
      doc.text(billingDetails.company || 'Trading Entity', 123, 66);
      doc.text(`${billingDetails.city}, ${billingDetails.country}`, 123, 71);
      doc.text(`Tax ID: ${billingDetails.taxId || 'N/A'}`, 123, 76);

      // 3. Line Items Table Header
      y = 92;
      doc.setFillColor(241, 245, 249);
      doc.rect(16, y, 178, 10, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
      doc.text('DESCRIPTION', 20, y + 6.5);
      doc.text('PERIOD', 105, y + 6.5);
      doc.text('RATE', 145, y + 6.5);
      doc.text('AMOUNT (USD)', 170, y + 6.5);

      // Table Row
      y += 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(inv.plan, 20, y + 7);
      doc.text('30 Days', 105, y + 7);
      doc.text(inv.amount, 145, y + 7);
      doc.setFont('helvetica', 'bold');
      doc.text(inv.amount, 175, y + 7);

      // Sub-item details
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
      doc.text('• Refined Structure Concept (RSC) Reversal Strategy Engine Access', 22, y + 13);
      doc.text('• 10 Automated Bots & High-Speed WebSocket Exchange Data Streams', 22, y + 18);

      // Divider Line
      y += 26;
      doc.setDrawColor(226, 232, 240);
      doc.line(16, y, 194, y);

      // Summary Box
      y += 8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
      doc.text('Subtotal:', 140, y);
      doc.text(inv.amount, 175, y);

      y += 6;
      doc.text('Estimated Sales Tax / VAT (0.0%):', 140, y);
      doc.text('$0.00', 175, y);

      y += 8;
      doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.rect(136, y - 5, 58, 12, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text('TOTAL PAID:', 140, y + 2.5);
      doc.text(inv.amount, 174, y + 2.5);

      // 4. Institutional Security Stamp & Footer
      y = 175;
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(16, y, 178, 30, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text('VERIFIED CRYPTOGRAPHIC EXECUTION & AUDIT GUARANTEE', 22, y + 8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
      doc.text(
        'This receipt certifies systematic service delivery under Solid Strategy Non-Custodial Trading Protocol.',
        22,
        y + 14
      );
      doc.text(
        `Digital Signature Token: 0x89410293ae7f...${inv.txHash.slice(-8)} · Validated on Binance/Stripe Settlement Rails.`,
        22,
        y + 20
      );
      doc.text('Questions or Enterprise Support: billing@solidstrategy.com · Discord / Telegram VIP Desk', 22, y + 25);

      // Download
      doc.save(`Solid_Strategy_${inv.id}.pdf`);
    } catch (err) {
      console.error('Failed to generate PDF invoice:', err);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  // Quota Telemetry Calculations
  const resolvedPlan = currentPlan || 'pro';
  const planConfig = useMemo(() => {
    return availablePlans.find((p) => p.id === resolvedPlan) || availablePlans[1];
  }, [resolvedPlan]);

  const usageMetrics = useMemo(() => {
    const isEnterprise = resolvedPlan === 'enterprise';
    const isBusiness = resolvedPlan === 'business';
    const isStarter = resolvedPlan === 'starter' || resolvedPlan === 'free';

    const botLimit = isEnterprise ? -1 : isBusiness ? 30 : isStarter ? 1 : 10;
    const botUsed = isStarter ? 1 : 6;

    const apiLimit = isEnterprise ? -1 : isBusiness ? 50000 : isStarter ? 1000 : 10000;
    const apiUsed = isStarter ? 430 : 4234;

    const exchangeLimit = isEnterprise ? -1 : isBusiness ? 15 : isStarter ? 1 : 5;
    const exchangeUsed = 3;

    return [
      {
        label: 'Active Quant Bots',
        used: botUsed,
        limit: botLimit,
        unit: 'bots',
        icon: 'ri-robot-2-line',
        color: 'text-primary-400',
        gradient: 'from-primary-500 to-primary-400',
      },
      {
        label: 'API & Signal Calls (Today)',
        used: apiUsed,
        limit: apiLimit,
        unit: 'calls',
        icon: 'ri-flashlight-line',
        color: 'text-accent-400',
        gradient: 'from-accent-500 to-accent-400',
      },
      {
        label: 'Connected Exchanges',
        used: exchangeUsed,
        limit: exchangeLimit,
        unit: 'accounts',
        icon: 'ri-plug-line',
        color: 'text-secondary-400',
        gradient: 'from-secondary-500 to-secondary-400',
      },
      {
        label: 'AI Strategy Compute',
        used: 12,
        limit: -1,
        unit: 'slots',
        icon: 'ri-cpu-line',
        color: 'text-amber-400',
        gradient: 'from-amber-500 to-amber-400',
      },
    ];
  }, [resolvedPlan]);

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    if (!invoiceSearch.trim()) return invoices;
    const q = invoiceSearch.toLowerCase();
    return invoices.filter(
      (inv) =>
        inv.id.toLowerCase().includes(q) ||
        inv.plan.toLowerCase().includes(q) ||
        inv.method.toLowerCase().includes(q) ||
        inv.date.toLowerCase().includes(q)
    );
  }, [invoices, invoiceSearch]);

  return (
    <AppLayout>
      <div className="animate-fade-in w-full space-y-5 sm:space-y-6 pb-14">
        {/* Toast Notification */}
        {billingSavedToast && (
          <div className="fixed top-5 right-5 z-50 bg-accent-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-accent-500/20 flex items-center gap-2 animate-slide-in">
            <i className="ri-checkbox-circle-fill text-base" />
            Billing & Tax profile saved successfully!
          </div>
        )}

        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 w-full">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                Billing & Subscription
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/20 inline-flex items-center gap-1">
                <i className="ri-shield-check-fill text-xs" /> Tier-1 Institutional Billing
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-0.5 sm:mt-1">
              Manage your active quantitative tier, automated settlement methods, and verifiable tax invoices
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Currency Selector */}
            <div className="flex items-center bg-background-100/90 border border-background-200/60 rounded-xl px-2 py-1 text-xs">
              <i className="ri-coins-line text-foreground-400 text-sm mr-1.5" />
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className="bg-transparent text-foreground-200 font-semibold text-xs outline-none cursor-pointer"
              >
                <option value="USD ($)" className="bg-background-100 text-foreground-100">
                  USD ($)
                </option>
                <option value="EUR (€)" className="bg-background-100 text-foreground-100">
                  EUR (€)
                </option>
                <option value="GBP (£)" className="bg-background-100 text-foreground-100">
                  GBP (£)
                </option>
                <option value="USDT (₮)" className="bg-background-100 text-foreground-100">
                  USDT (₮)
                </option>
              </select>
            </div>

            <Link
              to="/app/settings/profile"
              className="px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold bg-background-200/50 hover:bg-background-200/80 text-foreground-300 hover:text-foreground-100 transition-colors inline-flex items-center gap-1.5"
            >
              <i className="ri-user-settings-line text-sm" /> Profile Settings
            </Link>
          </div>
        </div>

        {/* 1. Active Plan Overview Hero Banner */}
        <div
          className="relative overflow-hidden rounded-2xl p-5 sm:p-7 border transition-all backdrop-blur-md shadow-sm"
          style={{
            background:
              'linear-gradient(150deg, oklch(var(--primary-500) / 0.08), oklch(var(--accent-500) / 0.03), oklch(var(--background-100) / 0.95))',
            borderColor: 'oklch(var(--primary-500) / 0.25)',
          }}
        >
          {/* Ambient Lighting Orb */}
          <div
            className="absolute -top-24 -right-24 w-80 h-80 rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(circle, oklch(var(--primary-500) / 0.15), transparent 70%)',
              filter: 'blur(70px)',
            }}
          />

          <div className="relative z-10 space-y-6">
            {/* Top Row: Plan info & Actions */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-primary-400">
                    Active Subscription
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-ping" />
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/25">
                    {autoRenew ? 'Auto-Renew Active' : 'Auto-Renew Paused'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground-50 tracking-tight">
                    {planConfig.name} Plan
                  </h2>
                  <span className="text-sm font-bold text-foreground-400">
                    ${annual ? planConfig.price.annual : planConfig.price.monthly}
                    <span className="text-xs text-foreground-500 font-normal">/month</span>
                  </span>
                </div>

                <p className="text-xs text-foreground-400">
                  Next scheduled settlement: <strong className="text-foreground-200">Aug 01, 2026</strong> ·{' '}
                  <span className="text-foreground-400">Billed via {paymentMethods.find((p) => p.isDefault)?.brand || 'Primary Method'}</span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Auto-renew Toggle Switch */}
                <button
                  onClick={handleToggleAutoRenew}
                  title="Toggle automatic renewal"
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-2 cursor-pointer ${
                    autoRenew
                      ? 'bg-accent-500/10 border-accent-500/30 text-accent-400 hover:bg-accent-500/20'
                      : 'bg-background-200/50 border-background-300/40 text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  <i className={autoRenew ? 'ri-loop-right-line' : 'ri-pause-circle-line'} />
                  <span>Auto-Renew: {autoRenew ? 'ON' : 'OFF'}</span>
                </button>

                <Link
                  to="/app/subscription"
                  className="px-4 sm:px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-sm shadow-primary-500/20 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <i className="ri-arrow-up-circle-line text-sm" />
                  Upgrade Plan
                </Link>

                <button
                  onClick={() => {
                    setCancelStep('offer');
                    setShowCancelModal(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-background-200/40 hover:bg-danger-500/10 border border-background-200/60 hover:border-danger-500/30 text-foreground-400 hover:text-danger-400 text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
                >
                  Manage / Cancel
                </button>
              </div>
            </div>

            {/* Quota Telemetry Progress Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 pt-1">
              {usageMetrics.map((m) => {
                const isUnlimited = m.limit === -1;
                const pct = isUnlimited ? 20 : Math.min((m.used / m.limit) * 100, 100);
                const isNearLimit = !isUnlimited && pct >= 80;

                return (
                  <div
                    key={m.label}
                    className="bg-background-50/60 hover:bg-background-50/90 rounded-xl p-3.5 sm:p-4 border border-background-200/50 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center"
                          style={{
                            background: `oklch(var(${m.gradient.split(' ')[0].replace('from-', '--')}) / 0.15)`,
                          }}
                        >
                          <i className={`${m.icon} text-sm ${m.color}`} />
                        </div>
                        <span className="text-[11px] font-semibold text-foreground-400 truncate max-w-[130px]">
                          {m.label}
                        </span>
                      </div>
                      {isNearLimit && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-400">
                          80%+ High
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between mb-1.5">
                      <p className="text-base sm:text-lg font-extrabold text-foreground-100 font-mono">
                        {isUnlimited ? 'Unlimited' : `${m.used.toLocaleString()} / ${m.limit.toLocaleString()}`}
                      </p>
                      <span className="text-[10px] text-foreground-500">{m.unit}</span>
                    </div>

                    {!isUnlimited && (
                      <div className="h-1.5 rounded-full bg-background-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${m.gradient} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                    {isUnlimited && (
                      <div className="h-1.5 rounded-full bg-accent-500/20 overflow-hidden">
                        <div className="h-full rounded-full bg-accent-400 w-full opacity-60" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. Available Quantitative Tiers with Monthly / Annual Switch */}
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="text-base font-bold text-foreground-100">Compare Institutional Tiers</h3>
              <p className="text-xs text-foreground-400">Scale execution capacity and unlock custom AI training models</p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/app/subscription"
                className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors inline-flex items-center gap-1"
              >
                <span>View Full Plan Matrix</span>
                <i className="ri-arrow-right-line text-xs" />
              </Link>

              {/* Billing Toggle (Monthly / Annual) */}
              <div className="flex items-center bg-background-100 rounded-xl p-1 border border-background-200/60 shadow-inner">
                <button
                  onClick={() => setAnnual(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    !annual ? 'bg-primary-500 text-white shadow-sm' : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setAnnual(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    annual ? 'bg-primary-500 text-white shadow-sm' : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  <span>Annual</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-accent-400 text-black">Save 20%</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {availablePlans.map((plan) => {
              const isCurrent = plan.id === resolvedPlan;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-5 sm:p-6 flex flex-col transition-all duration-300 relative ${
                    isCurrent
                      ? 'bg-background-100/95 border-2 border-primary-500 shadow-md shadow-primary-500/10'
                      : 'bg-background-100/70 border border-background-200/60 hover:border-background-300/80 hover:-translate-y-0.5'
                  }`}
                >
                  {plan.popular && !isCurrent && (
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-primary-500 text-[10px] font-bold text-white uppercase tracking-wider shadow-sm">
                      Most Popular
                    </div>
                  )}

                  {isCurrent && (
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-accent-500 text-[10px] font-bold text-white uppercase tracking-wider shadow-sm flex items-center gap-1">
                      <i className="ri-check-double-line text-xs" />
                      Active Plan
                    </div>
                  )}

                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${plan.color}`} />
                    <h4 className="text-base font-bold text-foreground-100">{plan.name}</h4>
                  </div>

                  <div className="mb-4">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-black text-foreground-50 font-mono tracking-tight">
                        ${annual ? plan.price.annual : plan.price.monthly}
                      </span>
                      <span className="text-xs text-foreground-500 font-medium">{plan.period}</span>
                    </div>
                    {annual && plan.price.monthly > 0 && (
                      <p className="text-[10px] text-accent-400 mt-0.5 font-medium">Billed annually ($20% off)</p>
                    )}
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-2.5 flex-1 mb-6">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-foreground-400">
                        <i className="ri-check-line text-accent-400 text-sm mt-px shrink-0 font-bold" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={
                      isCurrent
                        ? '#'
                        : plan.id === 'enterprise'
                        ? '/app/checkout?plan=enterprise'
                        : `/app/checkout?plan=${plan.id}`
                    }
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all text-center block ${
                      isCurrent
                        ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30 cursor-default pointer-events-none'
                        : plan.id === 'enterprise'
                        ? 'bg-accent-500/15 text-accent-400 hover:bg-accent-500/25 border border-accent-500/30'
                        : plan.id === 'starter'
                        ? 'bg-background-200/60 text-foreground-300 hover:bg-background-200'
                        : 'bg-primary-500 hover:bg-primary-600 text-white shadow-sm shadow-primary-500/20'
                    }`}
                  >
                    {isCurrent ? 'Current Active Tier' : plan.cta}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Two-Column Grid: Payment Methods & Tax Invoicing Profile */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
          {/* A. Payment Methods Management */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-foreground-100">Settlement Methods</h3>
                  <p className="text-xs text-foreground-400">Cards and Web3 cryptocurrency payment channels</p>
                </div>
                <button
                  onClick={() => setShowAddPaymentModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-primary-500/15 hover:bg-primary-500/25 text-primary-400 border border-primary-500/20 text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="ri-add-line text-sm" /> Add Method
                </button>
              </div>

              <div className="space-y-3">
                {paymentMethods.map((pm) => (
                  <div
                    key={pm.id}
                    className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                      pm.isDefault
                        ? 'bg-background-200/40 border-primary-500/30'
                        : 'bg-background-200/20 border-background-200/50 hover:bg-background-200/30'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          pm.type === 'card'
                            ? 'bg-primary-500/15 text-primary-400'
                            : 'bg-accent-500/15 text-accent-400'
                        }`}
                      >
                        <i className={pm.type === 'card' ? 'ri-bank-card-line text-lg' : 'ri-currency-line text-lg'} />
                      </div>

                      <div className="min-w-0">
                        {pm.type === 'card' ? (
                          <>
                            <p className="text-xs sm:text-sm font-bold text-foreground-100">
                              {pm.brand} ending in {pm.last4}
                            </p>
                            <p className="text-[11px] text-foreground-400">Expires {pm.expiry}</p>
                          </>
                        ) : (
                          <>
                            <p className="text-xs sm:text-sm font-bold text-foreground-100 truncate">
                              {pm.cryptoNetwork}
                            </p>
                            <p className="text-[11px] font-mono text-foreground-400 truncate max-w-[200px]">
                              {pm.cryptoAddress}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {pm.isDefault ? (
                        <span className="px-2 py-0.5 rounded-md bg-accent-500/15 text-accent-400 text-[10px] font-bold border border-accent-500/20">
                          Default
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSetDefaultPayment(pm.id)}
                          className="text-[11px] text-foreground-400 hover:text-primary-400 font-semibold transition-colors cursor-pointer"
                        >
                          Make Default
                        </button>
                      )}

                      {pm.type === 'crypto' && pm.cryptoAddress && (
                        <button
                          onClick={() => handleCopyAddress(pm.id, pm.cryptoAddress!)}
                          title="Copy Crypto Deposit Address"
                          className="p-1.5 rounded-lg text-foreground-400 hover:text-foreground-200 hover:bg-background-300/40 transition-colors cursor-pointer"
                        >
                          <i
                            className={
                              copiedAddressId === pm.id
                                ? 'ri-check-line text-accent-400 text-sm'
                                : 'ri-file-copy-line text-sm'
                            }
                          />
                        </button>
                      )}

                      {!pm.isDefault && (
                        <button
                          onClick={() => handleRemovePayment(pm.id)}
                          title="Remove payment method"
                          className="p-1.5 rounded-lg text-foreground-500 hover:text-danger-400 hover:bg-danger-500/10 transition-colors cursor-pointer"
                        >
                          <i className="ri-delete-bin-line text-sm" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-background-200/50 flex items-center justify-between text-[11px] text-foreground-500">
              <span className="inline-flex items-center gap-1.5">
                <i className="ri-lock-2-line text-accent-400" />
                PCI-DSS Level 1 Encrypted · Zero-Knowledge Storage
              </span>
              <span>256-bit TLS Rails</span>
            </div>
          </div>

          {/* B. Billing & Tax Invoicing Profile */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-foreground-100">Tax & Invoicing Profile</h3>
                  <p className="text-xs text-foreground-400">Legal entity info printed on official tax receipts</p>
                </div>
                <button
                  onClick={() => {
                    setBillingForm(billingDetails);
                    setShowBillingModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="ri-edit-line text-sm" /> Edit Details
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3 rounded-xl bg-background-200/20 border border-background-200/40">
                  <span className="text-[10px] font-bold uppercase text-foreground-500 block mb-0.5">
                    Legal Full Name
                  </span>
                  <span className="font-semibold text-foreground-100">{billingDetails.fullName}</span>
                </div>

                <div className="p-3 rounded-xl bg-background-200/20 border border-background-200/40">
                  <span className="text-[10px] font-bold uppercase text-foreground-500 block mb-0.5">
                    Company / Entity
                  </span>
                  <span className="font-semibold text-foreground-100">{billingDetails.company || 'Individual Trader'}</span>
                </div>

                <div className="p-3 rounded-xl bg-background-200/20 border border-background-200/40">
                  <span className="text-[10px] font-bold uppercase text-foreground-500 block mb-0.5">
                    Invoicing Email
                  </span>
                  <span className="font-semibold text-foreground-100 truncate block">{billingDetails.email}</span>
                </div>

                <div className="p-3 rounded-xl bg-background-200/20 border border-background-200/40">
                  <span className="text-[10px] font-bold uppercase text-foreground-500 block mb-0.5">
                    VAT / Tax ID
                  </span>
                  <span className="font-semibold text-foreground-100 font-mono">{billingDetails.taxId}</span>
                </div>

                <div className="p-3 rounded-xl bg-background-200/20 border border-background-200/40 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-foreground-500 block mb-0.5">
                    Registered Address
                  </span>
                  <span className="font-medium text-foreground-300">
                    {billingDetails.address}, {billingDetails.city}, {billingDetails.postalCode} · {billingDetails.country}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-background-200/50 flex items-center justify-between text-[11px] text-foreground-500">
              <span className="inline-flex items-center gap-1.5">
                <i className="ri-file-text-line text-primary-400" />
                Automatic PDF receipts sent after every settlement
              </span>
              <span className="text-accent-400 font-medium">B2B Tax Compliant</span>
            </div>
          </div>
        </div>

        {/* 4. Invoice History Audit Trail & 1-Click PDF Generator */}
        <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Invoice History & Receipts</h3>
                <span className="px-2 py-0.5 rounded-md bg-background-200/60 text-foreground-400 text-[10px] font-bold">
                  {filteredInvoices.length} Invoices
                </span>
              </div>
              <p className="text-xs text-foreground-400">Verifiable tax invoices with cryptographic payment proof</p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              {/* Search */}
              <div className="relative">
                <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-500 text-xs" />
                <input
                  type="text"
                  placeholder="Filter invoices..."
                  value={invoiceSearch}
                  onChange={(e) => setInvoiceSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-background-200/40 border border-background-200/60 text-xs text-foreground-100 placeholder-foreground-500 outline-none focus:border-primary-500 w-36 sm:w-44 transition-all"
                />
              </div>

              {/* Export CSV */}
              <button
                onClick={handleExportCSV}
                title="Download CSV for accounting & bookkeeping"
                className="px-3 py-1.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <i className="ri-file-excel-2-line text-sm text-accent-400" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-background-200/40">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-background-200/30 border-b border-background-200/60 text-foreground-400 font-semibold">
                  <th className="py-3 px-4 text-left">Invoice ID</th>
                  <th className="py-3 px-4 text-left">Date</th>
                  <th className="py-3 px-4 text-left">Plan / Description</th>
                  <th className="py-3 px-4 text-left">Payment Method</th>
                  <th className="py-3 px-4 text-left">Amount</th>
                  <th className="py-3 px-4 text-left">Status</th>
                  <th className="py-3 px-4 text-right">Tax Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-background-200/20 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-foreground-200">
                      <div className="flex items-center gap-1.5">
                        <i className="ri-file-list-3-line text-primary-400" />
                        <span>{inv.id}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-foreground-400">{inv.date}</td>
                    <td className="py-3 px-4 text-foreground-200 font-medium">{inv.plan}</td>
                    <td className="py-3 px-4 text-foreground-400">{inv.method}</td>
                    <td className="py-3 px-4 font-bold text-foreground-100 font-mono">{inv.amount}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-accent-500/15 text-accent-400 text-[10px] font-bold border border-accent-500/20 inline-flex items-center gap-1">
                        <i className="ri-checkbox-circle-fill text-[11px]" />
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDownloadInvoicePDF(inv)}
                        disabled={downloadingPdfId === inv.id}
                        className="px-2.5 py-1 rounded-lg bg-primary-500/15 hover:bg-primary-500/25 text-primary-400 border border-primary-500/25 text-[11px] font-bold transition-all inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        {downloadingPdfId === inv.id ? (
                          <>
                            <SolidSpinner size="xs" />
                            <span>Building...</span>
                          </>
                        ) : (
                          <>
                            <i className="ri-download-2-line text-xs" />
                            <span>Download PDF</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. Institutional SLA & Guarantee Badges */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-background-100/60 border border-background-200/50 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-500/15 text-accent-400 flex items-center justify-center flex-shrink-0">
              <i className="ri-shield-star-line text-xl" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-foreground-100">30-Day Money-Back Guarantee</h5>
              <p className="text-[11px] text-foreground-500 mt-0.5">
                Full systematic refund if execution performance doesn&apos;t meet expectations.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-background-100/60 border border-background-200/50 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 text-primary-400 flex items-center justify-center flex-shrink-0">
              <i className="ri-server-line text-xl" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-foreground-100">99.9% Execution SLA</h5>
              <p className="text-[11px] text-foreground-500 mt-0.5">
                Low-latency co-located nodes with zero missed signals or order routing lags.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-background-100/60 border border-background-200/50 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary-500/15 text-secondary-400 flex items-center justify-center flex-shrink-0">
              <i className="ri-customer-service-2-line text-xl" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-foreground-100">Direct VIP Quant Desk</h5>
              <p className="text-[11px] text-foreground-500 mt-0.5">
                Priority Telegram & Discord direct access to algorithmic quants 24/7.
              </p>
            </div>
          </div>
        </div>

        {/* 6. Dedicated Billing Support & Concierge Card */}
        <div className="bg-gradient-to-r from-primary-500/10 via-accent-500/5 to-background-100/90 rounded-2xl p-5 sm:p-6 border border-primary-500/25 relative overflow-hidden backdrop-blur-md shadow-sm">
          {/* Ambient Decorative Glow */}
          <div className="absolute -right-16 -bottom-16 w-56 h-56 bg-accent-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-primary-500/15 text-primary-400 flex items-center justify-center">
                  <i className="ri-customer-service-2-fill text-lg" />
                </span>
                <h4 className="text-base sm:text-lg font-bold text-foreground-50 tracking-tight">
                  Priority Billing & Invoicing Support Desk
                </h4>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/20 inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse" />
                  Avg Response: &lt; 15 mins
                </span>
              </div>

              <p className="text-xs sm:text-sm text-foreground-400 leading-relaxed">
                Need custom enterprise volume invoicing, crypto settlement assistance, VAT exemption certificates, or corporate multi-seat licenses? Our institutional billing specialists are on standby.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-foreground-500">
                <span className="inline-flex items-center gap-1">
                  <i className="ri-shield-check-line text-accent-400" /> Guaranteed Ticket SLA
                </span>
                <span className="inline-flex items-center gap-1">
                  <i className="ri-lock-2-line text-primary-400" /> Secure Zero-Knowledge Verification
                </span>
                <span className="inline-flex items-center gap-1">
                  <i className="ri-time-line text-amber-400" /> 24/7 Global Financial Desk
                </span>
              </div>
            </div>

            {/* Quick Action Channels */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 lg:self-center">
              <Link
                to="/resources/support"
                className="px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md shadow-primary-500/20 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <i className="ri-ticket-2-line text-sm" />
                <span>Open Billing Ticket</span>
              </Link>

              <a
                href="https://t.me/solidstrategy_support"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 border border-background-200/80 text-xs font-semibold transition-all inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <i className="ri-telegram-line text-sm text-[#229ED9]" />
                <span>Telegram VIP Desk</span>
              </a>

              <a
                href="mailto:billing@solid-strategy.com?subject=Institutional%20Billing%20Inquiry%20-%20Solid%20Strategy"
                className="px-4 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 border border-background-200/80 text-xs font-semibold transition-all inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <i className="ri-mail-send-line text-sm text-accent-400" />
                <span>Email Billing</span>
              </a>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* MODAL 1: Edit Tax & Billing Information                      */}
        {/* ============================================================ */}
        {showBillingModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-lg p-6 shadow-2xl animate-scale-in space-y-4">
              <div className="flex items-center justify-between border-b border-background-200/60 pb-3">
                <div className="flex items-center gap-2">
                  <i className="ri-file-text-line text-primary-400 text-lg" />
                  <h3 className="text-base font-bold text-foreground-50">Edit Invoicing & Tax Profile</h3>
                </div>
                <button
                  onClick={() => setShowBillingModal(false)}
                  className="text-foreground-500 hover:text-foreground-200 cursor-pointer"
                >
                  <i className="ri-close-line text-xl" />
                </button>
              </div>

              <form onSubmit={handleSaveBillingDetails} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      Full Legal Name
                    </label>
                    <input
                      type="text"
                      required
                      value={billingForm.fullName}
                      onChange={(e) => setBillingForm({ ...billingForm, fullName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      Company Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={billingForm.company}
                      onChange={(e) => setBillingForm({ ...billingForm, company: e.target.value })}
                      placeholder="e.g. Apex Quant Labs"
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      Billing Email
                    </label>
                    <input
                      type="email"
                      required
                      value={billingForm.email}
                      onChange={(e) => setBillingForm({ ...billingForm, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      VAT / Tax ID / EIN
                    </label>
                    <input
                      type="text"
                      value={billingForm.taxId}
                      onChange={(e) => setBillingForm({ ...billingForm, taxId: e.target.value })}
                      placeholder="US-EIN-9410293"
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={billingForm.address}
                    onChange={(e) => setBillingForm({ ...billingForm, address: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={billingForm.city}
                      onChange={(e) => setBillingForm({ ...billingForm, city: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">Postal Code</label>
                    <input
                      type="text"
                      required
                      value={billingForm.postalCode}
                      onChange={(e) => setBillingForm({ ...billingForm, postalCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">Country</label>
                    <input
                      type="text"
                      required
                      value={billingForm.country}
                      onChange={(e) => setBillingForm({ ...billingForm, country: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
                  <button
                    type="button"
                    onClick={() => setShowBillingModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:text-foreground-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md shadow-primary-500/20 cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL 2: Add Settlement Payment Method                       */}
        {/* ============================================================ */}
        {showAddPaymentModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-md p-6 shadow-2xl animate-scale-in space-y-4">
              <div className="flex items-center justify-between border-b border-background-200/60 pb-3">
                <div className="flex items-center gap-2">
                  <i className="ri-bank-card-line text-primary-400 text-lg" />
                  <h3 className="text-base font-bold text-foreground-50">Add Settlement Channel</h3>
                </div>
                <button
                  onClick={() => setShowAddPaymentModal(false)}
                  className="text-foreground-500 hover:text-foreground-200 cursor-pointer"
                >
                  <i className="ri-close-line text-xl" />
                </button>
              </div>

              {/* Tabs: Card vs Crypto */}
              <div className="flex rounded-xl bg-background-200/50 p-1 border border-background-200/70">
                <button
                  type="button"
                  onClick={() => setPaymentTab('card')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    paymentTab === 'card'
                      ? 'bg-primary-500 text-white shadow-sm'
                      : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  Credit / Debit Card
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentTab('crypto')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    paymentTab === 'crypto'
                      ? 'bg-primary-500 text-white shadow-sm'
                      : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  Web3 Crypto Vault
                </button>
              </div>

              {/* Card Form */}
              {paymentTab === 'card' && (
                <form onSubmit={handleAddCard} className="space-y-3 pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      Cardholder Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newCardForm.name}
                      onChange={(e) => setNewCardForm({ ...newCardForm, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">Card Number</label>
                    <input
                      type="text"
                      required
                      placeholder="4242 4242 4242 4242"
                      value={newCardForm.number}
                      onChange={(e) => setNewCardForm({ ...newCardForm, number: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 font-mono outline-none focus:border-primary-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                        Expiry (MM/YY)
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="12/28"
                        value={newCardForm.expiry}
                        onChange={(e) => setNewCardForm({ ...newCardForm, expiry: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 font-mono outline-none focus:border-primary-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">CVC / CVV</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        placeholder="•••"
                        value={newCardForm.cvc}
                        onChange={(e) => setNewCardForm({ ...newCardForm, cvc: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 font-mono outline-none focus:border-primary-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
                    <button
                      type="button"
                      onClick={() => setShowAddPaymentModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:text-foreground-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md shadow-primary-500/20 cursor-pointer"
                    >
                      Save Card
                    </button>
                  </div>
                </form>
              )}

              {/* Crypto Form */}
              {paymentTab === 'crypto' && (
                <form onSubmit={handleAddCrypto} className="space-y-3 pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      Settlement Network
                    </label>
                    <select
                      value={newCryptoForm.network}
                      onChange={(e) => setNewCryptoForm({ ...newCryptoForm, network: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                    >
                      <option value="TRC-20 (Tron)" className="bg-background-100">
                        TRC-20 (Tron USDT) — Ultra-Fast
                      </option>
                      <option value="Arbitrum One (USDT)" className="bg-background-100">
                        Arbitrum One (L2 Low Fee)
                      </option>
                      <option value="ERC-20 (Ethereum)" className="bg-background-100">
                        ERC-20 (Ethereum Mainnet)
                      </option>
                      <option value="Solana (SPL-USDC)" className="bg-background-100">
                        Solana (SPL Token USDC)
                      </option>
                      <option value="Polygon (PoS USDT)" className="bg-background-100">
                        Polygon (PoS Network)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                      Wallet / Deposit Address
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="TXfBk3... or 0x7F3a..."
                      value={newCryptoForm.address}
                      onChange={(e) => setNewCryptoForm({ ...newCryptoForm, address: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 font-mono outline-none focus:border-primary-500"
                    />
                  </div>

                  <p className="text-[11px] text-foreground-500">
                    Auto-settlement will listen for on-chain block confirmations via our institutional RPC nodes.
                  </p>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
                    <button
                      type="button"
                      onClick={() => setShowAddPaymentModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:text-foreground-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-accent-500 hover:bg-accent-600 text-white text-xs font-bold transition-all shadow-md shadow-accent-500/20 cursor-pointer"
                    >
                      Add Crypto Address
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL 3: Retention & Subscription Management Modal          */}
        {/* ============================================================ */}
        {showCancelModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-md p-6 shadow-2xl animate-scale-in">
              {cancelStep === 'offer' ? (
                <div className="text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/15 flex items-center justify-center mx-auto text-amber-400">
                    <i className="ri-pause-circle-line text-3xl" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground-50">Need a Trading Break?</h3>
                    <p className="text-xs text-foreground-400 mt-1 max-w-[320px] mx-auto">
                      Instead of losing your algorithmic models and RSC strategy backtests, you can pause billing for 30
                      days with zero charges.
                    </p>
                  </div>

                  <div className="space-y-2 pt-2">
                    <button
                      onClick={() => {
                        setPausedNotification(true);
                        setShowCancelModal(false);
                        setTimeout(() => setPausedNotification(false), 4000);
                      }}
                      className="w-full py-2.5 rounded-xl bg-accent-500 hover:bg-accent-600 text-white text-xs font-bold transition-all shadow-md shadow-accent-500/20 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <i className="ri-pause-line" />
                      Pause Subscription for 30 Days (Free)
                    </button>

                    <Link
                      to="/app/checkout?plan=starter"
                      className="w-full py-2.5 rounded-xl bg-background-200/50 hover:bg-background-200 text-foreground-300 text-xs font-semibold transition-all cursor-pointer block"
                    >
                      Downgrade to Starter (1 Bot Free Forever)
                    </Link>

                    <button
                      onClick={() => setCancelStep('confirm')}
                      className="text-xs text-danger-400 hover:text-danger-300 font-semibold pt-2 cursor-pointer block mx-auto"
                    >
                      Continue with Full Cancellation
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-danger-500/15 flex items-center justify-center mx-auto text-danger-400">
                    <i className="ri-alarm-warning-line text-3xl" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground-50">Confirm Subscription Cancellation</h3>
                    <p className="text-xs text-foreground-400 mt-1 max-w-[320px] mx-auto">
                      Your live quant bots will remain active until <strong className="text-foreground-200">Aug 01, 2026</strong>.
                      After that date, execution will be stopped and live API access will be downgraded.
                    </p>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => setShowCancelModal(false)}
                      className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-300 text-xs font-semibold hover:bg-background-200 transition-all cursor-pointer"
                    >
                      Keep Active
                    </button>
                    <button
                      onClick={() => {
                        setAutoRenew(false);
                        setShowCancelModal(false);
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-danger-500 hover:bg-danger-600 text-white text-xs font-bold transition-all shadow-md shadow-danger-500/20 cursor-pointer"
                    >
                      Yes, Cancel Auto-Renew
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Paused Notification Toast */}
        {pausedNotification && (
          <div className="fixed bottom-6 right-6 z-50 bg-background-100 border border-accent-500/40 text-foreground-100 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-slide-in">
            <div className="w-8 h-8 rounded-lg bg-accent-500/15 text-accent-400 flex items-center justify-center">
              <i className="ri-pause-circle-fill text-lg" />
            </div>
            <div>
              <p className="text-xs font-bold">Billing Paused for 30 Days</p>
              <p className="text-[11px] text-foreground-400">Your models and bots remain safely archived.</p>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}