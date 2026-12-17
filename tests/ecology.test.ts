import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceGarden,
  defaultStops,
  observe,
  validateGarden,
  createGarden,
  shootReading,
  type Garden,
} from '../src/core/index.ts'
import { advanceColonies } from '../src/core/ecology.ts'
import { act, bedId, days, mature, leaveForSeed } from './flowering.ts'
import { cover, firstVisit, log, patch, read, treat } from './scouting.ts'

const plant = (g: Garden) => g.beds[0].plants![0]
const run = (g: Garden, n: number) => advanceGarden(g, n, [], (d) => 'auto' + d).garden
test('live insects require Garden Memory and an emerged host, never a practice clue', () => {
  assert.throws(
    () => createGarden({ worldId: 'test', name: 'test', region: 'orlando', ecology: true }),
    /require/,
  )
  const seed = patch()
  assert.equal(read(seed), undefined)
  assert.equal(observe(seed, seed.beds[0]).sign, 'seed')
  const tomato = log(mature(1, true, true))
  assert.equal(observe(tomato, tomato.beds[0]).sign, 'clusters')
  assert.equal(plant(tomato).colony, undefined)
  assert.equal(shootReading(tomato, plant(tomato)), undefined)
  assert.throws(() => treat(tomato, 'soap'), /radish/)
  assert.equal(shootReading(mature(), plant(mature())), undefined)
})

test('matched regional exposures, recruitment, predation, dispersal and recolonization', () => {
  const first = firstVisit()
  assert.equal(first.day, 13)
  assert.equal(firstVisit('columbus').day, 25)
  assert.deepEqual(read(first), { aphids: 12, beetles: 1, curled: false })
  assert.deepEqual(read(days(first, 2)), { aphids: 0, beetles: 3, curled: false })
  assert.deepEqual(read(days(first, 5)), { aphids: 0, beetles: 0, curled: false })
  assert.ok(read(days(first, 6))!.aphids > 0)
  const copy = structuredClone(first)
  for (let n = 0; n < 20; n++) observe(first, first.beds[0])
  assert.deepEqual(first, copy)
  assert.deepEqual(read(run(first, 7)), read(days(first, 7)))
  assert.deepEqual(validateGarden(first), first)
})

test('cover before flight, before predator arrival and after arrival produce different outcomes', () => {
  const start = patch()
  const early = days(cover(start), 24)
  const late = days(cover(days(start, 10)), 14)
  const predator = days(cover(firstVisit()), 13)
  assert.equal(plant(early).readyDay, 26)
  assert.deepEqual(read(early), { aphids: 0, beetles: 0, curled: false })
  assert.deepEqual(read(late), { aphids: 40, beetles: 0, curled: true })
  assert.equal(plant(late).readyDay, undefined)
  assert.equal(plant(days(late, 5)).readyDay, 31)
  assert.ok(late.journal.some((e) => e.text.includes('Heavy feeding')))
  assert.equal(plant(predator).readyDay, 26)
  assert.deepEqual(read(predator), read(early))
  const reopened = days(cover(late, false), 12)
  assert.ok(read(reopened)!.aphids < read(late)!.aphids)
  assert.equal(read(reopened)!.curled, false)
})

test('weather, high fertility and nearby colonists act on a snapshot, with or without mesh', () => {
  const g = cover(days(patch('orlando', [12, 18, 24]), 10))
  const plants = g.beds[0].plants!
  for (const [i, p] of plants.entries()) p.colony = { aphids: i === 0 ? 18 : 0, beetles: 0, pressure: 0 }
  const reverse = structuredClone(g)
  reverse.beds[0].plants!.reverse()
  const rich = structuredClone(g)
  rich.beds[0].nutrition!.available = 150
  for (const copy of [g, reverse, rich]) advanceColonies(copy)
  assert.deepEqual(reverse.beds[0].plants!.reverse(), plants)
  assert.equal(plants[1].colony!.aphids, 1)
  assert.equal(plants[2].colony!.aphids, 0)
  assert.ok(plant(rich).colony!.aphids > plants[0].colony!.aphids)
  const winter = structuredClone(g)
  winter.region = 'columbus'
  winter.day = 300
  advanceColonies(winter)
  assert.ok(plant(winter).colony!.aphids < plants[0].colony!.aphids)
})

