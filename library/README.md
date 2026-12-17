# Tilth field guide · card kit v2

This edition connects seed packets to decisions in a planted bed. It separates seeds sown from seedlings retained, records when to thin, and indexes the effects of weather, roots, light and nutrients by growth stage. Pest, disease and weed cards can tell players what to check on a later visit.

Start with a single subject. A good first request is one new garden weed, a plant it might be confused with and the visible difference between them.

1. Give another model [the authoring prompt](AUTHORING_PROMPT.md), this folder and a list of subjects. Include the starter cards so the model can reuse IDs. Share only this kit, leaving saves and project records private.
2. Collect one UTF-8 JSON file per subject in a new folder outside `library/cards/`. Use `.local/drafts/` in the game project. Keep the original files unchanged for review.
3. Check the folder from the directory containing `library/` and `tools/`.
4. Review the claims and citations before moving anything into the game. The validator reads files locally and never publishes them.

## Run a check

The game project supplies Ajv after installing its dependencies. The standalone ZIP bundles the checker and its dependencies. Extract it first and use Node.js 24 or newer. All checks work offline.

```sh
node tools/check-cards.mjs
node tools/check-cards.mjs .local/drafts
node tools/check-cards.mjs .local/drafts/weed.example-name.json
```

Use the last example with your actual filename. The same directory check in the game project is `npm run cards:check -- .local/drafts`. Check the whole batch when new cards refer to one another. A single-file check knows only that draft and the current references.

The command exits with code 1 and names the file or field on a failed check. It checks the schema, file names, duplicate keys and IDs, dates, status, URLs, references, units through field names, ranges and trial counts. It cannot assess a paper, confirm a link is live, interpret a sentence or determine whether a sample applies in a player's garden.

## Pick a template

Every blank is valid JSON with deliberately unfinished placeholders. Fill all `TODO` entries, dates, URLs and `replace-me` IDs before checking. Remove unsupported optional claims and their references.

| Subject | Blank | Worked examples | What to look for |
|---|---|---|---|
| Crop or cultivar | [Plant](templates/plant.json) | [Cherry Belle radish](cards/plant.cherry-belle.json), [Italian Roma Bush tomato](cards/plant.italian-roma-bush.json) and [Garden Zinnia](cards/plant.garden-zinnia.json) | Sowing vs transplant timing, seed depth, final spacing, light, water, growth habit, pruning, residues and interactions |
| Garden pest | [Pest](templates/pest.json) | [Aphids](cards/pest.aphids.json) | Insect features, injury, host limits, differentials and natural enemies |
| Plant disease | [Disease](templates/disease.json) | [Early blight of tomato](cards/disease.early-blight.json) | Position and appearance of symptoms, similar conditions and uncertainty |
| Volunteer or unwanted plant | [Weed](templates/weed.json) | [Common chickweed](cards/weed.common-chickweed.json) | Life cycle, identification, competition for resources and possible benefits |

An ID is permanent. `plant.cherry-belle` identifies the cultivar. A packet, a living plant, a recorded observation and a commercial offer have their own identities elsewhere. A new guide entry adds reference information only. It cannot set a price, spawn an organism, alter yesterday's journal or change a growth rule.

For examples without a matching game item, see [sweet basil](cards/plant.sweet-basil.json), [tomato hornworm](cards/pest.tomato-hornworm.json) and [powdery mildew of zinnia](cards/disease.powdery-mildew.json). The field guide lists weed cards under **Plants → Volunteers & weeds**. Keep the original card kind and ID for compatibility. Volunteers of an existing crop still use the crop’s plant card.

## How a claim works

