// One downspout serves the garden. The sight glass shows the share of
// installed storage filled, even if the player buys several barrels.
export function drawBarrel(ctx: CanvasRenderingContext2D, level: number) {
  const fill = (c: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  fill('#1c323265', -12, -2, 24, 4)
  fill('#253742', -9, -24, 18, 24)
  fill('#253742', -10, -22, 20, 20)
  fill('#1e6165', -8, -21, 16, 19)
  fill('#348883', -7, -21, 10, 19)
  fill('#60b1a3', -6, -21, 3, 18)
  for (const y of [-20, -6]) {
    fill('#193e4a', -10, y, 20, 3)
    fill('#739f9b', -8, y, 15, 1)
  }
  fill('#243744', -10, -24, 20, 4)
  fill('#85afa5', -9, -24, 18, 1)
  fill('#46656b', -7, -23, 14, 1)
  fill('#293747', 0, -29, 5, 6)
  fill('#d6dfda', 1, -29, 3, 5)
  fill('#98acac', 2, -29, 2, 5)
  fill('#20394c', 2, -17, 5, 11)
  fill('#fff3bd', 3, -16, 3, 9)
  const pixels = Math.round(level * 9)
  fill('#46c0de', 3, -7 - pixels, 3, pixels)
  fill('#504027', -5, -9, 6, 4)
  fill('#f1b042', -4, -8, 4, 2)
  fill('#ffdb71', -2, -6, 2, 2)
}

// Every drop gets a fresh origin and length on its next pass. Wind is shared,
// but speed, phase, depth and splashes belong to the individual streak.
function noise(k: number) {
  let x = Math.imul(k ^ (k >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
function breeze(t: number, period: number) {
  const n = Math.floor(t / period)
  const fade = t / period - n
  return noise(n) + (noise(n + 1) - noise(n)) * fade * fade * (3 - 2 * fade)
}
export function shower(ctx: CanvasRenderingContext2D, time: number, rain: number, still: boolean) {
  if (!rain) return
  ctx.save()
  ctx.resetTransform()
  const { width, height } = ctx.canvas
  const scale = Math.sqrt(height / 270)
  const t = still ? 1200 : time
  const gust = 0.15 + 0.34 * (breeze(t, 2460) - 0.5) + 0.09 * (breeze(t, 681) - 0.5)
  const burst = still ? 0.42 : 0.7 + 0.55 * breeze(t, 1053)
  const count = Math.round((28 + Math.min(155, rain * 7)) * scale)
  ctx.fillStyle = rain > 10 ? '#25496d38' : '#345c761e'
  ctx.fillRect(0, 0, width, height)
  for (let i = 1; i <= Math.ceil(count * 1.25); i++) {
    const depth = noise(i * 1799)
    const distance = t * (0.105 + 0.21 * depth) * scale + noise(i * 3323) * height
    const flight = Math.floor(distance / (height + 24))
    const id = Math.imul(i, 7243) + Math.imul(flight, 81847)
    if (noise(id + 17) > burst / 1.25) continue
    const start = noise(id) * width
    const y = Math.floor(distance % (height + 24)) - 12
    const x = Math.floor((start - y * gust + width * 2) % width)
    const len = Math.round(scale * (1.75 + depth * 3 + noise(id + 9) * 2))
    ctx.fillStyle = depth < 0.3 ? '#90c2e280' : depth < 0.78 ? '#c3e8ff8f' : '#dceeffb5'
    const ground = Math.floor(height * (0.54 + 0.46 * noise(id + 31)))
    if (y >= ground) {
      if (!still && depth > 0.64 && y < ground + 10) {
        const spread = Math.floor((y - ground) * 0.3) + 1
        ctx.fillRect(x - spread, ground - 1, 1, 1)
        ctx.fillRect(x + spread, ground - 1, 1, 1)
        ctx.fillRect(x - 1, ground, 3, 1)
      }
      continue
    }
    for (let d = 0; d < len; d++) ctx.fillRect(x + Math.round(gust * d), y - d, 1, 1)
  }
  ctx.restore()
}
