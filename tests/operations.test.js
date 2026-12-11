import assert from 'node:assert/strict'
import test from 'node:test'
import { reserveProviderCall } from '../api/_lib/quota.js'
import { loadServerCatalog } from '../api/_lib/catalog.js'
import directoryMetric from '../api/directory-metric.js'
import { getReferencePoints, toAppPoint, toDatabasePoint } from '../src/lib/pointModel.js'

test('la importación conserva metadatos de todas las fichas sin elevar su estado', () => {
  const reference = getReferencePoints()
  assert.deepEqual(
    reference.map((p) => toAppPoint({ id: p.id, ...toDatabasePoint(p) })),
    reference,
  )
  assert.ok(reference.every((p) => p.estadoRevision === 'pendiente'))
})

test('la IA respeta una base vacía, los retiros y los fallos de la fuente configurada', async () => {
  const env = {
    VITE_SUPABASE_URL: 'https://database.example',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'public-test',
  }
  const retired = { estado_revision: 'retirado', id: 1 }
  const live = await loadServerCatalog(env, undefined, () =>
    Response.json([retired, { id: 87, nombre: 'Centro nuevo' }]),
  )
  assert.deepEqual(
    live.points.map((p) => p.id),
    [87],
  )
  assert.deepEqual(await loadServerCatalog(env, undefined, () => Response.json([])), {
    source: 'live',
    points: [],
  })
  await assert.rejects(loadServerCatalog(env, undefined, () => new Response('', { status: 503 })))
  assert.equal((await loadServerCatalog({})).source, 'reference')
})

test('la cuota de producción falla cerrada y respeta los límites compartidos', async () => {
  const env = {
    VERCEL: '1',
    ASSISTANT_LOCAL_DEV: '1',
    UPSTASH_REDIS_REST_URL: 'https://redis.example',
    UPSTASH_REDIS_REST_TOKEN: 'test-token',
    ASSISTANT_DAILY_BUDGET_USD: '5',
    ASSISTANT_MAX_CALL_USD: '0.05',
  }
  await assert.rejects(reserveProviderCall('address', { VERCEL: '1', ASSISTANT_LOCAL_DEV: '1' }))
  await assert.rejects(reserveProviderCall('address', env, () => new Response('', { status: 503 })))
  await assert.rejects(
    reserveProviderCall('address', env, () => Response.json({ error: 'unavailable' })),
  )
  const reply = (n) => (_, options) => {
    const command = JSON.parse(options.body)
    assert.equal(command[5], 100)
    assert.ok(!options.body.includes('raw-address'))
    return Response.json({ result: n })
  }
  assert.deepEqual(await reserveProviderCall('raw-address', env, reply(1), 1000), { allowed: true })
  assert.deepEqual(await reserveProviderCall('raw-address', env, reply(-1), 1000), {
    allowed: false,
    retryAfter: 60,
  })
  assert.deepEqual(await reserveProviderCall('raw-address', env, reply(-2), 1000), {
    allowed: false,
    retryAfter: 86399,
  })
})

test('las métricas opcionales registran solo la categoría de carga', (t) => {
  const original = process.env.VITE_DIRECTORY_METRICS
  t.after(() => {
    if (original === undefined) delete process.env.VITE_DIRECTORY_METRICS
    else process.env.VITE_DIRECTORY_METRICS = original
  })
  const log = t.mock.method(console, 'info', () => {})
  const res = { setHeader() {}, end() {} }
  const req = {
    method: 'POST',
    headers: { 'x-puntoax-directory': 'fallback_error' },
    url: '/?q=private',
    body: { content: 'private' },
  }
  delete process.env.VITE_DIRECTORY_METRICS
  directoryMetric(req, res)
  assert.equal(res.statusCode, 404)
  process.env.VITE_DIRECTORY_METRICS = '1'
  directoryMetric(req, res)
  assert.equal(res.statusCode, 204)
  directoryMetric({ ...req, headers: { 'x-puntoax-directory': 'texto libre' } }, res)
  assert.equal(res.statusCode, 400)
  assert.deepEqual(
    log.mock.calls.map((call) => JSON.parse(call.arguments[0])),
    [{ event: 'directory_load', result: 'fallback_error' }],
  )
})
