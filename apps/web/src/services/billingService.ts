import { tokenStorage } from '../utils/tokenStorage'

const API_BASE = import.meta.env.VITE_API_URL || 'https://localhost:3001'

export interface SubscriptionStatus {
  status: string
  plan: string
  currentPeriodEnd?: Date
  cancelAtPeriodEnd?: boolean
}

export interface CreateCheckoutSessionRequest {
  priceId: string
}

export interface CreateCheckoutSessionResponse {
  sessionId: string
  url: string
}

export interface CreatePortalSessionResponse {
  url: string
}

class BillingService {
  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = tokenStorage.getAccessToken()
    
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.error || `Request failed: ${response.status}`)
    }

    return response.json()
  }

  async getSubscriptionStatus(): Promise<SubscriptionStatus> {
    return this.makeRequest<SubscriptionStatus>('/billing/subscription-status')
  }

  async createCheckoutSession(data: CreateCheckoutSessionRequest): Promise<CreateCheckoutSessionResponse> {
    return this.makeRequest<CreateCheckoutSessionResponse>('/billing/create-checkout-session', {
      method: 'POST',
      body: JSON.stringify(data)
    })
  }

  async createPortalSession(): Promise<CreatePortalSessionResponse> {
    return this.makeRequest<CreatePortalSessionResponse>('/billing/create-portal-session', {
      method: 'POST'
    })
  }
}

export const billingService = new BillingService()