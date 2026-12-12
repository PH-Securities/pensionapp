type PaystackPopupOptions = {
  key: string
  email: string
  amount: number
  ref: string
  currency?: string
  callback: (response: { reference: string }) => void
  onClose?: () => void
}

type PaystackPop = {
  new (): { newTransaction: (options: PaystackPopupOptions) => void }
}

declare global {
  interface Window {
    PaystackPop?: PaystackPop
  }
}

const SCRIPT_ID = 'paystack-inline-js'
const SCRIPT_SRC = 'https://js.paystack.co/v1/inline.js'

export const loadPaystackScript = () =>
  new Promise<void>((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Paystack can only run in the browser'))
      return
    }
    if (window.PaystackPop) {
      resolve()
      return
    }
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Failed to load Paystack')))
      return
    }
    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Paystack'))
    document.body.appendChild(script)
  })

/** Opens Paystack Inline. `amountGhs` is converted to pesewas. */
export const openPaystackCheckout = async (options: {
  publicKey: string
  email: string
  amountGhs: number
  reference: string
  currency?: string
}) => {
  await loadPaystackScript()
  const PaystackPop = window.PaystackPop
  if (!PaystackPop) throw new Error('Paystack failed to initialize')

  return new Promise<{ reference: string }>((resolve, reject) => {
    const handler = new PaystackPop()
    handler.newTransaction({
      key: options.publicKey,
      email: options.email,
      amount: Math.round(options.amountGhs * 100),
      ref: options.reference,
      currency: options.currency || 'GHS',
      callback: (response) => resolve({ reference: response.reference }),
      onClose: () => reject(new Error('Payment window closed before completion')),
    })
  })
}
