import { expect, test } from '@playwright/test'

const key = 'puntoax:appearance:v1'
const appearance = (page) => page.getByRole('radiogroup', { name: 'Apariencia' })
const mode = (page, name) => appearance(page).getByRole('radio', { name, exact: true })
const theme = (page, value) => expect(page.locator('html')).toHaveAttribute('data-theme', value)

async function contrast(locator) {
  return locator.evaluate((element) => {
    const rgb = (value) => value.match(/[\d.]+/g).map(Number)
    const luminance = (color) => {
      const channels = color.slice(0, 3).map((value) => {
        const c = value / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
    }
    let parent = element
    let background
    while (parent) {
      background = rgb(getComputedStyle(parent).backgroundColor)
      if (background.length === 3 || background[3] === 1) break
      parent = parent.parentElement
    }
    const a = luminance(rgb(getComputedStyle(element).color))
    const b = luminance(background)
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  })
}

test.beforeEach(async ({ page }) => {
  await page.route('https://puntoax-test.invalid/**', (route) =>
    route.fulfill({ status: 403, json: { message: 'Sin acceso' } }),
  )
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
})

test('cambia de apariencia y conserva la elección al recargar y navegar', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await theme(page, 'light')
  await mode(page, 'Oscuro').check()
  await theme(page, 'dark')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#101b17')
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe('dark')
  await page.reload()
  await expect(mode(page, 'Oscuro')).toBeChecked()
  await theme(page, 'dark')
  await page.goto('/guia')
  await theme(page, 'dark')
  await mode(page, 'Claro').check()
  await theme(page, 'light')
  await page.reload()
  await expect(mode(page, 'Claro')).toBeChecked()
  await theme(page, 'light')
})

test('automático sigue al sistema y una elección explícita tiene prioridad', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(mode(page, 'Automático')).toBeChecked()
  await theme(page, 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await theme(page, 'light')
  await mode(page, 'Oscuro').check()
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.emulateMedia({ colorScheme: 'light' })
  await theme(page, 'dark')
  await mode(page, 'Oscuro').press('ArrowRight')
  await expect(mode(page, 'Automático')).toBeChecked()
  await theme(page, 'light')
})

test('aplica el tema guardado incluso antes de cargar React', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, 'dark'), key)
  await page.route('**/src/main.jsx', (route) => route.abort())
  await page.goto('/')
  await theme(page, 'dark')
  expect(await page.locator('html').evaluate((el) => getComputedStyle(el).colorScheme)).toBe('dark')
})

test('tolera una preferencia inválida y almacenamiento bloqueado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript((key) => localStorage.setItem(key, 'no-es-un-tema'), key)
  await page.goto('/')
  await theme(page, 'light')
  await expect(mode(page, 'Automático')).toBeChecked()
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage disabled')
      },
    })
  })
  await page.reload()
  await mode(page, 'Oscuro').check()
  await theme(page, 'dark')
  await expect(
    page.getByRole('status').filter({ hasText: 'no permite guardar tu preferencia' }),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await mode(page, 'Claro').check()
  await theme(page, 'light')
})

for (const [route, selectors] of [
  ['/', ['.px-hero-description', '.px-home-search button', '.px-button-lime', '.skip-link']],
  ['/mapa', ['.exp-card h3 button', '.exp-card-detail', '.exp-data-notice button', '.exp-location']],
  ['/guia', ['.px-checklist label', '.px-guide-card p', '.px-privacy-grid p', '.px-guide-anchors a']],
  [
    '/investigacion',
    [
      '.research-metrics dt',
      '.research-metrics dd',
      '.research-bar-row span',
      '.research-source-list a strong',
      '.research-disclaimer strong',
    ],
  ],
  ['/admin', ['.admin-login-card h1', '.admin-login-card > p']],
]) {
  test(`contraste de textos y acciones principales en oscuro: ${route}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(route)
    await theme(page, 'dark')
    for (const selector of selectors) {
      const target = page.locator(selector).first()
      await target.waitFor({ state: 'attached' })
      expect(await contrast(target), selector).toBeGreaterThanOrEqual(4.5)
    }
  })
}

test('sincroniza la elección entre pestañas', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const other = await context.newPage()
  await other.route('https://puntoax-test.invalid/**', (route) =>
    route.fulfill({ status: 403, json: {} }),
  )
  await other.emulateMedia({ colorScheme: 'light' })
  await other.goto('/guia')
  await mode(page, 'Oscuro').check()
  await expect(mode(other, 'Oscuro')).toBeChecked()
  await theme(other, 'dark')
  await other.evaluate((key) => localStorage.removeItem(key), key)
  await theme(page, 'light')
})

for (const width of [320, 390, 701, 768, 844, 899, 1280]) {
  test(`el selector está visible y no desborda la cabecera a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await expect(appearance(page)).toBeVisible()
    for (const selection of ['Oscuro', 'Claro', 'Automático']) {
      const option = mode(page, selection)
      const box = await option.boundingBox()
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      await option.check()
      await expect(option).toBeFocused()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
  })
}

test('fichas, comparación, chat y mapa conservan sus acciones en oscuro', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/mapa')
  await mode(page, 'Oscuro').check()
  await page.getByRole('searchbox').fill('Tlaxiaco')
  const card = page.locator('article[data-point-id]').first()
  await card.getByRole('heading').getByRole('button').click()
  await expect(page.getByRole('dialog', { name: 'Tlaxiaco', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await card.locator('.exp-compare-check input').check()
  await page.getByRole('button', { name: 'Comparar centros' }).click()
  await expect(page.getByRole('dialog', { name: 'Tus centros, lado a lado.' })).toBeVisible()
  await page.keyboard.press('Escape')
  await card.getByRole('button', { name: 'Ver en mapa: Tlaxiaco' }).click()
  await expect(page.locator('.map-popup')).toBeVisible()
  await page.getByRole('button', { name: '¿Te orientamos?' }).click()
  await page.getByRole('textbox', { name: 'Tu consulta al asistente' }).fill('mapa')
  await page.getByRole('button', { name: 'Enviar consulta' }).click()
  await expect(page.getByRole('log')).toContainText('Abre el directorio')
  await theme(page, 'dark')
})

test('la impresión conserva los colores claros aunque la pantalla esté en oscuro', async ({ page }) => {
  await page.goto('/')
  await mode(page, 'Oscuro').check()
  await page.emulateMedia({ media: 'print' })
  await expect(appearance(page)).toBeHidden()
  expect(await page.locator('html').evaluate((el) => getComputedStyle(el).colorScheme)).toBe('light')
  expect(await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    'rgb(250, 248, 243)',
  )
})
