// npm run build && npm run smoke:offline. Test a disposable origin, never the
// gardener's server, profile, IndexedDB or real downloads directory.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import { buffer } from 'node:stream/consumers'
import { chromium, firefox, webkit } from 'playwright-core'
import { advanceGarden, applyCommand, createGarden } from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/index.ts'

const built = (path) => readFileSync(new URL('../dist' + path, import.meta.url))
const worker = built('/tilth-offline.js').toString()
const files = JSON.parse(worker.match(/^const manifest = (.+)$/m)[1])
const sha = (bytes) => createHash('sha256').update(bytes).digest('base64')
const shell = new Map(Object.keys(files).map((path) => [path, built(path)]))
for (const [path, bytes] of shell) {
  assert.match(
    path,
    /^\/(index\.html|yard(?:-pixel)?(?:-portrait)?\.png|(?:tail|sprout)\.svg|assets\/[\w.-]+\.(?:css|js|svg|woff2?|png))$/,
  )
  assert.equal(sha(bytes), files[path])
}
const nextPage = shell
  .get('/index.html')
  .toString()
  .replace('<html lang="en">', '<html lang="en" data-release="new">')
const nextWorker = worker
  .replace(/^const version = .+$/m, 'const version = "new-build"')
  .replace(files['/index.html'], sha(nextPage))
const types = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  svg: 'image/svg+xml',
  png: 'image/png',
  woff: 'font/woff',
  woff2: 'font/woff2',
}
let update = 'original'
let network = true
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  let body = shell.get(path)
  if (path === '/tilth-offline.js') body = update === 'original' ? worker : nextWorker
  if (update !== 'original' && path === '/index.html') body = nextPage
  if (update === 'broken' && path === '/tail.svg') body = '<svg>incorrect content</svg>'
  if (path === '/private.garden') body = 'Private export test'
  if (!network || body === undefined) {
    res.writeHead(network ? 404 : 503).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': types[path.split('.').pop()] ?? 'text/plain',
    'Cache-Control': 'no-store',
  })
  res.end(body)
})

// A repeatable four-year import with an outstanding delivery. Browser A's
// re-export is the next browser's input. Both must replay the next 30 days.
function fixture() {
  let g = createGarden({
    worldId: 'offline-check',
    name: 'Blue gate',
    soil: 'loam',
    region: 'columbus',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
    longevity: true,
    stewardship: true,
  })
  g = applyCommand(g, { id: 'bed', type: 'build', kind: 'native', x: 0, y: 0, rotated: false })
  g = applyCommand(g, { id: 'note', type: 'logPlot', bedId: 'bed', note: 'A private note' })
  while (g.day < 1462) g = applyCommand(g, { type: 'endDay', id: 'day-' + g.day })
  return applyCommand(g, { type: 'order', id: 'order', productId: 'cherry-belle-seed', quantity: 1 })
}
const original = fixture()
const month = (garden) => advanceGarden(garden, 30, [], (day) => 'month-' + day).garden
const expected = month(original)
let transfer = Buffer.from(await encodeGarden(original))

