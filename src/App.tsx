import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { LandingPage } from './pages/LandingPage'
import { FAQPage } from './pages/FAQPage'
import { LoginPage } from './pages/LoginPage'
import { LoginOtpPage } from './pages/LoginOtpPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ForgotPasswordResetPage } from './pages/ForgotPasswordResetPage'
import { RegisterPage } from './pages/RegisterPage'
import { PaymentCallbackPage } from './pages/PaymentCallbackPage'
import { DashboardPage } from './pages/DashboardPage'
import { StatementsPage } from './pages/StatementsPage'
import { SettingsPage } from './pages/SettingsPage'
import { ProtectedRoute } from './components/layout/ProtectedRoute'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/faq" element={<FAQPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login/otp" element={<LoginOtpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/forgot-password/reset" element={<ForgotPasswordResetPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/payments/callback" element={<PaymentCallbackPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/statements"
          element={
            <ProtectedRoute>
              <StatementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
