import type { AccountSummary, AppConfig, PaymentRecord, RegistrationPayload, UserProfile } from '../types'

/** Base URL without trailing slash; paths must start with `/` */
const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL ?? 'https://api.penappgh.com').replace(/\/+$/, '')
const TOKEN_KEY = 'pensionapp:token'
const PAYMENT_RETURN_KEY = 'pensionapp:paymentReturnTo'

const getToken = () => (typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null)
const setToken = (token: string) => {
  if (typeof window !== 'undefined') localStorage.setItem(TOKEN_KEY, token)
}
const clearToken = () => {
  if (typeof window !== 'undefined') localStorage.removeItem(TOKEN_KEY)
}

/** Default Paystack redirect target (must match backend FRONTEND_URL callback). */
export const getPaymentCallbackUrl = () =>
  typeof window !== 'undefined' ? `${window.location.origin}/payments/callback` : undefined

export const paymentSession = {
  setReturnTo(path: string) {
    if (typeof window !== 'undefined') sessionStorage.setItem(PAYMENT_RETURN_KEY, path)
  },
  takeReturnTo(fallback = '/dashboard') {
    if (typeof window === 'undefined') return fallback
    const next = sessionStorage.getItem(PAYMENT_RETURN_KEY) || fallback
    sessionStorage.removeItem(PAYMENT_RETURN_KEY)
    return next
  },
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
    throw new Error(body.message ?? body.error ?? 'Request failed')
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
    const res = await request<{
      token: string
      user: UserProfile
      setupFeeRequired?: boolean
      setupFeeGhs?: number
    }>('/api/auth/register', {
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
    // All checkout (including setup fee) requires a JWT — account is created first.
    if (!getToken()) {
      throw new Error('Please sign in before starting a payment.')
    }
    const body = {
      ...payload,
      callbackUrl: payload.callbackUrl ?? getPaymentCallbackUrl(),
    }
    return request<{
      reference: string
      accessCode: string
      authorizationUrl: string
      amountGhs: number
      currency: string
      publicKey: string
      purpose: string
    }>('/api/payments/initialize-authenticated', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  verifyPayment(reference: string, extras?: { expectPurpose?: string; expectAmountGhs?: number }) {
    if (!getToken()) {
      throw new Error('Please sign in to confirm this payment.')
    }
    return request<{
      ok: boolean
      alreadyVerified: boolean
      setupFee?: { alreadyApplied: boolean; user: UserProfile } | null
      payment: {
        reference: string
        status: string
        purpose: string
        amount: number
        currency: string
        channel: string | null
      }
    }>('/api/payments/verify-authenticated', {
      method: 'POST',
      body: JSON.stringify({ reference, ...extras }),
    })
  },
  hasToken() {
    return Boolean(getToken())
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
  changePassword(payload: { currentPassword: string; newPassword: string; confirmPassword: string }) {
    return request<{ ok: boolean; message: string }>('/api/auth/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },
  forgotPassword(identifier: string, method: 'phone' | 'email') {
    const payload = method === 'email' ? { email: identifier } : { phone: identifier }
    return request<{ ok: boolean; method: string; destination: string; message?: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    )
  },
  resetPassword(payload: {
    identifier: string
    method: 'phone' | 'email'
    otp: string
    newPassword: string
    confirmPassword: string
  }) {
    const body =
      payload.method === 'email'
        ? {
            email: payload.identifier,
            otp: payload.otp,
            newPassword: payload.newPassword,
            confirmPassword: payload.confirmPassword,
          }
        : {
            phone: payload.identifier,
            otp: payload.otp,
            newPassword: payload.newPassword,
            confirmPassword: payload.confirmPassword,
          }
    return request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
}
