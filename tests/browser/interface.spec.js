import { expect, test } from '@playwright/test'

// Playwright hides native scrollbars by default; exercise the actual layout.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test.beforeEach(async ({ page }) => {
  await page.route('https://puntoax-test.invalid/**', route =>
    route.fulfill({ status: 403, json: { message: 'Sin acceso' } }),
  )
  await page.route('https://*.tile.openstreetmap.org/**', route => route.abort())
})

for (const colorScheme of ['light', 'dark']) {
  for (const width of [320, 701, 1280]) {
    test(`navegación redondeada y desplazamiento en ${colorScheme}, ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.emulateMedia({ colorScheme })
      for (const [route, title] of [['/', 'Inicio'], ['/guia', 'Guía de uso'], ['/investigacion', 'Investigación'], ['/mapa', 'Explorar mapa']]) {
        await page.goto(route)
        // Wider Linux font metrics reproduced the previous CI overflow.
        await page.addStyleTag({ content: ':root { font-family: "DejaVu Sans", sans-serif; }' })
        if (width === 320) await page.getByRole('button', { name: 'Abrir navegación' }).click()
        const current = page.getByRole('navigation', { name: 'Navegación principal' }).locator('[aria-current="page"]')
        await expect(current).toHaveText(title)
        const decoration = await current.evaluate(el => {
          const style = getComputedStyle(el, '::before')
          return { radius: parseFloat(style.borderRadius), border: style.borderTopStyle, background: style.backgroundColor }
        })
        expect(decoration.radius).toBeGreaterThanOrEqual(12)
        expect(decoration.border).toBe('solid')
        expect(decoration.background).not.toBe('rgba(0, 0, 0, 0)')
        await current.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(current).toBeFocused()
        expect(await current.evaluate(el => getComputedStyle(el, '::before').outlineStyle)).toBe('solid')
        const { scrollWidth, clientWidth } = await page.evaluate(() => {
          const root = document.documentElement
          return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth }
        })
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
        for (const radio of await page.getByRole('radiogroup', { name: 'Apariencia' }).getByRole('radio').all()) {
          const box = await radio.boundingBox()
          expect(box.width).toBeGreaterThanOrEqual(44)
          expect(box.height).toBeGreaterThanOrEqual(44)
        }
        if (width === 320) await page.getByRole('button', { name: 'Cerrar navegación' }).click()
        await page.mouse.move(width / 2, 500)
        await page.mouse.wheel(0, 650)
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      }
    })
  }

  test(`barras temáticas en página y paneles conservan el scroll, modo ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.emulateMedia({ colorScheme })
    await page.goto('/mapa')
    const results = page.locator('.exp-results')
    await results.locator('article[data-point-id]').first().waitFor()
    const palette = colorScheme === 'dark'
      ? 'rgb(113, 139, 113) rgb(20, 34, 26)'
      : 'rgb(113, 131, 104) rgb(237, 241, 230)'
    async function checkScrollbar(locator) {
      await page.mouse.move(-1, -1)
      const style = await locator.evaluate(el => {
        const { scrollbarColor, scrollbarWidth } = getComputedStyle(el)
        const colors = scrollbarColor === 'auto' && CSS.supports('selector(::-webkit-scrollbar)')
          ? ['thumb', 'track'].map(part => getComputedStyle(el, `::-webkit-scrollbar-${part}`).backgroundColor).join(' ')
          : scrollbarColor
        return { colors, scrollbarWidth }
      })
      expect(style).toEqual({ colors: palette, scrollbarWidth: 'auto' })
    }
    await checkScrollbar(page.locator('html'))
    await checkScrollbar(results)
    await results.hover()
    await page.mouse.wheel(0, 500)
    await expect.poll(() => results.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await page.getByRole('button', { name: '¿Te orientamos?' }).click()
    const conversation = page.locator('.assistant-conversation')
    await expect(conversation).toBeVisible()
    await checkScrollbar(conversation)
  })
}

test('alto contraste conserva los controles de desplazamiento nativos', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.setContent('<!doctype html><div style="overflow: scroll; border: 1px solid Highlight"></div>')
  function scrollbarStyles(el) {
    const { scrollbarColor, scrollbarWidth } = getComputedStyle(el)
    const bar = getComputedStyle(el, '::-webkit-scrollbar')
    const thumb = getComputedStyle(el, '::-webkit-scrollbar-thumb')
    return {
      scrollbarColor, scrollbarWidth, width: bar.width, height: bar.height,
      thumb: thumb.backgroundColor, border: thumb.borderWidth, radius: thumb.borderRadius,
      track: getComputedStyle(el, '::-webkit-scrollbar-track').backgroundColor,
      corner: getComputedStyle(el, '::-webkit-scrollbar-corner').backgroundColor,
    }
  }
  const control = page.locator('div')
  const native = await control.evaluate(scrollbarStyles)
  const highlight = await control.evaluate(el => getComputedStyle(el).borderColor)
  await page.goto('/mapa')
  const results = page.locator('.exp-results')
  await results.locator('article[data-point-id]').first().waitFor()
  expect(await page.locator('html').evaluate(scrollbarStyles)).toEqual(native)
  expect(await results.evaluate(scrollbarStyles)).toEqual(native)
  const current = page.locator('.px-navigation [aria-current="page"]')
  expect(await current.evaluate(el => {
    const { borderStyle, borderColor } = getComputedStyle(el, '::before')
    return { borderStyle, borderColor }
  })).toEqual({ borderStyle: 'solid', borderColor: highlight })
  await page.mouse.wheel(0, 650)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.getByRole('button', { name: '¿Te orientamos?' }).click()
  const conversation = page.locator('.assistant-conversation')
  await expect(conversation).toBeVisible()
  expect(await conversation.evaluate(scrollbarStyles)).toEqual(native)
})

test('la cabecera cabe en los anchos intermedios', async ({ page }) => {
  await page.goto('/guia')
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeAttached()
  await page.addStyleTag({ content: ':root { font-family: "DejaVu Sans", sans-serif; }' })
  for (const width of [351, 360, 371, 375, 401, 441, 701, 761, 820, 901, 1001]) {
    await page.setViewportSize({ width, height: 844 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `${width}px`).toBeLessThanOrEqual(0)
  }
})
