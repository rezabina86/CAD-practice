import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Registers the service worker and shows a banner when a newer build is waiting.
 * Prompt mode: the update only applies when tapped, so it never interrupts a mock exam.
 * The installed app checks on launch, when it comes back to the foreground, and hourly.
 */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => {
        if (navigator.onLine) void reg.update().catch(() => {})
      }
      setInterval(check, 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })

  // On a first visit no worker controls the page yet, so the new one never takes over and
  // updateServiceWorker() would not reload: reload ourselves.
  const refresh = () =>
    void updateServiceWorker(true).then(() => {
      if (!navigator.serviceWorker.controller) location.reload()
    })

  if (!needRefresh) return null
  return (
    <button className="update-banner" onClick={refresh}>
      Update available — tap to refresh
    </button>
  )
}
