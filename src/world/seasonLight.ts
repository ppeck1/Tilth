import { season, type Season } from '../core/calendar.ts'
import type { Garden } from '../core/types.ts'

// Change the light on ornamental foliage only. Keep the interactive layer,
// beds, water signs, tags and live flowers in their own original colors.
type Color = [number, number, number]
type Palette = { shadow: Color; light: Color; canopy: Color; intensity: number }
const palettes: Record<'Summer' | 'Fall' | 'Winter' | 'MildFall' | 'MildWinter', Palette> = {
  Summer: { shadow: [7, 45, 56], light: [157, 240, 85], canopy: [149, 213, 70], intensity: 0.73 },
  Fall: { shadow: [61, 34, 48], light: [255, 188, 42], canopy: [255, 107, 36], intensity: 0.9 },
  Winter: { shadow: [51, 64, 110], light: [246, 255, 255], canopy: [236, 251, 255], intensity: 1 },
  MildFall: { shadow: [17, 42, 49], light: [254, 206, 62], canopy: [255, 148, 34], intensity: 0.62 },
  MildWinter: { shadow: [22, 49, 78], light: [188, 221, 155], canopy: [124, 189, 129], intensity: 0.8 },
}

export function seasonLight(g: Garden | null) {
  const name: Season = g?.seasonal ? season(g.day).name : 'Spring'
  if (name === 'Spring') return { name, light: undefined }
  const mild = g?.region === 'orlando'
  const light = mild && name === 'Winter' ? 'MildWinter' : mild && name === 'Fall' ? 'MildFall' : name
  return { name, light }
}

// Two chroma masks isolate greens and pink blossom clusters on either
// backdrop. Map luminance to each seasonal palette using SVG primitives.
const mask = (name: string, threshold: string) =>
  `<feColorMatrix in="SourceGraphic" result="${name}" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${threshold}"/>`
function tint(name: string, shadow: Color, light: Color, strength: number) {
  const rows = shadow.map((low, i) => {
    const slope = (light[i] - low) / 255
    return [0.27 * slope, 0.69 * slope, 0.14 * slope, 0, low / 255].join(' ')
  })
  return `<feColorMatrix in="SourceGraphic" result="${name}" values="${rows.join(' ')} 0 0 0 ${strength} 0"/>`
}
function filter(id: string, { shadow, light, canopy, intensity }: Palette) {
  return `<filter id="yard-${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  ${mask('foliage', '-3.4 6 -2.6 0 -0.12')}
  ${mask('warm', '0 8 -8 0 0.1')}
  <feComposite in="foliage" in2="warm" operator="in" result="leaves"/>
  ${mask('red', '7 -7 0 0 -0.12')}
  ${mask('blue', '0 -8 8 0 -0.05')}
  <feComposite in="red" in2="blue" operator="in" result="petals"/>
  ${tint('leafTone', shadow, light, intensity)}
  ${tint('petalTone', shadow, canopy, 1)}
  <feComposite in="leafTone" in2="leaves" operator="in" result="leafLayer"/>
  <feComposite in="petalTone" in2="petals" operator="in" result="petalLayer"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="leafLayer"/><feMergeNode in="petalLayer"/></feMerge>
  </filter>`
}
export function installLighting(host: HTMLElement) {
  const bank = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  bank.setAttribute('aria-hidden', 'true')
  bank.setAttribute('width', '0')
  bank.setAttribute('height', '0')
  bank.style.position = 'absolute'
  bank.innerHTML = `<defs>${Object.entries(palettes)
    .map(([id, palette]) => filter(id, palette))
    .join('')}</defs>`
  host.append(bank)
  return (g: Garden | null) => {
    const { name, light } = seasonLight(g)
    host.dataset.season = name
    if (g) host.dataset.region = g.region
    else delete host.dataset.region
    if (light) host.style.setProperty('--yard-light', `url(#yard-${light})`)
    else host.style.removeProperty('--yard-light')
    return name
  }
}
