import { pointMetadataById } from '../data/pointMetadata.js'
import initialPoints from '../data/puntos.json' with { type: 'json' }
import recoveredMetadata from '../data/catalogoRecuperado.json' with { type: 'json' }
import editorialIdentities from '../data/identidadesEditoriales.json' with { type: 'json' }
import { normalize } from './directory.js'

const catalogFields = [
  'pruebas',
  'servicios',
  'costo',
  'costoLabel',
  'sector',
  'sectorLabel',
  'fuenteOperativa',
  'fechaVerificacion',
  'requisitos',
  'cita',
  'confidencial',
  'telefono',
  'telefonoUrl',
  'telefonoInstitucional',
  'telefonoInstitucionalUrl',
  'whatsapp',
  'whatsappUrl',
  'procedencia',
]

function catalogOf(point) {
  const catalog = {}
  for (const key of catalogFields) {
    const value = point[key]
    if (key === 'pruebas' || key === 'servicios') {
      if (!Array.isArray(value)) continue
      const items = value
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
      if (items.length) catalog[key] = items
    } else if (key === 'confidencial') {
      if (typeof value === 'boolean') catalog[key] = value
    } else if (typeof value === 'string' && value.trim()) catalog[key] = value.trim()
  }
  return catalog
}

export const reviewFields = [
  'direccion',
  'coordenadas',
  'horario',
  'pruebas',
  'servicios',
  'costo',
  'requisitos',
  'contacto',
]

function toBasePoint(point) {
  return {
    id: point.id,
    nombre: point.nombre || '',
    institucion: point.institucion || '',
    municipio: point.municipio || '',
    direccion: point.direccion || '',
    horario: point.horario || '',
    lat: point.lat == null ? null : Number(point.lat),
    lng: point.lng == null ? null : Number(point.lng),
    restricciones: point.restricciones || '',
    region: point.region || '',
    tipo: point.tipo,
    coordenadaAproximada: Boolean(point.coordenada_aproximada ?? point.coordenadaAproximada),
    enlaceReferencia: point.enlace_referencia || point.enlaceReferencia || '',
    estadoRevision: point.estado_revision || 'pendiente',
    fuenteRevision: point.fuente_revision || '',
    fechaRevision: point.fecha_revision || '',
    camposVerificados: point.campos_verificados || [],
    updatedAt: point.updated_at,
  }
}

// Editorial metadata enriches the record; live database fields remain authoritative.
export function toAppPoint(point) {
  const identity = editorialIdentities[point.id]
  const matches =
    identity &&
    normalize(point.nombre) === normalize(identity.nombre) &&
    normalize(point.municipio) === normalize(identity.municipio)
  return {
    ...(point.catalogo != null ? catalogOf(point.catalogo) : matches ? pointMetadataById[point.id] : {}),
    ...toBasePoint(point),
  }
}

// Exclude the retired listing by its identity, not its reusable numeric ID.
export function isPublicDirectoryPoint(point) {
  if (point.estadoRevision === 'retirado') return false
  if (
    normalize(point.nombre) === 'santa cruz xoxocotlan' &&
    normalize(point.direccion).startsWith('las 16 casas de salud,')
  )
    return false
  return !(
    normalize(point.nombre) === 'caravanas dif estatal' &&
    normalize(point.institucion) === 'dif estatal oaxaca'
  )
}

// Reference copy: recovered records carry assert-only metadata from the recovered
// catalog and replace (not overlay) the editorial layer; other records keep it.
export function composeReferencePoints(records, recoveredById) {
  return records.map((point) => {
    const recovered = recoveredById[point.id]
    if (recovered) return { ...toBasePoint(point), ...recovered, procedencia: 'Catálogo ITS recuperado' }
    return { ...toAppPoint(point), procedencia: 'Directorio editorial PuntOax' }
  })
}

export function getReferencePoints() {
  return composeReferencePoints(initialPoints, recoveredMetadata)
}

export function toDatabasePoint(point) {
  const optionalText = (value) => String(value ?? '').trim() || null
  return {
    nombre: String(point.nombre ?? '').trim(),
    institucion: optionalText(point.institucion),
    municipio: String(point.municipio ?? '').trim(),
    direccion: String(point.direccion ?? '').trim(),
    horario: optionalText(point.horario),
    lat: Number(point.lat),
    lng: Number(point.lng),
    restricciones: optionalText(point.restricciones),
    region: point.region,
    tipo: point.tipo,
    coordenada_aproximada: Boolean(point.coordenadaAproximada),
    enlace_referencia: optionalText(point.enlaceReferencia),
    catalogo: catalogOf(point),
    estado_revision: point.estadoRevision || 'pendiente',
    fuente_revision: optionalText(point.fuenteRevision),
    fecha_revision: optionalText(point.fechaRevision),
    campos_verificados: point.camposVerificados || [],
  }
}
