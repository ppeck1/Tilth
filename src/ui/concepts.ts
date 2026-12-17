import type { Lesson } from './lessons.ts'

// Horticultural reasoning and the game experiment are separate on every page.
export const concepts: Lesson[] = [
  {
    id: 'tilth.packets',
    title: 'How do I read a seed packet?',
    icon: 'sprout',
    topic: 'Open-pollinated, hybrid, heirloom & GMO',
    evidence:
      'Open-pollinated varieties can breed true if kept apart from other compatible varieties. Heirloom describes a variety’s history. An F1 hybrid comes from a specific cross. Its saved seed may grow, but the next generation can vary. Genetic engineering (GE, often called GMO) describes a separate method of changing DNA. A hybrid label alone tells you nothing about GE status.',
    sources: [
      [
        'Cornell Cooperative Extension · Saving the Future, One Seed at a Time',
        'https://cce.cornell.edu/orleans/saving-future-one-seed-time',
      ],
      [
        'FDA · Agricultural biotechnology',
        'https://www.fda.gov/food/consumers/agricultural-biotechnology',
      ],
      [
        'Botanical Interests · Common Gardening Terms',
        'https://www.botanicalinterests.com/blogs/learn/garden-glossary',
      ],
    ],
    play: [
      'Open Plants and pick a crop. Under Pollination & seed, compare how pollen moves with what the supplier says about its seeds. Unknown means the guide has no verified label.',
      'Reference only means the variety is here for comparison. The nursery sells the playable varieties. Tilth tracks parent plants but does not simulate genetic inheritance.',
    ],
    experiment:
      'Compare the determinate Roma with indeterminate Sun Gold. Which one ripens in a shorter window? Which packet would you choose to save seed?',
  },
  {
    id: 'tilth.npk',
    icon: 'sprout',
    title: 'What do the three numbers mean?',
    topic: 'NPK · Nutrients & fertilizer labels',
    evidence:
      'Nitrogen (N) helps form proteins and chlorophyll. Phosphorus (P) helps transfer energy and build seeds. Potassium (K) helps regulate the openings in leaves that control water loss. US fertilizer grades list percentages by weight of nitrogen, available phosphate as P₂O₅ and soluble potash as K₂O. The last two numbers use oxide equivalents.',
    sources: [
      [
        'Washington State University · Plant mineral nutrition',
        'https://extension.wsu.edu/pnw-gardeners-handbook/chapter-4-plant-mineral-nutrition-and-fertilizers/',
      ],
      [
        'UConn · Reading fertilizer grades',
        'https://plantsoilcenter.cahnr.uconn.edu/2026/11/05/suggested-fertilizer-practices-for-vegetables-and-herbs/',
      ],
      [
        'Minnesota Extension · Fertilizing plants',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/quick-guide-to-fertilizing-plants',
      ],
    ],
    play: [
      'A crop can run short of potassium while nitrogen is plentiful. A soil test gives a snapshot. A lab report shows more detail. Each nutrient has its own balance. See what the crop took and what remains in roots or compost.',
      'The 10-10-10 pack supplies all three nutrients. The 0-0-50 pack supplies potassium alone. A grade describes the contents of a bag. The numbers on a plot report are game points. Never convert them into real fertilizer rates.',
      'Read the label under Soil care. A mineral pack starts a 14-day wait for either kind. Feeding an already rich plot can slow growth for three nights. Harvesting exports nutrients. Leaving plant material returns some as it breaks down.',
    ],
    experiment:
      'Sample a plot before a row of radishes. Sample again after harvest. Which balance changed most? Compare with a plot where you left the roots.',
  },
  {
    id: 'tilth.timing',
    icon: 'sun',
    title: 'Why water early or transplant late?',
    topic: 'Morning, midday, evening & heat',
    evidence:
      'Evaporation increases in hot conditions. Watering at soil level helps keep foliage dry. A hardened transplant faces less stress on a cloudy day or after peak afternoon sun. A plant in urgent need of water still needs attention.',
    sources: [
      [
        'Minnesota Extension · Gardening in heat',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/gardening-in-hot-weather',
      ],
      [
        'Minnesota Extension · Moving seedlings outdoors',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/starting-seeds-indoors',
      ],
    ],
    play: [
      'Choose a time for sowing, transplanting, hand watering or a routine. These are planned times within the same garden day. The calendar moves when you end the day.',
      'On hot days less water reaches the soil at midday. Mulch reduces that loss. Drip lines and soaker hoses avoid it during automatic watering. A meter shows what you applied and what reached the bed.',
      'Midday heat makes a new seed on bare ground need a wetter surface that day. A tomato moved outdoors at hot midday takes longer to settle. Morning and evening avoid peak heat in this model. It does not simulate hourly forecasts or overnight leaf diseases.',
    ],
    experiment:
      'On a hot day give two similar beds one pour each. Choose morning on one and midday on the other. Compare the water meter readings.',
  },
  {
    id: 'tilth.seeds',
    icon: 'seeds',
    title: 'Harvest for food or for seed?',
    topic: 'Radish pods, ripe tomatoes & seed saving',
    evidence:
      'A radish root reaches eating size long before its seeds mature. Allow several plants to flower together for cross-pollination. The pods eventually turn brittle and brown. A tomato is a fleshy fruit. Seed savers select fully ripe fruit, separate the seed and dry it after cleaning. Seed maturity alone cannot guarantee germination.',
    sources: [
      ['Seed Savers Exchange · Growing radish for seed', 'https://seedsavers.org/grow-radish/'],
      [
        'Minnesota Extension · Saving vegetable seeds',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds',
      ],
    ],
    play: [
      'Pull a Cherry Belle to eat it, or choose Keep for seed on at least two mature roots. Keep watering. Watch for tall stalks and open flowers. A second flowering radish and access for bees are essential here. Two plants are a game minimum. Preserving a variety needs a larger population.',
      'Wait for green pods to turn brown and dry. Collect seed clears the stalk and sends a packet to Shed → Seeds. Harvesting a dry stalk here gives you seed instead of a tender root.',
      'A ripe Roma is ready to eat. Leave it three more mornings to reach the seed stage. Collect seed uses one fruit pick. Cleaning and drying take five mornings in the game. The plant stays, and the seeds keep a link to their parent.',
      'For Garden Zinnia, leave a flower on its stem until the head dries. The shed keeps its seeds in a separate packet. See “Which flowers should I keep?” for the ribbon and deadheading choices.',
    ],
    experiment:
      'Grow three Cherry Belles. Pull one and let the other two bloom. Follow their different endings on the phone, then sow the saved seed.',
  },
  {
    id: 'tilth.zinnia',
    icon: 'flower',
    title: 'Which flowers should I keep?',
    topic: 'Garden Zinnia · Cutting, deadheading & seed heads',
    evidence:
      'Deadheading means removing a faded flower. It can encourage more flowers on a zinnia. When cutting for a vase, keep a leafy section of stem on the plant to support new growth. For seed, leave the head until it turns brown and dry. A mesh bag fitted after flowering can catch loose seed as it dries. Store dry seeds in a labeled envelope somewhere cool and dry. Zinnias can cross-pollinate, so seedlings may differ from the parent. A germination test can show how many seeds sprout under the test conditions.',
    sources: [
      [
        'Maryland Extension · Bags for drying heads, page 8',
        'https://extension.umd.edu/sites/extension.umd.edu/files/2025-09/Seed%20Saving%202025.pdf#page=8',
      ],
      [
        'UF/IFAS · Cutting flowers and removing spent blooms',
        'https://gardeningsolutions.ifas.ufl.edu/plants/ornamentals/zinnia/',
      ],
      [
        'UC Agriculture and Natural Resources · Saving zinnia seed, page 6',
        'https://class.ucanr.edu/sites/default/files/2025-03/UCANR_387072.pdf#page=6',
      ],
      [
        'Oregon State Extension · Collecting and storing seeds',
        'https://extension.oregonstate.edu/gardening/techniques/collecting-storing-seeds-your-garden',
      ],
    ],
    play: [
      'Order Garden Zinnia at the nursery. This fictional open-pollinated mix starts blooming after about 60 suitable growing days. Each plant starts with six buds. The heads open in turn, so you can take a flower for the house vase and keep others for visitors.',
      'Use Ribbon to mark a favorite head. Sweep Snip across the other faded heads to deadhead them. Touch one open bloom to cut it for the vase. A ribbon protects your choice without changing how the seed develops. Cut or deadheaded stems may bud again if there is enough time and nutrition.',
      'A bloom fades after nine suitable days. A faded head dries on a rainless day once at least 21 more suitable days have passed. Collect a dry head with or without a ribbon. The game gives six seeds if bees visited during bloom and three otherwise.',
      'Drag a single-use bag from the tool row onto a faded head before it dries. The bag catches two extra seeds after a bee visit or one otherwise. It has no effect on germination. These counts and timings are simulation rules.',
      'Shed → Seeds keeps the parent color, head number and plot on the packet. After sowing it, follow Seed parent in Phone → Plots. The label describes the original bloom. New flowers can have a different color.',
    ],
    experiment:
      'Tag one head for seed and deadhead a neighbor after it fades. Which stem makes another bud? Check the dates in the planting log.',
  },
  {
    id: 'tilth.visitors',
    icon: 'flower',
    title: 'What brings the bees back?',
    topic: 'Flowers, pollination, mesh & butterflies',
    evidence:
      'Flowers offer different rewards to different visitors. Bees can transfer pollen between radishes. Tomato flowers can fertilize themselves, and vibration by visiting bees can help release pollen. A butterfly sighting alone tells you little about whether a particular flower set seed.',
    sources: [
      [
        'US Forest Service · Attracting pollinators',
        'https://www.fs.usda.gov/wildflowers/pollinators/documents/AttractingPollinatorsEasternUS_V1.pdf',
      ],
      ['Seed Savers Exchange · Radish', 'https://seedsavers.org/grow-radish/'],
      [
        'Minnesota Extension · Self-pollinating crops',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds',
      ],
    ],
    play: [
      'Open, accessible flowers draw bees on suitable days. Flowering radishes and zinnias also draw butterflies. Chilly days and heavy rain quiet the yard. Insect mesh and a recent broad-spectrum treatment can keep visitors off a plot.',
      'More bee visits can help radishes set pods sooner. Roma can still produce fruit under mesh. Visits at flowering can increase the number of seeds saved from a fruit. Butterflies signal nectar availability in this version.',
    ],
    experiment:
      'Leave a pair of radishes for seed. Cover one bed during bloom and observe the visitors. Remove the mesh and check for green pods later.',
  },
  {
    id: 'tilth.control',
    icon: 'lens',
    title: 'Should I treat the insects?',
    topic: 'Aphids, beneficial insects & product labels',
    evidence:
      'Lady beetles eat aphids. You can rub aphids off tender shoots by hand. Look closely for beneficial insects first. A few aphids may do little harm. Heavy feeding can distort leaves and stunt shoots. Excess nitrogen can favor aphids. Insecticidal soap can harm beneficial insects on contact. Broad-spectrum products can also remove natural enemies. Follow the actual product label for any real crop.',
    sources: [
      [
        'UC Integrated Pest Management · Damage, predators and nitrogen',
        'https://ipm.ucanr.edu/home-and-landscape/aphids/',
      ],
      [
        'Maryland Extension · Removing aphids by hand',
        'https://extension.umd.edu/resource/aphids-home-gardens/',
      ],
      [
        'Minnesota Extension · Aphids and natural enemies',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/aphids',
      ],
      [
        'UC IPM · Insecticidal soap and contact',
        'https://ipm.ucanr.edu/agriculture/floriculture-and-ornamental-nurseries/aphids/',
      ],
      ['EPA · Read the label first', 'https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100O14C.TXT'],
    ],
    play: [
      'Log plot and look for both insects. A growing colony attracts beetles on suitable days. Recheck the same shoot before deciding. Several mornings of heavy feeding can curl leaves and slow root growth.',
      'In Inspect plant, brush across visible aphids to remove them from one shoot. Lady beetles stay put. They may leave later if prey runs out. Look again after a few days.',
      'Soil care → Read label shows the tradeoffs. Soap reduces aphids on logged radishes and can remove a beetle on each shoot. Broad spray leaves fewer aphids at first but removes all the beetles on this plot. Aphids can return before the beetles do.',
      'Only radishes with aphids logged today qualify. Mesh and open flowers block both products. The seven-day treatment interval and visitor effects are game rules. Tilth cannot tell you when a real crop is safe to pick.',
    ],
    experiment:
      'Follow comparable clusters on two plots. Leave one untreated. Log both again over the next week and check for lady beetles.',
  },
  {
    id: 'tilth.space',
    icon: 'shovel',
    title: 'Why snip seedlings and cover soil?',
    topic: 'Thinning, root space & sheet mulch',
    evidence:
      'Crowded radishes struggle to enlarge their roots. Snipping a crowded seedling can spare neighboring roots disturbance. Surface mulch shields soil from evaporation and limits the light available to many weed seedlings.',
    sources: [
      [
        'Minnesota Extension · Radish spacing',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes',
      ],
      [
        'Maryland Extension · Vegetable garden care',
        'https://extension.umd.edu/resource/caring-your-vegetable-garden-maryland',
      ],
    ],
    play: [
      'Choose a one-foot square in the map and inspect the seedlings growing together. Slide across the stems to snip. Keep the blade away from the sprout you want. You can accidentally cut them all. Snipped seedlings leave their roots behind. The can waters individual squares. Amendments affect the whole bed.',
      'Sheet mulch slows surface drying and suppresses weeds. Fallen seed can wait beneath the mulch. Identify any volunteer seedlings before clearing them. A returning zinnia can give you another season of flowers.',
    ],
    experiment:
      'Try matching rows with and without thinning. Use Log plot and revisit the same square next week. Compare food harvest dates in Phone → Plots.',
  },
]
