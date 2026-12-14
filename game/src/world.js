// world.js — builds the seeded pass: nine connected regions, one quest,
// one true clue, gear placed before the danger it gates. Pure data, no DOM.

import { Rng, hashSeed } from './random.js';
import { W, H, REGIONS, GEAR, GATE_REGION, QUESTS } from './config.js';

const idx = (x, y) => y * W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

function blank(fill) { return new Array(W * H).fill(fill); }

function carvePath(rng, tiles, y0, y1, gateX) {
  // A winding two-wide trail from the west mouth to the east mouth.
  // It is the spine every region hangs on, so the pass is always walkable.
  let y = y0;
  const path = [];
  for (let x = 1; x < W - 1; x++) {
    const target = y0 + Math.round((y1 - y0) * (x / (W - 2)));
    if (y < target) y++; else if (y > target) y--;
    if (rng.chance(0.35)) y += rng.pick([-1, 0, 1]);
    y = Math.max(2, Math.min(H - 3, y));
    for (const dy of [0, 1]) {
      if (x !== gateX) tiles[idx(x, y + dy)] = '.';
      path.push({ x, y: y + dy });
    }
  }
  return path;
}

function scatter(rng, tiles, glyph, count, onlyOn) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 30) {
    const x = rng.int(1, W - 2), y = rng.int(1, H - 2);
    if (onlyOn.includes(tiles[idx(x, y)])) { tiles[idx(x, y)] = glyph; placed++; }
  }
}

function blob(rng, tiles, glyph, cx, cy, r, onlyOn) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      if (!inBounds(x, y) || x === 0 || y === 0 || x === W - 1 || y === H - 1) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + rng.int(-2, 2) && onlyOn.includes(tiles[idx(x, y)]))
        tiles[idx(x, y)] = glyph;
    }
}

const BIOME_FILL = {
  pines: ',', shrine: '.', scree: ':', ice: '=', wind: '*', cavern: '.',
  chasm: '.', ember: '.', summit: '*',
};

function buildRegion(seed, r) {
  const rng = new Rng(hashSeed(`${seed}:region:${r}`));
  const biome = REGIONS[r].biome;
  const tiles = blank('#');
  // Hollow out the interior, leaving rock teeth around the edges.
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++)
      tiles[idx(x, y)] = rng.chance(0.16) ? '#' : BIOME_FILL[biome];

  const gateEntry = Object.entries(GATE_REGION).find(([, gr]) => gr === r);
  const gateX = gateEntry ? rng.int(26, 32) : -1;
  const yWest = rng.int(6, H - 7), yEast = rng.int(6, H - 7);
  const path = carvePath(rng, tiles, yWest, yEast, gateX);
  // Clearings: a few open rooms off the spine for fights with room to move.
  for (let i = 0; i < 4; i++) {
    const c = rng.pick(path);
    blob(rng, tiles, biome === 'scree' ? ':' : '.', c.x + rng.int(-4, 4), c.y + rng.int(-3, 3), rng.int(2, 3), ['#', ',', '*', '=']);
  }
  // Biome dressing.
  if (biome === 'pines') { scatter(rng, tiles, 'T', 26, [',']); scatter(rng, tiles, '^', 5, [',']); }
  if (biome === 'shrine') { scatter(rng, tiles, '+', 7, ['.']); scatter(rng, tiles, 'T', 8, ['.']); }
  if (biome === 'scree') { scatter(rng, tiles, ':', 60, ['#']); scatter(rng, tiles, '^', 4, [':']); }
  if (biome === 'ice') { blob(rng, tiles, '=', 16, 10, 6, ['#', '.']); scatter(rng, tiles, '~', 10, ['=']); }
  if (biome === 'wind') { scatter(rng, tiles, '*', 70, ['#', '.']); }
  if (biome === 'cavern') { scatter(rng, tiles, 'o', 3, ['.']); }
  if (biome === 'chasm') {
    for (let y = 1; y < H - 1; y++) for (const x of [14, 15, 30, 31])
      if (tiles[idx(x, y)] !== '.') tiles[idx(x, y)] = ' ';
    for (const p of path) if ([14, 15, 30, 31].includes(p.x)) tiles[idx(p.x, p.y)] = '-';
  }
  if (biome === 'ember') { scatter(rng, tiles, 'o', 8, ['.']); scatter(rng, tiles, '^', 6, ['.']); }
  if (biome === 'summit') { scatter(rng, tiles, 'o', 4, ['*']); scatter(rng, tiles, '+', 5, ['*']); }

  // Mouths: west back, east onward (region 9's east is the vault wall).
  tiles[idx(1, yWest)] = '<'; tiles[idx(1, yWest + 1)] = '<';
  if (r < 8) { tiles[idx(W - 2, yEast)] = '>'; tiles[idx(W - 2, yEast + 1)] = '>'; }
  else { tiles[idx(W - 2, yEast)] = '#'; tiles[idx(W - 2, yEast + 1)] = '#'; }

  // The gate: a rock wall across the spine with one named way through.
  let gate = null;
  if (gateEntry) {
    const [gateId] = gateEntry;
    const glyph = { icegate: 'I', windgate: 'V', chasmgate: 'X', frozengate: 'F' }[gateId];
    const gy = path.find(p => p.x === gateX)?.y ?? 10;
    for (let y = 1; y < H - 1; y++) tiles[idx(gateX, y)] = '#';
    tiles[idx(gateX, gy)] = glyph;
    tiles[idx(gateX, gy + 1)] = glyph;
    gate = { id: gateId, x: gateX, y: gy };
  }
  return { index: r, name: REGIONS[r].name, biome, blurb: REGIONS[r].blurb,
           tiles, yWest, yEast, gate, path, explored: new Set(), items: [], enemies: [] };
}

