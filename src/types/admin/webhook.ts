export interface AdminWebhookSettings {
  enabled: boolean
  jwtSecretConfigured: boolean
}

export interface AdminWebhookEndpoint {
  id: string
  /** Masked since the backend after v9.8.1, in full before: for display only. */
  credential: string
  callbackUrl: string
  /** Whether callbacks carry a bearer token. The token itself is not kept. */
  hasBearer: boolean
  enabled: boolean
  subscriptionCount: number
  createdAt: string
}

export interface AdminWebhookListResponse {
  generatedAt: string
  total: number
  items: AdminWebhookEndpoint[]
}

export interface AdminWebhookCreatePayload {
  id?: string
  credential?: string
  callbackUrl: string
  bearer?: string
  enabled?: boolean
}

export interface AdminWebhookUpdatePayload {
  callbackUrl?: string
  credential?: string
  bearer?: string
  enabled?: boolean
  clearBearer?: boolean
}

export interface AdminWebhookMutationResponse {
  webhook: AdminWebhookEndpoint
  /** Empty when the backend issued none. */
  token: string
  tokenHeaderName: string
}

export interface AdminWebhookSubscriber {
  userId: string
  server: string
  dataType: string
  createdAt: string
}

export interface AdminWebhookSubscriberListResponse {
  generatedAt: string
  webhookId: string
  /** All subscriptions of the endpoint, not only the ones in `items`. */
  total: number
  items: AdminWebhookSubscriber[]
  /** Cursor of the next (older) page, or null on the last one. */
  nextBeforeId: number | null
}
