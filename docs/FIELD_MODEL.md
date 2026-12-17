# Why a plant changed overnight

**v0.19 · Living Garden**

See [soil resilience and crop size](SOIL_RESILIENCE.md) and [matched three-year results](THREE_YEARS_V19.md). The plant model tracks actual uptake, accumulated shortage, delayed growth and a final recovery window. After harvest, the basket and stand use usable weight. Recently exposed radishes can now host lady beetle larvae. Fallen seed can wait through winter, fail near competitors or produce a volunteer with a traceable parent. The [matrix](VARIABLE_MATRIX.md) records the game settings.

New homes use a finite slow reserve after uptake. Unmet N, P and K can be partially recovered by drawing more on later suitable days. Peak stress still affects harvest weight. Read the [allocation](../src/core/plantNutrition.ts) and [response functions](../src/core/cropResponse.ts). Multi-day risk choices affect when the clock stops. They never directly change a crop.

### v0.14 · Living seasons foundation

A stalled plant can recover, miss a harvest or die. Check the [three-year results](THREE_YEARS.md) and [settings](VARIABLE_MATRIX.md). In new Variable gardens, four overlapping daily draws create local temperature spells. Sustained heat and cold reduce the chance of fruit set. Crop age continues through pauses. Missed clusters drop without a sale, bolted roots can flower, and tissue from plants dying back returns to the plot. Shelf starts also age. Existing homes keep their prior rules until copied.

A scheduled nutrient shortage delays two suitable growth days. The next attempt takes only what is present. Pale foliage can precede reduced root size or poor flower set. Supply can recover, while small roots keep their grade. Lady beetles find some aphid colonies late. Exposed flowers increase the search chance. Prolonged feeding can limit root enlargement. These factors can overlap. The exact timings and responses are design choices.

### Variable seasons · v0.13 foundation

Living Garden includes variable seasons. The menu offers a separate copy of older flower gardens. The copy carries over the current day and changes future storms. New field sowings and starts get new traits. Existing plants, including the staged crops in Visit Demo, retain their existing emergence and cluster behavior. Use Classic for older date-specific exercises. The [two-region check](HORTICULTURE_REVIEW.md) compares both sets of assumptions.

### What differs between two plants

- [Seeds](../src/core/seedLife.ts) have packet identities and independent reserves. Both shed pots and outdoor sowings use the lot’s accumulated effective age. Moving a packet to cool storage only slows future aging. A failure to germinate and a seedling running out of reserves below the surface are separate events. A new seed can wait in dry soil. The three-day dry loss window starts after germination.
- [Indoor starts](../src/core/trays.ts) begin under a light with automatic water. Switch to manual for an individual pot. A dry or waterlogged pot stalls and can be lost. Low light slows growth after sprouting. Root crowding depends on the container and growth days. Potting up can help. A weak stem or circling roots can delay transplant establishment.
- A [Roma](../src/core/trusses.ts) records stress and bee access during flowering. Main, lower and upper flowers use independent draws. Self-set can happen without visitors. A pruning stroke removes the chosen shoot’s potential flowers or developing fruit. A plant with no set can be cleared. One or two clusters can ripen, with ten growth days between picks. A sale transfers one whole pick. For v0.14 harvests the number and condition of fruit determine the price.
- [Soil life](../src/core/soilLife.ts) tracks organic inputs and aerobic activity. The soil scenario includes fixed pH. Organic additions, roots, water, temperature and tilling affect the scores. Cold, low activity or pH beyond the modeled band slow release from existing pools. Use a lab report or the optional game ledger for detailed indices. Sampling copies the indices so reports remain historical.
- The [squash trial](../src/core/squash.ts) reserves one empty plot for a potted plant. It uses the garden clock, weather, insects and barriers. Pollinate once on bloom morning or leave it to visitors. A successful transfer starts a three-to-five-day picking window measured from bloom. Cut the stem, then return the pot. Missed pollen, frost or an overgrown fruit ends this attempt. There is no market transaction or modeled draw from bed nutrients.

A food pick stays in the basket until a sale references that specific harvest. Expiration of a seven-day stand offer leaves the pick in place. The market window does not indicate food safety. A Roma fruit diverted to seed contributes one seed harvest and no food. Cutting a zinnia records its flower in history and sends it to the vase. These views add no second inventory.

**v0.11 · Water, soil life and self-sown plants**

A garden day is one calendar day. The phone and the engine use the same [simulated weather](../src/core/weather.ts). In Classic, two gardens in the same region on the same game day receive the same conditions, even after reloading or inspecting a plant. The plot log shows what a gardener could observe. The rules below explain how the game resolves each day.

## What you can test

