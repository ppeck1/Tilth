// The pilot uses fixed seasonal boundaries and a Gregorian game calendar.
// Day 1 is March 20, 2026. UTC arithmetic never consults the device clock.
export function calendar(day: number) {
  return new Date(Date.UTC(2026, 2, day + 19))
}

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function dateLabel(day: number): string {
  const date = calendar(day)
  return `${months[date.getUTCMonth()]} ${date.getUTCDate()}`
}

export const seasons = ['Spring', 'Summer', 'Fall', 'Winter'] as const
export type Season = (typeof seasons)[number]

export function season(day: number) {
  const date = calendar(day)
  const year = date.getUTCFullYear()
  const stamp = date.getTime()
  const starts: { name: Season; start: number }[] = [
    { name: 'Winter', start: Date.UTC(year, 11, 21) },
    { name: 'Fall', start: Date.UTC(year, 8, 22) },
    { name: 'Summer', start: Date.UTC(year, 5, 21) },
    { name: 'Spring', start: Date.UTC(year, 2, 20) },
  ]
  const current = starts.find((s) => stamp >= s.start)
  const { name, start } = current ?? { name: 'Winter' as const, start: Date.UTC(year - 1, 11, 21) }
  return { name, index: 1 + (stamp - start) / 86_400_000, year: year - (current ? 2025 : 2026) }
}

export function seasonLabel(day: number): string {
  const { name, index } = season(day)
  return `${name} ${index}`
}

export function gardenYear(day: number): number {
  return season(day).year
}

export function beginsSeason(day: number): boolean {
  return season(day).index === 1
}
