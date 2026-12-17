# Three years in Tilth · v0.18 to v0.19

December 17, 2026 · [Rules and source review](SOIL_RESILIENCE.md) · [Previous comparison](THREE_YEARS_V18.md) · [Rerun the experiment](../tools/season-audit/README.md)

**The third planting year is productive again on tired soil, but it still pays to intervene.** In the same 24 unamended gardens, 211 of 384 third-year planting sites produced a radish. Only 39 had no recorded defect. Gardeners who acted on visible pale leaves picked all 384, almost matching the weight from checking the exact ledger.

## Design and limits

All 129 simulated gardens reached March 20, 2029 from March 20, 2026. Each covered 1,096 nights including leap day. The main 105 runs account for 115,080 nights. Repeating one policy with the warning checkbox adds 26,304 nights for a total of 141,384.

- **48 matched gardens** reuse 12 identities per pilot, on loam, for each of two policies. One adds nothing. The other uses compost at an empty available nutrient pool. Both check at least weekly, respond to stops, thin and sell promptly. Visits are scripted decisions, never elapsed player time.
- **24 additional gardens** use visible pale leaves as the signal for compost. They never consult balances to decide. **24 more** test two later Orlando tomato dates. **Nine** exercise busy households across different plot counts and workloads.
- **24 separate repeats** choose the temporary continuation when offered after nutrient losses. They are paired only with the unamended v0.19 run. The same identities recur across experiments. Adding their harvests together would double-count the growing strategies.

## Cherry Belle

Each row covers 1,152 holes with two seeds per hole before thinning. Years one and two yielded 384 and 380 roots respectively in every row. Usable weight per hole includes zeros. Game weights changed between versions, so compare counts first.

| Policy | Version | Year 3 / 384 | Total roots | No defect | Usable g | g per hole | Visits | Same-day stops |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| No additions | 0.18 | 0 | 764 | 428 | 6,141 | 5.33 | 6,163 | 194 |
| No additions | 0.19 | 211 | 975 | 481 | 9,671 | 8.39 | 6,031 | 132 |
| Pale leaves | 0.18 | 384 | 1,148 | 633 | 9,192 | 7.98 | 5,937 | 15 |
| Pale leaves | 0.19 | 384 | 1,148 | 657 | 12,555 | 10.90 | 5,890 | 15 |
| Ledger at zero | 0.18 | 384 | 1,148 | 658 | 9,604 | 8.34 | 5,871 | 15 |
| Ledger at zero | 0.19 | 384 | 1,148 | 662 | 12,647 | 10.98 | 5,857 | 15 |

**Year three alone, v0.19.** The 211 survivors gave 1,211 usable grams, averaging 5.74 g per picked root and 3.15 g per planted hole. The rest were 173 depletion losses. Among those harvested, 115 were small, 13 woody and 44 both. The median elapsed time to harvest in that row was 30 days. The earlier two years had medians of 25 days. The [packet](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) anchors the earliest maturity at 24 days. It cannot predict each planting's harvest date.

| Third-year result | Columbus roots / 192 | Usable g | Orlando roots / 192 | Usable g | Both, g per hole |
|---|---:|---:|---:|---:|---:|
| No additions | 102 | 676 | 109 | 535 | 3.15 |
| Pale leaves | 192 | 1,946 | 192 | 2,124 | 10.60 |
| Ledger at zero | 192 | 1,925 | 192 | 2,202 | 10.75 |

Across three years, responding to symptoms used 48 compost batches and delivered 99.3% of the ledger strategy's usable weight with one fewer batch. The ledger did slightly worse in Columbus in year three. Exact information did not guarantee a better crop. A real pale leaf has many possible causes. These gardens do not establish a field diagnosis.

## Where time still stops

Across the **48 matched runs**, visits fell from 12,034 to 11,888. Requests returning to the same morning fell from 209 to 147, down 29.7%. In the unamended group, 117 of the 132 same-day stops concerned depletion. Four concerned pooling, five an imminent freeze and six a forecast freeze.

| Unamended plots only | v0.18 | v0.19 default | v0.19 with acknowledgement |
|---|---:|---:|---:|
| Early pale notices | 167 | 74 | 74 |
| Critical nutrient warnings | 234 | 170 | 85 |
| Duplicate critical warning on the same plot and morning | 55 | 53 | 28 |
| Further critical mornings within a planting | 131 | 78 | 18 |
| All same-day stops | 194 | 132 | 71 |
| Visits | 6,163 | 6,031 | 5,967 |
| Nutrient losses | 384 | 173 | 173 |