function freeTileNear(rng, region, anchor, taken) {
  for (let tries = 0; tries < 200; tries++) {
    const x = anchor.x + rng.int(-3, 3), y = anchor.y + rng.int(-3, 3);
    if (!inBounds(x, y)) continue;
    const t = region.tiles[idx(x, y)];
    if (['.', ',', ':', '*', '='].includes(t) && !taken.has(`${x},${y}`)) {
      taken.add(`${x},${y}`); return { x, y };
    }
  }
  return { x: anchor.x, y: anchor.y };
}

const SPAWNS = [
  ['marmot', 'marmot'], ['marmot', 'wolf'], ['goat', 'goat', 'raven'],
  ['wolf', 'raven', 'goat'], ['wolf', 'wolf', 'raven'], ['sentinel', 'raven'],
  ['goat', 'raven', 'wolf'], ['sentinel', 'wolf', 'wolf'], ['sentinel'],
];

export function buildWorld(seedText) {
  const seed = String(seedText);
  const rng = new Rng(hashSeed(`${seed}:quest`));
  const questKind = ['relic', 'curse', 'beast'][hashSeed(seed) % 3];
  const regions = REGIONS.map((_, r) => buildRegion(seed, r));

  // Gear before its gate, beside the spine where a careful eye finds it.
  for (const [id, gear] of Object.entries(GEAR)) {
    const region = regions[gear.region];
    const r2 = new Rng(hashSeed(`${seed}:gear:${id}`));
    const anchor = region.path[r2.int(6, region.path.length - 8)];
    const taken = new Set(region.items.map(i => `${i.x},${i.y}`));
    const at = freeTileNear(r2, region, anchor, taken);
    region.items.push({ kind: 'gear', id, x: at.x, y: at.y });
  }
  // Supplies along the way.
  regions.forEach((region, r) => {
    const r2 = new Rng(hashSeed(`${seed}:supplies:${r}`));
    const taken = new Set(region.items.map(i => `${i.x},${i.y}`));
    for (const kind of ['ration', 'tonic', 'stones']) {
      if (r === 0 && kind !== 'ration') continue;
      const at = freeTileNear(r2, region, r2.pick(region.path), taken);
      region.items.push({ kind, x: at.x, y: at.y });
    }
  });

  // The clue stone in region 2 tells the truth, always.
  const clueRegion = regions[1];
  const clueAnchor = clueRegion.path[Math.floor(clueRegion.path.length / 3)];
  clueRegion.tiles[idx(clueAnchor.x, clueAnchor.y - 1)] = '+';
  const clue = makeClue(questKind);

  // Beasts, seeded per region, away from the mouths.
  regions.forEach((region, r) => {
    const r2 = new Rng(hashSeed(`${seed}:beasts:${r}`));
    const taken = new Set();
    for (const kind of SPAWNS[r]) {
      const anchor = region.path[r2.int(Math.floor(region.path.length / 3), region.path.length - 4)];
      const at = freeTileNear(r2, region, anchor, taken);
      region.enemies.push(makeEnemy(kind, at.x, at.y, r));
    }
  });

  // The quest itself, deep in the Summit Vault.
  const vault = regions[8];
  const qx = W - 6, qy = vault.yEast;
  for (let y = qy - 2; y <= qy + 2; y++)
    for (let x = qx - 2; x <= qx + 2; x++)
      if (inBounds(x, y) && vault.tiles[idx(x, y)] === '#') vault.tiles[idx(x, y)] = '*';
  vault.tiles[idx(qx, qy)] = '!';
  const quest = { kind: questKind, ...QUESTS[questKind], x: qx, y: qy, region: 8, done: false, channel: 0 };
  if (questKind === 'beast') vault.enemies.push(makeEnemy('beast', qx - 2, qy, 8));

  return { seed, regions, quest, clue, clueAt: { region: 1, x: clueAnchor.x, y: clueAnchor.y - 1 } };
}

