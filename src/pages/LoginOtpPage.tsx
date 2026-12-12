import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppState } from '../context/AppStateContext'
import type { LoginDraft } from './LoginPage'

const readDraft = (state: unknown): LoginDraft | null => {
  if (state && typeof state === 'object') {
    const draft = state as Partial<LoginDraft>
    if (
      (draft.authMethod === 'phone' || draft.authMethod === 'email') &&
      typeof draft.identifier === 'string' &&
      typeof draft.password === 'string' &&
      draft.identifier.trim() &&
      draft.password.trim()
    ) {
      return {
        authMethod: draft.authMethod,
        identifier: draft.identifier.trim(),
        password: draft.password,
      }
    }
  }

  try {
    const raw = sessionStorage.getItem('pensionapp:loginDraft')
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<LoginDraft>
    if (
      (parsed.authMethod === 'phone' || parsed.authMethod === 'email') &&
      typeof parsed.identifier === 'string' &&
      typeof parsed.password === 'string' &&
      parsed.identifier.trim() &&
      parsed.password.trim()
    ) {
      return {
        authMethod: parsed.authMethod,
        identifier: parsed.identifier.trim(),
        password: parsed.password,
      }
    }
  } catch {
    // ignore storage errors
  }
  return null
}

const maskDestination = (draft: LoginDraft) => {
  if (draft.authMethod === 'email') {
    const [local, domain] = draft.identifier.split('@')
    if (!domain) return draft.identifier
    const visible = local.slice(0, 2)
    return `${visible}${'*'.repeat(Math.max(local.length - 2, 1))}@${domain}`
  }
  const digits = draft.identifier.replace(/\D/g, '')
  if (digits.length < 4) return draft.identifier
  return `${draft.identifier.slice(0, Math.max(draft.identifier.length - 4, 0))}****${digits.slice(-4)}`
}

export const LoginOtpPage = () => {
  const { login, isAuthenticating } = useAppState()
  const location = useLocation()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<LoginDraft | null>(() => readDraft(location.state))
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => {
    const next = readDraft(location.state)
    if (!next) {
      navigate('/login', { replace: true })
      return
    }
    setDraft(next)
  }, [location.state, navigate])

  if (!draft) {
    return null
  }

  const destinationLabel = draft.authMethod === 'email' ? 'email' : 'phone number'
  const masked = maskDestination(draft)

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setInfo('')

    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit OTP sent to you.')
      return
    }
    if (otp.trim() !== '123456') {
      setError('Invalid OTP. Use default OTP 123456.')
      return
    }

    const result = await login(draft.identifier, draft.password, otp.trim(), draft.authMethod)
    if (!result.success) {
      setError(result.error ?? 'Sign-in failed. Please check your details and try again.')
      return
    }

    sessionStorage.removeItem('pensionapp:loginDraft')
    navigate('/dashboard')
  }

  const handleResend = () => {
    setError('')
    setInfo('A new OTP was sent. For now, continue using default OTP 123456.')
  }

  const handleBack = () => {
    setError('')
    setInfo('')
    navigate('/login')
  }

  return (
    <div className="auth-page">
      <section className="auth-card">
        <header>
          <Link to="/" className="auth-logo">
            <img src="/logo.jpeg" alt="PH Securities" />
          </Link>
          <p className="eyebrow">Secure sign-in · Step 2 of 2</p>
          <h1>Enter your one-time password</h1>
          <p>
            We sent a 6-digit code to your {destinationLabel} <strong>{masked}</strong>. Enter it below to finish
            signing in.
          </p>
        </header>

        <form onSubmit={handleVerify} className="auth-form">
          <p className="info-box">
            OTP is required after your password. Demo default OTP is <strong>123456</strong>.
          </p>

          <label>
            OTP code
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              required
              autoFocus
            />
            <small style={{ color: 'var(--ph-text-light)', fontSize: '0.825rem', marginTop: '0.35rem', display: 'block' }}>
              Codes expire quickly. Request a new one if yours does not arrive.
            </small>
          </label>

          {error && <p className="form-error">{error}</p>}
          {info && <p className="info-box">{info}</p>}

          <button type="submit" className="primary" disabled={isAuthenticating || otp.trim().length !== 6}>
            {isAuthenticating ? 'Verifying…' : 'Verify OTP & sign in'}
          </button>
          <button type="button" className="primary ghost" onClick={handleResend} disabled={isAuthenticating}>
            Resend OTP
          </button>
          <button type="button" className="primary ghost" onClick={handleBack} disabled={isAuthenticating}>
            Back to password
          </button>
        </form>

        <footer>
          <p>
            Wrong account? <Link to="/login">Start over</Link>
          </p>
          <p style={{ marginTop: '0.5rem' }}>
            <Link to="/">← Back to Home</Link>
          </p>
        </footer>
      </section>
    </div>
  )
}
