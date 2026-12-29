import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { pages, renderPage, renderSitemap } from '../scripts/paginas-estaticas.mjs'

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8')
const site = 'https://example.org/sitio/'

test('cada ruta de la aplicación tiene página estática con el mismo título', () => {
  const titles = Object.fromEntries([...main.match(/const titles = \{(.*)\}/)[1].matchAll(/'\/([^']*)': '([^']*)'/g)].map(([, path, title]) => [path, title]))
  assert.deepEqual(Object.fromEntries(pages.filter((page) => page.path !== '404').map((page) => [page.path, page.title])), titles)
})

test('las páginas públicas se pueden compartir y las privadas no se indexan', () => {
  for (const page of pages) {
    const result = renderPage(html, page, site)
    assert.equal(result.match(/<title>/g).length, 1)
    assert.equal(result.match(/name="description"/g).length, 1)
    assert.ok(result.includes(`<title>PuntOax · ${page.title}</title>`))
    assert.equal(result.includes('noindex'), Boolean(page.hidden))
    assert.equal(result.includes(`rel="canonical" href="${site}${page.path}"`), !page.hidden)
    assert.equal(result.includes(`og:image" content="${site}compartir.png"`), !page.hidden)
  }
  const sitemap = renderSitemap(site)
  assert.ok(sitemap.includes(`<loc>${site}mapa</loc>`))
  assert.doesNotMatch(sitemap, /admin|404/)
})
