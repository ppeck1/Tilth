import type { Icon } from './icons.ts'
import { concepts } from './concepts.ts'
import { volunteers } from './growing.ts'
import { seasonLessons } from './seasonLessons.ts'

// Keep gameplay instructions independent of editorial cards. Every page
// separates general gardening evidence from the rules used in this game.
export interface Lesson {
  id: string
  title: string
  icon: Icon
  topic: string
  evidence: string
  sources: [string, string][]
  play: string[]
  experiment: string
}

export const lessons: Lesson[] = [
  {
    id: 'tilth.water',
    title: 'Should I water today?',
    icon: 'water',
    topic: 'Moisture, drainage & overwatering',
    evidence:
      'Sprouting seeds need moisture near the surface. Roots also need oxygen. In saturated soil, roots can struggle to take up water, so even a waterlogged plant can wilt.',
    sources: [
      ['UC IPM · Aeration deficit', 'https://ipm.ucanr.edu/home-and-landscape/aeration-deficit/'],
      [
        'Maryland Extension · Hand watering, drip and soaker hoses',
        'https://extension.umd.edu/resource/caring-your-vegetable-garden-maryland',
      ],
      [
        'Minnesota Extension · Irrigating vegetables',
        'https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/irrigation-strategies-for-vegetables',
      ],
    ],
    play: [
      'Check the forecast. Hold the can over a square to pour and move it along a row. Pause longer to wet one patch more deeply. The surface wets first. A dry crust can hide moisture at root depth.',
      'Use the tap or order a rain barrel at the hardware store. Barrels collect runoff from the roof after delivery. A full barrel overflows. Use what you catch to fill the can.',
      'Watering again adds more. Today’s rain arrives when you end the day. A puddle can drain away, but repeated saturation can stall growth or kill plants. Let a wet plot drain and review its routine.',
      'A watering plan covers the whole plot. Choose small doses with drip, a medium dose with a soaker hose or a larger dose with a sprinkler. A fixed interval follows the calendar. Assisted watering checks demand before rain. Even a small hand pour skips the whole plot’s routine for that day.',
      'Order one water meter for the whole garden from the Hardware store on the house computer. Phone → Water shows plot averages and recent watering. Check individual squares while using the can. You can also set a routine below a chosen moisture level.',
    ],
    experiment:
      'Give two similar beds different watering routines. Compare the morning surface and the emergence dates in Phone → Plots.',
  },
  {
    id: 'tilth.soil',
    title: 'What stayed in the bed?',
    icon: 'shovel',
    topic: 'Soil tests, sensors & compost',
    evidence:
      'Sampling between crops gives you time to consider the results before planting again. Compare samples from similar areas and read the sampling date. Tillage can smooth a seedbed, but intensive tillage breaks apart soil aggregates and disrupts microbial communities.',
    sources: [
      [
        'Missouri Extension · Garden soil testing',
        'https://extension.missouri.edu/programs/soil-and-plant-testing-laboratory/spl-soil-analysis/spl-garden-landscape-lawn-soil-test',
      ],
      [
        'Minnesota Extension · Reducing tillage',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/reducing-tillage-in-your-garden',
      ],
    ],
    play: [
      'Order a soil test kit from the Hardware store on the house computer. In Soil care, send one sample from one plot. Open Phone → Plots → Soil & reports. Basic results take two mornings. In Living Garden a lab upgrade takes four and adds a breakdown. Both describe the day you sampled.',
      'In Living Garden a sensor tracks soil moisture and temperature in one bed. A water meter lets you check other plots and set a watering threshold. Older gardens retain their original nutrient sensor.',
      'Plants take up nitrogen, phosphorus and potassium. Harvest and removal carry nutrients away. Cut at ground level to leave roots, or pull them. Choose separately whether to keep the tops. Moisture helps residues and compost release nutrients. Worm castings act sooner.',
      'Sheet mulch slows surface drying and discourages weeds while it lasts. Clear a plot and uncover it before tilling.',
      'Tilling speeds the breakdown of roots and tops for three nights. Compost breaks down more slowly from the start. After the burst, other residues slow down too. Soil life takes about two weeks to recover in this model, longer after repeated disturbance.',
      'Tilth tracks N, P and K in game points. Real laboratories use different tests and units. These readings cannot tell you how much fertilizer to apply.',
    ],
    experiment:
      'Sample before adding compost. Check the dated report against a later sample or a live reading after several damp nights.',
  },
  {
    id: 'tilth.growth',
    title: 'Why did one row grow faster?',
    icon: 'sprout',
    topic: 'Depth, spacing & timing',
    evidence:
      'Crowded radishes may develop leaves without forming a good root. Long waits after maturity can leave the roots fibrous.',
    sources: [
      [
        'Minnesota Extension · Growing radishes',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes',
      ],
    ],
    play: [
      'Read the plant card for a starting depth and spacing. Seeds can germinate underground before anything shows. A cold, dry or deeply covered seed can take longer to emerge. Excessive burial can prevent emergence.',
      'Once several seedlings appear in one hole, snip unwanted stems at soil level. You can accidentally cut every seedling. Neighbors compete for light and water as they grow. Look for overlapping leaves and compare the spacing with the packet.',
      'Phone → Plots counts calendar days. Weather, crowding, moisture and nutrients can change when you harvest. Read the packet’s starting event carefully. Cherry Belle timing begins at sowing. Roma timing begins at transplanting.',
      'A radish harvest opens a spot to sow again. Picking Roma fruit leaves the plant. With variable seasons, look for flowers and fruit before cutting a shoot. In Classic, cutting the upper shoot costs the second cluster. Tend cuttings at the shed seed tray.',
    ],
    experiment:
      'Use Sow & continue to make two rows at the same depth. Thin just one row, then compare harvest dates and root quality.',
  },
  {
    id: 'tilth.scouting',
    title: 'Who is under the leaves?',
    icon: 'lens',
    topic: 'Scouting, insects & mesh',
    evidence:
      'Radish can host cabbage aphids. Check under young leaves for pale, waxy clusters and nearby predators. A cover can exclude flying visitors when fitted early and sealed at the edges.',
    sources: [
      [
        'Utah State · Cabbage aphid hosts',
        'https://extension.usu.edu/planthealth/research/aphid-pests-on-vegetables',
      ],
      [
        'Minnesota Extension · Cabbage aphid signs',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/aphids',
      ],
      [
        'Maryland Extension · Protecting vegetables',
        'https://extension.umd.edu/resource/vegetable-garden-weather-and-pest-protection',
      ],
    ],
    play: [
      'Use Inspect plant to check one shoot per Cherry Belle. Log plot records every plant you haven’t checked today. Compare dates under Phone → Plots → Compare sowings.',
      'Mild days can bring aphids. Nearby colonies can spread within the bed. Mesh keeps out new arrivals, including lady beetles and pollinators. Look underneath before covering.',
      'From End day in the yard, choose a longer trip and open Pause for. Turn on the insect reminder to stop when a cluster builds or leaves begin to curl. Roma leaf signs are practice examples.',
    ],
    experiment:
      'Log two plots on the same morning. Cover one while the leaves are still clear, then revisit both after a few mild days.',
  },
  ...seasonLessons,
]

export const lessonById = new Map([...lessons, ...concepts, volunteers].map((item) => [item.id, item]))
