// game.js — the turn loop. One job: own the run's state and advance it one key at a time.
// Movement, gates, hazards, gear pickups, the objective, the changed pass on the
// way back, victory and death all live here. Rendering never touches state;
// it only reads it.

import { hashSeed, makeRng } from './rng.js';
import { generatePass, MAP_W, MAP_H, GATE_ROW } from './pass.js';
import { makeQuest } from './quest.js';
import { hazardNeedsGear, gearName } from './gear.js';
import { resolveEncounter } from './encounter.js';

const HAZARD_TILES = { _: 'ice', '~': 'flood', '%': 'thicket', D: 'dark' };
const BLOCK_TILES = new Set(['#', '^']);

export function newGame(seedString) {
  const seedInt = hashSeed(seedString);
  const pass = generatePass(seedInt);
  const quest = makeQuest(pass, seedInt);
  const rng = makeRng(seedInt ^ 0x51ab);
  const start = { x: 2, y: GATE_ROW };
  return {
    seed: seedString,
    seedInt,
    pass,
    quest,
    rng,
    player: start,
    prevPos: start,
    region: 1,
    visited: new Set([1]),
    hp: 10,
    maxHp: 10,
    inventory: [],
    turn: 0,
    phase: 'out', // 'out' on the way up, 'return' on the way home
    passChanged: false,
    encounter: null, // { foe, foeIndex } while a choice is open
    outcome: null, // 'victory' | 'death'
    outcomeText: '',
    deathCause: '',
    log: [
      `Seed ${seedString} — the mountain calls.`,
      `Quest: ${quest.title}.`,
      `Clue: ${quest.clue}`,
    ],
  };
}

export function gameStatus(g) {
  if (g.outcome === 'victory') return 'victory';
  if (g.outcome === 'death') return 'death';
  return 'playing';
}

function regionOf(g) {
  return g.pass.regions[g.region - 1];
}

function tileAt(g, x, y) {
  const region = regionOf(g);
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return region.tiles[y][x];
}

function pushLog(g, line) {
  g.log.push(line);
  if (g.log.length > 40) g.log = g.log.slice(-40);
}

function killPlayer(g, cause) {
  g.hp = 0;
  g.outcome = 'death';
  g.deathCause = cause;
  g.outcomeText = `You died on the mountain — ${cause} Turn ${g.turn}. The pass keeps its secrets.`;
  pushLog(g, `You died — ${cause}`);
}

function completeObjective(g) {
  g.quest.done = true;
  g.phase = 'return';
  applyPassChange(g);
  pushLog(g, `Quest done: ${g.quest.title}. Now come home — the trailhead waits in region 1.`);
}

export function applyPassChange(g) {
  g.passChanged = true;
  // The Saddle's plank bridge collapses into the ford.
  const saddle = g.pass.regions[4];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (saddle.tiles[y][x] === '=') saddle.tiles[y][x] = '~';
    }
  }
  // Rockfall blocks the old side trail on the Wind Shelf (never the trail row).
  const shelf = g.pass.regions[2];
  for (const [x, y] of [[30, 5], [30, 6], [30, 7], [31, 6], [29, 6]]) {
    if (shelf.tiles[y][x] === '.' || shelf.tiles[y][x] === ',') shelf.tiles[y][x] = '^';
  }
  // The Tarn floods a little further up its bank.
  const tarn = g.pass.regions[7];
  for (const [x, y] of [[33, 14], [33, 15], [32, 14]]) {
    if (tarn.tiles[y][x] === '.') tarn.tiles[y][x] = '~';
  }
  pushLog(g, 'THE PASS HAS CHANGED — the bridge at the Saddle has collapsed; rockfall blocks the old trail on the Wind Shelf; the Tarn floods higher.');
}

