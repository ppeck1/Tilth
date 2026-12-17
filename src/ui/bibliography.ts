import { climateSource } from '../core/weather.ts'
import { button, safe } from './controls.ts'
import { growingSteps } from './growing.ts'
import { sections, sectionOf } from './guideIndex.ts'
import { lessonById } from './lessons.ts'
import { cards } from './references.ts'

type Note = { subject: string; text: string; detail?: string }
type Entry = { title: string; href: string; notes: Note[] }

// Keep one link per destination. The same source can support many claims,
// each with its own scope, locator and review date.
function collect() {
  const entries = new Map<string, Entry>()
  function add([title, url]: readonly [string, string], note: Note) {
    const link = new URL(url)
    if (link.protocol !== 'https:') return
    const key = link.href.replace(/\/$/, '')
    const entry = entries.get(key) ?? { title, href: link.href, notes: [] }
    entry.notes.push(note)
    entries.set(key, entry)
  }
  for (const card of cards) {
    const subject = sections[sectionOf(card)] + ' · ' + card.name
    for (const claim of card.claims) {
      const source = card.sources.find((s) => s.id === claim.source)!
      add([source.publisher + ' · ' + source.title, source.url], {
        subject: subject + ' · ' + claim.topic,
        text: claim.text,
        detail: claim.scope + ' · ' + claim.locator + ' · Accessed ' + source.accessed,
      })
    }
  }
  for (const step of growingSteps) {
    for (const source of step.sources)
      add(source, { subject: 'How to grow plants · ' + step.title, text: source[0] })
  }
  for (const lesson of lessonById.values()) {
    for (const source of lesson.sources)
      add(source, { subject: lesson.title + ' · ' + lesson.topic, text: source[0] })
  }
  for (const [region, title] of [
    ['columbus', 'NOAA · Columbus, Ohio'],
    ['orlando', 'Florida Climate Center · Orlando, Florida'],
  ] as const) {
    add([title, climateSource({ region })], {
      subject: 'Weather · Climate normals, 1991–2020',
      text: 'Monthly temperature and precipitation averages inform the simulated daily forecast.',
    })
  }
  return Array.from(entries.values()).sort((a, b) => a.title.localeCompare(b.title, 'en'))
}

let entries: Entry[] | undefined
export function bibliography(back: string) {
  entries ??= collect()
  return `<div class="field-title"><h3>References</h3><small role="status"></small></div>
    <div class="field-nav">${button('list', '‹ ' + back)}</div>
    <small class="source-intro">These sources support garden notes and climate averages. Tilth’s rules and odds are simulated. External links open in a new tab.</small>
    <input type="search" placeholder="Search by crop, topic or publisher…" aria-label="Search references">
    <div class="source-list">${entries
      .map(
        ({ title, href, notes }) => `
    <details class="source-entry field-group">
      <summary>${safe(title)}</summary>
      <a href="${safe(href).replaceAll('"', '%22')}" target="_blank" rel="noopener noreferrer">${safe(new URL(href).hostname)} ↗</a>
      ${notes
        .map(
          ({ subject, text, detail }) => `<div class="source-note"><b>${safe(subject)}</b>
        ${text === title ? '' : '<p>' + safe(text) + '</p>'}${detail ? '<small>' + safe(detail) + '</small>' : ''}</div>`,
        )
        .join('')}
    </details>`,
      )
      .join('')}</div>
    <p class="no-results" hidden>No matches. Try a shorter term.</p>`
}

export function mountBibliography(reader: HTMLElement) {
  const field = reader.querySelector('input')!
  const rows = Array.from(reader.querySelectorAll<HTMLDetailsElement>('.source-entry'), (entry) => ({
    entry,
    title: (
      entry.querySelector('summary')!.textContent +
      ' ' +
      entry.querySelector('a')!.href
    ).toLowerCase(),
    notes: Array.from(entry.querySelectorAll<HTMLElement>('.source-note'), (el) => ({
      el,
      words: el.textContent.toLowerCase(),
    })),
  }))
  function find() {
    const terms = field.value.trim().toLowerCase().split(/\s+/)
    let hits = 0
    for (const { entry, title, notes } of rows) {
      const remaining = terms.filter((term) => !title.includes(term))
      for (const { el, words } of notes) el.hidden = !remaining.every((term) => words.includes(term))
      entry.hidden = notes.every(({ el }) => el.hidden)
      if (!entry.hidden) hits++
    }
    reader.querySelector<HTMLElement>('.no-results')!.hidden = hits > 0
    reader.querySelector<HTMLElement>('[role="status"]')!.textContent =
      hits + (hits === 1 ? ' source' : ' sources')
  }
  field.oninput = find
  find()
}
