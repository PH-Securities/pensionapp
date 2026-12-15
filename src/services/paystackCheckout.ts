type PaystackTransaction = {
  reference: string
}

type PaystackPopup = {
  newTransaction: (options: Record<string, unknown>) => void
  resumeTransaction?: (accessCode: string, callbacks?: Record<string, unknown>) => void
}

type PaystackPopConstructor = {
  new (): PaystackPopup
}

declare global {
  interface Window {
    PaystackPop?: PaystackPopConstructor
  }
}

const SCRIPT_ID = 'paystack-inline-js'
const SCRIPT_SRC = 'https://js.paystack.co/v2/inline.js'

export const loadPaystackScript = () =>
  new Promise<void>((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Checkout can only run in the browser'))
      return
    }
    if (typeof window.PaystackPop === 'function') {
      resolve()
      return
    }
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Failed to load checkout')))
      // Script tag exists but PaystackPop may already be ready.
      if (typeof window.PaystackPop === 'function') resolve()
      return
    }
    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load checkout'))
    document.body.appendChild(script)
  })

/** Opens Paystack Inline v2 checkout. `amountGhs` is converted to pesewas. */
export const openPaystackCheckout = async (options: {
  publicKey: string
  email: string
  amountGhs: number
  reference: string
  currency?: string
  accessCode?: string
}) => {
  await loadPaystackScript()
  const PaystackPop = window.PaystackPop
  if (typeof PaystackPop !== 'function') {
    throw new Error('Checkout failed to initialize. Please refresh and try again.')
  }

  return new Promise<{ reference: string }>((resolve, reject) => {
    let settled = false
    const succeed = (transaction: PaystackTransaction) => {
      if (settled) return
      settled = true
      resolve({ reference: transaction.reference || options.reference })
    }
    const fail = (message: string) => {
      if (settled) return
      settled = true
      reject(new Error(message))
    }

    try {
      const popup = new PaystackPop()
      const callbacks = {
        onSuccess: succeed,
        onCancel: () => fail('Payment window closed before completion'),
        onError: (error: { message?: string }) =>
          fail(error?.message || 'Payment could not be completed'),
      }

      // Prefer resuming a backend-initialized transaction when accessCode is available.
      if (options.accessCode && typeof popup.resumeTransaction === 'function') {
        popup.resumeTransaction(options.accessCode, callbacks)
        return
      }

      popup.newTransaction({
        key: options.publicKey,
        email: options.email,
        amount: Math.round(options.amountGhs * 100),
        ref: options.reference,
        currency: options.currency || 'GHS',
        ...callbacks,
      })
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Checkout failed to open')
    }
  })
}
