// A full can applied evenly for the season/equipment checks. Use the can's
// accessible single-drop controls. The mouse and touch exercise is in can.mjs.
export async function waterByCan(page) {
  const panel = page.locator('#panel[open]')
  await panel.locator('[data-do=water]').click()
  await panel.locator('.can-grid').waitFor()
  await panel.locator('[data-cell]').evaluateAll((cells) => {
    for (const cell of cells) {
      for (let i = 0; i < 6; i++) cell.click()
    }
  })
  await panel.locator('[data-do=pour]').click()
  await panel.locator('[data-do=water]').waitFor()
}
