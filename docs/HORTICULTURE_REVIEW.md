# Tilth horticulture review

**December 17, 2026 · Local game v0.19.0**

## Whole garden review

**Release judgment.** Tilth has a playable local season with save and return. It is useful for asking what changed between two plantings. Its strongest evidence is the player’s history of actions, dates and observations. Its weakest evidence is the size and certainty of the effects the game assigns to those actions. A successful replay proves consistency within this simulation. Field performance still needs independent observation.

The July rainfall comparison remains a separate experiment. The central loop now goes from a named pot to a spot in a bed, a harvest or a packet, a sale or a second planting, and a return after winter. The gardener, house, shed, phone, two regional weather scenarios, gear, local saves and plot histories support that loop. Further evaluation should include uncoached players, physical phones and a review of the evidence for each cultivar. The fall walkthrough remains a proposal.

### Soil resilience · v0.19

[Mechanisms and references](SOIL_RESILIENCE.md) distinguish slow reserves and nutrient uptake from calibration assumptions. The [retest](THREE_YEARS_V19.md) found 211 third-year radishes from 384 unamended sites. Only 39 had no downgrade. Response to pale leaves recovered all 384, with 4,070 usable grams against 4,127 from the exact ledger. Observe an uncoached player before drawing conclusions about the prompts.

The new weights account for the named Roma supplier and comparison trials. Even with fewer fruits the heavier model almost doubled tomato receipts by weight. The next field comparison needs planting density, soil tests, treatment history, weather, first harvest, counts and rejects by cultivar. Compare plant condition separately from price. The separate 200-world check per region found early fall freezes in Columbus and too few 90°F days in Orlando.

### Living Garden · v0.15–18

The [v0.18 trials](THREE_YEARS_V18.md) test consequence and recovery. Across 24 amended gardens, responding to visible pale leaves produced 9,192 usable grams of radish. Access to the underlying ledger yielded 9,604 g. In the severe no-input test all 384 third-year radishes failed. A deterministic threshold accurately explains this simulation result. It has no demonstrated field predictive value.

