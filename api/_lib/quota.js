import { createHmac } from 'node:crypto'

// One atomic reservation before contacting the paid provider. No refunds on retry.
const reserve = `
local minute = tonumber(redis.call('GET', KEYS[1]) or 0)
local day = tonumber(redis.call('GET', KEYS[2]) or 0)
if minute >= 12 then return -1 end
if day >= tonumber(ARGV[1]) then return -2 end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], 120)
redis.call('INCR', KEYS[2])
redis.call('EXPIRE', KEYS[2], 172800)
return day + 1`

function microdollars(value) {
  if (!/^\d+(?:\.\d{1,6})?$/.test(value || '')) return NaN
  const amount = Math.round(Number(value) * 1e6)
  return Number.isSafeInteger(amount) && amount > 0 ? amount : NaN
}

export async function reserveProviderCall(
  address,
  env = process.env,
  fetchImpl = fetch,
  now = Date.now(),
) {
  const endpoint = env.UPSTASH_REDIS_REST_URL
  const token = env.UPSTASH_REDIS_REST_TOKEN
  if (
    !endpoint &&
    !token &&
    env.ASSISTANT_LOCAL_DEV === '1' &&
    !env.VERCEL &&
    env.NODE_ENV !== 'production'
  )
    return { allowed: true }
  const budget = microdollars(env.ASSISTANT_DAILY_BUDGET_USD)
  const cost = microdollars(env.ASSISTANT_MAX_CALL_USD)
  const cap = Math.floor(budget / cost)
  if (
    !endpoint ||
    !token ||
    new URL(endpoint).protocol !== 'https:' ||
    cost <= 0 ||
    !Number.isSafeInteger(cap) ||
    cap < 1
  ) {
    throw new Error('Quota configuration unavailable')
  }
  const day = Math.floor(now / 86400000)
  const alias = createHmac('sha256', token).update(`${day}:${address}`).digest('hex')
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(2500),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([
      'EVAL',
      reserve,
      2,
      `{puntoax}:minute:${Math.floor(now / 60000)}:${alias}`,
      `{puntoax}:day:${day}`,
      cap,
    ]),
  })
  if (!response.ok) throw new Error('Quota store unavailable')
  const { result } = await response.json()
  if (result === -1 || result === -2)
    return { allowed: false, retryAfter: result === -1 ? 60 : 86400 - (Math.floor(now / 1000) % 86400) }
  if (!Number.isSafeInteger(result) || result < 1 || result > cap)
    throw new Error('Quota reservation failed')
  if (result === cap || result === Math.ceil(cap * 0.8)) {
    const alert = { event: 'assistant_budget_threshold', reserved: result, dailyLimit: cap }
    console.warn(JSON.stringify(alert))
    if (env.ASSISTANT_BUDGET_ALERT_URL) {
      try {
        const url = new URL(env.ASSISTANT_BUDGET_ALERT_URL)
        if (url.protocol !== 'https:') throw new Error('HTTPS required')
        const delivered = await fetchImpl(url, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(2000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(alert),
        })
        if (!delivered.ok) throw new Error('Unavailable')
      } catch {
        console.warn('assistant_budget_alert_delivery_failed')
      }
    }
  }
  return { allowed: true }
}
