import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('https://puntoax-test.invalid/**', route =>
    route.fulfill({ status: 403, json: { message: 'Sin acceso' } }),
  )
  await page.route('https://*.tile.openstreetmap.org/**', route => route.abort())
})

const pages = [
  {
    path: '/',
    title: /Tu bienestar empieza con un punto\./,
    removed: [
      'INFORMACIÓN QUE TE ACERCA', 'UN PASO A LA VEZ', 'OAXACA, PUNTO POR PUNTO',
      'UNA MANO PARA ENCONTRAR TU CAMINO', 'TODO UN POCO MÁS CLARO', 'LA INFORMACIÓN ESTÁ AQUÍ',
      'El siguiente paso es tuyo',
    ],
    headings: [/Encontrar información puede ser más sencillo/, /Comienza por tu región/, /Empieza con una conversación/, /Antes de empezar/],
  },
  {
    path: '/guia',
    title: /Un poco de claridad\. Un mejor siguiente paso\./,
    removed: ['LA GUÍA PUNTOAX', 'HAZLO A TU RITMO', 'ANTES DE SALIR', 'CONTEXTO, NO SUPOSICIONES', 'TÚ TIENES EL CONTROL'],
    headings: [/Encuentra lo que necesitas/, /Pequeños detalles/, /Lee los datos con claridad/, /Tu privacidad también cuenta/],
  },
  {
    path: '/investigacion',
    title: 'Acceso territorial a la detección de ITS',
    removed: ['Análisis geoespacial · Oaxaca', 'Fotografía del directorio', 'Lectura estructural', 'Ecosistema de atención', 'Antes de acudir', 'Metodología y evidencia'],
    headings: [/Una mirada a la distribución/, /Seis dimensiones/, /Tres sectores/, /Convierte la información/, 'Fuentes consultadas'],
  },
  {
    path: '/mapa',
    title: /Tu siguiente paso, más cerca\./,
    removed: ['DIRECTORIO · OAXACA'],
    headings: [],
  },
]

for (const width of [320, 1280]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`títulos sin frases decorativas en ${width}px y modo ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme })
      for (const entry of pages) {
        await page.goto(entry.path)
        await expect(page.getByRole('heading', { level: 1, name: entry.title })).toBeVisible()
        for (const phrase of entry.removed) {
          await expect(page.getByText(phrase, { exact: true })).toHaveCount(0)
        }
        for (const heading of entry.headings) {
          await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
        if (entry.path === '/investigacion' && width === 1280) {
          expect((await page.getByRole('heading', { name: /Una mirada a la distribución/ }).boundingBox()).width).toBeGreaterThan(600)
        }
      }
      await expect(page.getByRole('status').filter({ hasText: 'Copia de referencia' })).toBeVisible()
      const card = page.locator('article[data-point-id]').first()
      await card.getByRole('heading').getByRole('button').click()
      await expect(page.getByRole('dialog', { name: 'AHF Santa Cruz Xoxocotlán' })).toBeVisible()
      await expect(page.getByText('Ficha del centro', { exact: true })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Cerrar ventana' })).toBeVisible()
      await page.keyboard.press('Escape')
      await card.locator('.exp-compare-check input').check()
      await page.getByRole('button', { name: 'Comparar centros' }).click()
      await expect(page.getByRole('dialog', { name: 'Tus centros, lado a lado.' })).toBeVisible()
      await expect(page.getByText('Decide con información', { exact: true })).toHaveCount(0)
    })
  }
}
