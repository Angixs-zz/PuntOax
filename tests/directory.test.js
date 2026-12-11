import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaultFilters, directionsUrl, filterPoints, filtersToParams, hasCoordinates, horarioLabel, pruebasLabel, readFilters, serviciosLabel, ubicacionLabel } from '../src/lib/directory.js'
import { getReferencePoints, toAppPoint, toDatabasePoint } from '../src/lib/pointModel.js'
import { calculateDistance } from '../src/utils/distance.js'
const points = JSON.parse(readFileSync(new URL('../src/data/puntos.json', import.meta.url))).map(toAppPoint)

test('Live edits remain authoritative over editorial metadata', () => {
  const point = toAppPoint({ id: 1, nombre: 'Nuevo nombre', direccion: 'Nueva dirección', horario: '', lat: 17, lng: -96, coordenada_aproximada: false })
  assert.equal(point.nombre, 'Nuevo nombre'); assert.equal(point.direccion, 'Nueva dirección'); assert.equal(point.horario, ''); assert.equal(point.coordenadaAproximada, false)
  assert.equal(point.costo, 'gratuito')
})
test('Search ignores accents and accepts words in any order', () => {
  const result = filterPoints(points, { ...defaultFilters, query: 'LEON huajuapan' })
  assert.equal(result.length, 1); assert.equal(result[0].id, 10)
})
test('Combines search, source region, cost and favorites without inventing classifications', () => {
  const result = filterPoints(points, { ...defaultFilters, region: 'Costa', access: 'gratuito', favoritesOnly: true }, [13, 17])
  assert.deepEqual(result.map(p => p.id), [13])
  assert.equal(filterPoints(points, { ...defaultFilters, region: 'Región inexistente' }).length, 0)
})
test('Shared filters round-trip without leaking location or local favorites', () => {
  const f = { ...defaultFilters, query: 'sífilis', region: 'Costa', access: 'gratuito', favoritesOnly: true }
  const params = filtersToParams(f, 13)
  assert.deepEqual(readFilters(`?${params}`), f); assert.equal(params.get('punto'), '13')
  assert.equal([...params.keys()].includes('latitude'), false)
  assert.equal(readFilters('?sort=distancia&sector=invalid&acceso=invalid').sort, 'nombre')
})
test('Distance sort keeps mobile and unknown distances last', () => {
  const sorted = filterPoints([{ id:1,nombre:'B',distance:20 },{ id:2,nombre:'A',distance:null },{ id:3,nombre:'C',distance:3 }], { ...defaultFilters, sort:'distancia' })
  assert.deepEqual(sorted.map(p=>p.id), [3,1,2])
  assert.ok(Math.abs(calculateDistance(0,0,0,1)-111.195)<.1)
  assert.equal(calculateDistance(17,-96,17,-96),0)
})
test('Invalid or absent coordinates do not reach map or distance functions', () => {
  assert.equal(hasCoordinates(toAppPoint({id:30,lat:null,lng:null})),false)
  assert.equal(hasCoordinates({lat:999,lng:-96}),false)
  assert.equal(hasCoordinates({lat:0,lng:0}),true)
})
test('Approximate points request directions by address instead of imprecise pin', () => {
  const url = new URL(directionsUrl({direccion:'Calle Uno 3',lat:17,lng:-96,coordenadaAproximada:true}))
  assert.equal(url.searchParams.get('destination'),'Calle Uno 3, Oaxaca, México')
  assert.equal(new URL(directionsUrl({lat:17,lng:-96})).searchParams.get('destination'),'17,-96')
})
test('Database conversion normalizes optional fields without persisting UI state', () => {
  const record = toDatabasePoint({ nombre:' Punto ', lat:'17', lng:'-96', region:'Costa', tipo:'fijo', favorite:true })
  assert.equal(record.nombre,'Punto'); assert.equal(record.horario,null); assert.equal(record.lat,17); assert.equal('favorite' in record,false)
})

