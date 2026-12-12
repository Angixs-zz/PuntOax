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
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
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
    const colors = await results.evaluate(el => {
      const root = getComputedStyle(document.documentElement)
      const thumb = document.createElement('span')
      thumb.style.color = 'var(--scroll-thumb)'
      document.body.append(thumb)
      const expected = getComputedStyle(thumb).color
      thumb.remove()
      return {
        expected,
        actual: CSS.supports('selector(::-webkit-scrollbar)')
          ? getComputedStyle(el, '::-webkit-scrollbar-thumb').backgroundColor
          : getComputedStyle(el).scrollbarColor.split(')')[0] + ')',
        width: getComputedStyle(el).scrollbarWidth,
        track: root.getPropertyValue('--scroll-track').trim(),
      }
    })
    expect(colors.actual).toBe(colors.expected)
    expect(colors.width).toBe('auto')
    expect(colors.track).toBe(colorScheme === 'dark' ? '#14221a' : '#edf1e6')
    await results.hover()
    await page.mouse.wheel(0, 500)
    await expect.poll(() => results.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await page.getByRole('button', { name: '¿Te orientamos?' }).click()
    const conversation = page.locator('.assistant-conversation')
    await expect(conversation).toBeVisible()
    expect(await conversation.evaluate(el => getComputedStyle(el).scrollbarWidth)).toBe('auto')
  })
}

test('alto contraste conserva los controles de desplazamiento nativos', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/guia')
  expect(await page.locator('html').evaluate(el => getComputedStyle(el).scrollbarColor)).toBe('auto')
  const current = page.locator('.px-navigation [aria-current="page"]')
  expect(await current.evaluate(el => getComputedStyle(el, '::before').borderTopStyle)).toBe('solid')
  await page.mouse.wheel(0, 650)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
})
