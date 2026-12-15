import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../services/api'

export type ForgotPasswordDraft = {
  authMethod: 'phone' | 'email'
  identifier: string
}

export const ForgotPasswordPage = () => {
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('phone')
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const navigate = useNavigate()

  const handleContinue = async (event: FormEvent) => {
    event.preventDefault()
    setError('')

    const trimmedId = identifier.trim()
    if (!trimmedId) {
      setError(authMethod === 'email' ? 'Email address is required.' : 'Phone number is required.')
      return
    }
    if (authMethod === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedId)) {
      setError('Enter a valid email address.')
      return
    }
    if (authMethod === 'phone' && !/^\+?\d{10,15}$/.test(trimmedId)) {
      setError('Enter a valid phone number (10 to 15 digits).')
      return
    }

    setIsChecking(true)
    try {
      await api.forgotPassword(trimmedId, authMethod)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start password reset.')
      setIsChecking(false)
      return
    }
    setIsChecking(false)

    const draft: ForgotPasswordDraft = {
      authMethod,
      identifier: trimmedId,
    }
    sessionStorage.setItem('pensionapp:forgotPasswordDraft', JSON.stringify(draft))
    navigate('/forgot-password/reset', { state: draft })
  }

  return (
    <div className="auth-page">
      <section className="auth-card">
        <header>
          <Link to="/" className="auth-logo">
            <img src="/logo.jpeg" alt="PH Securities" />
          </Link>
          <p className="eyebrow">Password recovery · Step 1 of 2</p>
          <h1>Forgot your password?</h1>
          <p>
            Enter the {authMethod === 'email' ? 'email' : 'phone number'} on your account. We will send a one-time
            code so you can choose a new password.
          </p>
        </header>

        <form onSubmit={handleContinue} className="auth-form">
          <div className="auth-method-group">
            <p className="auth-method-label">Recover with</p>
            <div className="auth-method-picker" role="radiogroup" aria-label="Recovery method">
              <button
                type="button"
                className={`auth-method-option ${authMethod === 'phone' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMethod('phone')
                  setIdentifier('')
                }}
                aria-pressed={authMethod === 'phone'}
              >
                Phone number
              </button>
              <button
                type="button"
                className={`auth-method-option ${authMethod === 'email' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMethod('email')
                  setIdentifier('')
                }}
                aria-pressed={authMethod === 'email'}
              >
                Email address
              </button>
            </div>
          </div>

          <label>
            {authMethod === 'email' ? 'Email address' : 'Phone number'}
            <input
              type={authMethod === 'email' ? 'email' : 'text'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={authMethod === 'email' ? 'you@example.com' : '+233501234567'}
              autoComplete={authMethod === 'email' ? 'email' : 'tel'}
              required
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="primary" disabled={isChecking}>
            {isChecking ? 'Checking account…' : 'Send reset code'}
          </button>
        </form>

        <footer>
          <p>
            Remembered it? <Link to="/login">Sign in</Link>
          </p>
          <p style={{ marginTop: '0.5rem' }}>
            <Link to="/">← Back to Home</Link>
          </p>
        </footer>
      </section>
    </div>
  )
}
