import { create } from 'zustand'

export interface PricingPlan {
  id: string
  name: string
  price: number
  interval: 'month' | 'year'
  features: string[]
  popular?: boolean
  stripePriceId: string
}

export interface Subscription {
  id: string
  planId: string
  status: 'active' | 'inactive' | 'canceled' | 'past_due'
  currentPeriodEnd: string
  cancelAtPeriodEnd: boolean
}

interface BillingState {
  plans: PricingPlan[]
  selectedPlan: PricingPlan | null
  subscription: Subscription | null
  isPremium: boolean
  setSelectedPlan: (plan: PricingPlan | null) => void
  setSubscription: (subscription: Subscription | null) => void
  checkPremiumStatus: (userId?: string) => boolean
}

export const useBillingStore = create<BillingState>((set, get) => ({
  plans: [
    {
      id: 'premium-monthly',
      name: 'Premium Monthly',
      price: 9.99,
      interval: 'month',
      stripePriceId: import.meta.env.VITE_STRIPE_PREMIUM_MONTHLY_PRICE_ID || 'price_premium_monthly',
      features: [
        'Unlimited tab search and downloads',
        'Curated learning path and lessons',
        'Advanced practice tools and feedback',
        'Practice session history and analytics',
        'Priority customer support'
      ]
    },
    {
      id: 'premium-yearly',
      name: 'Premium Yearly',
      price: 99.99,
      interval: 'year',
      popular: true,
      stripePriceId: import.meta.env.VITE_STRIPE_PREMIUM_YEARLY_PRICE_ID || 'price_premium_yearly',
      features: [
        'Everything in Premium Monthly',
        '2 months free (save 17%)',
        'Exclusive yearly subscriber perks',
        'Early access to new features'
      ]
    }
  ],
  selectedPlan: null,
  subscription: null,
  isPremium: import.meta.env.DEV, // Dev users start with premium
  
  setSelectedPlan: (plan) => set({ selectedPlan: plan }),
  
  setSubscription: (subscription) => {
    const isPremium = get().checkPremiumStatus();
    set({ subscription, isPremium });
  },
  
  checkPremiumStatus: (userId) => {
    // In development, always grant premium access
    if (import.meta.env.DEV) {
      return true;
    }
    
    // Check if user has active subscription
    const { subscription } = get();
    return subscription?.status === 'active' || subscription?.status === 'past_due';
  }
}))