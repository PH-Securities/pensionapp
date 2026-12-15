import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { differenceInCalendarDays } from 'date-fns'
import type {
  AccountSummary,
  Contribution,
  Notification,
  PaymentRecord,
  RegistrationPayload,
  ReminderSetting,
  StatementEntry,
  UserProfile,
} from '../types'
import { api } from '../services/api'

interface AppState {
  user: UserProfile | null
  contributions: Contribution[]
  statements: StatementEntry[]
  notifications: Notification[]
  reminders: ReminderSetting[]
  payments: PaymentRecord[]
  accountSummary: AccountSummary | null
  isAuthenticating: boolean
}

interface AppActions {
  login: (
    identifier: string,
    password: string,
    otp: string,
    method: 'phone' | 'email'
  ) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  register: (
    payload: RegistrationPayload
  ) => Promise<{ success: boolean; error?: string; setupFeeRequired?: boolean; setupFeeGhs?: number }>
  addContribution: (amount?: number, paymentReference?: string) => Promise<void>
  refreshSession: () => Promise<void>
  toggleReminder: (id: string) => Promise<void>
  linkAccount: (channel: 'momo' | 'bank', value: boolean) => Promise<void>
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>
}

type AppContextValue = AppState & AppActions

const AppStateContext = createContext<AppContextValue | undefined>(undefined)
const STORAGE_KEY = 'pensionapp:user'
const getErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message) return error.message
  return 'Request failed. Please try again.'
}

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      return saved ? (JSON.parse(saved) as UserProfile) : null
    } catch {
      return null
    }
  })
  const [contributions, setContributions] = useState<Contribution[]>([])
  const [statements, setStatements] = useState<StatementEntry[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [reminders, setReminders] = useState<ReminderSetting[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [accountSummary, setAccountSummary] = useState<AccountSummary | null>(null)
  const [isAuthenticating, setIsAuthenticating] = useState(false)

  const refreshAppData = async () => {
    const res = await api.bootstrap()
    setUser(res.user)
    setContributions(res.contributions)
    setStatements(res.statements)
    setNotifications(res.notifications)
    setReminders(res.reminders)
    setPayments(res.payments ?? [])
    setAccountSummary(res.accountSummary ?? null)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user))
  }

  useEffect(() => {
    const bootstrap = async () => {
      if (!user) return
      try {
        await refreshAppData()
      } catch (error) {
        // Only wipe the session on auth failures. Transient API errors must not
        // clear the JWT mid-registration/setup-fee checkout.
        const message = getErrorMessage(error).toLowerCase()
        if (
          message.includes('unauthorized') ||
          message.includes('invalid token') ||
          message.includes('jwt')
        ) {
          logout()
        }
      }
    }
    bootstrap()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const login = async (identifier: string, password: string, otp: string, method: 'phone' | 'email') => {
    setIsAuthenticating(true)
    try {
      const res = await api.login(identifier, password, otp, method)
      setUser(res.user)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user))
      await refreshAppData()
      return { success: true }
    } catch (error) {
      return { success: false, error: getErrorMessage(error) }
    } finally {
      setIsAuthenticating(false)
    }
  }

  const logout = () => {
    setUser(null)
    setContributions([])
    setStatements([])
    setNotifications([])
    setReminders([])
    setPayments([])
    setAccountSummary(null)
    api.clearToken()
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  const register = async (payload: RegistrationPayload) => {
    setIsAuthenticating(true)
    try {
      const res = await api.register(payload)
      setUser(res.user)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user))
      // Bootstrap is best-effort here; checkout needs the JWT from register more
      // than a successful first bootstrap.
      try {
        await refreshAppData()
      } catch {
        // ignore — payment/init can proceed with the token already stored
      }
      return {
        success: true,
        setupFeeRequired: Boolean(res.setupFeeRequired ?? res.user.setupFeeRequired),
        setupFeeGhs: res.setupFeeGhs,
      }
    } catch (error) {
      return { success: false, error: getErrorMessage(error) }
    } finally {
      setIsAuthenticating(false)
    }
  }

  const addContribution = async (amount?: number, paymentReference?: string) => {
    if (!user) return
    const value = amount ?? accountSummary?.nextDebitAmount ?? user.minimumContribution
    await api.addContribution(value, paymentReference)
    await refreshAppData()
  }

  const refreshSession = async () => {
    await refreshAppData()
  }

  const toggleReminder = async (id: string) => {
    const res = await api.toggleReminder(id)
    setReminders(res.reminders)
  }

  const linkAccount = async (channel: 'momo' | 'bank', value: boolean) => {
    if (!user) return
    const accountLinks = { ...user.accountLinks, [channel]: value }
    const res = await api.updateAccountLinks(accountLinks)
    setUser(res.user)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user))
  }

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return
    const res = await api.updateProfile(updates)
    setUser(res.user)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(res.user))
  }

  return (
    <AppStateContext.Provider
      value={{
        user,
        contributions,
        statements,
        notifications,
        reminders,
        payments,
        accountSummary,
        isAuthenticating,
        login,
        logout,
        register,
        addContribution,
        refreshSession,
        toggleReminder,
        linkAccount,
        updateUserProfile,
      }}
    >
      {children}
    </AppStateContext.Provider>
  )
}

export const useAppState = () => {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used within AppProvider')
  return ctx
}

/** Prefer accountSummary from the API. This helper is a local fallback only. */
export const calculateRetirementInsight = (
  contributions: Contribution[],
  options?: { lumpSumRatio?: number; annuityYears?: number }
) => {
  const lumpSumRatio = options?.lumpSumRatio ?? 0.3
  const annuityYears = options?.annuityYears ?? 20
  const total = contributions.reduce((sum, entry) => sum + entry.amount, 0)
  const interest = contributions.reduce((sum, entry) => sum + entry.interestEarned, 0)
  const lumpSum = total * lumpSumRatio
  const monthlyPayout = ((total - lumpSum) / (annuityYears * 12)).toFixed(2)
  return { total, interest, lumpSum, monthlyPayout: Number(monthlyPayout) }
}

export const daysUntilDebit = (dueDay: number) => {
  const now = new Date()
  const currentDay = now.getDate()
  const debitDate = currentDay <= dueDay ? new Date(now.getFullYear(), now.getMonth(), dueDay) : new Date(now.getFullYear(), now.getMonth() + 1, dueDay)
  return differenceInCalendarDays(debitDate, now)
}
