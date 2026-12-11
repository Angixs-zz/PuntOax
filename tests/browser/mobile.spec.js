import { expect, test } from '@playwright/test'

test.use({ isMobile: true, hasTouch: true })

test.beforeEach(async ({ page }) => {
  await page.route('https://puntoax-test.invalid/**', (route) =>
    route.fulfill({ status: 403, json: { message: 'Sin acceso' } }),
  )
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
})

async function fitsScreen(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  )
}

async function readableInput(locator) {
  expect(
    await locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
  ).toBeGreaterThanOrEqual(16)
}

async function touchTargets(locator) {
  await expect(locator.first()).toBeVisible()
  const controls = await locator.all()
  expect(controls.length).toBeGreaterThan(0)
  for (const control of controls) {
    const box = await control.boundingBox()
    // Leaflet's fractional positioning can report 43.9999…px for a 44px box.
    expect(box.height).toBeGreaterThanOrEqual(43.99)
    expect(box.width).toBeGreaterThanOrEqual(43.99)
  }
}

for (const viewport of [{ width: 320, height: 844 }, { width: 844, height: 390 }]) {
  test(`controles secundarios cómodos en ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await readableInput(page.getByRole('searchbox'))
    await touchTargets(page.locator('.px-home-search button, .px-hero-links a'))
    if (viewport.width === 320) await page.getByRole('button', { name: 'Abrir navegación' }).click()
    await touchTargets(page.locator('.px-navigation > a, .px-nav-assistant'))
    await touchTargets(page.locator('.px-footer-main > div:not(:first-child) > a'))
    await page.goto('/mapa')
    await page.getByRole('searchbox').fill('Tlaxiaco')
    const card = page.locator('article[data-point-id]').first()
    await touchTargets(card.getByRole('heading').getByRole('button'))
    await touchTargets(card.locator('.exp-icon-button, .exp-text-button, .exp-compare-check'))
    await touchTargets(page.locator('.exp-data-notice button'))
    await card.locator('.exp-compare-check input').check()
    await page.getByRole('button', { name: 'Comparar centros' }).click()
    await touchTargets(page.getByRole('button', { name: 'Quitar Tlaxiaco de la comparación' }))
    await page.keyboard.press('Escape')
    await card.getByRole('button', { name: 'Ver en mapa: Tlaxiaco' }).click()
    await expect(page.locator('.map-popup')).toBeVisible()
    await touchTargets(page.locator('.map-popup button, .map-popup a'))
    await touchTargets(page.locator('.exp-map-control button'))
    await page.getByRole('button', { name: '¿Te orientamos?' }).click()
    await touchTargets(page.locator('.assistant-suggestions button'))
    const input = page.getByRole('textbox', { name: 'Tu consulta al asistente' })
    await input.fill('AHF')
    await page.getByRole('button', { name: 'Enviar consulta' }).click()
    await expect(page.getByRole('log')).toContainText('AHF')
    await touchTargets(page.locator('.assistant-sources a'))
    await input.fill('mapa')
    await page.getByRole('button', { name: 'Enviar consulta' }).click()
    await touchTargets(page.locator('.assistant-map-link'))
    await page.getByRole('button', { name: 'Cerrar asistente' }).click()
    await page.goto('/mapa?punto=19')
    await expect(page.getByRole('dialog', { name: 'AHF Santa Cruz Xoxocotlán' })).toBeVisible()
    await touchTargets(page.locator('.exp-contact a, .exp-source'))
  })
}

for (const width of [320, 390, 430]) {
  test(`buscadores y filtros legibles sin desbordamiento a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await readableInput(page.getByRole('searchbox'))
    await fitsScreen(page)
    await page.goto('/mapa')
    await page.locator('article[data-point-id]').first().waitFor()
    await readableInput(page.getByRole('searchbox'))
    expect((await page.locator('.exp-intro').boundingBox()).height).toBeLessThan(150)
    await page.getByRole('button', { name: /Filtros/ }).click()
    for (const select of await page.locator('.exp-filter-grid select').all()) {
      await readableInput(select)
      expect((await select.boundingBox()).height).toBeGreaterThanOrEqual(44)
    }
    await fitsScreen(page)
    await page.getByRole('button', { name: /Filtros/ }).click()
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Mapa interactivo de centros' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Centros encontrados' })).toBeHidden()
    await page.getByRole('button', { name: 'Lista', exact: true }).click()
    await page.locator('article[data-point-id]').first().getByRole('heading').getByRole('button').click()
    await expect(page.getByRole('dialog', { name: 'AHF Santa Cruz Xoxocotlán' })).toBeVisible()
    expect(
      (await page.getByRole('button', { name: 'Cerrar ventana' }).boundingBox()).height,
    ).toBeGreaterThanOrEqual(44)
    await page.keyboard.press('Escape')
  })

  test(`comparador y asistente no se tapan a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/mapa')
    await page.locator('.exp-compare-check input').first().check()
    const launcher = page.getByRole('button', { name: '¿Te orientamos?' })
    const compare = page.getByRole('button', { name: 'Comparar centros' })
    const dock = await page.locator('.exp-compare-bar').boundingBox()
    const chat = await launcher.boundingBox()
    expect(chat.y + chat.height + 8).toBeLessThanOrEqual(dock.y)
    expect(dock.x).toBeGreaterThanOrEqual(0)
    expect(dock.x + dock.width).toBeLessThanOrEqual(width)
    expect((await compare.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await compare.click()
    await expect(page.getByRole('dialog', { name: 'Tus centros, lado a lado.' })).toBeVisible()
    await page.keyboard.press('Escape')
    await launcher.click()
    await expect(page.getByRole('dialog', { name: 'Tu guía PuntOax' })).toBeVisible()
  })
}

test('el chat mantiene la escritura y el cierre accesibles en una pantalla baja', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: '¿Te orientamos?' }).click()
  await expect(page.locator('.assistant-mode')).toBeInViewport({ ratio: 1 })
  const input = page.getByRole('textbox', { name: 'Tu consulta al asistente' })
  await input.fill('Puntos en la Costa')
  // Reduced available height, as with a software keyboard or landscape viewport.
  await page.setViewportSize({ width: 390, height: 440 })
  await expect(async () => {
    for (const control of [
      input,
      page.getByRole('button', { name: 'Enviar consulta' }),
      page.getByRole('button', { name: 'Cerrar asistente' }),
    ]) {
      const box = await control.boundingBox()
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(440)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    expect((await page.locator('.assistant-conversation').boundingBox()).height).toBeGreaterThan(60)
  }).toPass()
  await page.getByRole('button', { name: 'Enviar consulta' }).click()
  await expect(page.getByRole('log')).toContainText('Puedes consultar estas opciones')
  await page.getByRole('button', { name: 'Cerrar asistente' }).click()
  await expect(page.getByRole('button', { name: '¿Te orientamos?' })).toBeFocused()
})

test('la rotación a horizontal y el regreso a escritorio conservan mapa, lista y chat', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/mapa')
  await page.locator('.exp-compare-check input').first().check()
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await page.getByRole('button', { name: '¿Te orientamos?' }).click()
  const input = page.getByRole('textbox', { name: 'Tu consulta al asistente' })
  await input.fill('Puntos en la Costa')
  expect((await input.boundingBox()).y + (await input.boundingBox()).height).toBeLessThanOrEqual(390)
  await page.getByRole('button', { name: 'Enviar consulta' }).click()
  await expect(page.getByRole('log')).toContainText('Puedes consultar estas opciones')
  await page.getByRole('button', { name: 'Cerrar asistente' }).click()
  await fitsScreen(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(page.getByRole('region', { name: 'Centros encontrados' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Mapa interactivo de centros' })).toBeVisible()
  await fitsScreen(page)
})
