import { getReferencePoints, isPublicDirectoryPoint, toAppPoint } from '../../src/lib/pointModel.js'

export async function loadServerCatalog(env, signal, fetchImpl = fetch) {
  const base = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!base && !key) return { points: getReferencePoints(), source: 'reference' }
  if (!base || !key) throw new Error('Incomplete directory configuration')
  const url = new URL('/rest/v1/puntos', base)
  url.search = new URLSearchParams({ select: '*', order: 'nombre.asc' })
  // Anonymous public read, independent of the chat request and user session.
  const response = await fetchImpl(url, { headers: { apikey: key }, signal })
  if (!response.ok) throw new Error('Directory unavailable')
  return {
    points: (await response.json()).map(toAppPoint).filter(isPublicDirectoryPoint),
    source: 'live',
  }
}
