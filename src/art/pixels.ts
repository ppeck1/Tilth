/** Rows are centered by the caller. A dot leaves the underlying layer intact. */
export function stamp(
  ctx: CanvasRenderingContext2D,
  palette: Record<string, string>,
  rows: string[],
  x: number,
  y: number,
) {
  for (let j = 0; j < rows.length; ++j) {
    const row = rows[j]
    for (let i = 0; i < row.length; ) {
      const key = row[i]
      let end = i + 1
      while (row[end] === key) ++end
      if (key !== '.') {
        ctx.fillStyle = palette[key]
        ctx.fillRect(x + i, y + j, end - i, 1)
      }
      i = end
    }
  }
}
