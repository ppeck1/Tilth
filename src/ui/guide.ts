import type { Card, Claim, Range, Response } from '../../library/card'
import {
  dateLabel,
  developmentalStage,
  isZinnia,
  handPickIssue,
  canPrune,
  observe,
  productFor,
  availableProducts,
  spent,
  plantsIn,
  plantLabel,
  seedbedTemperature,
  soilProfiles,
  weather,
  type Garden,
  type Placed,
  thinnable,
} from '../core/index.ts'
import { button, regionName, safe, show, type Actions, type Play } from './controls.ts'
import { depthCaption } from './plantingNotes.ts'
import { specimen } from './specimens.ts'
import { icon } from './icons.ts'
import { visibleStage } from './observations.ts'
import { wholePlant, zinniaKey } from './wholePlant.ts'
import { pickAphids, prune, thinning } from './directCare.ts'
import { zinniaPanel } from './zinnia.ts'
import { drawScoutLeaf } from './scoutLeaf.ts'
import { harvestCue } from './seedChoice.ts'
import { lessons, lessonById, type Lesson } from './lessons.ts'
import { concepts } from './concepts.ts'
import { growingSteps, volunteers } from './growing.ts'
import { categories, categoryOf, sections, sectionOf } from './guideIndex.ts'
import { bibliography, mountBibliography } from './bibliography.ts'
import './guide.css'

import { cards, byId } from './references.ts'
function cardRole(g: Garden, c: Card) {
  if (c.kind === 'plant' && availableProducts(g).some((item) => c.id === 'plant.' + item.cultivar))
    return 'In the nursery'
  if (c.id === 'pest.aphids' && g.ecology) return 'On radishes'
  if (c.id === 'disease.early-blight' || c.id === 'weed.common-chickweed') return 'Compare signs'
  return 'Reference only'
}
function quickFacts(card: Card) {
  if (card.kind !== 'plant') return ''
  const { seedDepthCm, spacingCm, maturity } = card.plant
  function range(r: Range, divide = 1) {
    const number = (n: number) => String(Number((n / divide).toFixed(3)))
    return r.min === r.max ? number(r.min) : number(r.min) + '–' + number(r.max)
  }
  const rows = [
    seedDepthCm && ['Seed depth', range(seedDepthCm, 2.54) + ' in'],
    spacingCm && ['Final spacing', range(spacingCm, 2.54) + ' in'],
    maturity && [
      maturity.from === 'sowing' ? 'From sowing' : 'From transplant',
      range(maturity) + ' days',
    ],
  ]
  if (!rows.some(Boolean)) return ''
  return (
    '<dl class="field-facts">' +
    rows.map((pair) => (pair ? `<div><dt>${pair[0]}</dt><dd>${pair[1]}</dd></div>` : '')).join('') +
    '</dl>'
  )
}
function picture(id: string) {
  return `<canvas width="48" height="48" aria-hidden="true" data-specimen="${id}"></canvas>`
}
function paint(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLCanvasElement>('canvas[data-specimen]'))
    specimen(el, el.dataset.specimen!)
}

