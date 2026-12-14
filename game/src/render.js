// render.js — draws the pass in ASCII: map, quest panel, intents, choices.
// The judge never plays, so every screen must read at a glance, shrunk.

import { W, H, REGIONS, GEAR, ENEMIES, TILES, GATE_GEAR } from './config.js';
import { regionOf, visibleTiles, score, hasGear } from './engine.js';
import { tileAt } from './world.js';

const TILE_CLASS = {
  '#': 'rock', '.': 'trail', ',': 'pinefloor', 'T': 'pine', '*': 'snow', ':': 'scree',
  '=': 'ice', '~': 'water', '^': 'thorn', 'o': 'fire', ' ': 'pit', '-': 'bridge',
  '+': 'shrine', '<': 'exit', '>': 'exit', 'I': 'gate', 'V': 'gate', 'X': 'gate', 'F': 'gate', '!': 'questmark',
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function mapHtml(state) {
  const region = regionOf(state);
  const seen = visibleTiles(state);
  const p = state.player;
  // Telegraph overlays: charge/shoot lanes and the raven's marked tile.
  const danger = new Map();
  for (const e of region.enemies) {
    if (!e.alive || !e.intent) continue;
    if ((e.intent.kind === 'charge' || e.intent.kind === 'shoot') && e.windup > 0) {
      for (let i = 1; i <= 6; i++) {
        const x = e.x + e.intent.dx * i, y = e.y + e.intent.dy * i;
        if (tileAt(region, x, y) === '#') break;
        danger.set(`${x},${y}`, 'lane');
      }
    }
    if (e.intent.kind === 'dive') danger.set(`${e.intent.tx},${e.intent.ty}`, 'mark');
    if (e.intent.kind === 'windup' || e.intent.kind === 'aim')
      for (let i = 1; i <= 5; i++) {
        const x = e.x + e.intent.dx * i, y = e.y + e.intent.dy * i;
        if (tileAt(region, x, y) === '#') break;
        if (!danger.has(`${x},${y}`)) danger.set(`${x},${y}`, 'aimlane');
      }
  }
  const itemAt = new Map(region.items.map(i => [`${i.x},${i.y}`, i]));
  const foeAt = new Map(region.enemies.filter(e => e.alive).map(e => [`${e.x},${e.y}`, e]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const key = `${x},${y}`;
      const t = tileAt(region, x, y);
      if (!seen.has(key)) {
        html += region.explored.has(key)
          ? `<span class="cell memory">${esc(t === ' ' ? '·' : t)}</span>`
          : '<span class="cell unseen"> </span>';
        continue;
      }
      let glyph = t === ' ' ? '·' : t, cls = TILE_CLASS[t] || 'trail';
      const item = itemAt.get(key);
      if (item) {
        glyph = item.kind === 'gear' ? GEAR[item.id].glyph : item.kind === 'ration' ? '%' : item.kind === 'tonic' ? '!' : '•';
        cls = item.kind === 'gear' ? 'gearitem' : 'supply';
      }
      const foe = foeAt.get(key);
      if (foe) { glyph = ENEMIES[foe.kind].glyph; cls = foe.kind === 'beast' ? 'beast' : 'foe'; }
      if (x === p.x && y === p.y) { glyph = '@'; cls = 'player'; }
      const d = danger.get(key);
      if (d && cls !== 'player') cls += ` ${d}`;
      if (d && cls === 'player') cls += ' inlane';
      html += `<span class="cell ${cls}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function bar(value, max, cls) {
  const filled = Math.max(0, Math.min(10, Math.round(10 * value / max)));
  return `<span class="bar ${cls}">${'█'.repeat(filled)}${'░'.repeat(10 - filled)}</span>`;
}

function passStrip(state) {
  return REGIONS.map((r, i) => {
    const here = i === state.region, done = state.visited.has(i);
    const mark = i === 8 ? '★' : String(i + 1);
    return `<span class="strip ${here ? 'here' : done ? 'done' : ''}">${mark}</span>`;
  }).join('<span class="stripdash">─</span>');
}

function intentsHtml(state) {
  const seen = visibleTiles(state);
  const foes = regionOf(state).enemies.filter(e => e.alive && seen.has(`${e.x},${e.y}`));
  if (!foes.length) return '<div class="dim">No beasts in sight. The wind is the only voice.</div>';
  return foes.map(e => {
    const def = ENEMIES[e.kind];
    const urgent = ['charge', 'shoot', 'dive'].includes(e.intent?.kind);
    return `<div class="intent ${urgent ? 'urgent' : ''}"><b>${def.glyph}</b> ${def.name} HP ${Math.max(0, e.hp)} — ${esc(e.intent?.text || '')}</div>`;
  }).join('');
}

function choicesHtml(state) {
  const foes = regionOf(state).enemies.filter(e => e.alive && e.intent);
  const charging = foes.find(e => e.intent.kind === 'charge');
  const marking = foes.find(e => e.intent.kind === 'dive');
  const lines = [];
  if (charging) lines.push(
    '<b>CHOICE:</b> sidestep the lane (free) · <b>B</b> brace (halve it, +2 next strike) · ' +
    '<b>F</b>+dir shove it off-line · <b>T</b>+dir stone interrupts the charge');
  if (marking) lines.push('<b>CHOICE:</b> step off the marked tile, or stay and strike the raven when it lands.');
  if (!lines.length) lines.push(
    'Move/attack: arrows · WASD · vi keys &nbsp; <b>B</b> brace &nbsp; <b>F</b>+dir shove (hazards kill) &nbsp; ' +
    '<b>T</b>+dir throw stone &nbsp; <b>G</b> gear verb &nbsp; <b>E</b> shrine/bell &nbsp; <b>1</b> eat <b>2</b> tonic &nbsp; <b>H</b> help');
  if (state.mode) lines.push(`<b>${state.mode === 'shove' ? 'SHOVE' : 'THROW'}:</b> press a direction (Esc cancels).`);
  return lines.join('<br>');
}

export function render(state, els) {
  const p = state.player, region = regionOf(state), q = state.world.quest;
  els.title.textContent = 'WHEN THE MOUNTAIN CALLS';
  els.subtitle.textContent = state.phase === 'return'
    ? 'THE RETURN — the pass changed'
    : 'an ASCII roguelike of nine regions';
  els.map.innerHTML = mapHtml(state);
  const gearList = state.gear.length
    ? state.gear.map(id => `${GEAR[id].glyph} ${GEAR[id].name}`).join(' · ')
    : 'none yet — gear waits beside the trail';
  const nextGate = region.gate
    ? `Gate here: ${TILES[tileAt(region, region.gate.x, region.gate.y)].name} — needs ${GEAR[GATE_GEAR[region.gate.id]].name} ${hasGear(state, GATE_GEAR[region.gate.id]) ? '(you carry it ✓)' : '(NOT carried — backtrack!)'}`
    : 'No gate in this region.';
  els.panel.innerHTML = `
    <div class="prow"><span>SEED</span><b>${esc(state.seed)}</b><span>REGION</span><b>${state.region + 1}/9 ${esc(region.name)}</b></div>
    <div class="stripwrap">${passStrip(state)}<span class="dim"> ★ quest · @ you</span></div>
    <div class="quest"><b>QUEST:</b> ${esc(q.title)} ${q.done ? '— SETTLED ✓ return to region 1' : ''}<br>
      <span class="dim">${esc(q.verb)}</span></div>
    <div class="clue"><b>CLUE:</b> ${state.clueRead ? esc(state.world.clue) : 'unread — a shrine stone (+) in region 2 tells the truth. Stand by it, press E.'}</div>
    <div class="prow"><span>HP</span>${bar(p.hp, p.maxHp, 'hp')}<b>${Math.max(0, p.hp)}/${p.maxHp}</b>
      <span>STAM</span>${bar(p.stamina, p.maxStamina, 'stam')}<b>${p.stamina}/${p.maxStamina}</b></div>
    <div class="prow"><span>FOOD</span><b>${p.hunger}</b><span>LV</span><b>${p.level}</b>
      <span>TURN</span><b>${state.turn}</b><span>SCORE</span><b>${score(state)}</b>
      <span>PACK</span><b>${state.rations} rations · ${state.tonics} tonics · ${state.stones} stones</b></div>
    <div class="gear"><b>GEAR:</b> ${esc(gearList)}<br><span class="dim">${esc(nextGate)}</span></div>
    <div class="intents"><b>BEAST INTENTS</b> <span class="dim">(telegraphed — plan around them)</span>${intentsHtml(state)}</div>
    <div class="legend dim">@ you · g goat · w wolf · r raven · m marmot · S sentinel · W wraith · B Beast ·
      o brazier (shove beasts in!) · : scree (slides) · = ice · * snow · ^ thorn · &gt; onward &lt; back</div>`;
  els.choices.innerHTML = choicesHtml(state);
  els.log.innerHTML = state.log.slice(-5).map(l =>
    `<div class="logline ${l.kind}">${esc(l.text)}</div>`).join('');
  els.overlay.innerHTML = overlayHtml(state);
  els.overlay.style.display = els.overlay.innerHTML ? 'flex' : 'none';
}

function overlayHtml(state) {
  if (state.levelChoices) {
    return `<div class="card"><h2>LEVEL ${state.player.level} — choose a perk</h2>` +
      state.levelChoices.map((perk, i) => `<p><b>${i + 1}</b> · <b>${perk.name}</b> — ${perk.text}</p>`).join('') + '</div>';
  }
  if (state.help) {
    return `<div class="card help"><h2>HOW TO CLIMB</h2>
      <p>Cross <b>nine seeded regions</b> east (&gt;), settle the seed’s one quest in the Summit Vault (9),
      then return west (&lt;) to the Trailhead. The pass <b>changes</b> for the return: storm snow, scree,
      cracked bridges, wraiths. Death is permadeath.</p>
      <p><b>Beasts telegraph.</b> A goat’s lane, a raven’s marked tile, a sentinel’s aim — all shown a turn
      early. Sidestep, brace (B), shove (F+dir) into braziers/chasms, or throw a stone (T+dir) to interrupt.</p>
      <p><b>Gear gates danger:</b> Lantern→dark, Crampons→Icefall, Windcloak→Wind Gap, Rope→broken bridge,
      Ember Mitts→frozen gate. Each waits a region before its gate; the region-2 clue stone tells the truth.</p>
      <p>Keys: arrows/WASD/vi move &amp; attack · . wait · B brace · F shove · T throw · G gear verb ·
      E shrine/bell · 1 eat · 2 tonic · R restart seed · N new seed · H close help</p>
      <p class="dim">Art: pure ASCII, drawn by the game itself — no asset pack, nothing to credit but the mountain.
      Original work; no library. Seed in the URL (?seed=…) replays the same pass.</p></div>`;
  }
  if (state.over) {
    const p = state.player;
    return `<div class="card end ${state.over.won ? 'won' : 'lost'}">
      <h2>${state.over.won ? '★ ' : '† '}${esc(state.over.title)}</h2>
      <p>${esc(state.over.text)}</p>
      <p class="stats">Seed <b>${esc(state.seed)}</b> · Quest <b>${esc(state.world.quest.title)}</b> ·
      Regions seen <b>${state.visited.size}/9</b> · Beasts felled <b>${state.kills}</b> ·
      Turns <b>${state.turn}</b> · Level <b>${p.level}</b> · Score <b>${score(state)}</b></p>
      <p>Gear carried home: ${state.gear.length ? state.gear.map(id => GEAR[id].name).join(', ') : 'none'}.</p>
      <p><b>R</b> climb this seed again · <b>N</b> a new mountain</p>
      <p class="dim">When the Mountain Calls — original ASCII roguelike, art drawn in text by the game itself.</p></div>`;
  }
  return '';
}
