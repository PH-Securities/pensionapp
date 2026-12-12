import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../services/api'

/** Payment redirect landing page — verifies reference then sends user onward. */
export const PaymentCallbackPage = () => {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [message, setMessage] = useState('Confirming your top-up…')
  const [error, setError] = useState('')

  useEffect(() => {
    const reference = params.get('reference') || params.get('trxref')
    if (!reference) {
      setError('Missing payment reference.')
      setMessage('')
      return
    }

    const run = async () => {
      try {
        await api.verifyPayment(reference)
        setMessage('Top-up confirmed. Returning you to the app…')
        const next = sessionStorage.getItem('pensionapp:paymentReturnTo') || '/dashboard'
        sessionStorage.removeItem('pensionapp:paymentReturnTo')
        setTimeout(() => navigate(next), 800)
      } catch (err) {
        setMessage('')
        setError(err instanceof Error ? err.message : 'Could not confirm your top-up.')
      }
    }
    run()
  }, [params, navigate])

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
            <Link to="/">Home</Link>
          </p>
        </footer>
      </section>
    </div>
  )
}
