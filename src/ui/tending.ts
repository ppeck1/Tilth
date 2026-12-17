import { fruitNote } from '../core/trusses.ts'
import {
  canWater,
  canTicks,
  irrigation,
  equipment,
  shootReading,
  hasMeter,
  balance,
  routineLabel,
  dayPlan,
  stageName,
  targetDays,
  plantsIn,
  plantLabel,
  thinnable,
  seedbedTemperature,
  mm,
  tonight,
  isTomato,
  isRadish,
  isZinnia,
  readyToCollect,
  needsSpacing,
  spacingFor,
  vaseFlowers,
  maxPicks,
  spent,
  canPrune,
  MAX_PLANTS,
  canClaimSeeds,
  dateLabel,
  gardenYear,
  productFor,
  type Garden,
  type Lot,
  groundCover,
  HAND_WATER_MM,
} from '../core/index.ts'
import { station } from './workbench.ts'
import { shed } from './shed.ts'
import { visibleStage, plantUpdate, planText, visibleJournal } from './observations.ts'
import { timePanel, routinePanel, type Advance, type TimeLinks } from './time.ts'
import { depthCaption, stockHint } from './plantingNotes.ts'
import { soilRecord, clearPlant } from './husbandry.ts'
import { indoorTray } from './indoorTray.ts'
import { thinning, prune, harvestByHand, pullWeeds } from './directCare.ts'
import { wholePlant } from './wholePlant.ts'
import { harvestCue, seedChoice } from './seedChoice.ts'
import { placement, bedMap, inSquare, type Continuation } from './bedmap.ts'
import { house, customize } from './home.ts'
import { basket } from './basket.ts'
import { phone } from './phone.ts'
import { magnify } from './guide.ts'
import { show, close, button, when, safe, type Actions, type Play } from './controls.ts'
import { plotLogBar } from './memory.ts'
import { squashPanel, squashSummary } from './squash.ts'
import { handTime, readTime, bindTiming } from './daylight.ts'
import { formLabel, inspectPacket, nursery } from './nursery.ts'
import { showPlanner } from './planner.ts'
import { zinniaPanel } from './zinnia.ts'
import { wateringCan, plotSign } from './wateringCan.ts'

function units(lot: Lot) {
  const p = productFor(lot.productId)
  const source =
    lot.source === 'saved'
      ? 'Saved seed'
      : lot.source === 'community'
        ? 'Swap box'
        : lot.source === 'cutting'
          ? 'Rooted sucker'
          : lot.source === 'tray'
            ? 'Indoor tray'
            : 'Nursery'
  const label = lot.label
    ? ' · ' +
      safe(lot.label) +
      ' · ' +
      dateLabel(lot.receivedDay) +
      ' · Year ' +
      gardenYear(lot.receivedDay)
    : ''
  return `${lot.remaining} ${p.form}${lot.remaining === 1 ? '' : 's'} · ${source}${label}`
}

