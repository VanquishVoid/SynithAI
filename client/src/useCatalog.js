import { useEffect, useState } from 'react'
import { BASE } from './config'

export function useCatalog() {
  const [catalog, setCatalog] = useState({ songs: [], artists: [], message: 'Loading catalog…' })
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${BASE}/api/catalog`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error()
        return res.json()
      })
      .then(data => setCatalog({ ...data, message: '' }))
      .catch(() => {
        if (!controller.signal.aborted) setCatalog({ songs: [], artists: [], message: 'Catalog unavailable. Please try again later.' })
      })
    return () => controller.abort()
  }, [])
  return catalog
}
