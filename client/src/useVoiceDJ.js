import { useCallback, useEffect, useRef, useState } from 'react'

export function useVoiceDJ(enabled) {
  const [toast, setToast] = useState({ visible: false, message: '' })
  const previousArtist = useRef('')
  const speechTimer = useRef(null)
  const utterance = useRef(null)
  const voicesRef = useRef([])
  const timerRef = useRef(null)

  const cancel = useCallback(() => {
    clearTimeout(speechTimer.current)
    clearTimeout(timerRef.current)
    if (!utterance.current) return
    utterance.current.onend = null
    utterance.current.onerror = null
    utterance.current = null
    window.speechSynthesis?.cancel()
  }, [])

  const stop = useCallback(() => {
    cancel()
    setToast((t) => (t.visible ? { visible: false, message: '' } : t))
  }, [cancel])

  // Only subscribe to the browser speech service after opt-in.
  useEffect(() => {
    if (!enabled || !window.speechSynthesis) return

    function loadVoices() {
      const v = window.speechSynthesis.getVoices()
      if (v.length) {
        voicesRef.current = v
      }
    }

    // Try immediately (Firefox returns them sync)
    loadVoices()

    // Chrome fires onvoiceschanged async — capture then
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices)
      cancel()
    }
  }, [enabled, cancel])

  const speak = useCallback(
    (song) => {
      if (!enabled) return
      if (!window.speechSynthesis) return

      // Cancel any previous utterance + pending hide timer
      cancel()

      const artist = song.artist?.username
      const line =
        artist && artist === previousArtist.current
          ? `Another one from ${artist}. This is ${song.title}.`
          : artist
            ? `Up next, ${song.title} by ${artist}.`
            : `Up next, ${song.title}.`
      previousArtist.current = artist
      clearTimeout(speechTimer.current)

      // Show toast immediately so the user sees it even before speech starts
      setToast({ visible: true, message: line })

      const utter = new SpeechSynthesisUtterance(line)
      utterance.current = utter
      utter.rate = 0.92
      utter.pitch = 1.05
      utter.volume = 0.85
      utter.lang = 'en-US'

      // Pick a natural-sounding voice if available
      const preferred = voicesRef.current.find((v) =>
        /samantha|daniel|karen|moira|alex|google us|zira/i.test(v.name),
      )
      if (preferred) utter.voice = preferred

      // Estimate speech duration: ~120 words/min at rate 0.92
      // chars ÷ 5 = words, words ÷ (120 * 0.92) * 60000 ms
      const estimatedMs = Math.max(2000, (line.length / 5 / (120 * utter.rate)) * 60000)

      function hideToast() {
        setToast((t) => ({ ...t, visible: false }))
      }

      // Primary: onend event
      utter.onerror = hideToast
      utter.onend = () => {
        if (timerRef.current) clearTimeout(timerRef.current)
        // Small delay so toast lingers a beat after speech ends
        timerRef.current = setTimeout(hideToast, 800)
      }

      // Fallback: Chrome sometimes never fires onend — use estimated duration
      timerRef.current = setTimeout(() => {
        hideToast()
      }, estimatedMs + 1200)

      // Slight delay before speaking so audio player has a moment to start
      speechTimer.current = setTimeout(() => {
        window.speechSynthesis.speak(utter)
      }, 300)
    },
    [enabled, cancel],
  )

  return { speak, stop, toast }
}
