// Offline. No source fetching, player data access, writes, or automatic promotion.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'

const root = fileURLToPath(new URL('../library/', import.meta.url))
const schema = JSON.parse(readFileSync(join(root, 'card.schema.json'), 'utf8'))
const validate = new Ajv({ allErrors: true, ownProperties: true }).compile(schema)

const errors = []
const report = (where, message) => errors.push(where + ' — ' + message)
const responseTopics = {
  cold: ['climate'],
  heat: ['climate'],
  water: ['water'],
  light: ['light'],
  crowding: ['impact', 'spacing'],
  roots: ['soil', 'growth', 'propagation'],
  canopy: ['light', 'growth', 'pruning'],
  nutrition: ['soil'],
  pollination: ['pollination'],
  quality: ['harvest', 'impact'],
  acclimation: ['propagation'],
  rotation: ['prevention'],
  residue: ['residue'],
  mulch: ['soil', 'water', 'prevention'],
}

function read(path) {
  if (statSync(path).size > 256 * 1024) throw new Error('card exceeds 256 KiB')
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  const data = JSON.parse(text)
  // JSON.parse keeps only the final occurrence of a key. Scan the already
  // valid JSON tokens, including quoted/escaped keys, to catch silent loss.
  const keySets = []
  for (const [token] of text.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}]/g)) {
    if (token === '{') keySets.push(new Set())
    else if (token === '}') keySets.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1))
      if (keySets.at(-1).has(key)) throw new Error('duplicate JSON key ' + key)
      keySets.at(-1).add(key)
    }
  }
  return data
}

function files(path) {
  if (!statSync(path).isDirectory()) return [path]
  const paths = []
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.isDirectory() || entry.isSymbolicLink())
      report(join(path, entry.name), 'use regular files in a single directory')
    else if (/\.json$/i.test(entry.name)) paths.push(join(path, entry.name))
  }
  if (!paths.length) report(path, 'no card JSON files found')
  return paths.sort()
}

function unique(records, where, key = (row) => row.id) {
  const result = new Map()
  for (const row of records) {
    const id = key(row)
    if (result.has(id)) report(where, 'duplicate ' + id)
    result.set(id, row)
  }
  return result
}

function batch(path, expectedStatus) {
  const cards = []
  for (const file of files(path)) {
    let card
    try {
      card = read(file)
    } catch (error) {
      report(file, error.message)
      continue
    }
    if (!validate(card)) {
      for (const error of validate.errors.slice(0, 12)) {
        const field = error.params.additionalProperty || ''
        report(file + error.instancePath, error.message + ' ' + field)
      }
      continue
    }
    if (basename(file) !== card.id + '.json') report(file, 'filename must be ' + card.id + '.json')
    if (!card.id.startsWith(card.kind + '.')) report(file, 'id prefix must match kind')
    if (card.status !== expectedStatus) report(file, 'expected status ' + expectedStatus)
    if (/\b(?:TODO|TBD|FIXME|REPLACE[_-]ME)\b/i.test(JSON.stringify(card)))
      report(file, 'unresolved placeholder')
    cards.push(card)
  }
  return unique(cards, path)
}

function sourceUrl(value) {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !value.includes('\\') &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) &&
      !/(^|\.)(example\.(com|net|org)|invalid|localhost|local|test|example)$/i.test(url.hostname)
    )
  } catch {
    return false
  }
}

