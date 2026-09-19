import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const allowedHosts = new Set(['maps.app.goo.gl', 'goo.gl', 'www.google.com', 'google.com', 'maps.google.com'])

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

function validateUrl(value: string) {
  const url = new URL(value)
  const validPath = url.hostname === 'maps.app.goo.gl' || url.hostname === 'maps.google.com'
    || /^\/maps(?:\/|$)/.test(url.pathname)
  if (url.protocol !== 'https:' || url.port || url.username || url.password
    || !allowedHosts.has(url.hostname) || !validPath) throw new Error('Unsupported Google Maps URL')
  if (/^\/maps\/dir(?:\/|$)/.test(url.pathname)) throw new Error('Use a place link instead of a route')
  return url
}

// Keep coordinate interpretation aligned with src/lib/mapCoordinates.js.
function parseCoordinates(value: string) {
  let decoded = value
  try { decoded = decodeURIComponent(value.replace(/\+/g, ' ')) } catch { /* Preserve malformed escapes. */ }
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
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
    return { lat, lng, approximate: source === 'viewport', source }
  }
  return null
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization) return json({ error: 'Authentication required' }, 401)

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authorization } } },
    )
    const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin')
    if (adminError || !isAdmin) return json({ error: 'Administrator access required' }, 403)
    const { url } = await request.json()
    if (typeof url !== 'string' || url.length > 8192) return json({ error: 'A Google Maps URL is required' }, 400)
    let currentUrl = validateUrl(url)
    const signal = AbortSignal.timeout(10000)
    for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
      const coordinates = parseCoordinates(currentUrl.toString())
      if (coordinates) return json({ ...coordinates, resolvedUrl: currentUrl.toString() })
      const response = await fetch(currentUrl, {
        redirect: 'manual', signal, headers: { 'User-Agent': 'PuntOax/1.0 (Google Maps link resolver)' },
      })
      const location = response.headers.get('Location')
      await response.body?.cancel()
      if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
        return json({ error: 'Coordinates not found; share a place pin or use the map' }, 422)
      }
      if (redirectCount === 5) return json({ error: 'Too many redirects' }, 422)
      // Validate BEFORE another network request, including relative redirects.
      currentUrl = validateUrl(new URL(location, currentUrl).toString())
    }
    return json({ error: 'Coordinates not found' }, 422)
  } catch {
    return json({ error: 'Unable to resolve this Google Maps link safely; use a complete place link' }, 400)
  }
})