function fact(c: Claim) {
  return `<div class="field-fact">${safe(c.text)}</div>`
}
function entryType(card: Card) {
  const key = card.kind === 'plant' ? card.plant.catalog?.type : null
  return card.claims.find((c) => c.id === key)?.text
}
function seedNotes(card: Card) {
  if (card.kind !== 'plant' || !card.plant.catalog) return ''
  const catalog = card.plant.catalog
  const labels = [
    ['Seed type', catalog.breeding],
    ['Heritage', catalog.heirloom],
    ['GE status', catalog.engineering],
  ]
  function label(id: string | null) {
    return safe(card.claims.find((c) => c.id === id)?.text ?? 'Unknown')
  }
  return `<details class="field-group seed-notes"><summary>Pollination &amp; seed</summary>
    <p><b>Pollen</b> · ${label(catalog.pollination)}</p>
    <p><b>Saving seed</b> · ${label(catalog.seedHarvest)}</p>
    ${card.claims
      .filter((c) => c.topic === 'pollination' && c.id !== catalog.pollination)
      .map(fact)
      .join('')}
    ${
      card.id === 'plant.garden-zinnia'
        ? '<p>Tilth uses a fictional open-pollinated mix.</p>'
        : `<small>Supplier labels · Unverified details stay unknown.</small><dl>${labels.map(([name, id]) => `<div><dt>${name}</dt><dd>${label(id)}</dd></div>`).join('')}</dl>`
    }</details>`
}
type PlotLink = (index: number, plantingId: string) => void
// Select editorial claims by the stages actually present. A seed that has yet
// to emerge gets seedbed guidance. Only visible plants get thinning advice.
function currentCare(card: Card, crops: Placed[], crowded: boolean) {
  if (card.kind !== 'plant' || !crops.length) return ''
  const { plant } = card
  const stages = new Set<Response['stage']>()
  const selected = new Set<string | null | undefined>()
  if (crowded || crops.some((p) => p.stage === 'sprout')) {
    selected.add(plant.thinning.cue)
    selected.add(plant.thinning.method)
    selected.add(plant.spacingCm?.claim)
  }
  for (const crop of crops) {
    const stage = developmentalStage(crop)
    if (isZinnia(crop) && crop.heads) {
      stages.add('flowering')
      if (crop.heads.some((h) => h.stage === 'dry')) stages.add('harvest')
    } else if (spent(crop)) stages.add('postharvest')
    else if (crop.stage === 'ready') stages.add('harvest')
    else if (stage === 'flowering') stages.add('flowering')
    else if (stage === 'fruit-set' || stage === 'filling' || stage === 'ripening') stages.add('fruiting')
    else if (stage === 'true-leaves') stages.add('seedling')
    else if (crop.stage === 'sown') {
      stages.add('sowing')
      stages.add('emergence')
      stages.add('germination')
      selected.add(plant.seedbed.directSowSoilF?.claim)
      selected.add(plant.seedbed.moisture)
      selected.add(plant.emergenceDays?.claim)
    } else if (crop.stage === 'sprout') stages.add('seedling')
    else if (crop.establishment === 'waiting') stages.add('transplant')
    else stages.add('vegetative')
  }
  for (const item of plant.responses) if (stages.has(item.stage)) selected.add(item.claim)
  const facts = Array.from(selected).flatMap((id) => {
    const claim = card.claims.find((c) => c.id === id)
    return claim ? [fact(claim)] : []
  })
  return facts.length
    ? `<details class="field-group" ${crowded ? 'open' : ''}><summary>${crowded ? 'Thinning and care' : 'Care for your current plants'}</summary>${facts.join('')}</details>`
    : ''
}
function localNotes(g: Garden, card: Card, actions: Actions, link?: PlotLink) {
  const soil = g.soil && soilProfiles[g.soil]
  const { high, low } = weather(g, g.day)
  const region = card.context.regions.find((r) => r.id === g.region)?.claim
  const texture = card.context.soil.textures.find((r) => r.id === g.soil)?.claim
  const ids = new Set([region, texture, card.context.climate, card.context.soil.drainage])
  const notes = card.claims.filter((c) => ids.has(c.id))
  const crops: Placed[] = []
  let crowded = false
  const plots = g.beds.flatMap((bed, i) => {
    const residents = plantsIn(bed)
    const gap = card.kind === 'plant' ? card.plant.spacingCm?.min : undefined
    return residents
      .filter((p) => 'plant.' + productFor(p.productId).cultivar === card.id)
      .map((p, j) => {
        crops.push(p)
        if (
          p.stage !== 'sown' &&
          productFor(p.productId).form === 'seed' &&
          (thinnable(bed, p).length > 1 ||
            (gap &&
              residents.some(
                (q) =>
                  q.id !== p.id &&
                  q.productId === p.productId &&
                  q.stage !== 'sown' &&
                  Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn) * 2.54 < gap,
              )))
        )
          crowded = true
        const name = 'Plot ' + (i + 1) + ' · ' + plantLabel(p)
        const key = 'field-plot-' + i + '-' + j
        if (link) actions[key] = () => link(i, p.id)
        const temp =
          !g.living && g.seedbeds && p.stage === 'sown'
            ? ` · Modeled seedbed ${seedbedTemperature(g, bed, p.depthIn)}°F`
            : ''
        return `<div>${link ? button(key, name + ' ›') : '<b>' + name + '</b>'}<small>${visibleStage(g, p)}${temp}</small></div>`
      })
  })
  const locations = plots.length ? `<div class="field-plots">${plots.join('')}</div>` : ''
  return `<div class="site-strip"><b>${regionName(g)} · ${dateLabel(g.day)}</b>
 ${g.living ? '' : `<small>${soil ? soil.name + ' · ' + soil.sand + '% sand / ' + soil.silt + '% silt / ' + soil.clay + '% clay' : 'Hand watering only'}</small>`}
 <small>Simulated air · ${low}–${high}°F today</small>
 ${plots.length > 6 ? `<details><summary>${plots.length} in the garden</summary>${locations}</details>` : locations}</div>
 ${currentCare(card, crops, crowded)}
 ${notes.map(fact).join('')}
 ${region ? '' : '<p>Local occurrence and timing are unknown here.</p>'}
 <small>Regional guidance is approximate. ${g.living ? 'Use soil tests for a dated reading of your plot.' : 'Soil temperature is a game estimate. Soil pH is unknown. N points track game resources.'}</small>`
}
function fieldNotes(card: Card) {
  const catalog = card.kind === 'plant' ? card.plant.catalog : undefined
  const inHeader = catalog
    ? [catalog.type, catalog.breeding, catalog.heirloom, catalog.engineering, catalog.seedHarvest]
    : []
  const sections = [
    ['Sowing and thinning', ['propagation', 'germination', 'spacing', 'thinning']],
    ['What to look for', ['identification', 'observation', 'lookalike']],
    ['What to check next', ['scouting', 'prevention']],
    ['Growth and harvest', ['growth', 'pollination', 'pruning', 'harvest']],
    ['Growing conditions', ['climate', 'light', 'soil', 'water', 'region']],
    ['Effects on the garden', ['interaction', 'impact', 'residue']],
    ['Study results', ['trial']],
  ] as const
  let first = true
  const groups = sections.map(([name, topics]) => {
    const rows = card.claims.filter(
      (c) =>
        !inHeader.includes(c.id) &&
        !(catalog && c.topic === 'pollination') &&
        (topics as readonly string[]).includes(c.topic),
    )
    const expanded = first
    if (rows.length) first = false
    return rows.length
      ? `<details class="field-group" ${expanded ? 'open' : ''}><summary>${name}</summary>${rows.map(fact).join('')}</details>`
      : ''
  })
  const studies = card.trials.map(
    (t) =>
      `<p>${safe(t.endpoint)} · ${t.successes}/${t.sampleSize} at day ${t.days} in ${safe(t.population)}. ${safe(t.setting)} · ${safe(t.intervention)}. ${safe(t.uncertainty)}</p>`,
  )
  return (
    quickFacts(card) +
    seedNotes(card) +
    groups.join('') +
    studies.join('') +
    `<details class="field-group"><summary>What’s uncertain</summary>${card.unknowns.map((u) => '<p>' + safe(u) + '</p>').join('')}</details>`
  )
}

