import { useCallback, useEffect, useRef } from 'react'

const MARK = 'levelUpOverlay'

/**
 * Lets the browser/OS back gesture close a full-screen overlay instead of
 * leaving the app. Opening pushes one same-URL history entry; going back off
 * it calls onClose. The returned close() is for the overlay's own ✕: it goes
 * back through history too, so no dead entries pile up.
 *
 * Push only when the current entry isn't already ours, and never call
 * history.back() from an effect cleanup: StrictMode re-runs effects, and an
 * async back() racing a re-push would close the overlay as it opens.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    if (!open) return
    if (!history.state?.[MARK]) history.pushState({ ...(history.state ?? {}), [MARK]: true }, '', window.location.href)
    const onPop = () => {
      if (!history.state?.[MARK]) onCloseRef.current()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [open])

  return useCallback(() => {
    if (history.state?.[MARK]) history.back()
    else onCloseRef.current()
  }, [])
}
