// pass.js — the seeded mountain pass. One job: build nine connected regions.
// Each region is a grid of ASCII tiles. The pass is a chain 1..9 with one
// shortcut (region 4 <-> region 7, the old goat trail). Gear that opens a hazard
// is always placed in an earlier region than the hazard it opens, so a careful
// climber can always go on. No DOM here: pure data, testable in Node.

import { makeRng } from './rng.js';

export const MAP_W = 52;
export const MAP_H = 22;
export const GATE_ROW = 11; // the trail row: kept clear so every region stays walkable

export const REGION_NAMES = [
  'Pine Gate',
  'Goat Trail',
  'Wind Shelf',
  'Lantern Hollow',
  'The Saddle',
  'Ice Stair',
  'Stone Choir',
  'The Tarn',
  'Summit Shrine',
];

// Where each piece of gear waits, by region number. Always before its hazard.
export const GEAR_REGIONS = {
  lantern: 2,
  rope: 3,
  rations: 3,
  crampons: 4,
  torch: 5,
  horn: 6,
};

// Which hazard lives in which region: kind -> region number.
export const HAZARD_REGIONS = {
  dark: 4,
  flood: 5,
  ice: 6,
  thicket: 7,
};

function blankTiles() {
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? '#' : '.');
    }
    tiles.push(row);
  }
  return tiles;
}

function scatterPillars(rng, tiles, count) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < 400) {
    const x = 2 + rng.int(MAP_W - 4);
    const y = 2 + rng.int(MAP_H - 4);
    if (y === GATE_ROW) continue; // the trail row stays open
    if (tiles[y][x] !== '.') continue;
    // Keep pillars apart so they never seal a corridor.
    let near = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (tiles[y + dy][x + dx] === '#') near = true;
      }
    }
    if (near) continue;
    tiles[y][x] = '#';
    placed++;
  }
}

function scatterScree(rng, tiles, count) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < 300) {
    const x = 2 + rng.int(MAP_W - 4);
    const y = 2 + rng.int(MAP_H - 4);
    if (tiles[y][x] === '.') {
      tiles[y][x] = ',';
      placed++;
    }
  }
}

