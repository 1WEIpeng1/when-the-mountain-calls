// engine.js — the turn itself: movement, telegraphed enemy intents, terrain
// hazards, gear verbs, the storm-changed return, permadeath and the outcome.
// Pure logic over world.js data; render.js only draws what this decides.

import { Rng, hashSeed } from './random.js';
import { W, H, TILES, ENEMIES, GEAR, GATE_GEAR, PERKS } from './config.js';
import { buildWorld, stormPass, tileAt, setTile, makeEnemy, inBounds } from './world.js';

export const DIRS = {
  north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0],
  northwest: [-1, -1], northeast: [1, -1], southwest: [-1, 1], southeast: [1, 1],
};

export function newGame(seedText) {
  const world = buildWorld(seedText);
  const start = world.regions[0];
  const state = {
    world, seed: String(seedText), region: 0,
    player: { x: 2, y: start.yWest, hp: 24, maxHp: 24, stamina: 6, maxStamina: 6,
              hunger: 90, level: 1, xp: 0, perks: [], braced: false },
    gear: [], rations: 2, tonics: 1, stones: 4,
    turn: 0, kills: 0, phase: 'out', over: null, mode: null, help: false,
    log: [], rng: new Rng(hashSeed(`${seedText}:play`)),
    gust: null, clueRead: false, visited: new Set([0]), levelChoices: null,
  };
  for (const region of world.regions)
    for (const e of region.enemies) e.hp = ENEMIES[e.kind].hp;
  say(state, 'The mountain calls. Cross nine regions, settle the quest, and come back through the storm.');
  say(state, `Quest: ${world.quest.title}. A true clue waits on a shrine stone in region 2.`);
  planIntents(state);
  return state;
}

export function say(state, text, kind = '') {
  state.log.push({ text, kind, turn: state.turn });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}
export const regionOf = state => state.world.regions[state.region];
export const hasGear = (state, id) => state.gear.includes(id);
export const enemyAt = (state, x, y) => regionOf(state).enemies.find(e => e.alive && e.x === x && e.y === y);

export function passable(state, x, y, who = 'player') {
  const t = tileAt(regionOf(state), x, y);
  const def = TILES[t];
  if (!def) return false;
  if (def.solid) return who === 'wraith' && t === '#';
  if (def.pit) return who === 'raven' || who === 'wraith';
  if (def.gate && who === 'player') return hasGear(state, GATE_GEAR[def.gate]);
  if (def.gate) return false;
  return true;
}

export function lineOfSight(state, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    if (tileAt(regionOf(state), x, y) === '#' || tileAt(regionOf(state), x, y) === 'T') return false;
  }
  return true;
}

export function visibleTiles(state) {
  const region = regionOf(state);
  const dark = region.biome === 'cavern';
  const radius = dark ? (hasGear(state, 'lantern') ? 8 : 3) : 16;
  const seen = new Set();
  const { x: px, y: py } = state.player;
  for (let y = py - radius; y <= py + radius; y++)
    for (let x = px - radius; x <= px + radius; x++) {
      if (!inBounds(x, y) || (x - px) ** 2 + (y - py) ** 2 > radius * radius) continue;
      if (lineOfSight(state, px, py, x, y)) { seen.add(`${x},${y}`); region.explored.add(`${x},${y}`); }
    }
  return seen;
}

