import { useEffect, useEffectEvent } from 'react'
import { BASE } from './config'

export function useNotifications(refresh) {
  const update = useEffectEvent(refresh)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function subscribe() {
      const token = localStorage.getItem('token')
      if (!token || controller.signal.aborted) return
      try {
        const res = await fetch(BASE + '/api/auth/notifications/wait', {
          headers: { Authorization: 'Bearer ' + token }, signal: controller.signal
        })
        if (res.status === 401) return
        if (!res.ok) throw new Error('Notification connection unavailable')
        if (!controller.signal.aborted) {
          subscribe()
          update()
        }
      } catch {
        if (!controller.signal.aborted) timer = setTimeout(subscribe, 5000)
      }
    }
    subscribe()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [])
}
