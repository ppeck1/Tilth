import assert from 'node:assert/strict'
import test from 'node:test'
import {
  deadheadCount,
  handPickIssue,
  inShed,
  matchesSowing,
  maxPicks,
  resultsFor,
  shootReading,
  sowings,
  validateGarden,
  type Garden,
  type Shoot,
} from '../src/core/index.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'
import { act, bedId, days, mature } from './flowering.ts'
import { cuttingGarden, faded, sowFlowers, target, tend, trim, zinnia } from './cuttingGarden.ts'
import { cover, firstVisit, log, patch, read, treat } from './scouting.ts'

const roundTrip = async (g: Garden) => assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
const shoots = (g: Garden) => g.beds[0].plants!
const snip = (g: Garden, plantingIds: string[]) => act(g, { type: 'snip', bedId, plantingIds })
const triple = act(
  patch(),
  { type: 'plant', bedId, lotId: 'source', count: 3, spot: { xIn: 45, yIn: 20, depthIn: 0.5 } },
  'group',
)

test('one swipe can miss, cut a subset or cut every emerged stem, including the last one', async () => {
  const g = days(triple, 7)
  assert.equal(shoots(g).length, 4)
  for (const ids of [[], ['group', 'group'], ['group', 'crop12'], ['group', 'unknown']])
    assert.throws(() => snip(g, ids))
  assert.throws(() => snip(triple, ['group']))
  const ids = ['group~3', 'group']
  const first = snip(g, ids)
  ids.push('crop12')
  assert.deepEqual(
    shoots(first).map((p) => p.id),
    ['crop12', 'group~2'],
  )
  assert.equal(first.journal.slice(-2).filter((e) => e.type === 'thin').length, 2)
  assert.equal(shoots(g).length, 4)
  assert.throws(() => snip(first, ['group']))
  const last = snip(first, ['group~2'])
  assert.deepEqual(
    shoots(last).map((p) => p.id),
    ['crop12'],
  )
  const [prior] = sowings(last)
  assert.equal(prior.active.size, 0)
  assert.ok(prior.outcomes.has('Thinned'))
  assert.equal(resultsFor(last, 'cherry-belle-seed').at(-1)?.thinned, 3)
  const all = snip(g, ['group', 'group~2', 'group~3'])
  assert.deepEqual(shoots(last), shoots(all))
  assert.equal(all.revision, g.revision + 1)
  const empty = snip(all, ['crop12'])
  assert.equal(shoots(empty).length, 0)
  await roundTrip(first)
  await roundTrip(empty)
})

test('snips retain the same roots and exports as selective thinning', () => {
  const g = days(triple, 20)
  const one = snip(g, ['group', 'group~3'])
  const old = act(g, { type: 'thin', bedId, plantingId: 'group~2' })
  assert.deepEqual(one.beds, old.beds)
  assert.ok(one.beds[0].phosphorus!.roots > 0)
  assert.equal(g.beds[0].phosphorus!.roots, 0)
  assert.throws(() => validateGarden(one, 'v8'))
  assert.deepEqual(validateGarden(old, 'v8'), old)
})

