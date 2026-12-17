# Tilth variable matrix

Reviewed against v0.19.0 on 2026-12-17. The game requires no credentials, API keys, location permission or environment file. Record only the names of any future secrets. Keep personal `.garden` backups private.

## Local operation

| Name | Type | Location | Default | Required | Secret | Used By | Notes | Last Verified |
|---|---|---|---|---|---|---|---|---|
| `engines.node` | Version | `package.json` | ≥24 | Yes | No | Build and tests | Tests run TypeScript directly in Node. | 2026-12-16 |
| `--host`, `--port` | Loopback address and TCP port | `package.json` | `127.0.0.1:5176` | Yes | No | Vite and Launchpad | Both dev and preview use `--strictPort`. Run one at a time. | 2026-12-16 |
| `tilth:skipNotice` | Local display preference | `src/ui/notice.ts` | Absent | No | No | Startup and Settings | Value `1` skips the reminder on this origin. It records no agreement and is absent from garden exports. | 2026-12-16 |

## Soil resilience · v0.19

| Setting | Rule | Source |
|---|---|---|
| `initialReserve`, `reserve`, `releaseTicks` | Finite starting N, P, K. Transfer at most 0.5 points after uptake per 6, 10, 5 suitable nights respectively, below 30, 8, 14 available. No annual refill. | [Soil reserve](../src/core/soilReserve.ts) |
| `gaps`, `peakLimitation` | Per-element deficit, extra uptake up to 0.5 each. Peak and current limitation reduce mass. A carried v0.18 deficit finishes on its original rules. | [Allocation](../src/core/plantNutrition.ts) |
| `hotRipeningDay`, `colorPauses` | Every second consecutive ripening day over 85°F can delay color. Combined day and night heat also reduces set. | [Field](../src/core/field.ts) |
| `waterSetbacks`, `hotFilling` | Potential root 8–22 g and fruit 70–170 g. Sizing stress cuts potential up to 40%. | [Size](../src/core/cropResponse.ts) |
| `SHORTAGE_WINDOW` | Up to seven nights in one advance for selected plots and already stalled plants only. A recent loss is required. No saved mute. | [Warnings](../src/core/shortages.ts) |

## Living Garden · v0.15 through v0.18

The [release notes](STEWARDSHIP.md) distinguish game settings from evidence. These rules require `stewardship`. Earlier homes retain their receipts. The separate upgrade applies the underlying living seasons first.

| Setting | Current assumption | Implementation |
|---|---|---|
| Outings | After 28 growth nights, 10 suitable outings of 2–8 hours. Forecast and light shape the recommendation. Manual by default. Individual assistance and watering operate independently. | [Hardening](../src/core/hardening.ts) |
| v0.18 food weight | Root draw 8–14 g and tomato draw 50–70 g per fruit. Small root factor 0.6. Shortfall reduces weight. Woody root usable share 0.4 and soft fruit 0.5. Seed saving earns no food weight. | [Harvest](../src/core/harvest.ts) |
| Nutrient shortage | Wait two suitable opportunities before accepting partial uptake. Deficit thresholds in game points are 3 for radish, 6 for zinnia and 11 or 12 for Roma start or seed. Four further opportunities to intervene. Loss on the next critical shortage. | [Nutrients](../src/core/nutrients.ts) |
| Local brood | Adult with at least 6 aphids on a mild day. One feeding larva visible on brood days 4–11 if prey persists. The daily model deducts five aphids. Freeze, contact treatment or loss of prey can end feeding. | [Colony](../src/core/ecology.ts) |
| Fallen seed | Initial delay 0–18 days. A 0.36 draw adds 150 days. Establishment weight starts at 0.78, subtracts 0.17 per neighbor within 6 inches and age in days divided by 1600, with a floor of 0.1. These weights are game settings. | [Recruitment](../src/core/volunteers.ts) |
| Year comparison | Dated food weights, volunteers, observations and losses. Compare elapsed days in an open season. Do not reconstruct earlier picks from current mass rules. | [Seasonal memory](../src/core/seasonMemory.ts) |

## Living seasons · v0.14 foundation

