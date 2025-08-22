import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSubscription } from '../hooks/useSubscription'
import { useBillingStore } from '../stores/billingStore'

export const Billing: React.FC = () => {
  const [searchParams] = useSearchParams()
  const { subscription, isLoading, createCheckoutSession, createPortalSession, refreshSubscription } = useSubscription()
  const { plans } = useBillingStore()
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null)
  const [portalLoading, setPortalLoading] = useState(false)

  // Check for success/cancelled parameters
  useEffect(() => {
    if (searchParams.get('success') === 'true') {
      // Refresh subscription status after successful payment
      refreshSubscription()
    }
  }, [searchParams, refreshSubscription])

  const handleUpgrade = async (stripePriceId: string) => {
    setCheckoutLoading(stripePriceId)
    try {
      await createCheckoutSession.mutateAsync({ priceId: stripePriceId })
    } catch (error) {
      console.error('Failed to create checkout session:', error)
    } finally {
      setCheckoutLoading(null)
    }
  }

  const handleManageSubscription = async () => {
    setPortalLoading(true)
    try {
      await createPortalSession.mutateAsync()
    } catch (error) {
      console.error('Failed to create portal session:', error)
    } finally {
      setPortalLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="text-center py-12">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading subscription information...</p>
        </div>
      </div>
    )
  }

  const isPremium = subscription?.status === 'active' && subscription?.plan !== 'free'

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Choose Your Plan
        </h1>
        <p className="text-xl text-gray-600">
          Unlock the full potential of your guitar learning journey
        </p>
      </div>

      {/* Success message */}
      {searchParams.get('success') === 'true' && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-8">
          <div className="flex items-center">
            <svg className="w-6 h-6 text-green-500 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="text-green-800 font-medium">Payment successful!</h3>
              <p className="text-green-700">Welcome to premium! Your subscription is now active.</p>
            </div>
          </div>
        </div>
      )}

      {/* Cancelled message */}
      {searchParams.get('cancelled') === 'true' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-8">
          <div className="flex items-center">
            <svg className="w-6 h-6 text-yellow-500 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div>
              <h3 className="text-yellow-800 font-medium">Payment cancelled</h3>
              <p className="text-yellow-700">No charges were made. You can try again anytime.</p>
            </div>
          </div>
        </div>
      )}

      {/* Current subscription status */}
      {isPremium && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-blue-900 font-semibold text-lg">Current Subscription</h3>
              <p className="text-blue-700">
                You're subscribed to <span className="font-medium">{subscription?.plan}</span>
                {subscription?.currentPeriodEnd && (
                  <span className="text-sm">
                    {subscription.cancelAtPeriodEnd 
                      ? ` (cancels on ${new Date(subscription.currentPeriodEnd).toLocaleDateString()})`
                      : ` (renews on ${new Date(subscription.currentPeriodEnd).toLocaleDateString()})`
                    }
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={handleManageSubscription}
              disabled={portalLoading}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {portalLoading && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              )}
              Manage Subscription
            </button>
          </div>
        </div>
      )}

      {/* Pricing plans */}
      <div className="grid md:grid-cols-2 gap-8 mb-12">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`relative bg-white rounded-2xl border-2 p-8 ${
              plan.popular 
                ? 'border-blue-500 shadow-xl scale-105' 
                : 'border-gray-200 shadow-lg'
            }`}
          >
            {plan.popular && (
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-4 py-1 rounded-full text-sm font-medium">
                  Most Popular
                </span>
              </div>
            )}

            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">{plan.name}</h3>
              <div className="mb-4">
                <span className="text-4xl font-bold text-gray-900">${plan.price}</span>
                <span className="text-gray-600">/{plan.interval}</span>
              </div>
              {plan.interval === 'year' && (
                <p className="text-green-600 font-medium">Save 17% vs monthly</p>
              )}
            </div>

            <ul className="space-y-4 mb-8">
              {plan.features.map((feature, index) => (
                <li key={index} className="flex items-start">
                  <svg className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleUpgrade(plan.stripePriceId)}
              disabled={checkoutLoading === plan.stripePriceId || isPremium}
              className={`w-full py-3 px-6 rounded-lg font-medium transition-all duration-200 flex items-center justify-center gap-2 ${
                plan.popular
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700'
                  : 'bg-gray-900 text-white hover:bg-gray-800'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {checkoutLoading === plan.stripePriceId && (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              )}
              {isPremium ? 'Current Plan' : 'Get Started'}
            </button>
          </div>
        ))}
      </div>

      {/* FAQ or additional info */}
      <div className="bg-gray-50 rounded-lg p-8 text-center">
        <h3 className="text-xl font-semibold text-gray-900 mb-4">
          Questions about our pricing?
        </h3>
        <p className="text-gray-600 mb-4">
          All plans include a 30-day money-back guarantee. Cancel anytime with no questions asked.
        </p>
        <p className="text-sm text-gray-500">
          Secure payments powered by Stripe • Your data is protected
        </p>
      </div>
    </div>
  )
}