function enemyTurn(g) {
  const region = regionOf(g);
  for (const foe of region.enemies) {
    const dx = Math.sign(g.player.x - foe.x);
    const dy = Math.sign(g.player.y - foe.y);
    const dist = Math.abs(g.player.x - foe.x) + Math.abs(g.player.y - foe.y);
    let step = null;
    if (dist <= 6 && dist > 1) {
      // Hunt: step toward the adventurer, preferring the longer axis.
      const options = [];
      if (Math.abs(g.player.x - foe.x) >= Math.abs(g.player.y - foe.y)) {
        options.push([dx, 0], [0, dy]);
      } else {
        options.push([0, dy], [dx, 0]);
      }
      for (const [sx, sy] of options) {
        const t = tileAt(g, foe.x + sx, foe.y + sy);
        if (!BLOCK_TILES.has(t) && !(foe.x + sx === g.player.x && foe.y + sy === g.player.y)) {
          step = [sx, sy];
          break;
        }
      }
    } else if (dist > 1 && g.rng.chance(0.4)) {
      const [sx, sy] = g.rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const t = tileAt(g, foe.x + sx, foe.y + sy);
      if (!BLOCK_TILES.has(t)) step = [sx, sy];
    }
    if (step) {
      foe.x += step[0];
      foe.y += step[1];
    }
    // A foe that reaches the adventurer opens the encounter.
    const after = Math.abs(g.player.x - foe.x) + Math.abs(g.player.y - foe.y);
    if (after === 1 && !g.encounter && !g.outcome) {
      g.encounter = { foe, foeIndex: region.enemies.indexOf(foe) };
      pushLog(g, `A ${foe.name} bars the trail! Choose: fight, gear, lure, or retreat.`);
    }
  }
}

function crossGate(g, gate) {
  if (gate.to === 0) {
    if (g.phase === 'return') {
      g.outcome = 'victory';
      g.outcomeText = `You come down from the mountain — ${g.quest.title}, done in ${g.turn} turns with ${g.hp}/${g.maxHp} HP. The pass is behind you.`;
      pushLog(g, 'You reach the trailhead. The run is won.');
    } else {
      pushLog(g, 'The trailhead waits — the quest is not done yet. Turn back up.');
    }
    return;
  }
  const origin = g.region;
  g.region = gate.to;
  g.visited.add(g.region);
  const dest = g.pass.regions[gate.to - 1];
  // Land on the paired gate of the new region: the gate that leads back where we came from.
  const paired = dest.gates.find((gt) => gt.to === origin) ?? dest.gates[0];
  g.player = { x: paired.x, y: paired.y };
  g.prevPos = { ...g.player };
  pushLog(g, `Region ${g.region}/9 — ${dest.name}.`);
  if (g.phase === 'return' && g.passChanged) {
    pushLog(g, 'The way back is not the way up: the pass has changed.');
  }
}

function stepOnTile(g, x, y) {
  const region = regionOf(g);
  const tile = tileAt(g, x, y);
  // Gear cache.
  const cache = region.gearCaches.find((c) => c.x === x && c.y === y);
  if (cache && !g.inventory.includes(cache.gear)) {
    g.inventory.push(cache.gear);
    region.tiles[y][x] = '.';
    pushLog(g, `Found: ${gearName(cache.gear)} — ${cache.gear === 'rope' ? 'for the flooded fords' : cache.gear === 'lantern' ? 'for the dark doorway' : cache.gear === 'crampons' ? 'for the ice stair' : cache.gear === 'torch' ? 'for thorns and wolves' : cache.gear === 'horn' ? 'to scatter foes' : 'to lure foes away'}.`);
  }
  // Objective.
  if (region.objective && region.objective.x === x && region.objective.y === y && !g.quest.done) {
    if (region.objective.kind === 'beast') return; // the beast is met as an encounter, not a tile
    region.tiles[y][x] = '.';
    if (region.objective.kind === 'relic') pushLog(g, 'You lift the Sun Disc from its resting stone. It is warm as a held coal.');
    if (region.objective.kind === 'curse') pushLog(g, 'You stand at the shrine. The Grey Curse unwinds like smoke and is gone.');
    completeObjective(g);
  }
}

