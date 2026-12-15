import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PasswordField } from '../components/PasswordField'
import { api } from '../services/api'
import type { ForgotPasswordDraft } from './ForgotPasswordPage'

const readDraft = (state: unknown): ForgotPasswordDraft | null => {
  if (state && typeof state === 'object') {
    const draft = state as Partial<ForgotPasswordDraft>
    if (
      (draft.authMethod === 'phone' || draft.authMethod === 'email') &&
      typeof draft.identifier === 'string' &&
      draft.identifier.trim()
    ) {
      return {
        authMethod: draft.authMethod,
        identifier: draft.identifier.trim(),
      }
    }
  }

  try {
    const raw = sessionStorage.getItem('pensionapp:forgotPasswordDraft')
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ForgotPasswordDraft>
    if (
      (parsed.authMethod === 'phone' || parsed.authMethod === 'email') &&
      typeof parsed.identifier === 'string' &&
      parsed.identifier.trim()
    ) {
      return {
        authMethod: parsed.authMethod,
        identifier: parsed.identifier.trim(),
      }
    }
  } catch {
    // ignore storage errors
  }
  return null
}

const maskDestination = (draft: ForgotPasswordDraft) => {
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

export const ForgotPasswordResetPage = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<ForgotPasswordDraft | null>(() => readDraft(location.state))
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const next = readDraft(location.state)
    if (!next) {
      navigate('/forgot-password', { replace: true })
      return
    }
    setDraft(next)
  }, [location.state, navigate])

  if (!draft) return null

  const destinationLabel = draft.authMethod === 'email' ? 'email' : 'phone number'
  const masked = maskDestination(draft)

  const handleReset = async (event: FormEvent) => {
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
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    setIsSaving(true)
    try {
      const res = await api.resetPassword({
        identifier: draft.identifier,
        method: draft.authMethod,
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      })
      sessionStorage.removeItem('pensionapp:forgotPasswordDraft')
      navigate('/login', {
        replace: true,
        state: { passwordResetMessage: res.message || 'Password reset successfully. Sign in with your new password.' },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setInfo('')
    try {
      await api.forgotPassword(draft.identifier, draft.authMethod)
      setInfo('A new OTP was sent. For now, continue using default OTP 123456.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP.')
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card">
        <header>
          <Link to="/" className="auth-logo">
            <img src="/logo.jpeg" alt="PH Securities" />
          </Link>
          <p className="eyebrow">Password recovery · Step 2 of 2</p>
          <h1>Choose a new password</h1>
          <p>
            Enter the code sent to your {destinationLabel} <strong>{masked}</strong>, then set a new password.
          </p>
        </header>

        <form onSubmit={handleReset} className="auth-form">
          <p className="info-box">
            Demo default OTP is <strong>123456</strong>.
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
          </label>

          <label>
            New password
            <PasswordField
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Confirm new password
            <PasswordField
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          {error && <p className="form-error">{error}</p>}
          {info && <p className="info-box">{info}</p>}

          <button type="submit" className="primary" disabled={isSaving || otp.trim().length !== 6}>
            {isSaving ? 'Updating password…' : 'Reset password'}
          </button>
          <button type="button" className="primary ghost" onClick={handleResend} disabled={isSaving}>
            Resend OTP
          </button>
          <button
            type="button"
            className="primary ghost"
            onClick={() => navigate('/forgot-password')}
            disabled={isSaving}
          >
            Back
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
