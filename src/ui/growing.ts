import type { Lesson } from './lessons.ts'

// Inspired by Paul Peck’s Practical Gardening Guide, especially the seven
// Garden Laws, seed chapter and IPM ladder. Pair each idea with one trial.
const start = [
  'Maryland Extension · Starting a vegetable garden',
  'https://www.extension.umd.edu/resource/how-start-vegetable-garden',
] as const
const radish = [
  'Minnesota Extension · Growing radishes',
  'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes',
] as const
const water = [
  'Maryland Extension · Garden care and watering',
  'https://extension.umd.edu/resource/caring-your-vegetable-garden-maryland',
] as const
const till = [
  'Minnesota Extension · Reducing tillage',
  'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/reducing-tillage-in-your-garden',
] as const
const bugs = [
  'UC IPM · Aphids and natural enemies',
  'https://ipm.ucanr.edu/home-and-landscape/aphids/',
] as const
const save = ['Seed Savers Exchange · Radish seed', 'https://seedsavers.org/grow-radish/'] as const

export const growingSteps = [
  {
    title: 'Choose a place and season',
    idea: 'Start with something you want to pick. Watch the light cross the bed. Many vegetables need at least six hours of sun. Leave room for taller crops where they won’t shade the short ones. Check local planting dates and frost risk.',
    try: 'Compare the growing conditions on the radish and tomato cards. Check the seven-day forecast for your region. Which would you start outdoors today?',
    sources: [start],
  },
  {
    title: 'Check the soil first',
    idea: 'Look for soil that crumbles and drains well. A soil test can tell you which nutrients need attention. Repeated intensive tillage can break apart soil structure and disrupt the microbes living there.',
    try: 'Sample a plot before adding anything. Compare with a later test after leaving roots in place or adding compost.',
    sources: [start, till],
  },
  {
    title: 'Sow or move a start',
    idea: 'Check packet depth, spacing and timing. Sow radishes where they will grow. Start tomatoes under bright light, keep the mix moist and pot up before roots circle. Harden off over about ten days. Begin in sheltered shade for a few hours, then gradually add sun, time and breeze. Watch for drying and bring pots in on cold or gusty days and at night.',
    try: 'In a Living Garden, compare two Roma cells. Choose outdoor light and hours for one, then turn on assisted hardening for the other. Tilth uses ten steps. The wind, temperature limits and recovery day are game rules.',
    sources: [
      start,
      radish,
      [
        'Minnesota Extension · Indoor seed tray and hardening off',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/starting-seeds-indoors',
      ],
      [
        'New Hampshire Extension · Hardening off tomatoes',
        'https://extension.unh.edu/resource/growing-vegetables-tomatoes-fact-sheet-1',
      ],
      [
        'Maryland Extension · Hardening off and transplanting',
        'https://extension.umd.edu/resource/planting-vegetable-transplants',
      ],
      [
        'Minnesota Extension · Potting up root-bound tomato starts',
        'https://blog-fruit-vegetable-ipm.extension.umn.edu/2020/05/maintaining-healthy-transplants-through.html',
      ],
    ],
  },
  {
    title: 'Follow the water',
    idea: 'Keep a new seedbed evenly moist. As roots spread, check below the surface. Aim the water at the soil around the plant. Mulch slows drying. Let rain guide how much you add.',
    try: 'Hold the can over one row longer. Check each square again the next morning. Can you find a damp patch next to a dry one?',
    sources: [water, radish],
  },
  {
    title: 'Leave space and flowers',
    idea: 'The gap between seeds can be smaller than the space each mature plant needs. Thin crowded seedlings so roots can expand. Flowers nearby can provide food for insects that help control aphids.',
    try: 'Snip around a seedling you want to keep. Leave a flower open elsewhere in the garden and watch which visitors arrive.',
    sources: [radish, bugs],
  },
  {
    title: 'Inspect before intervening',
    idea: 'Turn over a leaf. Look for fresh feeding, living insects and predators. Many established plants can tolerate a few aphids. Check again before deciding what to do. Removing pests by hand can spare their predators.',
    try: 'Log the plot. Compare the same radish shoot on two mornings. If the aphid colony grows, brush a few off and check again for lady beetles.',
    sources: [
      bugs,
      [
        'Maryland Extension · Aphids in home gardens',
        'https://extension.umd.edu/resource/aphids-home-gardens',
      ],
    ],
  },
  {
    title: 'Harvest and try again',
    idea: 'A radish can be ready to eat long before its seed pods dry. Decide which plants to harvest and which to leave for seed. For a longer harvest, sow another small batch while the season still suits the crop. This is succession planting.',
    try: 'Use Phone → Plots to check the first sowing. What changed before harvest? Choose one detail to test next time, even if the first row failed.',
    sources: [save, radish],
  },
] as const

export const volunteers: Lesson = {
  id: 'tilth.volunteers',
  icon: 'sprout',
  title: 'Should I keep this volunteer?',
  topic: 'Self-sowing, weeds & returning crops',
  evidence:
    'A volunteer comes up on its own. A weed is a plant you don’t want where it grows. Identify a new arrival before deciding. It might feed visitors or give you a plant to keep. It might also crowd your crop, compete for water or spread where you don’t want it.',
  sources: [
    [
      'Maryland Extension · Deciding what to keep',
      'https://extension.umd.edu/resource/manage-weeds-without-chemicals-maryland',
    ],
    [...water],
  ],
  play: [
    'An unbagged dry zinnia head or dry radish pods can shed seed overnight. Leaving the mature tops in the plot when clearing the plant can also leave loose seed. Each parent can give you one volunteer.',
    'A seed can wait in the same plot across seasons. It needs moisture, warmth and uncovered soil. Tilling can bury it. A new sprout uses space and water like its neighbors. Leave it to grow or clear it.',
    'Open Phone → Plots and follow Seed parent to find the original plant. A volunteer uses no seed from your shed.',
  ],
  experiment:
    'Bag one fading zinnia head and leave another uncovered. Wait for both to dry and check the plot log the next morning. Watch for a new sprout near the parent.',
}
