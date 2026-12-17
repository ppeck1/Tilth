import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesSowing, sowings, validateGarden } from '../src/core/index.ts'
import { act, bedId, days } from './flowering.ts'
import { sowFlowers, target, tend, trim, zinnia } from './cuttingGarden.ts'

test('a saved zinnia head links two sowings even after clearing the parent and reusing its spot', () => {
  let g = sowFlowers()
  const { xIn, yIn, depthIn } = zinnia(g)
  const spot = { xIn, yIn, depthIn }
  while (g.day < 110 && !zinnia(g).readyDay) g = days(g, 1)
  assert.ok(sowings(g)[0].outcomes.has('In bloom'))
  g = tend(g, 1, 'tag')
  g = tend(days(g, 3), 2, 'cut')
  g = trim(days(g, 12))
  while (g.day < 170 && zinnia(g).heads![0].stage !== 'dry') g = days(g, 1)
  assert.ok(sowings(g)[0].outcomes.has('Seed ready'))
  g = act(g, { type: 'flower', ...target, care: 'collect', headId: 1 }, 'packet')
  const [live] = sowings(g)
  assert.equal(live.active.size, 1)
  assert.equal(live.end, undefined)
  assert.ok(live.outcomes.has('Seed saved'))
  assert.ok(live.outcomes.has('Cut flowers'))
  assert.ok(live.outcomes.has('Deadheaded'))
  assert.ok(!live.outcomes.has('Harvested'))
  assert.ok(
    live.events.some((e) => e.type === 'flowerStage' && e.milestone === 'bloom' && e.headId === 1),
  )
  assert.ok(live.events.some((e) => e.type === 'flower' && e.color && e.headId === 2))
  assert.ok(live.events.some((e) => e.type === 'deadhead'))
  assert.ok(
    live.events.some((e) => e.type === 'flowerStage' && e.milestone === 'seedReady' && e.headId === 1),
  )
  g = act(g, { type: 'clear', ...target, roots: 'cut', tops: 'leave' })
  g = act(g, { type: 'plant', bedId, spot, lotId: 'packet' }, 'next')
  const [child, parent] = sowings(g)
  assert.equal(parent.end, g.day)
  assert.equal(child.source, 'saved')
  assert.equal(child.packet?.parentId, target.plantingId)
  assert.equal(child.packet?.headId, 1)
  assert.equal(child.packet, parent.savedHeads[0])
  assert.match(child.packet!.label!, /^(Coral|Gold|Pink) · Head 1 · Plot 1$/)
  assert.ok(matchesSowing(child, child.packet!.label!))
  assert.ok(matchesSowing(parent, 'head 1 deadheaded'))
  assert.equal(child.savedHeads.length, 0)
  assert.equal(child.events.length, 0)
  assert.deepEqual(validateGarden(g), g)
})