const growing = 'tilth.growing'
const growingTitle = 'How to grow plants'
function growingDetail(listLabel: string) {
  return `<div class="field-head lesson-head">${icon('sprout')}<div>
    <small>Field guide · Start here</small><h3>${growingTitle}</h3></div></div>
    <div class="field-nav">${button('list', '‹ ' + listLabel)}</div>
    <div class="lesson-body">
    <p>Start small. Try one row and keep a note of what you see. Open a step for a garden principle and a way to try it in Tilth.</p>
    ${growingSteps
      .map(
        (step, i) => `<details class="field-group field-step" ${i === 0 ? 'open' : ''}>
      <summary>${i + 1}. ${step.title}</summary>
      <p>${step.idea}</p>
      <div class="site-strip"><b>Try it in Tilth</b><p>${step.try}</p></div>
      </details>`,
      )
      .join('')}
    <small>Inspired by Paul Peck’s Practical Gardening Guide. The exercises use Tilth’s simulation.</small>
    </div>`
}
function lessonLabel(lesson: Lesson) {
  if (lesson === volunteers) return 'Plants · Volunteers &amp; weeds'
  return concepts.includes(lesson) ? 'Garden concepts' : 'Playing Tilth'
}
function lessonDetail(lesson: Lesson, listLabel: string, demo: boolean) {
  return `<div class="field-head lesson-head">${icon(lesson.icon)}<div>
    <small>Field guide · ${lessonLabel(lesson)}</small><h3>${safe(lesson.title)}</h3></div></div>
    <div class="field-nav">${button('list', '‹ ' + listLabel)}</div>
    <div class="lesson-body">
      ${lesson.id === 'tilth.zinnia' ? zinniaKey() : ''}
      ${demo ? '<small>This garden uses earlier practice rules. Open a current garden to try these controls.</small>' : ''}
      <h3>In Tilth</h3>
      ${lesson.play.map((line) => `<p>${safe(line)}</p>`).join('')}
      <div class="site-strip"><b>Try it</b><p>${safe(lesson.experiment)}</p></div>
      <h3>From the garden</h3>
      <p>${safe(lesson.evidence)}</p>
      <small>Timing and equipment behavior in Tilth are game rules.</small>
    </div>`
}

