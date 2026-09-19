const GOOGLE_MAPS_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'www.google.com', 'google.com', 'maps.google.com'])

export function isValidCoordinates(lat, lng) {
  return typeof lat === 'number' && typeof lng === 'number'
    && Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

export function validateGoogleMapsUrl(value) {
  let url
  try { url = new URL(value) } catch { throw new Error('Pega un enlace completo de Google Maps.') }
  const validPath = url.hostname === 'maps.app.goo.gl' || url.hostname === 'maps.google.com'
    || /^\/maps(?:\/|$)/.test(url.pathname)
  if (url.protocol !== 'https:' || url.port || url.username || url.password
      || !GOOGLE_MAPS_HOSTS.has(url.hostname) || !validPath) {
    throw new Error('Usa un enlace HTTPS de Google Maps sin credenciales ni puertos especiales.')
  }
  return url
}

export function parseGoogleMapsCoordinates(value) {
  let url
  try { url = validateGoogleMapsUrl(value) } catch { return null }
  // Route links may contain several points; never choose an origin as the service location.
  if (/^\/maps\/dir(?:\/|$)/.test(url.pathname)) return null
  let decoded = url.toString()
  try { decoded = decodeURIComponent(decoded.replace(/\+/g, ' ')) } catch { /* Preserve malformed escapes. */ }
  const patterns = [
    { pattern: /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)(?=[!/?&#]|$)/, source: 'place' },
    { pattern: /[?&](?:query|q)=(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)(?=&|$)/, source: 'query' },
    { pattern: /\/search\/(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)(?=[/?#]|$)/, source: 'query' },
    { pattern: /\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?=[,/?#]|$)/, source: 'viewport' },
  ]
  for (const { pattern, source } of patterns) {
    const match = decoded.match(pattern)
    if (!match) continue
    const lat = Number(match[1])
    const lng = Number(match[2])
    if (!isValidCoordinates(lat, lng)) return null
    return { lat, lng, approximate: source === 'viewport', source }
  }
  return null
}

export async function resolveGoogleMapsLink(value) {
  const url = validateGoogleMapsUrl(value)
  if (/^\/maps\/dir(?:\/|$)/.test(url.pathname)) {
    throw new Error('Comparte el enlace de un lugar o un pin; una ruta puede contener varias ubicaciones.')
  }
  const localCoordinates = parseGoogleMapsCoordinates(url.toString())
  if (localCoordinates) return localCoordinates
  if (url.hostname !== 'maps.app.goo.gl' && url.hostname !== 'goo.gl') {
    throw new Error('El enlace no contiene un pin válido. Comparte la ubicación exacta o ajústala en el mapa.')
  }
  const { supabase } = await import('./supabase.js')
  if (!supabase) throw new Error('La conexión para resolver enlaces cortos no está configurada. Usa un enlace completo o el mapa.')
  const { data, error } = await supabase.functions.invoke('resolve-map-link', { body: { url: url.toString() } })
  if (error) throw new Error('No se pudo resolver el enlace corto. Usa un enlace completo o inténtalo nuevamente.')
  if (!isValidCoordinates(data?.lat, data?.lng)) throw new Error('Google Maps no devolvió coordenadas válidas para este enlace.')
  return { lat: data.lat, lng: data.lng, approximate: data.approximate !== false, source: data.source || 'unknown' }
}

export async function geocodeAddress(address) {
  if (typeof address !== 'string' || !address.trim()) throw new Error('Escribe una dirección antes de buscar.')
  const query = address.toLowerCase().includes('oaxaca') ? address : `${address}, Oaxaca, México`
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.search = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1', countrycodes: 'mx' })
  const response = await fetch(url, { headers: { 'Accept-Language': 'es' }, signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('El servicio de búsqueda de direcciones no está disponible.')
  const [result] = await response.json()
  const lat = typeof result?.lat === 'string' && result.lat.trim() ? Number(result.lat) : result?.lat
  const lng = typeof result?.lon === 'string' && result.lon.trim() ? Number(result.lon) : result?.lon
  if (!isValidCoordinates(lat, lng)) {
    throw new Error('No se encontró una ubicación válida. Puedes marcarla manualmente en el mapa.')
  }
  return { lat, lng, displayName: result.display_name, approximate: true }
}
