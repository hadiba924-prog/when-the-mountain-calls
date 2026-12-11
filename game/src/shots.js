// shots.js — staged states for screenshots. One job: put a real game into the
// exact state each screenshot needs, using only the game's own functions.
// The screenshots are real renders of the game's code: staging only chooses
// where the adventurer stands and what has already happened.

import { newGame, applyPassChange } from './game.js';

function floorSpot(g, x, y) {
  const region = g.pass.regions[g.region - 1];
  if (region.tiles[y] && region.tiles[y][x] === '.') return { x, y };
  for (let yy = 2; yy < 20; yy++) {
    for (let xx = 2; xx < 50; xx++) {
      if (region.tiles[yy][xx] === '.') return { x: xx, y: yy };
    }
  }
  return { x: 2, y: 11 };
}

/** Build a game staged for the named shot: cover | encounter | return | end. */
export function stageShot(name, seedString = '20261211') {
  const g = newGame(seedString);
  if (name === 'cover') {
    // Mid-climb exploration: region 3, gear in hand, the clue fresh in the log.
    g.region = 3;
    g.visited.add(2);
    g.visited.add(3);
    g.player = floorSpot(g, 26, 11);
    g.prevPos = { ...g.player };
    g.inventory = ['rope', 'lantern', 'torch'];
    g.turn = 14;
    g.log.push('You pocket the Torch — the thickets ahead will not stop you.');
    g.log.push('Wind combs the shelf. Somewhere below, the trailhead is already far.');
    return g;
  }
  if (name === 'encounter') {
    // An ordinary encounter: a Crag Wolf bars the trail in the Hollow.
    g.region = 4;
    g.visited.add(2);
    g.visited.add(3);
    g.visited.add(4);
    g.player = { x: 20, y: 11 };
    g.prevPos = { x: 19, y: 11 };
    g.inventory = ['torch', 'rations'];
    g.hp = 8;
    g.turn = 23;
    const region = g.pass.regions[3];
    const foe = { kind: 'wolf', name: 'Crag Wolf', x: 21, y: 11, hp: 3 };
    region.enemies = [foe];
    g.encounter = { foe, foeIndex: 0 };
    g.log.push('You light the Lantern — the Hollow gives up its dark doorway.');
    g.log.push('A Crag Wolf bars the trail! Choose: fight, gear, lure, or retreat.');
    return g;
  }
  if (name === 'return') {
    // The way back: the quest is done, the pass has changed, the bridge is gone.
    g.quest.done = true;
    g.phase = 'return';
    applyPassChange(g);
    g.region = 5;
    g.visited.add(2);
    g.visited.add(3);
    g.visited.add(4);
    g.visited.add(5);
    g.visited.add(6);
    g.visited.add(7);
    g.player = { x: 22, y: 11 };
    g.prevPos = { x: 21, y: 11 };
    g.inventory = ['rope', 'lantern', 'crampons', 'torch', 'horn'];
    g.hp = 7;
    g.turn = 61;
    const doneLine = g.quest.kind === 'beast'
      ? 'The Grey Maw is gone from the pass. Now come home — the trailhead waits in region 1.'
      : g.quest.kind === 'relic'
        ? 'The Sun Disc is yours. Now come home — the trailhead waits in region 1.'
        : 'The Grey Curse is broken. Now come home — the trailhead waits in region 1.';
    g.log.push(doneLine);
    g.log.push('You reach the Saddle. The plank bridge is gone — only the flooded ford remains.');
    return g;
  }
  if (name === 'end') {
    // The run's end: victory at the trailhead, outcome and credits on screen.
    g.quest.done = true;
    g.phase = 'return';
    applyPassChange(g);
    g.region = 1;
    for (let n = 2; n <= 9; n++) g.visited.add(n);
    g.player = { x: 2, y: 11 };
    g.inventory = ['rope', 'lantern', 'crampons', 'torch', 'horn'];
    g.hp = 6;
    g.turn = 87;
    g.outcome = 'victory';
    g.outcomeText = `You come down from the mountain — ${g.quest.title}, done in 87 turns with 6/10 HP. The pass is behind you.`;
    g.log.push('You reach the trailhead. The run is won.');
    return g;
  }
  return g;
}
