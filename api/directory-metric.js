const outcomes = new Set(['live', 'fallback_configuration', 'fallback_error', 'reference_only'])

// Aggregate the number of these events in hosting logs, never log the request.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (process.env.VITE_DIRECTORY_METRICS !== '1') res.statusCode = 404
  else if (req.method !== 'POST') res.statusCode = 405
  else if (!outcomes.has(req.headers['x-puntoax-directory'])) res.statusCode = 400
  else {
    console.info(JSON.stringify({ event: 'directory_load', result: req.headers['x-puntoax-directory'] }))
    res.statusCode = 204
  }
  res.end()
}
