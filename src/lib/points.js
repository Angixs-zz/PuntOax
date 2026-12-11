import { hasConnectionSettings, supabase } from './supabase.js'
import { getReferencePoints, isPublicDirectoryPoint, toAppPoint } from './pointModel.js'
export { toAppPoint, toDatabasePoint } from './pointModel.js'

export async function getPoints() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.from('puntos').select('*').order('nombre').abortSignal(AbortSignal.timeout(12000))
  if (error) throw error
  return (data || []).map(toAppPoint)
}

export { getReferencePoints }

// Only fixed counters, scoped to this page. Never include queries, errors or IDs.
const counts = { live: 0, fallback_error: 0, fallback_configuration: 0, reference_only: 0 }
function recordLoad(result) {
  counts[result]++
  if (result.startsWith('fallback')) console.warn('PuntOax: directorio', result, counts[result])
  window.dispatchEvent(new CustomEvent('puntoax:directory-load', { detail: { result, count: counts[result] } }))
  if (import.meta.env.VITE_DIRECTORY_METRICS === '1') {
    void fetch(`${import.meta.env.BASE_URL}api/directory-metric`, {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'X-Puntoax-Directory': result }, keepalive: true,
    }).catch(() => {}) // Diagnostics must not prevent access to the fallback.
  }
}

export async function getPublicPoints() {
  let result = hasConnectionSettings ? 'fallback_configuration' : 'reference_only'
  if (supabase) {
    try {
      const points = (await getPoints()).filter(isPublicDirectoryPoint)
      recordLoad('live')
      return { points, source: 'live', notice: '' }
    } catch { result = 'fallback_error' }
  }
  recordLoad(result)
  return {
    points: getReferencePoints(), source: 'reference',
    notice: `Estás consultando una copia de referencia del directorio. ${result === 'reference_only' ? 'Este sitio utiliza el catálogo local' : 'No se pudo consultar la base actual'}; confirma horarios, requisitos y disponibilidad con el centro antes de acudir.`,
  }
}