In [Cherry Belle](cards/plant.cherry-belle.json), `plant.spacingCm` points to the local `spacing` claim. Its `source` resolves to the [seed supplier's planting details](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds). The claim distinguishes the distance between sown seeds from the distance between plants after thinning. Two inches after thinning becomes `5.08` cm, stored as equal lower and upper bounds. A separate `impact` claim cites the [Minnesota extension guide](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes) for the qualitative effect of crowding. The magnitude of any penalty remains unknown.

Each file follows [the JSON Schema](card.schema.json). [TypeScript types](card.d.ts) document the same layout for UI code. Older v2 plants may omit `catalog`. Other sections are required. Optional values use `null` for an unknown scalar or `[]` for no documented entries. List consequential gaps in `unknowns`. An empty list of regions says nothing about where the organism can live.

- Use `version: 2` for the format. A new ID starts at `revision: 1`. To update an existing card, submit the complete record with its original ID and increment its latest published revision by one. Use `status: "draft"` for submissions.
- Use lowercase IDs of the form `kind.short-name` and name the file `kind.short-name.json`. Within each card, use short lowercase IDs with hyphens for sources and claims. Local IDs can be reused in another card.
- Keep a claim under 281 characters, in plain text. Supply one `source` ID, an exact `locator` such as a section or table row and a `scope` indicating the crop, place, population and relevant limitations. Use separate claims to preserve conflicting evidence.
- Source records need `kind`, title, publisher, a direct public HTTPS URL and the actual access date in `YYYY-MM-DD`. Choose `packet` for a vendor listing or its glossary, `extension` for extension guidance, `seed-library` for a seed conservation group’s guide, `agency` for public data or `research` for a primary study. Keep links in the source records. Both devices list the sources, claims, scope and locators under **Field guide → References**.
- Include `identification` and `observation` claims on every card. Pests, diseases and weeds also need `lookalike` and `impact`. Keep what the player can see separate from explanations of what could cause it.

### Packet labels and pollination

Use [Sun Gold](cards/plant.sun-gold.json), [Parris Island Cos](cards/plant.parris-island-cos.json) and [Toy Choy](cards/plant.toy-choy.json) as examples. The new comparison varieties appear only in the guide. The shelves follow crop names familiar from [Botanical Interests](https://www.botanicalinterests.com/collections/lettuce) and separate breeding labels like the [Johnny’s vegetable catalog](https://www.johnnyseeds.com/vegetables/).

Include `plant.catalog` on new submissions. Older v2 entries without it stay readable under Other plants. Supply all keys inside it.

| Field | What to record |
|---|---|
| `section` | One shelf ID from `roots`, `tomatoes`, `lettuce`, `asian` (Asian leafy greens), `greens` (other leafy greens), `squash`, `corn`, `herbs`, `flowers` or `plant` (other). |
| `type` | A short `identification` claim such as “Indeterminate · Pole”, “Romaine · Cos” or “Summer squash”. Use `habit` for the full growth description. |
| `breeding` | An `identification` claim for open-pollinated, hybrid or F1 hybrid only with packet support. [Botanical Interests explains its own packet convention](https://www.botanicalinterests.com/blogs/learn/garden-glossary). Check the named variety as well. Never apply that convention to another supplier. |
| `heirloom` | A separate `identification` claim for heritage if documented. Open pollination alone cannot establish it. |
| `engineering` | An `identification` claim for the supplier’s GE or non-GMO label. A hybrid label does not determine this. |
| `pollination` | A `pollination` claim on pollen movement, flower structure or compatible plants. Distinguish same-season effects on the harvested crop from traits seen only in the next generation. |
| `seedHarvest` | A `harvest` claim for maturity cues and seed collection. A crop may reach eating size long before its seed matures. |

Every field except `section` holds a local claim ID or `null`. Keep a missing label unknown. Cite the exact supplier, species or cultivar in scope. A supplier’s statement describes its listing and cannot certify a player’s seed lot. Multiple claims can explain the inheritance of a trait or uncertainty in pollination. No field automatically adds a product or a genetics rule.

#### Updating a v1 draft

Start with a copy of the matching v2 blank. Transfer its existing evidence, context, links and measurements, retain the original ID and check the current reference revision. For plants, add `seedbed`, `thinning`, `successionDays` and `responses`. For all other kinds add `recheck` and `prevention`. Weeds also have `seedBank`. Leave new facts unknown until verified. The checker rejects mixed versions. This is a change to reference files only. Player saves have a separate format.

### Region, climate and soil

A context entry names a local claim ID. The claim carries the supporting evidence and its geographic limits. Match each independently.

| Field | Allowed evidence |
|---|---|
| `context.regions` | Each `{ "id": "orlando", "claim": "florida" }` refers to a `region` claim. Current homes are `orlando` in central Florida and `columbus` in central Ohio. Keep locality in the text and scope. A general national guide does not establish local dates or occurrence. |
| `context.climate` | A `climate` claim about season, frost, heat or wetness. State whether a temperature refers to air or soil. |
| `context.soil.textures` | A list of texture IDs and `soil` or `water` claims. The schema allows twelve texture classes. A soil texture alone does not establish pH, fertility, drainage or moisture. |
| `context.soil.ph` | Inclusive numeric range from 0 to 14 with a `soil` claim. |
| `context.soil.drainage`, `fertility` and `organicMatter` | Separate `soil` claims for documented effects. Leave unmeasured values unknown. |

### Fields for each subject

All nonnumeric fields below point to local claim IDs. The validator checks topic matches.

| Section | Field → claim topic |
|---|---|
| `plant` | `habit` → `growth`. `light`, `water`, `propagation`, `pruning` and `residue` each use their own topic. |
| `pest` | `feeding` → `impact`. `naturalEnemies` → `interaction`. |
| `disease` | `affectedPart` → `observation`. `consequence` → `impact`. |
| `weed` | `lifeCycle` and `seedBank` → `growth`. `competition` → `impact`. `wildlife` → `interaction`. |
| `pest`, `disease`, `weed` | `recheck` → `scouting`. Give one observation to compare on a later visit. `prevention` → `prevention`. Describe a supported way to reduce harm. Keep disease notes observational and preventive. |

Every range uses `{ "min": 5.08, "max": 5.08, "claim": "spacing" }` with values appropriate to its field. Record the units from the source in the claim. Store metric lengths in the structured fields. Use inclusive bounds and avoid unsupported precision.

| Plant field | Meaning | Topic |
|---|---|---|
| `spacingCm` | Final center-to-center spacing along the row, in cm | `spacing` |
| `rowSpacingCm` | Distance between rows, in cm | `spacing` |
| `seedSpacingCm` | Spacing between sowing spots before thinning, in cm | `spacing` |
| `seedsPerSpot` | Whole seeds at each spot when a group size is specified | `spacing` |
| `seedDepthCm` | Sowing depth in cm, with 0 reserved for documented surface sowing | `propagation` |
| `seedbed.germinationDays` | Whole days to the first root, only where this endpoint is documented separately | `germination` |
| `emergenceDays` | Whole calendar days from sowing until visible emergence | `growth` |
| `thinning.heightCm` | Height of a seedling when thinning is appropriate. Include a visible cue as well. | `thinning` |
| `thinning.keepPerSpot` | Whole seedlings retained at a sowing spot after thinning. Leave unknown when the source only specifies distance. | `thinning` |
| `successionDays` | Whole days between batches of the same crop. Preserve the applicable season and place in the claim. | `propagation` |
| `maturity` | Calendar days, with an extra `from` key of `sowing` or `transplant` | `harvest` |

### How to read a packet

The [Italian Roma Bush packet](https://www.botanicalinterests.com/products/italian-roma-bush-tomato-seeds) describes three seeds at each spot. At 2 inches tall, keep one. The distance to the next group is 24 inches. The [Cherry Belle packet](https://www.botanicalinterests.com/products/cherry-belle-radish-seeds) gives distances along a row and a 1-inch thinning height. Its group counts stay `null`. It also gives a 1–2 week interval for successive spring sowings. In an occupied bed, check remaining space and the local season before suggesting a later sowing.

`thinning.cue` and `thinning.method` each point to a `thinning` claim. A cue may be a true-leaf stage or a height. Keep the technique separate so it can have a different source, such as [UF/IFAS guidance on trimming seedlings at ground level](https://blogs.ifas.ufl.edu/escambiaco/2014/09/30/thinning-vegetable-seedlings-2/). Record a height only if the source gives one. A suggested count of seeds per spot carries no implied probability of success.

`seedbed.seedQuality` points to a `germination` claim about seed age, storage or vigor. Actual packet lot numbers, storage history, test dates and results belong in inventory or observation records. `seedbed.moisture` points to a `water` claim about water and aeration around the seed. [Oregon State Extension](https://extension.oregonstate.edu/catalog/em-9900-reproductive-plant-parts) describes how a root can appear before the shoot emerges. When the source uses the same interval for germination and visible emergence without distinguishing the two, preserve the explicit emergence label, leave root timing unknown and explain the ambiguity.

For a documented lower **soil** temperature for outdoor sowing, use a `propagation` claim. Preserve the difference between `above` and `at-least`. This example comes from the Roma packet.

```json
{ "value": 60, "comparison": "at-least", "claim": "outside" }
```

Place that object in `seedbed.directSowSoilF`. Keep outdoor air, indoor tray conditions, optimum ranges and injury thresholds in separate claims with their own scope. Leave the field `null` when a source gives only those other temperatures. A recommendation does not establish a lethal temperature.

### What changes with growth stage?

Each `plant.responses` entry connects one stage and factor to an existing claim. For example, the tomato card records the connection between [prolonged heat and blossom loss](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/how-excessive-heat-affects-the-vegetable-garden) as follows.

```json
{ "stage": "flowering", "factor": "heat", "claim": "heat" }
```

Use `sowing`, `germination`, `emergence`, `seedling`, `transplant`, `vegetative`, `flowering`, `fruiting`, `harvest` or `postharvest`. Mention the relevant stage and effect in plain language. Keep multiple sources separate where conditions differ. The index carries no gameplay multipliers.

| Factor | Accepted claim topic |
|---|---|
| `cold`, `heat` | `climate` |
| `water`, `light`, `pollination`, `residue` | Their own topic |
| `crowding` | `impact` or `spacing` |
| `roots` | `soil`, `growth` or `propagation` |
| `canopy` | `light`, `growth` or `pruning` |
| `nutrition` | `soil` |
| `quality` | `harvest` or `impact` |
| `acclimation` | `propagation` |
| `rotation` | `prevention` |
| `mulch` | `soil`, `water` or `prevention` |

When considering a second crop, distinguish root space from soil preparation depth, shade from horizontal spacing, and residue decomposition from immediately available nutrients. Keep the previous crop, soil test, moisture reading, forecast and actual observations in the garden history. A card describes how to interpret them.

### Connections between cards

For each link, use the destination's full ID and a claim ID from the card making the link. For example, [aphids](cards/pest.aphids.json) link to [the tomato](cards/plant.italian-roma-bush.json) through a [host list](https://ipm.ucanr.edu/home-and-landscape/aphids/).

```json
{ "relation": "affects", "target": "plant.italian-roma-bush", "claim": "tomato" }
```

Choose `affects` from a pest or disease to a plant or weed, `intercrop` between crops, `competes` between crops or weeds, `preys-on` between pest cards, `benefits` for a documented favorable effect or `resembles` for a visual comparison. Use an `interaction` or `impact` claim for an ecological link and a `lookalike` claim for resemblance. Record a relationship once and look up incoming links when displaying a host. A general crop association leaves cultivar-specific susceptibility unknown. Keep a missing target in the review notes until its card exists.

### Study outcomes

Use `trials: []` unless a primary study reports the counts for a plant outcome. Each trial points to its own `trial` claim from a `research` source. Include all fields below.

| Field | Required content |
|---|---|
| `endpoint` | One of `germination`, `emergence`, `establishment`, `rooting` or `transplant-survival` |
| `population` | Species, cultivar, seed lot or plant material and stage |
| `setting` | Region, season, climate, substrate and relevant growing conditions |
| `intervention` | What the study compared and which group this row describes |
| `days` | Positive whole days of follow-up. State the starting event in the claim. |
| `successes` and `sampleSize` | Observed count meeting the endpoint and total assessed in that group. Keep separate rows for separate treatment groups. |
| `uncertainty` | Reported interval if available, limitations and missing context |
| `claim` | Local ID of the study finding with an exact locator |

A reviewer can calculate `100 × successes / sampleSize` for the stated observation period. Keep rounded percentages without denominators out of the counts. A rooting observation cannot establish transplant survival. All starter cards intentionally leave `trials` empty.

## Before publishing

1. Read the source at every locator. Verify the identity, scope, dates, numbers and unit conversions. Check alternatives and evidence that could change the conclusion. Remove claims that overstate the study or imply certain diagnosis.
2. Check the staged batch. Inspect any changes to previously published IDs. Keep the original references or use version control for rollback.
3. After editorial approval, change each accepted file's status to `reference` and copy only those records into `library/cards/`. Only that folder belongs in the game. The status identifies the publication channel. It does not certify professional review.
4. Run `node tools/check-cards.mjs` again. In the game project run `npm test` and `npm run build`. Verify the field guide in each relevant garden. Check that new cards are readable and existing records still explain what happened.
