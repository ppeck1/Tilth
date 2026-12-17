import type { Placed } from './types.ts'
export type Minerals = [number, number, number]

// Use each crop's lifetime demand for the first harvest as the scale.
// A missing P point matters more to a radish than to a long-season Roma.
// The worst-supplied element carries extra weight, even with surplus N.
export function limitation(gaps: Minerals, needs: Minerals) {
  const total = (a: Minerals) => a[0] + a[1] + a[2]
  const worst = Math.max(...gaps.map((v, i) => v / needs[i]))
  return Math.min(1, (0.75 * total(gaps)) / total(needs) + 0.25 * worst)
}

export function allocateMinerals(p: Placed, available: Minerals, due: Minerals, needs: Minerals) {
  const previous = p.gaps ?? [0, 0, 0]
  const paid: Minerals = [0, 0, 0]
  const gaps: Minerals = [0, 0, 0]
  let short = false,
    catchingUp = false
  for (const i of [0, 1, 2]) {
    // Older unmet needs can be repaired gradually by real additional
    // uptake. A plant cannot clear them simply by waiting a few days.
    const base = Math.min(due[i], available[i])
    const extra = Math.min(0.5, previous[i], available[i] - base)
    paid[i] = base + extra
    gaps[i] = previous[i] + due[i] - paid[i]
    if (base < due[i]) short = true
    if (extra > 0) catchingUp = true
  }
  const waiting = short && (p.nutrientLag ?? 0) < 2
  const stress = limitation(gaps, needs)
  // A small range of tolerances uses the existing seed trait. There is
  // no fresh survival roll at the instant of planting or on each reload.
  const tolerance = 0.52 + 0.17 * (p.vigor ?? 0.65)
  const critical = short && !waiting && stress >= tolerance
  const delayed = waiting || critical
  const supply = short
    ? ('short' as const)
    : catchingUp || available.every((n) => n >= 1)
      ? ('replete' as const)
      : ('steady' as const)
  return {
    nitrogen: delayed ? 0 : paid[0],
    phosphorus: delayed ? 0 : paid[1],
    potassium: delayed ? 0 : paid[2],
    delayed,
    critical,
    supply,
    shortfall: 0,
    balance: delayed ? undefined : { gaps, stress },
  }
}

export function applyBalance(p: Placed, balance: { gaps: Minerals; stress: number }) {
  if (balance.stress > 0) {
    p.gaps = balance.gaps
    p.peakLimitation = Math.max(p.peakLimitation ?? 0, balance.stress)
  } else if (p.gaps) delete p.gaps
}
