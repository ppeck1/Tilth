import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Card } from '../library/card.d.ts'
import { products } from '../src/core/catalog.ts'
import { sectionOf } from '../src/ui/guideIndex.ts'

const kit = new URL('../library/', import.meta.url)
const read = (file: string) => readFileSync(new URL(file, kit), 'utf8')
const load = (id: string): Card => JSON.parse(read('cards/' + id + '.json'))
const run = (...args: string[]) =>
  spawnSync(process.execPath, ['tools/check-cards.mjs', ...args], { encoding: 'utf8' })

function withDrafts(files: Record<string, string>, verify: (path: string) => void) {
  const path = mkdtempSync(join(tmpdir(), 'tilth-drafts-'))
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(path, name), text)
    verify(path)
  } finally {
    for (const name of readdirSync(path)) unlinkSync(join(path, name))
    rmdirSync(path)
  }
}

function candidate(id: string) {
  const card = load(id)
  card.revision++
  card.status = 'draft'
  return card
}

test('the published library validates, covers the nursery and keeps all four blanks out of play', () => {
  const result = run()
  assert.equal(result.status, 0, result.stderr)
  for (const product of products) {
    const card = load('plant.' + product.cultivar)
    assert.equal(card.version, 2)
    assert.equal(card.kind, 'plant')
    assert.equal(card.scientificName, product.botanical)
    assert.ok(card.plant.spacingCm)
    assert.ok(card.plant.rowSpacingCm)
    assert.ok(card.plant.seedSpacingCm)
    assert.ok(card.context.regions.some((region) => region.id === 'columbus'))
    assert.ok(card.context.regions.some((region) => region.id === 'orlando'))
  }
  for (const kind of ['plant', 'pest', 'weed', 'disease']) {
    const template = JSON.parse(read('templates/' + kind + '.json'))
    assert.equal(template.version, 2)
    assert.equal(template.kind, kind)
    assert.equal(template.status, 'draft')
    assert.ok(template[kind])
  }
})

test('catalog shelves and separate seed labels expand the guide independently of the nursery', () => {
  const entries = [
    'sun-gold',
    'buttercrunch',
    'parris-island-cos',
    'great-lakes-118',
    'red-sails',
    'toy-choy',
    'rosette-tatsoi',
    'ambrosia',
    'strawberry-popcorn',
    'black-beauty',
    'waltham-butternut',
  ]
  for (const id of entries) {
    const c = load('plant.' + id)
    assert.equal(c.kind, 'plant')
    assert.ok(c.plant.catalog?.type)
    assert.ok(c.plant.catalog.pollination)
    assert.ok(c.plant.catalog.seedHarvest)
    assert.equal(
      products.some((p) => p.cultivar === id),
      false,
    )
  }
  const vine = candidate('plant.sun-gold')
  assert.equal(vine.kind, 'plant')
  assert.equal(sectionOf(vine), 'tomatoes')
  const facts = new Map(vine.claims.map((c) => [c.id, c.text]))
  const cat = vine.plant.catalog!
  assert.equal(facts.get(cat.breeding!), 'F1 hybrid')
  assert.equal(facts.get(cat.engineering!), 'Non-GMO')
  assert.equal(cat.heirloom, null)
  assert.equal(sectionOf(load('plant.toy-choy')), 'asian')
  assert.equal(sectionOf(load('plant.waltham-butternut')), 'squash')
  assert.equal(sectionOf(load('plant.buttercrunch')), 'lettuce')
  assert.equal(sectionOf(load('plant.strawberry-popcorn')), 'corn')
  cat.engineering = 'pollination'
  cat.seedHarvest = 'missing'
  withDrafts({ [vine.id + '.json']: JSON.stringify(vine) }, (path) => {
    const result = run(path)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /catalog\/engineering/)
    assert.match(result.stderr, /catalog\/seedHarvest/)
  })
  delete vine.plant.catalog
  assert.equal(sectionOf(vine), 'plant')
  withDrafts({ [vine.id + '.json']: JSON.stringify(vine) }, (path) => {
    const result = run(path)
    assert.equal(result.status, 0, result.stderr)
  })
})

