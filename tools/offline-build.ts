import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// Deliberately enumerate public files. Never walk dist or cache incidental
// downloads, garden files, development fixtures or URLs visited by a player.
const publicFiles = [
  'sprout.svg',
  'tail.svg',
  'yard.png',
  'yard-portrait.png',
  'yard-pixel.png',
  'yard-pixel-portrait.png',
]

export function offlineBuild(): Plugin {
  return {
    name: 'tilth-offline',
    apply: 'build',
    enforce: 'post',
    async writeBundle(options, bundle) {
      const dir = options.dir!
      const files = Object.keys(bundle).filter(
        (name) => name === 'index.html' || /^assets\/[\w.-]+\.(?:js|css|svg|png|woff2?)$/.test(name),
      )
      if (!files.includes('index.html')) throw new Error('Missing game entry for offline play.')
      const manifest: Record<string, string> = {}
      for (const name of [...files, ...publicFiles].sort()) {
        const bytes = await readFile(resolve(dir, name))
        manifest['/' + name] = createHash('sha256').update(bytes).digest('base64')
      }
      const worker = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8')
      const source = 'const manifest = ' + JSON.stringify(manifest) + '\n' + worker
      const version = createHash('sha256').update(source).digest('hex')
      await writeFile(resolve(dir, 'tilth-offline.js'), 'const version = "' + version + '"\n' + source)
    },
  }
}
