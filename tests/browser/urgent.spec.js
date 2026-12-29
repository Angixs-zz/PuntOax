import { expect, test } from '@playwright/test'

for (const theme of ['light', 'dark']) {
  test(`una consulta urgente se atiende sin enviarla a la IA, en ${theme}`, async ({ page }) => {
    const sent = []
    await page.route('**/api/chat', async (route) => {
      sent.push(route.request().postDataJSON())
      await route.fulfill({ json: { mode: 'ai', text: 'Respuesta simulada', sources: [], notice: '' } })
    })
    await page.addInitScript((value) => localStorage.setItem('puntoax:appearance:v1', value), theme)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.getByRole('button', { name: '¿Te orientamos?' }).click()
    await page.getByRole('button', { name: 'Activar IA' }).click()
    const input = page.getByRole('textbox', { name: 'Tu consulta al asistente' })
    await input.fill('Me violaron')
    await page.getByRole('button', { name: 'Enviar consulta' }).click()

    const reply = page.locator('.assistant-message').last()
    await expect(reply).toContainText('Es una urgencia médica')
    await expect(reply.getByText('Siento mucho lo que pasó')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Cerrar asistente' })).toBeInViewport({ ratio: 1 })
    const call = reply.getByRole('link', { name: /Llamar al 911/ })
    await expect(call).toHaveAttribute('href', 'tel:911')
    expect((await call.boundingBox()).height).toBeGreaterThanOrEqual(44)
    const contrast = await call.evaluate((node) => {
      const luminance = (color) => {
        const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map((v) => {
          const c = v / 255
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const style = getComputedStyle(node)
      const [a, b] = [luminance(style.color), luminance(style.backgroundColor)].sort((x, y) => y - x)
      return (a + 0.05) / (b + 0.05)
    })
    expect(contrast).toBeGreaterThanOrEqual(4.5)
    expect(sent).toEqual([])

    // La siguiente consulta sí usa la IA, pero sin el contenido urgente.
    await input.fill('Puntos en la Costa')
    await page.getByRole('button', { name: 'Enviar consulta' }).click()
    await expect(page.getByRole('log')).toContainText('Respuesta simulada')
    expect(sent).toHaveLength(1)
    expect(sent[0].history).toEqual([])
  })
}
