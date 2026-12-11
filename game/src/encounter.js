// encounter.js — the ordinary encounter. One job: resolve the four-way tactical choice.
// Every foe on the trail offers the same four options, each with a stated cost
// and a different outcome. Fighting is a gamble, gear is sure but spends the
// item, luring costs rations and a turn, retreating costs a turn and gives ground.
// This is the game's first-place measure, so the choice must be real in an
// ORDINARY encounter, not only at the boss.

import { foeNeedsGear, gearIsConsumed, gearName } from './gear.js';

export const ENCOUNTER_OPTIONS = [
  { id: 'fight', key: '1', label: 'Fight', cost: 'Risk 1-2 HP', outcome: 'You may kill it, or take a wound' },
  { id: 'gear', key: '2', label: 'Use gear', cost: 'Spends the right item', outcome: 'Drives it off for certain' },
  { id: 'lure', key: '3', label: 'Lure it away', cost: '1 Rations + 1 turn', outcome: 'It leaves the trail; you slip past' },
  { id: 'retreat', key: '4', label: 'Retreat', cost: '1 turn, you give ground', outcome: 'Safe, but the foe stays' },
];

/**
 * Resolve one choice against a foe. `state` is a plain slice {hp, maxHp, inventory, turn, pos}.
 * Returns { state, foeGone, died, log[] }. Never mutates its inputs.
 */
export function resolveEncounter(state, foe, choice, rng) {
  const next = {
    hp: state.hp,
    maxHp: state.maxHp,
    inventory: [...state.inventory],
    turn: state.turn,
    pos: { ...state.pos },
  };
  const log = [];
  if (choice === 'fight') {
    const blow = 2 + rng.int(3); // 2-4 damage to the foe
    const foeHp = foe.hp - blow;
    log.push(`You strike the ${foe.name} for ${blow}.`);
    if (foeHp <= 0) {
      log.push(`The ${foe.name} breaks and flees down the slope.`);
      return { state: next, foeGone: true, died: false, log };
    }
    const wound = 1 + rng.int(2); // 1-2 damage back
    next.hp -= wound;
    log.push(`It snaps back — you take ${wound} HP.`);
    if (next.hp <= 0) {
      next.hp = 0;
      log.push(`The wound is too much. You fall on the trail.`);
      return { state: next, foeGone: false, died: true, log };
    }
    log.push(`The ${foe.name} still stands, snarling. Choose again.`);
    return { state: next, foeGone: false, died: false, log };
  }
  if (choice === 'gear') {
    const needed = foeNeedsGear(foe.kind);
    if (!needed) {
      log.push(`No gear turns this foe. Choose another way.`);
      return { state: next, foeGone: false, died: false, log };
    }
    if (!next.inventory.includes(needed)) {
      log.push(`You need a ${gearName(needed)} to drive it off — you carry none.`);
      return { state: next, foeGone: false, died: false, log };
    }
    if (gearIsConsumed(needed)) {
      next.inventory = next.inventory.filter((g) => g !== needed);
      log.push(`You spend your ${gearName(needed)} — the ${foe.name} flees from it.`);
    } else {
      log.push(`You sound your ${gearName(needed)} — the ${foe.name} scatters.`);
    }
    return { state: next, foeGone: true, died: false, log };
  }
  if (choice === 'lure') {
    if (!next.inventory.includes('rations')) {
      log.push(`You need Rations to lure it — you carry none.`);
      return { state: next, foeGone: false, died: false, log };
    }
    next.inventory = next.inventory.filter((g) => g !== 'rations');
    next.turn += 1;
    log.push(`You toss rations down the slope. The ${foe.name} follows the scent away.`);
    return { state: next, foeGone: true, died: false, log };
  }
  if (choice === 'retreat') {
    next.turn += 1;
    log.push(`You give ground, step by step. The ${foe.name} holds the trail.`);
    return { state: next, foeGone: false, died: false, log, retreated: true };
  }
  log.push(`No such choice.`);
  return { state: next, foeGone: false, died: false, log };
}