function randomFloor(rng, tiles, avoid) {
  for (let guard = 0; guard < 300; guard++) {
    const x = 2 + rng.int(MAP_W - 4);
    const y = 2 + rng.int(MAP_H - 4);
    if (tiles[y][x] !== '.') continue;
    if (avoid && avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: 2, y: GATE_ROW };
}

const FOE_NAMES = {
  wolf: 'Crag Wolf',
  crow: 'Stone Crow',
  mite: 'Frost Mite',
};

function foeKindForRegion(regionId, rng) {
  if (regionId <= 2) return 'wolf';
  if (regionId <= 5) return rng.pick(['wolf', 'wolf', 'crow']);
  if (regionId === 6) return rng.pick(['crow', 'mite']);
  return rng.pick(['mite', 'crow']);
}

function buildRegion(rng, id) {
  const tiles = blankTiles();
  scatterPillars(rng, tiles, 6 + rng.int(5));
  scatterScree(rng, tiles, 10 + rng.int(12));

  const gates = [];
  // West gate: back toward the trailhead (region 1's west gate is the way out).
  gates.push({ x: 0, y: GATE_ROW, to: id - 1, dir: 'west' });
  tiles[GATE_ROW][0] = '<';
  // East gate: onward, except at the summit.
  if (id < 9) {
    gates.push({ x: MAP_W - 1, y: GATE_ROW, to: id + 1, dir: 'east' });
    tiles[GATE_ROW][MAP_W - 1] = '>';
  }
  // The old goat trail: a shortcut between the Hollow and the Choir.
  if (id === 4) {
    gates.push({ x: 26, y: 0, to: 7, dir: 'north' });
    tiles[0][26] = '>';
  }
  if (id === 7) {
    gates.push({ x: 26, y: MAP_H - 1, to: 4, dir: 'south' });
    tiles[MAP_H - 1][26] = '<';
  }

  const hazards = [];
  const gearCaches = [];
  const enemies = [];

  if (id === 4) {
    // Lantern Hollow: a dark chamber in the north-east, one doorway in.
    for (let y = 2; y <= 5; y++) {
      for (let x = 40; x <= 49; x++) {
        if (y === 2 || y === 5 || x === 40 || x === 49) tiles[y][x] = '#';
      }
    }
    tiles[5][44] = 'D';
    hazards.push({ kind: 'dark', region: 4, tiles: [{ x: 44, y: 5 }] });
    gearCaches.push({ gear: 'rations', region: 4, x: 46, y: 3 });
    tiles[3][46] = 'i';
  }
  if (id === 5) {
    // The Saddle: a flooded ford crossed by one plank bridge on the trail row.
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 24; x <= 27; x++) {
        tiles[y][x] = y === GATE_ROW ? '=' : '~';
      }
    }
    const floodTiles = [];
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 24; x <= 27; x++) {
        if (y !== GATE_ROW) floodTiles.push({ x, y });
      }
    }
    hazards.push({ kind: 'flood', region: 5, tiles: floodTiles });
  }
  if (id === 6) {
    // Ice Stair: a slick sheet across the middle of the trail.
    const iceTiles = [];
    for (let y = 8; y <= 13; y++) {
      for (let x = 20; x <= 31; x++) {
        if (tiles[y][x] === '.') {
          tiles[y][x] = '_';
          iceTiles.push({ x, y });
        }
      }
    }
    hazards.push({ kind: 'ice', region: 6, tiles: iceTiles });
  }
  if (id === 7) {
    // Stone Choir: thorn thickets guard the pillars.
    const thicketTiles = [];
    for (let i = 0; i < 14; i++) {
      const p = randomFloor(rng, tiles);
      tiles[p.y][p.x] = '%';
      thicketTiles.push(p);
    }
    hazards.push({ kind: 'thicket', region: 7, tiles: thicketTiles });
  }
  if (id === 8) {
    // The Tarn: a still pool in the south-east.
    for (let y = 14; y <= 19; y++) {
      for (let x = 34; x <= 47; x++) {
        if (tiles[y][x] === '.') tiles[y][x] = '~';
      }
    }
  }

  // Gear caches: one 'i' tile per item, in its fixed early region.
  for (const [gear, region] of Object.entries(GEAR_REGIONS)) {
    if (region !== id) continue;
    if (gear === 'rations' && id === 4) continue; // already placed in the chamber
    const p = randomFloor(rng, tiles);
    tiles[p.y][p.x] = 'i';
    gearCaches.push({ gear, region: id, x: p.x, y: p.y });
  }

  // Ordinary foes prowl the middle regions; the trailhead is safe.
  if (id >= 2 && id <= 8) {
    const count = 1 + rng.int(2);
    for (let i = 0; i < count; i++) {
      const kind = foeKindForRegion(id, rng);
      const p = randomFloor(rng, tiles);
      enemies.push({ kind, name: FOE_NAMES[kind], x: p.x, y: p.y, hp: kind === 'mite' ? 2 : 3 });
    }
  }

  return {
    id,
    name: REGION_NAMES[id - 1],
    tiles,
    gates,
    hazards,
    gearCaches,
    enemies,
    objective: null, // placed by quest.js once the seed picks the quest
  };
}

/** Build the whole pass for a seed integer. */
export function generatePass(seedInt) {
  const rng = makeRng(seedInt);
  const regions = [];
  for (let id = 1; id <= 9; id++) regions.push(buildRegion(rng, id));
  const hazards = regions.flatMap((r) => r.hazards);
  const gearPlacements = regions.flatMap((r) => r.gearCaches);
  return { seed: seedInt, regions, hazards, gearPlacements };
}

/** Region adjacency: region number -> list of reachable region numbers. */
export function regionGraph(pass) {
  const graph = {};
  for (const region of pass.regions) {
    graph[region.id] = [...new Set(region.gates.map((g) => g.to).filter((to) => to >= 1 && to <= 9))];
  }
  return graph;
}