test('sweeping both suckers gives independent jars, one parent and no second fruit pick', async () => {
  const g = mature(1, true, true)
  const clip = (g: Garden, shoots: Shoot[], root = true) =>
    act(g, { type: 'snipShoots', bedId, plantingId: 'crop0', shoots, root }, 'stroke')
  assert.throws(() => snip(g, ['crop0']))
  assert.throws(() => clip(g, []))
  assert.throws(() => clip(g, ['upper', 'upper']))
  assert.throws(() => clip(g, ['upper', 'stem' as Shoot]))
  const parts: Shoot[] = ['upper', 'lower']
  let next = clip(g, parts)
  parts.length = 0
  assert.equal(clip(next, ['lower']), next)
  assert.equal(maxPicks(shoots(g)[0]), 2)
  assert.equal(maxPicks(shoots(next)[0]), 1)
  assert.equal(shoots(next)[0].lower, false)
  assert.equal(shoots(g)[0].lower, true)
  assert.equal(next.beds[0].nutrition!.exported, g.beds[0].nutrition!.exported + 2)
  assert.deepEqual(
    next.cuttings!.map((j) => [j.id, j.shoot]),
    [
      ['stroke', 'upper'],
      ['stroke~2', 'lower'],
    ],
  )
  const discarded = clip(g, ['lower'], false)
  assert.equal(discarded.cuttings!.length, 0)
  assert.equal(maxPicks(shoots(discarded)[0]), 2)
  assert.throws(() =>
    act(discarded, {
      type: 'snipShoots',
      bedId,
      plantingId: 'crop0',
      shoots: ['upper', 'lower'],
      root: true,
    }),
  )
  assert.equal(shoots(discarded)[0].upper, true)
  for (let i = 1; i <= 10; i++) {
    next = days(next, 1)
    if (i === 10) break
    for (const jar of next.cuttings!) next = act(next, { type: 'refresh', cuttingId: jar.id })
  }
  const lots = next.lots.filter((l) => l.source === 'cutting')
  assert.deepEqual(
    lots.map((l) => [l.id, l.parentId]),
    [
      ['stroke', 'crop0'],
      ['stroke~2', 'crop0'],
    ],
  )
  await roundTrip(next)
})

const hand = (g: Garden, count: number, plantingId = 'crop12') =>
  act(g, { type: 'handPick', bedId, plantingId, count })
test('hand picking removes exactly the selected aphids, with beetles and earlier records intact', async () => {
  const g = firstVisit()
  const before = read(g)!
  assert.ok(before.beetles && before.aphids > 1)
  const fewer = hand(g, 2)
  const cleared = hand(fewer, before.aphids - 2)
  assert.deepEqual(read(g), before)
  assert.deepEqual(read(fewer), { ...before, aphids: before.aphids - 2 })
  assert.deepEqual(read(cleared), { ...before, aphids: 0 })
  assert.equal(shoots(cleared)[0].colony!.pressure, shoots(g)[0].colony!.pressure)
  assert.throws(() => hand(cleared, 1))
  assert.throws(() => treat(cleared, 'soap'))
  assert.throws(() => log(cleared))
  const [record] = sowings(log(days(cleared, 1)))
  assert.deepEqual(
    record.scouting.get('crop12')!.map((s) => s.kind),
    ['check', 'handPick', 'handPick', 'check'],
  )
  const latest = record.scouting.get('crop12')!.at(-1)!
  assert.deepEqual(latest.kind === 'check' && latest.previous, before)
  assert.ok(matchesSowing(record, 'hand aphids'))
  // The beetle stays when the aphids are brushed off, then moves on
  // overnight. Both branches have new visitors on the next weekly check.
  assert.equal(read(days(cleared, 1))!.beetles, 0)
  assert.equal(read(days(g, 1))!.beetles, 2)
  assert.equal(read(days(cleared, 7))!.aphids, 7)
  assert.deepEqual(read(days(cleared, 7)), read(days(g, 7)))
  await roundTrip(cleared)
})

test('a live count allows hand removal without a log, except under mesh or during treatment', () => {
  const g = days(patch(), 10)
  assert.ok(read(g)?.aphids)
  assert.equal(handPickIssue(g, g.beds[0], shoots(g)[0]), '')
  const picked = hand(g, 1)
  assert.equal(sowings(picked)[0].scouting.get('crop12')![0].kind, 'handPick')
  assert.equal(
    sowings(picked)[0].events.some((e) => e.type === 'inspect'),
    false,
  )
  for (const count of [0, -1, 0.5, NaN, read(g)!.aphids + 1]) assert.throws(() => hand(g, count))
  assert.throws(() => hand(cover(g), 1), /mesh/)
  assert.throws(() => hand(treat(log(g), 'soap'), 1), /treated/)
  assert.throws(() => hand(mature(1, true, true), 1, 'crop0'))
})

