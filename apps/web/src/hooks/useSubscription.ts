import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { billingService } from '../services/billingService'
import { tokenStorage } from '../utils/tokenStorage'

export const useSubscription = () => {
  const queryClient = useQueryClient()
  const isAuthenticated = !!tokenStorage.getAccessToken()

  const {
    data: subscription,
    isLoading,
    error
  } = useQuery({
    queryKey: ['subscription'],
    queryFn: async () => {
      // In development, return mock premium subscription
      if (import.meta.env.DEV) {
        return {
          status: 'active',
          plan: 'premium',
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
          cancelAtPeriodEnd: false
        }
      }
      return billingService.getSubscriptionStatus()
    },
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: isAuthenticated, // Only run query if user is authenticated
  })

  const createCheckoutSession = useMutation({
    mutationFn: async (data: any) => {
      if (import.meta.env.DEV) {
        console.log('Dev mode: Checkout session would be created with:', data)
        return { url: '#dev-checkout', sessionId: 'dev-session' }
      }
      return billingService.createCheckoutSession(data)
    },
    onSuccess: (data) => {
      if (data.url && !data.url.startsWith('#')) {
        window.location.href = data.url
      }
    },
  })

  const createPortalSession = useMutation({
    mutationFn: async () => {
      if (import.meta.env.DEV) {
        console.log('Dev mode: Portal session would be created')
        return { url: '#dev-portal' }
      }
      return billingService.createPortalSession()
    },
    onSuccess: (data) => {
      if (data.url && !data.url.startsWith('#')) {
        window.location.href = data.url
      }
    },
  })

  const refreshSubscription = () => {
    queryClient.invalidateQueries({ queryKey: ['subscription'] })
  }

  return {
    subscriptionData: subscription,
    subscription,
    isLoading,
    error,
    isPremium: subscription?.status === 'active',
    plan: subscription?.plan || 'free',
    status: subscription?.status,
    createCheckoutSession: createCheckoutSession.mutate,
    createPortalSession: createPortalSession.mutate,
    refreshSubscription
  }
}