| Setting | Game rule | Module |
|---|---|---|
| `biologyStart` | Day one or the day after choosing a copy. Earlier harvest receipts keep their grades and prices. | `engine.ts` |
| Temperatures | Overlapping four-day anomalies keyed to region, date and world. Roma thermal stress builds above 90°F days or 70°F nights and below 55°F nights, with extra penalties for sustained spells. | `weather.ts`, `trusses.ts` |
| `stillDays` | A progress check at seven consecutive stalled days and every 28 more. | `progress.ts` |
| `stressDays` | Shortfalls cost two suitable days per affected step, then partial uptake. Pale from three shortage days, deficient from six. Recover one day when sufficiently supplied. | `nutrients.ts`, `field.ts` |
| `feedingDamage` | A delay every second heavy-pressure day. Five accumulated days of sustained feeding can restrict root size. Predator search draws are more favorable with accessible open flowers. | `ecology.ts` |
| Aging | Unemerged 45 days. Root bolts 8 or 12 days after maturity. Stalled flowering 35 days, dry pods 21. Roma softens at 6, falls at 10. Spent vine dies back after 14. Annual limits in days are 150 radish, 210 Roma, 180 zinnia. | `aging.ts` |
| Protected plants | Shed starts lag after 14 days, lost after 28. Tray limit 90 days, 120 if potted up. | `aging.ts` |

## Variable seasons · earlier and current

These are simulation choices. Classic is available for historical comparisons. Existing v9 flower gardens can open a new copy with a dated `lifelike` receipt. Their old weather remains through that day. Existing plants keep their own seed and fruit rules.

| Module | Settings |
|---|---|
| [Rain](../src/core/seasons.ts) | Independent weather stream per region and garden. Overlapping fronts last 1–3 days with decreasing average depth. Monthly normals scale expected totals. Pixel streaks, gusts and splashes are cosmetic. |
| [Seed life](../src/core/seedLife.ts) | Age begins at receipt. Cool storage adds half a day of effective age per day. Seed reserves and germinability use separate draws. Vigor adds 0–2 days. The depth penalty uses 0.165 per excess multiple of packet depth. A seed can wait for water before germination. |
| [Tray](../src/core/trays.ts) | Watering assistance and lamp initially active. Three consecutive stress checks can end a pot. Dim light slows post-emergence growth. Roots circle at 49 or 84 growth days by pot size. Leggy and bound starts each add 2 transplant days. |
| [Tomatoes](../src/core/trusses.ts) | Two main flowers plus one from the lower shoot. Upper shoot supplies 1–3 more. Each flower has a separate set draw. Bee access improves the score. Heat, cold and water stress lower it. 0–2 saleable picks. |
| [Soil life](../src/core/soilLife.ts) | Scenario pH 5.4–8.0. Organic matter and microbial activity are 0–100 indices. Cold below 50°F, pH below 5.8 or above 7.7 or activity below 35 slows release. Tilling removes 30 activity and 1 organic point down to zero. |
| [Summer squash](../src/core/squash.ts) | One loan pot, a single morning with two flowers. Hand transfer or eligible bee visits set a fruit. Cut on days 3–5 after bloom. No sales or packets. |

## Common and Classic rules

All paths below are relative to `src/core/`. These are prototype settings. The same rules receive different weather in each region. The player controls time, so closing the browser leaves the day unchanged. See the [field model](FIELD_MODEL.md) for assumptions and sources.

