// render.js — what the player sees. One job: turn game state into the screen.
// renderMapText is pure (rows of characters, testable in Node); renderGame paints
// the DOM: the ASCII map, the HUD panel (seed, region, quest, clue, gear), the
// encounter choice panel, the log, and the run-end overlay with its credits line.

import { MAP_W, MAP_H, REGION_NAMES } from './pass.js';
import { gearName, foeNeedsGear } from './gear.js';
import { ENCOUNTER_OPTIONS } from './encounter.js';

const FOE_CHAR = { wolf: 'w', crow: 'c', mite: 'm', beast: 'B' };

/** Pure: the map as rows of characters, player and foes drawn over the tiles. */
export function renderMapText(g) {
  const region = g.pass.regions[g.region - 1];
  const rows = region.tiles.map((row) => [...row]);
  for (const foe of region.enemies) {
    rows[foe.y][foe.x] = FOE_CHAR[foe.kind] ?? '?';
  }
  rows[g.player.y][g.player.x] = '@';
  return rows.map((r) => r.join(''));
}

const TILE_CLASS = {
  '#': 'wall',
  '.': 'floor',
  ',': 'scree',
  '~': 'water',
  _: 'ice',
  '%': 'thicket',
  '=': 'bridge',
  D: 'dark',
  '^': 'rockfall',
  i: 'item',
  '*': 'relic',
  T: 'shrine',
  '>': 'gate',
  '<': 'gate',
  w: 'foe',
  c: 'foe',
  m: 'foe',
  B: 'beast',
  '@': 'player',
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function mapHtml(g) {
  const rows = renderMapText(g);
  return rows
    .map((row) => [...row].map((ch) => `<span class="t-${TILE_CLASS[ch] ?? 'floor'}">${esc(ch)}</span>`).join(''))
    .join('\n');
}

function regionStrip(g) {
  return REGION_NAMES.map((_, i) => {
    const n = i + 1;
    if (n === g.region) return `[${n}]`;
    if (g.visited.has(n)) return ` ${n} `;
    return ` . `;
  }).join('');
}

function hudHtml(g) {
  const region = g.pass.regions[g.region - 1];
  const quest = g.quest;
  const hpBar = '#'.repeat(g.hp) + '-'.repeat(Math.max(0, g.maxHp - g.hp));
  const gearList = g.inventory.length
    ? g.inventory.map((id) => `  - ${gearName(id)}`).join('\n')
    : '  (none yet — search the pass)';
  const questState = quest.done
    ? 'DONE — return to the trailhead (region 1)'
    : 'in progress';
  const log = g.log.slice(-5).map((l) => esc(l)).join('\n');
  return [
    `<div class="hud-title">WHEN THE MOUNTAIN CALLS</div>`,
    `<div class="hud-row"><span class="k">SEED</span> ${esc(g.seed)}</div>`,
    `<div class="hud-row"><span class="k">REGION</span> ${g.region}/9 — ${esc(region.name)}</div>`,
    `<div class="hud-strip">${regionStrip(g)}</div>`,
    `<div class="hud-row"><span class="k">HP</span> [${hpBar}] ${g.hp}/${g.maxHp}</div>`,
    `<div class="hud-row"><span class="k">TURN</span> ${g.turn} &nbsp; <span class="k">PHASE</span> ${g.phase === 'return' ? 'RETURN HOME' : 'CLIMBING UP'}</div>`,
    `<div class="hud-sec">QUEST — ${esc(quest.title)}</div>`,
    `<div class="hud-text">${esc(quest.verb)}</div>`,
    `<div class="hud-text dim">Status: ${questState}</div>`,
    `<div class="hud-sec">CLUE (true)</div>`,
    `<div class="hud-text">${esc(quest.clue)}</div>`,
    `<div class="hud-sec">GEAR</div>`,
    `<div class="hud-text">${esc(gearList)}</div>`,
    g.passChanged ? `<div class="hud-alert">THE PASS HAS CHANGED — bridge down at the Saddle, rockfall on the Wind Shelf.</div>` : '',
    `<div class="hud-sec">LEGEND</div>`,
    `<div class="hud-text dim">@ you &nbsp; w wolf &nbsp; c crow &nbsp; m mite &nbsp; B beast &nbsp; i gear &nbsp; * relic &nbsp; T shrine &nbsp; &gt;&lt; gates &nbsp; = bridge &nbsp; ~ water &nbsp; _ ice &nbsp; % thorns &nbsp; D dark door &nbsp; ^ rockfall</div>`,
    `<div class="hud-sec">LOG</div>`,
    `<div class="hud-log">${log}</div>`,
  ].join('');
}

function encounterHtml(g) {
  if (!g.encounter) return '';
  const { foe } = g.encounter;
  const needed = foeNeedsGear(foe.kind);
  const options = ENCOUNTER_OPTIONS.map((o) => {
    let note = '';
    if (o.id === 'gear') {
      note = needed
        ? (g.inventory.includes(needed) ? ` [you carry ${gearName(needed)} ✓]` : ` [need ${gearName(needed)} — not carried]`)
        : ' [no gear works here]';
    }
    if (o.id === 'lure') {
      note = g.inventory.includes('rations') ? ' [you carry Rations ✓]' : ' [need Rations — not carried]';
    }
    return `<div class="opt"><span class="opt-key">${o.key}</span> <b>${o.label}</b> — cost: ${o.cost}. ${o.outcome}.${esc(note)}</div>`;
  }).join('\n');
  return [
    `<div class="enc-title">ENCOUNTER — ${esc(foe.name)} (HP ${foe.hp}) bars the trail!</div>`,
    `<div class="enc-sub">An ordinary foe, and a real choice. Each option costs something different.</div>`,
    options,
    `<div class="enc-hint">Press 1-4 to choose. There is no free way past.</div>`,
  ].join('\n');
}

function endHtml(g) {
  if (!g.outcome) return '';
  const win = g.outcome === 'victory';
  const title = win ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU';
  return [
    `<div class="end-box">`,
    `<div class="end-title">${title}</div>`,
    `<div class="end-outcome">${esc(g.outcomeText)}</div>`,
    `<div class="end-stats">Seed ${esc(g.seed)} &nbsp;·&nbsp; ${g.turn} turns &nbsp;·&nbsp; HP ${g.hp}/${g.maxHp} &nbsp;·&nbsp; Gear kept: ${g.inventory.map(gearName).join(', ') || 'none'}</div>`,
    `<div class="end-credits">WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. All art drawn in code; no external art used. Press R to climb again.</div>`,
    `</div>`,
  ].join('\n');
}

/** Paint the whole screen for game state `g` into the document. */
export function renderGame(doc, g) {
  const mapEl = doc.getElementById('map');
  if (mapEl) mapEl.innerHTML = mapHtml(g);
  const hudEl = doc.getElementById('hud');
  if (hudEl) hudEl.innerHTML = hudHtml(g);
  const encEl = doc.getElementById('encounter');
  if (encEl) {
    encEl.innerHTML = encounterHtml(g);
    encEl.style.display = g.encounter ? 'block' : 'none';
  }
  const endEl = doc.getElementById('endoverlay');
  if (endEl) {
    endEl.innerHTML = endHtml(g);
    endEl.style.display = g.outcome ? 'flex' : 'none';
  }
  const regionEl = doc.getElementById('regionline');
  if (regionEl) {
    const region = g.pass.regions[g.region - 1];
    regionEl.textContent = `Region ${g.region}/9 — ${region.name}   ·   ${g.quest.title}   ·   ${g.phase === 'return' ? 'RETURN HOME' : 'CLIMBING UP'}`;
  }
}
