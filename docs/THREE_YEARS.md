# Tilth in three growing years

**16 December 2026 · Local v0.14 compared with v0.13 at f40010b**

The two homes that stopped at 5,000 actions now reach the fourth spring. The biggest change in the garden is visible in year three. Without amendments, every harvested radish was small. With sensor-guided compost, **200 of 384** had neither a size nor a woodiness penalty. A gardener can now finish that season and see what the soil choices cost.

## What ran

[Reproduce the trials](../tools/season-audit/README.md) with Node 24. The offline report is `.local/season-audit14/Tilth-three-years.html`. Select a region, care plan and crop. The matching baseline files remain in `.local/season-audit/`. A fresh checkout can run the current version alone. These scripts use synthetic saves, ordinary commands, inspection of simulation state, and real export and replay. They skip navigation, gesture accuracy and human decision time.

- **48 three-year gardens per build.** March 20, 2026 through March 20, 2029 covers 1,096 nights including leap day. Twelve identities in each region run with and without amendments. The two arms share their inputs, so the 48 runs are paired. The comparison checks identifiers, crops, counts and positions against the archive.
- **24 gardens per soil strategy.** Three native loam plots, morning assistance, weekly checks or earlier stops and immediate sales. Each year uses two rounds of eight Cherry Belle holes with two seeds per hole, two Roma starts and two zinnias. Surplus seedlings are thinned. Compost is added in the managed arm if a sensor shows an empty pool and no compost is pending. The other arm adds none. The trial clears unfinished crops at 60, 150 and 120 days respectively. These are trial cutoffs. The game does not require that schedule.
- **Nine separate busy households.** Two to eight plots in Columbus with varied logging, watering and aphid removal. They use their own compost schedule. A backup must reopen and advance one more day.
- **Targeted checks.** Reopen the original problem files with and without upgrading. Test delays, weather, pod set, volunteer replacements, stored seed, starts and produce separately. All 12 index-zero annual snapshots and both long v0.14 backups were independently decoded and advanced.

## Progression

| Check | v0.13 | v0.14 |
|---|---:|---:|
| Busy routines reaching March 2029 | 7 of 9 | 9 of 9 |
| Six plots, daily logs and brushing | Stopped at 5,000 | 5,119 actions |
| Eight plots, daily logs and weekly brushing | Stopped at 5,000 | 5,996 actions |
| Advance request returning to the same morning, all 48 | 136 | 30 |
| Visits recorded across those 48 | 11,288 | 11,889 |
| Archived Roma with no fruit set | Advanced 365 days | Stopped after 1 day |

The two original locked saves also finished on a nights-only path, at 5,111 and 5,230 actions. Upgrading added one receipt each. The active reruns above used new gardens. Those are distinct checks.

**Fewer dead ends, more interruptions.** Same-day returns fell 78%. The remaining 15 per care plan were six freeze alerts and nine loss warnings. All were associated with actual loss in the unattended follow-through. A deliberate single day continues past the warning. The harness accepted these risks. Total visits still rose about 5%. The managed runs alone had 847 wet-soil pauses. Group related notices and test which visits players actually find worthwhile before adding more reminders.

The action cap is gone. New large Memory slots keep a single command history with checkpoint offsets. Both long exports are under 0.5 MB. The compact format begins at a threshold, so a slightly shorter file can be larger. Large gardens still replay on opening, and local storage and the 32 MiB file budget remain finite. Profile long histories on physical devices.

## What grew

Counts below are per 24-garden arm. A harvested root counts even when small or woody. A tomato pick is a cluster and can contain multiple fruit. A zinnia needs one open head to count.

| Measure | v0.13 no feed | v0.14 no feed | v0.13 managed | v0.14 managed |
|---|---:|---:|---:|---:|
| Roots by year | 384 / 192 / 0 | 384 / 380 / 384 | 384 / 384 / 384 | 384 / 380 / 384 |
| Roots without a recorded defect | 564 | 420 | 994 | 639 |
| Roots cleared at trial cutoff | 576 | 0 | 0 | 0 |
| Median days to root harvest | 24 | 28 | 24 | 26 |
| Tomatoes with a pick, out of 144 | 140 | 130 | 140 | 130 |
| Clusters picked | 255 | 226 | 255 | 226 |
| Individual Roma fruit | 512 | 423 | 512 | 423 |
| Zinnias flowering, out of 144 | 130 | 127 | 130 | 127 |
| Saved zinnia seeds reaching bloom, out of 96 | 84 | 81 | 84 | 81 |
| Compost applications | 0 | 0 | 72 | 49 |
| Total stand income, coins | 4,788 | 4,931 | 6,516 | 5,194 |
| Median balance after three years, coins | 568 | 565 | 640 | 576 |

**Radish.** Each new arm had 2,235 emergences from 2,304 seeds, 1,083 thinned seedlings and four later waterlogging losses in Columbus in 2027. Doubling up buffered the 69 pre-emergence failures. When the soil ran short, uptake respected the remaining balances and growth slowed. No crop reached the trial deadline. Compost raised the share without defects from 36.6% to 55.7% and shortened median time by two days. But a 99.7% hole-to-harvest rate in both arms and a full third year of small roots indicate that count alone masks the cost of depletion. Track harvest mass or usable size and check severe, persistent deficiency before further price tuning.