| Setting | Value and units | Source |
|---|---|---|
| Home | `columbus` or `orlando`. A blank name becomes “My Garden”. Names allow 64 UTF-16 code units. | `engine.ts`, `types.ts` |
| Calendar | Day 1 is March 20, 2026. Spring, summer, fall and winter start on March 20, June 21, September 22 and December 21. Each `endDay` advances one calendar day. | `calendar.ts`, `engine.ts` |
| Year in review | The garden year turns on March 20. Count each seed or start planted, kitchen harvest, cut bloom, packet, loss and sowing from saved seed. Summarize dated plot notes and delivered reports. Current packets show what remains now. | `yearReview.ts`, `../ui/yearReview.ts` |
| Visits | 1, 3, 7 days, a target date or until needed. Maximum 365 days. Until needed checks active Variable gardens within 30 days. Nine initial reminders include the first flower and last fade, first wet stress, food or seed readiness, deliveries and reports. A tenth opt-in stop watches for clusters or curl on radishes. Multi-day trips warn before modeled immediate risks and on important transitions. | `advance.ts` |
| Routine | Manual by default. Interval 1–30 days starting today or tomorrow, or assistance based on demand after weeds. A delivered meter also allows a threshold of 1 mm to plot capacity in whole mm. It triggers below that total. Check demand in the morning and water at most once per day before rain. Changing only the time keeps the original interval. Skip empty, spent or hand-watered plots. | `routines.ts`, `engine.ts` |
| Coins | 250 at creation. Add 30 at each subsequent season boundary. No debt. | `engine.ts`, `household.ts` |
| `GRID_WIDTH`, `GRID_HEIGHT` | 12 × 6 cells. A cell measures 2 × 2 ft. The buildable area measures 24 × 12 ft. | `beds.ts` |
| `bedSize`, `BED_COST` | A bed spans 4 × 2 cells or 2 × 4 when rotated. Native soil costs 0 coins and a raised bed costs 120. Overlap is blocked. | `beds.ts` |
| Nursery delivery | Reserve stock and charge on order. Seed arrives the next morning. Starts default to tomorrow and allow a delay of 1–30 game days. Cancelling a pending order refunds it. | `household.ts` |
| Community seed | One free Cherry Belle packet when no living plants and no unused seed or starts remain. | `household.ts` |
| Layout | 36 plants per plot. Whole inches inside the 96 × 48 inch bed, axes exchanged on rotation. One command per open spot. A seed hole accepts 1–3 seeds, each counted toward the cap. A start takes one position. | `placement.ts` |
| One-foot zoom | 32 squares, A1 through H4 or A1 through D8 when rotated. One-inch grid. Positions stay relative to the plot. A foot line belongs to the square on its right or below. Repeated sowing follows the next spot across a boundary. The zoomed view limits selection and thinning to that square. Logging and soil care cover the plot. A can applies water only where aimed. | `../ui/plotZoom.ts`, `../ui/bedmap.ts` |
| Hand tools | Intersect each pointer segment with the painted rings. Deduplicate targets until release. A placement tool uses the release point only. A miss or cancellation leaves the garden unchanged. Tapping or keyboard activation selects one target. | `../ui/hands.ts`, `../ui/stroke.ts`, `stroke.ts` |
| `snip` | One to three distinct emerged seedlings from a single sowing. A cut exports the tops, retains the roots and records a thinning event for each stem. The last one can be cut. Buried seeds stay. Legacy `thin` receipts still select a keeper. | `care.ts`, `placement.ts` |
| Packet defaults | Radish ½ inch cover, 1 inch sowing gap, 2 inch mature spacing, 12 inch rows. Roma ¼ inch cover or 1 inch stem burial, 24 inch spacing and 36 inch rows. Garden Zinnia ¼ inch cover, 12 inch spacing and rows. | `placement.ts`, `tests/plots.test.ts` |
| Depth | Seed cover choices 0, ⅛, ¼, ½, ¾, 1, 1½, 2, 3, 4 inches. In Classic, greater than 4× reference fails, other excess delays 1–2 moist days. Roma stem burial 0–3 whole inches, delay 1 at 3. | `placement.ts` |
| Growth | Seeds check 2 mm. Sprouts need 1 mm, developing roots and vegetative plants 2 mm, reproductive or mature plants 3 mm. Shallow placements add 1 mm before establishment (in Variable, after germination for seeds). Three consecutive dry days before establishment cause loss. Shade adds up to 0.5 day of delay per eligible day. | `resources.ts`, `field.ts` |
| Seedbed and temperature | Rounded air means across 2–4 days by texture plus one day each for mulch and depth ≥1 in. Minimum 41°F radish, 60°F Roma and 70°F Garden Zinnia. Exposed Roma or zinnia freezes ≤32°F and pauses below 45°F. Classic tomato fruit set waits outside lows 55–75°F or highs above 95°F. | `seedbed.ts` |
| Radish quality | Under 2 in between emerged neighbors during enlargement yields a small root. Five days at ≥85°F from enlargement or seven extra nights ready cause woodiness. | `seedbed.ts` |
| Protected start | 6 Roma cells, one seed per cell. Living Garden uses ten weather-aware outings. Earlier editions retain the weekly schedule. | `trays.ts` |
| Nutrient pools | Start each new plot with 120 N, 32 P and 56 K points. Demand to first harvest is 3/1/2 for Cherry Belle, 12/4/10 for a Roma start and 14/5/11 for direct-sown Roma. Transfer a stage’s full demand together or wait. | `development.ts`, `nutrients.ts`, `field.ts` |
| Tomato | Two shoots available from flowering until the first harvest. A single `snipShoots` action removes one or both live shoots. Root each in its own jar or discard all touched shoots. In Classic keeping the upper shoot enables another pick after 10 growth days. A jar roots on night 10 if refreshed at least every second morning. | `care.ts`, `development.ts` |
| Weeds | Uncovered beds include empty plots. Sheet mulch lasts 30 nights. Two qualifying days reveal a sprig, four produce a mat. Qualifying days have at least 3 mm at the surface and a high from 40 to 75°F. Starting the next day a mat draws up to 1 mm, deeper water first. Pulling the patch at the crown resets its growth. | `weeds.ts`, `hydrology.ts` |
| Weather | Regional monthly normals for 1991–2020. Repeatable daily highs and lows in °F and simulated rain in mm. Forecast covers today through day +6. Meter includes today and six preceding days since bed creation or conversion. | `weather.ts` |
| Placement preview | Show depth, spacing and the nearest planting. Only the accelerated listing sample shows seedbed temperature and checks full capacity without weeds. A tomato warning uses the first forecast low ≤32°F on or after planting or delivery. | `../ui/bedmap.ts`, `../ui/plantingNotes.ts` |
| Gardener | Skin, hair, shirt, trousers and boots each have palette indices 0–4. Default all 0, overalls on and hat off. | `look.ts` |
| Phone and lens | Four questions across two fictional contacts in Messages. One receipt per topic. One live or practice observation per plant per day. Home gardens show age and visible milestones. Buried germination and internal growth counters stay hidden. | `neighbors.ts`, `observations.ts`, `../ui/observations.ts` |
| `logPlot` | Without a note, record every plant on the plot that has no lens or plot record today. One command generates individual observations and a plot summary. A new planting that day can be logged separately. | `memory.ts`, `observations.ts` |
| `PLOT_NOTE_LIMIT` | 240 UTF-16 code units per personal note. Blank notes and control characters are rejected. A note can describe an empty plot and does not trigger inspection. | `memory.ts` |
| Sowing comparison | Two planting actions, grouping siblings in each hole. Search by plot, crop, notes, season, year or outcome. Count care only while that sowing occupied the plot. The nearest gap considers only overlapping lifetimes. Earlier times and missing coordinates remain unknown. | `memory.ts`, `../ui/memory.ts` |

