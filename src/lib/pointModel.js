import { pointMetadataById } from '../data/pointMetadata.js'
import initialPoints from '../data/puntos.json' with { type: 'json' }
import recoveredMetadata from '../data/catalogoRecuperado.json' with { type: 'json' }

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
  }
}

// Editorial metadata enriches the record; live database fields remain authoritative.
export function toAppPoint(point) {
  return {
    ...(pointMetadataById[point.id] || {}),
    ...toBasePoint(point),
  }
}

// Reference copy: recovered records carry assert-only metadata from the recovered
// catalog and replace (not overlay) the editorial layer; other records keep it.
export function composeReferencePoints(records, recoveredById) {
  return records.map((point) => {
    const recovered = recoveredById[point.id]
    return recovered ? { ...toBasePoint(point), ...recovered } : toAppPoint(point)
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
    lat: Number(point.lat), lng: Number(point.lng),
    restricciones: optionalText(point.restricciones),
    region: point.region, tipo: point.tipo,
    coordenada_aproximada: Boolean(point.coordenadaAproximada),
    enlace_referencia: optionalText(point.enlaceReferencia),
  }
}
