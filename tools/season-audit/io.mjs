import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../.local/season-audit19/', import.meta.url)
mkdirSync(root, { recursive: true })
export const output = (name) => new URL(name, root)
export const write = (name, data) => writeFileSync(output(name), JSON.stringify(data, null, 2) + '\n')
export const original = (name) =>
  readFileSync(new URL('../../.local/season-audit/' + name, import.meta.url), 'utf8')
export const previous = (name) =>
  readFileSync(new URL('../../.local/season-audit18/' + name, import.meta.url), 'utf8')
