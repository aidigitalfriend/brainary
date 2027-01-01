import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Sparkles, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithCredentials } from '../fetchUtil';
import SiteLayout from '../components/SiteLayout';

interface BillingPlan {
  planKey: string;
  name: string;
  description: string;
  stripeProductId: string;
  stripePriceId: string;
  amountCents: number;
  currency: string;
  billingInterval: 'day' | 'week' | 'month' | 'year';
  badge: string | null;
  isPopular: boolean;
  features: string[];
}

type FilterTab = 'all' | 'short' | 'month' | 'year';

function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

const INTERVAL_LABEL: Record<string, string> = {
  day: '/day',
  week: '/week',
  month: '/month',
  year: '/year',
};

export const PricingPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const billingParam = searchParams.get('billing');

  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [checkingOutKey, setCheckingOutKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await fetchWithCredentials('/api/billing/plans');
        const data = await res.json();
        if (data?.success && Array.isArray(data.plans)) {
          setPlans(data.plans);
        } else {
          setError('Unable to load subscription plans.');
        }
      } catch {
        setError('Unable to connect to billing service.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSubscribe = async (plan: BillingPlan) => {
    setError(null);
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent('/pricing')}`);
      return;
    }

    setCheckingOutKey(plan.planKey);
    try {
      const res = await fetchWithCredentials('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priceId: plan.stripePriceId,
          planKey: plan.planKey,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        setError(data?.error || 'Could not start Stripe checkout.');
        return;
      }
      window.location.href = data.url;
    } catch {
      setError('Network error while starting checkout.');
    } finally {
      setCheckingOutKey(null);
    }
  };

  const filteredPlans = plans.filter((p) => {
    if (filter === 'all') return true;
    if (filter === 'short') return p.billingInterval === 'day' || p.billingInterval === 'week';
    return p.billingInterval === filter;
  });

  const activePlanName = user?.subscription?.isActive ? user.subscription.planName : null;

  return (
    <SiteLayout>
      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[820px] h-[420px] rounded-full bg-emerald-500/[0.08] blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-6 py-20 w-full">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/10 bg-zinc-900/80 text-xs font-medium text-zinc-300">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Flexible Billing • Powered by Stripe</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
              Simple, transparent pricing
            </h1>
            <p className="text-base text-zinc-400 leading-relaxed">
              Start with a Daily Pass, Weekly Pro sprint, Monthly plan, or save up to 23% with Yearly billing. Switch or cancel anytime.
            </p>
          </div>

          {/* Notices */}
          {billingParam === 'cancel' && (
            <div className="max-w-2xl mx-auto mb-8 flex items-center justify-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-3.5 text-sm text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Checkout was canceled — no charges were made. Choose any plan below whenever you&apos;re ready.
              </span>
            </div>
          )}

          {activePlanName && (
            <div className="max-w-2xl mx-auto mb-8 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-3.5 text-sm text-emerald-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>
                  You currently have an active <strong className="text-white">{activePlanName}</strong> subscription.
                </span>
              </div>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-100 text-xs font-semibold hover:bg-emerald-500/30 transition-colors"
              >
                <span>Manage Billing</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {error && (
            <div className="max-w-2xl mx-auto mb-8 flex items-center justify-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-5 py-3.5 text-sm text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Filter Tabs */}
          <div className="flex justify-center mb-12">
            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl border border-white/10 bg-zinc-900/70">
              {(
                [
                  { id: 'all', label: 'All Plans' },
                  { id: 'short', label: 'Daily & Weekly' },
                  { id: 'month', label: 'Monthly' },
                  { id: 'year', label: 'Yearly (Save 23%)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    filter === tab.id
                      ? 'bg-white text-zinc-950 font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Plans Grid */}
          {loading ? (
            <div className="py-24 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPlans.map((plan) => {
                const isCurrent =
                  activePlanName &&
                  activePlanName.toLowerCase().includes(plan.name.toLowerCase());
                const isBusy = checkingOutKey === plan.planKey;

                return (
                  <div
                    key={plan.planKey}
                    className={`relative flex flex-col rounded-2xl p-8 border transition-all duration-200 ${
                      plan.isPopular
                        ? 'border-emerald-400/40 bg-zinc-900/90 ring-1 ring-emerald-400/20 shadow-2xl shadow-emerald-500/[0.08]'
                        : 'border-white/10 bg-zinc-900/50 hover:border-white/20 hover:bg-zinc-900/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-5 min-h-[26px]">
                      <h2 className="text-lg font-semibold text-white tracking-tight">
                        {plan.name}
                      </h2>
                      {plan.badge && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                            plan.isPopular
                              ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                              : 'bg-white/[0.06] text-zinc-300 border border-white/10'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-zinc-400 min-h-[42px] leading-relaxed">
                      {plan.description}
                    </p>

                    <div className="mt-6 mb-7 pb-7 border-b border-white/10 flex items-baseline gap-1.5">
                      <span className="text-4xl font-bold text-white tracking-tight">
                        {formatPrice(plan.amountCents)}
                      </span>
                      <span className="text-sm text-zinc-400 font-medium">
                        {INTERVAL_LABEL[plan.billingInterval] || `/${plan.billingInterval}`}
                      </span>
                    </div>

                    <ul className="space-y-3 mb-8 flex-1">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-3 text-sm text-zinc-300">
                          <span className="w-5 h-5 rounded-full bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="w-3 h-3 text-emerald-400 stroke-[2.5]" />
                          </span>
                          <span className="leading-snug">{feat}</span>
                        </li>
                      ))}
                    </ul>

                    {isCurrent ? (
                      <Link
                        to="/dashboard"
                        className="w-full h-11 inline-flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-semibold text-sm hover:bg-emerald-500/20 transition-colors"
                      >
                        Current Plan — Manage
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSubscribe(plan)}
                        className={`w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm transition-colors disabled:opacity-50 ${
                          plan.isPopular
                            ? 'bg-white text-zinc-950 hover:bg-zinc-200 shadow-lg shadow-white/10'
                            : 'bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10'
                        }`}
                      >
                        <span>
                          {isBusy
                            ? 'Redirecting to Stripe...'
                            : isAuthenticated
                              ? `Subscribe to ${plan.name}`
                              : 'Sign In to Subscribe'}
                        </span>
                        {!isBusy && <ArrowRight className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer Note */}
          <p className="mt-14 text-center text-sm text-zinc-500">
            Secure checkout &amp; billing management powered by Stripe. Need help? Contact{' '}
            <a
              href="mailto:support@brainary.io"
              className="text-zinc-300 hover:text-emerald-300 underline underline-offset-4 transition-colors"
            >
              support@brainary.io
            </a>
            .
          </p>
        </div>
      </div>
    </SiteLayout>
  );
};

export default PricingPage;
