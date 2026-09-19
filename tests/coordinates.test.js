import test from 'node:test'
import assert from 'node:assert/strict'
import {
  geocodeAddress,
  isValidCoordinates,
  parseGoogleMapsCoordinates,
  resolveGoogleMapsLink,
  validateGoogleMapsUrl,
} from '../src/lib/mapCoordinates.js'

test('acepta coordenadas explícitas codificadas y conserva cero como valor válido', async () => {
  assert.deepEqual(parseGoogleMapsCoordinates('https://www.google.com/maps/search/?api=1&query=17.0632871%2C-96.7179158'), {
    lat: 17.0632871, lng: -96.7179158, approximate: false, source: 'query',
  })
  assert.deepEqual(await resolveGoogleMapsLink('https://maps.google.com/?q=0,0'), {
    lat: 0, lng: 0, approximate: false, source: 'query',
  })
  assert.deepEqual(parseGoogleMapsCoordinates('https://www.google.com/maps/search/17.05,-96.72/'), {
    lat: 17.05, lng: -96.72, approximate: false, source: 'query',
  })
})

test('distingue el centro de cámara de un pin y prioriza el pin cuando ambos existen', () => {
  assert.deepEqual(parseGoogleMapsCoordinates('https://www.google.com/maps/place/Servicio/@17.05,-96.72,12z'), {
    lat: 17.05, lng: -96.72, approximate: true, source: 'viewport',
  })
  assert.deepEqual(parseGoogleMapsCoordinates('https://www.google.com/maps/place/Servicio/@17,-97,12z/data=!3d17.0632871!4d-96.7179158!16sPlace'), {
    lat: 17.0632871, lng: -96.7179158, approximate: false, source: 'place',
  })
})

test('rechaza dominios ajenos, subdominios engañosos, HTTP, credenciales, puertos y páginas que no son Maps', async () => {
  const invalid = [
    'https://example.com/?q=17,-96',
    'https://google.com.evil.test/maps/?q=17,-96',
    'https://notgoogle.com/maps/?q=17,-96',
    'http://www.google.com/maps/?q=17,-96',
    'https://user:password@www.google.com/maps/?q=17,-96',
    'https://www.google.com:8443/maps/?q=17,-96',
    'https://www.google.com/search?q=17,-96',
    'https://goo.gl/arbitrary?q=17,-96',
    'javascript:alert(1)',
    '/maps/?q=17,-96',
    '',
  ]
  for (const value of invalid) {
    assert.equal(parseGoogleMapsCoordinates(value), null, value)
    assert.throws(() => validateGoogleMapsUrl(value), { name: 'Error' }, value)
    await assert.rejects(resolveGoogleMapsLink(value), { name: 'Error' }, value)
  }
})

test('rechaza latitudes y longitudes fuera de rango, valores vacíos y coordenadas mal formadas', () => {
  for (const [lat, lng] of [[91, -96], [-91, -96], [17, 181], [17, -181], [NaN, 0], [0, Infinity], [null, 0], ['', 0], ['17', -96]]) {
    assert.equal(isValidCoordinates(lat, lng), false)
  }
  for (const value of ['91,-96', '-91,-96', '17,181', '17,-181', '999,999', '0,Infinity', '17,', '17,-96abc']) {
    assert.equal(parseGoogleMapsCoordinates(`https://www.google.com/maps/?q=${value}`), null, value)
  }
  assert.equal(parseGoogleMapsCoordinates('https://www.google.com/maps/place/data=!3d17!4d96e99'), null)
  assert.equal(isValidCoordinates(-90, -180), true)
  assert.equal(isValidCoordinates(90, 180), true)
})

test('no interpreta el origen de una ruta como ubicación del establecimiento', async () => {
  const route = 'https://www.google.com/maps/dir/Origen/Destino/@17,-96,12z/data=!3d17.1!4d-96.1'
  assert.equal(parseGoogleMapsCoordinates(route), null)
  await assert.rejects(resolveGoogleMapsLink(route), /una ruta puede contener varias ubicaciones/)
})

test('un enlace completo sin pin válido no necesita conexión ni Supabase para fallar', async () => {
  assert.equal(validateGoogleMapsUrl('https://maps.app.goo.gl/abc').hostname, 'maps.app.goo.gl')
  assert.equal(validateGoogleMapsUrl('https://goo.gl/maps/abc').hostname, 'goo.gl')
  assert.equal(parseGoogleMapsCoordinates('https://maps.app.goo.gl/abc'), null)
  await assert.rejects(resolveGoogleMapsLink('https://www.google.com/maps/?q=999,999'), /no contiene un pin válido/)
  await assert.rejects(resolveGoogleMapsLink('https://www.google.com/maps/place/Servicio'), /no contiene un pin válido/)
})

test('los escapes malformados no derriban el analizador', () => {
  assert.doesNotThrow(() => parseGoogleMapsCoordinates('https://www.google.com/maps/%ZZ'))
  assert.equal(parseGoogleMapsCoordinates('https://www.google.com/maps/%ZZ'), null)
})

test('la búsqueda de direcciones devuelve aproximación y acota la consulta a México', async (context) => {
  let requestUrl
  context.mock.method(globalThis, 'fetch', async (value, options) => {
    requestUrl = new URL(value)
    assert.ok(options.signal instanceof AbortSignal)
    return { ok: true, json: async () => [{ lat: '17.06', lon: '-96.72', display_name: 'Centro, Oaxaca' }] }
  })
  assert.deepEqual(await geocodeAddress('Centro'), {
    lat: 17.06, lng: -96.72, displayName: 'Centro, Oaxaca', approximate: true,
  })
  assert.equal(requestUrl.searchParams.get('countrycodes'), 'mx')
  assert.equal(requestUrl.searchParams.get('q'), 'Centro, Oaxaca, México')
})

test('la búsqueda de direcciones maneja respuestas vacías, inválidas y fallos del proveedor', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => [] }))
  await assert.rejects(geocodeAddress('Centro'), /ubicación válida/)
  for (const invalid of [{ lat: null, lon: null }, { lat: '', lon: ' ' }, { lat: '91', lon: '-96' }, { lat: '17', lon: '181' }]) {
    fetchMock.mock.mockImplementation(async () => ({ ok: true, json: async () => [invalid] }))
    await assert.rejects(geocodeAddress('Centro'), /ubicación válida/)
  }
  fetchMock.mock.mockImplementation(async () => ({ ok: false }))
  await assert.rejects(geocodeAddress('Centro'), /no está disponible/)
  await assert.rejects(geocodeAddress('  '), /Escribe una dirección/)
})
