import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks', { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4316 } })
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true })
  const errors = []
  page.on('requestfailed', (r) => console.log('실패', r.url(), r.failure()))
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  page.on('console', (msg) => {
    if (['warning', 'error'].includes(msg.type())) console.log(msg.text().slice(0, 400))
  })
  page.setDefaultTimeout(25000)
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(() => document.fonts.ready)
  const shot = async (name) => page.screenshot({ path: 'checks/' + name + '.png', timeout: 30000 })
  const size = (width, height) => page.setViewportSize({ width, height })
  const tap = async (id) => page.locator(id).tap()
  const ready = async () => page.waitForSelector('#world:visible')
  await shot('desktop')
  await size(402, 874)
  await shot('portrait')
  await tap('#guide')
  await tap('#confirm')
  await tap('#sound')
  await size(382, 618)
  await shot('outer')
  await size(669, 902)
  await shot('inner')
  await size(874, 402)
  await shot('iphone')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.context().setOffline(true)
  await page.reload()
  await page.waitForSelector('.course')
  console.log('오프라인 재실행 완료')
  for (const i of [0, 1, 2]) {
    if (i === 1) await size(402, 874)
    if (i === 2) await size(951, 669)
    await page.locator('.course').nth(i).tap()
    if (i) await shot('home' + i)
    await tap('#start')
    await ready()
    await page.waitForTimeout(1200)
    await shot('play' + i)
    if (!i) {
      await page.waitForFunction(() => document.querySelector('#points').textContent !== '000000')
      const client = await page.context().newCDPSession(page)
      const smoke = await page.locator('#smoke').boundingBox()
      const finger = { x: smoke.x + 30, y: smoke.y + 30, id: 2 }
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: 280, y: 260, id: 1 }, finger],
      })
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: 190, y: 260, id: 1 }, finger],
      })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      assert.ok(await page.locator('#smoke').isDisabled())
      await shot('smoke')
      await size(402, 874)
      await page.waitForSelector('dialog[open]')
      await shot('pause')
      await tap('#confirm')
    }
    await tap('#stop')
    await tap('#back')
    console.log('코스 확인', i + 1)
  }
  await page.reload()
  await page.waitForFunction(() => Number(document.querySelector('#best').textContent) >= 200)
  console.log('최고 기록 저장 확인')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  server.httpServer.close()
}
