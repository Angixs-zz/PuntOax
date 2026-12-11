import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('https://puntoax-test.invalid/**', route => route.fulfill({ status: 403, json: { message: 'Sin acceso' } }))
})

test('buscar por servicio, consultar ficha y conservar un favorito al recargar', async ({ page }) => {
  await page.route('https://*.tile.openstreetmap.org/**', route => route.abort())
  await page.goto('/mapa')
  await page.getByRole('searchbox').fill('VDRL')
  const card = page.locator('article[data-point-id="35"]')
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: /Guardar en favoritos/ }).click()
  await card.getByRole('heading').getByRole('button').click()
  const details = page.getByRole('dialog')
  await expect(details).toContainText('VDRL')
  await expect(details).toContainText('pendiente')
  await page.keyboard.press('Escape')
  await expect(details).toHaveCount(0)
  await page.goto('/mapa?favoritos=1')
  await expect(page.locator('article[data-point-id]')).toHaveCount(1)
  await expect(card.getByRole('button', { name: /Quitar de favoritos/ })).toBeVisible()
})

test('la sugerencia de requisitos funciona sin activar IA', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Conversar con el asistente' }).click()
  await page.getByRole('button', { name: /Qué necesito llevar/ }).click()
  await expect(page.getByRole('log')).toContainText('¿Qué centro o municipio')
})
