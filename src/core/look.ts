// Saved palette numbers are stable. Add new swatches at the end of each row.
export const lookColors = ['skin', 'hair', 'shirt', 'trousers', 'boots'] as const
export type LookColor = (typeof lookColors)[number]
export type GardenerLook = Record<LookColor, number> & { hat: boolean; overalls: boolean }
export const defaultLook: GardenerLook = Object.freeze({
  skin: 0,
  hair: 0,
  shirt: 0,
  trousers: 0,
  boots: 0,
  hat: false,
  overalls: true,
})

export function isGardenerLook(value: unknown): value is GardenerLook {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const look = value as GardenerLook
  const keys = Object.keys(look)
  return (
    keys.length === Object.keys(defaultLook).length &&
    keys.every((key) => Object.hasOwn(defaultLook, key)) &&
    typeof look.hat === 'boolean' &&
    typeof look.overalls === 'boolean' &&
    lookColors.every((key) => Number.isInteger(look[key]) && look[key] >= 0 && look[key] < 5)
  )
}
