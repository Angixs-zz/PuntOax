import { loadServerCatalog } from './_lib/catalog.js'
import { reserveProviderCall } from './_lib/quota.js'
import { buildCatalogReply, isMedicalRequest } from '../src/lib/assistant.js'
import { buildUrgentReply } from '../src/lib/urgent.js'
import { buildResponseRequest, createRateLimiter, MAX_BODY_BYTES, readResponseSelection, validateChatBody } from './_lib/chat-core.js'

const allowRequest = createRateLimiter()

function reply(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_BODY_BYTES) throw new Error('Solicitud demasiado grande.')
  if (req.body !== undefined) {
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : typeof req.body === 'string' ? req.body : JSON.stringify(req.body)
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) throw new Error('Solicitud demasiado grande.')
    return JSON.parse(raw)
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    bytes += buffer.byteLength
    if (bytes > MAX_BODY_BYTES) throw new Error('Solicitud demasiado grande.')
    chunks.push(buffer)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function allowOrigin(req, res) {
  const origin = req.headers.origin
  if (!origin) return true
  const allowed = (process.env.ASSISTANT_ALLOWED_ORIGINS || '').split(',').map(item => item.trim()).filter(Boolean)
  let sameHost = false
  try { sameHost = new URL(origin).host === req.headers.host } catch { return false }
  if (!sameHost && !allowed.includes(origin)) return false
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  return true
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!allowOrigin(req, res)) return reply(res, 403, { error: 'Origen no permitido.' })
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end() }
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST, OPTIONS'); return reply(res, 405, { error: 'Usa POST para consultar el asistente.' }) }
  if (!String(req.headers['content-type'] || '').includes('application/json')) return reply(res, 415, { error: 'Envía una solicitud JSON.' })
  // The proxy/IP policy belongs to the hosting provider; this limiter is process-local only.
  const address = (process.env.VERCEL ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : req.socket?.remoteAddress) || 'unknown'
  if (!allowRequest(address)) { res.setHeader('Retry-After', '60'); return reply(res, 429, { error: 'Has enviado varias consultas. Espera un minuto o usa la guía local.' }) }
  let input
  try { input = validateChatBody(await readBody(req)) } catch (error) { return reply(res, 400, { error: error instanceof SyntaxError ? 'Solicitud JSON no válida.' : error.message }) }
  const urgent = buildUrgentReply(input.message)
  if (urgent) return reply(res, 200, urgent)
  if (isMedicalRequest(input.message)) return reply(res, 200, buildCatalogReply('medical', [], { mode: 'local' }))
  if (!process.env.OPENAI_API_KEY) return reply(res, 503, { error: 'La IA todavía no está configurada. Puedes seguir consultando la guía local.', code: 'AI_NOT_CONFIGURED' })
  try {
    const reservation = await reserveProviderCall(address)
    if (!reservation.allowed) {
      res.setHeader('Retry-After', String(reservation.retryAfter))
      return reply(res, 429, { error: 'Se alcanzó el límite de consultas. La guía local sigue disponible.' })
    }
  } catch {
    return reply(res, 503, { error: 'No se pudo comprobar el presupuesto de IA. Usa la guía local.' })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)
  const disconnect = () => { if (!res.writableEnded) controller.abort() }
  res.on?.('close', disconnect)
  try {
    const { points: catalog, source } = await loadServerCatalog(process.env, controller.signal)
    const payload = JSON.stringify(buildResponseRequest(input, catalog, process.env.OPENAI_MODEL || 'gpt-4.1-mini'))
    if (Buffer.byteLength(payload) > 65536) {
      return reply(res, 503, { error: 'El catálogo supera el límite configurado para la IA. Usa la guía local.' })
    }
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', signal: controller.signal,
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: payload,
    })
    if (!upstream.ok) return reply(res, upstream.status === 429 ? 429 : 502, { error: 'La IA no está disponible en este momento. Puedes reintentar o usar la guía local.' })
    const answer = readResponseSelection(await upstream.json(), catalog, input.message, source)
    return reply(res, 200, answer)
  } catch {
    if (!res.destroyed) return reply(res, controller.signal.aborted ? 504 : 502, { error: 'No pudimos completar la consulta. Puedes reintentar o usar la guía local.' })
  } finally {
    clearTimeout(timeout)
    res.off?.('close', disconnect)
  }
}