### Timing choices

The simulation still resolves one calendar day at a time. `when` selects `morning`, `midday` or `evening` for outdoor planting, hand watering and automatic routines. New actions default to morning. The daily high stands in for exposure to midday heat. These illustrative thresholds in `daylight.ts`, `placement.ts`, `hydrology.ts` and `routines.ts` do not model hourly weather.

| Situation | Simulation effect |
|---|---|
| Morning, evening or daily high below 85°F | No extra timing adjustment. Normal weather, depth and water checks still apply. |
| Midday at 85°F or warmer | A transplant needs one extra suitable day to settle. A seed on uncovered ground checks 1 mm more surface water on its sowing day only. Seeds in one hole share that check. |
| Uncovered midday watering | A 6 mm can or standard routine delivers 5 mm at 85–89°F and 4 mm at 90°F or warmer. |
| Mulch and drip | Mulch halves the extra midday water loss. Drip and soaker routines deliver all 3 and 5 mm respectively. Hand watering a plot with drip still uses the can. |
| Water history | Save `applied` and `delivered` before routine drainage and plant use. A meter shows the difference. If a day includes an earlier pour with no recorded time, leave that day’s timing and delivery total unknown. |

### Living soil

New homes set `living` on the garden and its beds. The following settings are internal game rules from `hydrology.ts`, `resources.ts` and `field.ts`. Both layers start empty. Their combined capacity describes storage after free drainage. Raised beds drain an additional 2 mm per day.

| Texture | Sand / silt / clay (%) | Surface (mm) | Root zone (mm) | Total (mm) | Daily drainage limit (mm) | Daily rise limit (mm) |
|---|---|---:|---:|---:|---:|---:|
| Sand | 90 / 5 / 5 | 3 | 2 | 5 | 14 | 0.5 |
| Loam | 40 / 40 / 20 | 5 | 11 | 16 | 9 | 2 |
| Clay | 20 / 25 / 55 | 4 | 7 | 11 | 3 | 1.5 |

