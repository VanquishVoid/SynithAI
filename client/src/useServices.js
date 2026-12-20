import { useEffect, useState } from 'react'
import { BASE } from './config'

export default function useServices() {
  const [services, setServices] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch(BASE + '/api/services', { signal: controller.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(setServices)
      .catch(() => { if (!controller.signal.aborted) setServices({}) })
    return () => controller.abort()
  }, [])
  return services
}
