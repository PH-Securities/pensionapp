import { useState } from 'react'
import { useConfig } from '../../context/ConfigContext'
import { daysUntilDebit, useAppState } from '../../context/AppStateContext'
import { api } from '../../services/api'
import { openPaystackCheckout } from '../../services/paystackCheckout'

export const AutoDebitCard = () => {
  const { user, addContribution, linkAccount, accountSummary } = useAppState()
  const { config } = useConfig()
  const [activeModal, setActiveModal] = useState<'momo' | 'bank' | null>(null)
  const [accountName, setAccountName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState('')
  if (!user) return null

  const nextDebit = accountSummary?.nextDebitAmount ?? user.minimumContribution
  const dueDay = accountSummary?.dueDay ?? user.dueDay
  const days = daysUntilDebit(dueDay)
  const paymentReady = config.paymentSystemReady
  const currency = accountSummary?.currency || config.currency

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

  const handleManualTopUp = async () => {
    setPayError('')
    const amount = nextDebit
    if (!paymentReady) {
      setPayError('Payments are not live yet. Contributions will only be recorded after Paystack is enabled.')
      return
    }

    setPaying(true)
    try {
      const init = await api.initializePayment({
        email: user.email,
        purpose: 'contribution',
        amountGhs: amount,
        metadata: { userId: user.id },
      })
      const publicKey = init.publicKey || config.paystackPublicKey
      if (!publicKey) throw new Error('Paystack public key is missing on the server config.')

      sessionStorage.setItem('pensionapp:paymentReturnTo', '/dashboard')
      const checkout = await openPaystackCheckout({
        publicKey,
        email: user.email,
        amountGhs: init.amountGhs,
        reference: init.reference,
        currency: init.currency || currency,
      })
      await api.verifyPayment(checkout.reference, {
        expectPurpose: 'contribution',
        expectAmountGhs: amount,
      })
      await addContribution(amount, checkout.reference)
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed')
    } finally {
      setPaying(false)
    }
  }

  const hasPaystackMandate = Boolean(user.paymentDetails?.paystack?.authorizationCode)

  return (
    <section className="panel auto-debit">
      <header className="panel-header">
        <div>
          <h3>Automatic debit</h3>
          <p>
            Linked to mobile money wallet • Next debit {currency} {Number(nextDebit).toFixed(2)}
          </p>
        </div>
        <span className={`badge ${days <= 1 ? 'danger' : 'info'}`}>{days <= 0 ? 'Due today' : `${days} days`}</span>
      </header>

      <div className="debit-row">
        <div>
          <strong>{user.accountLinks.momo ? 'MTN MoMo' : 'Add mobile money'}</strong>
          <p>{user.accountLinks.momo ? 'Auto debit active' : 'Required for seamless monthly deductions'}</p>
        </div>
        <button className="primary ghost" onClick={() => openModal('momo')}>
          {user.accountLinks.momo ? 'Switch account' : 'Link now'}
        </button>
      </div>

      <div className="debit-row">
        <div>
          <strong>{user.accountLinks.bank ? 'Absa Bank' : 'Add bank account'}</strong>
          <p>{user.accountLinks.bank ? 'Backup funding source' : 'Optional backup funding source'}</p>
        </div>
        <button className="primary ghost" onClick={() => openModal('bank')}>
          {user.accountLinks.bank ? 'Update mandate' : 'Add account'}
        </button>
      </div>

      <div className="debit-row">
        <div>
          <strong>Paystack mandate</strong>
          <p>
            {hasPaystackMandate
              ? 'Authorization saved for future auto-debits'
              : paymentReady
                ? 'Complete a contribution to save a reusable Paystack authorization'
                : 'Enable payments to collect Paystack authorizations for monthly debit'}
          </p>
        </div>
      </div>

      <footer className="panel-footer">
        <p>Need to top up ahead of time?</p>
        {payError && <p className="form-error">{payError}</p>}
        <button className="primary" onClick={handleManualTopUp} disabled={paying || !paymentReady}>
          {paying
            ? 'Opening Paystack…'
            : paymentReady
              ? 'Pay with Paystack'
              : 'Top-up available when payments go live'}
        </button>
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
                {paymentReady && ' Paystack will charge this channel once mandates are enabled.'}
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
