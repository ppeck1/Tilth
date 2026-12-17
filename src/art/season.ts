import type { Season } from '../core/calendar.ts'

// These accents are purely ornamental. They never place leaves on a
// planted bed or suggest a particular precipitation event.
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, i: number) {
  const [shadow, face, lit] = [
    ['#8a4223', '#db612a', '#ffae4d'],
    ['#96501d', '#efa525', '#ffe778'],
    ['#893331', '#c54033', '#ff8874'],
  ][i % 3]
  ctx.fillStyle = shadow
  ctx.fillRect(x - 2, y, 5, 2)
  ctx.fillRect(x + 1, y - 1, 2, 2)
  ctx.fillStyle = face
  ctx.fillRect(x - 1, y - 1, 3, 2)
  ctx.fillRect(x - 2, y, 2, 1)
  ctx.fillRect(x + 2, y - 2, 1, 2)
  ctx.fillStyle = lit
  ctx.fillRect(x, y - 1, 1, 1)
}

export function fallLeaves(ctx: CanvasRenderingContext2D, mild: boolean) {
  for (let i = 0; i < (mild ? 19 : 51); i++) {
    const x = 43 + ((i * 137) % 389)
    const edge = (i * 43) % 36
    const y = i % 2 ? 122 + Math.round(edge * 0.55) : 206 + edge
    ctx.fillStyle = '#67382e70'
    ctx.fillRect(x - 2, y + 1, 6, 1)
    leaf(ctx, x, y, i)
  }
}

export function seasonDrift(ctx: CanvasRenderingContext2D, time: number, season: Season, mild: boolean) {
  if (season === 'Winter') return
  const fall = season === 'Fall'
  const summer = season === 'Summer'
  const count = fall ? (mild ? 5 : 13) : summer ? 10 : 23
  for (let i = 0; i < count; i++) {
    const phase = (time / (fall ? 10500 : 13000) + i * 0.618) % 1
    const x = Math.floor((i * 83 + phase * 92 + Math.sin(time / 1340 + i) * 11) % 480)
    const y = Math.floor(phase * 230) - 10
    if (fall) {
      if (Math.cos(phase * 23 + i) > 0.18) leaf(ctx, x, y, i)
      else {
        ctx.fillStyle = i % 2 ? '#ef8030' : '#ffe177'
        ctx.fillRect(x, y, 4, 1)
      }
    } else if (summer) {
      // A soft passing glint over the lawn.
      ctx.fillStyle = '#fff4b29d'
      ctx.fillRect(x, 140 + Math.round(phase * 95), 1, 1)
    } else {
      ctx.fillStyle = i % 3 ? '#fff4cdce' : '#ffb6d0'
      ctx.fillRect(x, y, 2, 1)
      if (Math.sin(phase * 31 + i) > 0) ctx.fillRect(x + 1, y - 1, 1, 1)
    }
  }
}
