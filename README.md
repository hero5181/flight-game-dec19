# Ember Run 🏮

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/hero5181/flight-game-dec19/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/hero5181/flight-game-dec19/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original lantern-lit flight game for the desktop browser, entered in
make.fun's [best flight game](https://make.fun/bounty/best-flight-game-20261219-1200)
bounty. **Five sorties, one small plane, and a route of fires to relight
before dark.**

You are the courier of the Ember Run. From Ember Harbour at dawn to the
snow cap of Ember Peak at dusk, thread the gold rings over harbours,
canyons, a storm reef and a night market, flare the storm crows off your
tail, and land on each lit strip to earn a fitting for the next leg. On
the last sortie the Gale Warden itself guards the fire.

## How it flies

- **Real flight discipline** — throttle, airspeed, altitude, heading,
  vertical speed and attitude all live on lit instruments: compass tape,
  altitude/speed tapes, throttle/fuel/hull gauges, artificial horizon.
  Climb too steep on low power and you stall; dive past 222 kt and the
  airframe starts to complain. Fuel burns with throttle, so every sortie
  is a decision, not just a steering test.
- **Five sorties, five skies** — Ember Harbour (dawn), Kite Canyon
  (gusts between the walls), Storm Reef (rain, crow squadrons), Night
  Market (lantern rooftops, moonlit final), Ember Peak (the Warden).
  Each has its own palette, wind, ring count and fuel budget.
- **Enemy AI** — storm crows hunt with lagged pursuit and strike your
  wing; your sun flare (Space, 4 s recharge) scatters them for points.
  The Gale Warden weaves, swoops and takes five flares to drive off.
- **Landings that grade you** — every sortie ends on final: centre up on
  Runway 27, hold 70–110 kt, sink gently past the PAPI lights.
  GREASED IT / SMOOTH / BOUNCY / HARD ARRIVAL / OFF STRIP, with hull
  consequences to match.
- **Upgrade draft** — after each landing, pick 1 of 3 fittings: Ember
  Engine, Kite Wings, Long Tank, Patch & Polish, Sun Flare, Ember Magnet.
- **Settlement** — finish the route for an S/A/B/C grade with full stats
  (score, rings, best combo, embers, crows, every landing, hull left);
  lose the plane and the dusk keeps the route.
- **Seeded and verifiable** — `?seed=anything` reproduces a route; the
  rules engine is DOM-free and was balance-tested with an autopilot bot
  over 20 simulated routes (19 wins, ~15 of 36 rings threaded).
  Screenshot states: `?shot=cover|play|landing|win`.

## Controls

- `←` `→` / `A` `D` bank · `↑` `↓` / `W` `S` pitch (mouse steers too)
- `Shift` / `Ctrl` throttle up/down · `Space` flare
- `Enter` take off · `1`–`3` pick a fitting · `P` pause · `M` mute · `R` restart

## Run it

Static files, no build step, no network, no asset files — every island,
cloud, crow and instrument is drawn procedurally on canvas, and the engine
hum and chimes are synthesized WebAudio:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

or serve `game/` with any static HTTP server and open `index.html`.

## Layout

- `game/index.html`, `game/style.css` — page frame
- `game/src/levels.js` — the five sorties, palettes and upgrade pool (data)
- `game/src/engine.js` — DOM-free rules: flight model, crow AI, landings, draft
- `game/src/draw.js` — the whole frame as a draw list (canvas + screenshots share it)
- `game/src/shots.js` — deterministic staged states for screenshots
- `game/src/audio.js` — synthesized engine hum and effects
- `game/src/rng.js` — seeded RNG
- `game/src/main.js` — input, canvas painting, announcements
- `main.ts` — copies `game/` + `screenshots/` to the output, writes dossier
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

MIT licensed. Built for [make.fun](https://make.fun).
