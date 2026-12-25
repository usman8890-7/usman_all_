import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function PricingSection() {
  const [annual, setAnnual] = useState(false);

  return (
    <section id="pricing" className="relative py-20 md:py-28">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
        <div className="text-center mb-10">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-secondary-500/10 border border-secondary-500/20 text-xs font-medium text-secondary-400 mb-4 whitespace-nowrap">
            Pricing
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground-50 font-heading tracking-tight">
            Simple, Transparent
            <br />
            <span className="bg-gradient-to-r from-foreground-300 to-foreground-200 bg-clip-text text-transparent">
              Pricing for Everyone
            </span>
          </h2>
          <p className="mt-4 text-sm md:text-base text-foreground-500 max-w-[560px] mx-auto leading-relaxed">
            Start free and scale as you grow. No hidden fees, no surprises. Cancel anytime.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 mb-12">
          <span className={`text-sm ${!annual ? 'text-foreground-200 font-medium' : 'text-foreground-500'}`}>Monthly</span>
          <button
            onClick={() => setAnnual(!annual)}
            className="relative w-12 h-6 rounded-full transition-colors cursor-pointer bg-background-300"
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                annual ? 'translate-x-[26px]' : 'translate-x-0.5'
              }`}
            />
          </button>
          <span className={`text-sm ${annual ? 'text-foreground-200 font-medium' : 'text-foreground-500'}`}>
            Annual <span className="text-xs text-accent-400 font-medium">Save 20%</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-[960px] mx-auto">
          {/* Starter */}
          <div
            className="relative rounded-2xl border p-6 flex flex-col border-background-200/40 bg-background-100/40 animate-slide-up"
            style={{ animationDelay: '0s' }}
          >
            <div className="mb-5">
              <div className="w-10 h-10 rounded-xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-3">
                <i className="ri-rocket-line text-lg text-foreground-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground-100 font-heading whitespace-nowrap">Starter</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground-50 font-heading">Free</span>
              </div>
              <p className="text-xs text-foreground-600 mt-2">Perfect for learning and testing the waters.</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">1 Active Bot</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">5 Backtests / Month</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Basic Indicators</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Paper Trading</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">1 Exchange Connection</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Community Support</span>
              </li>
            </ul>
            <Link
              to="/auth/register"
              className="w-full py-3.5 rounded-full text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap bg-background-200/60 border border-background-300/40 text-foreground-300 hover:text-foreground-100 hover:border-primary-500/40 block active:scale-98"
            >
              Get Started
            </Link>
          </div>

          {/* Pro */}
          <div
            className="relative rounded-3xl border p-7 flex flex-col border-primary-500/40 bg-primary-500/10 backdrop-blur-sm shadow-2xl hover:border-primary-500/60 transition-all duration-300 animate-slide-up"
            style={{ animationDelay: '0.1s' }}
          >
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary-500 text-[11px] font-bold text-white uppercase tracking-wider whitespace-nowrap shadow-md">
              Most Popular
            </div>
            <div className="mb-5">
              <div className="w-11 h-11 rounded-2xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center mb-3">
                <i className="ri-flashlight-line text-lg text-primary-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground-100 font-heading whitespace-nowrap">Pro</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground-50 font-heading">
                  ${annual ? '39' : '49'}
                </span>
                <span className="text-sm text-foreground-500">/month</span>
              </div>
              <p className="text-xs text-foreground-600 mt-2">For serious traders who want to scale.</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">10 Active Bots</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Backtests</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">All Indicators &amp; Strategies</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">AI Strategy Builder</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">5 Exchange Connections</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Priority Support</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Advanced Risk Tools</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Real-time Alerts</span>
              </li>
            </ul>
            <Link
              to="/auth/register"
              className="w-full py-3.5 rounded-full text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap bg-primary-500 text-white hover:bg-primary-600 shadow-lg hover:shadow-primary-500/25 block active:scale-98"
            >
              Start Pro Trial
            </Link>
          </div>

          {/* Enterprise */}
          <div
            className="relative rounded-3xl border p-7 flex flex-col border-background-200/60 bg-background-100/50 backdrop-blur-sm shadow-xl hover:border-primary-500/30 transition-all duration-300 animate-slide-up"
            style={{ animationDelay: '0.2s' }}
          >
            <div className="mb-5">
              <div className="w-11 h-11 rounded-2xl bg-background-200/60 border border-background-300/40 flex items-center justify-center mb-3">
                <i className="ri-building-line text-lg text-foreground-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground-100 font-heading whitespace-nowrap">Enterprise</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground-50 font-heading">
                  ${annual ? '159' : '199'}
                </span>
                <span className="text-sm text-foreground-500">/month</span>
              </div>
              <p className="text-xs text-foreground-600 mt-2">For professional trading desks and teams.</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Bots</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Everything</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Custom AI Models</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Team Collaboration</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Exchanges</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Dedicated Support</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">API Access</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Custom Integrations</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">SLA Guarantee</span>
              </li>
            </ul>
            <Link
              to="/auth/register"
              className="w-full py-3.5 rounded-full text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap bg-background-200/60 border border-background-300/40 text-foreground-300 hover:text-foreground-100 hover:border-primary-500/40 block active:scale-98"
            >
              Contact Sales
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}