1. **Watering.** A `pour` holds 32 row-major square-foot doses, each an integer in mm. Allow 192 mm-squares per can and 576 per plot a day. One tick uses 0.09290304 L. Ordinary help gives 6 mm across the plot. A drip line gives 3, a soaker 5 and a sprinkler 8. A manual pour skips the routine for that plot today. After timing losses, water fills the surface first. Rain arrives at day end. Drain excess once, then discard any remaining excess above 12 mm.
2. **Waterlogging.** Any water above total capacity can show as pooling. At least 3 mm above capacity after drainage and before uptake counts as a wet day. The first wet day can pause a scheduled visit. Growth pauses on the second consecutive wet day. On the fifth, plants that have yet to finish their harvest cycle die. A day below the limit clears the streak.
3. **Use and carryover.** Seeds check surface moisture without withdrawing it. Sprouts draw only from the surface. Older plants can use both layers. Background surface loss is 3 mm or 1 under mulch, plus 2 from 85°F, with uptake counted toward that loss. After use, deeper water can refill the surface up to half capacity. Water remains in the bed after harvest. The first localized pour splits both layers by square, and the meter can inspect them individually. Threshold routines use the average.

### Nutrient carryover

`nutrients.ts`, `field.ts` and `care.ts` track each nutrient independently as available, in a crop, in roots or tops, in compost or removed. Each pool starts with its original supply plus recorded amendments. Points are internal game units. Package grades do not convert directly into these points or real fertilizer rates.

| Event | Change in the game |
|---|---|
| Competition | Sort by vertical position, horizontal position and seed index. Rotate the first claim by day. A shortage pauses that step without consuming the other nutrients. |
| Removal | Assign one third of each holding to roots, rounding down for N and up for P and K. Transfer retained parts to residues and removed parts to exports. Fruit removes up to 2/1/2 N/P/K. Pruning removes up to 1/1/1. Each removed zinnia head exports up to 0.5/0.25/0.5. Root shares never exceed remaining tissue. |
| Mature compost | Add 30/10/20 N/P/K to reserves. Each qualifying night releases up to 3/1/2. Wait until the previous batch has broken down before adding another. |
| Decay | Require at least 2 mm after drainage and no waterlogging. Roots and tops each return up to 1 point per nutrient on a qualifying night, or 2 during the first 3 nights after tilling. |
| `highSupply` | For the first three days including the day of a mineral feed, growth stalls while available N exceeds 140, P exceeds 40 or K exceeds 90. |

### Stores and tools

The house computer opens a desktop with five shortcuts. The shed stations run left to right from Seeds through Tools, Seed tray and Orders to Yard. Both rooms use `../ui/indoor.ts` for tapping, moving with arrows or WASD and activating a station with E.

Hardware uses `equipment` in `hardware.ts` and `productsForPlots` in `supplies.ts`. Each purchase charges once and reaches the shed next morning. Cancelling before delivery refunds the cost. New homes start with empty `stock`, `purchases` and `samples`. A sensor, irrigation fixture or mesh stays on one plot until returned to the rack. Only one irrigation fixture fits per plot.

| Item ID | Coins | Use and scope |
|---|---:|---|
| `meter` | 20 | One water meter per garden. Unlock both layer readings, pooling, up to seven days of water inputs and threshold routines. Surface signs and weather remain free. |
| `kit` | 12 | One sample per kit. Basic reports show pH and nutrient bands after two mornings. Lab analysis costs another 12 coins and returns a detailed snapshot after four. Only one pending sample per plot. |
| `sensor` | 36 | Live moisture as a share of capacity and simulated temperature at 2 inches. Educational ledger behind a separate disclosure. Legacy homes keep the nutrient sensor. |
| `rainBarrel` | 28 | 50 L per barrel. The shared roof yields 8 L/mm at the end of each day before delivery. Excess overflows. Can refills only. |
| `soaker` | 24 | Apply 5 mm by routine, protected from midday losses. |
| `sprinkler` | 16 | Apply 8 mm by routine with normal timing losses. |
| `drip` | 18 | Halve the automatic dose on the installed plot and bypass extra midday losses. |
| `castings` | 9 | One bag of vermicompost adds 6/2/4 available N/P/K points immediately. Limit one bag per plot per day. |
| `mesh` | 14 | Bars incoming aphids and helpful visitors. Existing residents and local spread persist. Covered flowers are inaccessible. |
| `seedBag` | 3 | One mesh bag per faded zinnia head, delivered the next day. Protects that head during a sweep and catches loose seeds. |
| `balanced` | 14 | Complete fertilizer, grade 10-10-10. One pack adds 12/5/10 available N/P/K points. |
| `potash` | 11 | Sulfate of potash, grade 0-0-50. One pack adds 0/0/20 points. |
| `soap` | 8 | Insecticidal soap. Each logged target retains one third of its simulated aphids, rounded down, and loses up to one lady beetle. No residual effect. |
| `pyrethroid` | 16 | Broad spray. Each target retains one eighth of its simulated aphids, rounded down. Clears beetles across the plot. Outside aphids and local spread resume on day +3, beneficial visits on day +7. |

