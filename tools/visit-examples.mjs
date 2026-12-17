import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { handsGarden } from '../tests/handsGarden.ts'
import { yearGarden } from '../tests/yearGarden.ts'
import { cuttingGarden } from '../tests/cuttingGarden.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'
await mkdir('.local', { recursive: true })
for (const [label, garden] of [
  ['By-Hand', handsGarden()],
  ['The-Cutting-Garden', cuttingGarden()],
  ['Winter-Columbus', yearGarden('columbus')],
  ['Winter-Orlando', yearGarden('orlando')],
]) {
  const file = '.local/Tilth-' + label + '-v10.garden'
  const data = await encodeGarden(garden)
  assert.deepEqual(await decodeGarden(data), garden)
  await writeFile(file, data)
  console.log('Replayed and wrote ' + file)
}
