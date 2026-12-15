import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, Link, useLocation } from 'react-router-dom'
import { PasswordField } from '../components/PasswordField'
import { api } from '../services/api'

export type LoginDraft = {
  authMethod: 'phone' | 'email'
  identifier: string
  password: string
}

export const LoginPage = () => {
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('phone')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const message =
      location.state && typeof location.state === 'object' && 'passwordResetMessage' in location.state
        ? String((location.state as { passwordResetMessage?: string }).passwordResetMessage || '')
        : ''
    if (message) {
      setInfo(message)
      navigate('/login', { replace: true, state: null })
    }
  }, [location.state, navigate])

  const handleContinue = async (event: FormEvent) => {
    event.preventDefault()
    setError('')

    const trimmedId = identifier.trim()
    const trimmedPassword = password.trim()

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
    if (!trimmedPassword) {
      setError('Password is required.')
      return
    }

    setIsChecking(true)
    try {
      await api.verifyCredentials(trimmedId, trimmedPassword, authMethod)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials. Please try again.')
      setIsChecking(false)
      return
    }
    setIsChecking(false)

    const draft: LoginDraft = {
      authMethod,
      identifier: trimmedId,
      password: trimmedPassword,
    }
    sessionStorage.setItem('pensionapp:loginDraft', JSON.stringify(draft))
    navigate('/login/otp', { state: draft })
  }

  return (
    <div className="auth-page">
      <section className="auth-card">
        <header>
          <Link to="/" className="auth-logo">
            <img src="/logo.jpeg" alt="PH Securities" />
          </Link>
          <p className="eyebrow">Secure sign-in · Step 1 of 2</p>
          <h1>Sign in to your Tier 3 account</h1>
          <p>Enter your {authMethod === 'email' ? 'email' : 'phone number'} and password. You will confirm with an OTP next.</p>
        </header>

        <form onSubmit={handleContinue} className="auth-form">
          <div className="auth-method-group">
            <p className="auth-method-label">Sign in with</p>
            <div className="auth-method-picker" role="radiogroup" aria-label="Sign in method">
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

          <label>
            Password
            <PasswordField
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <small style={{ color: 'var(--ph-text-light)', fontSize: '0.825rem', marginTop: '0.35rem', display: 'block' }}>
              Demo user: password <strong>Password123</strong> (kwaku@example.com or +233501234567)
            </small>
            <small style={{ display: 'block', marginTop: '0.5rem' }}>
              <Link to="/forgot-password">Forgot password?</Link>
            </small>
          </label>

          {error && <p className="form-error">{error}</p>}
          {info && <p className="info-box">{info}</p>}

          <button type="submit" className="primary" disabled={isChecking}>
            {isChecking ? 'Checking credentials…' : 'Continue to OTP'}
          </button>
        </form>

        <footer>
          <p>
            First time here? <Link to="/register">Create your account</Link>
          </p>
          <p style={{ marginTop: '0.5rem' }}>
            <Link to="/">← Back to Home</Link>
          </p>
        </footer>
      </section>
    </div>
  )
}
