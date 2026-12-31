import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithCredentials } from '../fetchUtil';

export interface PlanInfo {
  plan: string;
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
          plan: data.subscription.plan || 'early-access',
          expiryDate: data.subscription.expiryDate || null,
          daysRemaining: data.subscription.daysRemaining ?? 365,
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
    async (_planType: 'weekly' | 'monthly' | 'yearly') => {
      if (!user) {
        openAuthModal('login');
        return;
      }
      // Stripe billing is deferred to a future phase; re-check active access
      await checkPlan();
    },
    [user, openAuthModal, checkPlan]
  );

  return {
    plan,
    hasPlan: !!plan,
    isChecked,
    checkPlan,
    startCheckout,
  };
}
