import type { AccountSummary, AppConfig, PaymentRecord, RegistrationPayload, UserProfile } from '../types'

/** Base URL without trailing slash; paths must start with `/` */
const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL ?? 'https://api.penappgh.com').replace(/\/+$/, '')
const TOKEN_KEY = 'pensionapp:token'

const getToken = () => (typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null)
const setToken = (token: string) => {
  if (typeof window !== 'undefined') localStorage.setItem(TOKEN_KEY, token)
}
const clearToken = () => {
  if (typeof window !== 'undefined') localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' }))
    throw new Error(body.message ?? 'Request failed')
  }

  return response.json() as Promise<T>
}

export const api = {
  clearToken,
  async verifyCredentials(identifier: string, password: string, method: 'phone' | 'email') {
    const payload =
      method === 'email'
        ? { email: identifier, password }
        : { phone: identifier, password }
    return request<{ ok: boolean; method: string; destination: string }>('/api/auth/verify-credentials', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  async login(identifier: string, password: string, otp: string, method: 'phone' | 'email') {
    const payload =
      method === 'email'
        ? { email: identifier, password, otp }
        : { phone: identifier, password, otp }
    const res = await request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    setToken(res.token)
    return res
  },
  async checkAvailability(phone: string, email: string) {
    return request<{ ok: boolean }>('/api/auth/check-availability', {
      method: 'POST',
      body: JSON.stringify({ phone, email }),
    })
  },
  async register(payload: RegistrationPayload) {
    const res = await request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    setToken(res.token)
    return res
  },
  bootstrap() {
    return request<{
      user: UserProfile
      contributions: any[]
      statements: any[]
      notifications: any[]
      reminders: any[]
      payments: PaymentRecord[]
      accountSummary: AccountSummary
    }>('/api/bootstrap')
  },
  getPaymentHistory(params?: { limit?: number; offset?: number; purpose?: string }) {
    const query = new URLSearchParams()
    if (params?.limit != null) query.set('limit', String(params.limit))
    if (params?.offset != null) query.set('offset', String(params.offset))
    if (params?.purpose) query.set('purpose', params.purpose)
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<{ payments: PaymentRecord[] }>(`/api/payments/history${suffix}`)
  },
  getAccountSummary() {
    return request<{ accountSummary: AccountSummary }>('/api/payments/summary')
  },
  getAppConfig() {
    return request<AppConfig>('/api/config')
  },
  getPaymentConfig() {
    return request<AppConfig & { publicKey: string | null }>('/api/payments/config')
  },
  initializePayment(payload: {
    email: string
    purpose: 'setup_fee' | 'contribution' | 'auto_debit'
    amountGhs?: number
    metadata?: Record<string, unknown>
    callbackUrl?: string
  }) {
    return request<{
      reference: string
      accessCode: string
      authorizationUrl: string
      amountGhs: number
      currency: string
      publicKey: string
      purpose: string
    }>('/api/payments/initialize', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  verifyPayment(reference: string, extras?: { expectPurpose?: string; expectAmountGhs?: number }) {
    return request<{
      ok: boolean
      alreadyVerified: boolean
      payment: {
        reference: string
        status: string
        purpose: string
        amount: number
        currency: string
        channel: string | null
      }
    }>('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify({ reference, ...extras }),
    })
  },
  addContribution(amount: number, paymentReference?: string) {
    return request<{ contribution: any }>('/api/contributions', {
      method: 'POST',
      body: JSON.stringify({ amount, paymentReference }),
    })
  },
  toggleReminder(id: string) {
    return request<{ reminders: any[] }>(`/api/reminders/${id}/toggle`, { method: 'PATCH' })
  },
  updateAccountLinks(accountLinks: { momo: boolean; bank: boolean }) {
    return request<{ user: UserProfile }>('/api/user/account-links', {
      method: 'PATCH',
      body: JSON.stringify({ accountLinks }),
    })
  },
  updateProfile(updates: Partial<UserProfile>) {
    return request<{ user: UserProfile }>('/api/user/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    })
  },
}
