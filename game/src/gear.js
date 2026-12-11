// gear.js — the gear of the pass. One job: name every item and say what danger it opens.
// Gear is the game's decision currency: each hazard tile in the pass names the
// one item that lets you cross it, and each foe has the one item that drives it off.

export const GEAR = [
  { id: 'rope', name: 'Rope', use: 'Cross flooded fords (~) and climb down rockfalls' },
  { id: 'lantern', name: 'Lantern', use: 'Light the dark doorway (D) and see in the Hollow' },
  { id: 'crampons', name: 'Crampons', use: 'Cross the ice stair (_)' },
  { id: 'torch', name: 'Torch', use: 'Burn through thorn thickets (%) and drive off wolves' },
  { id: 'horn', name: 'Horn', use: 'Sound it to scatter crows and drive out the beast' },
  { id: 'rations', name: 'Rations', use: 'Lure a foe off the trail (spent on the lure)' },
];

/** The gear a hazard tile demands, or null when the tile is open ground. */
export function hazardNeedsGear(kind) {
  switch (kind) {
    case 'ice': return 'crampons';
    case 'dark': return 'lantern';
    case 'flood': return 'rope';
    case 'thicket': return 'torch';
    default: return null;
  }
}

/** The gear that drives off a foe of this kind, or null when none works. */
export function foeNeedsGear(kind) {
  switch (kind) {
    case 'wolf': return 'torch';
    case 'crow': return 'horn';
    case 'mite': return 'lantern';
    case 'beast': return 'horn';
    default: return null;
  }
}

/** Whether using this gear consumes it. The horn and lantern are kept; torch and rations are spent. */
export function gearIsConsumed(gearId) {
  return gearId === 'torch' || gearId === 'rations';
}

export function gearName(id) {
  return GEAR.find((g) => g.id === id)?.name ?? id;
}