// ---------- enemy intents: what each beast will do next, shown before it does it
export function planIntents(state) {
  const p = state.player;
  for (const e of regionOf(state).enemies) {
    if (!e.alive) { e.intent = null; continue; }
    const dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const sx = Math.sign(dx), sy = Math.sign(dy);
    e.intent = { kind: 'wait', text: 'watches you' };
    if (e.blind > 0) { e.intent = { kind: 'blind', text: 'blinded by lantern flare' }; continue; }
    switch (ENEMIES[e.kind].ai) {
      case 'flee':
        e.intent = dist <= 3
          ? { kind: 'flee', dx: -sx, dy: -sy, text: 'will bolt away — corner it for a ration' }
          : { kind: 'wait', text: 'grazes, ears up' };
        break;
      case 'charge':
        if (e.windup > 0) e.intent = { kind: 'charge', dx: e.chargeDx, dy: e.chargeDy,
          text: `CHARGES ${dirName(e.chargeDx, e.chargeDy)} next turn — sidestep, brace, or interrupt` };
        else if ((dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) && dist >= 2 && dist <= 5 && lineOfSight(state, e.x, e.y, p.x, p.y))
          e.intent = { kind: 'windup', dx: sx, dy: sy, text: `paws the ground, lining up ${dirName(sx, sy)}` };
        else e.intent = { kind: 'approach', dx: sx, dy: sy, text: 'trot toward you, looking for a lane' };
        break;
      case 'flank': {
        const pack = regionOf(state).enemies.some(o => o !== e && o.alive && o.kind === 'wolf' &&
          Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) <= 1);
        if (dist === 1) e.intent = { kind: 'bite', text: pack ? 'bites HARD (packmate beside you)' : 'bites' };
        else {
          const side = Math.abs(dx) >= Math.abs(dy) ? { x: p.x, y: p.y + (e.y <= p.y ? -1 : 1) } : { x: p.x + (e.x <= p.x ? -1 : 1), y: p.y };
          e.intent = { kind: 'flank', tx: side.x, ty: side.y, text: 'circles to your flank' };
        }
        break;
      }
      case 'dive':
        if (e.windup > 0) e.intent = { kind: 'dive', tx: e.markX, ty: e.markY,
          text: `dives onto the marked tile (${e.markX},${e.markY}) — move off it` };
        else if (dist <= 6) e.intent = { kind: 'mark', tx: p.x, ty: p.y, text: 'marks the tile under you' };
        else e.intent = { kind: 'approach', dx: sx, dy: sy, text: 'wings closer' };
        break;
      case 'shoot':
        if (e.windup > 0) e.intent = { kind: 'shoot', dx: e.chargeDx, dy: e.chargeDy,
          text: `looses a bolt ${dirName(e.chargeDx, e.chargeDy)} down the lit lane` };
        else if ((dx === 0 || dy === 0) && dist <= 8 && lineOfSight(state, e.x, e.y, p.x, p.y))
          e.intent = { kind: 'aim', dx: sx, dy: sy, text: 'draws a bead along your row/column' };
        else e.intent = { kind: 'wait', text: 'stands stone-still, watching the lane' };
        break;
      case 'phase':
        e.intent = dist === 1 ? { kind: 'drain', text: 'reaches through you — drains stamina and HP' }
                               : { kind: 'approach', dx: sx, dy: sy, text: 'drifts through rock toward you' };
        break;
      case 'beast':
        if (e.windup > 0) e.intent = { kind: 'charge', dx: e.chargeDx, dy: e.chargeDy,
          text: `the Beast CHARGES ${dirName(e.chargeDx, e.chargeDy)} — a brazier in its path would hurt it` };
        else if (dist === 1) e.intent = { kind: 'bite', text: 'rears to bite' };
        else if ((dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) && dist <= 6 && lineOfSight(state, e.x, e.y, p.x, p.y))
          e.intent = { kind: 'windup', dx: sx, dy: sy, text: 'lowers its head, lining up a charge' };
        else e.intent = { kind: 'approach', dx: sx, dy: sy, text: 'stalks closer' };
        break;
    }
  }
}
function dirName(dx, dy) {
  return { '0,-1': 'north', '0,1': 'south', '-1,0': 'west', '1,0': 'east',
           '-1,-1': 'northwest', '1,-1': 'northeast', '-1,1': 'southwest', '1,1': 'southeast' }[`${dx},${dy}`] || '';
}

// ---------- player actions. Each returns true if the turn was spent.
export function act(state, action) {
  if (state.over) return false;
  if (state.levelChoices) {
    if (action.type === 'perk') return choosePerk(state, action.index);
    return false;
  }
  let spent = false;
  if (action.type !== 'move' && action.type !== 'brace') state.player.braced = false;
  if (action.type === 'move') spent = movePlayer(state, action.dx, action.dy);
  else if (action.type === 'wait') { say(state, 'You wait, breath fogging.'); spent = true; }
  else if (action.type === 'brace') spent = brace(state);
  else if (action.type === 'shove') spent = shove(state, action.dx, action.dy);
  else if (action.type === 'throw') spent = throwStone(state, action.dx, action.dy);
  else if (action.type === 'gear') spent = useGear(state);
  else if (action.type === 'eat') spent = eat(state);
  else if (action.type === 'tonic') spent = tonic(state);
  else if (action.type === 'interact') spent = interact(state);
  if (spent && !state.over) endTurn(state);
  return spent;
}

