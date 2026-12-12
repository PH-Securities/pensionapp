import { useAppState } from '../../context/AppStateContext'
import { useConfig } from '../../context/ConfigContext'

export const ContributionTrend = () => {
  const { contributions, accountSummary } = useAppState()
  const { config } = useConfig()
  const currency = accountSummary?.currency || config.currency
  const recent = [...contributions].slice(0, 6).reverse()
  const maxAmount = Math.max(...recent.map((c) => c.amount), 0) || 1

  const handleDownloadCsv = () => {
    if (!contributions.length) return

    const header = ['Month', `Amount (${currency})`, 'Status']
    const rows = contributions.map((entry) => [
      entry.month,
      entry.amount.toFixed(2),
      entry.status,
    ])

    const csvContent = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'monthly-contributions.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <section className="panel">
      <header className="panel-header">
        <div>
          <h3>Contribution trend</h3>
          <p>{contributions.length ? 'Your recorded contributions' : 'No contributions yet'}</p>
        </div>
        <button className="link-btn" type="button" onClick={handleDownloadCsv} disabled={!contributions.length}>
          Download CSV
        </button>
      </header>

      {recent.length === 0 ? (
        <p className="info-box">When you make your first contribution, it will show up here.</p>
      ) : (
        <div className="trend-grid">
          {recent.map((entry) => (
            <div key={entry.id} className="trend-column">
              <div className="bar-wrapper" title={`${currency} ${entry.amount}`}>
                <span className={`status-dot ${entry.status}`} />
                <div className="bar-track">
                  <div className="bar" style={{ height: `${(entry.amount / maxAmount) * 100}%` }} />
                </div>
              </div>
              <strong>
                {currency} {entry.amount}
              </strong>
              <small>{entry.month}</small>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