**Package rules.** The two fictional fertilizers display percentages as N, P₂O₅ and K₂O. Both share a `FEED_INTERVAL` of 14 game days per plot. The two insecticides have no fertilizer grade. They share a `CONTROL_INTERVAL` of 7 game days per plot. They require a positive radish aphid count logged today, no mesh and no open flowers. Only the logged plants qualify. These are simulation settings. The game does not predict pest populations or provide application instructions for real products.

## Living insects

The [shoot model](../src/core/ecology.ts) updates after crop development. All numbers in this table are game settings. One shoot represents one emerged Cherry Belle until removal or dry pods.

| Variable | Meaning |
| --- | --- |
| `colony` | Between 0 and 40 aphids and 0 and 3 adult lady beetles. `scout` records both counts and visible curl only when the player logs the plant. |
| Flight | High 55–93°F and rain below 10 mm. An open plot can receive three aphids if a reproducible draw is below 0.24. The key uses day, region, spot in the bed and sibling number so matched plots get equal exposure. |
| Reproduction | With a high of 58–86°F and low above freezing, add 30% rounded up, or 45% if the N pool exceeds 140. Otherwise a high of 50 to under 93°F and a low above freezing adds one seventh rounded down. A freeze, high of at least 93°F or at least 16 mm rain removes a quarter rounded up. |
| Local spread | One new aphid on a mild day if another shoot within six inches had at least 14. No cascade in one update. Mesh keeps flying insects out but allows movement inside. |
| Predation | A shoot with six or more aphids can attract one adult on an open flight day. One adult leaves if fewer than three aphids remain or the low is freezing. Each resident consumes up to seven before new colonists arrive. |
| `pressure` | Add one per morning with at least 14 aphids. Otherwise reduce the smaller of pressure and four by one, down to zero. Curl appears at two. Every third point with heavy feeding can cost a growth day before harvest. |
| `scout` pause | Optional edge stop at six aphids or the first visible curl. Does not log an observation. |
| `handPick` | Remove a positive whole number of visible aphids from one radish shoot. Mesh and same-day insect treatment block access. Beetles, accumulated pressure and earlier logs remain unchanged. Store the count in the shoot’s intervention history. |

### Nursery tuning

`catalog.ts` joins the game store’s prices and quantities to the packet records in `cultivars.ts`. Stock limits the number of units on pending orders for that product. A unit of stock is a packet or a start. Delivery and cancellation release the reservation.

| Product ID | Coins | Contents per order unit | Stock | Growth days to harvest |
|---|---:|---|---:|---:|
| `cherry-belle-seed` | 4 | 12 seeds | 8 | 24 |
| `italian-roma-bush-seed` | 6 | 6 seeds | 8 | 115 |
| `italian-roma-bush-start` | 14 | 1 seedling | 4 | 80 |
| `garden-zinnia-seed` | 6 | 8 seeds | 8 | 60 to first bloom |

Seasonal profiles in `development.ts` use packet timing from sowing for radish and Garden Zinnia and from transplant for tomato. Direct-sown Roma adds 35 game days for the seedling phase. The earlier `growthDays` fields of 3, 6 and 4 in `cultivars.ts` support accelerated demo and historical replay. These settings cannot predict local harvest dates.

### Flowers and saved seed

`seedSaving.ts` takes a shared snapshot of accessible flowers before growth. Mesh and the seven-day visitor exclusion block access across that plot. These numbers describe visible game visits and seed lots. They do not establish seed viability or predict the number of pollinators.

