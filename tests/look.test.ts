import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  applyCommand,
  createGarden,
  defaultLook,
  isGardenerLook,
  validateGarden,
} from '../src/core/index.ts'
import { lookColors } from '../src/core/look.ts'
import { colorChoices, drawGardener } from '../src/art/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/index.ts'

const options = { worldId: 'lilac', name: 'The lilac yard', region: 'columbus' } as const
const outfit = { skin: 3, hair: 4, shirt: 2, trousers: 1, boots: 4, hat: true, overalls: false }

test('every visible swatch is valid, and invalid appearance data cannot enter a save', () => {
  assert.ok(isGardenerLook(defaultLook))
  for (const key of lookColors) {
    const colors = colorChoices(key)
    for (const index of colors.keys()) assert.ok(isGardenerLook({ ...defaultLook, [key]: index }))
    for (const bad of [-1, 0.5, colors.length, Infinity, NaN, '0', false, null]) {
      assert.equal(isGardenerLook({ ...defaultLook, [key]: bad }), false)
    }
  }
  for (const bad of [
    [],
    null,
    {},
    { ...outfit, hat: 'yes' },
    { ...outfit, overalls: 1 },
    { ...outfit, extra: true },
  ])
    assert.equal(isGardenerLook(bad), false)
  const look = { ...outfit, boots: 999 }
  assert.throws(() => createGarden({ ...options, look }), /appearance/)
  const start = createGarden(options)
  assert.throws(() => applyCommand(start, { type: 'outfit', id: 'bad', look }), /appearance/)
  assert.equal(start.revision, 0)
})

test('wardrobe changes are independent copies that survive replay and a private backup', async () => {
  const look = { ...outfit }
  const start = createGarden({ ...options, look })
  look.hat = false
  const changed = applyCommand(start, { type: 'outfit', id: 'take-off-hat', look })
  look.boots = 0
  assert.deepEqual(start.look, outfit)
  assert.deepEqual(changed.look, { ...outfit, hat: false })
  assert.equal(start.day, changed.day)
  assert.equal(start.coins, changed.coins)
  const restored = applyCommand(changed, { type: 'outfit', id: 'classic', look: defaultLook })
  assert.deepEqual(restored.look, defaultLook)
  assert.deepEqual(
    restored.journal.map((entry) => entry.type),
    ['outfit', 'outfit'],
  )
  assert.deepEqual(await decodeGarden(await encodeGarden(restored)), restored)
  assert.throws(() => validateGarden({ ...restored, look: outfit }), /history/)
})

test('an archived gardener uses the original sprite until the first wardrobe change', async () => {
  const file = new URL('./fixtures/first-morning-v1.json', import.meta.url)
  const original = await decodeGarden(readFileSync(file, 'utf8'))
  assert.equal(original.look, undefined)
  // Only stamps matter here. Compare drawn pixels without a browser canvas.
  function sprite(look = original.look) {
    const pixels: string[] = []
    const ctx: Partial<CanvasRenderingContext2D> = {
      fillStyle: '',
      save() {},
      restore() {},
      translate() {},
      fillRect(x: number, y: number, w: number, h: number) {
        pixels.push([ctx.fillStyle, x, y, w, h].join(','))
      },
    }
    drawGardener(ctx as CanvasRenderingContext2D, 0, 0, 'down', 0, look)
    return pixels
  }
  assert.deepEqual(sprite(), sprite(defaultLook))
  const changed = applyCommand(original, { type: 'outfit', id: 'first-change', look: outfit })
  assert.notDeepEqual(sprite(changed.look), sprite())
  assert.deepEqual(await decodeGarden(await encodeGarden(changed)), changed)
  assert.deepEqual(changed.beds, original.beds)
  assert.deepEqual(changed.orders, original.orders)
})
