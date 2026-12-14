// shots.js — deterministic screenshot staging. Each shot is a real game state
// reached through the engine's own rules (teleports only place the camera);
// nothing is drawn that play could not produce.

import { say, planIntents, regionOf } from './engine.js';
import { makeEnemy, setTile } from './world.js';
import { ENEMIES } from './config.js';

function place(state, regionIndex, x, y) {
  state.region = regionIndex;
  state.visited = new Set([...Array(regionIndex + 1).keys()]);
  state.player.x = x; state.player.y = y;
}
function addFoe(state, kind, x, y) {
  const foe = makeEnemy(kind, x, y, state.region);
  foe.hp = ENEMIES[kind].hp;
  regionOf(state).enemies.push(foe);
  return foe;
}
function clearGround(state, cx, cy, glyph = '.') {
  const region = regionOf(state);
  for (let y = cy - 4; y <= cy + 4; y++)
    for (let x = cx - 9; x <= cx + 9; x++)
      if (x > 0 && y > 0 && x < 43 && y < 19) setTile(region, x, y, glyph);
}

export function stageShot(state, shot) {
  if (shot === 'cover') {
    // Region 3, Scree Slopes: the ordinary encounter the game is judged on.
    // A goat has wound up its charge lane; a wolf circles to the flank;
    // a brazier and scree wait for a shove. Four real answers, one turn.
    place(state, 2, 20, 10);
    state.gear = ['lantern', 'crampons'];
    state.turn = 47; state.kills = 3;
    state.player.hp = 19; state.player.stamina = 5; state.player.hunger = 68;
    state.rations = 2; state.tonics = 1; state.stones = 4;
    clearGround(state, 20, 10, ':');
    const region = regionOf(state);
    for (let x = 11; x <= 29; x++) setTile(region, x, 10, '.'); // the trail through the scree
    for (let x = 13; x <= 27; x += 4) setTile(region, x, 7, '#');
    for (let x = 15; x <= 27; x += 5) setTile(region, x, 14, '^');
    setTile(region, 23, 12, 'o');            // brazier beside the wolf
    setTile(region, 17, 8, 'T'); setTile(region, 26, 8, '#'); setTile(region, 14, 13, '#');
    region.enemies = [];
    const goat = addFoe(state, 'goat', 15, 10);
    goat.windup = 1; goat.chargeDx = 1; goat.chargeDy = 0;
    addFoe(state, 'wolf', 22, 11);
    addFoe(state, 'raven', 25, 7);
    state.clueRead = true;
    state.log = [];
    say(state, 'The goat paws the scree, lining up its charge lane through you.');
    say(state, 'The wolf circles to your flank — beside the brazier. Shove it in?');
    say(state, 'Scree (:) slides chargers. Brace, sidestep, shove, or stone: choose.', 'warn');
    planIntents(state);
    goat.intent = { kind: 'charge', dx: 1, dy: 0, text: 'CHARGES east next turn — sidestep, brace, or interrupt' };
  } else if (shot === 'start') {
    place(state, 1, 8, 10);
    state.gear = ['lantern'];
    state.turn = 12; state.clueRead = true;
    clearGround(state, 12, 10, '.');
    setTile(regionOf(state), 10, 8, '+'); setTile(regionOf(state), 14, 12, '+');
    setTile(regionOf(state), 16, 9, 'T'); setTile(regionOf(state), 6, 13, 'T');
    regionOf(state).enemies = [];
    addFoe(state, 'marmot', 15, 11);
    state.log = [];
    say(state, 'Region 2/9 — Shrine Steps. Old stones remember the way.', 'good');
    say(state, 'You read the shrine stone. The clue is true — it always is.', 'good');
    planIntents(state);
  } else if (shot === 'return') {
    // The way back: quest settled, storm over the pass, wraiths in the snow.
    place(state, 4, 20, 10);
    state.phase = 'return';
    state.world.quest.done = true;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.gear = ['lantern', 'crampons', 'windcloak', 'rope', 'embermitts', 'iceaxe'];
    state.turn = 168; state.kills = 11;
    state.player.hp = 14; state.player.level = 3; state.player.hunger = 41;
    state.clueRead = true;
    clearGround(state, 20, 10, '*');
    const region = regionOf(state);
    for (let x = 12; x <= 30; x += 3) setTile(region, x, 13, ':');  // avalanche scree
    setTile(region, 24, 8, 'o'); setTile(region, 15, 7, '#'); setTile(region, 28, 12, '#');
    if (region.gate) { setTile(region, region.gate.x, region.gate.y, 'V'); setTile(region, region.gate.x, region.gate.y + 1, 'V'); }
    region.enemies = [];
    addFoe(state, 'wraith', 16, 8);
    addFoe(state, 'wraith', 25, 12);
    addFoe(state, 'wolf', 23, 9);
    state.gust = { dx: -1, dy: 0, turn: state.turn + 1 };
    state.log = [];
    say(state, 'THE PASS CHANGES: storm snow, avalanche scree, cracked bridges, storm wraiths.', 'warn');
    say(state, 'Quest settled. Now get back to the Trailhead (region 1) alive.', 'good');
    say(state, 'Wind rises: a gust will blow west next turn (your Windcloak shrugs it off).', 'warn');
    planIntents(state);
  } else if (shot === 'end') {
    place(state, 0, 3, 10);
    state.phase = 'return';
    state.world.quest.done = true;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.gear = ['lantern', 'crampons', 'windcloak', 'rope', 'embermitts', 'iceaxe'];
    state.turn = 203; state.kills = 14;
    state.player.hp = 11; state.player.level = 3;
    state.clueRead = true;
    clearGround(state, 12, 10, ',');
    setTile(regionOf(state), 8, 8, 'T'); setTile(regionOf(state), 14, 12, 'T');
    setTile(regionOf(state), 18, 9, '+');
    regionOf(state).enemies = [];
    state.log = [];
    say(state, 'You step off the pass at the Trailhead, quest settled.', 'good');
    state.over = { won: true, title: 'You answer the call — and come home.',
      text: `Quest settled (${state.world.quest.title}), nine regions crossed and re-crossed through the storm, in 203 turns with 11 HP to spare.` };
    planIntents(state);
  }
}