function movePlayer(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) { attack(state, foe); return true; }
  p.braced = false;
  const t = tileAt(regionOf(state), nx, ny);
  const def = TILES[t];
  if (def?.gate && !hasGear(state, GATE_GEAR[def.gate])) {
    const gear = GEAR[GATE_GEAR[def.gate]];
    say(state, `The ${def.name} stops you. You need the ${gear.name} — ${gear.blurb} Backtrack and fetch it.`, 'warn');
    return false;
  }
  if (def?.pit) { say(state, 'The chasm yawns. Only the bridge — or wings — cross here.', 'warn'); return false; }
  if (!passable(state, nx, ny)) { say(state, `Blocked by ${def?.name || 'rock'}.`); return false; }
  p.x = nx; p.y = ny;
  if (def?.snow && p.stamina > 0) p.stamina = Math.max(0, p.stamina - 0); // snow tires via hunger, below
  slide(state, dx, dy);
  stepOn(state);
  return true;
}

function slide(state, dx, dy) {
  const p = state.player;
  const sure = hasGear(state, 'crampons') || p.perks.includes('surefoot');
  let guard = 0;
  while (guard++ < 8) {
    const t = tileAt(regionOf(state), p.x, p.y);
    const isIce = TILES[t]?.ice, isScree = TILES[t]?.scree;
    if (isIce && !sure) {
      const nx = p.x + dx, ny = p.y + dy;
      if (passable(state, nx, ny) && !enemyAt(state, nx, ny)) { p.x = nx; p.y = ny; say(state, 'Ice takes your feet — you slide!', 'warn'); continue; }
      say(state, 'You skid to a stop against the rock.', 'warn'); break;
    }
    if (isScree && !p.perks.includes('surefoot') && state.rng.chance(0.35)) {
      const nx = p.x + dx, ny = p.y + dy;
      if (passable(state, nx, ny) && !enemyAt(state, nx, ny)) { p.x = nx; p.y = ny; say(state, 'Scree shifts under you — one extra step.', 'warn'); }
      break;
    }
    break;
  }
}

function stepOn(state) {
  const p = state.player, region = regionOf(state);
  const t = tileAt(region, p.x, p.y);
  if (TILES[t]?.thorn) { hurt(state, 1, 'Thorn scrub tears at you'); }
  const i = region.items.findIndex(it => it.x === p.x && it.y === p.y);
  if (i >= 0) {
    const item = region.items.splice(i, 1)[0];
    if (item.kind === 'gear') {
      state.gear.push(item.id);
      const g = GEAR[item.id];
      say(state, `GEAR: ${g.name} — ${g.verb}.`, 'good');
    } else if (item.kind === 'ration') { state.rations++; say(state, 'Picked up a trail ration (key 1 eats).', 'good'); }
    else if (item.kind === 'tonic') { state.tonics++; say(state, 'Picked up a pine tonic (key 2 drinks, +8 HP).', 'good'); }
    else if (item.kind === 'stones') { state.stones += 3; say(state, 'Pocketed 3 throwing stones (T, then direction).', 'good'); }
  }
  if (t === '>' && state.region < 8) travel(state, state.region + 1, 'west');
  else if (t === '<') {
    if (state.region === 0) {
      if (state.phase === 'return' && state.world.quest.done) win(state);
      else say(state, 'The trailhead. The quest is not settled — the mountain is still calling.', 'warn');
    } else travel(state, state.region - 1, 'east');
  }
  const q = state.world.quest;
  if (state.region === 8 && p.x === q.x && p.y === q.y && q.kind === 'relic' && !q.done) settleQuest(state, 'You lift the Sun Relic. It is warm as a held hand.');
}

function travel(state, to, fromSide) {
  state.region = to;
  state.visited.add(to);
  const region = regionOf(state);
  const y = fromSide === 'west' ? region.yWest : region.yEast;
  state.player.x = fromSide === 'west' ? 2 : W - 3;
  state.player.y = y;
  say(state, `Region ${to + 1}/9 — ${region.name}. ${region.blurb}`, 'good');
  if (region.gate && !hasGear(state, GATE_GEAR[region.gate.id]))
    say(state, `Ahead: a ${TILES[tileAt(region, region.gate.x, region.gate.y)].name}. It wants the ${GEAR[GATE_GEAR[region.gate.id]].name}.`, 'warn');
  planIntents(state);
}