| Setting | Value |
|---|---|
| Bees | At least 55°F and under 10 mm of rain. One bee per two accessible blooms, rounded up to a maximum of six. A flowering vegetable counts once. Zinnias count per open head. |
| Butterflies | Same rain limit and at least 65°F. One per three open, accessible radish plants in flower or open zinnia heads, rounded up to a maximum of four. |
| Cherry Belle | Reserve a mature root for seed instead of harvesting it. Flowering starts after 14 suitable days. A second accessible flowering radish and at least six accumulated bee visits allow pods to form. The pods need at least 21 suitable days and a rainless finish. Wet or dry stress and highs under 45°F pause development. Collection removes the plant and adds six seeds. |
| Roma | Wait three days after fruit readiness. Saving seed uses one pick. The lot contains three seeds plus up to three from flower visits. It becomes available five mornings later. |
| Garden Zinnia | Six buds at 50 suitable days. First opens at 60. The other five open one per suitable day. Nine open days, then at least 21 faded days. Drying finishes on a rainless morning after sufficient time. Chilling, drought or wet stress pauses development. |
| `flower`, `deadhead` | Cut an open head for seven days in the vase. A sweep selects one to six distinct faded heads with no ribbon or bag. Protected heads require individual confirmation to cut. A dry head yields 6 game seeds after an accessible bee visit or 3 otherwise. A bag fitted after fading catches 2 or 1 extra, respectively. Collecting retires the stem. |
| `REBLOOM_DAYS` | Within 100 days of first opening, check every third day from that date. A cut or deadheaded stem needs 7 suitable days and 1/1/1 N/P/K. At most one new bud per plant per check. It takes 8 more suitable days to open. Each bud gets a new number. |
| Lineage | A saved lot carries `parentId`. Radish adds `pollenId`. Zinnia adds `headId` and a label with the parent’s color, head and plot. Show the collection date and year from `receivedDay`. Replanting creates a new identity. A repeatable palette uses date, position and seed index. |

## Soil life and market settings

| Setting | Value |
|---|---|
| `recoveryUntil` | Till once on cleared, uncovered soil. Recovery lasts 14 days plus remaining disruption, capped at 42 days. While recovering, halve compost release from the start. After the three-night initial burst, halve root and top release too. No minerals disappear. |
| `fallen` | A dry unbagged flower head or mature radish pods left overnight or in retained tops can drop one recruit per parent. At most six wait per plot. Loose seed expires after 400 days. Mulch delays emergence and tilling buries the seed. |
| `volunteer` | Count qualifying nights above freezing with at least 2 mm of surface water including rain and a sufficiently warm seedbed. Radish needs six, zinnia seven. Each new sprout needs an open spot. Admit one per bed per morning up to the usual cap. Track the parent in a zero-stock origin. |
| `sell` | For weighed food, round usable grams divided by 4 for radish or 10 for tomato, apply freshness then round down with a one-coin minimum. Freshness falls to 75% on days 3–4, 50% on days 5–6 and expires on day 7. Existing unweighed picks retain their prices. Seeds and starts have separate offers. |

## Persistence and compatibility