// A device owns the screen and navigation. Only the filters, scroll position
// and selected card belong to this reader. It never opens its own dialog.
export function createGuide(refresh: () => void, first?: string, listTitle = 'Field guide') {
  let filter = ''
  let query = ''
  let card = first ? byId.get(first) : undefined
  let lesson = first ? lessonById.get(first) : undefined
  let introduction = first === growing
  let references = first === 'references'
  let expanded = new Set<string>()
  let local = false
  let listScroll = 0
  let listPane: HTMLElement | undefined

  function select(id?: string, here = false) {
    if (listPane) {
      listScroll = listPane.scrollTop
      if (!query.trim())
        expanded = new Set(
          Array.from(
            listPane.querySelectorAll<HTMLElement>('[data-shelf][open]'),
            (el) => el.dataset.shelf!,
          ),
        )
    }
    card = id ? byId.get(id) : undefined
    lesson = id ? lessonById.get(id) : undefined
    introduction = id === growing
    references = id === 'references'
    local = here
  }
  function jump(id?: string, here = false) {
    select(id, here)
    refresh()
  }
  function list(g: Garden, actions: Actions) {
    const tabs = Object.entries({
      all: 'All',
      ...categories,
      concepts: 'Concepts',
      play: 'Playing Tilth',
    }).map(([kind, name]) => {
      actions[kind] = () => {
        filter = kind === 'all' ? '' : kind
        listScroll = 0
        expanded.clear()
        refresh()
      }
      return `<button type="button" data-do="${kind}" aria-pressed="${kind === (filter || 'all')}">${name}</button>`
    })
    function cardRow(c: Card) {
      actions[c.id] = () => jump(c.id)
      return `<button type="button" class="field-row" data-do="${c.id}">${picture(c.id)}<span><small>${cardRole(g, c)}</small>${safe(c.name)}<i>${safe(entryType(c) ?? c.scientificName ?? '')}</i></span></button>`
    }
    function lessonRow(item: Lesson) {
      actions[item.id] = () => jump(item.id)
      return `<button type="button" class="field-row lesson-row" data-do="${item.id}">${icon(item.icon)}<span><small>${lessonLabel(item)}</small>${safe(item.title)}<i>${safe(item.topic)}</i></span></button>`
    }
    function shelf(id: string, name: string, rows: string, art: string) {
      return `<details class="field-shelf" data-shelf="${id}"><summary data-do="${id}">${art}<span>${safe(name)}</span><b></b></summary>
       <div class="field-list">${rows}</div></details>`
    }
    const groups = Object.entries(categories).map(([key, title]) => {
      if (filter && filter !== key) return ''
      const family = cards.filter((c) => categoryOf(c) === key)
      const items = Object.entries(sections)
        .map(([id, name]) => {
          const members = family.filter((c) => sectionOf(c) === id)
          if (!members.length) return ''
          const rows = (id === 'weed' ? lessonRow(volunteers) : '') + members.map(cardRow).join('')
          return shelf(id, name, rows, picture(members[0].id))
        })
        .join('')
      return `<div class="field-family">${filter ? '' : '<h3>' + title + '</h3>'}${items}</div>`
    })
    const topics = [
      ['concepts', 'Garden concepts', concepts],
      ['play', 'Playing Tilth', lessons],
    ] as const
    const guides = topics.map(([key, title, entries]) => {
      const rows = entries.map(lessonRow).join('')
      return !filter
        ? shelf('more-' + key, title, rows, icon('book'))
        : filter === key
          ? '<div class="field-list">' + rows + '</div>'
          : ''
    })
    actions[growing] = () => jump(growing)
    actions.references = () => jump('references')
    const intro =
      !filter || filter === 'play'
        ? `<button type="button" class="field-row lesson-row field-first" data-do="${growing}">${icon('sprout')}<span><small>Start here · 7 steps</small>${growingTitle}</span></button>`
        : ''
    const packets = filter === 'plant' ? lessonRow(lessonById.get('tilth.packets')!) : ''
    return `<div class="field-title"><h3>${safe(listTitle)}</h3>${button('references', 'References')}</div>
   <input type="search" placeholder="Find a plant, sign or question…" aria-label="Search field guide">
   <div class="field-nav field-tabs" role="group" aria-label="Card type">${tabs.join('')}</div>
   <small class="field-count" role="status"></small>
   ${intro}${groups.join('')}${packets}${guides.join('')}<p class="no-results" hidden>No matches. Try a shorter search or all topics.</p>`
  }
  function detail(g: Garden, actions: Actions, current: Card, link?: PlotLink) {
    actions.list = () => jump()
    actions.here = () => jump(current.id, true)
    actions.notes = () => jump(current.id)
    const concept = current.id === 'plant.garden-zinnia' ? lessonById.get('tilth.zinnia') : undefined
    if (concept) actions[concept.id] = () => jump(concept.id)
    const links = cards.flatMap((origin) =>
      origin.links.flatMap((edge) => {
        if (origin !== current && edge.target !== current.id) return []
        const target = origin === current ? byId.get(edge.target) : origin
        if (!target) return []
        actions[target.id] = () => jump(target.id)
        const claim = origin.claims.find((c) => c.id === edge.claim)!
        return [`<div class="field-link">${button(target.id, safe(target.name))}${fact(claim)}</div>`]
      }),
    )
    return `<div class="field-head">${picture(current.id)}<div><small>${safe(sections[sectionOf(current)])} · ${cardRole(g, current)}</small>
    <h3>${safe(current.name)}</h3>${entryType(current) ? '<b>' + safe(entryType(current)!) + '</b>' : ''}<i>${safe(current.scientificName ?? '')}</i></div></div>
    <div class="field-nav" role="group" aria-label="Card view">
      <button type="button" data-do="list">‹ ${filter || query ? 'Results' : 'All cards'}</button>
      <button type="button" data-do="notes" aria-pressed="${!local}">Notes</button>
      <button type="button" data-do="here" aria-pressed="${local}">In my garden</button></div>
    ${concept ? `<div class="field-nav">${button(concept.id, safe(concept.title), concept.icon)}</div>` : ''}
    ${local ? localNotes(g, current, actions, link) : fieldNotes(current)}
    ${links.length ? '<details class="field-group"><summary>Related cards</summary>' + links.join('') + '</details>' : ''}`
  }

  function body(g: Garden, actions: Actions, link?: PlotLink) {
    if (lesson || introduction || references) actions.list = () => jump()
    const back = filter || query ? 'Results' : 'Field guide'
    return `<div class="field reader">${references ? bibliography(back) : introduction ? growingDetail(back) : lesson ? lessonDetail(lesson, back, !g.living) : card ? detail(g, actions, card, link) : list(g, actions)}</div>`
  }
  function mount(root: HTMLElement) {
    const reader = root.querySelector<HTMLElement>('.reader')!
    paint(reader)
    listPane = undefined
    if (references) return mountBibliography(reader)
    const search = reader.querySelector('input')
    if (!search) return
    search.value = query
    function find() {
      query = search!.value
      let count = 0
      const needle = query.trim().toLowerCase()
      const terms = needle.split(/\s+/)
      for (const row of reader.querySelectorAll<HTMLElement>('.field-row')) {
        const id = row.dataset.do!
        const item = byId.get(id)
        const topic = lessonById.get(id)
        const words = item
          ? [
              item.name,
              item.scientificName,
              sections[sectionOf(item)],
              sectionOf(item) === 'asian' ? 'leafy greens' : '',
              ...item.claims.flatMap((c) => [c.topic, c.text]),
            ]
          : topic
            ? [topic.title, topic.topic, topic.evidence, ...topic.play, topic.experiment]
            : [growingTitle, ...growingSteps.flatMap((s) => [s.title, s.idea, s.try])]
        const haystack = words.join(' ').toLowerCase()
        // A determinate search must not also return every indeterminate vine.
        row.hidden = !terms.every((term) =>
          term === 'determinate' ? /\bdeterminate\b/.test(haystack) : haystack.includes(term),
        )
        if (!row.hidden) count++
      }
      for (const group of reader.querySelectorAll<HTMLDetailsElement>('[data-shelf]')) {
        const hits = group.querySelectorAll('.field-row:not([hidden])').length
        group.hidden = !hits
        group.open = !!hits && (!!needle || expanded.has(group.dataset.shelf!))
        group.querySelector('summary b')!.textContent = String(hits)
      }
      for (const family of reader.querySelectorAll<HTMLElement>('.field-family'))
        family.hidden = !family.querySelector('[data-shelf]:not([hidden])')
      reader.querySelector<HTMLElement>('.no-results')!.hidden = count > 0
      reader.querySelector<HTMLElement>('[role="status"]')!.textContent =
        count + (count === 1 ? ' entry' : ' entries')
    }
    search.oninput = find
    find()
    listPane = reader.closest<HTMLElement>('.phone-content, .pc-scroll, dialog') ?? undefined
    // show() first focuses the device header. Restore the card list after that.
    if (listScroll)
      queueMicrotask(() => {
        if (listPane) listPane.scrollTop = listScroll
      })
  }
  return { body, mount, select }
}

