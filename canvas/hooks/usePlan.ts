import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithCredentials } from '../fetchUtil';

export interface PlanInfo {
  plan: string;
  interval?: string | null;
  status?: string;
  expiryDate: string | null;
  daysRemaining: number;
}

export function usePlan() {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [isChecked, setIsChecked] = useState(false);

  const checkPlan = useCallback(async () => {
    if (!user) {
      setPlan(null);
      setIsChecked(true);
      return;
    }
    try {
      const res = await fetchWithCredentials(
        `/api/agent/subscriptions/check/${user.id}/canvas`
      );
      const data = await res.json();
      if (data.hasActiveSubscription && data.subscription) {
        setPlan({
          plan: data.subscription.plan || 'pro',
          interval: data.subscription.interval || null,
          status: data.subscription.status || 'active',
          expiryDate: data.subscription.expiryDate || null,
          daysRemaining: data.subscription.daysRemaining ?? 0,
        });
      } else {
        setPlan(null);
      }
    } catch {
      setPlan(null);
    } finally {
      setIsChecked(true);
    }
  }, [user]);

  useEffect(() => {
    if (isAuthenticated) {
      checkPlan();
    } else {
      setPlan(null);
      setIsChecked(true);
    }
  }, [isAuthenticated, checkPlan]);

  const startCheckout = useCallback(
    async (planType: 'daily' | 'weekly' | 'monthly' | 'yearly' | string) => {
      if (!user) {
        openAuthModal('login');
        return;
      }
      try {
        const res = await fetchWithCredentials('/api/stripe/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: planType }),
        });
        const data = await res.json();
        if (data.url) {
          window.location.href = data.url;
        }
      } catch {
        // Fallback to pricing page if direct checkout fails
        window.location.href = '/pricing';
      }
    },
    [user, openAuthModal]
  );

  return {
    plan,
    hasPlan: !!plan,
    isChecked,
    checkPlan,
    startCheckout,
  };
}
