import { supabase } from './supabase.js'
import initialPoints from '../data/puntos.json'
import recoveredMetadata from '../data/catalogoRecuperado.json'
import { toAppPoint } from './pointModel.js'
export { toAppPoint, toDatabasePoint } from './pointModel.js'

export async function getPoints() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.from('puntos').select('*').order('nombre').abortSignal(AbortSignal.timeout(12000))
  if (error) throw error
  return (data || []).map(toAppPoint)
}

export function getReferencePoints() {
  return initialPoints.map((point) => ({ ...toAppPoint(point), ...(recoveredMetadata[point.id] || {}) }))
}

export async function getPublicPoints() {
  if (supabase) {
    try {
      return { points: await getPoints(), source: 'live', notice: '' }
    } catch { /* Show the bundled reference with an explicit notice. */ }
  }
  return {
    points: getReferencePoints(), source: 'reference',
    notice: 'Estás consultando una copia de referencia del directorio. No se pudo consultar la base actual; confirma horarios, requisitos y disponibilidad con el centro antes de acudir.',
  }
}
