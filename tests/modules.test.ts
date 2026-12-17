import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const root = new URL('../src/core/', import.meta.url)
function dependencies(file: string) {
  const source = readFileSync(new URL(file, root), 'utf8')
  return ts.preProcessFile(source, true, true).importedFiles.map((d) => d.fileName)
}

test('simulation code imports only local core modules and typechecks without DOM or Node globals', () => {
  const files = readdirSync(root).filter((name) => name.endsWith('.ts'))
  for (const file of files) {
    for (const entry of dependencies(file)) {
      assert.ok(entry.startsWith('./') && files.includes(entry.slice(2)), `${file} imports ${entry}`)
    }
  }
  const program = ts.createProgram(['src/core/index.ts'], {
    lib: ['lib.es2023.d.ts'],
    types: [],
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    allowImportingTsExtensions: true,
    noEmit: true,
    skipLibCheck: true,
  })
  const diagnostics = ts.getPreEmitDiagnostics(program)
  assert.deepEqual(
    diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')),
    [],
  )
})

test('growth and tending do not consume store terms, prices or household rules', () => {
  const visited = new Set<string>()
  function check(file: string) {
    if (visited.has(file)) return
    visited.add(file)
    assert.ok(!['catalog.ts', 'household.ts'].includes(file), file)
    for (const dependency of dependencies(file)) check(dependency.slice(2))
  }
  check('growth.ts')
  check('beds.ts')
})
