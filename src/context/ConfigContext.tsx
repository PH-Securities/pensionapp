import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppConfig } from '../types'
import { api } from '../services/api'

const fallbackConfig: AppConfig = {
  currency: 'GHS',
  paymentSystemReady: false,
  paystackPublicKey: null,
  setupFeeGhs: 1,
  minimumContributionGhs: 10,
  typicalStarterGhs: 10,
  retirementAge: 60,
  defaultDueDay: 15,
  contributionInterestRate: 0.025,
  lumpSumRatio: 0.3,
  annuityYears: 20,
  channels: ['mobile_money', 'card', 'bank'],
  purposes: ['setup_fee', 'contribution', 'auto_debit'],
}

interface ConfigContextValue {
  config: AppConfig
  loading: boolean
  error: string | null
  refreshConfig: () => Promise<void>
}

const ConfigContext = createContext<ConfigContextValue | undefined>(undefined)

export const ConfigProvider = ({ children }: { children: ReactNode }) => {
  const [config, setConfig] = useState<AppConfig>(fallbackConfig)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refreshConfig = async () => {
    try {
      const next = await api.getAppConfig()
      setConfig({
        ...fallbackConfig,
        ...next,
        paystackPublicKey: next.paystackPublicKey ?? next.publicKey ?? null,
      })
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load app config')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshConfig()
  }, [])

  return (
    <ConfigContext.Provider value={{ config, loading, error, refreshConfig }}>
      {children}
    </ConfigContext.Provider>
  )
}

export const useConfig = () => {
  const ctx = useContext(ConfigContext)
  if (!ctx) throw new Error('useConfig must be used within ConfigProvider')
  return ctx
}