test('a packet distinguishes seeds, thinning, later sowings and what cannot be seen underground', () => {
  const roma = load('plant.italian-roma-bush')
  const radish = load('plant.cherry-belle')
  assert.equal(roma.kind, 'plant')
  assert.equal(radish.kind, 'plant')
  assert.equal(roma.plant.seedsPerSpot?.min, 3)
  assert.equal(roma.plant.thinning.keepPerSpot?.max, 1)
  assert.equal(roma.plant.thinning.heightCm?.min, 5.08)
  assert.equal(roma.plant.seedbed.directSowSoilF?.comparison, 'at-least')
  assert.equal(roma.plant.seedbed.directSowSoilF?.value, 60)
  assert.equal(radish.plant.seedbed.directSowSoilF?.comparison, 'above')
  assert.equal(radish.plant.seedbed.directSowSoilF?.value, 40)
  assert.equal(radish.plant.seedsPerSpot, null)
  assert.equal(radish.plant.thinning.keepPerSpot, null)
  assert.equal(radish.plant.thinning.heightCm?.min, 2.54)
  assert.deepEqual(radish.plant.successionDays, { min: 7, max: 14, claim: 'succession' })
  for (const { plant, trials } of [roma, radish]) {
    assert.equal(plant.seedbed.germinationDays, null)
    assert.equal(plant.emergenceDays?.min, 5)
    assert.equal(trials.length, 0)
    assert.ok(plant.thinning.method)
    assert.ok(plant.responses.some((row) => row.factor === 'heat'))
  }
})

test('the mixed zinnia reference distinguishes first bloom, dry seed and unknown germination', () => {
  const card = load('plant.garden-zinnia')
  assert.equal(card.kind, 'plant')
  assert.deepEqual(card.plant.seedbed.directSowSoilF, { value: 70, comparison: 'at-least', claim: 'sow' })
  assert.equal(card.plant.seedsPerSpot?.min, 3)
  assert.equal(card.plant.thinning.keepPerSpot?.max, 1)
  assert.deepEqual(card.plant.maturity, { min: 56, max: 84, from: 'sowing', claim: 'flowers' })
  assert.equal(card.plant.seedbed.germinationDays, null)
  assert.equal(card.trials.length, 0)
  assert.ok(card.claims.some((c) => c.id === 'dry' && c.topic === 'harvest' && c.source === 'uc'))
  assert.ok(card.claims.some((c) => c.id === 'cross' && c.topic === 'pollination'))
  assert.ok(card.unknowns.some((note) => note.includes('fictional')))
})

test('v2 rejects unsupported conditions, contradictory thinning counts and unsourced scouting', () => {
  const roma = candidate('plant.italian-roma-bush')
  const weed = candidate('weed.common-chickweed')
  const pest = candidate('pest.aphids')
  const disease = candidate('disease.early-blight')
  assert.equal(roma.kind, 'plant')
  assert.equal(weed.kind, 'weed')
  assert.equal(pest.kind, 'pest')
  assert.equal(disease.kind, 'disease')
  const { seedbed, thinning, responses } = roma.plant
  seedbed.germinationDays = roma.plant.emergenceDays
  seedbed.directSowSoilF!.claim = 'absent'
  thinning.keepPerSpot = { min: 1, max: 4, claim: 'thin' }
  thinning.cue = null
  responses.push({ stage: 'fruiting', factor: 'pollination', claim: 'heat' })
  weed.weed.seedBank = 'competition'
  pest.pest.recheck = 'predators'
  disease.disease.prevention = 'absent'
  const cards = [roma, weed, pest, disease]
  withDrafts(
    Object.fromEntries(cards.map((card) => [card.id + '.json', JSON.stringify(card)])),
    (path) => {
      const result = run(path)
      assert.equal(result.status, 1)
      for (const term of [
        'expected claim topic germination',
        'plant/seedbed/directSowSoilF',
        'cannot keep more seedlings',
        'visible cue',
        'expected claim topic pollination',
        'weed/seedBank',
        'pest/recheck',
        'disease/prevention',
      ])
        assert.ok(result.stderr.includes(term), result.stderr)
    },
  )
})

test('the v2 schema enforces integer seed counts, typed soil readings and versioned blanks', () => {
  const roma = candidate('plant.italian-roma-bush')
  const radish = candidate('plant.cherry-belle')
  const pest = candidate('pest.aphids')
  assert.equal(roma.kind, 'plant')
  assert.equal(radish.kind, 'plant')
  roma.plant.thinning.keepPerSpot!.max = 1.5
  radish.plant.seedbed.directSowSoilF!.value = -2
  withDrafts(
    {
      'plant.italian-roma-bush.json': JSON.stringify(roma),
      'plant.cherry-belle.json': JSON.stringify(radish),
      'pest.aphids.json': JSON.stringify({ ...pest, version: 1 }),
    },
    (path) => {
      const result = run(path)
      assert.equal(result.status, 1)
      for (const term of ['/thinning/keepPerSpot/max', '/seedbed/directSowSoilF/value', '/version'])
        assert.ok(result.stderr.includes(term), result.stderr)
    },
  )
})

