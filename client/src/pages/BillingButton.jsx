import { useEffect } from 'react'
import useServices from '../useServices'

export default function BillingButton({ className, onClick, disabled, children }) {
  const { services, refresh } = useServices()
  const ready = services?.billing === true

  useEffect(() => {
    if (!services || ready) return

    // A tab can stay open while the local API restarts or billing is configured.
    const timer = setTimeout(refresh, services.billing === false ? 30000 : 5000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [services, ready, refresh])

  if (services === null) {
    return <button type="button" className={className} disabled>Checking billing…</button>
  }

  if (!ready) {
    return (
      <button type="button" className={className} onClick={refresh}>
        {services.billing === false ? 'Billing unavailable · Retry' : 'Retry billing check'}
      </button>
    )
  }

  return <button type="button" className={className} onClick={onClick} disabled={disabled}>{children}</button>
}