function check(card, library) {
  const at = (path, message) => report(card.id + '/' + path, message)
  const sources = unique(card.sources, card.id + '/sources')
  const claims = unique(card.claims, card.id + '/claims')
  const topics = new Set(card.claims.map((c) => c.topic))
  const required = ['identification', 'observation']
  if (card.kind !== 'plant') required.push('lookalike', 'impact')
  for (const topic of required) if (!topics.has(topic)) at('claims', 'missing topic ' + topic)
  for (const src of sources.values()) {
    if (!sourceUrl(src.url)) at('sources/' + src.id, 'expected a public HTTPS source URL')
    const day = new Date(src.accessed + 'T00:00:00Z')
    if (Number.isNaN(+day) || day.toISOString().slice(0, 10) !== src.accessed || +day > Date.now())
      at('sources/' + src.id, 'invalid or future access date')
    if (!card.claims.some((c) => c.source === src.id)) at('sources/' + src.id, 'unused source')
  }
  for (const c of claims.values()) {
    if (!sources.has(c.source)) at('claims/' + c.id, 'unknown source ' + c.source)
    if (c.topic === 'trial' && !card.trials.some((t) => t.claim === c.id))
      at('claims/' + c.id, 'trial needs structured counts')
  }
  function cite(path, id, ...allowed) {
    if (id === null) return
    const c = claims.get(id)
    if (!c) at(path, 'unknown claim ' + id)
    else if (!allowed.includes(c.topic))
      at(path, 'expected claim topic ' + allowed.join(' or ') + ', got ' + c.topic)
  }
  function range(path, value, topic) {
    if (!value) return
    if (value.min > value.max) at(path, 'min exceeds max')
    cite(path, value.claim, topic)
  }
  const { regions, climate, soil } = card.context
  unique(regions, card.id + '/context/regions')
  unique(soil.textures, card.id + '/context/soil/textures')
  for (const region of regions) cite('context/regions/' + region.id, region.claim, 'region')
  cite('context/climate', climate, 'climate')
  for (const texture of soil.textures)
    cite('context/soil/textures/' + texture.id, texture.claim, 'soil', 'water')
  range('context/soil/ph', soil.ph, 'soil')
  for (const key of ['drainage', 'fertility', 'organicMatter'])
    cite('context/soil/' + key, soil[key], 'soil')

  if (card.kind === 'plant') {
    const p = card.plant
    if (p.catalog) {
      for (const key of ['type', 'breeding', 'heirloom', 'engineering'])
        cite('plant/catalog/' + key, p.catalog[key], 'identification')
      cite('plant/catalog/pollination', p.catalog.pollination, 'pollination')
      cite('plant/catalog/seedHarvest', p.catalog.seedHarvest, 'harvest')
    }
    cite('plant/habit', p.habit, 'growth')
    for (const key of ['light', 'water', 'propagation', 'pruning', 'residue'])
      cite('plant/' + key, p[key], key)
    for (const key of ['spacingCm', 'rowSpacingCm', 'seedSpacingCm', 'seedsPerSpot'])
      range('plant/' + key, p[key], 'spacing')
    range('plant/seedDepthCm', p.seedDepthCm, 'propagation')
    range('plant/successionDays', p.successionDays, 'propagation')
    range('plant/emergenceDays', p.emergenceDays, 'growth')
    range('plant/maturity', p.maturity, 'harvest')

    const { seedbed, thinning } = p
    cite('plant/seedbed/seedQuality', seedbed.seedQuality, 'germination')
    cite('plant/seedbed/moisture', seedbed.moisture, 'water')
    if (seedbed.directSowSoilF)
      cite('plant/seedbed/directSowSoilF', seedbed.directSowSoilF.claim, 'propagation')
    range('plant/seedbed/germinationDays', seedbed.germinationDays, 'germination')
    for (const key of ['cue', 'method']) cite('plant/thinning/' + key, thinning[key], 'thinning')
    for (const key of ['heightCm', 'keepPerSpot'])
      range('plant/thinning/' + key, thinning[key], 'thinning')
    if (thinning.heightCm && !thinning.cue)
      at('plant/thinning/heightCm', 'give the visible cue for this height')
    if (p.seedsPerSpot && thinning.keepPerSpot && thinning.keepPerSpot.max > p.seedsPerSpot.max)
      at('plant/thinning/keepPerSpot', 'cannot keep more seedlings than seeds sown at one spot')
    for (const [i, row] of p.responses.entries())
      cite('plant/responses/' + i + '/' + row.factor, row.claim, ...responseTopics[row.factor])
  } else if (card.kind === 'pest') {
    cite('pest/feeding', card.pest.feeding, 'impact')
    cite('pest/naturalEnemies', card.pest.naturalEnemies, 'interaction')
  } else if (card.kind === 'disease') {
    cite('disease/affectedPart', card.disease.affectedPart, 'observation')
    cite('disease/consequence', card.disease.consequence, 'impact')
  } else {
    cite('weed/lifeCycle', card.weed.lifeCycle, 'growth')
    cite('weed/competition', card.weed.competition, 'impact')
    cite('weed/wildlife', card.weed.wildlife, 'interaction')
    cite('weed/seedBank', card.weed.seedBank, 'growth')
  }
  if (card.kind !== 'plant') {
    const subject = card[card.kind]
    cite(card.kind + '/recheck', subject.recheck, 'scouting')
    cite(card.kind + '/prevention', subject.prevention, 'prevention')
  }

  if (card.kind !== 'plant' && card.trials.length)
    at('trials', 'only plant cards can include establishment trials')
  unique(card.trials, card.id + '/trials', (t) => t.claim)
  for (const t of card.trials) {
    cite('trials', t.claim, 'trial')
    if (sources.get(claims.get(t.claim)?.source)?.kind !== 'research')
      at('trials', 'trial must cite research')
    if (t.successes > t.sampleSize) at('trials', 'successes exceed sample size')
  }

  unique(card.links, card.id + '/links', (l) => l.relation + ' ' + l.target)
  for (const { target, relation, claim } of card.links) {
    const path = 'links/' + target
    cite(path, claim, relation === 'resembles' ? 'lookalike' : 'interaction', 'impact')
    if (target === card.id) at(path, 'self link')
    const peer = library.get(target)
    if (!peer) {
      at(path, 'missing target')
      continue
    }
    const compatible = {
      affects: ['pest', 'disease'].includes(card.kind) && ['plant', 'weed'].includes(peer.kind),
      intercrop: card.kind === 'plant' && peer.kind === 'plant',
      competes: ['plant', 'weed'].includes(card.kind) && ['plant', 'weed'].includes(peer.kind),
      benefits: true,
      resembles: true,
      'preys-on': card.kind === 'pest' && peer.kind === 'pest',
    }
    if (!compatible[relation]) at(path, 'invalid kinds for ' + relation)
  }
}

function main() {
  const args = process.argv.slice(2)
  if (args.length > 1 || args[0]?.startsWith('-'))
    throw new Error('Usage: node tools/check-cards.mjs [draft-file-or-directory]')
  const library = batch(join(root, 'cards'), 'reference')
  for (const card of library.values()) check(card, library)
  if (args.length && errors.length === 0) {
    const drafts = batch(resolve(args[0]), 'draft')
    for (const [id, card] of drafts) {
      const next = (library.get(id)?.revision || 0) + 1
      if (card.revision !== next) report(id, 'expected revision ' + next)
      library.set(id, card)
    }
    for (const card of library.values()) check(card, library)
    if (!errors.length)
      console.log('Drafts checked: ' + drafts.size + '. Human review required. No files changed.')
  }
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  } else {
    console.log(
      'Tilth field guide v2 — ' +
        library.size +
        ' cards passed structural checks. Sources still need editorial review.',
    )
  }
}
try {
  main()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
