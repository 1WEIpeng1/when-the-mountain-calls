# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/1WEIpeng1/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/1WEIpeng1/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for the [make.fun "When the Mountain Calls: The ASCII
Roguelike" bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
Pure text art, no library, no network: open `game/index.html` in a desktop
browser, or serve it with `node serve.ts` and visit http://localhost:8080.
Add `?seed=7` to replay a named pass — the same seed always builds the same
nine regions, quest, clue and gear.

## The climb

One adventurer (`@`) crosses a seeded mountain pass of **nine connected
regions** — Trailhead Pines, Shrine Steps, Scree Slopes, the Icefall, Wind
Gap, Lantern Dark, Chasm Bridges, Ember Shrines, Summit Vault — one keyboard
turn at a time. Each seed sets exactly one quest: recover the Sun Relic,
break the Bell Curse, or drive out the Hollow Beast. A shrine stone in
region 2 holds a **true clue**. **Gear gates danger**: the Brass Lantern
before the dark, Crampons before the Icefall gate, the Windcloak before the
Wind Gap, Rope & Pitons before the broken bridge, Ember Mitts before the
frozen gate. Settle the quest and the pass **changes behind you** — storm
snow, avalanche scree, cracked bridges, storm wraiths, telegraphed gusts —
for the walk home. Death is permadeath, and every run reports its outcome.

## The tactical choice

Beasts **telegraph their intent a turn early**, and the panel names it: a
scree goat paws the ground and charges down a lit lane; a pass wolf circles
to your flank and bites harder with a packmate near; a crag raven marks the
tile under you and dives onto it; a shrine sentinel aims down your row.
Every ordinary encounter is a real choice: sidestep the lane for free,
**brace** (B) to halve the hit and arm your next strike, **shove** (F +
direction) the beast into a brazier, thorns or the chasm, or **throw a
stone** (T + direction) to spoil its wind-up. Scree slides chargers, ice
slides you (unless you wear crampons), gusts shove everyone (unless you wear
the windcloak). Gear is not a stat stick; it changes which answers exist.

## How to play

- Move / attack: arrows, WASD, or vi keys (diagonals y/u/z/c)
- `.` wait · `B` brace · `F`+direction shove · `T`+direction throw stone
- `G` gear verb (lantern flare blinds, ember mitts burst) · `E` shrine stone / curse bell
- `1` eat a ration · `2` drink a tonic · `H` help · `R` restart seed · `N` new seed (after a run ends)
- Hunger, stamina, levels with a choice of perks, score, and a help screen included.

## Structure

`game/src/config.js` (regions, gear, beasts, terrain) · `random.js` (seeded
RNG) · `world.js` (the nine-region pass, quest, clue, storm) · `engine.js`
(turns, telegraphed intents, hazards, gear verbs, outcome) · `render.js`
(ASCII map, quest panel, intents, choices) · `input.js` (keyboard) ·
`shots.js` (deterministic screenshot staging from real game states) ·
`main.js` (boot). `main.ts` hands the entry in: it copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with make.fun's
vendored library. `node tests.mjs` runs the logic tests (connectivity over
50 seeds, gear-before-gate, FOV, charge/brace/shove/throw, quest, storm
return, win, permadeath).

Art is pure ASCII drawn by the game itself — no asset pack. Original work,
not a fork or port of any existing roguelike.

## Entry

- Owner: 1WEIpeng1
- Competition: u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890
- License: MIT

Built for make.fun — https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890