test('candidate batches resolve links inside the batch, never change reference files and require the next revision', () => {
  const original = read('cards/plant.cherry-belle.json')
  const plant = candidate('plant.cherry-belle')
  plant.id = 'plant.fixture'
  plant.revision = 1
  const pest = candidate('pest.aphids')
  pest.links[0].target = plant.id
  const files = { 'plant.fixture.json': JSON.stringify(plant), 'pest.aphids.json': JSON.stringify(pest) }
  withDrafts(files, (path) => {
    const result = run(path)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Drafts checked: 2/)
    assert.deepEqual(readdirSync(path).sort(), Object.keys(files).sort())
    plant.revision++
    writeFileSync(join(path, 'plant.fixture.json'), JSON.stringify(plant))
    const stale = run(path)
    assert.equal(stale.status, 1)
    assert.match(stale.stderr, /expected revision 1/)
    assert.equal(read('cards/plant.cherry-belle.json'), original)
  })
})

test('malformed, incomplete and unpublished material fails closed', () => {
  const weed = candidate('weed.common-chickweed')
  const disease = candidate('disease.early-blight')
  const pest = candidate('pest.aphids')
  pest.status = 'reference'
  withDrafts(
    {
      'bad.json': '{"foo":',
      'duplicate.json': '{"name":1,"na\\u006de":2}',
      'weed.common-chickweed.json': JSON.stringify({ ...weed, odds: 0.95 }),
      'disease.early-blight.json': JSON.stringify({
        ...disease,
        pest: { feeding: 'loss', naturalEnemies: null },
      }),
      'pest.aphids.json': JSON.stringify(pest),
      'plant.replace-me.json': read('templates/plant.json'),
    },
    (path) => {
      const result = run(path)
      assert.equal(result.status, 1)
      for (const term of [
        'bad.json',
        'duplicate JSON key name',
        'odds',
        'disease.early-blight.json',
        'expected status draft',
        'plant.replace-me.json',
      ])
        assert.ok(result.stderr.includes(term), result.stderr)
    },
  )
})

test('evidence, local references, intervals and host links are checked across drafts', () => {
  const r = candidate('plant.cherry-belle')
  assert.equal(r.kind, 'plant')
  r.context.soil.ph = { min: 7, max: 5.5, claim: 'soil' }
  r.context.climate = 'root'
  r.context.regions.push(r.context.regions[0])
  r.sources[0].url = 'https://example.org/fake-citation'
  r.sources[0].accessed = '2024-02-31'
  r.claims[0].source = 'missing'
  r.claims.push(r.claims.find((claim) => claim.id === 'leaves')!)
  r.links.push({ target: 'plant.absent', relation: 'intercrop', claim: 'unknown' })
  r.links.push({ target: 'pest.aphids', relation: 'intercrop', claim: 'timing' })
  r.trials.push({
    endpoint: 'emergence',
    population: 'Fixture',
    setting: 'Field',
    intervention: 'Control',
    days: 10,
    successes: 12,
    sampleSize: 10,
    uncertainty: 'Unknown',
    claim: 'emergence',
  })
  const pest = candidate('pest.aphids')
  pest.claims = pest.claims.filter((c) => c.topic !== 'lookalike')
  withDrafts(
    {
      'plant.cherry-belle.json': JSON.stringify(r),
      'pest.aphids.json': JSON.stringify(pest),
      'duplicate.json': JSON.stringify(pest),
    },
    (path) => {
      const result = run(path)
      assert.equal(result.status, 1)
      for (const term of [
        'min exceeds max',
        'expected claim topic climate',
        'duplicate columbus',
        'public HTTPS',
        'invalid or future access date',
        'unknown source',
        'duplicate leaves',
        'missing target',
        'unknown claim',
        'invalid kinds',
        'trial must cite research',
        'successes exceed sample size',
        'missing topic lookalike',
        'duplicate pest.aphids',
      ])
        assert.ok(result.stderr.includes(term), result.stderr)
    },
  )
})
