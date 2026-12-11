// quest.js — the seed's one quest. One job: pick exactly one quest and write its true clue.
// The clue always names the region where the objective really is: a player who
// reads it and follows it cannot be misled. Quest kinds: relic, curse, beast.

import { makeRng } from './rng.js';
import { REGION_NAMES } from './pass.js';

const QUEST_TEXT = {
  relic: {
    title: 'Recover the Sun Disc',
    verb: 'Bring the Sun Disc back to the trailhead.',
    objectiveChar: '*',
  },
  curse: {
    title: 'Break the Grey Curse',
    verb: 'Stand at the shrine and break the curse, then come home.',
    objectiveChar: 'T',
  },
  beast: {
    title: 'Drive Out the Grey Maw',
    verb: 'Drive the beast from its lair, then come home.',
    objectiveChar: 'B',
  },
};

/** Pick the quest for this pass and plant its objective in the target region. */
export function makeQuest(pass, seedInt) {
  const rng = makeRng(seedInt ^ 0x9e3779b9);
  const kind = rng.pick(['relic', 'curse', 'beast']);
  const targetRegion = 7 + rng.int(3); // deep in the pass: 7, 8 or 9
  const region = pass.regions[targetRegion - 1];
  const text = QUEST_TEXT[kind];

  // Plant the objective on a clear floor tile, away from the gates.
  let spot = null;
  for (let guard = 0; guard < 200 && !spot; guard++) {
    const x = 4 + rng.int(44);
    const y = 3 + rng.int(15);
    if (region.tiles[y][x] === '.') spot = { x, y };
  }
  if (!spot) spot = { x: 40, y: 11 };
  region.objective = { kind, x: spot.x, y: spot.y, char: text.objectiveChar };
  if (kind === 'beast') {
    // The beast is a foe, not a tile: it stands in its lair and is met in an encounter.
    region.enemies.push({ kind: 'beast', name: 'The Grey Maw', x: spot.x, y: spot.y, hp: 6 });
  } else {
    region.tiles[spot.y][spot.x] = text.objectiveChar;
  }

  const clue = clueFor(kind, region.name, rng);
  return {
    kind,
    title: text.title,
    verb: text.verb,
    targetRegion,
    targetName: region.name,
    clue,
    done: false,
  };
}

function clueFor(kind, regionName, rng) {
  if (kind === 'relic') {
    return rng.pick([
      `The Sun Disc sleeps in ${regionName} — look for the star that fell to earth.`,
      `An old climber swore it: the Disc lies in ${regionName}, shining where no sun reaches.`,
    ]);
  }
  if (kind === 'curse') {
    return rng.pick([
      `The curse was spoken in ${regionName}; only its shrine can unsay it.`,
      `The Grey Curse hangs over ${regionName}. Break it at the shrine there.`,
    ]);
  }
  return rng.pick([
    `The Grey Maw nests in ${regionName} — drive it out and the pass is safe.`,
    `Tracks the size of cart wheels lead to ${regionName}. The beast is there.`,
  ]);
}

/** The landmark line the HUD shows for a quest: always true, never a decoy. */
export function questLine(quest) {
  return `${quest.title} — ${quest.verb}`;
}
