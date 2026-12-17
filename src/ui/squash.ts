import type { Garden, SquashTrial } from '../core/types.ts'
import { dateLabel } from '../core/calendar.ts'
import { weather, FREEZING_F } from '../core/weather.ts'
import { squashVisit, LAST_PICK, PICK_DAY } from '../core/squash.ts'
import { squashPlate } from '../art/squash.ts'
import { button, show, type Play } from './controls.ts'
import { handFrame, toolArt, workSurface } from './hands.ts'
import './squash.css'

export function squashSummary(s: SquashTrial) {
  return {
    bud: 'Buds · Opens ' + dateLabel(s.opened),
    open: s.pollen ? 'Pollen transferred' : 'Open this morning',
    set: 'Fruit set · ' + (s.pollen === 'brush' ? 'By hand' : 'Bee visit'),
    ready: 'Ready to cut',
    picked: 'One zucchini picked',
    failed:
      s.loss === 'frost'
        ? 'Frost damage'
        : s.loss === 'overgrown'
          ? 'Past picking stage'
          : 'No fruit set',
  }[s.stage]
}

export function squashPanel(g: Garden, i: number, play: Play, back: (g: Garden) => void) {
  const b = g.beds[i],
    s = b.squash
  const open = s?.stage === 'open',
    cut = s?.stage === 'ready'
  const visit = squashVisit(g, b),
    brush = open && !s.pollen
  const active = !!(brush || cut) && !b.mesh
  const finished = s?.stage === 'failed' || s?.stage === 'picked'
  const today = weather(g, g.day)
  const tool = active ? (cut ? 'snips' : 'brush') : 'look'
  const hint = !s
    ? 'Borrow a potted zucchini for one pair of flowers. The pot reserves this empty plot.'
    : (brush || cut) && b.mesh
      ? 'Remove the insect mesh in Soil care to reach the plant.'
      : brush
        ? 'Drag the brush from the male center to the female center. Release on the stigma.'
        : cut
          ? 'Swipe vertically through the short stem to cut the zucchini.'
          : s.stage === 'bud'
            ? 'Return tomorrow morning. Each flower is open for just one morning.'
            : open
              ? 'Pollen reached the stigma. Check the swelling after the flowers close.'
              : s.stage === 'set'
                ? 'The flower faded. Its swollen base is growing into a zucchini.'
                : s.stage === 'picked'
                  ? 'You cut a tender fruit. The result stays on your calendar.'
                  : s.loss === 'frost'
                    ? 'Freezing weather ended the trial. Look for a warmer stretch.'
                    : s.loss === 'overgrown'
                      ? 'The fruit grew past its tender stage. Check the harvest reminder next time.'
                      : 'The flower closed without pollen. The tiny squash stopped growing.'
  const note = !s
    ? 'The trial follows garden weather and bee visits. Pot care is automatic. Trial fruit stays out of the basket and farmstand.'
    : today.low <= FREEZING_F && !finished
      ? 'A freeze is forecast. This pot stays outdoors.'
      : s.stage === 'bud'
        ? 'Use End day in the yard. The bloom reminder pauses longer trips.'
        : open
          ? s.pollen
            ? 'Hand pollination recorded this morning.'
            : visit
              ? 'A bee is visiting. You can leave this pair to the bee.'
              : b.mesh
                ? 'Mesh keeps the bees out.'
                : today.rain >= 10 || today.high < 55
                  ? 'No bee visits in today’s weather. Try the brush.'
                  : 'Recent broad spray keeps bees away.'
          : s.stage === 'set' || cut
            ? 'Trial picking window · ' +
              dateLabel(s.opened + PICK_DAY) +
              ' – ' +
              dateLabel(s.opened + LAST_PICK)
            : 'Return the pot to free this plot. You can try again with another pair of flowers.'
  const submit = (step: 'start' | 'finish' | 'cut' | 'brush') =>
    play(
      { type: 'squash', step, bedId: b.id },
      step === 'finish' ? back : (next) => squashPanel(next, i, play, back),
    )
  const finish = button('squash-finish', 'Return pot')
  const section = show(
    'Summer squash',
    `
    <div class="hand-caption"><b>${s ? squashSummary(s) : 'Pollination trial'}</b><small>Plot ${i + 1} · ${dateLabel(g.day)}</small></div>
    <div class="hand-hint">${toolArt(tool)}<span>${hint}</span></div>
    ${handFrame('Zucchini · ' + (open ? 'male flower on the left, female on the right' : s ? squashSummary(s) : 'flower preview'))}
    ${!s || open || s.stage === 'bud' ? '<div class="squash-pair"><div><b>Male</b><small>Long, thin stem</small></div><div><b>Female</b><small>Swollen base</small></div></div>' : ''}
    <div class="hand-result" role="status">${note}</div>
    ${s && !finished ? '<details><summary>End trial early</summary><small>The pot and any fruit go back together.</small>' + finish + '</details>' : ''}
    <footer>${button('back', 'Back to plot')}${!s ? button('squash-start', 'Borrow pot', 'flower', 'primary') : finished ? finish : ''}</footer>`,
    {
      back: () => back(g),
      'squash-start': () => submit('start'),
      'squash-finish': () => submit('finish'),
    },
    'hands squash',
    'flower',
  )
  workSurface(section, {
    plate: squashPlate(s, visit, active),
    motion: cut ? 'cut' : brush ? 'brush' : 'look',
    tool,
    label: (id) =>
      id === 'anther'
        ? 'Male flower · Collect pollen'
        : id === 'stigma'
          ? 'Female flower · Receive pollen'
          : 'Cut the squash stem',
    act: () => submit(cut ? 'cut' : 'brush'),
    miss: () => {
      section.querySelector('.hand-result')!.textContent = cut
        ? 'Still attached. Swipe down across the stem.'
        : 'Try again. Begin on the left flower’s center and release on the right center.'
    },
  })
}
