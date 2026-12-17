import type { Lesson } from './lessons.ts'
export const seasonLessons: Lesson[] = [
  {
    id: 'tilth.vigor',
    icon: 'seeds',
    title: 'Why did only one seed sprout?',
    topic: 'Seed vigor, age & storage',
    evidence:
      'Seeds can lose vigor as they age. Cool, dry storage can help preserve seed. Germination needs moisture and suitable temperatures. The first root appears before the shoot emerges.',
    sources: [
      [
        'Penn State Extension · Mulch and weed emergence',
        'https://extension.psu.edu/applying-mulches-in-home-fruit-plantings',
      ],
      [
        'Penn State Extension · Seed and seedling biology',
        'https://extension.psu.edu/seed-and-seedling-biology',
      ],
      [
        'Minnesota Extension · Storing vegetable seeds',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds',
      ],
    ],
    play: [
      'An unbagged dry zinnia or dry radish pods can drop loose seed. Some seed waits for a later season. Crowded ground reduces its chances, mulch delays it and tilling buries it. Keep volunteer records your choice. Find its parent under Phone → Plots and compare seasons in Calendar → Year in review.',
      'With variable seasons, a new seed in dry soil can wait for moisture. Once it germinates, keep the soil moist. A weak seed may run out of reserves below the surface. Shed → Seeds shows time since arrival. Cool storage slows future aging.',
      'A packet supplies both the plot and the tray. In Shed → Seed tray you can water each pot, compare a dim shelf with a lamp, and pot up a start with circling roots. Light and root stress can delay transplant establishment.',
    ],
    experiment:
      'Keep one packet cool and leave another of the same age on the shelf. Next season, sow at the same depth and count seedlings across several holes.',
  },
  {
    id: 'tilth.trusses',
    icon: 'sprout',
    title: 'Which flowers became tomatoes?',
    topic: 'Roma fruit set & side shoots',
    evidence:
      'Tomatoes can self-pollinate. Vibration by bumblebees helps release pollen. Heat can reduce fruit set. Heavy pruning can cost a determinate tomato some of its crop.',
    sources: [
      [
        'Maryland Extension · Bumblebees and tomato pollination',
        'https://extension.umd.edu/resource/tomato-pollination-and-bumblebee-visits',
      ],
      [
        'UNH Extension · Pruning tomato plants',
        'https://extension.unh.edu/resource/pruning-tomato-plants-fact-sheet',
      ],
      [
        'Minnesota Extension · Heat and fruit set',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/how-excessive-heat-affects-the-vegetable-garden',
      ],
    ],
    play: [
      'In variable seasons, a new Roma has up to two clusters. The lower side shoot adds a flower to the early cluster. The upper carries the later one. You can lose flowers or developing fruit when you prune.',
      'After flowering, check the plant for the effects of temperature, water stress and bee visits. A cluster can fail entirely. Each successful cluster counts as one pick at the farm stand.',
    ],
    experiment:
      'Grow two Roma starts in separate plots. Leave one unpruned. Compare the flowering days and fruit counts.',
  },
  {
    id: 'tilth.squash',
    icon: 'flower',
    title: 'Where does the pollen go?',
    topic: 'Summer squash & hand pollination',
    evidence:
      'Male squash flowers bear pollen. Behind the female flower is a small ovary shaped like the squash. Fresh flowers open in the morning. Poor pollination can leave a small fruit that stops growing.',
    sources: [
      ['Florida Extension · Hand pollination', 'https://sfyl.ifas.ufl.edu/lawn-and-garden/pollination/'],
      [
        'Maryland Extension · Growing summer squash',
        'https://extension.umd.edu/resource/growing-summer-squash-zucchini-home-garden',
      ],
      [
        'Utah State Extension · Picking summer squash',
        'https://extension.usu.edu/preserve-the-harvest/research/summer-squash',
      ],
    ],
    play: [
      'In an empty plot with variable seasons, borrow a potted squash. End the day in the yard. On opening morning drag pollen from the male flower to the female flower or see whether bees visit.',
      'Cut a tender squash 3–5 days after bloom. The trial pot receives its own water. The calendar records results and trial fruit goes back with the pot.',
    ],
    experiment:
      'Try one pot under insect mesh and leave another open. Look at the weather on flowering day before comparing results.',
  },
  {
    id: 'tilth.cycling',
    icon: 'shovel',
    title: 'What breaks down the old roots?',
    topic: 'Soil life, organic matter & pH',
    evidence:
      'Plant residues supply organic material. Microbes help release nutrients as they break down residues. Moisture, oxygen, pH, temperature and disturbance affect that process.',
    sources: [
      [
        'Penn State Extension · How soils store phosphorus',
        'https://extension.psu.edu/managing-phosphorus-for-agriculture-and-the-environment',
      ],
      [
        'Minnesota Extension · Potassium reserves in soil',
        'https://extension.umn.edu/agriculture/crop-production/nutrient-management-for-minnesota-crops/potassium-for-crop-production',
      ],
      ['Penn State Extension · Soil testing', 'https://extension.psu.edu/soil-testing'],
      [
        'Minnesota Extension · Soil organic matter',
        'https://extension.umn.edu/natural-resources/conservation/agricultural-soil-and-water/soil-organic-matter-in-cropping-systems',
      ],
      [
        'Nebraska Extension · Nitrogen mineralization',
        'https://extensionpubs.unl.edu/publication/ec155/2023/pdf/view/ec155-2023.pdf#page=16',
      ],
    ],
    play: [
      'A basic test estimates pH and shows broad N, P and K bands. A live sensor tracks soil temperature and moisture. Behind the simulation is the optional game ledger. Its numbers cannot guide fertilizer doses.',
      'In Living Garden a lab sample shows pH and game scores for organic matter and microbial activity. Each plot has a fixed simulated pH.',
      'In new Living Gardens, low supplies can draw on a small, slow reserve when soil is moist, thawed and aerated. Each plot can run out. Winter never refills it. Expand Trace the nutrients in the game ledger to see what remains.',
      'Adding compost, keeping roots and letting mulch break down help rebuild organic matter. Cold, low activity or a pH far from neutral can slow nutrient release.',
    ],
    experiment:
      'Sample before and after tilling. Compare activity with a plot where you left roots undisturbed.',
  },
  {
    id: 'tilth.harvestWindow',
    title: 'Should I pick it today?',
    icon: 'sprout',
    topic: 'Ripeness, seed and harvest quality',
    evidence:
      'Garden radishes are best while tender. Heat can toughen the root and encourage flowering. Sustained heat can also interfere with tomato pollination. Produce quality changes after picking.',
    sources: [
      [
        'NASA archive · Cherry Belle fresh mass in a controlled trial',
        'https://ntrs.nasa.gov/api/citations/19900016184/downloads/19900016184.pdf',
      ],
      [
        'Botanical Interests · Italian Roma Bush fruit size',
        'https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds',
      ],
      [
        'Tennessee Extension · Roma variety field trial',
        'https://vegetables.tennessee.edu/wp-content/uploads/sites/167/2020/08/2017-Roma-Tomato-Trial.pdf',
      ],
      [
        'UF/IFAS · Florida garden planting and yield table',
        'https://edis.ifas.ufl.edu/publication/VH021/pdf#page=8',
      ],
      [
        'Assiut University · Cherry Belle field trial',
        'https://ajas.journals.ekb.eg/article_273948_b79dd1ad882f76ff2c1a1afdc79e6549.pdf#page=4',
      ],
      [
        'Minnesota Extension · Heat and tomato color',
        'https://blog-fruit-vegetable-ipm.extension.umn.edu/2021/07/vegetables-not-yielding-well-blame-heat.html',
      ],
      ['Bakker Brothers · Roma VF comparison variety', 'https://www.bakkerbrothers.com/products/roma-vf'],
      [
        'Minnesota Extension · Growing radishes',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes',
      ],
      [
        'Minnesota Extension · Heat in the vegetable garden',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/how-excessive-heat-affects-the-vegetable-garden',
      ],
      [
        'Minnesota Extension · Postharvest handling',
        'https://extension.umn.edu/agriculture/specialty-crops/commercial-fruit-production/postharvest-handling-of-fruit-and-vegetable-crops-in-minnesota',
      ],
    ],
    play: [
      'The basket tracks food weight at harvest. Small roots weigh less. A woody root or soft tomato yields less usable food. The stand prices the usable portion and discounts older picks. These simulated weights and prices vary. Seed harvests stay separate.',
      'In living seasons, pick radishes for food before they bolt. Left in the bed, they bolt 8 to 12 days after maturity, sooner with repeated heat. Keep two in bloom together for pods. Collect dry pods within 21 days.',
      'Roma flowers can miss fruit set during a hot spell. Ripe clusters soften after 6 days and fall after 10. Pick for food or save seed from fully ripe fruit. Unpicked fruit never enters the basket.',
      'In new Living Gardens, heat, water stress and missed nutrients can leave lighter produce. Hot nights compound daytime heat at flowering. Sustained hot days can delay red color later.',
      'At the stand, weighed harvests earn about one coin per 4 g of usable radish or 10 g of tomato. Older unweighed harvests pay by grade. Prices fall after 3 and 5 days. After 7 days, the basket keeps your harvest but the stand stops buying. These game timers do not predict food safety or real shelf life.',
    ],
    experiment:
      'Pick two similar roots on the same day. Sell one now, keep one for three days, then compare the offers in your harvest basket.',
  },
  {
    id: 'tilth.setbacks',
    title: 'Why did this row fall behind?',
    icon: 'seeds',
    topic: 'Slow growth, pests and recovery',
    evidence:
      'Crowding, uneven water and shortages of essential nutrients can limit plant development. Heavy aphid feeding can distort leaves. Lady beetles feed on aphids and can take time to reach infested plants.',
    sources: [
      [
        'Colorado State Extension · Lady beetles and their larvae',
        'https://extension.colostate.edu/resource/lady-beetles/',
      ],
      ['UC IPM · Aphids and their natural enemies', 'https://ipm.ucanr.edu/home-and-landscape/aphids/'],
      [
        'Minnesota Extension · Growing radishes',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes',
      ],
      [
        'Minnesota Extension · Starting seeds indoors',
        'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/starting-seeds-indoors',
      ],
    ],
    play: [
      'In living seasons, inspect pale leaves and check moisture before buying a soil test. Repeated nutrient shortages slow growth and can leave small roots or fewer tomatoes. Restoring the supply helps later growth. It cannot recover a missed fruit set.',
      'A struggling plant can take up extra nutrients as supplies return. Severe shortages can still kill a plant. If a loss is imminent, check supplies today. Fresh compost takes time to break down.',
      'Check curled shoots under the magnifier. Repeated heavy feeding can leave small roots. Pick aphids by hand or watch for lady beetles. Accessible open flowers improve their chance of finding the plot in this model.',
      'In Living Garden a beetle feeding near an aphid colony can leave a brood. Look for a dark larva with orange marks a few days later. It can eat aphids after the adults leave. Hand removal spares it. A contact spray on the shoot can remove it.',
      'Until needed checks back within 30 days while the garden is active. After a week without progress, check the plant. New starts left in the shed begin to struggle at two weeks and fail at four. Tray cells last longer. After an annual dies back, its residue stays in the bed.',
    ],
    experiment:
      'Compare two rows from the same packet. Log both plots, clear aphids from one row and watch what happens to new leaves and root size.',
  },
]
