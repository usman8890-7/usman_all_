import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { VisaLogo, MastercardLogo, AmexLogo, UnionPayLogo } from '@/components/common/PaymentLogos';
import SolidSpinner from '@/components/common/SolidSpinner';

const plans = {
  basic: {
    name: 'Basic Plan',
    price: { monthly: 19, annual: 11 },
    features: ['3 Active Trading Bots', 'Crypto Spot & Futures', '10 Strategies', '6-Month Backtesting', 'Email Support'],
  },
  pro: {
    name: 'Pro Trader Plan',
    price: { monthly: 49, annual: 39 },
    features: ['10 Active Trading Bots', 'Live Exchange API Connection', 'Unlimited AI Strategies', 'Full 5-Year Backtesting', 'Copy Trading & Marketplace', 'Priority Support'],
  },
  business: {
    name: 'Business Plan',
    price: { monthly: 129, annual: 99 },
    features: ['25 Active Trading Bots', 'Multi-Exchange Arbitrage Engine', 'Team Workspace (5 Seats)', 'API Access (500 req/min)', 'Custom AI Model Training'],
  },
  enterprise: {
    name: 'Enterprise Plan',
    price: { monthly: 299, annual: 239 },
    features: ['Unlimited Active Bots', 'Dedicated Account Manager', 'SSO & Audit Logs', 'Custom API Integration', '99.99% Uptime SLA'],
  },
};

type PlanKey = keyof typeof plans;

const currencies = {
  USD: { symbol: '$', rate: 1.0, label: 'USD ($) — US Dollar' },
  PKR: { symbol: 'Rs ', rate: 280.0, label: 'PKR (Rs) — Pakistani Rupee' },
  AED: { symbol: 'AED ', rate: 3.67, label: 'AED — UAE Dirham' },
  SAR: { symbol: 'SAR ', rate: 3.75, label: 'SAR — Saudi Riyal' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€) — Euro' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£) — British Pound' },
  INR: { symbol: '₹', rate: 83.0, label: 'INR (₹) — Indian Rupee' },
};

type CurrencyKey = keyof typeof currencies;

