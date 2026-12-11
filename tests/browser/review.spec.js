import { test, expect } from '@playwright/test'

test('un administrador registra evidencia y abre el historial privado', async ({ page }) => {
  const id = '00000000-0000-0000-0000-000000000001'
  const user = { id, aud: 'authenticated', role: 'authenticated', email: 'admin@example.invalid' }
  const expires = Math.floor(Date.now() / 1000) + 3600
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, exp: expires })}.test`
  const session = {
    user,
    access_token: token,
    refresh_token: 'test-refresh',
    expires_in: 3600,
    expires_at: expires,
    token_type: 'bearer',
  }
  await page.addInitScript(
    (value) => localStorage.setItem('sb-puntoax-test-auth-token', JSON.stringify(value)),
    session,
  )
  let row = {
    id: 35,
    nombre: 'Centro de prueba',
    municipio: 'Municipio',
    direccion: 'Dirección registrada',
    lat: 17,
    lng: -96,
    tipo: 'fijo',
    region: 'Mixteca',
    catalogo: { pruebas: ['VDRL'] },
    updated_at: '2025-01-01T00:00:00Z',
  }
  let change
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
  await page.route('https://puntoax-test.invalid/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/rpc/is_admin')) return route.fulfill({ json: true })
    if (path.endsWith('/user')) return route.fulfill({ json: user })
    if (path.endsWith('/historial_puntos')) return route.fulfill({ json: [change] })
    if (path.endsWith('/puntos')) {
      if (route.request().method() === 'PATCH') {
        const after = { ...row, ...route.request().postDataJSON() }
        change = {
          id: 1,
          punto_id: row.id,
          accion: 'UPDATE',
          anterior: row,
          posterior: after,
          responsable: id,
          fecha: new Date().toISOString(),
        }
        row = after
        return route.fulfill({ json: { id: row.id } })
      }
      return route.fulfill({ json: [row] })
    }
    return route.abort()
  })
  await page.goto('/admin')
  await page.getByRole('button', { name: 'Editar Centro de prueba' }).click()
  await page.getByRole('combobox', { name: 'Estado', exact: true }).selectOption('confirmado')
  await page.getByLabel('Fuente de comprobación').fill('https://example.org/fuente')
  await page.getByLabel('Fecha de comprobación').fill('2025-01-02')
  await page.getByRole('checkbox', { name: 'pruebas' }).check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'actualizado correctamente' })).toBeVisible()
  expect(row.estado_revision).toBe('confirmado')
  expect(row.campos_verificados).toEqual(['pruebas'])
  expect(row.catalogo.pruebas).toEqual(['VDRL'])
  await page.getByRole('button', { name: 'Historial de modificaciones' }).click()
  await page.getByText(/#35 · UPDATE/).click()
  await expect(page.getByText(`Responsable: ${id}`)).toBeVisible()
})