- [UNH Extension](https://extension.unh.edu/resource/growing-vegetables-tomatoes-fact-sheet-1) describes gradual hardening over about ten days. [Maryland Extension](https://extension.umd.edu/resource/planting-vegetable-transplants) emphasizes exposure and protection from weather. Ten successful outings replaces the earlier weekly steps for new homes. The wind draw, duration tolerances and recovery clock need local trials.
- [Penn State Extension](https://extension.psu.edu/soil-testing) describes soil testing. The game provides qualitative nutrient bands, dated lab snapshots and a separate educational ledger. A simulated N score cannot estimate a real fertilizer requirement.
- The [Cherry Belle trial](https://ntrs.nasa.gov/api/citations/19900016184/downloads/19900016184.pdf) reflects controlled growing conditions. [Roma VF](https://www.bakkerbrothers.com/products/roma-vf) is a comparison variety. The weights in the basket, edible proportions and prices are game assumptions. We still need distributions for true-to-type crops, environments, dates and rejection reasons.
- [Colorado State Extension](https://extension.colostate.edu/resource/lady-beetles/) supports the role of predatory larvae. One brood per shoot and an exact feeding rate simplify a much more variable interaction. Mulch can suppress emergence as discussed by [Penn State Extension](https://extension.psu.edu/applying-mulches-in-home-fruit-plantings). The waiting period, survival draw and crowding response for each species require separate field evidence.

### Living seasons · v0.14

Read the [three-year comparison](THREE_YEARS.md) for matched trials, biological limits and next checks. In new Variable gardens, temperature spells, aging and gradual nutrient stress change these earlier results. All thresholds remain game settings. The older trials below document their original rule sets.

### Variable seasons · v0.13

Run `node tools/season-comparison.mjs` for [paired simulations](../tools/season-comparison.mjs). Sixteen garden identifiers are shared across the two pilot regions. Each arm starts 192 radish seeds in loam, three per hole, on March 20. Count recorded emergence by day 21. For each tomato comparison, 16 matching starts per arm use assisted watering. Transplant on March 21 in Orlando or 60 days later in Columbus. Compare keeping both shoots with removing the upper shoot as soon as possible. Count modeled fruit picked over the following 145 days. The basket and stand still count clusters.

| Scenario | Columbus | Orlando |
|---|---:|---:|
| First 365 days of rain, range in game mm | 762–1,452 | 1,065–1,622 |
| Radish at ½ inch, assisted | 179 | 179 |
| Radish at 2 inches, assisted | 130 | 130 |
| Radish at ½ inch, no watering | 137 | 146 |
| Roma fruit with both shoots retained | 49 | 65 |
| Roma fruit after upper shoot removal | 26 | 36 |

**What the paired runs show.** Same packet IDs and garden IDs select the same seed traits across regions. Assisted watering and enough growing time let the same seeds emerge in both locations. With rain alone the counts diverged. An early run killed ungerminated seeds after three dry days. The revised rule lets a dry seed wait. Wetting and drying cycles, disease, priming and exhaustion while waiting remain simplified. For the underlying sequence see [Penn State on seed biology](https://extension.psu.edu/seed-and-seedling-biology) and [Minnesota on seed storage](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds).

**Limits on interpretation.** These are regression tests of chosen rules. The trial has no measured lot age at purchase, germination test or storage temperature. The tray has two light options and discrete moisture states. The fixed root and pot ages, lag and stress limits need observation. See [Minnesota on starting seeds](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/starting-seeds-indoors).

**Roma.** Bee access can help set, and a plant can also set fruit on its own. Flower counts, two trusses, assigned shoot positions and stress penalties are assumptions. The upper shoot can only add fruit in this model. The experiment cannot establish a real pruning recommendation or compare local yields. See [Maryland on tomato pollination](https://extension.umd.edu/resource/tomato-pollination-and-bumblebee-visits) and [New Hampshire on pruning](https://extension.unh.edu/resource/pruning-tomato-plants-fact-sheet).

**Soil and squash.** The soil indices and pH are scenarios. A shared release multiplier cannot represent all the distinct chemistry of N, P and K. Compare [Minnesota on organic matter](https://extension.umn.edu/natural-resources/conservation/agricultural-soil-and-water/soil-organic-matter-in-cropping-systems). A loan pot isolates hand transfer, flower anatomy and a missed pollination. One eligible visit or brush stroke guarantees modeled set unless frost intervenes. Real pollen quantity, quality, repeated visits and plant stress can change that outcome. See [Florida on hand pollination](https://sfyl.ifas.ufl.edu/lawn-and-garden/pollination/), [Maryland on summer squash](https://extension.umd.edu/resource/growing-summer-squash-zucchini-home-garden) and [Utah State on harvest](https://extension.usu.edu/preserve-the-harvest/research/summer-squash).

**Next validation.** Observe real emergence by lot, soil and depth. Track flower position, set, retention and weights in both pruned and unpruned plants. Check first-season decisions and touch accuracy with gardeners. Keep a full squash crop and wind-pollinated corn behind those checks.

## Earlier review · v0.12 and Classic

The earlier measurements and priorities below document the baseline. Variable seasons now model differences between seeds, indoor care, soil activity and fruit set as described above.

### Two assumptions that changed the outcome

Run [the comparison](../tools/biology-check.mjs) with `node tools/biology-check.mjs`. These are 12 independent game runs using current garden rules, one native loam bed, assisted watering, the same position and one date per crop and region. Each radish run follows a single hole of three seeds for 30 days. Each tomato run follows a single purchased start until the last available pick or 125 days. A designated shoot is snipped at the first permitted opportunity. All saves are replay-checked.

| Trial | Orlando | Columbus | What it exposes |
| --- | --- | --- | --- |
| Cherry Belle at ½ inch | March 21 sowing, all three above ground March 27 | April 18 sowing, all three above ground April 24 | Seeds share one environment. No independent vigor or lot quality is drawn. |
| Same seeds at 2 inches | All three March 29 | All three April 26 | [Depth rules](../src/core/placement.ts) cap delay at two days. This is not a planting recommendation. |
| Same seeds at 3 inches | No emergence, three losses | No emergence, three losses | A hard cutoff above four times packet depth guarantees loss. Deep sowing is a risk. The exact cutoff and certainty lack field support. |
| Roma, keep both shoots | March 21 transplant, picks June 9 and 19 | June 2 transplant, picks August 21 and 31 | Two picks, independent of actual fruit count or weight. |
| Remove lower shoot | June 9 and 19 | August 21 and 31 | The game assigns no cost to the lower cut in this comparison. |
| Remove upper shoot | June 9 only | August 21 only | [Pick limits](../src/core/placement.ts) remove the second cluster by construction. No trial establishes a universal loss of half the yield. |

The [Cherry Belle packet](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) supports ½-inch cover and a roughly 24-day maturity target. The [Italian Roma Bush packet](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) describes a determinate plant and roughly 80 days from transplant. [UNH Extension](https://extension.unh.edu/resource/pruning-tomato-plants-fact-sheet) distinguishes pruning by habit and position relative to flower clusters. None establishes the paired outcomes above. The packet timing is a starting point for the [seasonal profiles](../src/core/development.ts). The two special variety-preview links use faster rules.

### What is supported and what is invented

| Topic | Horticultural basis | Boundary in this build |
| --- | --- | --- |
| Starts and survival | [Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/starting-seeds-indoors) discusses warmth, moisture, light and gradual exposure. | Every [indoor Roma](../src/core/trays.ts) emerges under automatic care. Its [portrait](../src/ui/trayPortrait.ts) uses age, stops at vegetative growth and cannot diagnose roots. Four weeks, three outings, weekly gaps, a 55–85°F high and indefinite waiting are rules. The jar timer, transplant delay, dry-day losses and seven-night survival checkpoint are uncalibrated. |
| Weather and season | [NOAA normals](https://www.ncei.noaa.gov/products/land-based-station/us-climate-normals) supply climate context. [Heat can interfere with fruit set](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/how-excessive-heat-affects-the-vegetable-garden). | [Weather](../src/core/weather.ts) blends monthly anchors with synthetic deviations and rain. The phone knows the coming game week exactly. [Soil temperature](../src/core/seedbed.ts) averages recent air temperatures. Exposure, wind, daylight, humidity, urban heat and shade over a day are incomplete. A single temperature check at a stage boundary cannot represent a run of hot nights. |
| Crowding, water and roots | [Irrigation guidance](https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/irrigation-strategies-for-vegetables) relates water needs to soil, plant and weather. | Two storage layers, square-foot pours, shared resource allocation, solar loss by daypart, the fixed irrigation amounts and barrel catchment are approximations. No measured root architecture, soil water potential, lateral redistribution, or canopy light curve. A meter shows game state without instrument error. |
| Nutrients and tillage | [Fertilizer grades](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/quick-guide-to-fertilizing-plants) report N, phosphate and potash by weight. [Intensive disturbance](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/reducing-tillage-in-your-garden) can disrupt soil structure and biological communities. | [Nutrient pools](../src/core/nutrients.ts) track points. Uptake dates, residue fractions, instant test precision, release rates and a fixed fungal recovery period have no validated conversion to laboratory results. There is no microbial population, pH response, or complete soil chemistry. |
| Radish roots and seed | [Heat can make roots woody or induce bolting](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes). [Seed Savers Exchange](https://seedsavers.org/grow-radish/) discusses pollination, isolation and recommends at least five seed plants for viability, with larger populations for maintaining varieties. | Bolting starts by player choice. Two flowering plants, a first eligible donor, six visitor points, timed pod drying and six seeds simplify reproduction. A logged pollen donor is a simulation assignment. There is no isolation distance, compatibility, regional pollen pool or genetic test. |
| Tomato fruit and seed | [Tomatoes generally self-pollinate](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds). Fruit ripeness and seed preparation matter. | The three-day wait after food maturity, five-day processing and 3–6 saved seeds are [game timings and counts](../src/core/seedSaving.ts). Bee activity changes the packet count. Fruit set does not require a bee. Vibration, individual flower abortion, fruit load, disease transmission and seed quality lack models. |
| Zinnia and volunteers | [Flower care](https://gardeningsolutions.ifas.ufl.edu/plants/ornamentals/zinnia/) and [seed collection](https://extension.oregonstate.edu/gardening/techniques/collecting-storing-seeds-your-garden) support separating decorative blooms from mature seed. | Six stem slots, replacement budgets, a binary visit effect and catching one-quarter more of the potential seed with a bag are [designed outcomes](../src/core/flowers.ts). A bag affects retention only. A dry head never guarantees viable seed. Color variation, [recruitment and burial](../src/core/volunteers.ts) omit inheritance, dormancy and a true seed bank. A weed patch is unidentified. |
| Insects, disease and controls | [UC IPM](https://ipm.ucanr.edu/home-and-landscape/aphids/) describes natural enemies and hazards to beneficials. | Only the radish aphid and lady beetle have a live population interaction. Simulated counts, movement, treatment response, mesh, visitor blocks and injury thresholds are designed. Other signs and disease cards are educational illustrations. No infection cycle or validated diagnosis exists. Never use in-game rates, labels or intervals for real applications. [Follow the actual product label](https://www.epa.gov/safepestcontrol/read-label-first-protect-your-household). |
| New crops | [Sweet corn](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-sweet-corn) relies on wind transfer to silks. [Most garden squash](https://extension.umn.edu/agriculture/specialty-crops/pollination/requirements) require transfer between male and female flowers. | These are guide comparisons. A generic visitor count would misrepresent both. The game has no corn, squash or lettuce growth rules, inheritance engine or simulated genetic engineering. |
| Selling food | A record can show when the gardener actually picked food or collected seed. | [Basket and stand](../src/core/sales.ts) use an event for one root or pick. The seven-day sales window is an economy choice. No weight, spoilage model, safety judgment or seed viability test follows from it. |

### Original priorities after v0.12

1. **Measure establishment first.** Store lot test date, sample size, method, endpoint and unknowns. Track emergence by individual seed, delayed emergence, disease and survival separately. Compare tray light and moisture histories before adding any numeric odds.
2. **Replace the upper-shoot shortcut.** Track flower clusters, their position, retained leaves, heat during flowering and fruit outcomes. Compare matched plants with retained shoots against each removal. Preserve older gardens with versioned rules.
3. **Validate the environment before adding crops.** Check soil moisture and temperature at several depths against observations in each pilot. Review region-specific sowing windows and nutrient units. Ask players to identify one measured observation, one rule and one unresolved cause after each season.
4. **Test a contrasting reproductive system.** When a new playable crop is justified, choose a small squash comparison with separately identifiable flowers and recorded visits. Keep wind-pollinated corn on a distinct path. Validate filled seed separately from germination.

The remaining sections document earlier simulation trials and the evidence still needed for each.

**How to read the new guide.** [Botanical Interests](https://www.botanicalinterests.com/collections/lettuce) separates lettuce, greens, bok choy and the two squash seasons, and [Johnny’s](https://www.johnnyseeds.com/indeterminate-tomatoes/) groups tomatoes by habit. Tilth borrows this way of browsing. Seed type, heritage and GE status remain distinct claims about a particular listing. A missing label stays unknown. The [authoring guide](../library/README.md) describes how to add an example without changing the simulation.

**What should I change next time?** In the Orlando cutting garden, keeping two faded heads for seed without bags and deadheading four produced both a second display and 12 seeds by July 1. Leaving all six heads produced 30 seeds and no new flowers by that date. The result depends on which heads the gardener keeps and when they look again.

The garden offers clues before the player buys anything. Use **Log plot** in the bed or on the phone to record visible signs for every plant still unlogged today. Add a personal note, revisit the site and open **Phone → Plots → Compare sowings**. Check planting time, depth, spacing, care, observations and any dated sample. Missing measurements should stay unknown. The shared field guide offers explanations and experiments.

## Follow a garden decision in v0.11

The portfolio’s *Practical Gardening Guide* moves from site and soil to watering, observation and intervention. The shared [growing guide](../src/ui/growing.ts) uses that progression and puts each trial beside the reason to try it. Additional basil, hornworm and powdery mildew cards are reference material. Keep species-specific scenarios separate until the crop or pest has an implemented model.

| Question | Experiment and boundary |
|---|---|
| Did I miss a seedling? | Hold the can over one end of a row. Inspect the other end with the meter. [Spatial tests](../tests/watering.test.ts) cover dry spots, repeated local saturation, root competition and barrel accounting. Every foot has two water layers. Flow between neighboring soil cells and pressure in irrigation lines remain out of scope. |
| Did turning help? | Compare a bare bed with a recently tilled bed. [Washington State University](https://soilhealth.wsu.edu/2022/09/06/monitoring-the-mambo-between-soil-biology-and-tillage/) describes short-term access to organic matter and disruption to fungal filaments. The simulation uses an initial residue pulse, half-rate compost release and a recovery window. These parameters are illustrative. The soil sensor measures game nutrients only. |
| Should I keep this volunteer? | Compare the returning zinnia in Plot 6 with a cleared spot. [University of Georgia Extension](https://fieldreport.caes.uga.edu/publications/B954/flowering-annuals-for-georgia-gardens/) lists zinnia among annuals that may reseed. [Maryland Extension](https://extension.umd.edu/resource/manage-weeds-without-chemicals-maryland) considers which plants to keep. In Tilth, zinnias and radishes can self-sow. Location, survival, the cap and the time to emerge are game assumptions. One recruit can contribute to flowering or crowd a neighbor. |
| What could I sell? | A local coin economy tests the decision to use or retain stock. The seven-day market window is a play rule. It makes no claim about food safety, storage or market value. |

## Try it from one planting screen

In an Orlando garden with loam, sow three Cherry Belle seeds ½ inch deep on March 21. Choose **Sow & continue**. Give the second hole six inches of space and three seeds, then **Sow & finish**. Water once each morning. When seedlings appear, choose **Thin seedlings** for the first hole. Use two short strokes to cut the outside seedlings and leave #2. Dragging straight across the whole group can cut all three. Leave the second group together. Log the whole plot and compare the two holes on the phone. The crowded group is an experiment. The [Cherry Belle packet](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) calls for single seeds spaced an inch apart, thinned to two inches when about an inch tall.

Use **Add planting** to plant in an existing bed another day. A previously occupied spot becomes available after the last plant there is removed. Start a new hole beside a living plant to see its effect on spacing. One shared planting action connects the seedlings. Removing weeds and thinning crops remain distinct decisions.

## What changed in the trials

### What do I give up when I deadhead?

Run `npm.cmd run trials:flowers` to repeat [four choices in each region](../tools/flower-trials.mjs). One Garden Zinnia grows outdoors in loam under assisted watering, with ¼ inch of seed cover. In Orlando the March 21 sowing first bloomed May 23 and all six heads had faded by June 6. In Columbus the June 2 sowing first bloomed August 10 and all had faded by August 24. The mesh comparison starts with the covering installed at sowing. All other plants grow uncovered. When all six flowers have faded, either leave them, mark heads 1 and 2 for seed and remove the other four, or remove all six.

Each row counts new flowers opened over the **next 25 days** and seeds collected from heads dry at the end of that period. The tables below report simulation outcomes, with one plant per decision in each region.

| Decision | Orlando by July 1 | Columbus by September 18 |
| --- | --- | --- |
| Leave six | 0 new flowers, 5 dry heads, 30 seeds | 0 new flowers, 6 dry heads, 36 seeds |
| Tag two, deadhead four | 3 new flowers, 2 dry heads, 12 seeds | 4 new flowers, 2 dry heads, 12 seeds |
| Deadhead six | 3 new flowers, no dry heads or seed | 4 new flowers, no dry heads or seed |
| Mesh, leave six | 0 new flowers, 5 dry heads, 15 seeds | 0 new flowers, 6 dry heads, 18 seeds |

**Watch the observation window.** The mixed approach matched the number of blooms from deadheading all six during these 25 days. The [model](FIELD_MODEL.md#a-flower-for-the-vase-or-a-head-for-seed) limits how often a plant can form a replacement bud. The comparison ends before all removed heads could be replaced. A later count could change the conclusion. In the uncovered Orlando plots, both deadheading choices brought bees back on four days during follow-up. The untrimmed plants had no flowers open during that period. Their seed counts reflect earlier visits while the original flowers were still open.

**What the sources support.** [Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/zinnia) recommends ¼ inch of seed cover and a soil temperature of at least 70°F for direct sowing. The [California Giants Blend packet](https://www.botanicalinterests.com/products/california-giants-zinnia-seeds) illustrates sowing three together and thinning to one per foot. Check the cultivar for spacing, pollen and nectar. [Clemson Extension](https://hgic.clemson.edu/factsheet/how-to-grow-zinnias-the-best-varieties-care-tips/) gives about 8–12 weeks from direct sowing to bloom. The [Garden Zinnia card](../library/cards/plant.garden-zinnia.json) records this range separately from Tilth’s 60 suitable days.

[UF/IFAS](https://gardeningsolutions.ifas.ufl.edu/plants/ornamentals/zinnia/) describes leaving leaves on a cut stem and removing old flowers to extend the display. For seed, [UC Agriculture and Natural Resources](https://class.ucanr.edu/sites/default/files/2025-03/UCANR_387072.pdf#page=6) describes cross-pollination and the brown, dry harvest cue. In the field guide, **Which flowers should I keep?** connects those observations with the choices in the magnifier.

**What remains uncertain.** Garden Zinnia is a fictional open-pollinated mix. Six initial heads, the rebloom schedule, nutrient costs, dry-down time, vase life and seed counts are design choices. Whole-plot mesh halves the count in this trial because an unbagged dry head gives three seeds without a visit and six with one. That ratio provides no estimate of real pollination success. The game leaves pollen parentage, seed fill, genetic inheritance, storage losses, disease and lot viability unresolved. Compare actual emergence from numbered heads under matched conditions before estimating germination or survival.

### What does a seed bag change?

[University of Maryland Extension](https://extension.umd.edu/sites/extension.umd.edu/files/2025-09/Seed%20Saving%202025.pdf#page=8) describes fitting mesh over drying seed heads after bloom to retain seed. This is general collection guidance. The amount lost from an uncovered Garden Zinnia head in Tilth is a design choice.

Recreate the June 6 garden with `npm.cmd run trials:flowers -- --example`. On plot 1, place a bag on head 1 and a ribbon on head 2. Snip faded heads 3–6. In the [July 1 comparison](../tests/handCare.test.ts), both saved heads had received bee visits. The bagged head yielded eight seeds, the ribboned head six. Three replacement blooms were open. The extra seeds came from catching loose seed. Neither the ribbon nor the bag made an individual seed more likely to sprout.

### Vegetables in the two regions

Run `node tools/garden-trials.mjs` for [18 comparisons](../tools/garden-trials.mjs). Each starts with a separate in-ground plot built the day before planting and validates the saved history by replay. The table uses morning planting and one 6 mm hand watering each morning, even if rain follows. The runner also includes six rain-only comparisons. The trials advance one morning at a time without intervening at warnings. These are repeatable game scenarios under fixed weather. They cannot estimate field probabilities.

| Trial | Outcome in Tilth | Interpretation |
| --- | --- | --- |
| Orlando, March 21, two radish seeds ½ inch deep and an inch apart in sand or loam | Both emerge and produce small, woody roots on May 1, after 41 days. | Crowding restricts enlargement. Delays also expose the roots to more hot days. |
| Same conditions, two-inch gap | Both full-sized on April 14, after 24 days | Wider spacing leaves room to grow. |
| Same date and depth in clay, either gap | Both emerge, then both are lost to waterlogging on April 7, after 17 days. | Spacing alone cannot correct excess water. |
| Orlando loam, three seeds in one hole | Keep #2 after emergence and get one full-sized root April 14. Leave all three and get three small and woody roots May 1. | The first treatment has three emergence successes and two deliberate removals. |
| Cherry Belle buried three inches | Failed to emerge. Germination unknown. | No underground milestone was recorded. The cutoff is a game setting. |
| Outdoor Roma start in loam, March 21 | Lost after a 28°F low in Columbus. Ready June 14 in Orlando, after 85 days. | The Orlando plant loses five growth days to waterlogging. With assistance it reaches first pick June 9. |
| Orlando loam, radish sown July 7 | Emerges but is lost to waterlogging on July 31. | The run ends before a harvest can show the effect of heat on texture. |

In the six rain-only runs, all 12 radish seeds were lost before emergence by March 27. They share one weather series, with each plot starting empty at construction. Vary starting moisture and sowing dates before drawing broader conclusions.

The [field tests](../tests/seedbeds.test.ts) distinguish an unobserved outcome, a deliberate removal and a loss. The [water tests](../tests/hydrology.test.ts) cover recovery, prolonged saturation, equipment, water balance and assisted harvest dates. The [browser playthrough](../tests/browser.mjs) checks a later sowing, repeated placement, a non-default keeper, stock and reload. The [March–June walkthrough](../tests/season.mjs) follows a second crop and nitrogen carryover.

### How does a watering plan interact with the soil?

Run `node tools/garden-trials.mjs --watering` for 15 comparisons. Sow two Cherry Belle seeds in separate holes in Orlando on March 21, two inches apart and ½ inch deep. Each automatic watering applies 6 mm in the morning without a drip line. Intervals begin on sowing day. The threshold trial orders a meter the previous day. Each cell shows **days to harvest or loss / number of waterings**. Both roots reached full size unless marked otherwise.

| Watering rule | Sand | Loam | Clay |
| --- | --- | --- | --- |
| Daily | 24 / 24 | 24 / 24 | 17 / 17, both lost |
| Every two days | 31 / 16 | 24 / 12 | 28 / 14, woody |
| Every three days | 33 / 11 | 25 / 9 | 25 / 9 |
| Below 3 mm | 24 / 24 | 24 / 6 | 25 / 7 |
| Assisted | 24 / 16 | 24 / 8 | 24 / 7 |

In sand, spacing waterings three days apart delayed harvest by nine days compared with assisted care. In clay, the threshold and assisted plans each ran seven times but reached harvest a day apart. The timing of a watering matters as much as the count in this example. A threshold checks total water. Assistance checks what each plant can reach. Neither anticipates rain.

[Minnesota Extension](https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/irrigation-strategies-for-vegetables) connects moisture near the surface to germination and describes how texture and root depth affect water availability. [UC IPM](https://ipm.ucanr.edu/home-and-landscape/aeration-deficit/) explains why low oxygen can leave a plant wilting even in wet soil. Tilth uses two shared layers and a [waterlogging counter](FIELD_MODEL.md#when-a-wet-bed-becomes-a-problem). The fixed watering amounts, drainage rates and five-day loss rule are game choices. Do not use this table to schedule irrigation in a real garden.

### When does time of day change the outcome?

In the [timing tests](../tests/daylight.test.ts), March 25 in Orlando reaches 86°F. A bare plot gets 6 mm from a morning hand pour, 5 at midday and 6 in the evening. Three pours apply 18 mm and deliver 17. At 92°F, the midday pour delivers 4 mm on bare soil or 5 mm under mulch. A scheduled drip line still delivers its 3 mm dose.

On the 86°F day a new uncovered seed hole with 2 mm of surface water meets the usual moisture check. A midday sowing needs 3 mm that first day. An evening watering can still help it. A Roma start planted at midday spends one extra suitable day settling in at the same burial depth. These are [game rules](FIELD_MODEL.md#when-an-action-happens). Time applies to the individual action. The model does not simulate a sequence of hourly conditions.

[Minnesota Extension on heat](https://extension.umn.edu/about/our-stories/news/yard-and-garden-news/keep-gardens-thriving-through-the-heat) covers morning watering, drip and moisture conservation. Its [vegetable watering guide](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/watering-the-vegetable-garden) also cautions against leaving a stressed plant short of water while waiting for a preferred time. [Maryland Extension](https://www.extension.umd.edu/resource/planting-vegetable-transplants) suggests calm, cloudy conditions to reduce transplant stress. Record soil moisture, wind and exposure alongside the clock in future field comparisons.

### Which clock is the player reading?

[Cherry Belle](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) sets a 24-day target from direct sowing. The [Italian Roma Bush packet](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) gives 80 days from transplanting. Tilth uses those targets under suitable conditions. The [intermediate stages](FIELD_MODEL.md), extra 35 days for direct-sown tomatoes, ten nights to root a sucker, nutrient budgets and delays need validation. The phone shows elapsed calendar days alongside visible milestones.

**Check the winter record.** In the [December 30 example](../tests/yearGarden.ts), the same two plantings produced one cut flower, one packet and one food harvest in each region. The packet came from June 27 in Orlando and September 11 in Columbus. Both plots had an October 19 report of 116 N, 30.5 P and 53 K game points. Advancing 80 days brings the player to March 20 of Year 2. The autumn sample stays dated October 19. A new sample is needed to compare it with a spring measurement. The calendar alone tells us little about a particular bed’s readiness.

For historical comparisons, add `--seasonal` to either trial command for the v0.5 single water store. Use `node tools/garden-trials.mjs --accelerated` alone for the 18 v0.4 trials.

## What belongs on a card

Keep the cultivar, purchased lot, individual plant, observation and game rule separate. The [v2 kit](../library/README.md) has four templates, 20 reference cards and an [authoring prompt](../library/AUTHORING_PROMPT.md). Each sourced claim needs a locator, scope and appropriate units. Use unknown values when evidence is missing.

| Decision | Evidence to retain | Where the game still simplifies |
| --- | --- | --- |
| Sow now or start indoors | Region and season, soil temperature with comparison sign, moisture, seed quality, direct sow versus transplant, sowing depth and seed count | Air means stand in for soil temperature. Sown seeds share their local surface water layer across depths. |
| Thin or wait | Germination and emergence as distinct endpoints, thinning height or stage, method, final stand, gap, row spacing and succession interval | Seeds in identical conditions respond alike. Underground germination stays hidden. Height cues are references. Play uses stages. |
| Water or wait | Time of day, crop stage, rooting depth, texture, drainage, recent rain, measured moisture and signs of excess | The simulated daily high stands in for midday exposure. There is no hourly weather, oxygen measurement or species-specific flooding tolerance. |
| Prune, keep or transplant | Growth habit, plant part, shoot relative to flower cluster, propagation route and follow-up duration | The game simplifies the second fruit cluster, hardening and jar rooting. |
| Scout again | Host and stage, visible signs, lookalikes, date of return, natural enemies, bloom, active ingredient and effects on visitors | Aphids and adult lady beetles interact on radishes. Leaf spots remain practice examples. The game has no disease transmission model. |
| Prepare another crop | Soil texture, drainage, sample date and depth, method, residues, cover, nutrient units, fertilizer grade, weed persistence and possible carryover | Reports and sensors reveal game N, P and K points. Laboratory chemistry, infective residues and a weed seed bank remain open. |
| Save seed | Plant part, flowering overlap, pollen source, isolation, cultivar stability, harvest maturity, processing and storage | A saved lot tracks its seed parent and, for radishes, a pollen donor. Zinnia packets retain the exact head. Seed counts and drying times follow game rules. Genetic variation, storage losses and seed health remain open. |

### Seed and seedling decisions

The [Roma packet](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) describes ¼-inch depth, groups of three, and one keeper every 24 inches when seedlings are about two inches tall. Direct sowing is a mild-climate option after frost with soil at least 60°F. The packet favors starting indoors four to six weeks before transplanting. [UF/IFAS Extension](https://blogs.ifas.ufl.edu/escambiaco/2014/09/30/thinning-vegetable-seedlings-2/) describes snipping at soil level to protect the remaining roots. The game lets a player experiment with one to three seeds per outdoor hole. One start occupies its own spot.

[University of Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/starting-seeds-indoors) describes separate cells and gradual exposure to outdoor sun and wind. Tilth’s windowsill tray assumes emergence, provides four weeks of protected growth and represents gradual exposure with three supervised visits spanning at least two weeks. It excludes indoor seeds from outdoor germination figures. A hardened start can still freeze after planting.

### Temperature, pruning and interpreting success

[Minnesota’s radish guide](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes) connects heat with woody roots and flowering. [Maryland Extension on tomatoes](https://www.extension.umd.edu/resource/growing-tomatoes-home-garden) covers frost sensitivity and burying stems. Its [fruit-set guidance](https://extension.umd.edu/resource/poor-blossom-and-fruit-set-vegetables) connects temperature extremes and other stresses to reproduction. The specific pauses, freeze outcome, size and texture thresholds in the [model](FIELD_MODEL.md) are design choices. Scenery, sun direction, cold acclimation and accumulated thermal time still need work.

The Roma is determinate. [Iowa State Extension](https://yardandgarden.extension.iastate.edu/how-to/pruning-tomatoes-home-garden) makes the first flower cluster a useful landmark. The pruning screen lets the player keep both shoots or cut one or both. Each cutting can develop in its own jar. Losing the upper shoot also costs the second fruit cluster in this model. The fixed link between a shoot and one pick is a simplification. [Mississippi State Extension](https://extension.msstate.edu/lawn-and-garden/vegetable-gardens/tomatoes) discusses reusing rooted tomato suckers. Successful rooting, transplant establishment and survival seven nights later now have separate outcomes. The phone can separate nursery starts, tray starts and cuttings. Seven nights is a follow-up interval chosen for play.

### What a dated sample can tell you

**Historical exercise for the Classic rules.** Order a soil kit, sensor and vermicompost from **Computer → Hardware store**. Use **Shed → Tools** to install the sensor. In **Soil care**, sample a fresh bed before using the castings. The sensor changes immediately from **120 N, 32 P, 56 K** to **126 N, 34 P, 60 K**. The report two mornings later still describes the first sample. A second sample can document the change. A water meter measures moisture separately.

[Minnesota Extension’s sampling guide](https://extension.umn.edu/about/our-stories/news/step-by-step-lawn-garden-soil-sampling-guide) describes combining four to six garden subsamples from at least six inches deep. Its standard panel includes phosphorus, potassium, pH, organic matter and estimated texture. Nitrogen testing can be requested separately. [UF/IFAS](https://ask.ifas.ufl.edu/publication/SS479) discusses why routine tests can omit nitrogen. Tilth treats one action as a 0–6 inch composite. The two-morning turnaround and exact N, P and K balances are fictional. The game has no measured nutrient concentrations or fertilizer recommendations.

[Minnesota Extension on organic matter](https://extension.umn.edu/natural-resources/conservation/agricultural-soil-and-water/soil-organic-matter-in-cropping-systems) explains the roles of microbes and temporary nitrogen tie-up. Tilth releases compost and residues on moist nights unless the plot is waterlogged, tracks exports separately and pauses a growth step when any required element is unavailable. The immediate gain from worm castings is a gameplay shortcut. Empty ground can grow weeds and sheet mulch ages. [UC IPM on chickweeds](https://ipm.ucanr.edu/home-and-landscape/chickweeds/) describes persistent seed. Real cover breakdown, seed dormancy and depletion still need separate models.

### How should a player read NPK?

The bag and the sensor answer different questions. [UConn’s vegetable fertilizer reference](https://plantsoilcenter.cahnr.uconn.edu/2026/11/05/suggested-fertilizer-practices-for-vegetables-and-herbs/) uses the US grade convention. The label shows percentages by weight of nitrogen, available phosphate as P₂O₅ and soluble potash as K₂O. A 10-10-10 grade supplies all three. Sulfate of potash at 0-0-50 supplies potassium without N or P. A pesticide has no fertilizer grade here, even when its active ingredient contains potassium.

[Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/quick-guide-to-fertilizing-plants) connects nitrogen with leafy growth, phosphorus with roots and fruiting, and potassium with hardiness. Excess nutrients can also harm plants or water quality. A real soil recommendation depends on the crop, test method and site. Tilth’s [three balances](FIELD_MODEL.md#nutrient-balance-and-fertilizer-labels) use invented point values and cannot convert a grade into a field rate.

Run `node --test tests/nutrients.test.ts` for [eight checks](../tests/nutrients.test.ts). Two make useful comparisons.

- **Too little K.** In Orlando loam, sow 30 Cherry Belles on March 21 at three-inch gaps, ½ inch deep, with assisted watering. By growth day 20 the plants would need 60 K points. The bed starts with 56. Four plants wait at day 19 without taking extra nitrogen. After one in-game potash pack, all reach at least day 20 the following morning. Potash alone cannot resolve a phosphorus shortage.
- **Too much K.** With a single radish in a fresh bed, a potash pack at planting and another 14 days later bring the available K to 95. The plant pauses for three nights, then resumes without another addition. Both mineral products share a 14-day interval. The effect, threshold and interval are gameplay settings. The model does not simulate salinity, leaching or nutrient antagonism.

### What the magnifier can show

The [whole-plant illustration](../src/ui/wholePlant.ts) shows roots in section, rosettes or trusses, flowering, ripening and visible leaf signs. It illustrates a growth stage. It cannot measure a particular root system or diagnose a cause. [Maryland Extension](https://extension.umd.edu/resource/vegetable-garden-weather-and-pest-protection) explains how secured covers can exclude arriving insects while leaving pests underneath and restricting pollinator access. Early mesh in Tilth blocks flying aphids. Later installation can leave both prey and predators inside.

The magnifier’s repeat observations illustrate [lady beetles near aphids](https://ipm.ucanr.edu/home-and-landscape/aphids/). For a leaf with rings, compare possible explanations and check the lower leaves again. [Minnesota Extension on early blight](https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/disease-management/early-blight-in-tomato-and-potato) discusses splash and affected debris. A practice image cannot justify contaminating a bed.

[University of Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/aphids) discusses contact controls, natural enemies and unintended effects of residual pesticides. In Tilth, [two fictional products](../src/core/supplies.ts) require aphids logged on radishes today. Both are unavailable during bloom, under mesh and for seven days after the previous treatment. Soap reduces the colony on each logged shoot and can affect a beetle there. The permethrin example also removes beetles across the plot and blocks their return for seven game days. The game cannot predict pest counts, beneficial insect mortality, residues or yield loss. Follow the [real product label](https://www.epa.gov/safepestcontrol/dos-and-donts-pest-control) for actual restrictions. Simulation timing gives no treatment or harvest guidance.

### Does an immediate reduction last?

[Utah State Extension](https://extension.usu.edu/planthealth/research/aphid-pests-on-vegetables) lists radish as a cabbage aphid host. That supports the pairing. It provides no local attack rate for Cherry Belle. The [matched trials](../tools/insect-trials.mjs) compare six choices in both regions. Start with one in-ground radish planted ½ inch deep at 12 × 12 inches on March 21 in loam. Choose assisted watering. All branches share the weather and position within their region.

In the Orlando game the first adult visited on April 1, when the untreated shoot had 12 aphids. Each cell gives the visible aphids / adult beetles after any action that morning.

| Decision | April 1 | April 3 | April 8 | Food ready |
| --- | --- | --- | --- | --- |
| Leave uncovered | 12 / 1 | 0 / 3 | 7 / 0 | April 14 |
| Mesh before emergence | 0 / 0 | 0 / 0 | 0 / 0 | April 14 |
| Mesh on March 31 | 12 / 0 | 21 / 0 | 40 / 0 | April 19 |
| Mesh on April 1 | 12 / 1 | 5 / 1 | 0 / 0 | April 14 |
| Soap on April 1 | 4 / 0 | 8 / 1 | 7 / 0 | April 14 |
| Broad spray on April 1 | 1 / 0 | 3 / 0 | 22 / 1 | April 15 |

The broad spray produced the smallest immediate count among the product treatments on April 1. Surviving aphids and new arrivals rebuilt the colony before the first returning beetle could feed. Earlier mesh trapped a growing colony without its predator. The 40-aphid ceiling is a drawing and model limit.

In Columbus the first beetle appeared on April 13. All six roots reached food maturity April 16. The branch covered just before the beetle would have arrived reached 40 aphids on April 20, after food maturity. This comparison shows why timing matters in the model. A single log cannot establish a cause in a real bed. Weather, the arrival schedule, nutrition, missing predators and the short crop cycle all limit interpretation. No real product advice or predictions of regional pressure follow from these runs.

### Should I brush off the aphids?

[Maryland Extension](https://extension.umd.edu/resource/aphids-home-gardens/) describes rubbing aphids off a plant and explains that natural enemies can limit outbreaks. These are two choices a player can compare on the same radish.

Start two copies of the Orlando garden above at the first beetle visit. On April 1, leave one shoot alone and brush off all 12 aphids on the other. [The hand-care test](../tests/handCare.test.ts) preserves the earlier count and follows the same shoot.

| Visit | Left alone | Brushed by hand |
| --- | --- | --- |
| April 1, after care | 12 aphids, 1 beetle | 0 aphids, 1 beetle |
| April 2 | 9 aphids, 2 beetles | 0 aphids, 0 beetles |
| April 8 | 7 aphids, 0 beetles | 7 aphids, 0 beetles |

The beetle remained immediately after brushing. It moved on overnight when prey ran out. New arrivals brought the two counts back together within a week. Players can learn to check again. The exact visits and the model’s perfect removal of each touched aphid are fictional. A real plant may harbor insects outside the inspected area.

### When should I leave a crop for seed?

**Historical v0.7 seed trial.** Seven isolated gardens used the same simulated Orlando spring, in-ground loam, morning planting on March 21, assisted watering and no other flowering crops. Each final save passed replay validation. Plot 1 held either one Cherry Belle, two Cherry Belles six inches apart, or a single Roma start. Radishes had ½ inch of soil cover. The Roma had 1 inch of extra stem buried. Keep the radishes for seed at food maturity on April 14. For the two treatment comparisons, use **Log plot** on April 27 to record the practice clusters before flowering. Covered plots kept their mesh from planting. The v0.8 rules require an actual logged aphid sighting. The older treatment dates are retained for comparison.

| Garden | Observed result in Tilth |
| --- | --- |
| One radish | Flowered April 28. No pods by June 26. |
| Two open radishes | Flowered April 28. Green pods May 7 and dry pods May 28. The first collected stalk yielded six seeds. |
| Two under mesh | Flowered April 28. No pods by June 26. |
| Two with the soap example | Green pods May 7 and dry pods May 28. |
| Two with the broad-spectrum example | Green pods May 10 and dry pods May 31. The absence of visitors overlapped flowering. |
| Roma open to visitors | Fruit ready to eat June 9. Leave it on the plant until June 12 to collect seed. Six seeds available June 17. |
| Roma under mesh | Same dates, three seeds available June 17. |

These outcomes reflect the [seed rules](FIELD_MODEL.md#from-a-food-harvest-to-seed). A second accessible flowering radish supplies pollen. Visitors, weather and water stress affect timing. Pods must dry before collection. [Seed Savers Exchange](https://seedsavers.org/grow-radish/) describes cross-pollination, isolation and dry brown pods. It recommends saving from at least five radishes for viable seed and larger populations to maintain a variety over generations. A pair is Tilth’s smallest playable example. It gives no assurance of true-to-type seed.

[Arizona Extension](https://extension.arizona.edu/publication/growing-tomatoes) describes how tomatoes can self-pollinate with pollen moved by wind or insect vibration. [Minnesota Extension on seed saving](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds) distinguishes open-pollinated and hybrid varieties and describes fully ripe fruit, seed cleaning, drying and storage. Tilth compresses the work into five mornings after the player chooses a seed harvest. Real viability and seed health remain unknown.

## Open evidence and model questions

The next useful test is whether players can compare two plantings and explain what they would try differently. Ask them to locate a change in watering or soil care, identify the evidence available on that date and give another possible explanation. Keep observations, simulated causes and sourced advice distinct.

1. **Lot-level evidence.** Record lot ID, packed and tested dates, storage, treatment, test conditions, counts and observation interval. Compare actual emergence under matched conditions. Introduce uneven outcomes only with defensible data. Never convert a packet’s timing range into a success percentage.
2. **Soil context.** Test whether players can distinguish a past sample from a live reading. Before adding laboratory-style values, specify the sampling method, units, location, uncertainty and regional interpretation for each property.
3. **Water and light.** Compare the two layers against observed seed-depth moisture, drainage, root growth and time to harvest across starting conditions. Investigate surface crusting, oxygen stress and recovery. Add a sunlight history that separates exposure from geometric overlap.
4. **Repeatable scouting.** The first radish comparison is playable. Check additional planting dates, realistic sampling methods, beetle life stages, predator movement between plots and local evidence for crop damage before generalizing.
5. **Reproduction.** Log blossoms and visits per plant, stage-specific weather, pollen source, filled pods, mature seed counts and subsequent emergence. Compare identical conditions with and without flower access before estimating any real effect.