async function exercise(browser, url) {
  const context = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
  })
  await context.addInitScript(() => {
    if (location.protocol === 'http:') localStorage.setItem('tilth:skipNotice', '1')
  })
  const errors = []
  context.on('weberror', (err) => errors.push(err.error()))
  context.on('request', (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(url)) errors.push(req.url())
  })
  let page = await context.newPage()
  const click = (key) => page.locator(`#interface [data-do="${key}"]`).click()
  const choose = (key) =>
    page.locator(`#panel[open] ${key === 'close' ? 'header' : 'section'} [data-do="${key}"]`).click()
  const status = async (text) => {
    const output = page.locator('[data-offline]')
    try {
      await output.filter({ hasText: text }).waitFor({ timeout: 15000 })
    } catch (e) {
      console.error('Offline status:', await output.textContent())
      throw e
    }
  }
  const settings = async () => {
    await click('settings')
    await choose('offline')
  }
  const save = async (key) => {
    const [file] = await Promise.all([page.waitForEvent('download'), choose(key)])
    assert.match(file.suggestedFilename(), /\.garden$/)
    return buffer(await file.createReadStream())
  }
  const cached = () =>
    page.evaluate(async () => {
      const names = await caches.keys()
      const all = []
      for (const name of names) {
        const entries = await (await caches.open(name)).keys()
        all.push([name, entries.map((req) => req.url.slice(location.origin.length)).sort()])
      }
      return all
    })
  const home = async () => {
    const response = await page.goto(url)
    assert.equal(response.status(), 200)
    await page.locator('#interface [data-do=new]').waitFor()
    await page.locator('#scene canvas').waitFor()
  }
  const attach = (data) =>
    page
      .locator('#panel input[type=file]')
      .setInputFiles({ name: 'private.garden', mimeType: 'application/json', buffer: data })
  await home()
  assert.equal(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    0,
  )
  assert.deepEqual(await cached(), [])
  await settings()
  await status('Offline play is off')
  await choose('install')
  await status('Ready offline')
  const first = await cached()
  assert.equal(first.length, 1)
  assert.deepEqual(first[0][1], Object.keys(files).sort())
  await page.close()
  network = false
  await context.setOffline(true)
  page = await context.newPage()
  await home()
  await settings()
  await status('Ready offline')
  await choose('close')
  await click('load')
  await attach(Buffer.from('{"truncated":'))
  await page.locator('[role=alert]').filter({ hasText: 'intact' }).waitFor()
  await attach(transfer)
  await choose('confirm')
  await click('menu')
  transfer = await save('download')
  const decoded = await decodeGarden(transfer.toString())
  assert.deepEqual(decoded, original)
  assert.deepEqual(month(decoded), expected)
  await choose('close')

  // Force a quota failure in this disposable page only. Download the live
  // unsaved day, then retry and verify the persisted delivery exactly once.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name !== 'slots') return put.apply(this, args)
      IDBObjectStore.prototype.put = put
      throw new DOMException('Test quota exceeded', 'QuotaExceededError')
    }
  })
  await click('rest')
  await choose('rest')
  await page.getByText('Unsaved changes', { exact: true }).first().waitFor()
  const unsaved = await decodeGarden((await save('download')).toString())
  assert.equal(unsaved.day, original.day + 1)
  assert.equal(unsaved.orders[0].status, 'delivered')
  await choose('retry')
  await page.locator('#panel[open]').waitFor({ state: 'hidden' })
  await page.reload()
  await click('resume')
  await click('menu')
  assert.deepEqual(await decodeGarden((await save('download')).toString()), unsaved)
  await choose('close')
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const db = indexedDB.open('tilth', 1)
        db.onsuccess = () => {
          const tx = db.result.transaction('slots', 'readwrite')
          const store = tx.objectStore('slots')
          const read = store.get(localStorage.getItem('tilth:last'))
          read.onsuccess = () => {
            const entry = read.result
            entry.garden.coins++
            store.put(entry)
          }
          tx.oncomplete = () => {
            db.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
  await page.reload()
  await click('resume')
  await page.getByText('Recover garden', { exact: true }).waitFor()
  assert.deepEqual(await decodeGarden((await save('download0')).toString()), original)
  await choose('review0')
  await choose('confirm')
  await click('menu')
  assert.deepEqual(await decodeGarden((await save('download')).toString()), original)
  await choose('title')
  await click('load')
  await page.locator('#panel article').nth(1).waitFor()
  assert.equal(await page.locator('#panel article').count(), 2)
  await choose('close')
  await context.setOffline(false)
  network = true
  assert.equal(
    await page.evaluate(async () => (await fetch('/private.garden')).text()),
    'Private export test',
  )
  assert.deepEqual(await cached(), first)

  // Evict one asset, report actual state and repair explicitly.
  await page.evaluate(async () => {
    await (await caches.open((await caches.keys())[0])).delete('/tail.svg')
  })
  await settings()
  await status('missing or damaged')
  await choose('install')
  await status('Ready offline')
  assert.deepEqual(await cached(), first)
  update = 'broken'
  await choose('install')
  await status('Download failed')
  assert.deepEqual(await cached(), first)
  assert.equal(
    await page.evaluate(async () => (await fetch('/tail.svg')).text()),
    shell.get('/tail.svg').toString(),
  )
  update = 'good'
  await choose('install')
  await status('Update downloaded')
  assert.equal((await cached()).length, 2)
  const parallel = await context.newPage()
  await parallel.goto(url)
  assert.equal(await parallel.locator('html').getAttribute('data-release'), null)
  await parallel.close()
  await page.goto('about:blank')
  network = false
  await context.setOffline(true)
  // Wait for activation, without creating an additional controlled tab.
  await page.waitForTimeout(300)
  await home()
  assert.equal(await page.locator('html').getAttribute('data-release'), 'new')
  await settings()
  await status('Ready offline')
  assert.deepEqual(await cached(), [['tilth-shell-new-build', first[0][1]]])
  await page.evaluate(() => caches.open('other-app').then(() => null))
  await choose('remove')
  await status('Offline play is off')
  assert.deepEqual(await cached(), [['other-app', []]])
  await choose('close')
  network = true
  await context.setOffline(false)
  await page.reload()
  await click('resume')
  await click('menu')
  assert.deepEqual(await decodeGarden((await save('download')).toString()), original)
  assert.deepEqual(errors, [])
  await context.close()
}

server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const targets = [
    [chromium, 'chrome'],
    [chromium, 'msedge'],
  ]
  for (const engine of [firefox, webkit]) {
    if (existsSync(engine.executablePath())) targets.push([engine, undefined])
    else console.log(engine.name(), 'unavailable')
  }
  for (const [engine, channel] of targets) {
    update = 'original'
    network = true
    const browser = await engine.launch({ channel, headless: true })
    console.log('Testing', channel ?? engine.name(), browser.version())
    try {
      await exercise(browser, 'http://127.0.0.1:' + server.address().port + '/')
      console.log(
        'PASS',
        Object.keys(files).length,
        'verified assets, offline boot, four years, 30-day replay, retry, recovery, repair, interrupted and deferred updates, opt-out',
      )
    } finally {
      await browser.close()
    }
  }
} finally {
  server.close()
  server.closeAllConnections()
}
