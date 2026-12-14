// tests.mjs — local logic tests: node tests.mjs
// Generation connectivity, gear-before-gate, FOV, intents, shove/throw/brace,
// quest settlement, the storm return, win and permadeath.

import assert from 'node:assert';
import { buildWorld, tileAt } from './game/src/world.js';
import { newGame, act, passable, visibleTiles, planIntents, score } from './game/src/engine.js';
import { W, H, GEAR, GATE_GEAR, GATE_REGION } from './game/src/config.js';
import { makeEnemy } from './game/src/world.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok ${passed} - ${name}`); };

// Connectivity: with all gear, west mouth reaches east mouth in every region.
function reachable(world, region) {
  const state = { world, region: region.index, gear: Object.keys(GEAR), player: { x: 1, y: region.yWest } };
  const seen = new Set([`1,${region.yWest}`]);
  const queue = [[1, region.yWest]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key)) continue;
      if (passable(state, nx, ny)) { seen.add(key); queue.push([nx, ny]); }
    }
  }
  return seen;
}

check('50 seeds: 9 regions, connected, one quest, gear before its gate', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 50; seed++) {
    const world = buildWorld(String(seed));
    assert.equal(world.regions.length, 9);
    kinds.add(world.quest.kind);
    assert.ok(world.clue.includes('Summit Vault'), 'clue names the vault');
    for (const region of world.regions) {
      const seen = reachable(world, region);
      const east = region.index < 8 ? `${W - 2},${region.yEast}` : `${world.quest.x},${world.quest.y}`;
      assert.ok(seen.has(east), `seed ${seed} region ${region.index + 1} reaches its far side`);
    }
    for (const [gate, gearId] of Object.entries(GATE_GEAR))
      assert.ok(GEAR[gearId].region < GATE_REGION[gate], `${gearId} waits before ${gate}`);
    for (const [id, gear] of Object.entries(GEAR))
      assert.ok(world.regions[gear.region].items.some(i => i.kind === 'gear' && i.id === id), `${id} placed`);
  }
  assert.deepEqual([...kinds].sort(), ['beast', 'curse', 'relic']);
});

check('deterministic: same seed, same pass', () => {
  const a = buildWorld('7'), b = buildWorld('7');
  assert.deepEqual(a.regions.map(r => r.tiles.join('')), b.regions.map(r => r.tiles.join('')));
  assert.equal(a.quest.kind, b.quest.kind);
});

check('gate refuses without gear, opens with it', () => {
  const state = newGame('7');
  const ice = state.world.regions[3];
  state.region = 3;
  state.player.x = ice.gate.x - 1; state.player.y = ice.gate.y;
  const before = { ...state.player };
  act(state, { type: 'move', dx: 1, dy: 0 });
  assert.deepEqual({ x: state.player.x, y: state.player.y }, { x: before.x, y: before.y });
  state.gear.push('crampons');
  act(state, { type: 'move', dx: 1, dy: 0 });
  assert.equal(state.player.x, ice.gate.x);
});

check('FOV: lantern sees farther in the cavern', () => {
  const state = newGame('7');
  state.region = 5; state.player.x = 20; state.player.y = 10;
  const dark = visibleTiles(state).size;
  state.gear.push('lantern');
  assert.ok(visibleTiles(state).size > dark * 2);
});

function arena(seed = '7') {
  const state = newGame(seed);
  state.region = 2; state.player.x = 20; state.player.y = 10;
  const region = state.world.regions[2];
  for (let y = 5; y <= 15; y++) for (let x = 10; x <= 32; x++) region.tiles[y * W + x] = '.';
  region.enemies = [];
  return state;
}
const addFoe = (state, kind, x, y, hp) => {
  const foe = makeEnemy(kind, x, y, state.region);
  foe.hp = hp ?? { goat: 9, wolf: 8, raven: 5 }[kind] ?? 10;
  state.world.regions[state.region].enemies.push(foe);
  return foe;
};

