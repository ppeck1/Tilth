import {
  forecast,
  FREEZING_F,
  dateLabel,
  productFor,
  spacingFor,
  type Garden,
  type ProductId,
} from '../core/index.ts'
import { regionName, safe } from './controls.ts'
import { byId } from './references.ts'
import './plantingNotes.css'

export function plantingContext(g: Garden, id: ProductId, arrival?: number) {
  const product = productFor(id)
  const card = byId.get('plant.' + product.cultivar)
  const claim = card?.context.regions.find((r) => r.id === g.region)?.claim
  const regional = card?.claims.find((c) => c.id === claim)
  const tomato = product.cultivar === 'italian-roma-bush'
  const zinnia = product.cultivar === 'garden-zinnia'
  const start = arrival ?? g.day
  const days = forecast(g).filter((day) => day.day >= start)
  const freeze = (tomato || zinnia) && days.find((day) => day.low <= FREEZING_F)
  const warning = freeze
    ? '<strong>Freeze forecast · ' +
      dateLabel(freeze.day) +
      ' · ' +
      freeze.low +
      '°F</strong><br>' +
      (zinnia
        ? 'A freeze can kill young zinnias. Wait until after frost.'
        : 'Exposed tomato plants can die. Seeds wait for warmth. Try the tray in the shed or wait.')
    : zinnia
      ? 'Sow outdoors after frost. Seeds wait for a warm bed around 70°F.'
      : tomato && !days.length
        ? 'Beyond the seven-day forecast. Check the phone again near delivery.'
        : ''
  return (
    '<aside class="planting-context"><small><b>' +
    regionName(g) +
    ' · ' +
    (arrival ? 'Arrives ' : '') +
    dateLabel(start) +
    '</b></small>' +
    (warning ? '<small class="planting-frost">' + warning + '</small>' : '') +
    (tomato && product.form === 'seed'
      ? '<small>Outdoor trial · The packet recommends starting indoors 4–6 weeks before transplanting.</small>'
      : '') +
    (!g.living && regional ? '<small>' + safe(regional.text) + '</small>' : '') +
    '</aside>'
  )
}

export function inchesLabel(value: number) {
  const whole = Math.floor(value)
  const tail = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'][Math.round((value - whole) * 8)]
  return (whole || !tail ? String(whole) : '') + tail + ' in'
}

export function depthCaption(id: ProductId, depth: number, inferred = false) {
  const seed = productFor(id).form === 'seed'
  const ref = spacingFor(id).depthIn
  const label = seed ? 'Seed depth' : 'Stem buried'
  const versus = depth === ref ? '' : ` · ${seed ? 'Packet' : 'Game default'} ${inchesLabel(ref)}`
  return `<span class="depth-caption">${inferred ? 'Inferred · ' : ''}${label} <b>${inchesLabel(depth)}</b>${versus}</span>`
}

export function stockHint(id: ProductId) {
  const p = productFor(id),
    ref = spacingFor(id)
  return (
    (p.form === 'seed'
      ? 'Sow ' + inchesLabel(ref.depthIn) + ' deep'
      : 'Stem burial · ' + inchesLabel(ref.depthIn) + ' game default') +
    (ref.sowIn
      ? ' · ' + inchesLabel(ref.sowIn) + ' apart, thin to ' + inchesLabel(ref.spacingIn)
      : spacingHint(id, p.form === 'seed') + inchesLabel(ref.spacingIn) + ' apart')
  )
}

function spacingHint(id: ProductId, seed: boolean) {
  if (id === 'garden-zinnia-seed') return ' · Thin to '
  return seed ? ' · Groups of 3, thin to one · ' : ' · '
}
