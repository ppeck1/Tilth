import {
  developmentalStage,
  growOneDay,
  initialPlant,
  spacingFor,
  trayStatus,
  type Garden,
  type Tray,
} from '../core/index.ts'

// Borrow Roma growth stages for the illustration. Stalled days in the
// tray affect this start but never count as outdoor crop progress.
export function trayPortrait(g: Garden, tray: Tray) {
  const seed = 'italian-roma-bush-seed'
  const plant = initialPlant(
    seed,
    tray.id,
    tray.lotId,
    tray.started,
    { xIn: 0, yIn: 0, depthIn: spacingFor(seed).depthIn },
    true,
  )
  const { growth: age, dry, wet } = trayStatus(g, tray)
  if (dry) plant.stressed = 1
  if (wet) plant.wetStress = 1
  // Failed seeds never show a developing radicle in the cutaway.
  if (tray.dormant) return plant
  // Legacy accelerated visits show a sprout after two nights.
  const days = g.seasonal ? age : ([0, 4, 7, 14][age] ?? 35)
  while (plant.progress < days && developmentalStage(plant) !== 'vegetative')
    growOneDay(plant, tray.started + plant.progress + 1)
  return plant
}
