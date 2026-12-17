// Pointer events do not arrive at every pixel. Test the whole segment so that
// fast swipes and slow movements cut the same stems, including the last one.
type Point = { x: number; y: number }
type Hit = Point & { r: number; id: string }
export function crossed(from: Point, to: Point, targets: Hit[]) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    length = dx * dx + dy * dy
  return targets
    .flatMap(({ id, x, y, r }) => {
      const t = length ? Math.min(1, Math.max(0, ((x - from.x) * dx + (y - from.y) * dy) / length)) : 0
      const distance = Math.hypot(x - from.x - t * dx, y - from.y - t * dy)
      return distance <= r ? [{ id, t, distance }] : []
    })
    .sort((a, b) => a.t - b.t || a.distance - b.distance)
    .map((h) => h.id)
}

export type Motion = 'look' | 'place' | 'sweep' | 'cut' | 'pull' | 'till' | 'brush'

// Clip to the strip of soil or the short stem. Travel outside that
// area doesn't count, even on a fast swipe with no midpoints.
function passThrough(target: Hit, cut: boolean) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  return (from: Point, to: Point) => {
    let enter = 0,
      exit = 1
    for (const axis of ['x', 'y'] as const) {
      const half = axis === 'x' ? target.r : cut ? 10 : target.r * 2
      const center = target[axis] - from[axis]
      const delta = to[axis] - from[axis]
      if (!delta) {
        if (Math.abs(center) > half) return false
        continue
      }
      const a = (center - half) / delta,
        b = (center + half) / delta
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
      if (exit < enter) return false
    }
    for (const t of [enter, exit]) {
      const x = from.x + (to.x - from.x) * t,
        y = from.y + (to.y - from.y) * t
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    // The tomato truss extends sideways. The snips travel across it vertically.
    if (cut) return bottom - top >= 10
    return right - left >= target.r * 0.85 || bottom - top >= target.r * 1.7
  }
}

// One pointer owns one preview. Only the caller can commit it on release.
// Coordinates are illustration pixels so a touch and a mouse feel alike.
export function gesture(motion: Motion, targets: Hit[], from: Point) {
  const hits = new Set<string>()
  const pending = new Set<string>()
  const passes =
    motion === 'till' || motion === 'cut' ? targets.map((t) => passThrough(t, motion === 'cut')) : []
  const grip = motion === 'pull' || motion === 'brush' ? crossed(from, from, targets)[0] : undefined
  let last = from
  function move(to: Point) {
    const previous = last
    last = to
    const travel = Math.hypot(to.x - from.x, to.y - from.y)
    if (motion === 'brush') {
      hits.clear()
      if (grip === targets[0]?.id && grip && crossed(to, to, targets)[0] === targets[1]?.id)
        hits.add(targets[1].id)
      return 0
    }
    if (motion === 'pull') {
      hits.clear()
      const lift = from.y - to.y
      if (!grip || lift <= 0 || Math.abs(to.x - from.x) > 14 + lift) return 0
      if (lift >= 24) hits.add(grip)
      return Math.min(lift, 35)
    }
    if (motion === 'look' || motion === 'place') {
      hits.clear()
      const [id] = crossed(to, to, targets)
      if (id && (motion === 'look' || travel >= 9)) hits.add(id)
    } else if (motion === 'till' || motion === 'cut') {
      passes.forEach((pass, i) => {
        if (pass(previous, to)) hits.add(targets[i].id)
      })
    } else {
      // A plant under the starting finger counts once the tool has moved.
      for (const id of crossed(previous, to, targets)) pending.add(id)
      if (travel >= 8) for (const id of pending) hits.add(id)
    }
    return 0
  }
  return { hits, move }
}
