import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'

const baseUrl = import.meta.env.BASE_URL
const links = [
  { href: '', label: 'Inicio', key: 'inicio' },
  { href: 'mapa', label: 'Explorar mapa', key: 'mapa' },
  { href: 'guia', label: 'Guía de uso', key: 'guia' },
  { href: 'investigacion', label: 'Investigación', key: 'investigacion' },
]

export function Brand({ inverse = false }) {
  return <a className={`px-brand${inverse ? ' px-brand-inverse' : ''}`} href={baseUrl} aria-label="PuntOax, inicio">
    <span className="px-brand-mark"><Icon name="location" size={24} /></span>
    <span><strong>Punt<span>Oax</span><i aria-hidden="true">✳</i></strong><small>Cerca de ti. En Oaxaca.</small></span>
  </a>
}

export default function Header({ active }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const current = active || window.location.pathname.replace(baseUrl, '').split('/')[0] || 'inicio'

  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        document.getElementById('px-menu-toggle')?.focus()
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  return <header className="px-header">
    <div className="px-header-inner">
      <Brand />
      <div className="px-header-actions">
        <ThemeSwitcher />
        <button id="px-menu-toggle" className="px-menu-toggle" type="button" aria-label={menuOpen ? 'Cerrar navegación' : 'Abrir navegación'} aria-expanded={menuOpen} aria-controls="px-primary-nav" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
      </div>
      <nav id="px-primary-nav" className={`px-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Navegación principal">
        {links.map((link) => <a key={link.key} href={`${baseUrl}${link.href}`} aria-current={current === link.key ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{link.label}</a>)}
        {current !== 'admin' && <button className="px-nav-assistant" type="button" onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event('puntoax:open-assistant')) }}><Icon name="sparkles" size={17} /> Asistente PuntOax</button>}
      </nav>
    </div>
  </header>
}