function leafDetail(g: Garden, plant: Placed, view: ReturnType<typeof observe>, compare?: Card) {
  if (view.sign === 'seed') return ''
  if (g.ecology && plant.seedStage === 'dry-pods') return `<p>${safe(view.text)}</p>`
  const followUp = view.followUp ? `<p class="recheck">${safe(view.followUp)}</p>` : ''
  const link = compare ? button('compare', 'Compare signs', 'phone') : ''
  if (view.scout)
    return `<div class="field-head leaf-detail" data-scout>
      <canvas width="80" height="80" aria-hidden="true"></canvas>
      <div><small>Leaf detail · One shoot</small>
        <p class="sighting">${safe(view.text)}</p>${followUp}</div>
    </div>`
  return `<div class="field-head leaf-detail">${picture(view.sign)}<div><small>Leaf detail</small><p>${safe(view.text)}</p>${followUp}</div></div>
    <small>Practice observation · Leaf signs help you compare possible causes. They don’t confirm a diagnosis or change growth.</small>
    ${compare ? (g.living ? `<div class="inline">${link}</div>` : `<div class="compare-sign"><b>Compare with ${safe(compare.name)}</b>${fact(compare.claims.find((c) => c.topic === 'lookalike')!)}${link}</div>`) : ''}`
}