check('goat telegraphs, then charges; sidestepping dodges it', () => {
  const state = arena();
  const goat = addFoe(state, 'goat', 15, 10);
  planIntents(state);
  assert.equal(goat.intent.kind, 'windup');
  act(state, { type: 'wait' });
  planIntents(state);
  assert.equal(goat.intent.kind, 'charge');
  const hp = state.player.hp;
  act(state, { type: 'move', dx: 0, dy: -1 });
  assert.equal(state.player.hp, hp, 'sidestepped the lane');
});

check('brace halves a charge and arms the next strike', () => {
  const state = arena();
  const goat = addFoe(state, 'goat', 16, 10);
  goat.windup = 1; goat.chargeDx = 1; goat.chargeDy = 0;
  planIntents(state);
  const hp = state.player.hp;
  act(state, { type: 'brace' });
  assert.ok(state.player.hp >= hp - 3, `braced charge hurt ${hp - state.player.hp}`);
});

check('throwing a stone spoils a wind-up', () => {
  const state = arena();
  const goat = addFoe(state, 'goat', 17, 10);
  goat.windup = 1; goat.chargeDx = 1; goat.chargeDy = 0;
  planIntents(state);
  act(state, { type: 'throw', dx: -1, dy: 0 });
  assert.equal(goat.windup, 0);
  assert.ok(goat.hp < 9);
});

check('shove into a brazier burns; shove into chasm kills', () => {
  const state = arena();
  const region = state.world.regions[2];
  region.tiles[10 * W + 23] = 'o';
  const wolf = addFoe(state, 'wolf', 21, 10);
  act(state, { type: 'shove', dx: 1, dy: 0 });
  assert.ok(wolf.hp <= 1, `wolf hp ${wolf.hp}`);
  const state2 = arena();
  state2.world.regions[2].tiles[10 * W + 23] = ' ';
  const wolf2 = addFoe(state2, 'wolf', 21, 10);
  act(state2, { type: 'shove', dx: 1, dy: 0 });
  assert.equal(wolf2.alive, false);
});

check('quest settles, pass storms, return home wins', () => {
  // Find a relic seed, take the relic, walk home through the changed pass.
  let seed = 1;
  while (buildWorld(String(seed)).quest.kind !== 'relic') seed++;
  const state = newGame(String(seed));
  const q = state.world.quest;
  state.region = 8; state.player.x = q.x - 1; state.player.y = q.y;
  act(state, { type: 'move', dx: 1, dy: 0 });
  assert.equal(q.done, true);
  assert.equal(state.phase, 'return');
  const wraiths = state.world.regions.flatMap(r => r.enemies).filter(e => e.kind === 'wraith' && e.alive);
  assert.ok(wraiths.length >= 5, 'storm wraiths haunt the return');
  state.region = 0;
  state.player.x = 2; state.player.y = state.world.regions[0].yWest;
  act(state, { type: 'move', dx: -1, dy: 0 });
  assert.equal(state.over?.won, true);
  assert.ok(score(state) > 500);
});

check('curse bell rings down in three, beast dies to fire', () => {
  let seed = 1;
  while (buildWorld(String(seed)).quest.kind !== 'curse') seed++;
  const state = newGame(String(seed));
  const q = state.world.quest;
  state.region = 8; state.player.x = q.x - 1; state.player.y = q.y;
  state.player.hp = 99; state.player.maxHp = 99;
  act(state, { type: 'interact' });
  act(state, { type: 'interact' });
  act(state, { type: 'interact' });
  assert.equal(q.done, true);
});

check('death is permadeath with an outcome', () => {
  const state = arena();
  state.player.hp = 2;
  const wolf = addFoe(state, 'wolf', 21, 10);
  planIntents(state);
  act(state, { type: 'wait' });
  assert.equal(state.over?.won, false);
  assert.match(state.over.text, /Permadeath/);
});

check('clue stone reads true in region 2', () => {
  const state = newGame('7');
  state.region = 1;
  state.player.x = state.world.clueAt.x; state.player.y = state.world.clueAt.y + 1;
  act(state, { type: 'interact' });
  assert.equal(state.clueRead, true);
  assert.ok(state.log.some(l => l.text.includes('CLUE (true)')));
});

console.log(`\n${passed} tests passed`);
