# KEEP OR FIRE

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/bjh33396fan-hash/keep-or-fire-1222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/bjh33396fan-hash/keep-or-fire-1222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Hold the item for +18 km/h — or fire it and lose the boost.**

A complete kart racer in the browser: twelve karts on the grid, three laps,
item boxes in a row across the road, a lap counter, and a finish gantry you
can cross first. The twist is one dilemma, live every second of the race:
an item you **keep** keeps feeding you speed (+6, then +12, then +18 km/h
on the speedometer), and the moment you **fire** it at the kart ahead, that
boost is gone. Climb on held speed, or spend it to spin a rival a full turn?

- **24 layouts** — 12 tracks, each forward and reverse, every one a named
  silhouette (keyhole, horseshoe, figure-eight, anchor...) with a landmark
  building, corner name boards and one hidden dirt shortcut.
- **16 racers** — distinct colours, helmet stripes and stats; twelve line up
  per race, you start 8th, comebacks are the game.
- **9 original items** — ink pot, magnet, spring, smoke jar, glue blob,
  paper kite shield, brass bell, tar bucket, chili flask. Each reads before
  it hits: the icon and name float beside the holder's helmet.
- **144 named corners** — twelve per track, signposted at every bend entry.
- **6 cups** of two tracks each, in championship order.
- Drift with intent: hold SHIFT through a bend for blue, then orange sparks;
  release to spend the charge as a boost. Hits spin you exactly once.

## Play

Open `game/index.html` in a desktop browser, or serve the entry locally:

```
node serve.ts        # then open http://localhost:8080
```

Arrows / WASD drive, SHIFT drifts, SPACE fires the item, P pauses,
R restarts, V flips the track to its reverse layout in the menu.
Mouse steers while you hold UP; a click fires.

## Layout

- `game/src/data.js` — tracks, racers, items, corners, cups (all counts
  recounted from these tables).
- `game/src/track.js` — segment road building, item rows, shortcut, projection.
- `game/src/world.js` — race simulation: drift, keep-or-fire, AI, hits.
- `game/src/render.js` — pseudo-3D chase view, karts, HUD, minimap.
- `game/src/main.js` — menu, countdown, results, input, screenshot scenes.
- `main.ts` hands `game/` and `screenshots/` in with the vendored make.fun
  dossier library; `shots.json` lists the four screenshot scenes.

Built for make.fun "Make the best kart racer game"
(best-kart-racer-game-20261222-1600). MIT licensed; all art is drawn in code,
all names and items are original.