function attack(state, foe) {
  const p = state.player;
  let dmg = state.rng.int(3, 5) + (hasGear(state, 'iceaxe') ? 3 : 0) + (p.perks.includes('heavyhand') ? 2 : 0);
  if (p.braced) { dmg += 2; p.braced = false; say(state, 'From your brace, you strike first and hard.'); }
  damageEnemy(state, foe, dmg, `You hit the ${ENEMIES[foe.kind].name}`);
}

export function damageEnemy(state, foe, dmg, how) {
  foe.hp -= dmg;
  if (foe.hp <= 0 && foe.alive) {
    foe.alive = false; foe.intent = null;
    state.kills++;
    say(state, `${how} for ${dmg} — the ${ENEMIES[foe.kind].name} falls.`, 'good');
    gainXp(state, ENEMIES[foe.kind].xp);
    if (foe.kind === 'beast' && state.world.quest.kind === 'beast' && !state.world.quest.done)
      settleQuest(state, 'The Hollow Beast crashes down and is still. The pass exhales.');
    if (foe.kind === 'marmot') { state.rations++; say(state, 'It was hoarding a ration. Now it is yours.', 'good'); }
  } else {
    say(state, `${how} for ${dmg}. (${ENEMIES[foe.kind].name} HP ${Math.max(0, foe.hp)})`);
    if (foe.windup > 0) { foe.windup = 0; say(state, `Its wind-up is spoiled!`, 'good'); }
  }
}

function gainXp(state, xp) {
  const p = state.player;
  p.xp += xp;
  if (p.xp >= p.level * 6) {
    p.xp -= p.level * 6; p.level++;
    state.levelChoices = PERKS.filter(perk => !p.perks.includes(perk.id));
    if (state.levelChoices.length === 0) { p.maxHp += 4; p.hp += 4; state.levelChoices = null; }
    else say(state, `Level ${p.level}! Choose a perk (1–${state.levelChoices.length}).`, 'good');
  }
}
function choosePerk(state, index) {
  const perk = state.levelChoices[index];
  if (!perk) return false;
  const p = state.player;
  p.perks.push(perk.id);
  if (perk.id === 'hearty') { p.maxHp += 8; p.hp = Math.min(p.maxHp, p.hp + 8); }
  if (perk.id === 'surefoot') { p.maxStamina += 2; p.stamina += 2; }
  say(state, `Perk: ${perk.name} — ${perk.text}.`, 'good');
  state.levelChoices = null;
  return false; // choosing is free; the turn resumes
}

function brace(state) {
  const p = state.player;
  if (p.stamina < 1) { say(state, 'Too winded to brace. Eat, or wait.', 'warn'); return false; }
  p.stamina -= 1; p.braced = true;
  say(state, 'You brace: charges and gusts halve, your next strike gains +2.');
  return true;
}

function shove(state, dx, dy) {
  const p = state.player;
  if (p.stamina < 2) { say(state, 'Shoving needs 2 stamina.', 'warn'); return false; }
  const foe = enemyAt(state, p.x + dx, p.y + dy);
  if (!foe) { say(state, 'Nothing there to shove.'); return false; }
  p.stamina -= 2;
  const range = hasGear(state, 'rope') ? 3 : 2;
  let moved = 0;
  for (let i = 0; i < range; i++) {
    const nx = foe.x + dx, ny = foe.y + dy;
    const t = tileAt(regionOf(state), nx, ny);
    if (TILES[t]?.fire) { damageEnemy(state, foe, 7, `You shove the ${ENEMIES[foe.kind].name} into the brazier`); return true; }
    if (TILES[t]?.pit && foe.kind !== 'raven') { foe.hp = 0; damageEnemy(state, foe, 99, `You shove the ${ENEMIES[foe.kind].name} into the chasm`); return true; }
    if (!passable(state, nx, ny, foe.kind) || enemyAt(state, nx, ny)) break;
    foe.x = nx; foe.y = ny; moved++;
    if (TILES[tileAt(regionOf(state), foe.x, foe.y)]?.thorn) damageEnemy(state, foe, 3, 'Thorns rake it');
  }
  if (foe.alive) {
    if (moved === 0 && (hasGear(state, 'iceaxe') || p.perks.includes('heavyhand')))
      damageEnemy(state, foe, 3, 'Pinned against rock, it takes the shove');
    else say(state, `You shove the ${ENEMIES[foe.kind].name} ${moved} tile${moved === 1 ? '' : 's'} back.`);
    if (foe.windup > 0) { foe.windup = 0; say(state, 'Its wind-up is spoiled!', 'good'); }
  }
  return true;
}

