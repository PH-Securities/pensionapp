import { useAppState } from '../../context/AppStateContext'
import { useConfig } from '../../context/ConfigContext'

export const SummaryCards = () => {
  const { user, accountSummary } = useAppState()
  const { config } = useConfig()
  const currency = accountSummary?.currency || config.currency

  const balance = accountSummary?.currentBalance ?? user?.currentBalance ?? 0
  const totalContributed = accountSummary?.totalContributed ?? 0
  const totalInterest = accountSummary?.totalInterest ?? 0
  const totalFees = accountSummary?.totalFees ?? 0
  const monthlyPension = accountSummary?.projectedMonthlyPension ?? 0
  const lumpSum = accountSummary?.estimatedLumpSum ?? 0
  const minDebit = accountSummary?.minimumContribution ?? user?.minimumContribution ?? config.minimumContributionGhs
  const dueDay = accountSummary?.dueDay ?? user?.dueDay ?? config.defaultDueDay
  const retirementAge = accountSummary?.retirementAge ?? config.retirementAge

  const stats = [
    {
      label: 'Current balance',
      value: `${currency} ${Number(balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      helper: `Fees paid ${currency} ${Number(totalFees).toFixed(2)}`,
    },
    {
      label: 'Total contributed',
      value: `${currency} ${Number(totalContributed).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      helper: `Returns earned ${currency} ${Number(totalInterest).toFixed(2)}`,
    },
    {
      label: 'Projected monthly pension',
      value: `${currency} ${Number(monthlyPension).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      helper: `Via annuity at retirement (age ${retirementAge})`,
    },
    {
      label: 'Estimated lump sum',
      value: `${currency} ${Number(lumpSum).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      helper: 'Available at retirement (NPRA regulated)',
    },
    {
      label: 'Min monthly debit',
      value: `${currency} ${Number(minDebit).toFixed(2)}`,
      helper: `Next debit on the ${dueDay}th`,
    },
  ]

  return (
    <section className="summary-grid">
      {stats.map((stat) => (
        <article key={stat.label} className="summary-card">
          <p>{stat.label}</p>
          <strong>{stat.value}</strong>
          <small>{stat.helper}</small>
        </article>
      ))}
    </section>
  )
}