test('recorded spray targets reflect earlier hand removal on the same day', () => {
  const g = log(days(patch('orlando', [12, 24]), 10))
  const cleared = hand(g, read(g)!.aphids)
  assert.ok(shootReading(cleared, shoots(cleared)[1])!.aphids)
  const spray = treat(cleared, 'pyrethroid')
  assert.deepEqual(spray.beds[0].treatment!.targets, ['crop24'])
  const records = sowings(spray)
  for (const [id, targeted] of [
    ['crop12', false],
    ['crop24', true],
  ] as const) {
    const row = records.find((r) => r.members.includes(id))!
    assert.deepEqual(row.scouting.get(id)!.at(-1), { day: g.day, kind: 'pyrethroid', targeted })
  }
})

test('a seed-catching bag costs three coins, arrives tomorrow, and fits one faded head', async () => {
  const g = sowFlowers()
  const order = act(g, { type: 'purchase', item: 'seedBag' }, 'bag')
  assert.equal(order.coins, g.coins - 3)
  assert.equal(inShed(order, 'seedBag'), 0)
  assert.equal(act(order, { type: 'refund', orderId: 'bag' }).coins, g.coins)
  const stock = days(order, 1)
  assert.equal(inShed(stock, 'seedBag'), 1)
  assert.throws(() => tend(days(stock, 62), 1, 'bag'))
  const first = faded(stock)
  const covered = tend(first, 1, 'bag')
  assert.equal(inShed(covered, 'seedBag'), 0)
  assert.throws(() => tend(covered, 1, 'bag'))
  assert.throws(() => tend(covered, 2, 'bag'))
  assert.throws(() => tend(covered, 1, 'deadhead'), /Confirm/)
  assert.equal(zinnia(tend(covered, 1, 'deadhead', true)).heads![0].bagged, undefined)
  const dry = days(covered, 25)
  assert.throws(() => tend(dry, 2, 'bag'))
  const collected = tend(tend(dry, 1, 'collect'), 2, 'collect')
  assert.deepEqual(
    collected.lots.slice(-2).map((l) => [l.headId, l.remaining]),
    [
      [1, 8],
      [2, 6],
    ],
  )
  assert.equal(zinnia(collected).heads![0].bagged, undefined)
  assert.equal(inShed(collected, 'seedBag'), 0)
  assert.throws(() => tend(collected, 1, 'collect'))
  const net = days(tend(faded(cover(stock)), 1, 'bag'), 25)
  assert.equal(tend(net, 1, 'collect').lots.at(-1)?.remaining, 4)
  await roundTrip(collected)
})

test('freehand deadheading honors only touched faded heads and skips ribbons and bags', async () => {
  const sample = cuttingGarden()
  assert.equal(inShed(sample, 'seedBag'), 2)
  const g = tend(tend(sample, 1, 'bag'), 2, 'tag')
  const remove = (headIds: number[]) => act(g, { type: 'deadhead', ...target, headIds })
  for (const heads of [[], [1, 3], [2, 4], [4, 4], [9], [5, 6.5]]) assert.throws(() => remove(heads))
  const hit = [6, 4]
  const next = remove(hit)
  hit.push(3)
  assert.deepEqual(
    zinnia(next)
      .heads!.filter((h) => h.removal)
      .map((h) => h.id),
    [4, 6],
  )
  assert.equal(deadheadCount(zinnia(g)), 4)
  assert.equal(deadheadCount(zinnia(next)), 2)
  const ready = days(remove([3, 4, 5, 6]), 25)
  const packet = tend(tend(ready, 1, 'collect'), 2, 'collect')
  assert.deepEqual(
    packet.lots.slice(-2).map((l) => l.remaining),
    [8, 6],
  )
  assert.equal(zinnia(packet).heads!.filter((h) => h.stage === 'open').length, 3)
  assert.deepEqual(
    zinnia(trim(next))
      .heads!.filter((h) => !h.removal)
      .map((h) => h.id),
    [1, 2],
  )
  const forged = structuredClone(next)
  delete zinnia(forged).heads![0].bagged
  assert.throws(() => validateGarden(forged))
  await roundTrip(next)
})
