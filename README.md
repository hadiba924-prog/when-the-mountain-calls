# When the Mountain Calls — an ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/hadiba924-prog/when-the-mountain-calls/rank.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/hadiba924-prog/when-the-mountain-calls/reward.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike, built for the
[make.fun bounty "When the Mountain Calls"](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
One adventurer (`@`) crosses a seeded mountain pass of nine connected regions,
one keyboard turn at a time. Each seed sets exactly one quest — recover a relic,
break a curse, or drive out a beast — and a true clue points the way. The gear
you find in the pass gates the danger ahead, and when you turn for home the
pass has changed behind you. Death ends the run, and the run reports its outcome.

## Play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No network request is made; the game runs fully offline.

```
cd game && python3 -m http.server 8080
```

- Move: arrows / WASD / HJKL · Wait: `.` · Encounter choice: `1-4`
- Restart the seed: `R` · New random seed: `N`
- `?seed=STRING` starts that seed. `?shot=cover|encounter|return|end`
  stages a screenshot state.

## The game

- **Nine regions**, a chain from Pine Gate to Summit Shrine with one shortcut
  (the old goat trail, region 4 ↔ region 7), each with its own name, terrain
  and hazards.
- **One quest per seed**, with a clue that always names the true target region.
- **Gear that gates danger**: Rope for flooded fords, Lantern for the dark
  doorway, Crampons for the ice stair, Torch for thorn thickets and wolves,
  Horn to scatter crows and drive out the beast, Rations to lure a foe away.
- **A real choice in every ordinary encounter**: fight (risk 1–2 HP), use the
  right gear (certain, but spends the item), lure it away (1 Rations + 1 turn),
  or retreat (1 turn, you give ground). Each option's cost and outcome are
  shown on screen before you choose.
- **The pass changes on the way back**: the Saddle's bridge collapses into the
  ford, rockfall blocks the old trail on the Wind Shelf, the Tarn floods higher.
- **Death and victory** both end the run with a report: turns, HP, gear kept.

## Layout

| File | Job |
|---|---|
| `game/index.html` | Page shell |
| `game/styles.css` | The look: legible ASCII on a dark slope |
| `game/src/main.js` | Start a run, keyboard input, repaint |
| `game/src/game.js` | The turn loop: state, movement, victory, death |
| `game/src/pass.js` | The seeded nine-region pass |
| `game/src/quest.js` | The seed's one quest and its true clue |
| `game/src/gear.js` | Gear and what danger each item opens |
| `game/src/encounter.js` | The four-way tactical choice |
| `game/src/render.js` | Map, HUD, encounter panel, run-end overlay |
| `game/src/rng.js` | Seeded random numbers |
| `game/src/shots.js` | Staged states for the screenshots |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun's dossier library (kit file, unchanged) |

## Art

All art is drawn in code — plain ASCII characters. No external art pack is
used, so there is nothing to credit beyond this note.

## License

MIT — see [LICENSE](LICENSE).