function throwStone(state, dx, dy) {
  const p = state.player;
  if (state.stones < 1) { say(state, 'No stones left. The scree owes you some.', 'warn'); return false; }
  state.stones--;
  for (let i = 1; i <= 5; i++) {
    const x = p.x + dx * i, y = p.y + dy * i;
    if (tileAt(regionOf(state), x, y) === '#') { say(state, 'The stone cracks off rock.'); return true; }
    const foe = enemyAt(state, x, y);
    if (foe) { damageEnemy(state, foe, 3, `Your stone cracks the ${ENEMIES[foe.kind].name}`); return true; }
  }
  say(state, 'The stone sails into the white.');
  return true;
}

function useGear(state) {
  const p = state.player;
  if (hasGear(state, 'embermitts') && p.stamina >= 2) {
    p.stamina -= 2;
    let hit = 0;
    for (const e of regionOf(state).enemies)
      if (e.alive && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 1) { damageEnemy(state, e, 4, 'Ember burst scorches it'); hit++; }
    say(state, hit ? 'Embers burst from your mitts.' : 'Embers burst — nothing close enough to scorch.');
    return true;
  }
  if (hasGear(state, 'lantern') && p.stamina >= 2) {
    p.stamina -= 2;
    let hit = 0;
    for (const e of regionOf(state).enemies)
      if (e.alive && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 3) { e.blind = 2; e.windup = 0; hit++; }
    say(state, `Lantern flare! ${hit} beast${hit === 1 ? '' : 's'} blinded for 2 turns.`, 'good');
    return true;
  }
  say(state, 'No gear verb ready: the Lantern flares (G), Ember Mitts burst (G) — each costs 2 stamina.', 'warn');
  return false;
}

function eat(state) {
  if (state.rations < 1) { say(state, 'No rations. Marmots hoard them; shrines of supplies lie by the trail.', 'warn'); return false; }
  state.rations--;
  state.player.hunger = Math.min(100, state.player.hunger + 45);
  state.player.stamina = state.player.maxStamina;
  say(state, 'You eat. Warmth returns to your hands.', 'good');
  return true;
}
function tonic(state) {
  if (state.tonics < 1) { say(state, 'No tonics left.', 'warn'); return false; }
  state.tonics--;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8);
  say(state, 'Pine tonic: +8 HP. It tastes like a forest floor, in a good way.', 'good');
  return true;
}

function interact(state) {
  const p = state.player, world = state.world;
  const near = (x, y) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= 1;
  if (state.region === world.clueAt.region && near(world.clueAt.x, world.clueAt.y)) {
    state.clueRead = true;
    say(state, `CLUE (true): ${world.clue}`, 'good');
    return true;
  }
  const q = world.quest;
  if (state.region === 8 && near(q.x, q.y) && q.kind === 'curse' && !q.done) {
    q.channel++;
    say(state, `You ring the curse bell down… ${q.channel}/3. The storm answers.`, 'warn');
    if (q.channel >= 3) settleQuest(state, 'The third ring cracks the bell. The curse lets go of the mountain.');
    else {
      const wraith = makeEnemy('wraith', q.x - 3, q.y + (q.channel === 1 ? -2 : 2), 8);
      wraith.hp = ENEMIES.wraith.hp;
      regionOf(state).enemies.push(wraith);
    }
    return true;
  }
  if (state.region === 8 && near(q.x, q.y) && q.kind === 'relic' && !q.done) {
    settleQuest(state, 'You lift the Sun Relic. It is warm as a held hand.');
    return true;
  }
  say(state, 'Nothing to use here. E reads shrine stones and rings the curse bell.');
  return false;
}