function makeClue(kind) {
  const tail = 'Each gear waits one region before its gate.';
  if (kind === 'relic') return `“The Sun Relic rests in the Summit Vault (9), watched by a sentinel’s lit lane. Cross the lane between bolts, or throw a stone to spoil its aim. ${tail}”`;
  if (kind === 'curse') return `“The curse bell hangs in the Summit Vault (9). Stand beside it and ring it down three times (E); the storm will answer each ring. ${tail}”`;
  return `“The Hollow Beast dens in the Summit Vault (9) and fears fire: shove it toward braziers, or let its own charge carry it there. ${tail}”`;
}

let enemySeq = 0;
export function makeEnemy(kind, x, y, region) {
  return { id: ++enemySeq, kind, x, y, region, hp: null, intent: null, windup: 0, blind: 0, alive: true };
}

// The pass changes behind you: once the quest is settled, the storm takes it.
export function stormPass(world) {
  const rng = new Rng(hashSeed(`${world.seed}:storm`));
  for (const region of world.regions) {
    for (let i = 0; i < region.tiles.length; i++) {
      const t = region.tiles[i];
      if (t === ',' && rng.chance(0.5)) region.tiles[i] = '*';       // snow buries the pines’ floor
      else if (t === '.' && rng.chance(0.22)) region.tiles[i] = ':'; // avalanche scree on the trail
      else if (t === '-' && rng.chance(0.4)) region.tiles[i] = ':';  // bridges sag and crack
      else if (t === '~') region.tiles[i] = '=';                     // meltwater skins with ice
    }
    region.enemies = region.enemies.filter(e => e.alive);
    const taken = new Set(region.enemies.map(e => `${e.x},${e.y}`));
    const wraiths = region.index === 8 ? 0 : (region.index % 2 === 0 ? 2 : 1);
    for (let i = 0; i < wraiths; i++) {
      const at = freeTileNear(rng, region, rng.pick(region.path), taken);
      region.enemies.push(makeEnemy('wraith', at.x, at.y, region.index));
    }
    if (region.index >= 2 && region.index <= 7) {
      const at = freeTileNear(rng, region, rng.pick(region.path), taken);
      region.enemies.push(makeEnemy(rng.pick(['wolf', 'goat', 'raven']), at.x, at.y, region.index));
    }
  }
}

export function tileAt(region, x, y) {
  if (!inBounds(x, y)) return '#';
  return region.tiles[idx(x, y)];
}
export function setTile(region, x, y, glyph) { if (inBounds(x, y)) region.tiles[idx(x, y)] = glyph; }
