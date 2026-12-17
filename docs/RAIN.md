# July rainfall experiment

This standalone check explores a hypothetical July rainfall pattern. The game does not read these records. The comparison isolates the effect of storm timing and storage in a hypothetical flower bed.

Run `node --test tests/rain.test.ts` from the project root with Node 24. The [runner](../src/experiments/rain.ts) returns one daily ledger and a monthly summary per call. For example, `simulateJuly(JULY_2024.KMCO, 50)` simulates the reported Orlando sequence with a 50 L barrel. Supply `'even'` as a third argument to distribute the same total evenly across 31 days.

## Reproduced results

| Station | July 2024 rain | Days short, no barrel | Days short, 50 L | Days short, 100 L |
| --- | ---: | ---: | ---: | ---: |
| Columbus (KCMH) | 46.5 mm | 21 | 2 | 0 |
| Orlando (KMCO) | 121.7 mm | 9 | 2 | 0 |

With no barrel, evenly spreading the rain eliminates all nine Orlando shortfalls. The same change in Columbus increases the count from 21 to 25 days while reducing total unmet demand from 52.8 to 48.0 mm. Tracking both duration and severity preserves this distinction.

## Inputs and limits

The supplied plan attributes the station rows to National Weather Service CF6 reports archived by Iowa Environmental Mesonet for [KCMH](https://mesonet.agron.iastate.edu/nws/cf6table.php?station=KCMH&year=2024) and [KMCO](https://mesonet.agron.iastate.edu/nws/cf6table.php?station=KMCO&year=2024). The fixture transcribes the plan's July rows without fetching or independently verifying the archive. Each trace retains its `T` marker and contributes zero millimeters. The runner rejects missing, negative and nonfinite amounts.

The 3 m² bed begins with 14 mm available and holds at most 20 mm. A separate 10 m² roof captures 80% of each day's rain. The tank starts empty. Excess water leaves each store before the end-of-day draw. The tank contributes only what the bed needs to meet 3.5 mm of demand that day. A day counts as short above 0.000001 mm unmet. Tests check both daily balances independently and verify the conversion of one inch over 1 m² to 25.4 L.

This exercise does not model variable demand, root depth, delayed drainage or plant response. Its results cannot establish barrel sizing or predict crop performance. A future morning irrigation rule must use the water available before that day's rain.