**Roma.** Median first pick stayed at 82 days after transplant among successful starts. Of 144 starts, 12 failed to set fruit and two were lost. Columbus yielded 268 fruit versus 281 previously. Orlando yielded 155 versus 231, including ten cases without set. The two nutrient plans had identical Roma outcomes here. This schedule gives no evidence of a compost benefit for Roma. The change across builds includes both weather and plant rules.

### Orlando follow-up

The [University of Florida vegetable gardening guide](https://ask.ifas.ufl.edu/publication/VH021) includes August and September for supported tomatoes in Central Florida. The [follow-up](../tools/season-audit/orlando.mjs) reused the 12 managed Orlando worlds and the original lot and position identifiers. The two later dates add 24 separate three-year runs. They shift ordering and planting together, so transplanted starts are the same age. Weather on each calendar date stays fixed. The change exposes the plants to a different part of that weather.

| Transplant date | Starts yielding fruit out of 72 | Failed fruit set | Freeze losses | Fruit in 2026 / 2027 / 2028 | Total fruit |
|---|---:|---:|---:|---|---:|
| August 20 | 62 | 10 | 0 | 56 / 49 / 50 | 155 |
| September 3 | 67 | 5 | 1 | 75 / 62 / 65 | 202 |
| September 17 | 62 | 1 | 13 | 84 / 55 / 80 | 219 |

September 3 gave the most plants with a harvest. The latest planting gave the most fruit overall, but nine plants froze before a first pick and four more after a pick. The September 3 freeze also came after a pick. That overlap explains why the columns do not add to 72. This is a useful in-game tradeoff. The trial does not establish a best date for a real garden or isolate temperature from other seasonal factors.

**Flowers and seed.** Fourteen of the 31 v0.14 zinnia losses occurred after first bloom. A flower can therefore count as a success and later die. In the separate Orlando probe, one seed radish flowered on April 29 and failed to set pods by June 3. A late companion missed overlap. Two planted together reached dry pods on May 28. Left uncollected, they produced 26 dry-pod events over 13 dates across successive plants. Check volunteer frequency before treating that as a plausible self-sustaining population.

## Did intervention matter?

The six-plot, manually watered household harvested **271 roots without brushing**, **284 with 315 weekly brushing actions**, and **286 with 735 daily actions**. Among 271 shared weekly and unbrushed plant IDs, 172 finished earlier, 93 tied and six finished later with brushing. In v0.13 only four dates changed with weekly brushing. Daily care added just two roots beyond weekly care. The daily run also logged daily. This is a workload comparison from one setup. Test scouting and intervening on persistent curl against a fixed routine.

The weekly six-plot home ended with 1,293 coins versus 1,523 previously. All nine homes stayed solvent, with a low of 86 coins across them. They sold promptly and received seasonal allowances. These runs do not establish balance for a player who misses sales or spends heavily on equipment. In the managed planting trials, total stand income fell 20.3% with revised production and grading.

- A three-fruit Roma cluster paid 18 coins firm and 9 when picked soft. Left on the vine, the first cluster dropped on day ten. The plant could ripen a second cluster. Fruit lost on the vine generated no sale.
- The same firm pick offered 18 coins immediately, 13 after three days, 9 after six and no offer on day seven. It stays in the basket until sold. This is a market rule with no food-safety meaning.
- A nursery start left in the shed gained three days of transplant delay after two weeks and was lost at four weeks. A homegrown start went from nine coins to five before it expired. In one 12-seed comparison after 1,095 days, three emerged from shelf storage versus eleven from cool storage. No real storage probability can be inferred from this example.

## How close to real gardening?

The managed radish median of 26 days sits within the three-to-five-week window for garden radishes in [Minnesota Extension's radish guide](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes). The Roma median of 82 days is close to [the supplier's 80 days from transplant](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds). Both comparisons use successful plants and benchmarks that inform the model. They are plausibility checks. Independent validation is still needed.

The directions of the new effects are supported by [Minnesota Extension on heat and fruit set](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/how-excessive-heat-affects-the-vegetable-garden) and [UC IPM on aphids and natural enemies](https://ipm.ucanr.edu/home-and-landscape/aphids/). The exact daily weights, timing, grade thresholds, coin prices and predator response are invented for the game.

A [separate 30-world check](../tests/temperature.test.ts) compares temperatures with 1991–2020 station normals for [Columbus](https://www.ncei.noaa.gov/access/services/data/v1?dataset=normals-monthly-1991-2020&endDate=9996-12-31&format=pdf&startDate=0001-01-01&stations=USW00014821) and [Orlando](https://www.ncei.noaa.gov/access/services/data/v1?dataset=normals-monthly-1991-2020&endDate=9996-12-31&format=pdf&startDate=0001-01-01&stations=USW00012815). The modeled annual mean highs and lows were within 0.2°F of those targets. The simulation averaged 19.5 and 104.2 days at or above 90°F versus 20.7 and 110. Monthly anchors help the means agree. Frequency, timing of extremes and local field yields need separate observations.

**Next priority.** Test soil exhaustion and usable harvest weight first. Then check the Orlando heat and freeze response against field observations, price a missed sales week and watch a gardener decide which reminders and insect treatments were worth the trip. Keep the autumn walkthrough at the planning stage.
