import { useEffect, useState } from 'react'
const key = 'puntoax:favorites:v1'
function read() {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'number' && Number.isSafeInteger(id)).slice(0, 200))] : []
  } catch { return [] }
}
export default function useFavorites() {
  const [favorites, setFavorites] = useState(read)
  const [storageNotice, setStorageNotice] = useState('')
  useEffect(() => {
    const sync = (event) => { if (event.key === key || event.key === null) setFavorites(read()) }
    const clear = () => { setFavorites([]); try { localStorage.removeItem(key) } catch { /* Memory still clears. */ } }
    window.addEventListener('storage', sync)
    window.addEventListener('puntoax:clear-favorites', clear)
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('puntoax:clear-favorites', clear) }
  }, [])
  function toggleFavorite(id) {
    const next = favorites.includes(id) ? favorites.filter((value) => value !== id) : [...favorites, id]
    setFavorites(next)
    try { localStorage.setItem(key, JSON.stringify(next)); setStorageNotice('') }
    catch { setStorageNotice('Tu navegador no permite guardar favoritos. Los conservarás solo mientras esta página siga abierta.') }
  }
  return { favorites, toggleFavorite, storageNotice }
}
