import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'
import test from 'node:test'
import { reserveProviderCall } from '../../api/_lib/quota.js'

const run = promisify(execFile)

test('Redis reserva de forma atómica bajo concurrencia, emite alertas y renueva la cuota diaria', async () => {
  const alerts = []
  const env = {
    UPSTASH_REDIS_REST_URL: 'https://redis.test',
    UPSTASH_REDIS_REST_TOKEN: 'test',
    ASSISTANT_DAILY_BUDGET_USD: '0.13',
    ASSISTANT_MAX_CALL_USD: '0.01',
    ASSISTANT_BUDGET_ALERT_URL: 'https://alerts.test/',
  }
  async function transport(url, init) {
    const body = JSON.parse(init.body)
    if (String(url) === env.ASSISTANT_BUDGET_ALERT_URL) {
      alerts.push(body)
      return new Response(null, { status: 204 })
    }
    const { stdout } = await run('redis-cli', [
      '-s',
      process.env.TEST_REDIS_SOCKET,
      '--json',
      ...body.map(String),
    ])
    return Response.json({ result: JSON.parse(stdout) })
  }
  const reserve = (address, time = 0) => reserveProviderCall(address, env, transport, time)
  const burst = await Promise.all(Array.from({ length: 20 }, () => reserve('first')))
  assert.equal(burst.filter((item) => item.allowed).length, 12)
  assert.ok(burst.filter((item) => !item.allowed).every((item) => item.retryAfter === 60))
  assert.equal((await reserve('second')).allowed, true)
  assert.equal((await reserve('third', 61000)).allowed, false)
  assert.deepEqual(
    alerts.map((item) => item.reserved),
    [11, 13],
  )
  assert.ok(alerts.every((item) => item.dailyLimit === 13))
  assert.equal((await reserve('first', 86400000)).allowed, true)
})
