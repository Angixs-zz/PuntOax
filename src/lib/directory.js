export const normalize = (text = '') => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export const defaultFilters = { query: '', region: 'Todos', sector: 'Todos', access: 'Todos', sort: 'nombre', favoritesOnly: false }
export function safeSourceUrl(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch { return null }
}
export function readFilters(search) {
  const params = new URLSearchParams(search)
  return {
    query: (params.get('q') || '').slice(0, 200), region: params.get('region') || 'Todos',
    sector: ['publico', 'comunitario', 'sin_clasificar'].includes(params.get('sector')) ? params.get('sector') : 'Todos',
    access: ['gratuito', 'con_requisitos'].includes(params.get('acceso')) ? params.get('acceso') : 'Todos',
    sort: 'nombre', favoritesOnly: params.get('favoritos') === '1',
  }
}
export function filtersToParams(filters, pointId) {
  const params = new URLSearchParams()
  if (filters.query.trim()) params.set('q', filters.query.trim())
  if (filters.region !== 'Todos') params.set('region', filters.region)
  if (filters.sector !== 'Todos') params.set('sector', filters.sector)
  if (filters.access !== 'Todos') params.set('acceso', filters.access)
  if (filters.favoritesOnly) params.set('favoritos', '1')
  if (pointId != null) params.set('punto', String(pointId))
  return params
}
export function horarioLabel(point) {
  return point.horario ? `${point.horario} · vigencia por confirmar` : 'Horario por confirmar'
}
export function pruebasLabel(point) {
  return point.pruebas?.length ? `${point.pruebas.join(', ')} · registradas en el catálogo, disponibilidad por confirmar` : 'Por confirmar con el centro'
}
export function serviciosLabel(point) {
  return point.servicios?.length ? `${point.servicios.join('. ')} · registrados en el catálogo, pendientes de verificar` : 'Por confirmar'
}
export function hasCoordinates(point) {
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180
}
export function ubicacionLabel(point) {
  const base = !hasCoordinates(point) ? 'Por confirmar' : point.tipo === 'movil' ? 'Ubicación registrada de servicio móvil' : 'Pin registrado'
  return [base, ...(point.tipo === 'movil' ? ['confirma su ubicación operativa'] : []), ...(point.coordenadaAproximada ? ['aproximada o sin verificar'] : [])].join(' · ')
}
export function filterPoints(points, filters, favorites = []) {
  const tokens = normalize(filters.query).split(/\s+/).filter(Boolean)
  return points.filter((point) => {
    const searchable = normalize([point.nombre, point.institucion, point.municipio, point.direccion, point.region, ...(point.pruebas || []), ...(point.servicios || [])].join(' '))
    return tokens.every((token) => searchable.includes(token))
      && (filters.region === 'Todos' || point.region === filters.region)
      && (filters.sector === 'Todos' || (filters.sector === 'sin_clasificar' ? !point.sector : point.sector === filters.sector))
      && (filters.access === 'Todos' || (filters.access === 'gratuito' ? point.costo === 'gratuito' : Boolean(point.requisitos || point.restricciones)))
      && (!filters.favoritesOnly || favorites.includes(point.id))
  }).sort((a, b) => {
    if (filters.sort === 'distancia') {
      const diff = (a.distance ?? Infinity) - (b.distance ?? Infinity)
      if (diff && Number.isFinite(diff)) return diff
      if (a.distance == null && b.distance != null) return 1
      if (b.distance == null && a.distance != null) return -1
    }
    return a.nombre.localeCompare(b.nombre, 'es')
  })
}
export function directionsUrl(point) {
  const destination = `${point.lat},${point.lng}`
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}
export function pointUrl(pointId) {
  return `${window.location.origin}${import.meta.env.BASE_URL}mapa?punto=${encodeURIComponent(pointId)}`
}