function settleQuest(state, how) {
  state.world.quest.done = true;
  state.phase = 'return';
  stormPass(state.world);
  for (const region of state.world.regions)
    for (const e of region.enemies) if (e.hp === null) e.hp = ENEMIES[e.kind].hp;
  say(state, how, 'good');
  say(state, 'THE PASS CHANGES: storm snow, avalanche scree, cracked bridges, storm wraiths. Get back to the Trailhead (region 1, west edge) alive.', 'warn');
}

function hurt(state, dmg, how) {
  const p = state.player;
  if (p.braced) dmg = Math.max(1, Math.ceil(dmg / 2));
  p.hp -= dmg;
  say(state, `${how} — ${dmg} damage. (HP ${Math.max(0, p.hp)}/${p.maxHp})`, 'bad');
  if (p.hp <= 0 && !state.over) {
    state.over = { won: false, title: 'The mountain keeps you.',
      text: `You fell in region ${state.region + 1} (${regionOf(state).name}) on turn ${state.turn}, quest ${state.world.quest.done ? 'settled but the return undid you' : 'unsettled'}. Permadeath: this run is over.` };
    say(state, state.over.title, 'bad');
  }
}

function win(state) {
  state.over = { won: true, title: 'You answer the call — and come home.',
    text: `Quest settled (${state.world.quest.title}), nine regions crossed and re-crossed through the storm, in ${state.turn} turns with ${state.player.hp} HP to spare.` };
  say(state, state.over.title, 'good');
}

export function score(state) {
  return state.kills * 25 + state.visited.size * 40 + (state.world.quest.done ? 300 : 0)
    + (state.over?.won ? 500 + state.player.hp * 10 : 0) - Math.floor(state.turn / 4);
}

// ---------- the beasts answer
function endTurn(state) {
  state.turn++;
  const p = state.player;
  if (p.stamina < p.maxStamina && state.turn % 2 === 0) p.stamina++;
  p.hunger = Math.max(0, p.hunger - 1);
  if (p.hunger === 0) hurt(state, 1, 'Hunger gnaws you');
  else if (p.hunger === 25) say(state, 'You are hungry. Key 1 eats a ration.', 'warn');

  // Wind: telegraphed one turn ahead in the Wind Gap and everywhere on the return.
  const windy = regionOf(state).biome === 'wind' || state.phase === 'return';
  if (windy && state.gust && state.gust.turn === state.turn) applyGust(state);
  state.gust = windy && state.turn % 4 === 3
    ? { dx: state.rng.pick([-1, 1]), dy: 0, turn: state.turn + 1 } : null;
  if (state.gust) say(state, `Wind rises: a gust will blow ${state.gust.dx < 0 ? 'west' : 'east'} next turn${hasGear(state, 'windcloak') ? ' (your Windcloak shrugs it off)' : p.braced ? ' (you are braced)' : ' — brace (B) or stand by rock'}.`, 'warn');

  for (const e of [...regionOf(state).enemies]) {
    if (!e.alive || state.over) continue;
    if (e.blind > 0) { e.blind--; continue; }
    executeIntent(state, e);
  }
  planIntents(state);
}

function applyGust(state) {
  const p = state.player;
  const { dx, dy } = state.gust;
  if (!hasGear(state, 'windcloak') && !p.braced) {
    const nx = p.x + dx, ny = p.y + dy;
    if (passable(state, nx, ny) && !enemyAt(state, nx, ny)) { p.x = nx; p.y = ny; say(state, 'The gust shoves you sideways!', 'warn'); stepOn(state); }
    else say(state, 'The gust slams you against the rock — you hold.');
  } else say(state, 'The gust tears past; you hold your ground.');
  for (const e of regionOf(state).enemies) {
    if (!e.alive || e.kind === 'sentinel' || e.kind === 'wraith') continue;
    const nx = e.x + dx, ny = e.y + dy;
    if (passable(state, nx, ny, e.kind) && !enemyAt(state, nx, ny) && !(nx === p.x && ny === p.y)) { e.x = nx; e.y = ny; }
  }
}

