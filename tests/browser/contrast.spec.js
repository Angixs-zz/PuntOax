import { expect, test } from '@playwright/test'

// Contraste mínimo WCAG 1.4.3 de los textos visibles sobre su fondo real y letra de 12 px o más. Omite texto
// deshabilitado, decorativo (aria-hidden) y el mapa, cuyo fondo son imágenes.
function lowContrast() {
  const parse = (color) => {
    const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number)
    return [r, g, b, a]
  }
  const blend = (top, base) => [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3]))
  const luminance = (color) => {
    const [r, g, b] = color.map((value) => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const failures = new Set()
  let checked = 0
  const root = document.querySelector('dialog[open]') || document.body
  for (const node of root.querySelectorAll('*')) {
    const field = node.matches('input, textarea, select')
    const placeholder = field && node.placeholder && !node.value
    const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
    if (!text && !placeholder && !(field && node.value)) continue
    if (node.closest('[aria-hidden="true"], svg, .leaflet-container, script, style, :disabled')) continue
    const box = node.getBoundingClientRect()
    const style = getComputedStyle(node)
    if (box.width < 3 || box.height < 3 || style.visibility === 'hidden' || style.opacity === '0') continue
    const layers = []
    let opacity = 1
    for (let parent = node; parent; parent = parent.parentElement) {
      const current = getComputedStyle(parent)
      opacity *= Number(current.opacity)
      if (layers.at(-1)?.[3] !== 1) layers.push(parse(current.backgroundColor))
    }
    const background = layers.reduceRight((base, layer) => blend(layer, base), [255, 255, 255])
    const color = parse(placeholder ? getComputedStyle(node, '::placeholder').color : style.color)
    color[3] *= opacity
    const [light, dark] = [luminance(blend(color, background)), luminance(background)].sort((a, b) => b - a)
    const ratio = (light + 0.05) / (dark + 0.05)
    const size = parseFloat(style.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    checked++
    if (size < 12) failures.add(`${size}px ${node.tagName.toLowerCase()}.${node.className}`)
    if (ratio < (large ? 3 : 4.5)) {
      const sample = (placeholder ? node.placeholder : node.textContent).trim().slice(0, 40)
      failures.add(`${ratio.toFixed(2)} ${node.tagName.toLowerCase()}.${node.className} «${sample}»`)
    }
  }
  return { checked, failures: [...failures] }
}

async function expectReadable(page, place) {
  const { checked, failures } = await page.evaluate(lowContrast)
  expect(checked, place).toBeGreaterThan(3)
  expect(failures, place).toEqual([])
}

const adminId = '00000000-0000-0000-0000-000000000001'
const rows = [1, 2].map((id) => ({
  id, nombre: `Centro ${id}`, municipio: 'Municipio', direccion: 'Dirección registrada', lat: 17, lng: -96,
  tipo: 'fijo', region: 'Mixteca', catalogo: { pruebas: ['VIH'] }, updated_at: '2025-01-01T00:00:00Z',
}))

for (const theme of ['light', 'dark']) {
  test.describe(`contraste en ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('puntoax:appearance:v1', value), theme)
      await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
    })

    test('páginas públicas, ficha, comparador y asistente', async ({ page }) => {
      test.slow()
      for (const path of ['/', '/guia', '/investigacion', '/no-existe']) {
        await page.goto(path)
        await expect(page.locator('h1')).toBeVisible()
        await expectReadable(page, path)
      }
      await page.goto('/mapa')
      const cards = page.locator('[data-point-id]')
      await expect(cards.first()).toBeVisible({ timeout: 20_000 })
      await page.getByRole('button', { name: /^Filtros/ }).click()
      for (const index of [0, 1]) await cards.nth(index).getByText('Comparar').first().click()
      await expectReadable(page, 'directorio')
      await page.getByRole('button', { name: 'Comparar centros' }).click()
      await expectReadable(page, 'comparador')
      await page.goto('/mapa?punto=19')
      await expect(page.locator('dialog[open]')).toBeVisible({ timeout: 20_000 })
      await expectReadable(page, 'ficha')
      await page.goto('/guia')
      await page.getByRole('button', { name: '¿Te orientamos?' }).click()
      await expectReadable(page, 'asistente')
      await page.getByRole('textbox', { name: 'Tu consulta al asistente' }).fill('Me violaron')
      await page.getByRole('button', { name: 'Enviar consulta' }).click()
      await expectReadable(page, 'respuesta urgente')
    })

    test('acceso y panel de administración', async ({ page }) => {
      await page.goto('/admin')
      await expect(page.getByLabel('Contraseña')).toBeVisible()
      await expectReadable(page, 'acceso')

      const user = { id: adminId, aud: 'authenticated', role: 'authenticated', email: 'admin@example.invalid' }
      const expires = Math.floor(Date.now() / 1000) + 3600
      const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
      const session = {
        user, refresh_token: 'test-refresh', expires_in: 3600, expires_at: expires, token_type: 'bearer',
        access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: adminId, exp: expires })}.test`,
      }
      await page.addInitScript((value) => localStorage.setItem('sb-puntoax-test-auth-token', JSON.stringify(value)), session)
      await page.route('https://puntoax-test.invalid/**', (route) => {
        const path = new URL(route.request().url()).pathname
        if (path.endsWith('/rpc/is_admin')) return route.fulfill({ json: true })
        if (path.endsWith('/user')) return route.fulfill({ json: user })
        if (path.endsWith('/puntos')) return route.fulfill({ json: rows })
        return route.abort()
      })
      await page.goto('/admin')
      await page.getByRole('button', { name: 'Editar Centro 2' }).click()
      await expectReadable(page, 'panel')
    })
  })
}