The warning counts overlap. A trip can advance several days before hitting a critical warning. Trying again on that morning can produce a duplicate. An additional critical morning on the same planting before another compost application counts as a repeat morning. The default still protects the last chance to act. Same-morning duplicates barely changed by default.

All 24 gardens received the option, and all 53 accepted trips advanced. The 24 paired runs matched on harvested IDs, dates, grades, counts, gross and usable grams, and depleted IDs and loss dates. That tests this script, which otherwise accepts each loss by advancing one day. A player who meant to rescue a plant should leave the box clear. The checkbox expires and unrelated risks remain active.

## Tomato, flower and income

Per matched policy, 129 of 144 Italian Roma Bush starts produced 415 fruit in 224 picks, down from 130 starts, 423 fruit and 226 picks. Thirteen starts failed to set and two were lost. First-pick median moved from 82 to 84 days, with a new range of 80–93 days. Columbus produced 270 fruit from 68 starts with a median of 86 days. Orlando produced 145 from 61 with a median of 83. The [80-day transplant target](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) is consistent with the earliest pick by construction. The Columbus May 25 planting falls in [Ohio State's late-May window](https://u.osu.edu/thenews/2025/05/14/best-time-to-plant-tomatoes-is-late-may/).

| Orlando planting · 72 starts each | v0.18 fruit | v0.19 fruit | v0.19 producing | v0.19 losses |
|---|---:|---:|---:|---:|
| August 20 | 155 | 145 | 61 | 0 |
| September 3 | 202 | 200 | 67 | 3 |
| September 17 | 219 | 217 | 62 | 13 |

The middle date had the most plants produce. The late date gave the most fruit and also the most losses. This is a useful tradeoff in these weather sequences. A recommendation for another garden would need independent local observations.

Zinnias held at 127 of 144 flowering, median 66 days. Of 92 sowings from saved seed, 81 bloomed. The same flower history is useful as a check on unintended changes.

**The stand needs another economy pass.** Usable tomato mass rose from 25,535 to 47,706 g, or 60.4 to 115.0 g per fruit, even as fruit count fell. Base prices stayed at one coin per 4 g of root or 10 g of tomato before rounding and aging. Across 24 gardens, sales rose from 4,188 to 7,330 coins without amendments and from 5,084 to 8,093 with the ledger. These are receipts before costs. Recalibrating produce size changed rewards. Growth, timing and prices need separate comparisons before balancing the economy.

## Regional reality check

A [separate weather sampler](../tools/regional-check.mjs) used 200 new identities per region for calendar 2027. Run `node tools/regional-check.mjs` from the workspace. These are synthetic annual exposures, excluded from the 129 crop runs. The monthly means anchor the simulation, so close annual means are expected. The freeze calendar and extreme-day counts provide additional checks.

| Location | Mean high / low °F, simulated | Station normal | Days ≥90°F, simulated / normal | Nights ≤32°F, simulated / normal |
|---|---:|---:|---:|---:|
| [Columbus](https://www.ncei.noaa.gov/access/services/data/v1?dataset=normals-monthly-1991-2020&endDate=9996-12-31&format=pdf&startDate=0001-01-01&stations=USW00014821) | 63.06 / 44.01 | 63.0 / 43.9 | 19.57 / 20.7 | 99.39 / 103.2 |
| [Orlando](https://www.ncei.noaa.gov/access/services/data/v1?dataset=normals-monthly-1991-2020&endDate=9996-12-31&format=pdf&startDate=0001-01-01&stations=USW00012815) | 83.27 / 62.81 | 83.2 / 62.7 | 103.90 / 110.0 | 1.24 / 1.6 |

Columbus averaged April 19 for the last spring freeze against [April 18 at KCMH](https://www.weather.gov/iln/springfrostfreeze). The first fall freeze averaged October 20 against the [October 27 normal](https://www.weather.gov/iln/fallfrostfreeze). The early tenth of autumn events began around October 4 versus October 14 at the station. **Ohio fall exposure is early and Orlando has too few very hot days.** Check the distribution of cold fronts against independent years before changing weather. Preserve old weather sequences.

## Reliability and next work

All nine intensive households completed and reloaded. The longest history had 6,037 commands. The six legacy recovery cases passed. A [separate migration run](../tools/resilience-replay.mjs) exercised 14 synthetic v0.18 backups and their upgraded copies for another 30 days across 50 plots. No real player profile was involved.

The strongest evidence here is internal consistency. The trial uses repeated seeds, immediate sales and loam. It does not measure how players discover the controls, whether warnings feel tiring or what survival rate a real garden should expect. Next, watch an uncoached player decide between intervention and accepting loss. Match field plots by cultivar, soil, amendments, local weather, planting date and usable weight. Extend the paired soil trials to sand and clay and measure purchasing power separately.