| Setting | Value | Source |
|---|---|---|
| Database and store | IndexedDB `tilth` version 1, store `slots`. Each slot has a local UUID and an independent write revision. | `src/storage/slots.ts` |
| Recovery | Keep the previous action and up to three distinct end-of-day snapshots. For long trips keep two recent mornings and departure. Reject stale writers. Restore to a new slot. | `src/storage/slots.ts` |
| `FORMAT`, `SCHEMA` | `tilth.garden`, 9. Personal UTF-8 JSON, canonical SHA-256 checksum, separate nursery catalog hash. Validate schemas 1–8 and open a separate copy. | `src/storage/codec.ts` |
| `MAX_SAVE_BYTES` | 32 MiB. Maximum depth 16, 650,000 values overall, 60,000 entries per array. | `src/storage/codec.ts` |
| `journalMode` | After 5,000 commands in Memory or above 30,000 entries for living insects or 45,000 for Garden Memory alone, gardens omit only the derived journal array from the backup and set `journalMode` to `replay`. Imports rebuild the journal from commands and verify its fingerprint (`journalHash`) and entry count (`eventCursor`). File and structure limits still apply. | `src/storage/codec.ts`, `src/core/engine.ts` |
| `SIMULATION_VERSION`, `CATALOG_VERSION` | Simulation `9.0.0` reads v1–8 saves. Nursery catalog `2.0.0`. Versions 1–8 use their original `1.0.0` catalog fingerprint. Replay historical rules before adoption. Only v1–2 infer centers and defaults. Gardens without soil switch to loam. | `src/core/engine.ts`, `src/core/catalog.ts` |
| v0.11 receipts | Current homes record `pour`, `sell` and equipment identifiers. A `wild` flag on relevant new tillage, clearing and overnight actions preserves replay of earlier decisions. | `src/core/watering.ts`, `src/core/sales.ts`, `src/core/volunteers.ts` |
| v0.18 rules | `stewardship` on a new home or as a dated upgrade. Add `welcome`, optional `sample.lab`, outing light and hours, manual or assisted hardening per cell. Preserve recorded mass and ledger samples. | `src/core/engine.ts`, `src/storage/slots.ts` |
| v0.19 rules | `resilient` requires `stewardship`. Initialize new stocks on construction or an explicit copy upgrade. Keep prior samples and receipts. | `src/core/engine.ts`, `src/core/soilReserve.ts` |
| v0.12 selected pot | Optional integer `startTray.cell` selects a vacant slot 1–6. Earlier commands default to first vacant. Basket ownership derives from distinct harvest and sale command IDs. | `src/core/trays.ts`, `src/core/sales.ts` |
| v0.10 receipts | Schema 9 continues to accept earlier v0.9 histories unchanged. New actions store targets in `plantingIds`, `shoots` or `headIds`, a selected head for `bag` and an aphid count for `handPick`. Omitted `headIds` preserves historical group deadheading. Empty arrays are invalid. Use this build or newer to open a garden after using the new tools. | `src/core/engine.ts`, `src/core/stroke.ts` |
| `living` conversion from v1–5 | Preserve prior receipts and total water. Split existing water in proportion to layer capacity. Initialize empty equipment and samples. Threshold routines reset to manual until the player buys a meter and sets a new threshold. Other routines persist. | `src/ui/gardenCopy.ts`, `src/core/engine.ts`, `src/core/hydrology.ts` |
| `memory` conversion | Adopt v7 in a separate slot after living soil. Keep the existing N ledger, tools, routines and observations. Initialize P and K when converting. Do not reconstruct earlier action times, uptake, residue or P and K sample values. | `src/ui/gardenCopy.ts`, `src/core/engine.ts`, `src/core/nutrients.ts` |
| `ecology` conversion | Append a receipt when upgrading pre-v8 gardens. Retain active controls, daily logs and historical examples. No pests are inferred. | `src/ui/gardenCopy.ts`, `src/core/engine.ts`, `src/storage/editions.ts` |
| `flowers` conversion | After replay, a new v9 slot adds the zinnia packet while preserving the original garden, stock and history. | `src/ui/gardenCopy.ts`, `src/core/flowers.ts` |
| Reference library | Format 2. Four kinds, 256 KiB maximum per card, status `draft` or `reference`. Versioned independently from game saves. | `library/card.schema.json`, `tools/check-cards.mjs` |
| History | No lifetime action cap. Local Memory archives from 512 commands or 4,096 events share one command log with checkpoint cursors. File backups page receipts in blocks of 2,048 after 5,000. IDs allow 1–96 ASCII letters, digits, periods, underscores, colons or hyphens. | `src/storage/slots.ts`, `src/storage/codec.ts` |

Before changing catalog text, prices or rules, retain a backup fixture for the previous build and test compatibility. Even a text change affects the catalog hash. Imports validate the snapshot by replaying its commands in a fresh world.

## Separate rainfall check

`src/experiments/rain.ts` reproduces section 08 of the supplied build plan. This experiment runs independently of the playable garden.

| Input | Value and units |
|---|---|
| `JULY_2024` | 31 daily readings in inches for each of KCMH and KMCO. Keep trace `T` in the record and count it as zero in the calculation. Reject missing values. |
| `timing` | `reported` uses the daily series. `even` spreads the same monthly total across 31 days. |
| `BED_M2`, `BED_LIMIT_MM`, `DEMAND_MM` | 3 m² bed, 20 mm capacity, 14 mm initially, 3.5 mm daily demand. |
| `ROOF_M2`, `CAPTURE` | 10 m² catchment at 80% capture. One inch equals 25.4 mm. One mm over one m² supplies one litre. |
| `barrelCapacityL` | Nonnegative litres. Tests use 0, 50 and 100 L. The barrel starts empty. Draw at day end after rain and overflow. |
| Short day | Count unmet demand above 0.000001 mm. With reported rain the three capacities yield 21, 2, 0 short days at KCMH and 9, 2, 0 at KMCO. |
