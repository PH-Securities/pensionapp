import { useState } from 'react'
import { useConfig } from '../../context/ConfigContext'
import { daysUntilDebit, useAppState } from '../../context/AppStateContext'
import { api, paymentSession } from '../../services/api'
import { openPaystackCheckout } from '../../services/paystackCheckout'

export const AutoDebitCard = () => {
  const { user, addContribution, linkAccount, accountSummary, refreshSession } = useAppState()
  const { config } = useConfig()
  const [activeModal, setActiveModal] = useState<'momo' | 'bank' | null>(null)
  const [accountName, setAccountName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState('')
  const [payInfo, setPayInfo] = useState('')
  if (!user) return null

  const nextDebit = accountSummary?.nextDebitAmount ?? user.minimumContribution
  const dueDay = accountSummary?.dueDay ?? user.dueDay
  const days = daysUntilDebit(dueDay)
  const paymentReady = config.paymentSystemReady
  const setupFeeRequired = Boolean(user.setupFeeRequired) || (paymentReady && user.setupFeePaid === false)
  const currency = accountSummary?.currency || config.currency
  const amountLabel = `${currency} ${Number(nextDebit).toFixed(2)}`
  const setupFeeLabel = `${currency} ${Number(config.setupFeeGhs).toFixed(2)}`

  const openModal = (channel: 'momo' | 'bank') => {
    setActiveModal(channel)
    setAccountName('')
    setAccountNumber('')
  }

  const closeModal = () => {
    setActiveModal(null)
  }

  const handleSaveAccount = async () => {
    if (!activeModal) return
    await linkAccount(activeModal, true)
    closeModal()
  }

  const handleSetupFee = async () => {
    setPayError('')
    setPayInfo('')

    if (!paymentReady) {
      setPayError('MoMo/bank checkout is not configured on the server yet.')
      return
    }

    setPaying(true)
    try {
      const init = await api.initializePayment({
        email: user.email,
        purpose: 'setup_fee',
        amountGhs: config.setupFeeGhs,
      })
      const publicKey = init.publicKey || config.paystackPublicKey
      if (!publicKey) throw new Error('MoMo/bank checkout is not configured on the server yet.')

      paymentSession.setReturnTo('/dashboard')
      const checkout = await openPaystackCheckout({
        publicKey,
        email: user.email,
        amountGhs: init.amountGhs,
        reference: init.reference,
        currency: init.currency || currency,
        accessCode: init.accessCode,
      })
      await api.verifyPayment(checkout.reference, {
        expectPurpose: 'setup_fee',
        expectAmountGhs: config.setupFeeGhs,
      })
      await refreshSession()
      setPayInfo(`Setup fee of ${setupFeeLabel} confirmed.`)
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Setup fee payment failed')
    } finally {
      setPaying(false)
    }
  }

  const handleTopUp = async () => {
    setPayError('')
    setPayInfo('')

    if (!paymentReady) {
      setPayError('MoMo/bank checkout is not configured on the server yet.')
      return
    }
    if (setupFeeRequired) {
      setPayError('Pay the account setup fee before making contributions.')
      return
    }

    setPaying(true)
    try {
      const init = await api.initializePayment({
        email: user.email,
        purpose: 'contribution',
        amountGhs: nextDebit,
        metadata: { userId: user.id },
      })
      const publicKey = init.publicKey || config.paystackPublicKey
      if (!publicKey) throw new Error('MoMo/bank checkout is not configured on the server yet.')

      paymentSession.setReturnTo('/dashboard')
      const checkout = await openPaystackCheckout({
        publicKey,
        email: user.email,
        amountGhs: init.amountGhs,
        reference: init.reference,
        currency: init.currency || currency,
        accessCode: init.accessCode,
      })
      await api.verifyPayment(checkout.reference, {
        expectPurpose: 'contribution',
        expectAmountGhs: nextDebit,
      })
      await addContribution(nextDebit, checkout.reference)
      setPayInfo(`Top-up of ${amountLabel} confirmed.`)
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Top-up failed')
    } finally {
      setPaying(false)
    }
  }

  return (
    <section className="panel auto-debit">
      <header className="panel-header">
        <div>
          <h3>Automatic debit</h3>
          <p>
            Funded from mobile money or bank • Next debit {amountLabel}
          </p>
        </div>
        <span className={`badge ${days <= 1 ? 'danger' : 'info'}`}>{days <= 0 ? 'Due today' : `${days} days`}</span>
      </header>

      <div className="debit-row">
        <div>
          <strong>{user.accountLinks.momo ? 'Mobile money' : 'Add mobile money'}</strong>
          <p>{user.accountLinks.momo ? 'Linked for auto debit' : 'Link MoMo for monthly deductions'}</p>
        </div>
        <button className="primary ghost" onClick={() => openModal('momo')}>
          {user.accountLinks.momo ? 'Switch account' : 'Link now'}
        </button>
      </div>

      <div className="debit-row">
        <div>
          <strong>{user.accountLinks.bank ? 'Bank account' : 'Add bank account'}</strong>
          <p>{user.accountLinks.bank ? 'Linked as backup funding source' : 'Optional backup funding source'}</p>
        </div>
        <button className="primary ghost" onClick={() => openModal('bank')}>
          {user.accountLinks.bank ? 'Update account' : 'Add account'}
        </button>
      </div>

      <footer className="panel-footer">
        {setupFeeRequired ? (
          <p>Finish account activation by paying the {setupFeeLabel} setup fee with mobile money or bank.</p>
        ) : (
          <p>Need to top up ahead of time? Pay {amountLabel} with mobile money or bank.</p>
        )}
        {payError && <p className="form-error">{payError}</p>}
        {payInfo && <p className="info-box">{payInfo}</p>}
        {setupFeeRequired ? (
          <button className="primary" onClick={handleSetupFee} disabled={paying || !paymentReady}>
            {paying ? 'Opening checkout…' : `Pay setup fee ${setupFeeLabel}`}
          </button>
        ) : (
          <button className="primary" onClick={handleTopUp} disabled={paying || !paymentReady}>
            {paying ? 'Opening checkout…' : `Top up ${amountLabel}`}
          </button>
        )}
        {!paymentReady && (
          <p className="info-box">
            Checkout is unavailable until MoMo/bank payments are configured on the server.
          </p>
        )}
      </footer>

      {activeModal && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <h3>{activeModal === 'momo' ? 'Link mobile money' : 'Link bank account'}</h3>
              <button type="button" className="link-btn" onClick={closeModal} aria-label="Close">
                ✕
              </button>
            </header>
            <div className="modal-body">
              <p className="modal-helper">
                Enter the details for your {activeModal === 'momo' ? 'mobile money wallet' : 'bank account'}.
              </p>
              <label className="modal-field">
                <span>{activeModal === 'momo' ? 'Wallet provider' : 'Bank name'}</span>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder={activeModal === 'momo' ? 'e.g. MTN MoMo' : 'e.g. Absa Bank'}
                />
              </label>
              <label className="modal-field">
                <span>{activeModal === 'momo' ? 'Wallet number' : 'Account number'}</span>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Enter account / wallet number"
                />
              </label>
            </div>
            <footer className="modal-actions">
              <button type="button" className="primary" onClick={handleSaveAccount}>
                Save and continue
              </button>
              <button type="button" className="link-btn" onClick={closeModal}>
                Cancel
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  )
}
