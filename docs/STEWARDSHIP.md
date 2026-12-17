# Living Garden · v0.15 through v0.18

Local release of **Tilth: The Garden We Keep** · December 16, 2026. [Three-year results](THREE_YEARS_V18.md) · [Simulation settings](VARIABLE_MATRIX.md)

## v0.15 · Finding the next decision

**Visit Demo** opens six practice plots. A gardener can thin a row, choose between more flowers and seed, prepare soil, prune or pick a tomato, pull a radish and trace a volunteer. The demo is disposable. Its existing plants were staged on the earlier calendar and then brought forward to the current rules. This keeps the same tasks available every visit.

**New Garden** defaults to Living Garden. Each home has its own reproducible weather. **Advanced settings → Classic simulation** keeps earlier scripted comparisons available. Use **Garden menu → Try Living Garden** in an older flower garden to make a separate upgraded copy. Older reports, valuations and actions stay dated as recorded. Earlier editions can first use their existing upgrade steps.

| Player question | Where to look |
|---|---|
| Why did time stop? | **End day → Until needed** checks for a decision. A morning with imminent risk may stop immediately. Visit the plot to intervene or return to **End day → 1 day** to accept today’s risk. |
| How wet is this part of the bed? | Start with visible surface signs. A portable water meter unlocks layer readings and local checks. An installed sensor shows average moisture relative to game capacity and the estimated soil temperature at two inches. |
| What does the soil contain? | Buy a kit on the house computer and open **Soil care** in one plot. Basic estimates arrive two mornings later. A lab report costs one kit plus 12 coins and takes four mornings. Both preserve sampling-day values. **Behind the simulation** reveals game accounting separately. |
| Is my tomato ready to move? | In **Shed → Seed tray**, select one pot after four weeks of growth. Give it gradually longer daytime outings from sheltered shade toward sun. Turn assistance on or off for this pot. Watering help is separate. |

The ten suitable outings are a game schedule. Cold, heat, gusts and heavy rain can delay it. Excess exposure adds recovery time. The [horticulture review](HORTICULTURE_REVIEW.md) identifies sources and assumptions.

## v0.16 · What made it into the basket

Pull a radish or clip a tomato cluster. The house basket shows picked and usable grams. A small root has lower mass. Woody roots and soft fruit have less usable food. The stand also considers age. A sale removes stock from the basket while the phone retains the pick. Seed saving does not create an extra food harvest. Earlier food receipts have no invented weight.

Inspect a pale, stalled crop. Check moisture and the soil history. An amendment can help future growth. Compost releases over time. A depleted plot can lose a crop after the recovery window. In the [three-year comparison](THREE_YEARS_V18.md), visible signs provided enough time for the scripted gardener to intervene. The severity of the threshold still warrants calibration.

## v0.17 · Leaving and returning

1. Use the production build and choose **Settings → Offline play → Keep offline**. Wait for confirmation. Reopen the same address in the same profile. The game verifies its files before activating the cache. External references need a connection.
2. Use **Garden menu → Download save** for a private copy kept outside browser storage. Browser eviction, a different profile or clearing site data can remove local gardens and offline files. The cache contains game assets. It does not back up saves.
3. **Load Garden** can offer recovery from an intact checkpoint when a newer state is damaged. Recovery writes a fresh copy. Long archives share action history. If all checkpoints depend on a damaged earlier action, import a private backup.
4. After an update, let old game tabs close so the new cache can activate. Repair missing files in Settings while online. Remove offline files before using the same origin for development. Removing these files preserves gardens.

Chrome, Edge, Firefox and Playwright WebKit ran in disposable profiles. Checks covered an offline cold start, interrupted and deferred updates, missing files, retry after a write failure, separate-copy recovery, transfer of a four-year garden with a pending order and a further 30-day comparison in Node. Older v1–8 checkpoints, including a snapshot at the current revision, have regression coverage.

To repeat the four-engine offline check with the existing local test downloads, run the following after the production build. The Firefox and WebKit engines are optional for normal play.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) '.local/browsers18'
npm.cmd run smoke:offline
```

## v0.18 · What stayed in the garden

Leave a dry, unbagged zinnia or dry radish pods. Loose seed has a location and can wait through a season. Mulch delays emergence, tilling buries it, and nearby plants lower its chance of establishing. A new sprout retains its parent link. **Keep volunteer** records the decision. It keeps growing unless cleared, with the same competition as its neighbors.

Use the magnifier on radishes. Lady beetle larvae can appear after adults find an aphid colony. The dark, orange-marked larva can continue feeding after adults leave. Compare hand removal with simulated contact treatment. Log observations on the plot so the phone can compare sightings.

**Phone → Calendar → Year in review → Season by season** summarizes usable food at picking, losses to shortages, volunteers from earlier plantings, hand care and logged insect sightings. The open season compares equal elapsed days. The record can show what happened together. A causal claim needs a better controlled comparison.

## Remaining checks before a wider release

Use a clean garden for a first visit. Give each task without showing the controls. Record the first choice, where the gardener hesitates, how they recover and what they think caused the change.

1. Visit the practice garden and harvest a radish.
2. Protect a faded flower for seed. Explain why it should remain on the plant.
3. Start a home garden and sow something. Advance to a decision. Describe the next action.
4. Save, leave, return and find where and how deeply it was planted.

Automated desktop and touch-emulated Chrome sessions completed these paths. No human usability result has been recorded. On physical Android and iOS devices, use an isolated test garden and a secure test origin. Check thumb gestures, portrait and landscape layouts, suspension, offline launch after a restart, a file export and restore, interrupted updates and real storage pressure. Repeat on Safari. Playwright WebKit does not reproduce a physical Apple device. These checks remain open.

The autumn introduction stays in planning. Gifts, additional crops, wider ecology and merchant integration remain future work.
