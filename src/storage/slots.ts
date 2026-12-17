import { CATALOG_VERSION, SIMULATION_VERSION, validateGarden, type Garden } from '../core/index.ts'
import { editions } from './editions.ts'

/** Slot identity and write revision are local. Copies keep the original world's identity. */
export interface Slot {
  simulation: string
  id: string
  revision: number
  updatedAt: number
  garden: Garden
  checkpoints: Garden[]
}

interface SavedSlot extends Slot {
  catalog: string
}

// Every checkpoint is an earlier position in this garden's command log.
// Keep the head for verification and for the title screen, but store neither
// a derived journal nor a second copy of the history in a long-running slot.
interface ArchivedSlot extends Omit<SavedSlot, 'garden' | 'checkpoints'> {
  archive: 1
  garden: Omit<Garden, 'journal'>
  eventCursor: number
  checkpoints: {
    revision: number
    eventCursor: number
    // Optional for archives created before v0.17. Keep the expected state
    // independent of the head, without duplicating the two large logs.
    state?: Omit<Garden, 'commands' | 'journal'>
  }[]
}

type StoredSlot = SavedSlot | ArchivedSlot

function checkBranch({ garden, checkpoints }: SavedSlot, legacy = false) {
  if (!Array.isArray(checkpoints) || checkpoints.length > 4)
    throw new Error('Invalid garden checkpoints.')
  // A fork can share a world ID with its source. Offsets only make sense
  // when every checkpoint belongs to this exact branch of the history.
  // Older full saves could include a snapshot of the current action as
  // the first checkpoint. All later snapshots must still be earlier.
  let previous = legacy ? garden.revision + 1 : garden.revision
  for (const checkpoint of checkpoints) {
    if (
      checkpoint.worldId !== garden.worldId ||
      checkpoint.revision >= previous ||
      checkpoint.commands.some(
        (command, i) =>
          command !== garden.commands[i] &&
          JSON.stringify(command) !== JSON.stringify(garden.commands[i]),
      )
    )
      throw new Error('Open this garden in a new slot to keep the current save.')
    previous = checkpoint.revision
  }
}

function archive(slot: SavedSlot): StoredSlot {
  const { garden, checkpoints, ...metadata } = slot
  checkBranch(slot)
  if (!garden.memory || (garden.revision < 512 && garden.journal.length < 4096)) return slot
  const { journal, ...head } = garden
  return {
    ...metadata,
    archive: 1,
    garden: head,
    eventCursor: journal.length,
    checkpoints: checkpoints.map(({ commands, journal, ...state }) => ({
      revision: state.revision,
      eventCursor: journal.length,
      ...(state.memory ? { state: structuredClone(state) } : {}),
    })),
  }
}

function editionFor(slot: StoredSlot) {
  const edition = editions.find((item) => item.simulation === slot.simulation)
  if (!edition || slot.catalog !== edition.catalog) {
    throw new Error('This garden requires a different edition of Tilth.')
  }
  return edition
}

function restore(slot: StoredSlot, verifySnapshots = true): SavedSlot {
  const edition = editionFor(slot)
  if (!Number.isSafeInteger(slot.revision) || slot.revision < 1)
    throw new Error('Invalid local save revision.')
  if (!('archive' in slot)) {
    validateGarden(slot.garden, edition.legacy)
    if (verifySnapshots) {
      checkBranch(slot, !!edition.legacy)
      for (const snapshot of slot.checkpoints) validateGarden(snapshot, edition.legacy)
    }
    return slot
  }
  const { archive, garden: head, checkpoints: cursors, eventCursor, ...metadata } = slot
  if (archive !== 1 || !Array.isArray(cursors) || cursors.length > 4)
    throw new Error('Invalid garden archive.')
  const snapshots = new Map<number, Garden>()
  let previous = head.revision
  for (const cursor of cursors) {
    if (!Number.isInteger(cursor.revision) || cursor.revision < 0 || cursor.revision >= previous)
      throw new Error('Invalid garden checkpoint.')
    previous = cursor.revision
  }
  // Capture the exact state at each requested revision during the same
  // verification pass. Only the two append-only logs can share their entries.
  const garden = validateGarden(head, edition.legacy, true, (state) => {
    if (!cursors.some((cursor) => cursor.revision === state.revision)) return
    const { commands, journal, ...fields } = state
    snapshots.set(state.revision, {
      ...structuredClone(fields),
      commands: commands.slice(),
      journal: journal.slice(),
    })
  })
  if (garden.journal.length !== eventCursor) throw new Error('The garden journal is incomplete.')
  const checkpoints = cursors.map((cursor) => {
    const snapshot = snapshots.get(cursor.revision)
    if (!snapshot || snapshot.journal.length !== cursor.eventCursor)
      throw new Error('Invalid garden checkpoint.')
    return snapshot
  })
  return { ...metadata, garden, checkpoints }
}

// The title and Load Garden menus need only the head. Keep the full Slot
// interface for callers inspecting the journal or checkpoints from the list.
function preview(slot: StoredSlot): SavedSlot {
  if (!('archive' in slot)) return slot
  const { archive, eventCursor, garden, checkpoints, ...metadata } = slot
  let full: SavedSlot | undefined
  const open = () => (full ??= restore(slot))
  return {
    ...metadata,
    garden: {
      ...garden,
      get journal() {
        return open().garden.journal
      },
    },
    get checkpoints() {
      return open().checkpoints
    },
  }
}

export class ConflictError extends Error {
  constructor() {
    super('Another tab saved this garden. Reload it or save your changes as a new garden.')
    this.name = 'ConflictError'
  }
}

