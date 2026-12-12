import { useId, useSyncExternalStore } from 'react'
import Icon from './Icon.jsx'

const modes = [
  { value: 'light', label: 'Claro', icon: 'sun' },
  { value: 'dark', label: 'Oscuro', icon: 'moon' },
  { value: 'system', label: 'Automático', icon: 'monitor' },
]

export default function ThemeSwitcher() {
  const groupName = useId()
  const appearance = window.PuntOaxAppearance
  const { preference, notice } = useSyncExternalStore(appearance.subscribe, appearance.getSnapshot)
  return (
    <>
      <div className="theme-picker" role="radiogroup" aria-label="Apariencia">
        {modes.map(({ value, label, icon }) => (
          <label className="theme-option" key={value} title={label}>
            <input type="radio" name={groupName} value={value} aria-label={label}
              checked={preference === value} onChange={() => appearance.setPreference(value)} />
            <span><Icon name={icon} size={18} /></span>
          </label>
        ))}
      </div>
      {notice && (
        <span className="theme-notice" role="status">
          {notice}
        </span>
      )}
    </>
  )
}
