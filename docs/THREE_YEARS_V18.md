# Tilth · Three years in a Living Garden

**Local v0.18.0 compared with [v0.14](THREE_YEARS.md) · December 16, 2026**

All 105 simulated gardens reached March 20, 2029. The most useful finding came from the 24 gardens run without an instrument. Adding compost when pale leaves appeared recovered every third-year radish in this experiment. That strategy yielded **95.7% of the usable radish weight** achieved by watching the exact nutrient balances. It also kept same-day interruptions close to the previous version.

## Matched comparison

Each row represents 24 gardens, comprising 12 in Columbus and 12 in Orlando. The same 24 garden identities and planting schedule repeat across the rows. The two matched strategies have v0.14 baselines. The pale-leaf strategy is a new control. Grams are simulated food at harvest. Earlier picks did not record mass.

| Version and response | Year 1 roots | Year 2 | Year 3 | Normal grade, all years | Usable radish weight | Visits | Same-day stops |
|---|---:|---:|---:|---:|---:|---:|---:|
| v0.14 · no amendment | 384 | 380 | 384 | 420 | — | 6,007 | 15 |
| v0.18 · no amendment | 384 | 380 | 0 | 428 | 6,141 g | 6,163 | 194 |
| v0.18 · pale leaves | 384 | 380 | 384 | 633 | 9,192 g | 5,937 | 15 |
| v0.14 · amend at zero | 384 | 380 | 384 | 639 | — | 5,882 | 15 |
| v0.18 · amend at zero | 384 | 380 | 384 | 658 | 9,604 g | 5,871 | 15 |

The no-amendment row is an intentional stress test. On the saved Columbus example the root bed ended year one with 72 N, 16 P and 24 K game points. It ended year two with 24 N and no available P or K. Previously, the third crop still gave 384 small roots. Under the new sustained shortage rule all 384 failed. The first two years yielded 3,320 and 2,821 usable grams. The apparent improvement in normal grade and harvest time in the no-input group reflects which plants survived.

| When compost was added | Batches | Usable Y1 | Usable Y2 | Usable Y3 | Total |
|---|---:|---:|---:|---:|---:|
| At the visible pale-leaf warning | 48 | 3,320 g | 2,868 g | 3,004 g | 9,192 g |
| At the first empty game pool | 49 | 3,320 g | 3,180 g | 3,104 g | 9,604 g |

Only one batch could decompose at a time. The exact strategy reads internal points, also available through the optional game ledger. A live sensor in Living Garden displays moisture and temperature. The visible strategy bought no sensor and acted only on the text shown to the gardener. These symptoms can have other causes in real gardens. [Evidence and limits](HORTICULTURE_REVIEW.md) apply to both outcomes.

## Where play slowed down

- **Interruptions increased.** Across the original 48 runs, visits rose from 11,889 to 12,034. The 30 same-day stops rose to 209. All 179 additional stops were in the unamended group. Different roots approached failure on successive mornings. The script deliberately accepted the risk with a single day after every same-day stop. No run got stuck at one date or had a crop still waiting at the test cutoff. A player ignoring warnings may still find these pauses repetitive.
- **The calendar kept moving past 5,000 commands.** All nine workload profiles finished. The two busiest ended at 5,119 and 5,973 actions, compared with 5,119 and 5,996 previously. The minimum balance across active profiles was 70 coins. An old locked 5,000-action backup and the new 5,973-action backup reopened, advanced, reloaded and exported in isolated Chrome sessions. Both archived action-limit saves also completed under original and upgraded rules in Node.
- **A small effort sometimes helped.** With six plots and weekly hand removal, 284 roots yielded 2,786 usable grams. The matched no-brushing profile produced 271 roots and 2,323 usable grams. Daily logging and brushing in the six-plot manual scenario took 5,119 commands, for 286 roots and 2,972 usable grams. No trial measured player enjoyment.
- **Stand revenue decreased.** No-amendment sales went from 4,931 to 4,188 coins. Amended sales went from 5,194 to 5,084. Weighed sales make the old and new economies different. Harvested food sold immediately, so these schedules give little information about players who stockpile it.

## Crops and insects

- In each matched care group 2,235 of 2,304 radish seeds emerged. Thinning and subsequent loss explain the difference between emerged seeds and harvested roots. The amended group reached harvest in a median of 25 days, down from 26. No claim about packet germination follows from these draws.
- In both versions and both matched groups 130 of 144 Roma starts produced fruit. Twelve failed to set and two were lost. There were 226 picks, 423 fruits and a median 82 days to the first pick. New weighed harvests totaled 25,535 g per group. The limited cluster model cannot represent full-season yields.
- In the separate Orlando date comparison, August 20, September 3 and September 17 produced 155, 202 and 219 fruit. Of 72 starts per date, 62, 67 and 62 fruited. Freeze losses were 0, 1 and 13. The highest total and the most plants to fruit occurred on different dates. This is a sensitivity test inside Tilth.
- Of 144 zinnia sowings in each matched group, 127 flowered and 81 of the 92 replanted from saved lots bloomed. The separate loose-seed probe tracked 20 first-generation fallen radish seeds. Fourteen emerged, including six of seven with at least 150 days of dormancy. These small samples do not estimate wild recruitment.
- In 11 paired encounters where a larva and prey were present, hand removal preserved the larva and simulated contact treatment removed it. This confirms the programmed distinction. It cannot estimate the performance of a real product.

## How the test was run

The [reproduction instructions](../tools/season-audit/README.md) describe 48 matched runs, 24 additional symptom-only runs, 24 additional Orlando date runs and nine active play schedules. That is 115,080 simulated nights. March 20, 2026 through March 20, 2029 includes leap day. The date comparison reuses the original August group. Verification replays and smaller probes are excluded from the 105 count.

The paired protocol used loam, two eight-hole Cherry Belle crops per year, two seeds per hole, thinning, two Roma starts and two zinnia plantings per year. Visits were scheduled up to a week apart with stops for events. Crop cutoffs were 60, 150 and 120 days respectively. Each trial used the game command path and checked saves. Fourteen archived gardens were replayed separately. The checks reconcile food, sales and per-plot nutrient accounting.

The interactive report and the results ZIP are local outputs under `.local/season-audit18/`. The [harness](../tools/season-audit/run.mjs) leaves v0.14 and v0.13 archives in their own folders. A fresh checkout can run current-only scenarios without those archives. No personal garden, play telemetry or measured field yield is included.

**Next trial.** Vary partial nutrient return, elapsed time between plantings, top removal, texture and input timing. Check whether gradual stress produces a plausible range of small roots and losses. Observe a player encountering a second warning on the same plot before deciding how to group them. Keep the last opportunity to save a plant.
