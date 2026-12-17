# Soil resilience and crop size · v0.19

## What to try

Start a Living Garden or choose **Garden menu → Try soil resilience** in a v0.18 home. Earlier flower gardens offer **Try Living Garden**. The upgrade opens a separate copy. Imported gardens keep their rules unless the player chooses a copy. The first soil reading in an upgraded garden can differ from the old report because the slow reserve starts at conversion. Old samples and harvest receipts stay dated and unchanged.

Plant another row in a bed that has already produced a crop. Pale leaves are a cue to inspect water and soil. Compare a second plot where you return material or amend earlier. Use a basic soil test for broad bands. A sensor displays water and temperature. For exact **game points**, expand **Behind the simulation → Trace the nutrients**, or look at a dated lab analysis. Record both the empty spots and the weight you picked.

**End day** groups related problems by plot. A new symptom, a stall and imminent loss are different events. The last chance to act still interrupts a longer advance even with optional reminders off. Compost releases gradually after uptake. Waiting for that last morning can be too late.

After an actual nutrient loss today or yesterday, a checkbox can acknowledge the remaining stalled plants in that plot. It starts unchecked. Checking it allows the next advance to pass repeat nutrient warnings for those plants for up to seven nights. A different plot, a newly affected plant, a freeze or a water hazard can still stop the trip. Closing the panel or finishing that trip clears the choice. No plant is rescued or removed by checking a box. Every actual loss stays in the garden book.

## Where the nutrients come from

Residue, fertilizer and the new slow soil stock have separate accounts. [Nitrogen mineralization](https://blog-crop-news.extension.umn.edu/2019/04/will-soil-microbes-deliver-nitrogen-to.html), [phosphorus availability](https://extension.psu.edu/managing-phosphorus-for-agriculture-and-the-environment) and [potassium exchange](https://extension.umn.edu/agriculture/crop-production/nutrient-management-for-minnesota-crops/potassium-for-crop-production) motivate different responses. The following rates and quantities are game settings. The soil texture alone cannot determine these stores in a real bed.

| Pool | Initial slow stock in points | Release below | Full-rate nights per ½ point |
|---|---|---:|---:|
| N | 45% of the starting organic index, rounded | 30 | 6 |
| P | 15% of the starting organic index, rounded | 8 | 10 |
| K | 6 sand, 12 loam, 16 clay | 14 | 5 |

The starting index is the plot's current index when the rule begins. Raised beds use the chosen soil. The index itself never pays a nutrient debit. The [reserve](../src/core/soilReserve.ts) transfers points **after** uptake on suitable moist, aerated nights above 32°F. Partial days carry over. For N and P, the [soil activity rule](../src/core/soilLife.ts) halves progress below 50°F, at pH outside 5.8–7.7 or with low activity. Tillage recovery halves that rate again. K uses the moisture and thaw checks independently. An empty reserve stays empty across winters. Later compost and returned tissue have their own pools.

For each element, initial available + starting reserve + additions must equal available + remaining reserve + compost + roots + tops + material held by plants + exports. Released to date is a subtotal. Counting it again would double the transfer. [Soil tests](../tests/soil-reserve.test.ts) check release and depletion. [Replay tests](../tests/resilient-saves.test.ts) cover copies, snapshots, old deficits and history.

## How a crop responds

On the first two suitable nights with an unmet scheduled draw, growth waits. After that, a plant can advance using the available share. Each missed amount becomes a gap for that element. On subsequent growing days the crop can absorb up to another half point per element toward its own outstanding gaps. No preview, delay or death consumes that allocation. Other plants compete for the remaining supply.

[The allocation rule](../src/core/plantNutrition.ts) weights total unmet demand at 75% and the worst relative shortage at 25%. It uses crop demand through the first pick. A radish needs 3 N, 1 P and 2 K points. A purchased Roma start needs 12, 4 and 10. If a proposed short draw reaches a tolerance of 0.52 plus 0.17 times seed vigor (default vigor 0.65), growth stalls. Four critical attempts allow recovery. Continued failure on the next eligible attempt causes loss. This deterministic limit still simplifies starvation. Plants with an old, unsplit deficit finish using the earlier accounting because the missing nutrient identities were never recorded.

## How to interpret the basket

- **Cherry Belle.** The [seed listing](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) gives a 24-day target. The [Florida garden guide](https://edis.ifas.ufl.edu/publication/VH021/pdf#page=8) supplies row-scale context. Four pounds across 120 places is about 15 g per place. That calculation includes any empty places and cannot establish a distribution of individual roots. A [controlled experiment](https://ntrs.nasa.gov/api/citations/19900016184/downloads/19900016184.pdf) and a [field trial in Assiut](https://ajas.journals.ekb.eg/article_273948_b79dd1ad882f76ff2c1a1afdc79e6549.pdf#page=4) illustrate the difficulty of transferring weights between settings. Tilth uses an 8–22 g potential centered on 15 g.
- **Italian Roma Bush.** The [named supplier](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) gives 80 days after transplant and 5–6 oz fruit, about 142–170 g. The earlier 50–70 g band resembled [a different Roma](https://www.bakkerbrothers.com/products/roma-vf). A [Tennessee comparison of other Roma cultivars](https://vegetables.tennessee.edu/wp-content/uploads/sites/167/2020/08/2017-Roma-Tomato-Trial.pdf) reported roughly 4–4½ oz averages. The new potential of 70–170 g centers on 120 g. Its lower end and shape are design choices. Two simulated clusters cannot estimate yield from a whole real plant.
- **Timing.** [Sustained hot days and nights](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/how-excessive-heat-affects-the-vegetable-garden) can reduce set. [Hot weather also slows red pigment development](https://blog-fruit-vegetable-ipm.extension.umn.edu/2021/07/vegetables-not-yielding-well-blame-heat.html). In Tilth, runs of at least three days above 85°F with nights above 70°F receive extra weight at bloom. During ripening each pair of consecutive hot days above 85°F can delay color one day. The live inspection tracks the delay while the journal explains it once. Air temperatures approximate exposure.
- **Stress.** [Potential size](../src/core/cropResponse.ts) averages a stable plant and organ draw. The site and cluster identify that draw. Waiting to pick cannot reroll it. During enlargement or filling, uneven water and heat over 85°F for radishes or 90°F for tomatoes reduce potential by up to 40%. Current limitation costs up to 55% and peak limitation up to 20% of the remaining potential together. That preserves some cost after recovery. [Grading](../src/core/harvest.ts) retains the separate small-root multiplier and edible shares for woody roots and soft tomatoes. Food rounds to whole grams with a one-gram floor. Seed harvests remain separate.

See the [three-year comparison](THREE_YEARS_V19.md) for the regional check, surviving yields and remaining failure modes. Matching local field records by cultivar, date, soil, inputs, fruit count, rejected produce and usable weight is still needed. No game score supplies a fertilizer dose, survival probability or forecast.