test('the scout reminder opts in, fires on rising pressure and curl, and returns the affected plant', () => {
  assert.ok(!defaultStops.includes('scout'))
  const go = (g: Garden) => advanceGarden(g, 15, ['scout'], (d) => 'go' + d)
  const first = go(patch())
  assert.equal(first.garden.day, 12)
  assert.equal(first.reason?.kind, 'scout')
  assert.equal(first.reason?.bedId, bedId)
  assert.equal(first.reason?.plantingId, 'crop12')
  const next = go(cover(first.garden))
  assert.equal(next.garden.day, 15)
  assert.match(next.reason!.label, /curled/)
  assert.equal(go(next.garden).reason, undefined)
  assert.equal(run(patch(), 15).day, 17)
})

test('insect controls require today’s check, no bloom or mesh, a new interval and actual aphids', () => {
  const open = firstVisit()
  assert.throws(() => treat(cover(open), 'soap'), /mesh/)
  assert.throws(() => treat(days(open, 1), 'soap'), /Log plot/)
  assert.throws(() => treat(log(days(open, 2)), 'soap'), /Log plot/)
  assert.throws(() => treat(treat(open, 'soap'), 'pyrethroid'), /reopen/)
  const bloom = log(days(leaveForSeed(mature(2, false, true)), 14))
  assert.throws(() => treat(bloom, 'soap'), /Flowers/)
  assert.ok(open.stock!.soap)
})

test('treatments keep earlier observations immutable and allow a rebound after broad spray', () => {
  const g = firstVisit(),
    before = structuredClone(g)
  const soap = treat(g, 'soap'),
    broad = treat(g, 'pyrethroid')
  assert.deepEqual(g, before)
  assert.deepEqual(read(soap), { aphids: 4, beetles: 0, curled: false })
  assert.deepEqual(read(broad), { aphids: 1, beetles: 0, curled: false })
  assert.deepEqual(broad.journal.findLast((e) => e.type === 'inspect')?.scout, read(g))
  assert.match(observe(broad, broad.beds[0]).followUp, /earlier count/)
  assert.throws(() => log(broad), /logged today/)
  assert.equal(read(days(soap, 2))!.beetles, 1)
  for (let i = 1; i < 7; i++) assert.equal(read(days(broad, i))!.beetles, 0)
  const after = log(days(broad, 7))
  assert.deepEqual(read(after), { aphids: 22, beetles: 1, curled: true })
  assert.equal(plant(days(after, 7)).readyDay, 27)
  assert.deepEqual(validateGarden(after), after)
  const tampered = structuredClone(after)
  plant(tampered).colony!.aphids++
  assert.throws(() => validateGarden(tampered), /history/)
})

test('soap contacts logged plants and broad spray also removes beetles on unlogged neighbors', () => {
  const g = days(patch('orlando', [12, 18]), 11)
  const b = g.beds[0]
  const other = b.plants![1]
  other.colony = { aphids: 12, beetles: 2, pressure: 0 }
  const logged = act(g, { type: 'inspect', bedId, plantingId: 'crop12' })
  assert.deepEqual(read(treat(logged, 'soap'), other.id), read(g, other.id))
  assert.deepEqual(read(treat(logged, 'pyrethroid'), other.id), { aphids: 12, beetles: 0, curled: false })
})

test('clearing a host removes its colony, replanting keeps history separate, and dry stalks end visits', () => {
  const g = firstVisit()
  const cleared = act(g, { type: 'clear', bedId, plantingId: 'crop12', roots: 'pull', tops: 'remove' })
  const next = act(
    cleared,
    { type: 'plant', bedId, spot: { xIn: 12, yIn: 12, depthIn: 0.5 }, lotId: 'source' },
    'replacement',
  )
  assert.equal(plant(next).colony, undefined)
  assert.ok(next.journal.some((e) => e.scout && e.plantingId === 'crop12'))
  assert.ok(!next.journal.some((e) => e.scout && e.plantingId === 'replacement'))
  const dried = days(leaveForSeed(mature(2, false, true)), 55)
  assert.equal(plant(dried).seedStage, 'dry-pods')
  assert.equal(plant(dried).colony, undefined)
  assert.equal(observe(dried, dried.beds[0]).scout, undefined)
})
