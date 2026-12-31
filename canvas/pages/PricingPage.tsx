import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 w-full">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 text-xs font-mono mb-4">
            Flexible Billing • Powered by Stripe
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Simple, transparent pricing
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-400">
            Pick a Daily Pass, Weekly Pro sprint, Monthly plan, or save up to 23% with Yearly billing. Cancel or switch anytime.
          </p>
        </div>

        {/* Notices */}
        {billingParam === 'cancel' && (
          <div className="max-w-2xl mx-auto mb-8 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 text-center">
            Checkout was canceled — no charges were made. You can choose any plan below whenever you&apos;re ready.
          </div>
        )}

        {activePlanName && (
          <div className="max-w-2xl mx-auto mb-8 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <span>
              You currently have an active <strong>{activePlanName}</strong> subscription.
            </span>
            <Link
              to="/dashboard"
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-bold hover:bg-emerald-500/30 transition-colors"
            >
              Manage Billing →
            </Link>
          </div>
        )}

        {error && (
          <div className="max-w-2xl mx-auto mb-8 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300 text-center">
            {error}
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
          {(
            [
              { id: 'all', label: 'All Plans (6)' },
              { id: 'short', label: 'Daily & Weekly' },
              { id: 'month', label: 'Monthly' },
              { id: 'year', label: 'Yearly (Save up to 23%)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                filter === tab.id
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                  : 'bg-[#0e0e13] text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Plans Grid */}
        {loading ? (
          <div className="py-20 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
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
                  className={`relative flex flex-col rounded-2xl p-6 border transition-all ${
                    plan.isPopular
                      ? 'border-cyan-500/60 bg-gradient-to-b from-cyan-500/10 via-[#0e0e13] to-[#0e0e13] shadow-xl shadow-cyan-950/40'
                      : 'border-slate-800 bg-[#0e0e13] hover:border-slate-700'
                  }`}
                >
                  {plan.badge && (
                    <div
                      className={`inline-flex self-start px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-4 ${
                        plan.isPopular
                          ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-black'
                          : 'bg-slate-800 text-cyan-300 border border-slate-700'
                      }`}
                    >
                      {plan.badge}
                    </div>
                  )}

                  <h2 className="text-lg font-bold text-white">{plan.name}</h2>
                  <p className="text-xs text-slate-400 mt-1.5 min-h-[36px] leading-relaxed">
                    {plan.description}
                  </p>

                  <div className="mt-5 mb-6 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-white tracking-tight">
                      {formatPrice(plan.amountCents)}
                    </span>
                    <span className="text-sm text-slate-400 font-medium">
                      {INTERVAL_LABEL[plan.billingInterval] || `/${plan.billingInterval}`}
                    </span>
                  </div>

                  <ul className="space-y-2.5 mb-7 flex-1">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-300">
                        <span className="text-emerald-400 font-bold mt-0.5">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <Link
                      to="/dashboard"
                      className="w-full text-center py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-bold text-xs hover:bg-emerald-500/20 transition-all"
                    >
                      Current Active Plan — Manage
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSubscribe(plan)}
                      className={`w-full py-3 rounded-xl font-bold text-xs transition-all disabled:opacity-50 ${
                        plan.isPopular
                          ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400 shadow-lg shadow-cyan-500/20'
                          : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                      }`}
                    >
                      {isBusy
                        ? 'Redirecting to Stripe...'
                        : isAuthenticated
                          ? `Subscribe to ${plan.name}`
                          : 'Sign In to Subscribe'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Footer Note */}
        <p className="mt-12 text-center text-xs text-slate-500">
          Secure checkout &amp; billing management powered by Stripe. Need help? Contact{' '}
          <span className="text-cyan-400">support@brainary.io</span>.
        </p>
      </div>
    </SiteLayout>
  );
};

export default PricingPage;