function stepToward(state, e, tx, ty) {
  const options = Object.values(DIRS)
    .map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy }))
    .filter(c => passable(state, c.x, c.y, e.kind) && !enemyAt(state, c.x, c.y) &&
                 !(c.x === state.player.x && c.y === state.player.y))
    .sort((a, b) => (Math.max(Math.abs(a.x - tx), Math.abs(a.y - ty))) - (Math.max(Math.abs(b.x - tx), Math.abs(b.y - ty))));
  if (options[0]) { e.x = options[0].x; e.y = options[0].y; }
}

function executeIntent(state, e) {
  const p = state.player;
  const it = e.intent;
  if (!it) return;
  const dist = Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y));
  const def = ENEMIES[e.kind];
  switch (it.kind) {
    case 'flee': {
      const nx = e.x + it.dx, ny = e.y + it.dy;
      if (passable(state, nx, ny, e.kind) && !enemyAt(state, nx, ny)) { e.x = nx; e.y = ny; }
      else if (dist === 1) {
        hurt(state, 1, 'The cornered marmot nips you');
        if (state.rations > 0 && state.rng.chance(0.4)) { state.rations--; say(state, 'It snatches a ration and is gone!', 'bad'); e.alive = false; }
      }
      break;
    }
    case 'windup': case 'aim': case 'mark':
      e.windup = 1; e.chargeDx = it.dx; e.chargeDy = it.dy;
      if (it.kind === 'mark') { e.markX = it.tx; e.markY = it.ty; }
      break;
    case 'charge': {
      e.windup = 0;
      let steps = 0;
      while (steps++ < 5) {
        const nx = e.x + it.dx, ny = e.y + it.dy;
        if (nx === p.x && ny === p.y) { hurt(state, def.dmg + (steps >= 3 ? 2 : 0), `The ${def.name} charges into you`); break; }
        const t = tileAt(regionOf(state), nx, ny);
        if (TILES[t]?.fire) { e.x = nx; e.y = ny; damageEnemy(state, e, 7, `Its charge carries the ${def.name} into the brazier`); break; }
        if (TILES[t]?.pit) { e.x = nx; e.y = ny; damageEnemy(state, e, 99, `Its charge carries the ${def.name} into the chasm`); break; }
        if (!passable(state, nx, ny, e.kind) || enemyAt(state, nx, ny)) {
          if (steps >= 2) damageEnemy(state, e, 3, `The ${def.name} crashes into rock`);
          break;
        }
        e.x = nx; e.y = ny;
        if (TILES[tileAt(regionOf(state), e.x, e.y)]?.scree && state.rng.chance(0.5)) {
          say(state, `Scree betrays the ${def.name} — it skids past its line!`, 'good');
        }
      }
      break;
    }
    case 'dive':
      e.windup = 0;
      if (p.x === it.tx && p.y === it.ty) hurt(state, def.dmg, 'The raven dives onto you');
      else say(state, 'The raven dives onto empty stone where you stood.');
      if (passable(state, it.tx, it.ty, e.kind) && !enemyAt(state, it.tx, it.ty) && !(it.tx === p.x && it.ty === p.y)) { e.x = it.tx; e.y = it.ty; }
      break;
    case 'shoot': {
      e.windup = 0;
      for (let i = 1; i <= 8; i++) {
        const x = e.x + it.dx * i, y = e.y + it.dy * i;
        if (tileAt(regionOf(state), x, y) === '#') break;
        if (x === p.x && y === p.y) { hurt(state, def.dmg, 'The sentinel’s bolt finds you'); break; }
      }
      break;
    }
    case 'bite': {
      if (dist === 1) {
        const pack = regionOf(state).enemies.some(o => o !== e && o.alive && o.kind === 'wolf' &&
          Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) <= 1);
        hurt(state, def.dmg + (pack && e.kind === 'wolf' ? 2 : 0), `The ${def.name} bites`);
      } else stepToward(state, e, p.x, p.y);
      break;
    }
    case 'drain':
      if (dist === 1) { p.stamina = Math.max(0, p.stamina - 2); hurt(state, def.dmg, 'The wraith reaches through you'); }
      else stepToward(state, e, p.x, p.y);
      break;
    case 'flank': stepToward(state, e, it.tx, it.ty); break;
    case 'approach': if (dist > 1 || e.kind === 'wraith') stepToward(state, e, p.x, p.y); break;
  }
}

export { setTile };
