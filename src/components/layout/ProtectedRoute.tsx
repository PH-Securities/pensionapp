import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAppState } from '../../context/AppStateContext'
import { api } from '../../services/api'

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { user, logout } = useAppState()
  // Dashboard actions (payments) need a JWT, not just a cached user profile.
  if (!user || !api.hasToken()) {
    if (user && !api.hasToken()) logout()
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}
