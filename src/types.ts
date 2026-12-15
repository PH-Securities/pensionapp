export type AccountLink = 'momo' | 'bank'
export type PaymentMethod = 'momo' | 'bank'

export interface PaymentDetails {
  method: PaymentMethod
  momo?: {
    number: string
    network: string
    accountName: string
  }
  bank?: {
    bankName: string
    accountNumber: string
    accountName: string
    branchCode: string
  }
  setupFeePaid?: boolean
  setupFeeRequired?: boolean
  paystack?: {
    authorizationCode?: string
    channel?: string | null
    reference?: string
  }
}

export interface UserProfile {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string
  verified: boolean
  dateOfBirth?: string
  placeOfBirth?: string
  minimumContribution: number
  retirementAge: number
  nextOfKin: {
    name: string
    relationship: string
    phone: string
  }
  accountLinks: Record<AccountLink, boolean>
  paymentDetails?: PaymentDetails | null
  /** True once setup fee is settled (or payments are disabled). */
  setupFeePaid?: boolean
  /** True when Paystack is live and this member still owes the setup fee. */
  setupFeeRequired?: boolean
  dueDay: number
  referralCode: string
  joinedOn: string
  currentBalance?: number
}

export interface Contribution {
  id: string
  month: string
  amount: number
  interestEarned: number
  status: 'completed' | 'pending' | 'failed'
  paymentReference?: string
  createdAt?: string
}

export interface PaymentRecord {
  id: string
  userId?: string | null
  email: string
  purpose: 'setup_fee' | 'contribution' | 'auto_debit' | string
  amount: number
  currency: string
  reference: string
  status: string
  channel?: string | null
  paidAt?: string | null
  createdAt?: string
}

export interface AccountSummary {
  currency: string
  currentBalance: number
  minimumContribution: number
  nextDebitAmount: number
  dueDay: number
  retirementAge?: number
  totalContributed: number
  totalInterest: number
  totalFees: number
  estimatedLumpSum?: number
  projectedMonthlyPension?: number
  lumpSumRatio?: number
  annuityYears?: number
  payments: {
    totalPayments: number
    successfulPayments: number
    totalContributionsPaid: number
    totalSetupFeesPaid: number
    totalAutoDebitsPaid: number
    totalPaid: number
  }
}

export interface AppConfig {
  currency: string
  paymentSystemReady: boolean
  paystackPublicKey: string | null
  publicKey?: string | null
  setupFeeGhs: number
  minimumContributionGhs: number
  typicalStarterGhs: number
  retirementAge: number
  defaultDueDay: number
  contributionInterestRate: number
  lumpSumRatio: number
  annuityYears: number
  channels: string[]
  purposes: string[]
}

export interface Notification {
  id: string
  title: string
  body: string
  timestamp: string
  type: 'reminder' | 'payment' | 'info' | 'bonus'
}

export interface StatementEntry {
  id: string
  date: string
  description: string
  debit?: number
  credit?: number
  balance: number
  channel: 'momo' | 'bank' | 'system' | 'paystack' | string
  paymentReference?: string
  createdAt?: string
}

export interface ReminderSetting {
  id: string
  label: string
  timing: string
  active: boolean
}

export interface RegistrationPayload {
  firstName: string
  lastName: string
  phone: string
  email: string
  password: string
  dateOfBirth: string
  placeOfBirth: string
  minimumContribution: number
  retirementAge: number
  nextOfKin: {
    name: string
    relationship: string
    phone: string
  }
  accountLinks: {
    momo: boolean
    bank: boolean
  }
  paymentDetails?: PaymentDetails
  /** Optional payment reference when online checkout is enabled */
  paymentReference?: string
}