const cryptoWallets = {
  usdt_trc20: { name: 'USDT (TRC20)', address: 'TYqS8mK4B5H2vN9xL1pW3qZ7rT5Y8uV2xP', network: 'TRON (TRC20)' },
  usdt_erc20: { name: 'USDT (ERC20)', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F', network: 'Ethereum (ERC20)' },
  btc: { name: 'Bitcoin (BTC)', address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', network: 'Bitcoin Network' },
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const urlPlan = searchParams.get('plan') as PlanKey | null;
  const urlCycle = searchParams.get('cycle');

  const validPlan = urlPlan && plans[urlPlan] ? urlPlan : 'pro';
  const validCycle = urlCycle === 'annual' || urlCycle === 'monthly' ? urlCycle : 'monthly';

  const [selectedPlan, setSelectedPlan] = useState<PlanKey>(validPlan);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(validCycle);
  const [currency, setCurrency] = useState<CurrencyKey>('USD');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'crypto' | 'local'>('card');

  // Customer info
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United Arab Emirates');

  // Card Inputs
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // Crypto / Local Inputs
  const [selectedCrypto, setSelectedCrypto] = useState<keyof typeof cryptoWallets>('usdt_trc20');
  const [txHash, setTxHash] = useState('');
  const [copiedWallet, setCopiedWallet] = useState(false);

  // Promo discount
  const [promoCode, setPromoCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [promoMsg, setPromoMsg] = useState('');

  // Processing steps
  const [processing, setProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  const plan = plans[selectedPlan];
  const curr = currencies[currency];

  const basePriceUsd = billingCycle === 'annual' ? plan.price.annual : plan.price.monthly;
  const basePriceLocal = basePriceUsd * curr.rate;

  const discountAmount = (basePriceLocal * discountPercent) / 100;
  const subtotalAfterDiscount = basePriceLocal - discountAmount;
  const taxLocal = subtotalAfterDiscount * 0.05; // 5% tax
  const totalLocal = subtotalAfterDiscount + taxLocal;

  const formatMoney = (amountUsd: number) => {
    const val = amountUsd * curr.rate;
    if (currency === 'PKR' || currency === 'INR') {
      return `${curr.symbol}${Math.round(val).toLocaleString()}`;
    }
    return `${curr.symbol}${val.toFixed(2)}`;
  };

  const handleApplyPromo = () => {
    const cleanCode = promoCode.trim().toUpperCase();
    if (cleanCode === 'SOLID20' || cleanCode === 'WELCOME20' || cleanCode === 'PROMO20') {
      setDiscountPercent(20);
      setPromoMsg('✓ Promo code applied! 20% Discount unlocked.');
    } else if (cleanCode === 'HALF50') {
      setDiscountPercent(50);
      setPromoMsg('✓ Special Promo applied! 50% Discount unlocked.');
    } else if (cleanCode) {
      setDiscountPercent(0);
      setPromoMsg('Invalid promo code. Try SOLID20 for 20% off.');
    }
  };

  const handleCopyWallet = (address: string) => {
    navigator.clipboard.writeText(address);
    setCopiedWallet(true);
    setTimeout(() => setCopiedWallet(false), 2000);
  };

  const handlePay = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (paymentMethod === 'card') {
      if (!cardName.trim()) { setErrorMsg('Please enter Cardholder Name.'); return; }
      if (!cardNumber.trim() || cardNumber.replace(/\s/g, '').length < 15) { setErrorMsg('Please enter a valid Card Number.'); return; }
      if (!cardExpiry.trim()) { setErrorMsg('Please enter Card Expiry (MM/YY).'); return; }
      if (!cardCvc.trim() || cardCvc.length < 3) { setErrorMsg('Please enter Card CVC code.'); return; }
    } else if (paymentMethod === 'crypto' || paymentMethod === 'local') {
      if (!txHash.trim()) {
        setErrorMsg('Please enter your Transaction Reference / TxID Hash after sending payment.');
        return;
      }
    }

    setProcessing(true);
    setProcessStep(1);

    setTimeout(() => {
      setProcessStep(2);
      setTimeout(() => {
        setProcessStep(3);
        setTimeout(() => {
          setProcessing(false);
          const txnId = `TXN-${Math.floor(100000 + Math.random() * 900000)}`;
          navigate(`/app/checkout/success?plan=${selectedPlan}&cycle=${billingCycle}&amount=${totalLocal.toFixed(2)}&currency=${currency}&tx=${txnId}`);
        }, 1200);
      }, 1200);
    }, 1200);
  };

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in pb-12">

        {/* Page Title & Currency Selector Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-background-100 p-6 rounded-3xl border border-background-200/50">
          <div>
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-primary-500/10 text-primary-400 border border-primary-500/20 mb-2 inline-block">
              256-Bit SSL Encrypted Checkout
            </span>
            <h1 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50">
              Complete Your Subscription
            </h1>
            <p className="text-xs text-foreground-400 mt-1">
              Select payment method and currency. Cancel or upgrade anytime from settings.
            </p>
          </div>

          {/* Currency Switcher Dropdown */}
          <div className="flex items-center gap-2 bg-background-50 p-2 rounded-2xl border border-background-200/60 shrink-0">
            <i className="ri-global-line text-primary-400 text-lg ml-1" />
            <div className="text-left">
              <span className="block text-[10px] text-foreground-500 font-semibold uppercase">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyKey)}
                className="bg-transparent text-xs font-bold text-foreground-50 outline-none cursor-pointer pr-2"
              >
                {Object.entries(currencies).map(([code, item]) => (
                  <option key={code} value={code} className="bg-background-50 text-foreground-50">
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Processing Modal Overlay */}
        {processing && (
          <div className="fixed inset-0 z-50 bg-background-50/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-background-100 border border-background-200 p-8 rounded-3xl max-w-md w-full text-center space-y-5 animate-scale-in shadow-2xl">
              <div className="flex items-center justify-center mx-auto py-2">
                <SolidSpinner size="md" />
              </div>

              <div>
                <h3 className="text-xl font-bold text-foreground-50 font-heading">Processing Payment</h3>
                <p className="text-xs text-foreground-400 mt-1">Please do not close or refresh this page.</p>
              </div>

              <div className="space-y-2 text-left bg-background-50 p-4 rounded-2xl border border-background-200/50 text-xs">
                <div className="flex items-center gap-2">
                  <i className={`ri-${processStep >= 1 ? 'checkbox-circle-fill text-accent-400' : 'checkbox-blank-circle-line text-foreground-500'}`} />
                  <span className={processStep >= 1 ? 'text-foreground-100 font-semibold' : 'text-foreground-500'}>
                    1. Validating Billing Details & Currency
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <i className={`ri-${processStep >= 2 ? 'checkbox-circle-fill text-accent-400' : 'checkbox-blank-circle-line text-foreground-500'}`} />
                  <span className={processStep >= 2 ? 'text-foreground-100 font-semibold' : 'text-foreground-500'}>
                    2. Authorizing Secure Transaction ({currency})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <i className={`ri-${processStep >= 3 ? 'checkbox-circle-fill text-accent-400' : 'checkbox-blank-circle-line text-foreground-500'}`} />
                  <span className={processStep >= 3 ? 'text-foreground-100 font-semibold' : 'text-foreground-500'}>
                    3. Activating {plan.name} Features
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handlePay} className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* Left Column: Form & Payment Method (7 cols) */}
          <div className="lg:col-span-7 space-y-6">

            {/* Section 1: Customer Details */}
            <div className="bg-background-100 p-6 rounded-3xl border border-background-200/50 space-y-4">
              <div className="flex items-center gap-2 border-b border-background-200/40 pb-3">
                <span className="w-6 h-6 rounded-full bg-primary-500/10 text-primary-400 text-xs font-bold flex items-center justify-center">1</span>
                <h2 className="text-base font-bold text-foreground-50 font-heading">Customer Information</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Hassan Ali"
                    required
                    className="w-full py-2.5 px-3.5 text-xs font-medium rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none focus:border-primary-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    required
                    className="w-full py-2.5 px-3.5 text-xs font-medium rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none focus:border-primary-500/50"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Select Payment Method */}
            <div className="bg-background-100 p-6 rounded-3xl border border-background-200/50 space-y-5">
              <div className="flex items-center justify-between border-b border-background-200/40 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary-500/10 text-primary-400 text-xs font-bold flex items-center justify-center">2</span>
                  <h2 className="text-base font-bold text-foreground-50 font-heading">Payment Gateway Method</h2>
                </div>
              </div>

              {/* Payment Tabs: Card vs Crypto vs Local Transfer */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold transition-all flex flex-col items-center gap-1.5 cursor-pointer border ${
                    paymentMethod === 'card'
                      ? 'bg-primary-500/10 border-primary-500 text-primary-400 shadow-xs'
                      : 'bg-background-50 border-background-200/60 text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  <i className="ri-bank-card-line text-lg" />
                  <span>Credit / Debit Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('crypto')}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold transition-all flex flex-col items-center gap-1.5 cursor-pointer border ${
                    paymentMethod === 'crypto'
                      ? 'bg-primary-500/10 border-primary-500 text-primary-400 shadow-xs'
                      : 'bg-background-50 border-background-200/60 text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  <i className="ri-bit-coin-line text-lg text-secondary-400" />
                  <span>Crypto (USDT / BTC)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('local')}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold transition-all flex flex-col items-center gap-1.5 cursor-pointer border ${
                    paymentMethod === 'local'
                      ? 'bg-primary-500/10 border-primary-500 text-primary-400 shadow-xs'
                      : 'bg-background-50 border-background-200/60 text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  <i className="ri-government-line text-lg text-accent-400" />
                  <span>Bank / Local Transfer</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl text-xs bg-danger-500/10 border border-danger-500/20 text-danger-400 flex items-center gap-2">
                  <i className="ri-error-warning-line text-base shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Payment Tab Content 1: Credit / Debit Card */}
              {paymentMethod === 'card' && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between text-xs text-foreground-400 mb-2">
                    <span className="font-medium">Accepted Cards:</span>
                    <div className="flex items-center gap-1.5">
                      <VisaLogo className="h-4 w-auto" />
                      <MastercardLogo className="h-4 w-auto" />
                      <AmexLogo className="h-4 w-auto" />
                      <UnionPayLogo className="h-4 w-auto" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1">Cardholder Name</label>
                    <input
                      type="text"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder="Name on card"
                      className="w-full py-2.5 px-3.5 text-xs font-medium rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none focus:border-primary-500/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1">Card Number</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 •••• •••• 4242"
                        maxLength={19}
                        className="w-full py-2.5 pl-3.5 pr-10 text-xs font-mono font-medium rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none focus:border-primary-500/50"
                      />
                      <i className="ri-shield-check-line absolute right-3.5 top-1/2 -translate-y-1/2 text-accent-400 text-sm" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-foreground-300 mb-1">Expiry Date</label>
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/YY"
                        maxLength={5}
                        className="w-full py-2.5 px-3.5 text-xs font-mono text-center rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none focus:border-primary-500/50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground-300 mb-1">CVC / CVV</label>
                      <input
                        type="password"
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value)}
                        placeholder="123"
                        maxLength={4}
                        className="w-full py-2.5 px-3.5 text-xs font-mono text-center rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none focus:border-primary-500/50"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Tab Content 2: Crypto Payments */}
              {paymentMethod === 'crypto' && (
                <div className="space-y-4 pt-1">
                  <div className="flex gap-2">
                    {(Object.keys(cryptoWallets) as Array<keyof typeof cryptoWallets>).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedCrypto(key)}
                        className={`py-1.5 px-3 rounded-full text-xs font-semibold cursor-pointer border ${
                          selectedCrypto === key
                            ? 'bg-secondary-500/10 border-secondary-500 text-secondary-400'
                            : 'bg-background-50 border-background-200/60 text-foreground-400'
                        }`}
                      >
                        {cryptoWallets[key].name}
                      </button>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-background-50 border border-background-200/60 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground-500 font-medium">Network:</span>
                      <span className="font-bold text-foreground-100">{cryptoWallets[selectedCrypto].network}</span>
                    </div>

                    <div className="text-xs text-foreground-400">Deposit Address:</div>
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-background-100 border border-background-200/40 text-xs font-mono text-foreground-50">
                      <span className="truncate max-w-[280px]">{cryptoWallets[selectedCrypto].address}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyWallet(cryptoWallets[selectedCrypto].address)}
                        className="px-2.5 py-1 rounded-lg bg-primary-500/10 text-primary-400 hover:bg-primary-500/20 text-xs font-sans font-bold cursor-pointer shrink-0"
                      >
                        {copiedWallet ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1">Transaction Hash / TxID</label>
                    <input
                      type="text"
                      value={txHash}
                      onChange={(e) => setTxHash(e.target.value)}
                      placeholder="Paste your blockchain transaction hash here"
                      className="w-full py-2.5 px-3.5 text-xs font-mono rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Payment Tab Content 3: Local Transfer */}
              {paymentMethod === 'local' && (
                <div className="space-y-4 pt-1">
                  <div className="p-4 rounded-2xl bg-background-50 border border-background-200/60 space-y-2 text-xs">
                    <div className="font-bold text-foreground-50 mb-1">Official Bank Wire Details:</div>
                    <div className="flex justify-between">
                      <span className="text-foreground-500">Bank Name:</span>
                      <span className="font-semibold text-foreground-100">Standard Chartered / Meezan Bank</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-500">Account Title:</span>
                      <span className="font-semibold text-foreground-100">Solid Strategy Global Pvt Ltd</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-500">IBAN / Account:</span>
                      <span className="font-mono font-bold text-accent-400">PK89 MEZN 0001 0982 4589 01</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1">Bank Reference / TxID Number</label>
                    <input
                      type="text"
                      value={txHash}
                      onChange={(e) => setTxHash(e.target.value)}
                      placeholder="Enter bank transfer reference number"
                      className="w-full py-2.5 px-3.5 text-xs font-mono rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* Right Column: Order Summary & Checkout Action (5 cols) */}
          <div className="lg:col-span-5 space-y-6">

            <div className="bg-background-100 p-6 rounded-3xl border border-background-200/50 space-y-5 sticky top-24">
              <h2 className="text-base font-bold text-foreground-50 font-heading border-b border-background-200/40 pb-3">
                Order Summary
              </h2>

              {/* Plan Selector Buttons */}
              <div className="space-y-2">
                {(Object.keys(plans) as PlanKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedPlan(key)}
                    className={`w-full p-3 rounded-2xl border transition-all text-left flex items-center justify-between cursor-pointer ${
                      selectedPlan === key
                        ? 'border-primary-500 bg-primary-500/5 shadow-xs'
                        : 'border-background-200/40 bg-background-50 hover:border-background-300'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-foreground-50">{plans[key].name}</div>
                      <div className="text-[10px] text-foreground-500">
                        {billingCycle === 'annual' ? 'Billed annually' : 'Billed monthly'}
                      </div>
                    </div>
                    <span className="text-sm font-bold text-primary-400 font-heading">
                      {formatMoney(billingCycle === 'annual' ? plans[key].price.annual : plans[key].price.monthly)}
                      <span className="text-[10px] font-normal text-foreground-500">/mo</span>
                    </span>
                  </button>
                ))}
              </div>

              {/* Promo Code Input */}
              <div>
                <label className="block text-xs font-semibold text-foreground-300 mb-1">Promo / Discount Code</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Try SOLID20"
                    className="flex-1 py-2 px-3 text-xs font-mono rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 rounded-full bg-primary-500/10 text-primary-400 hover:bg-primary-500/20 text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoMsg && (
                  <p className={`text-[11px] mt-1.5 font-medium ${discountPercent > 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                    {promoMsg}
                  </p>
                )}
              </div>

              {/* Breakdown */}
              <div className="space-y-2.5 pt-3 border-t border-background-200/40 text-xs">
                <div className="flex justify-between">
                  <span className="text-foreground-400">Plan Subtotal ({currency}):</span>
                  <span className="font-semibold text-foreground-100">{formatMoney(basePriceUsd)}</span>
                </div>

                {discountPercent > 0 && (
                  <div className="flex justify-between text-accent-400">
                    <span>Discount ({discountPercent}%):</span>
                    <span className="font-bold">-{curr.symbol}{(discountAmount).toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-foreground-400">Estimated Tax (5%):</span>
                  <span className="font-semibold text-foreground-100">{curr.symbol}{(taxLocal).toFixed(2)}</span>
                </div>

                <div className="pt-3 border-t border-background-200/60 flex items-baseline justify-between">
                  <div>
                    <span className="text-sm font-bold text-foreground-50 font-heading">Total Due Today</span>
                    <span className="block text-[10px] text-foreground-500 font-normal">Includes tax & all features</span>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold text-primary-400 font-heading">
                      {curr.symbol}{totalLocal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="block text-[10px] text-foreground-500 font-mono">
                      (~${((totalLocal / curr.rate)).toFixed(2)} USD)
                    </span>
                  </div>
                </div>
              </div>

              {/* Complete Payment Button */}
              <button
                type="submit"
                disabled={processing}
                className="w-full py-4 rounded-full bg-primary-500 hover:bg-primary-600 text-white font-bold text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-primary-500/25 active:scale-[0.99]"
              >
                <i className="ri-shield-flash-line text-lg" />
                <span>Pay {curr.symbol}{totalLocal.toFixed(2)} Now</span>
              </button>

              <div className="text-center text-[10px] text-foreground-500 flex items-center justify-center gap-2">
                <i className="ri-lock-2-line text-accent-400" />
                <span>256-Bit Encrypted Payment • Instant Plan Activation</span>
              </div>
            </div>

          </div>
        </form>
      </div>
    </AppLayout>
  );
}