Start an Orlando garden with clay. On March 21, sow Cherry Belle ½ inch deep in two in-ground plots. Give each plot two holes two inches apart. Choose **Watering plan → Fixed interval** every day starting today on one plot and **Assisted watering** on the other. Check the surface before watering and keep **Waterlogging signs** enabled. When a warning arrives, try suspending the daily routine. Record each bed with **Log plot**. Open **Phone → Plots → Compare sowings** to review both histories.

For a cold trial, check the Columbus forecast before putting a Roma outdoors in March. A Roma in the shed tray stays protected through the same cold nights.

To compare watering, use a new Orlando loam garden on March 20. Sow one Cherry Belle seed ½ inch deep in the center of A1 and another in B1. Hold the **Watering can** over A1 until the surface darkens. Leave B1 dry. Select **Finish watering** and then **End day**. Check each square the next morning. Compare the watering dates for both seeds on the phone. Follow the next day's rain to see how B1 catches up.

For a cutting garden, order **Garden Zinnia** from the nursery on the house computer. Grow it in a home garden. In **Inspect plant**, choose a flower, mark it with a ribbon and cut a different open head for the house vase. Wait for the remaining flowers to fade. Drag the snips across the faded heads you want to remove. Try a seed-catching bag on one faded head. Let the others dry uncovered and compare what you collect. Run `npm.cmd run trials:flowers` for [eight comparisons](HORTICULTURE_REVIEW.md#what-do-i-give-up-when-i-deadhead) across the two regions.

In the accelerated [radish listing sample](http://127.0.0.1:5176/?cultivar=cherry-belle&form=seed), inspect Plot 1 for a cluster under a leaf and Plot 2 for ringed spots. Select **Compare signs** to read about alternatives. Log a sign and check that the correct planting received the note. After a harvest, open the phone’s plot map and choose a planting history to look back at an earlier crop.

Run `node tools/garden-trials.mjs` for [18 field comparisons](HORTICULTURE_REVIEW.md). Add `--watering` for a separate set of 15 watering comparisons. Run `npm.cmd run trials:insects` for six decisions in each pilot region.

## One visit, many mornings

The [calendar](../src/core/advance.ts) can advance 1, 3 or 7 days, to a date or to the next chosen event. It stops after 365 days or when it reaches the remaining save budget. No time passes in the background. The game checks water needs, approaching freezes and eligible tray outings before resolving a day. Deliveries, soil reports, first signs of waterlogging, seedlings, food harvests, seed readiness and rooted jars can stop a trip on arrival. A predicted plant loss or a missed jar change stops a long trip even when optional reminders are off. Choose **Tomorrow** to proceed deliberately. **New insect clusters or curling leaves** is optional. It checks for changes instead of stopping on every morning with insects.

A garden year runs from March 20 through March 19. In **Phone → Calendar → Year in review**, look back at sowings, food harvests, cut flowers, seed packets and losses. A new spring keeps the actual soil, active plants, saved packets, notes and earlier readings. The [review](../src/core/yearReview.ts) reconstructs each year from dated records. **In the shed now** always lists the current stock, including when looking at a past year. The game does not measure viability in storage.

The [watering plan](../src/core/routines.ts) stays with the plot across plantings. Automatic care skips plots watered by hand that day and plots with no active crop. It never thins, harvests or changes jar water. The gardener can check the forecast, but routines decide before rain arrives.

| Plan | Decision before rain |
| --- | --- |
| Manual, the default | Water only when the player pours. |
| Fixed interval | Run every 1–30 days starting today or tomorrow, even when the ground is already wet. |
| Assisted watering | Check the water each active plant can reach after drainage, weeds and competition. Apply one dose if any share falls short and either the plot or that stem’s square is below capacity. No equipment is required. |
| Below a water level | With a water meter, water when average plot storage is strictly below the chosen whole number of millimeters. A dry seedbed above moist roots or beside a wet square can escape this check. |

Earlier actions replay under their original rules. A version 5 copy divides stored water between the new layers and switches threshold routines to manual until the player buys a meter and sets a new threshold. A version 6 copy keeps its equipment and routines. Earlier observations retain their dates. Missing action times, phosphorus and potassium readings stay unknown.

### When an action happens

Choose **Morning**, **Midday** or **Evening** for each outdoor planting, hand watering or automatic routine. A new choice defaults to morning. A change to the picker leaves the calendar where it is. These are [action times](../src/core/daylight.ts), with one daily weather and water calculation. All pours and forecast rain can help a newly planted crop that day. The game does not simulate hourly sun, wind or how long leaves stay wet overnight.

| Decision on a day with a high of at least 85°F | Midday effect in Tilth |
| --- | --- |
| Sow on uncovered ground | Add 1 mm to the surface moisture requirement on sowing day only. Mulch prevents this extra demand. Each seed in the hole checks the same water. |
| Put out a start | Spend one extra suitable day settling in, in addition to any delay from burial depth. |
| Water by hand | Lose one sixth of the local pour before it enters the bed, or one third if the high reaches 90°F. Mulch halves the loss. |
| Water automatically without equipment or with a sprinkler | Lose 1 mm of the dose, or 2 mm if the high reaches 90°F. Mulch halves the loss. |
| Water automatically through a drip line or soaker hose | Deliver the full dose. A hand pour on this bed still uses the hand-watering rule. |

Morning and evening have the same modeled response. The [daylight tests](../tests/daylight.test.ts) check the recorded time, heat thresholds and water reaching the soil. [Minnesota Extension](https://extension.umn.edu/about/our-stories/news/yard-and-garden-news/keep-gardens-thriving-through-the-heat) discusses morning irrigation, drip and mulch. [Maryland Extension](https://www.extension.umd.edu/resource/planting-vegetable-transplants) explains how to limit stress on new transplants. The numeric penalties are illustrative.

### Development under suitable conditions

The [seasonal profiles](../src/core/development.ts) count suitable days. The [Cherry Belle packet](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) gives 24 days for this direct-sown radish. [Italian Roma Bush](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) gives 80 days from transplanting. These anchor the game. The intermediate boundaries, direct-sown tomato offset, demand and delays below are model choices.

| Form | Stage milestones in growth days | First food harvest or bloom |
| --- | --- | --- |
| Cherry Belle seed | Germination 3, emergence 6, true leaves 10, enlargement 14 | 24 after sowing |
| Roma transplant | Established 5, flowering 21, fruit set 28, filling 35, ripening 66 | 80 after planting |
| Direct-sown Roma | Germination 4, emergence 7, true leaves 14, vegetative growth 35, flowering 56, set 63, filling 70, ripening 101 | 115 after sowing |
| Garden Zinnia seed | Germination 4, emergence 7, true leaves 14, vegetative growth 24, six buds 50 | First flower at 60 suitable days from sowing |

An unsuitable day can delay the next stage. The phone shows elapsed calendar days and observable milestones. Internal growth counters and underground germination remain hidden in living soil gardens. The short listing sample and accelerated portions of older saves retain their earlier timings.

## Climate inputs

The monthly mean daily high and low temperatures and total precipitation come from the 1991–2020 airport normals for [Columbus, OH, USW00014821](https://www.ncei.noaa.gov/access/services/data/v1?dataset=normals-monthly-1991-2020&endDate=9996-12-31&format=pdf&startDate=0001-01-01&stations=USW00014821) and [Orlando, FL, USW00012815](https://climatecenter.fsu.edu/index.php?catid=131&id=565&option=com_content&view=article). The Orlando temperature series can also be checked against [NOAA's station summary](https://www.ncei.noaa.gov/access/services/data/v1?dataTypes=MLY-TMAX-NORMAL&dataset=normals-monthly-1991-2020&format=pdf&stations=USW00012815).

The game interpolates monthly temperatures with regional variation. [Variable rain](../src/core/seasons.ts) uses a reproducible stream for the garden and region. One to three days of showers can overlap. Light showers occur more often than downpours. Expected depths use the normal for that month. In Classic the sampler uses one third of its numeric range for wet days. [Visible rain](../src/art/rain.ts) varies track, speed, gusts and splashes. Reduced motion holds a single frame. Forecast and soil use the same daily total regardless of rendering. Neither mode uses actual daily observations, frozen-soil physics or forecast errors. The [July experiment](RAIN.md) uses separate inputs.

## Planting depth and spacing

Measure from the upper left in whole inches. Rings show mature spacing. A seed hole holds 1–3 seeds, a transplant spot holds one start. After confirming, use **Sow & continue** to plant another spot without returning to the bed. **Done** leaves that next suggestion unplanted. Reopen **Add planting** to fill more gaps later. The game checks occupancy and the 36-plant cap on every action.

The [Cherry Belle](../library/cards/plant.cherry-belle.json) and [Italian Roma Bush](../library/cards/plant.italian-roma-bush.json) cards carry the source locators for the inch values. A test checks the inch and centimetre conversions. [Penn State Extension](https://extension.psu.edu/seed-to-harvest-the-basics-of-row-crops-in-pennsylvania) describes how excess depth can delay or prevent emergence. [Maryland Extension](https://www.extension.umd.edu/resource/growing-tomatoes-home-garden) explains how tomato stems can form roots underground. In the editor seed depth means soil cover. Transplant depth means extra stem buried above the plug. The suggested 1 inch for the start and all penalties below are game choices.

## Where the water goes

[Minnesota Extension](https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/irrigation-strategies-for-vegetables) explains why the upper soil matters during germination, why rooting depth changes the water plants can reach and how texture affects water storage. Tilth represents those differences with [two layers](../src/core/hydrology.ts). Each value is a simulated depth of water. The layer names do not specify a physical depth in the ground.

| Texture | Seedbed capacity | Deeper capacity | Daily drainage limit | Overnight rise limit |
| --- | --- | --- | --- | --- |
| Sand | 3 mm | 2 mm | 14 mm | 0.5 mm |
| Loam | 5 mm | 11 mm | 9 mm | 2 mm |
| Clay | 4 mm | 7 mm | 3 mm | 1.5 mm |

A raised bed adds 2 mm to the daily drainage limit. The garden’s chosen texture applies to all beds.

### Watering one square at a time

Open **Watering can** on a plot. Hold and move the spout, or use the arrow keys and hold Space. Linger to pour more. You can release, move and pour again before **Finish watering** saves the pattern. Cancel leaves the plot and barrel unchanged.

The first [manual pour](../src/core/watering.ts) divides the existing layers among 32 one-foot squares. Each square then keeps its own water across days and saves. Seeds and waterlogging checks use the square containing the stem. Roots can cross square boundaries. The phone compares the latest watering over each stem. Plot totals are averages. Earlier watering records retain their original whole-bed behavior.

A full can holds about 17.8 L. It can apply 6 mm evenly across all 32 squares, or more in one area and less in another. Each plot allows three full cans’ worth per day across as many partial pours as needed. **Finish watering** skips that plot’s automatic routine for the day.

### Irrigation and rain barrels

Buy equipment at **House → Computer → Hardware store**. After delivery, use **Watering plan** to install one irrigation device per plot and choose a routine. Return the old device before changing to another. Automatic doses cover the whole plot.

| Device | Game dose each time the routine runs |
| --- | --- |
| Drip line | 3 mm |
| Soaker hose | 5 mm |
| No device | 6 mm |
| Sprinkler | 8 mm |

Rain falls across all plots at day’s end. It also fills any barrels already at the downspout. Each barrel adds 50 L of capacity. All share one roof catchment that supplies 8 L per millimeter of rain. Excess runs off. New barrels arrive empty the following morning. Choose **Rain barrel** as the can’s source to spend only what you pour. Routines use the tap. The [watering tests](../tests/watering.test.ts) check storage, overflow, and the effect of flooding one square while its neighbor grows normally. These are game settings.

### One day in a bed

1. **Water and rain.** A new bed starts empty. Deduct the midday loss above before filling the seedbed, then the deeper layer. Extra water pools on top. Rain arrives at day’s end.
2. **Drainage and stress.** Drain water above the combined capacity up to the daily limit. Keep at most 12 mm of excess and count the remainder as overflow. At least 3 mm above capacity after drainage counts as a waterlogged day. A puddle seen immediately after watering may still drain away.
3. **Water access.** A weed mat takes up to 1 mm, deeper water first. Seeds check for 2 mm at the surface without withdrawing it. Sprouts request 1 mm from the surface. Transplants, true leaves, vegetative growth and root enlargement request 2 mm from either layer. Reproductive and mature plants request 3 mm. Shallow placement adds 1 mm until establishment. [Overlapping roots](../src/core/resources.ts) share each square inch according to demand and access to each layer.
4. **Daily losses.** Background loss is 3 mm on bare ground or 1 mm under mulch, plus 2 mm when the high reaches 85°F. Each square inch pays the greater of uptake and background loss, limited by accessible water. Only the surface loses water to evaporation. After use, deeper water can rise to refill the surface up to half its normal capacity, subject to the rise limit.
5. **Plant response.** [Evaluate each plant](../src/core/field.ts) from the same starting conditions. In Classic, seed cover above four times the packet depth blocks emergence. Lesser excess can add one or two moist days. Burying 3 inches of stem adds one. Once germination occurs, three consecutive dry days before establishment can cause loss. The game leaves germination unknown if a seed fails before any germination record.
6. **Competition.** Equal or larger neighboring canopies contribute shade. The largest overlap adds up to half a day of delay on an otherwise suitable day. Established plants with a partial water share also accumulate delay. One accumulated day pauses growth. For a growth stage that requires nutrients, plants take turns in position order. The first position rotates each morning. If any required element is short, the whole step waits and that plant leaves all three elements in the soil.
7. **Ground cover and carryover.** Uncovered beds, even empty ones, count days with at least 3 mm of surface water before uptake and a high from 40 to 75°F. Two qualifying days reveal a sprig, four form a mat. Pulling weeds, covering soil or tilling resets the patch. Sheet mulch lasts 30 nights. After growth, residues and compost can release nutrients. Jars, deliveries and reports resolve for the new morning.

The [water balance tests](../tests/hydrology.test.ts) check that **starting water + irrigation reaching the soil + rain = drainage + overflow + weed use + combined uptake and evaporation + remaining seedbed and deeper water**. Vertical movement transfers water between layers without changing the total.

### When a wet bed becomes a problem

[UC IPM](https://ipm.ucanr.edu/home-and-landscape/aeration-deficit/) explains how saturated soil can limit oxygen around roots, impair water and nutrient uptake and cause wilting even in wet ground. Tilth uses a consecutive-day counter for each active plant. The first waterlogged day can trigger a calendar warning. From the second day, growth pauses. A day below the threshold clears the streak. Five consecutive days cause loss, even for a harvestable plant. A finished tomato still occupies space and uses water until cleared, but is exempt from this loss. The model does not calculate oxygen concentration or diagnose root disease.

These thresholds, texture mixtures, capacities, speed and order of events are gameplay choices. The underlying ideas have support in [Cornell’s soil and water manual](https://nmsp.cals.cornell.edu/publications/extension/NRCCA_Manual_Soil_and_Water_7_30_2026.pdf#page=8), [Minnesota Extension’s tomato guide](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-tomatoes), [UC IPM’s discussion of vegetable weeds](https://ipm.ucanr.edu/home-and-landscape/weed-management-in-vegetable-crops/) and [its guide to chickweeds](https://ipm.ucanr.edu/home-and-landscape/chickweeds/). The numbers should never be presented as irrigation advice, real rates of competition or a forecast of frost damage.

## Warmth, exposure and quality

The [seedbed estimate](../src/core/seedbed.ts) averages daily air means through today. Use up to two days for sand, three for loam and four for clay. Add a day each for mulch and depth at least an inch. Round to the nearest °F. The game uses sowing thresholds of 41°F for Cherry Belle, 60°F for Roma and 70°F for Garden Zinnia. Seeds at different depths share the same surface water reading.

An exposed Roma is lost at a low of 32°F or below. Below 45°F growth pauses. Classic fruit set waits if the low is below 55°F or above 75°F or the high exceeds 95°F. The protected tray models one Roma per cell at ¼ inch, 28 indoor growth days and three player-selected outings at least seven days apart on days with highs from 55 to 85°F. Classic assumes indoor emergence. These timings and thresholds are game rules.

After emergence, drag across the unwanted stems just above the soil. Each stem you cross gets cut, even the last. To leave the center seedling, make two short cuts from opposite sides. Roots stay in the bed. A seed still below the surface can emerge later. Leave less than two inches between emerged neighbors during root enlargement and the radish stays small. Five hot days from 85°F once enlargement starts or seven extra nights after readiness make a root woody. The [review](HORTICULTURE_REVIEW.md) connects the underlying decisions to horticulture sources.

## Tomato shoots, harvest and the next crop

[Iowa State Extension](https://yardandgarden.extension.iastate.edu/how-to/pruning-tomatoes-home-garden) distinguishes suckers from leaves and discusses the limits of pruning determinate plants. [Mississippi State Extension](https://www.extension.msstate.edu/lawn-and-garden/vegetable-gardens/tomatoes) describes starting tomatoes from rooted cuttings. In this game two side shoots become available at flowering. Choose whether to root or discard the shoots before cutting. Snip one or both where they join the main stem. Each cut sent to the shed gets its own jar and water changes. Each removal reduces canopy radius by 20% of its current value. In Classic the upper shoot guarantees the second pick if the plant survives another ten growth days. In Variable, inspect fruit on each shoot before choosing. Change the water under Shed → Seed tray → Cuttings at least every second morning to get a rooted start after ten nights. Planting that start begins a separate establishment attempt.

## Nutrient balance and fertilizer labels

The University of Minnesota Extension guides to [mulch](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/mulching-for-soil-and-garden-health) and [organic matter and nitrogen](https://extension.umn.edu/natural-resources/conservation/agricultural-soil-and-water/soil-organic-matter-in-cropping-systems) motivate surface cover and gradual residue return. The [game](../src/core/nutrients.ts) tracks N, P and K separately for each plot. Every new plot starts at 120 nitrogen, 32 phosphorus and 56 potassium points. An older plot keeps its N balances and starts fresh P and K accounts from conversion forward.

**For each element, initial supply + additions = available + held by plants + root residues + top residues + unreleased compost + exported.**

With adequate supply, each scheduled growth day transfers one point of each element due on that day. The second tomato pick continues ripening an existing cluster. It does not charge the same stages again.

| First harvest or bloom | Total N | Total P | Total K | Growth days when P and K transfer |
| --- | --- | --- | --- | --- |
| Cherry Belle | 3 | 1 | 2 | P on day 10. K on days 14 and 20. |
| Roma start | 12 | 4 | 10 | P on 5, 21, 35, 49. K on 5, 21, 28, 35, 42, 49, 56, 61, 66, 73. |
| Direct-sown Roma | 14 | 5 | 11 | P on 14 and K on 28, then the Roma start schedule shifted by 35 growth days. |
| Garden Zinnia | 6 | 3 | 5 | P on 14, 40, 50. K on 24, 32, 40, 50, 56. Each replacement bud draws an additional point of each element. |

A pruned shoot exports up to one point of each nutrient. A fruit pick exports up to 2 N, 1 P and 2 K. A radish food harvest, seed collection from a dry stalk or a plant lost to stress removes all its remaining points. When clearing, one third goes to the roots, rounded down for N and up for P and K. The rest goes to the tops. Keep or remove each separately. Snipping a seedling keeps its roots and removes its top.

At least 2 mm of water and no waterlogging allow residues and compost to release nutrients. Each root and top pool can release 1 point of each element per night, or 2 in the three nights after tillage. In a current garden the fork disturbs fungal habitat. During recovery, compost releases half its usual amount. Roots and tops release half their normal amount after the initial three nights. A second disturbance adds time. The [matrix](VARIABLE_MATRIX.md) gives the game settings.

### Self-sown plants

A dry, unbagged zinnia head or dry radish pods can drop seed overnight. Leaving those tops when clearing the crop has the same effect. The [seed bank](../src/core/volunteers.ts) records a potential volunteer in the same bed. Mulch holds it back. Tilling buries the seed. A suitable temperature and enough water at its location allow it to emerge. It then competes, grows, flowers and can be harvested or cleared like other plantings.

The phone links the volunteer to the parent even after clearing. Estimated depth and the emergence date stand in for information that the player never recorded. Volunteer births stay out of the gardener’s seed success denominator. The separate low weed patch still grows on cool, damp soil.

| Addition | N | P | K | Release and limits in Tilth |
| --- | --- | --- | --- | --- |
| Mature compost | 30 | 10 | 20 | One batch at a time. Release 3 N, 1 P and 2 K each qualifying night for ten nights. |
| Vermicompost | 6 | 2 | 4 | Immediately. One bag per plot per day. |
| Complete fertilizer, 10-10-10 | 12 | 5 | 10 | Immediately. Both mineral products share a 14-day interval per plot. |
| Sulfate of potash, 0-0-50 | 0 | 0 | 20 | Immediately. Adds potassium alone. |

Buy supplies in **House → Computer → Hardware store**. After delivery, open **Soil care → Read label**. On the first three nights after a mineral application, growth pauses if available N exceeds 140, P exceeds 40 or K exceeds 90. A lab test or the game ledger can flag high or exhausted supplies. A [trial](../tests/nutrients.test.ts) confirms that a high supply can slow growth even if water and all three nutrients are available.

The US bag grade lists percentages by weight for nitrogen, available phosphate expressed as P₂O₅ and soluble potash expressed as K₂O. [UConn’s vegetable fertilizer guide](https://plantsoilcenter.cahnr.uconn.edu/2026/11/05/suggested-fertilizer-practices-for-vegetables-and-herbs/) includes both grades. Equal label numbers do not mean equal elemental masses. The table describes fictional game points only. [Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/quick-guide-to-fertilizing-plants) describes soil testing and the risk of fertilizer burn.

These are [simplified transfers](../src/core/care.ts) inside one bed. The ledger omits atmospheric losses, imported seed or transplant nutrients, microbial immobilization, carbon, disease carryover and measured fertilizer chemistry. Real soil tests and management guidance require a separate model.

## From a food harvest to seed

The [seed model](../src/core/seedSaving.ts) takes one snapshot of accessible blooms before overnight growth. A bed under mesh or within seven days of a broad-spectrum treatment contributes none. Each flowering radish, flowering tomato and open zinnia head counts as one bloom. If the daily high is at least 55°F and rain is under 10 mm, the garden receives one bee visit per two blooms, rounded up to a maximum of six. From 65°F under those same conditions, one butterfly appears per three flowering radishes or open zinnia heads, rounded up to a maximum of four. Butterflies are visual. Bees provide visit points to accessible vegetables. Each open, accessible zinnia head records whether any bee visit occurred during its flowering period. These are simplified game encounters.

- **Cherry Belle.** Pull the root for food or tie a marker at the crown to leave it for seed. The stalk needs 14 suitable days to flower. Water stress or a high below 45°F pauses seed development. A second accessible flowering radish anywhere in the garden is required for a pollen donor. Six bee visit points start green pods. At least 21 more suitable days and a rainless day are required for dry pods. **Collect seed** removes the plant and places six seeds in the shed with links to the parent and first donor. A single flowering plant can wait indefinitely.
- **Italian Roma Bush.** At the first ripe stage, pick for food or wait three more calendar days for **Collect seed**. Saving uses one fruit pick. The shed handles cleaning and drying for five mornings before the new lot becomes available. The base yield is three seeds, with up to three additional seeds from bee visits during flowering. A tomato can still produce fruit and seed with no visitors.
- **Calendar.** Enable **Food or seed ready** to pause at food maturity, dry pods, dry zinnia heads or fully ripe seed fruit. Delivery reminders can also stop for newly dried Roma seeds.

[Seed Savers Exchange](https://seedsavers.org/grow-radish/) describes cross-pollination, variety isolation, maturity and the larger populations used to preserve radishes. [Arizona Extension](https://extension.arizona.edu/publication/growing-tomatoes) explains tomato self-pollination and flower vibration. [Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/saving-vegetable-seeds) describes saving from fully ripe tomatoes. Tilth simplifies flowering, pollen transfer, cleaning and drying. It does not predict seed yield, viability, genetic purity or disease status.

## A flower for the vase or a head for seed

[Garden Zinnia](../library/cards/plant.garden-zinnia.json) represents a fictional open-pollinated mix. In the garden, sow one to three seeds per hole at ¼ inch and thin to one plant every 12 inches. The direct-sow packet uses the same spacing between rows. A low below 45°F pauses exposed plants and a freeze at or below 32°F kills them. A dry or waterlogged day pauses flower development. These are [simulation rules](../src/core/flowers.ts).

**First flowers or faded blooms** pauses a calendar trip when a plant goes from no open heads to some, or when its last open flower fades. The first six buds open one per suitable day. Each bloom stays open for nine suitable days. A ribbon or a seed-catching bag protects the chosen head during group deadheading. Removing a marked head early needs confirmation. A tag changes neither the seed count nor the drying time.

| Choice | What happens on this stem |
| --- | --- |
| Cut an open flower | A stem appears in the house vase for seven calendar days. The head leaves the pool of flowers available to visitors. |
| Deadhead a faded flower | Its seed opportunity ends. A sweep cuts only the faded, unprotected heads it touches. |
| Leave a faded head | After at least 21 suitable days it becomes dry on a rainless day. **Food or seed ready** can pause the trip. |
| Fit a seed-catching bag | Buy one for three coins from the hardware store. Use it on one faded head before it dries. It catches loose seeds. A ribbon can stay on the same head. |
| Collect a dry head | Without a bag, the shed receives six seeds if that open head recorded a bee visit, three otherwise. A bag catches two or one extra, respectively. Collecting retires the stem. The plant stays in place. |

Each cut, deadheaded or collected head exports up to 0.5 N, 0.25 P and 0.5 K points from the plant. After seven suitable days, a cut or deadheaded stem can form a fresh bud. The plant checks once every third calendar day within the first 100 days of flowering. If enough N, P and K remain, at most one new bud forms per plant at each check. It gets a new number and takes eight suitable days to open.

[University of Maryland Extension](https://extension.umd.edu/sites/extension.umd.edu/files/2025-09/Seed%20Saving%202025.pdf#page=8) describes covering drying heads after bloom. In Tilth, plot mesh changes access to open flowers. The small seed bag goes on after flowering and affects only what the gardener collects. The amounts are play settings. The bag changes neither drying time nor germination.

**Phone → Plots** retains first bloom, cuts, head numbers and seed packets after clearing the plant. Search **Compare sowings** by the packet label, then follow **Seed parent** from a new planting. A packet records the seed parent’s color, head, plot and date. A new plant’s color comes from a repeatable game calculation using date, position and seed index. Neither a pollen donor nor inheritance is inferred from a bee visit. The [provenance test](../tests/zinnia-memory.test.ts) checks that a new sowing in the same spot keeps the correct seed source and its own history.

## What the gardener can see

**House → Computer** offers a nursery, hardware store and [farm stand](../src/core/sales.ts). A confirmed sale exchanges produce, saved seed or homegrown starts for coins. The produce window and prices are game settings. A tomato pick used to save seed cannot also be sold as food. [Equipment orders](../src/core/hardware.ts) arrive the next morning. Rain barrels go directly to the downspout. Inside the shed, walk to **Seeds**, **Tools**, **Seed tray** or **Orders**. Use **Tools** to install or return a soil sensor, irrigation device or insect mesh.

| Question | Where to look |
| --- | --- |
| How does the soil look today? | **Phone → Water** describes the surface without equipment. The seven-day weather view remains available. |
| How much water was added? | One portable water meter unlocks all plots. Check current seedbed, root zone, pooling and total water. The history shows times, amounts applied and delivered, and rain for today and six preceding days at most. Today’s rain stays pending until the day ends. |
| What was in the bed when I sampled it? | **Soil care → Send sample** consumes one kit. **Phone → Plots → Soil & reports** shows the 0–6 inch composite two mornings later. Each report preserves the sample date, texture, mulch and all nutrient balances measured at collection. Only one report per bed can be pending. |
| What changed since sampling? | A sample stays fixed when you amend the bed. Compare two reports to see nutrient changes. The live sensor shows moisture and soil temperature. The separate simulation ledger can explain current balances. |

### Reading a planting history

Use **Log plot** in the bed or on the phone to record signs for every plant still unlogged today, plus the surface condition. A prior inspection of one plant does not duplicate its entry. **Add note** records a personal observation separately. **Phone → Plots → Compare sowings** searches the [garden history](../src/core/memory.ts) by plot, season, cultivar, outcome and note. Each sowing groups the seeds put in one hole together. Care and samples belong to the planting living there at that time. A replacement at the same spot gets a new record. The comparison cannot backfill an unsampled nutrient level.

**Phone → Plots → Your results** uses [separate milestones](../src/core/outcomes.ts) for each individual seed. Emergence is visible. The game tracks underground germination internally. Thinning preserves completed stages and appears separately for an unfinished stage. Unknown, pending and voluntary removals stay outside the success fraction. A start may establish and later fail the seven-night survival check. Clearing before seven nights excludes the start from that denominator. Jar rooting has its own count. Filter starts by nursery, indoor tray or cutting. Inferred legacy positions and protected seed germination stay outside these rates. Results describe this garden.

The engine retains stage changes, changes among the first four pauses per plant, a cumulative pause count and the latest outcome. The phone filters internal calculations from the planting log. A player can compare visible events with guidance in **Phone → Guide** or on the house computer.

## Reference evidence and play

The phone and computer [field guide](../library/README.md) keeps evidence in versioned JSON files separate from saved instances. **In my garden** matches claims to the selected region and texture and shows the simulated air temperatures. The field notes retain their source, locator and scope. A claim about soil temperature cannot be checked with the air thermometer. The game has no measured pH, nutrient concentrations or soil temperature readings.

The [lens](../src/core/observations.ts) shows an illustrated plant with roots in section and visible growth stage. A live radish shoot shows individual insects in the close-up, plus a count and any curled foliage. A small red visitor in the yard means a beetle is present. Roma and the accelerated demo keep the earlier practice cases. A picture cannot diagnose disease or forecast regional pressure.

### One colony per radish shoot

[Utah State Extension](https://extension.usu.edu/planthealth/research/aphid-pests-on-vegetables) lists radish among cabbage aphid hosts. [UC IPM](https://ipm.ucanr.edu/home-and-landscape/aphids/) describes rapid colony growth, plant damage, natural enemies and excess nitrogen. The specific rates, distances, thresholds and visitor delays in [Tilth’s rules](VARIABLE_MATRIX.md#living-insects) are tuning choices.

1. Resolve growth and any losses with the pressure already present. A few aphids have no growth cost. Sustained heavy feeding can curl leaves and delay root enlargement.
2. After development, collect every emerged radish except dry seed stalks. Calculate growth, weather losses, prey consumption and beetle arrivals from the previous counts. A new beetle appears before its first morning of feeding. A resident can stay briefly after the last aphid disappears.
3. Add arrivals from outside and from heavily occupied nearby radishes. Mesh blocks outside visitors and leaves the occupied shoots below it. Apply all results together. Clearing or thinning a plant removes its shoot.
4. Observe whenever you like. **Log plot** stores one reading per plant per day. The phone compares recorded visits, keeps a pre-treatment reading and marks the date of the intervention. A gap remains unmeasured. A converted save starts fresh counts without inventing earlier sightings.

### Removing aphids by hand

On an exposed Cherry Belle shoot, brush the cursor or a finger across the aphids. Each touched aphid comes off once per stroke. Lady beetles stay in place. Leaves can remain curled and aphids may return. Remove plot mesh to reach the shoot. The game blocks hand removal on the day a plot receives an insect treatment. This timing is a play restriction with no real-world safety meaning.

**Log plot** before brushing to compare the original count with a later check. The action works without a prior log. **Compare sowings** keeps the removal count separate from inspections. Returning to that leaf shows the current insects while the earlier observation stays intact. [Maryland Extension](https://extension.umd.edu/resource/aphids-home-gardens/) describes both physical removal and the role of natural enemies.

### What a pest treatment changes

Both [simulated insecticides](../src/core/supplies.ts) require aphids visible on a radish and logged today. Remove mesh before using one. The action stays unavailable while the plot has open flowers or for seven days after a previous control. No pest control has an NPK grade or contributes nutrient points.

| Game product | Effect in the simulation |
| --- | --- |
| Insecticidal soap, potassium salts of fatty acids | Reduces aphids on logged shoots and removes up to one adult beetle per targeted shoot. No further exclusion. |
| Broad-spectrum spray, permethrin | A larger immediate reduction on targeted shoots. Removes all adult beetles from the plot and delays new arrivals. Aphids can return before beetles. Seven days without visiting pollinators can affect seed timing or count. |

These windows are fictional. The simulation has no exposure, application rates, residue calculations or preharvest intervals. [Minnesota Extension](https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/aphids) distinguishes contact controls from residual pesticides that can also affect natural enemies. For any real product, follow its [actual label and safety instructions](https://www.epa.gov/safepestcontrol/dos-and-donts-pest-control).

Neighbor replies remain preset. An observation, message or reference edit leaves weather and growth unchanged. Keep germination, emergence, rooting and transplant survival distinct when adding study data. No starter card assigns a success rate.