export function tending(g: Garden, play: Play, advance: Advance) {
  const links: TimeLinks = {
    bed: (next, index, id) => tending(next, play, advance).bed(index, id),
    calendar: (next) => tending(next, play, advance).dashboard(),
    drawer: (next) => tending(next, play, advance).drawer(),
  }
  function inside() {
    house(
      () => nursery(g, play, (next) => tending(next, play, advance).inside()),
      g.look,
      () =>
        customize(
          (look) => play({ type: 'outfit', look }, (next) => tending(next, play, advance).inside()),
          g.look,
          inside,
        ),
      vaseFlowers(g),
      basket(g, inside),
    )
  }
  function tray() {
    indoorTray(
      g,
      play,
      (next) => tending(next, play, advance).drawer(),
      (next) => tending(next, play, advance).seeds(),
    )
  }
  const guide = (_back: () => void, card?: string) => phone(g, play, 'guide', 0, undefined, card)
  function dashboard(tab?: 'water' | 'plots', index = 0, id?: string) {
    phone(g, play, tab, index, id)
  }
  function lens(index: number, id: string, square?: string) {
    magnify(
      g,
      play,
      index,
      id,
      (next) => tending(next, play, advance).bed(index, id, square),
      (current, _back, card) => phone(current, play, 'guide', index, id, card),
    )
  }
  const inStock = g.lots.filter((l) => l.remaining)
  const claim = canClaimSeeds(g)
  const common: Actions = {
    claim: () => play({ type: 'claimSeeds' }, (next) => tending(next, play, advance).seeds()),
    shop: inside,
    tray,
    meter: () => dashboard('water'),
    plan,
    plots,
    drawer,
  }
  function plan() {
    const section = show('Plan a bed', '<div class="planner-root"></div>', {}, 'wide', 'shovel')
    showPlanner(section.firstElementChild as HTMLElement, g, (action) =>
      play(action, (next) => tending(next, play, advance).bed(next.beds.length - 1)),
    )
  }
  function drawer() {
    shed(g, {
      seeds,
      tools: () => bench('tools'),
      tray,
      orders: () => bench('orders'),
    })
  }
  function bench(what: 'tools' | 'orders') {
    station(g, what, play, {
      room: drawer,
      house: inside,
      plan,
      plants: () => plots(),
      lens: chooseLens,
      meter: () => dashboard('water'),
      soil: (i) => soilRecord(g, i, play, (next) => tending(next, play, advance).bed(i), guide),
      reopen: (next, station) => tending(next, play, advance).bench(station),
    })
  }
  function seeds() {
    const actions = { ...common }
    const rows = inStock.map((lot, i) => {
      const p = productFor(lot.productId)
      actions['inspect' + i] = () => inspectPacket(p, seeds, false, g, guide)
      actions['plant' + i] = () => plots(lot)
      const storage = g.lifelike && p.form === 'seed'
      if (storage)
        actions['storage' + i] = () =>
          play({ type: 'storeSeeds', lotId: lot.id }, (next) => tending(next, play, advance).seeds())
      return `<article><div><b>${p.name}</b> · ${formLabel(p)}<small>${units(lot)}</small><small>${stockHint(lot.productId)}</small>
      ${storage ? '<small>' + (lot.cool ? 'Cool &amp; dry' : 'On shelf') + ' · ' + (g.day - lot.receivedDay) + ' days in storage</small>' + button('storage' + i, lot.cool ? 'Return to shelf' : 'Keep cool & dry') : ''}</div>
        <div class="inline">${button('inspect' + i, 'Read')}${button('plant' + i, 'Plant', undefined, 'primary')}</div></article>`
    })
    const due = g.orders.filter((o) => o.status === 'pending')
    show(
      'Seeds & starts',
      `<h3>Seed drawer</h3>${g.lifelike && inStock.some((l) => productFor(l.productId).form === 'seed') ? '<small>Cool, dry storage slows aging. Older seeds may take longer to emerge or fail to sprout.</small>' : ''}${g.lots
        .filter((l) => l.drying)
        .map((l) => `<small>${l.drying} Roma seeds drying · Ready ${dateLabel(l.receivedDay)}</small>`)
        .join('')}
      ${rows.filter((_, i) => productFor(inStock[i].productId).form === 'seed').join('') || '<p>Your drawer is empty.</p>'}
      <h3 class="shed-label">Porch starts</h3>
      ${rows.filter((_, i) => productFor(inStock[i].productId).form === 'start').join('') || '<p>No starts waiting.</p>'}
      ${due.map((o) => `<small>${o.quantity} × ${productFor(o.productId).name} · arriving ${dateLabel(o.dueDay)}</small>`).join('')}
      <footer>${button('room', 'Back to shed')}${button('shop', 'House', 'house')}${g.trays?.length || inStock.some((l) => l.productId === 'italian-roma-bush-seed') ? button('tray', 'Indoor tray', 'sprout') : ''}${claim ? button('claim', 'Free radish packet', 'seeds', 'primary') : ''}</footer>
      `,
      { ...actions, room: drawer },
      'wide',
      'seeds',
    )
  }
  function chooseLens() {
    const actions = { ...common }
    const rows = g.beds.flatMap((b, i) =>
      plantsIn(b).map((p, j) => {
        const key = 'lens' + i + (j ? '-' + j : '')
        actions[key] = () => lens(i, p.id)
        return (
          '<article>' +
          button(key, `Plot ${i + 1} · ${productFor(p.productId).name} · ${plantLabel(p)}`, 'lens') +
          '</article>'
        )
      }),
    )
    show(
      'Inspect a plant',
      rows.join('') || '<p>Plant a seed or a start to use your magnifier.</p>',
      actions,
      '',
      'lens',
    )
  }
  function place(i: number, lot: Lot, back: () => void, square?: string) {
    // Each confirmation has a separate receipt and autosave. Keep only
    // the editor preferences in memory, and always read the committed lot.
    function edit(current: Garden, stock: Lot, done: () => void, session?: Continuation) {
      placement(
        current,
        i,
        stock,
        (spot, count, again, when, zoom) =>
          play(
            {
              type: 'plant',
              bedId: current.beds[i].id,
              lotId: stock.id,
              ...(when ? { when } : {}),
              spot,
              ...(productFor(stock.productId).form === 'seed' ? { count } : {}),
            },
            (next) => {
              const plants = next.beds[i].plants!
              const latest = plants.at(-count)!.id
              const finish = () => tending(next, play, advance).bed(i, latest, zoom)
              const remaining = next.lots.find((l) => l.id === stock.id)
              if (again && remaining?.remaining && plants.length < MAX_PLANTS) {
                edit(next, remaining, finish, again)
              } else finish()
            },
          ),
        done,
        session,
        square,
      )
    }
    edit(g, lot, back)
  }
  function plots(lot?: Lot) {
    if (!g.beds.length && !lot) return plan()
    const actions = { ...common }
    const rows = g.beds.map((b, i) => {
      const plants = plantsIn(b)
      const count = plants.length
      const ready = plants.filter(readyToCollect).length
      actions['bed' + i] = () => (lot ? place(i, lot, () => plots(lot)) : bed(i))
      return `<article><div><b>Plot ${i + 1}</b> · ${b.kind === 'native' ? 'In-ground' : 'Raised'}
        <small>${b.squash ? squashSummary(b.squash) : count === 1 ? productFor(plants[0].productId).name : count ? count + ' plants' : 'Empty'}${ready ? ' · ' + ready + ' ready' : ''}${b.mulch ? ' · Mulched' : ''}${b.watered ? ' · Watered' : ''}</small></div>
        ${button('bed' + i, lot ? 'Choose spot' : 'Tend', undefined, '', !!lot && (!!b.squash || count >= MAX_PLANTS))}</article>`
    })
    show(
      lot ? 'Choose a plot' : 'Garden beds',
      `${lot ? '<p>Add ' + productFor(lot.productId).name + ' to any bed with room. Choose an open spot between existing plants, then set depth and spacing.</p>' : ''}
      ${rows.join('') || '<p>Place a garden bed first. You can plant from the drawer there.</p>'}
      <footer>${button('plan', 'Plan a bed', 'shovel', 'primary')}</footer>`,
      actions,
      '',
      'sprout',
    )
  }
  function bed(i: number, id?: string, square?: string) {
    const b = g.beds[i]
    const plants = plantsIn(b)
    const local = plants.filter((p) => inSquare(p, square))
    const plant = local.find((p) => p.id === id) ?? local[0]
    const back = (next: Garden) => tending(next, play, advance).bed(i, plant?.id, square)
    const preview = dayPlan(g, b)
    const water = balance(g, preview)
    const available = g.flowers ? canTicks(g, 'tap', b) > 0 : canWater(b)
    const fixture = irrigation(b)
    const actions: Actions = {
      ...common,
      routine: () => routinePanel(g, play, i, back),
      meter: () => dashboard('water', i, plant?.id),
      history: () => dashboard('plots', i, plant?.id),
      soil: () => soilRecord(g, i, play, back, guide),
      water: () => {
        const timing = readTime(section, 'waterWhen')
        if (g.flowers) wateringCan(g, i, timing.when ?? 'morning', play, back, square, plant)
        else play({ type: 'water', bedId: b.id, ...timing }, back)
      },
      free: () => play({ type: 'claimSeeds' }, back),
    }
    let detail = `<h3>Ready to plant</h3><p>Choose a packet below. Plant on the map or set exact distances in inches. Check the cross section before covering the seed.</p>`
    if (b.squash)
      detail =
        '<h3>Pollination trial</h3><p>A loaned pot occupies this plot. Return it before planting.</p>'
    else if (square && !plant)
      detail =
        '<h3>No plants in this square</h3><p>Choose a packet below to plant here. Soil care affects the whole plot.</p>'
    if (plant) {
      const p = productFor(plant.productId)
      actions.inspect = () => inspectPacket(p, () => back(g), false, g, guide)
      actions.lens = () => lens(i, plant.id, square)
      if (isZinnia(plant) && plant.heads) actions.flowers = () => zinniaPanel(g, b, plant, play, back)
      actions.welcome = () => play({ type: 'welcome', bedId: b.id, plantingId: plant.id }, back)
      actions.clear = () => clearPlant(g, b, plant, play, back)
      actions.prune = () => prune(g, b, plant, play, back)
      actions.harvest = () => harvestByHand(g, b, plant, play, back)
      const done = spent(plant)
      const ready = plant.stage === 'ready' && !done
      const row = tonight(g, preview).find((r) => r.id === plant.id)!
      const stage = g.living
        ? visibleStage(g, plant)
        : plant.seasonal
          ? stageName(plant)
          : done
            ? 'Finished'
            : ready
              ? 'Ready for harvest'
              : plant.stage === 'sown'
                ? 'Just sown'
                : plant.stage === 'sprout'
                  ? 'First sprout'
                  : 'Growing'
      const percent = (x: number) => Math.round(100 * x) + '%'
      const remaining = targetDays(plant) - plant.progress
      const second = plant.seasonal && !!plant.picks && !done
      const progress = second
        ? remaining
          ? `${remaining} growth ${remaining === 1 ? 'day' : 'days'} until the next pick`
          : 'Second cluster ready'
        : `${plant.progress} of ${targetDays(plant)} growth days`
      const pruning = isTomato(plant) && !plant.picks && (plant.lower || plant.upper)
      const seed = p.form === 'seed'
      const closeZinnia =
        isZinnia(plant) &&
        !ready &&
        plant.stage !== 'sown' &&
        thinnable(b, plant).length < 2 &&
        needsSpacing(b, plant)
      const closeRadish =
        isRadish(plant) &&
        plant.stage !== 'sown' &&
        !ready &&
        row.nearby &&
        thinnable(b, plant).length < 2
      const status =
        plant.establishment === 'waiting'
          ? seed
            ? 'Awaiting germination'
            : 'Settling in'
          : plant.establishment
      detail = `<div class="plot-crop">${wholePlant(plant, 'clear', shootReading(g, plant))}<div><h3>${p.name.endsWith(p.crop) ? p.name : p.name + ' ' + p.crop}</h3>
       <p>${stage} · ${plant.volunteer ? 'Volunteer · emerged' : 'Planted'} ${dateLabel(plant.plantedDay)}</p>
       ${g.stewardship && plant.volunteer ? (plant.welcomed ? '<small>Kept in your garden book · You can still clear it.</small>' : !done ? button('welcome', 'Keep volunteer', 'sprout') + '<small>It will share space and water. You can still clear it.</small>' : '') : ''}
       <small>${depthCaption(p.id, plant.depthIn, plant.inferred)}From top left · ${plantLabel(plant)}</small></div></div>
       ${
         g.living
           ? `<div class="forecast">
       ${plantUpdate(g, plant) || (ready ? harvestCue(g, b, plant) : plant.stage === 'sown' ? 'No shoots above the soil yet.' : plant.wetStress ? 'The leaves look limp despite wet soil.' : plant.stressed ? 'The leaves look droopy.' : done ? 'No fruit remains on this plant.' : plant.picks ? 'The next cluster is ripening.' : closeRadish ? 'The leaves are growing together.' : isZinnia(plant) && plant.heads ? 'Buds are forming.' : pruning && canPrune(plant) ? 'Side shoots are growing at the leaf joints.' : 'New growth is visible.')}
       ${fruitNote(plant) ? '<small>' + fruitNote(plant) + '</small>' : ''}
       ${shootReading(g, plant)?.curled ? '<small>New leaves are curling. Inspect this shoot.</small>' : ''}
       ${closeZinnia ? `<small>Leaves may crowd together. Thin to one zinnia every ${spacingFor(p.id).spacingIn}″.</small>` : ''}
       ${b.mesh ? '<small>Under insect mesh</small>' : ''}</div>`
           : `${done || second ? '' : `<progress value="${plant.progress}" max="${targetDays(plant)}" aria-label="Growth"></progress>`}
       <small>${done ? 'Fruit finished' : progress} · ${status}${plant.seasonal ? ' · ' + (g.day - plant.plantedDay) + ' days elapsed' : ''}${isTomato(plant) ? ' · ' + (plant.picks - (plant.droppedPicks ?? 0)) + '/' + maxPicks(plant) + ' picks' + (plant.droppedPicks ? ' · ' + plant.droppedPicks + ' lost' : '') : ''}</small>
       <div class="forecast">${plant.stage === 'sown' ? `<small>Seedbed estimate · ${seedbedTemperature(g, b, plant.depthIn)}°F</small>` : ''}
       ${plant.quality ? `<strong>Root quality · ${plant.quality}</strong><small>${plant.quality.includes('small') ? 'Crowding, damage or poor nutrition can limit root size. ' : ''}${plant.quality.includes('woody') ? 'Heat or a late harvest toughened this root.' : ''}</small>` : ready && isRadish(plant) ? '<small>Full-sized root · Pick soon to avoid woodiness.</small>' : ''}
       ${ready || done ? '' : 'Tonight · '}${row.reason}
       ${closeRadish ? '<small>Another plant is within 2″. Thin one before the root fills out. Cutting at soil level leaves neighboring roots in place.</small>' : ''}
       ${row.loss ? '<strong> This plant will be lost.</strong>' : plant.establishment !== 'established' && plant.stressed ? `<small>${plant.stressed} of 3 dry days before loss</small>` : ''}
       ${plants.length > 1 ? `<small>Nearest ${mm(row.nearest)}″ · ${percent(row.shared)} root overlap · ${percent(row.shade)} shade</small>` : ''}</div>`
       }
       <div class="inline">${plant.heads ? button('flowers', 'Tend flowers', 'flower', 'primary') : ready && !plant.seedStage ? button('harvest', isTomato(plant) ? 'Pick fruit' : 'Harvest', 'sprout', 'primary') : ''}
       ${button('lens', 'Inspect plant', 'lens')}
       ${pruning && canPrune(plant) ? button('prune', 'Side shoots', 'sprout') : ''}
       ${seedChoice(g, b, plant, actions, play, back)}
       ${done || closeRadish || closeZinnia ? button('clear', done ? 'Clear plant' : closeRadish ? 'Thin this radish' : 'Thin this zinnia') : ''}</div>
       <details class="garden-extra plant-extra"><summary>Plant options</summary>
       <div class="inline">${button('inspect', 'Read packet', 'seeds')}${button('history', 'History', 'book')}
       ${!done && !closeRadish && !closeZinnia ? button('clear', 'Clear this plant') : ''}</div></details>`
    }
    const groups = local.filter((p) => p.holeId && thinnable(b, p)[0] === p && thinnable(b, p).length > 1)
    const group = groups.find((p) => p.holeId === plant?.holeId) ?? groups[0]
    if (group)
      actions.thin = () =>
        thinning(g, i, group.holeId === plant?.holeId && plant ? plant : group, play, (next, id) =>
          tending(next, play, advance).bed(i, id, square),
        )
    const rows = inStock.map((lot, index) => {
      actions['plant' + index] = () => place(i, lot, () => back(g), square)
      return `<article><div><b>${productFor(lot.productId).name}</b><small>${units(lot)}</small></div>
       ${button('plant' + index, productFor(lot.productId).form === 'seed' ? 'Sow here' : 'Transplant', undefined, 'primary', plants.length >= MAX_PLANTS)}</article>`
    })
    const trial = g.lifelike && !plants.length && !square
    actions['squash-trial'] = () => squashPanel(g, i, play, back)
    const full = plants.length >= MAX_PLANTS
    const cover = groundCover(b)
    if (cover !== 'bare') actions.weed = () => pullWeeds(g, b, cover, play, back)
    const latest = g.journal.at(-1)
    const stock = `<details class="tend-stock" ${plant ? '' : 'open'}>
    <summary data-do="add"><span>${full ? 'Plot full' : plant ? 'Add planting' : 'Seeds & starts'}</span><small>${plants.length} / ${MAX_PLANTS} in bed</small></summary>
    ${rows.join('') || '<p>No seeds or starts in the drawer.</p>'}
    <div class="inline">${claim ? button('free', 'Free radish packet', 'seeds', 'primary') : ''}${!rows.length ? button('shop', 'Enter house', 'house') : ''}</div></details>`
    const section = show(
      'Plot ' + (i + 1) + ' · ' + (b.kind === 'raised' ? 'Raised bed' : 'In-ground'),
      `${latest?.type === 'saveSeed' && latest.bedId === b.id && latest.day === g.day ? `<div class="harvest-cue" role="status">${safe(latest.text)} Find saved seed in the shed.</div>` : ''}
     <div class="tend-layout">
      <div class="plot-overview">
       <div class="tend-map"></div>
       ${plant ? stock : ''}
      </div>
      <div class="tend-info">${detail}
       ${group ? `<div class="thin-reminder"><small>${thinnable(b, group).length} ${productFor(group.productId).name} seedlings · ${group.xIn}″ × ${group.yIn}″</small>${button('thin', 'Thin seedlings', 'sprout', 'primary')}</div>` : ''}
       ${!plant && !b.squash ? stock : ''}
       ${trial || b.squash ? `<article class="squash-entry"><div><b>Summer squash</b><small>${b.squash ? squashSummary(b.squash) : 'Pollination trial · One pot'}</small></div>${button('squash-trial', b.squash ? 'Check squash' : 'Try it', 'flower', b.squash ? 'primary' : '')}</article>` : ''}
       ${plotLogBar(g, i, play, back, actions)}
      </div>
     </div>
     <div class="bed-care">
     <div class="water-state">
      ${
        g.living
          ? `<div class="plot-sign">${plotSign(g, b, square)}</div>
       <small>${b.mulch ? 'Mulched · ' : ''}${fixture ? equipment[fixture].name + ' · ' : ''}${routineLabel(b)} · ${planText(g, b)}</small>`
          : `
      <small>${mm(b.moisture ?? 0)} mm stored · ${water.rain} mm rain forecast</small>
      <small>${b.mulch ? 'Sheet mulch' : 'Uncovered'} · ${b.nutrition!.available} N points available</small>`
      }

</div>
     <div class="hand-water">${handTime(g, b)}
      ${button('water', !available ? 'Watered' : b.watered ? 'Water again' : g.flowers ? 'Watering can' : hasMeter(g) ? 'Water · ' + HAND_WATER_MM + ' mm' : 'Water', 'water', b.watered ? '' : 'primary', !available)}</div>
      <div class="inline">${g.seasonal ? button('routine', 'Watering plan') : ''}${button('soil', 'Soil care', 'shovel')}
      ${hasMeter(g) || !g.living ? button('meter', 'Water meter', 'water') : button('meter', 'Water check')}</div>
      ${cover !== 'bare' ? `<div class="plot-weeds">${button('weed', cover === 'sprig' ? 'Pull volunteer' : 'Pull weeds', 'sprout')}</div>` : ''}
     </div>`,
      actions,
      'tending',
      'sprout',
    )
    bindTiming(section)
    bedMap(
      b,
      plant?.id,
      (selected, zoom) => bed(i, selected, zoom),
      section.querySelector('.tend-map')!,
      square,
    )
  }
  function journal() {
    const entries = visibleJournal(g, g.journal)
      .slice()
      .reverse()
      .map((e) => `<li><small>${when(e.day)}</small>${safe(e.text)}</li>`)
    show(
      'Garden book',
      entries.length
        ? `<ol class="journal">${entries.join('')}</ol>`
        : '<p>The first page is blank. Your beds, orders and growing milestones will appear here.</p>',
      {},
      '',
      'book',
    )
  }
  function rest() {
    if (g.seasonal) return timePanel(g, play, advance, links)
    const pending = g.orders.filter((o) => o.status === 'pending' && o.dueDay === g.day + 1)
    const growing = g.beds.flatMap((b) => tonight(g, b)).filter((r) => r.p.stage !== 'ready' || r.loss)
    const needsThin = g.beds.flatMap((b, i) =>
      plantsIn(b).some((p) => p.holeId && thinnable(b, p).length > 1) ? [i + 1] : [],
    )
    const advancing = growing.filter((r) => r.advances)
    const losses = growing.filter((r) => r.loss)
    const jars = g.cuttings?.filter((j) => j.status === 'rooting' && g.day - j.refreshed >= 2)
    show(
      'End day?',
      `<h3>Tomorrow · ${dateLabel(g.day + 1)}</h3>
      ${pending.map((o) => `<p>Delivery of ${o.quantity} × ${productFor(o.productId).name} ${productFor(o.productId).form}</p>`).join('') || '<p>No deliveries due tomorrow.</p>'}
      ${growing.length ? `<p>${advancing.length} of ${growing.length} growing plants will advance. See each plot for water, depth, shade and temperature effects.</p>` : ''}
      ${losses.length ? `<p><strong>${losses.length} plant(s) will be lost.</strong> ${[...new Set(losses.map((r) => r.reason))].slice(0, 3).join(' ')}</p>` : ''}
      ${needsThin.length ? `<p>Multiple seedlings in one hole · Check plot ${needsThin.join(', ')} for thinning before ending the day.</p>` : ''}
      ${jars?.length ? '<p>Cuttings need fresh water in the shed today or they will fail.</p>' : ''}
      <footer>${button('close', 'Stay here')}${button('rest', 'End day', 'moon', 'primary')}</footer>`,
      {
        rest: () =>
          play({ type: 'endDay' }, (next) => {
            const news = next.journal.slice(g.journal.length)
            if (!news.length) {
              close()
              return
            }
            show(
              'Good morning',
              `<h3>${when(next.day)}</h3>
            ${news
              .slice(0, 8)
              .map((e) => `<p>${safe(e.text)}</p>`)
              .join(
                '',
              )}${news.length > 8 ? '<p>Plus ' + (news.length - 8) + ' more updates in the garden book.</p>' : ''}
            <footer>${pending.length ? button('drawer', 'Seed drawer', 'seeds') : ''}${button('close', 'Back to yard', 'sun', 'primary')}</footer>`,
              { drawer: () => tending(next, play, advance).drawer() },
              '',
              'sun',
            )
          }),
      },
      '',
      'moon',
    )
  }
  return { plan, tray, drawer, seeds, bench, plots, bed, journal, rest, inside, dashboard, lens }
}
