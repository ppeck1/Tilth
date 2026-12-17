// A gesture is a single receipt. Validate the entire selection against the
// current plant before changing anything, even when a save is being replayed.
export function checkStroke<T extends string | number>(
  requested: T[],
  available: readonly T[],
  message: string,
) {
  if (
    !Array.isArray(requested) ||
    !requested.length ||
    requested.length > available.length ||
    new Set(requested).size !== requested.length ||
    [...requested].some((id) => !available.includes(id))
  )
    throw Error(message)
}
