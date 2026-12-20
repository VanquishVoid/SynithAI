import { useCallback, useEffect, useState } from 'react'
import { BASE } from './config'

export default function useServices() {
  const [services, setServices] = useState(null)
  const refresh = useCallback(() => setServices(null), [])

  useEffect(() => {
    if (services !== null) return

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    let active = true
    fetch(BASE + '/api/services', { signal: controller.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => { if (active) setServices(data ?? {}) })
      .catch(() => { if (active) setServices({}) })
    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [services])

  return { services, refresh }
}