/** Move the adventurer one step (dx, dy). (0,0) means "act on the tile I stand on". */
export function movePlayer(g, dx, dy) {
  if (g.outcome) return;
  if (g.encounter) return; // a choice is open: resolve it first
  const nx = g.player.x + dx;
  const ny = g.player.y + dy;
  const tile = tileAt(g, nx, ny);
  if (BLOCK_TILES.has(tile)) {
    if (tile === '^') pushLog(g, 'Rockfall blocks the way.');
    return;
  }
  // A foe on the target tile: bump into the encounter.
  const region = regionOf(g);
  const foeIndex = region.enemies.findIndex((f) => f.x === nx && f.y === ny);
  if (foeIndex >= 0) {
    g.encounter = { foe: region.enemies[foeIndex], foeIndex };
    pushLog(g, `A ${region.enemies[foeIndex].name} bars the trail! Choose: fight, gear, lure, or retreat.`);
    return;
  }
  // Hazard tiles demand their gear.
  const hazardKind = HAZARD_TILES[tile];
  if (hazardKind) {
    const needed = hazardNeedsGear(hazardKind);
    if (needed && !g.inventory.includes(needed)) {
      const names = { ice: 'The ice stair is impassable', flood: 'The flooded ford is too deep', thicket: 'The thorn thicket is too dense', dark: 'The dark doorway swallows all light' };
      pushLog(g, `${names[hazardKind]} without a ${gearName(needed)}. Find one first.`);
      return;
    }
  }
  // A gate tile: cross (or win, at the trailhead).
  const gate = region.gates.find((gt) => gt.x === nx && gt.y === ny);
  if (gate && (dx !== 0 || dy !== 0)) {
    g.prevPos = { ...g.player };
    crossGate(g, gate);
    g.turn += 1;
    if (!g.outcome) enemyTurn(g);
    return;
  }
  if (dx === 0 && dy === 0) {
    // Standing still: act on the current tile (objective, gate, beast).
    stepOnTile(g, g.player.x, g.player.y);
    const standingGate = region.gates.find((gt) => gt.x === g.player.x && gt.y === g.player.y);
    if (standingGate) {
      crossGate(g, standingGate);
      return;
    }
    return;
  }
  g.prevPos = { ...g.player };
  g.player = { x: nx, y: ny };
  g.turn += 1;
  stepOnTile(g, nx, ny);
  if (!g.outcome) enemyTurn(g);
  // The beast quest: stepping beside the beast opens its encounter.
  const obj = region.objective;
  if (obj && obj.kind === 'beast' && !g.quest.done) {
    const beast = region.enemies.find((f) => f.kind === 'beast');
    if (beast && Math.abs(beast.x - g.player.x) + Math.abs(beast.y - g.player.y) === 1 && !g.encounter) {
      g.encounter = { foe: beast, foeIndex: region.enemies.indexOf(beast) };
      pushLog(g, 'The Grey Maw rears up, twice your height. Choose: fight, horn, lure, or retreat.');
    }
  }
}

/** Wait one turn in place (the '.' key): foes still get their move. */
export function waitTurn(g) {
  if (g.outcome || g.encounter) return;
  g.turn += 1;
  enemyTurn(g);
}

/** Resolve the open encounter with choice 'fight' | 'gear' | 'lure' | 'retreat'. */
export function resolveOpenEncounter(g, choice) {
  if (!g.encounter || g.outcome) return false;
  const { foe, foeIndex } = g.encounter;
  const result = resolveEncounter(
    { hp: g.hp, maxHp: g.maxHp, inventory: g.inventory, turn: g.turn, pos: g.player },
    foe,
    choice,
    g.rng,
  );
  g.hp = result.state.hp;
  g.inventory = result.state.inventory;
  g.turn = result.state.turn;
  for (const line of result.log) pushLog(g, line);
  if (result.died) {
    killPlayer(g, `a ${foe.name} got the better of you`);
    g.encounter = null;
    return true;
  }
  if (result.foeGone) {
    const region = regionOf(g);
    region.enemies.splice(foeIndex, 1);
    g.encounter = null;
    // Driving out the beast completes the beast quest.
    if (foe.kind === 'beast' && !g.quest.done) {
      pushLog(g, 'The Grey Maw is gone from the pass. The mountain is quiet again.');
      completeObjective(g);
    }
    return true;
  }
  if (result.retreated) {
    // Step back to where the player stood before the encounter.
    g.player = { ...g.prevPos };
    g.encounter = null;
    return true;
  }
  // Fight continues: the foe still stands, the choice stays open.
  return true;
}
