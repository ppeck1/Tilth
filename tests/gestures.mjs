// Native mouse / touch input in isolated Playwright test pages.
export async function stroke(page, touch, locators, cancel = false) {
  const frame = page.locator('.hand-frame')
  await frame.scrollIntoViewIfNeeded()
  const points = []
  for (const target of locators) {
    const el = Array.isArray(target) ? frame : (target.node ?? target)
    await el.waitFor()
    const rect = await el.boundingBox()
    const [x, y] = Array.isArray(target) ? target : [target.dx ?? 0.5, target.dy ?? 0.5]
    points.push({ x: rect.x + rect.width * x, y: rect.y + rect.height * y })
  }
  const [from, ...rest] = points
  if (touch) {
    const session = await page.context().newCDPSession(page)
    const send = (type, p) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] })
    await send('touchStart', from)
    for (const p of rest) await send('touchMove', p)
    await send(cancel ? 'touchCancel' : 'touchEnd')
    await session.detach()
  } else {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (const point of rest) await page.mouse.move(point.x, point.y, { steps: 3 })
    await page.mouse.up()
  }
}

export const swipeAcross = (page, touch, node = page.locator('.hand-point')) =>
  stroke(page, touch, [
    { node, dx: 0.05 },
    { node, dx: 0.95 },
  ])

export const pullRoot = (page, touch, cancel = false) =>
  stroke(page, touch, [page.locator('.hand-point'), [0.5, 0.27]], cancel)

export const cutTruss = (page, touch) => {
  const node = page.locator('.hand-point')
  return stroke(page, touch, [
    { node, dy: -0.25 },
    { node, dy: 1.25 },
  ])
}
