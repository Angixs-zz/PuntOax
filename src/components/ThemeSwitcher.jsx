import { useSyncExternalStore } from 'react'
import Icon from './Icon.jsx'

export default function ThemeSwitcher() {
  const appearance = window.PuntOaxAppearance
  const { preference, notice } = useSyncExternalStore(appearance.subscribe, appearance.getSnapshot)
  const names = { system: 'Automático', light: 'Claro', dark: 'Oscuro' }
  return (
    <>
      <label className="theme-picker" title={`Apariencia: ${names[preference]}`}>
        <span className="sr-only">Apariencia</span>
        <Icon name={{ system: 'monitor', light: 'sun', dark: 'moon' }[preference]} size={20} />
        <select value={preference} onChange={(event) => appearance.setPreference(event.target.value)}>
          <option value="system">Automático</option>
          <option value="light">Claro</option>
          <option value="dark">Oscuro</option>
        </select>
      </label>
      {notice && (
        <span className="theme-notice" role="status">
          {notice}
        </span>
      )}
    </>
  )
}
