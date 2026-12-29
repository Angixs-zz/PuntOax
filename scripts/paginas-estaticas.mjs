// GitHub Pages no reescribe rutas: sin un archivo propio, /mapa responde 404 aunque se vea.
// Genera mapa.html, guia.html… con sus metadatos, más 404.html y sitemap.xml.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const defaultSite = 'https://angixs-zz.github.io/PuntOax/'

export const pages = [
  { path: '', title: 'Cerca de ti. En Oaxaca.', description: 'Encuentra puntos de detección de ITS en Oaxaca por municipio o institución. Gratis y sin crear una cuenta.' },
  { path: 'mapa', title: 'Explora el directorio', description: 'Mapa y lista de centros de detección de ITS en Oaxaca, con los horarios, pruebas y requisitos registrados.' },
  { path: 'guia', title: 'Prepara tu visita', description: 'Qué confirmar antes de acudir a un punto de detección de ITS en Oaxaca y cómo cuida PuntOax tu privacidad.' },
  { path: 'investigacion', title: 'Investigación territorial', description: 'Análisis del acceso territorial a pruebas de ITS en Oaxaca, con sus fuentes y límites.' },
  { path: 'admin', title: 'Administración', description: 'Acceso para administrar el directorio.', hidden: true },
  { path: '404', title: 'Página no encontrada', description: 'Esta página no existe en PuntOax.', hidden: true },
]

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

export function renderPage(html, page, site = defaultSite) {
  const title = escape(`PuntOax · ${page.title}`)
  const description = escape(page.description)
  const url = new URL(page.path, site).href
  const image = new URL('compartir.png', site).href
  const tags = page.hidden
    ? ['<meta name="robots" content="noindex" />']
    : [
        `<link rel="canonical" href="${url}" />`,
        '<meta property="og:type" content="website" />',
        '<meta property="og:site_name" content="PuntOax" />',
        '<meta property="og:locale" content="es_MX" />',
        `<meta property="og:title" content="${title}" />`,
        `<meta property="og:description" content="${description}" />`,
        `<meta property="og:url" content="${url}" />`,
        `<meta property="og:image" content="${image}" />`,
        '<meta property="og:image:width" content="1200" />',
        '<meta property="og:image:height" content="630" />',
        '<meta property="og:image:alt" content="PuntOax: puntos de detección de ITS en Oaxaca" />',
        '<meta name="twitter:card" content="summary_large_image" />',
      ]
  const replaceOnce = (text, pattern, value) => {
    if (!pattern.test(text)) throw new Error(`Falta ${pattern} en index.html`)
    return text.replace(pattern, () => value)
  }
  let result = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`)
  result = replaceOnce(result, /<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${description}" />`)
  return replaceOnce(result, /<\/head>/, `  ${tags.join('\n    ')}\n  </head>`)
}

export function renderSitemap(site = defaultSite) {
  const urls = pages.filter((page) => !page.hidden).map((page) => `  <url><loc>${new URL(page.path, site).href}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const site = process.env.SITE_URL || defaultSite
  const html = await readFile('dist/index.html', 'utf8')
  for (const page of pages) await writeFile(`dist/${page.path || 'index'}.html`, renderPage(html, page, site))
  await writeFile('dist/sitemap.xml', renderSitemap(site))
  console.log(`${pages.length} páginas y sitemap.xml para ${site}`)
}