const STORE = 'slots'

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

// Only await IndexedDB requests inside work. The revision check, previous
// snapshot and replacement head must all use the same read-write transaction.
async function transaction<T>(
  mode: 'readonly' | 'readwrite',
  work: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const open = indexedDB.open('tilth', 1)
  open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' })
  const db = await request(open)
  try {
    const tx = db.transaction(STORE, mode)
    const committed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('Local save interrupted. Try again.'))
    })
    const [result] = await Promise.all([work(tx.objectStore(STORE)), committed])
    return result
  } finally {
    db.close()
  }
}

async function load(store: IDBObjectStore, id: string): Promise<StoredSlot> {
  const slot: StoredSlot | undefined = await request(store.get(id))
  if (!slot) throw new Error('This garden is no longer on this device. Open a backup or save a new copy.')
  return slot
}

export async function slotEntries() {
  const slots: StoredSlot[] = await transaction('readonly', (store) => request(store.getAll()))
  return slots
    .map((item) => {
      const g = item.garden
      const readable =
        typeof g?.name === 'string' &&
        Number.isSafeInteger(g.day) &&
        g.day >= 1 &&
        Number.isSafeInteger(g.coins) &&
        (g.region === 'columbus' || g.region === 'orlando')
      return {
        id: item.id,
        updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
        slot: readable ? preview(item) : undefined,
      }
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function listSlots(): Promise<Slot[]> {
  return (await slotEntries()).flatMap(({ slot }) => slot ?? [])
}

export async function readSlot(id: string): Promise<Slot> {
  return restore(await transaction('readonly', (store) => load(store, id)))
}

// A failed read must never rewrite its source. Validate the head without
// its checkpoint list, then independently replay each remaining snapshot.
// Missing history or a stale cursor never justifies guessing game state.
export async function recoveryOptions(id: string): Promise<Garden[]> {
  const stored = await transaction('readonly', (store) => load(store, id))
  const edition = editionFor(stored)
  const verified = new Map<number, Garden>()
  try {
    const head = restore({ ...stored, checkpoints: [], revision: 1 }).garden
    verified.set(head.revision, head)
  } catch {
    // The latest command or its resulting state may be damaged.
  }
  if (Array.isArray(stored.checkpoints)) {
    for (const candidate of stored.checkpoints.slice(0, 4)) {
      try {
        let garden: Garden
        if ('archive' in stored) {
          if (
            stored.archive !== 1 ||
            !('state' in candidate) ||
            !candidate.state ||
            candidate.state.revision !== candidate.revision
          )
            continue
          const commands = stored.garden.commands.slice(0, candidate.revision)
          garden = validateGarden({ ...candidate.state, commands }, edition.legacy, true)
          if (garden.journal.length !== candidate.eventCursor) continue
        } else {
          garden = validateGarden(candidate, edition.legacy)
        }
        if (stored.garden?.worldId && garden.worldId !== stored.garden.worldId) continue
        if (!verified.has(garden.revision)) verified.set(garden.revision, garden)
      } catch {
        // Other checkpoints may still be usable.
      }
    }
  }
  return [...verified.values()].sort((a, b) => b.revision - a.revision)
}

export async function createSlot(garden: Garden): Promise<Slot> {
  // Check before writing so a failed import cannot leave an unusable row.
  const verified = validateGarden(garden)
  const slot: SavedSlot = {
    id: crypto.randomUUID(),
    revision: 1,
    updatedAt: Date.now(),
    garden: verified,
    checkpoints: [],
    simulation: SIMULATION_VERSION,
    catalog: CATALOG_VERSION,
  }
  const stored = archive(slot)
  await transaction('readwrite', (store) => request(store.add(stored)))
  return readSlot(slot.id)
}

function history(slot: Slot, next: Garden): Garden[] {
  const previous = slot.garden
  if (next.revision === previous.revision) return slot.checkpoints
  // Keep the last action and up to three separate ends of day, newest first.
  const daily = slot.checkpoints.filter((checkpoint) => checkpoint.day < previous.day)
  return [previous, ...daily].slice(0, next.day > previous.day ? 3 : 4)
}

export function commitSlot(slot: Slot, garden: Garden, recent: Garden[] = []): Promise<Slot> {
  return transaction('readwrite', async (store) => {
    const latest = await load(store, slot.id)
    editionFor(latest)
    if (latest.simulation !== SIMULATION_VERSION)
      throw new Error('Open this older garden in a new slot to keep the original save.')
    if (slot.revision !== latest.revision) throw new ConflictError()
    if (garden.worldId !== latest.garden.worldId || garden.revision < latest.garden.revision) {
      throw new Error('Open this garden in a new slot to keep the current save.')
    }
    // A successful revision check lets the tab reuse the verified in-memory
    // snapshots. Replaying an entire garden on every action stalls long saves.
    const before = 'archive' in latest ? slot : restore(latest, false)
    if (before.garden.revision !== latest.garden.revision || before.garden.worldId !== garden.worldId)
      throw new ConflictError()
    const next: SavedSlot = {
      id: latest.id,
      simulation: latest.simulation,
      catalog: latest.catalog,
      revision: latest.revision + 1,
      updatedAt: Date.now(),
      garden,
      // For longer trips keep the two latest mornings and the departure
      // snapshot. The original tab's revision must still own the slot.
      checkpoints: recent.length
        ? [...recent, ...history(before, garden)].slice(0, 3)
        : history(before, garden),
    }
    await request(store.put(archive(next)))
    return next
  })
}
