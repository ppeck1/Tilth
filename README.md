<div align="center">

# Tilth: The Garden We Keep

*A living garden simulator.*

**[Download v0.19.0](https://github.com/ppeck1/Tilth/archive/refs/tags/v0.19.0.zip)** · [Start playing](#start-playing) · [Player guide](#player-guide) · [Under the hood](#under-the-hood)

![A rainy July morning in the practice garden, with the gardener between six numbered plots, the shed and the house](docs/screenshots/yard.png)

</div>

In the Living Garden demo, a zinnia you never planted has turned up in Plot 6. Before you pull it, see if you can trace it back to the parent flower.

For a shorter visit, choose **Visit Demo** and open **Plot 5**. Harvest a radish and compare what you picked with what you can sell. Your saved garden waits for you while you experiment.

[Play in the browser](https://ppeck.me/games/tilth/play/) · [Open the garden wiki](https://ppeck.me/games/tilth/wiki/) · [See how the game weighs a harvest](https://github.com/ppeck1/Tilth/blob/main/src/core/harvest.ts)

**Tilth** is a single-player browser game about keeping a garden over many seasons. Choose a patch of soil in Columbus, Ohio or Orlando, Florida. Set each seed's depth, decide which seedlings to keep, and come back after winter to see what carried over. Your garden waits for you. Time moves only when you choose **End day**.

## Start playing

You'll need [Node.js 24 or newer](https://nodejs.org/) and a modern browser. The first setup downloads dependencies. There's no game account or server to sign up for.

**Windows** · [Download the ZIP](https://github.com/ppeck1/Tilth/archive/refs/tags/v0.19.0.zip), extract it, then double-click **Play Tilth.cmd**. Keep the terminal open while you play.

**macOS, Linux or Windows terminal** · Open a terminal in the extracted folder and run

```sh
npm ci
npm run build
npm start
```

Open **[http://127.0.0.1:5176](http://127.0.0.1:5176/)** on that computer. On later visits, just run `npm start`. Use the same browser profile and address to find your garden.

### Your first harvest

Choose **Continue → Visit Demo → 5 · Harvest a radish → Harvest**. Hold the yellow line where the leaves meet the root, drag **up** along the arrow, then release. Walk into the **House** and check the **Basket**.

<p align="center">
  <img src="docs/screenshots/map.png" width="46%" alt="Practice garden menu with six choices. Harvest a radish is in the bottom left.">
  <img src="docs/screenshots/harvest.png" width="40%" alt="Cherry Belle radish with a yellow grip at the soil line and an arrow pointing up.">
</p>

The practice garden is yours to experiment with. **Garden menu → Restart demo** resets it. **Leave demo** returns to the title screen. Demo changes stay separate from your saved gardens.

## Player guide

Pick a question to open it. If you get lost, return to the yard and select the number on the plot you want to work in.

<details>
<summary><strong>🌱 How do I plant my first row and get it through the week?</strong></summary>

### Start small

1. Choose **New Garden**. Keep the standard gardener or open **Customize** to change your hat, overalls and colors. Choose a region and soil. Leave **Living Garden** selected and choose **Step outside**.
2. Open **Beds**, place an **In-ground** bed and select **Place bed → Free radish packet → Sow here**.
3. Pick a spot in the grid. For the first Cherry Belle, try **½ inch** deep and **one seed**. The cutaway shows where the seed sits. Zoom into a square for finer placement.
4. Choose **Sow & continue** to plant another hole. The packet suggests sowing an inch apart and thinning to two inches. **Sow & finish** plants the final hole. **Done** leaves the suggested spot empty.
5. Later, select the same numbered plot and choose **Add planting** to fill a gap.

<p align="center"><img src="docs/screenshots/sow.png" width="740" alt="Plot 1 with square B2 selected, a half-inch seed depth cutaway, one seed per hole and the two repeat sowing controls."></p>

### Water where you planted

Choose **Watering can**. Hold and drag over the planted squares. Linger to soak a spot, then select **Finish watering**. Too much water can leave roots sitting in saturated soil. If you'd like help, choose **Watering plan → Assisted watering → Save routine**. A manual pour skips the routine for that entire plot that day.

<p align="center">
  <img src="docs/screenshots/can.png" width="49%" alt="The watered square B2 is darker around the seed and the can is partly full.">
  <img src="docs/screenshots/weather.png" width="35%" alt="Garden phone showing simulated high and low temperatures and expected rain for seven days.">
</p>

Check **Phone → Weather**, then close the phone with **×**. Choose **End day → Until needed** in the yard to advance to the next decision. Read the reason when time stops. If several seedlings crowded together, open **Thin seedlings** and slide across just the stems you want to cut. Every stem you cross counts.

</details>

<details>
<summary><strong>✂️ What can I try with the other five demo plots?</strong></summary>

| Plot | Try this | Watch for |
| --- | --- | --- |
| 1 · Seedlings | Snip one stem, then try a wider sweep. | Which sprouts survived your cut? |
| 2 · Zinnias | Mark a faded head with a ribbon. Bag one for seed and snip another. | Which heads dry for seed, and where do new flowers appear? |
| 3 · Bare soil | Pull the fork across the strips to till. | Check the soil's recovery after disturbance. |
| 4 · Roma | Choose **Pick fruit** and slide the snips through the stem above the red tomatoes. | The green cluster stays on the plant. Try **Side shoots** to root a cutting. |
| 6 · Volunteer | Inspect the self-sown plant and find its parent. | Decide whether it's worth the space. |

<p align="center">
  <img src="docs/screenshots/flowers.png" width="44%" alt="Faded zinnias with Look, Snip, Ribbon and Bag tools and individually numbered flower heads.">
  <img src="docs/screenshots/tomatoes.png" width="44%" alt="Ripe red and unripe green tomatoes with the cutting direction marked over the red cluster.">
</p>

Use **Garden menu → Demo map** to choose another experiment. You can also borrow a summer squash for a short hand-pollination trial in an empty plot.

</details>

<details>
<summary><strong>🏡 Where do I find seeds, tools, the store and my harvest?</strong></summary>

<p align="center"><img src="docs/screenshots/house.png" width="680" alt="House interior with the wardrobe, harvest basket, computer and door to the yard labeled."></p>

| I want to… | Go here |
| --- | --- |
| Create a new bed | **Beds** in the yard |
| Work in an existing bed | Select its **number** in the yard. **Tend** lists all plots. |
| Find seed packets, tools or indoor starts | **Shed** |
| Order seed or tomato starts | **House → Computer → Nursery** |
| Buy a water meter, irrigation equipment or amendments | **House → Computer → Hardware store** |
| See what I have left | **House → Basket** |
| Sell produce, saved seed or homegrown starts | **House → Computer → Farm stand** |
| Read planting and pest guidance | **Phone → Guide** |

<p align="center">
  <img src="docs/screenshots/tray.png" width="39%" alt="Shed seed tray with four ages of tomato starts and a root view of the selected pot.">
  <img src="docs/screenshots/computer.png" width="56%" alt="Computer desktop with Nursery, Hardware store, Farm stand, Email and Field guide.">
</p>

In the shed, select a pot in **Seed tray** to inspect its roots and prepare it for outdoor conditions. On the computer, **Email** keeps order receipts. Use the upper-right **×** to put away either device before working outside.

**Controls** · Click or tap the lawn to walk. On a keyboard, move with the arrow keys or **W A S D** and press **E** near an object. Drag with a mouse or finger for hands-on work.

</details>

<details>
<summary><strong>📖 Why did one planting do better than the other?</strong></summary>

Try two rows from the same packet. Sow them on the same morning at the same depth. Thin only one row. Use **Log plot** to record the whole bed, then open **Phone → Plots → Compare sowings**. Compare the time to harvest, empty spaces and usable weight.

<p align="center">
  <img src="docs/screenshots/phone.png" width="35%" alt="Phone plot records with planting date, position, depth, emergence date and controls for comparing sowings.">
  <img src="docs/screenshots/basket.png" width="59%" alt="Harvest basket showing a woody radish, its picked and usable weights and its farm stand offer.">
</p>

- **Pale leaves?** Check water and request a soil test before adding anything. A live sensor shows moisture and temperature. A lab report records a sample taken on a particular day.
- **Fewer grams than you picked?** A woody radish or soft tomato can have less usable food. The basket holds unsold produce. **Harvest history** still remembers a sale.
- **Same plot next spring?** Earlier crops, old roots and amendments affect what remains. The bed's slow reserves can run out. A plant that recovers can still finish small.

For the model behind these observations, see [soil resilience and crop size](docs/SOIL_RESILIENCE.md). The in-game **Guide → References** lists horticultural sources. Simulated outcomes and nutrient points cannot predict a real harvest or determine a fertilizer dose.

</details>

<details>
<summary><strong>💾 How do I save, play offline or move to a different computer?</strong></summary>

Home gardens save automatically in your browser. Choose **Continue Garden** to resume. There is no cloud sync.

- **Keep a backup** with **Garden menu → Download save**. Your `.garden` file includes your journal. Keep it private and back it up before clearing browser data.
- **Move a garden** with **Load Garden → Import file → Open as a new garden**. Check the latest planting record before retiring your old copy.
- **Keep the game available offline** with **Settings → Offline play → Keep offline** on the production build. Return to the same address. The offline files and garden saves are stored separately.
- **Try the new soil model** in a v0.18 home with **Garden menu → Try soil resilience**. It opens an upgraded copy and keeps the original.

If a garden seems missing, first check the browser profile, address and port. `localhost` and `127.0.0.1` have separate storage.

</details>

## Under the hood

<details>
<summary><strong>Architecture · From a mouse stroke to a saved season</strong></summary>

The yard draws the world. The simulation decides what happened. A radish harvest illustrates the boundary.

| Step | Where to look | Responsibility |
| --- | --- | --- |
| 1 · Aim | [Phaser yard](src/world/yard.ts) · [hand tools](src/ui/hands.ts) · [strokes](src/core/stroke.ts) | Interpret movement and test the path against the plant. |
| 2 · Act | [UI dispatch](src/main.ts) · [engine](src/core/engine.ts) | Validate a command against the current garden and record its identity. |
| 3 · Weigh | [crop response](src/core/cropResponse.ts) · [harvest](src/core/harvest.ts) | Combine the plant's growing history, quality and stable size draw. |
| 4 · Remember | [basket](src/ui/basket.ts) · [sales](src/core/sales.ts) · [season review](src/core/seasonMemory.ts) | Keep the pick and later sale connected in the same history. |
| 5 · Restore | [IndexedDB slots](src/storage/slots.ts) · [backup codec](src/storage/codec.ts) | Check revisions, retain recovery points and validate imported histories by replay. |

**Time is explicit.** [Garden time](src/core/advance.ts) advances one simulated day at a time. [Weather](src/core/weather.ts), [soil water](src/core/hydrology.ts), [nutrition](src/core/plantNutrition.ts) and [field growth](src/core/field.ts) determine what changed. The UI can pause at a decision without running a separate growth model.

Read the [architecture guide](docs/ARCHITECTURE.md), [field model](docs/FIELD_MODEL.md) and [variable matrix](docs/VARIABLE_MATRIX.md) for implementation details.

</details>

<details>
<summary><strong>Development · Run, test and extend Tilth</strong></summary>

```sh
git clone https://github.com/ppeck1/Tilth.git
cd Tilth
npm ci
npm run dev
```

The development server and production preview share port 5176. Stop one before starting the other.

| Command | What it checks |
| --- | --- |
| `npm test` | Node's test suite for the simulation, persistence and related rules |
| `npm run build` | Card validation, TypeScript and production assets in `dist/` |
| `npm run format:check` | Source and test formatting |
| `npm run smoke` | Browser walkthroughs with Chrome installed and Tilth already running on port 5176 |
| `node tests/practice.mjs` | Just the practice garden walkthrough against the running game |
| `npm run smoke:offline` | Offline startup and recovery after a production build, with Chrome and Edge installed |
| `node tools/season-audit/run.mjs --fresh` | Current three-year scenarios using synthetic gardens, with results under `.local/season-audit19/` |

**Adding a guide card?** Start in the [card library](library/README.md). Draft a plant, pest or disease from a [template](library/templates/), then run `npm run cards:check -- .local/drafts`. Review the sources separately. A guide entry can describe a plant without making it a playable crop.

**Working on navigation?** Start with the [practice map](src/ui/practice.ts) and [plot actions](src/ui/tending.ts). Check whether a first-time player can harvest, find the basket and return to the same plot without coaching. Keep the phone and computer focused on information, orders and records.

</details>

<details>
<summary><strong>Simulation results · What changed in v0.19?</strong></summary>

The three-year audit ran 129 scripted gardens across several experiments. The rows below use different subsets. Each unamended comparison used the same 24 gardens in both versions.

| Observation | v0.18 | v0.19 |
| --- | ---: | ---: |
| Third-year radishes harvested without amendments | 0 / 384 | 211 / 384 |
| Third-year radishes harvested after responding to pale leaves | 384 / 384 | 384 / 384 |
| Same-morning stops across the 48 matched gardens | 209 | 147 |

The new size model also increased farm stand proceeds at unchanged prices. These runs check game behavior. Real yields and player enjoyment need separate evidence.

[Full three-year comparison](docs/THREE_YEARS_V19.md) · [Horticulture review](docs/HORTICULTURE_REVIEW.md) · [Trial design](tools/season-audit/README.md)

The public checkout supports the **--fresh** run. Historical comparisons and archive recovery probes depend on previous local trial exports.

</details>

---

Built with [TypeScript](https://www.typescriptlang.org/), [Phaser](https://phaser.io/) and [Vite](https://vite.dev/). The game bundles its art and fonts locally. [Third-party notices](public/licenses/)
