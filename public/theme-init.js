// A small classic script runs before the app/CSS to avoid a light flash on reload.
;(() => {
  const key = 'puntoax:appearance:v1'
  const valid = (value) => ['system', 'light', 'dark'].includes(value)
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const listeners = new Set()
  let snapshot
  let notice = ''

  function readPreference() {
    try {
      const value = window.localStorage.getItem(key)
      return valid(value) ? value : 'system'
    } catch {
      return 'system'
    }
  }

  function apply(preference) {
    const resolved = preference === 'system' ? (system.matches ? 'dark' : 'light') : preference
    const root = document.documentElement
    root.dataset.theme = resolved
    root.style.colorScheme = resolved
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolved === 'dark' ? '#101b17' : '#faf8f3')
    if (
      snapshot?.preference === preference &&
      snapshot.resolved === resolved &&
      snapshot.notice === notice
    )
      return
    snapshot = Object.freeze({ preference, resolved, notice })
    for (const listener of listeners) listener()
  }

  apply(readPreference())
  system.addEventListener('change', () => apply(snapshot.preference))
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) apply(readPreference())
  })

  window.PuntOaxAppearance = Object.freeze({
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setPreference(preference) {
      if (!valid(preference)) return
      notice = ''
      try {
        window.localStorage.setItem(key, preference)
      } catch {
        notice = 'La apariencia cambió, pero este navegador no permite guardar tu preferencia.'
      }
      apply(preference)
    },
  })
})()
