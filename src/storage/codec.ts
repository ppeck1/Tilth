import {
  CATALOG_VERSION,
  SIMULATION_VERSION,
  products,
  validateGarden,
  type Garden,
} from '../core/index.ts'
import { editions } from './editions.ts'

// The byte and object budgets protect untrusted imports. They never veto an action.
const PAGE_SIZE = 2048
const MAX_MIB = 32
export const MAX_SAVE_BYTES = MAX_MIB * 1024 * 1024
const FORMAT = 'tilth.garden'
const SCHEMA = editions.length
const utf8 = new TextEncoder()

// Hash the same gameplay payload even if an editor reformats the file.
// SHA-256 here detects accidental corruption, not authorship.
async function checksum(value: unknown): Promise<string> {
  const canonical = JSON.stringify(value, (_, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    return Object.fromEntries(
      Object.keys(item)
        .sort()
        .map((key) => [key, item[key]]),
    )
  })
  const digest = await crypto.subtle.digest('SHA-256', utf8.encode(canonical))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function checkSize(text: string) {
  if (text.length > MAX_SAVE_BYTES || utf8.encode(text).length > MAX_SAVE_BYTES) {
    throw new Error(`This garden exceeds the ${MAX_MIB} MiB limit for this edition.`)
  }
}

// Bound the amount of work done by sorting, hashing and validating an import.
function checkStructure(root: unknown) {
  let count = 0
  function visit(item: unknown, depth: number) {
    if (++count > 650_000 || depth > 16) throw new Error('This garden is too complex to open.')
    if (item !== null && typeof item === 'object') {
      if (Array.isArray(item) && item.length > 60_000) throw new Error('Too many garden records.')
      for (const value of Object.values(item)) visit(value, depth + 1)
    }
  }
  visit(root, 0)
}

export async function encodeGarden(garden: Garden): Promise<string> {
  // A sweep records up to 36 inspections. Each scout object adds four
  // nodes, so reserve space for the rest of the state in ecology gardens.
  const compact =
    !!garden.memory &&
    (garden.commands.length > 5000 || garden.journal.length > (garden.ecology ? 30_000 : 45_000))
  // Page the ordered receipts. All pages and the working tail are covered by the
  // same checksum. The engine still replays every receipt, including retries.
  const pages: Garden['commands'][] = []
  if (garden.commands.length > 5000) {
    for (let i = 0; i + PAGE_SIZE <= garden.commands.length; i += PAGE_SIZE)
      pages.push(garden.commands.slice(i, i + PAGE_SIZE))
  }
  const { journal, ...state } = garden
  const payload = {
    format: FORMAT,
    schema: SCHEMA,
    kind: 'personal',
    simulation: SIMULATION_VERSION,
    catalog: CATALOG_VERSION,
    catalogHash: await checksum(products),
    exportedAt: new Date().toISOString(),
    eventCursor: garden.journal.length,
    ...(compact ? { journalMode: 'replay', journalHash: await checksum(journal) } : {}),
    ...(pages.length ? { historyPages: pages } : {}),
    garden: {
      ...(compact ? state : garden),
      ...(pages.length ? { commands: garden.commands.slice(pages.length * PAGE_SIZE) } : {}),
    },
  }
  checkStructure(payload)
  const text = JSON.stringify({ ...payload, checksum: await checksum(payload) })
  checkSize(text)
  return text
}

export async function decodeGarden(text: string): Promise<Garden> {
  checkSize(text)
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error('Could not read this file. Choose an intact .garden backup.')
  }
  if (!file || typeof file !== 'object' || Array.isArray(file)) throw new Error('Invalid garden file.')
  checkStructure(file)
  const { checksum: expected, ...payload } = file as Record<string, unknown>
  if (payload.format !== FORMAT || payload.kind !== 'personal') {
    throw new Error('Choose a personal Tilth .garden backup.')
  }
  const schema = payload.schema
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1 || schema > SCHEMA)
    throw new Error('Unsupported garden format. Open it in its original edition of Tilth.')
  const edition = editions[schema - 1]
  if (
    payload.simulation !== edition.simulation ||
    payload.catalog !== edition.catalog ||
    payload.catalogHash !== (await checksum(edition.products))
  ) {
    throw new Error(
      'This garden requires a different simulation or nursery catalog. Try the original edition of Tilth.',
    )
  }
  if (typeof expected !== 'string' || expected !== (await checksum(payload))) {
    throw new Error('The garden checksum does not match. Try another backup.')
  }
  if (typeof payload.exportedAt !== 'string' || !Number.isFinite(Date.parse(payload.exportedAt))) {
    throw new Error('This backup has an invalid export date.')
  }
  const compact = payload.journalMode === 'replay'
  if (payload.journalMode !== undefined && (!compact || schema < 7))
    throw new Error('Unknown garden journal format.')
  const pages = payload.historyPages
  let snapshot = payload.garden
  if (pages !== undefined) {
    const tail = (snapshot as Garden)?.commands
    if (
      schema !== SCHEMA ||
      !Array.isArray(pages) ||
      !pages.length ||
      !pages.every((page) => Array.isArray(page) && page.length === PAGE_SIZE) ||
      !Array.isArray(tail) ||
      tail.length >= PAGE_SIZE
    )
      throw Error('Invalid garden history pages.')
    snapshot = { ...(snapshot as Garden), commands: pages.flat().concat(tail) }
  }
  const garden = validateGarden(snapshot, edition.legacy, compact)
  if (compact && payload.journalHash !== (await checksum(garden.journal)))
    throw new Error('The garden journal could not be reconstructed.')
  if (payload.eventCursor !== garden.journal.length) throw new Error('The garden journal is incomplete.')
  return garden
}
