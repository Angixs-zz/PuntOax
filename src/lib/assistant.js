import { horarioLabel, safeSourceUrl } from './directory.js'
import { buildUrgentReply } from './urgent.js'
export { safeSourceUrl } from './directory.js'

export const MAX_MESSAGE_LENGTH = 600
export const MAX_HISTORY = 8
export const CATALOG_NOTICE = 'Datos del directorio. Confirma horarios, requisitos y disponibilidad con la institución antes de acudir.'
export const MEDICAL_NOTICE = 'Puedo ayudarte a encontrar servicios del directorio. No interpreto síntomas o resultados ni indico tratamientos. Para una consulta de salud, habla con personal de salud. Si pudo haber una exposición al VIH en las últimas 72 horas, acude cuanto antes a urgencias y pregunta por la PEP.'

export const ASSISTANT_SUGGESTIONS = [
  'Busco pruebas gratuitas',
  'Puntos en la Costa',
  '¿Qué necesito llevar?',
]

export function normalizeAssistantText(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function isMedicalRequest(message) {
  return /\b(sintomas?|diagnostic\w*|tratamiento|dosis|medicamento\w*|contagie|contagiado|infectado|curarme|curar|tengo vih|tengo sifilis|tengo hepatitis|resultado (positivo|reactivo|negativo)|me duele|me salio|riesgo de contagio|que (debo )?tomar|profilaxis|pep|prep)\b/.test(normalizeAssistantText(message))
}

export function verificationStatus(value, now = new Date()) {
  const normalized = normalizeAssistantText(value)
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  const spanish = normalized.match(/^([a-z]+) de (\d{4})$/)
  const iso = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const date = spanish && months.includes(spanish[1])
    ? new Date(Date.UTC(Number(spanish[2]), months.indexOf(spanish[1]), 1))
    : iso ? new Date(`${normalized}T00:00:00Z`) : null
  if (!date || !Number.isFinite(date.getTime()) || date > now) return 'unknown'
  return now.getTime() - date.getTime() > 90 * 86400000 ? 'stale' : 'recorded'
}

export function sourceForPoint(point, now = new Date()) {
  return {
    id: String(point.id),
    name: point.nombre,
    municipality: point.municipio,
    href: `/mapa?punto=${encodeURIComponent(point.id)}`,
    sourceUrl: safeSourceUrl(point.fuenteRevision || point.fuenteOperativa || point.enlaceReferencia || point.enlace_referencia),
    verification: point.fechaRevision || point.fechaVerificacion || '',
    verificationStatus: point.estadoRevision === 'desactualizado' ? 'stale' : verificationStatus(point.fechaRevision || point.fechaVerificacion, now),
  }
}

const stopWords = new Set('a al algo algun alguna algunos alguna busca buscar busco como con costo de del donde el en es este estar gratuita gratuitas gratuito gratuitos gratis hay la las lo los me mi necesito para por prueba pruebas puntos punto quiero que se servicio servicios sin son tengo un una unos y'.split(' '))

export function searchCatalog(message, points = []) {
  const query = normalizeAssistantText(message)
  const wantsFree = /\b(gratis|gratuit\w*|sin costo)\b/.test(query)
  const regions = [...new Set(points.map(point => point.region).filter(Boolean))]
  const requestedRegion = regions.find(region => query.includes(normalizeAssistantText(region)))
    || regions.find(region => normalizeAssistantText(region) === 'oaxaca y zona metropolitana' && /\b(capital|zona metropolitana)\b/.test(query))
  const terms = query.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(term => term.length > 2 && !stopWords.has(term))
  const candidates = points.filter(point => (!wantsFree || point.costo === 'gratuito') && (!requestedRegion || point.region === requestedRegion))
  const scored = candidates.map(point => {
    const name = normalizeAssistantText(`${point.nombre} ${point.municipio} ${point.institucion || ''}`)
    const searchable = normalizeAssistantText(`${name} ${point.region} ${(point.pruebas || []).join(' ')} ${(point.servicios || []).join(' ')} ${point.direccion || ''}`)
    const score = terms.reduce((sum, term) => sum + (name.includes(term) ? 3 : searchable.includes(term) ? 1 : 0), 0)
    return { point, score }
  })
  return scored.filter(item => !terms.length || item.score > 0)
    .sort((a, b) => b.score - a.score || a.point.nombre.localeCompare(b.point.nombre, 'es'))
    .map(item => item.point)
}

export function buildCatalogReply(kind, selectedPoints = [], { mode = 'local', total = selectedPoints.length, now = new Date() } = {}) {
  const points = selectedPoints.slice(0, 4)
  const sources = points.map(point => sourceForPoint(point, now))
  const shared = { mode, sources: [], text: '', notice: CATALOG_NOTICE }
  if (kind === 'medical') return { ...shared, text: MEDICAL_NOTICE }
  if (kind === 'distance') return { ...shared, text: 'En el directorio, pulsa “Usar mi ubicación” para ordenar los puntos por distancia aproximada. El asistente no recibe tu ubicación y no calcula trayectos.', navigation: 'mapa' }
  if (kind === 'navigation') return { ...shared, text: 'Abre el directorio para buscar por municipio, filtrar por región y servicios gratuitos, consultar el mapa o guardar puntos para después.', navigation: 'mapa' }
  if (kind === 'clarify') return { ...shared, text: 'Dime un municipio o una región de Oaxaca y te ayudo a encontrar puntos. También puedes pedir servicios gratuitos o consultar los requisitos de una institución.' }
  if (!points.length) return { ...shared, text: 'No encontré coincidencias en este catálogo. Prueba con el nombre de un municipio o región, o revisa todos los puntos en el mapa. Que no aparezca aquí no significa que no haya servicios.', navigation: 'mapa' }
  const lines = points.map(point => {
    if (kind === 'requirements') return `${point.nombre}: ${point.restricciones || point.requisitos || 'requisitos no registrados; consúltalos con la institución.'}`
    if (kind === 'hours') return `${point.nombre}: horario registrado: ${point.horario ? horarioLabel(point) : 'no disponible'}. No confirma que esté abierto ahora.`
    if (kind === 'contact') return [`${point.nombre}: ${point.telefono ? `teléfono registrado: ${point.telefono}.` : 'no tenemos un teléfono registrado.'}`, point.direccion || '', ...(point.tipo === 'movil' ? ['Ubicación registrada para un servicio móvil. Confirma dónde estará.'] : []), ...(point.coordenadaAproximada ? ['Ubicación aproximada o sin verificar · confirma la dirección'] : [])].filter(Boolean).join(' ')
    return `${point.nombre} · ${point.municipio}${point.costo === 'gratuito' ? ' · registrado como gratuito' : ''}.`
  })
  return { ...shared, sources, text: `${total > 4 ? `Encontré ${total} puntos; te muestro cuatro.\n\n` : 'Puedes consultar estas opciones:\n\n'}${lines.join('\n\n')}` }
}

export function getLocalReply(message, points = [], options = {}) {
  const urgent = buildUrgentReply(message)
  if (urgent) return urgent
  const query = normalizeAssistantText(message)
  if (isMedicalRequest(message)) return buildCatalogReply('medical', [], options)
  if (/\b(cerca|cercano|distancia|llegar|ubicacion)\b/.test(query)) return buildCatalogReply('distance', [], options)
  if (/\b(navegar|favoritos|guardar|mapa|filtros)\b/.test(query)) return buildCatalogReply('navigation', [], options)
  if (/^(hola|buenas|ayuda|gracias)[!?.\s]*$/.test(query)) return buildCatalogReply('clarify', [], options)
  let kind = /\b(requisit\w*|llevar|document\w*|cita|curp)\b/.test(query) ? 'requirements'
    : /\b(horario\w*|abiert\w*|ahora|hoy|cuando)\b/.test(query) ? 'hours'
      : /\b(telefono|llamar|contacto|direccion)\b/.test(query) ? 'contact' : 'results'
  if (kind === 'results' && ['requirements', 'hours', 'contact'].includes(options.pendingKind)) {
    const namesPlace = points.some(point => [point.nombre, point.municipio, point.institucion, point.region]
      .some(value => value && query.length >= 2 && normalizeAssistantText(value).includes(query)))
    if (namesPlace) kind = options.pendingKind
  }
  let target = query
  if (['requirements', 'hours', 'contact'].includes(kind)) {
    target = query.replace(/\b(que|cual|cuales|y|los?|las?|el|su|sus|necesito|necesita|se|tener|tiene|es|son|de|del|en|para|ah[ií]|ese|esa|este|esa|centro|me|un|una|a|hay|requisit\w*|llevar|document\w*|cita|curp|horario\w*|abiert\w*|ahora|hoy|cuando|telefono|llamar|contacto|direccion)\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    if (!target) {
      const previous = points.filter(point => options.previousIds?.includes(String(point.id)))
      if (previous.length === 1) return buildCatalogReply(kind, previous, options)
      const clarification = buildCatalogReply('clarify', [], options)
      const prompt = previous.length ? `¿Cuál de estos centros quieres consultar: ${previous.map(p => p.nombre).join('; ')}?` : '¿Qué centro o municipio quieres consultar?'
      return { ...clarification, pendingKind: kind, text: `${kind === 'requirements' ? 'Antes de ir, confirma con el centro si pide cita o algún documento. ' : ''}${prompt}` }
    }
  }
  const matches = searchCatalog(target, points)
  return buildCatalogReply(kind, matches, { ...options, total: matches.length })
}

export async function requestAssistant(message, history, { signal, endpoint = '/api/chat', fetchImpl = fetch } = {}) {
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    signal,
    body: JSON.stringify({ message, history: history.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, content: text.slice(0, MAX_MESSAGE_LENGTH) })), aiConsent: true }),
  })
  let data
  try { data = await response.json() } catch { data = null }
  if (!response.ok || !data || typeof data.text !== 'string' || !Array.isArray(data.sources)) {
    const error = new Error(data?.error || 'No pudimos conectar con la IA. Puedes seguir usando la guía local.')
    error.status = response.status
    throw error
  }
  return data
}
