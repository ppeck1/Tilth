import type { Garden, JournalEntry } from './types.ts'

type References = Pick<
  JournalEntry,
  | 'spot'
  | 'harvestQuality'
  | 'fruitCount'
  | 'harvestGrams'
  | 'usableGrams'
  | 'dropped'
  | 'bedId'
  | 'plantingId'
  | 'lotId'
  | 'productId'
  | 'automatic'
  | 'applied'
  | 'when'
  | 'delivered'
  | 'milestone'
  | 'unknownGermination'
  | 'fieldLoss'
  | 'seedIndex'
  | 'seedCount'
  | 'scout'
  | 'headId'
  | 'color'
>
export type RecordEvent = (type: JournalEntry['type'], text: string, refs?: References) => void

export function journalFor(state: Garden, commandId: string): RecordEvent {
  return (type, text, refs) => {
    state.journal.push({ day: state.day, commandId, type, text, ...refs })
  }
}
