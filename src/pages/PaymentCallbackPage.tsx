import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAppState } from '../context/AppStateContext'
import { api, paymentSession } from '../services/api'

/** Payment redirect landing page — verifies reference then sends user onward. */
export const PaymentCallbackPage = () => {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { addContribution, refreshSession, user } = useAppState()
  const [message, setMessage] = useState('Confirming your payment…')
  const [error, setError] = useState('')

  useEffect(() => {
    const reference = params.get('reference') || params.get('trxref')
    if (!reference) {
      setError('Missing payment reference.')
      setMessage('')
      return
    }

    if (!api.hasToken()) {
      setError('Please sign in to confirm this payment, then return from checkout again.')
      setMessage('')
      return
    }

    const run = async () => {
      try {
        const verified = await api.verifyPayment(reference)
        const purpose = verified.payment.purpose

        if (purpose === 'contribution' || purpose === 'auto_debit') {
          await addContribution(Number(verified.payment.amount), reference)
          setMessage('Top-up confirmed. Returning you to the app…')
        } else if (purpose === 'setup_fee') {
          await refreshSession()
          setMessage('Setup fee confirmed. Returning you to the app…')
        } else {
          await refreshSession()
          setMessage('Payment confirmed. Returning you to the app…')
        }

        const next = paymentSession.takeReturnTo(user ? '/dashboard' : '/login')
        setTimeout(() => navigate(next), 800)
      } catch (err) {
        setMessage('')
        setError(err instanceof Error ? err.message : 'Could not confirm your payment.')
      }
    }
    run()
  }, [params, navigate, addContribution, refreshSession, user])

  return (
    <div className="auth-page">
      <section className="auth-card">
        <header>
          <Link to="/" className="auth-logo">
            <img src="/logo.jpeg" alt="PH Securities" />
          </Link>
          <p className="eyebrow">Secure checkout</p>
          <h1>Payment status</h1>
          {message && <p>{message}</p>}
          {error && <p className="form-error">{error}</p>}
        </header>
        <footer>
          <p>
            <Link to="/dashboard">Go to dashboard</Link>
            {' · '}
            <Link to="/login">Sign in</Link>
            {' · '}
            <Link to="/">Home</Link>
          </p>
        </footer>
      </section>
    </div>
  )
}
