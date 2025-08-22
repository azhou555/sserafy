import { z } from 'zod'

// Request schemas
export const createCheckoutSessionSchema = z.object({
  priceId: z.string().min(1, 'Price ID is required'),
  successUrl: z.string().url('Valid success URL is required'),
  cancelUrl: z.string().url('Valid cancel URL is required'),
})

export const createPortalSessionSchema = z.object({
  returnUrl: z.string().url('Valid return URL is required'),
})

// Type exports
export type CreateCheckoutSessionInput = z.infer<typeof createCheckoutSessionSchema>
export type CreatePortalSessionInput = z.infer<typeof createPortalSessionSchema>

// Response types
export interface CheckoutSessionResponse {
  url: string
  sessionId: string
}

export interface PortalSessionResponse {
  url: string
}

// Webhook event types
export interface WebhookEventData {
  type: string
  data: {
    object: any
  }
}