export function magnify(
  g: Garden,
  play: Play,
  i: number,
  id: string,
  back: (g: Garden) => void,
  guide: (g: Garden, back: () => void, card?: string) => void,
) {
  const bed = g.beds[i]
  const plant = plantsIn(bed).find((p) => p.id === id)!
  const view = observe(g, bed, id)
  const candidate = {
    clusters: 'pest.aphids',
    spots: 'disease.early-blight',
    clear: '',
    seed: '',
  }[view.sign]
  const compare = byId.get(candidate)
  const again = () => magnify(g, play, i, id, back, guide)
  const flower = isZinnia(plant)
  const cue = flower
    ? `<div class="harvest-cue"><b>${safe(view.text)}</b></div>
       ${plant.heads ? button('flowers', 'Tend flowers', 'flower', 'primary') : ''}`
    : `<div class="harvest-cue"><b>${visibleStage(g, plant)}</b>${g.memory ? `<p>${harvestCue(g, bed, plant)}</p>` : ''}</div>
       ${g.memory && plant.stage === 'ready' && !spent(plant) ? button('seed-guide', 'Food or seed?', 'book') : ''}`
  const learn = flower
    ? button('zinnia-guide', 'Flowers or seed?', 'book')
    : g.living
      ? button('scouting', 'Scouting guide', 'book')
      : ''
  const group = thinnable(bed, plant)
  const issue = view.scout?.aphids ? handPickIssue(g, bed, plant) : ''
  const direct = `<div class="inline">${view.scout?.aphids ? (issue ? '<small>' + safe(issue) + '</small>' : button('hand-pick', 'Brush off aphids', 'sprout', 'primary')) : ''}${group.length > 1 ? button('thin', 'Thin seedlings', 'sprout') : ''}${canPrune(plant) && (plant.upper || plant.lower) ? button('prune', 'Side shoots', 'sprout') : ''}</div>`
  const root = show(
    'Magnifying glass',
    `
 <div class="lens-view">${wholePlant(plant, view.sign, view.scout)}<div><small>Plot ${i + 1} · ${dateLabel(g.day)}</small>
 <h3>${productFor(plant.productId).name}</h3><small>${plantLabel(plant)}${depthCaption(plant.productId, plant.depthIn)}</small>
 ${cue}</div></div>
 ${flower ? '' : leafDetail(g, plant, view, compare)}
 ${direct}
 ${view.ground ? `<div class="field-head">${picture('volunteer')}<div><b>At soil level</b><p>${view.ground}</p></div></div>` : ''}
 <details class="garden-extra lens-extra"><summary>Field guide</summary><div class="inline">${button('crop', 'Plant card', 'sprout')}${view.scout && compare ? button('compare', 'Compare signs', 'phone') : ''}${view.scout ? button('control-guide', 'Pest control', 'book') : learn}${view.ground ? button('ground', 'Compare chickweed', 'phone') : ''}</div></details>
 <footer>${button('back', 'Back to plot')}${button('log', view.logged ? 'Logged today' : 'Log observation', 'check', 'primary', view.logged)}</footer>`,
    {
      back: () => back(g),
      log: () =>
        play({ type: 'inspect', bedId: bed.id, plantingId: plant.id }, (next) =>
          magnify(next, play, i, id, back, guide),
        ),
      'hand-pick': () => pickAphids(g, i, id, play, (next) => magnify(next, play, i, id, back, guide)),
      thin: () => thinning(g, i, plant, play, back),
      prune: () => prune(g, bed, plant, play, back),
      flowers: () => zinniaPanel(g, bed, plant, play, back),
      'zinnia-guide': () => guide(g, again, 'tilth.zinnia'),
      'seed-guide': () => guide(g, again, 'tilth.seeds'),
      'control-guide': () => guide(g, again, 'tilth.control'),
      scouting: () => guide(g, again, 'tilth.scouting'),
      compare: () => guide(g, again, candidate),
      crop: () => guide(g, again, 'plant.' + productFor(plant.productId).cultivar),
      ground: () => guide(g, again, 'weed.common-chickweed'),
    },
    'wide field',
    'lens',
  )
  paint(root)
  if (view.scout) drawScoutLeaf(root.querySelector<HTMLCanvasElement>('[data-scout] canvas')!, view.scout)
}
