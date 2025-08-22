import { useNavigate } from 'react-router-dom'
import { useBillingStore } from '../stores/billingStore'

export const usePremium = () => {
  const navigate = useNavigate()
  const { checkPremiumStatus, subscription } = useBillingStore()

  // In dev mode, always return premium access
  const isPremium = checkPremiumStatus()

  const requirePremium = () => {
    if (!isPremium) {
      navigate('/billing')
    }
  }

  return {
    isPremium,
    isLoading: false, // No async loading needed since dev users are always premium
    requirePremium,
    subscription,
    isDevPremium: import.meta.env.DEV
  }
}