import { chromium } from 'playwright'
import { createServer, preview } from 'vite'

export async function launch(production = false, options = {}) {
  const server = production
    ? await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
    : await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  if (!production) await server.listen()
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/wingtype/'
  const browser = await chromium.launch({ channel: process.env.BROWSER || undefined, ...options })
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  return {
    browser,
    page,
    url,
    errors,
    close: async () => {
      await browser.close()
      await server.close()
    },
  }
}