test('Recovered ITS records retain unique IDs, sources and cautious location flags', () => {
  const records = JSON.parse(readFileSync(new URL('../src/data/puntos.json', import.meta.url)))
  const metadata = JSON.parse(readFileSync(new URL('../src/data/catalogoRecuperado.json', import.meta.url)))
  assert.equal(new Set(records.map(p => p.id)).size, records.length)
  assert.equal(Object.keys(metadata).length, 26)
  for (const id of Object.keys(metadata)) {
    const point = records.find(p => p.id === Number(id))
    assert.ok(point && hasCoordinates(point))
    assert.match(metadata[id].fuenteOperativa, /^https?:\/\//)
  }
  const referencePoints = getReferencePoints()
  const byId = (id) => referencePoints.find(p => p.id === id)
  for (const id of Object.keys(metadata)) {
    const composed = byId(Number(id))
    assert.ok(composed && hasCoordinates(composed))
    assert.equal(composed.coordenadaAproximada, records.find(p => p.id === Number(id)).coordenadaAproximada)
    assert.equal(composed.coordenadaAproximada, true)
  }
  assert.deepEqual(filterPoints(referencePoints, { ...defaultFilters, query: 'orientación psicológica' }).map(p => p.id), [3])
  assert.deepEqual(filterPoints(referencePoints, { ...defaultFilters, query: 'VDRL' }).map(p => p.id), [35])
  const id1 = byId(1)
  assert.equal(id1.costo, undefined); assert.equal(id1.sector, undefined)
  assert.equal(id1.telefono, undefined); assert.equal(id1.telefonoUrl, undefined); assert.equal(id1.confidencial, undefined)
  assert.equal(id1.direccion, records.find(p => p.id === 1).direccion)
  assert.deepEqual(id1.pruebas, ['VIH', 'Sífilis', 'Hepatitis C'])
  assert.deepEqual(byId(35).pruebas, ['VIH', 'VDRL (Sífilis)', 'Hepatitis B', 'Hepatitis C'])
  assert.deepEqual(filterPoints(referencePoints, { ...defaultFilters, region: 'Costa', access: 'gratuito', favoritesOnly: true }, [13, 17]).map(p => p.id), [])
  assert.equal(byId(5).costo, 'gratuito')
  assert.equal(byId(6), undefined)
  const xoxo = filterPoints(referencePoints, { ...defaultFilters, query: 'Xoxocotlán' })
  assert.equal(xoxo.length, 17); assert.ok(xoxo.some(p => p.id === 20)); assert.ok(xoxo.some(p => p.id === 19))
})

test('Horario and pruebas labels carry their confirmation caveats', () => {
  assert.equal(horarioLabel({ horario: 'L-V 09:00-17:00' }), 'L-V 09:00-17:00 · vigencia por confirmar')
  assert.equal(horarioLabel({}), 'Horario por confirmar')
  assert.match(pruebasLabel({ pruebas: ['VIH', 'Sífilis'] }), /disponibilidad por confirmar/)
  assert.equal(pruebasLabel({ pruebas: [] }), 'Por confirmar con el centro')
})

test('Servicios label carries the catalog pending-verification caveat', () => {
  assert.equal(serviciosLabel({ servicios: ['Papanicolaou / VPH y ultrasonido obstétrico'] }), 'Papanicolaou / VPH y ultrasonido obstétrico · registrados en el catálogo, pendientes de verificar')
  assert.equal(serviciosLabel({ servicios: [] }), 'Por confirmar')
  assert.equal(serviciosLabel({}), 'Por confirmar')
  const referencePoints = getReferencePoints()
  const id35 = referencePoints.find(p => p.id === 35)
  assert.match(serviciosLabel(id35), /Papanicolaou \/ VPH y ultrasonido obstétrico/)
  assert.match(serviciosLabel(id35), /registrados en el catálogo, pendientes de verificar/)
  const id13 = referencePoints.find(p => p.id === 13)
  assert.match(serviciosLabel(id13), /tratamiento antirretroviral/)
  assert.match(serviciosLabel(id13), /registrados en el catálogo, pendientes de verificar/)
  for (const point of referencePoints.filter(p => p.servicios?.length)) {
    assert.match(serviciosLabel(point), /registrados en el catálogo, pendientes de verificar/)
  }
})

test('Ubicación label keeps movil and approximate caveats without coordinates', () => {
  const movil = getReferencePoints().find(p => p.id === 2)
  assert.equal(movil.tipo, 'movil'); assert.equal(movil.coordenadaAproximada, true)
  assert.match(ubicacionLabel(movil), /^Ubicación registrada de servicio móvil/)
  assert.match(ubicacionLabel(movil), /confirma su ubicación operativa/)
  assert.match(ubicacionLabel(movil), /aproximada o sin verificar/)
  assert.equal(ubicacionLabel({ ...movil, lat: null, lng: null }), 'Por confirmar · confirma su ubicación operativa · aproximada o sin verificar')
  assert.equal(ubicacionLabel({ tipo: 'movil', lat: null, lng: null }), 'Por confirmar · confirma su ubicación operativa')
  assert.equal(ubicacionLabel({ tipo: 'fijo', lat: null, lng: null }), 'Por confirmar')
  assert.equal(ubicacionLabel({ tipo: 'fijo', lat: null, lng: null, coordenadaAproximada: true }), 'Por confirmar · aproximada o sin verificar')
  assert.equal(ubicacionLabel({ tipo: 'fijo', lat: 17, lng: -96 }), 'Pin registrado')
  assert.equal(ubicacionLabel({ tipo: 'fijo', lat: 17, lng: -96, coordenadaAproximada: true }), 'Pin registrado · aproximada o sin verificar')
})
