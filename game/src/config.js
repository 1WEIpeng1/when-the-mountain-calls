// config.js — the mountain's cast: nine regions, gear, beasts, terrain.
// Every number the game balances on lives here, nowhere else.

export const W = 44;
export const H = 20;

export const REGIONS = [
  { name: 'Trailhead Pines', biome: 'pines', blurb: 'The last trees. The pass begins.' },
  { name: 'Shrine Steps', biome: 'shrine', blurb: 'Old stones remember the way.' },
  { name: 'Scree Slopes', biome: 'scree', blurb: 'Loose rock. Mind your footing — and theirs.' },
  { name: 'The Icefall', biome: 'ice', blurb: 'A frozen river, still falling.' },
  { name: 'Wind Gap', biome: 'wind', blurb: 'The mountain breathes out, hard.' },
  { name: 'Lantern Dark', biome: 'cavern', blurb: 'A cavern the sun never found.' },
  { name: 'Chasm Bridges', biome: 'chasm', blurb: 'Rope, planks, and a long way down.' },
  { name: 'Ember Shrines', biome: 'ember', blurb: 'Braziers lit by nobody, burning still.' },
  { name: 'Summit Vault', biome: 'summit', blurb: 'Where the call comes from.' },
];

// Gear gates danger: each piece is found before the danger it answers.
// `gate` names the barrier tile it opens; `verb` is the decision it adds.
export const GEAR = {
  lantern:  { glyph: '(', name: 'Brass Lantern', region: 1, gate: null,
              verb: 'see 7 tiles in the dark; G flares to blind beasts',
              blurb: 'Light for Lantern Dark (region 6).' },
  crampons: { glyph: ']', name: 'Crampons', region: 2, gate: 'icegate',
              verb: 'cross the Icefall gate; never slide on ice',
              blurb: 'Bite for the Icefall gate (region 4).' },
  windcloak:{ glyph: ')', name: 'Windcloak', region: 3, gate: 'windgate',
              verb: 'cross the Wind Gap gate; gusts cannot move you',
              blurb: 'Calm cloth for the Wind Gap gate (region 5).' },
  rope:     { glyph: '~', name: 'Rope & Pitons', region: 4, gate: 'chasmgate',
              verb: 'cross the broken bridge; shoves push 3 tiles',
              blurb: 'A line across the Chasm gate (region 7).' },
  embermitts:{ glyph: '{', name: 'Ember Mitts', region: 6, gate: 'frozengate',
              verb: 'melt the frozen gate; walk fire, throw embers (G)',
              blurb: 'Warm hands for the frozen gate (region 8).' },
  iceaxe:   { glyph: '/', name: 'Ice Axe', region: 5, gate: null,
              verb: '+3 damage; shoving a beast into rock wounds it',
              blurb: 'A climber’s argument.' },
};

export const GATE_GEAR = { icegate: 'crampons', windgate: 'windcloak', chasmgate: 'rope', frozengate: 'embermitts' };
export const GATE_REGION = { icegate: 3, windgate: 4, chasmgate: 6, frozengate: 7 };

export const ENEMIES = {
  marmot:  { glyph: 'm', name: 'marmot', hp: 4, dmg: 1, xp: 1, ai: 'flee',
             tell: 'flees; cornered, it nips and may snatch a ration' },
  goat:    { glyph: 'g', name: 'scree goat', hp: 9, dmg: 4, xp: 3, ai: 'charge',
             tell: 'paws the ground, then charges in a straight lane' },
  wolf:    { glyph: 'w', name: 'pass wolf', hp: 8, dmg: 3, xp: 3, ai: 'flank',
             tell: 'circles to your side; bites harder with a packmate near' },
  raven:   { glyph: 'r', name: 'crag raven', hp: 5, dmg: 2, xp: 2, ai: 'dive',
             tell: 'marks a tile, then dives onto it — do not be there' },
  sentinel:{ glyph: 'S', name: 'shrine sentinel', hp: 12, dmg: 4, xp: 5, ai: 'shoot',
             tell: 'never moves; looses a bolt down a lit lane' },
  wraith:  { glyph: 'W', name: 'storm wraith', hp: 10, dmg: 3, xp: 4, ai: 'phase',
             tell: 'drifts through rock on the way back; drains stamina' },
  beast:   { glyph: 'B', name: 'the Hollow Beast', hp: 34, dmg: 6, xp: 20, ai: 'beast',
             tell: 'charges like a goat, bites like a wolf, fears fire' },
};

export const TILES = {
  '#': { name: 'mountain rock', solid: true },
  '.': { name: 'trail', solid: false },
  ',': { name: 'pine needles', solid: false },
  'T': { name: 'pine', solid: true },
  '*': { name: 'deep snow', solid: false, snow: true },
  ':': { name: 'scree', solid: false, scree: true },
  '=': { name: 'ice', solid: false, ice: true },
  '~': { name: 'shallow meltwater', solid: false },
  '^': { name: 'thorn scrub', solid: false, thorn: true },
  'o': { name: 'brazier', solid: true, fire: true },
  ' ': { name: 'chasm', solid: false, pit: true },
  '-': { name: 'rope bridge', solid: false },
  '+': { name: 'shrine stone', solid: true },
  '<': { name: 'way back', solid: false },
  '>': { name: 'way onward', solid: false },
  'I': { name: 'icefall gate', solid: false, gate: 'icegate' },
  'V': { name: 'wind gate', solid: false, gate: 'windgate' },
  'X': { name: 'broken bridge', solid: false, gate: 'chasmgate' },
  'F': { name: 'frozen gate', solid: false, gate: 'frozengate' },
  '!': { name: 'quest mark', solid: false },
};

export const QUESTS = {
  relic: { title: 'Recover the Sun Relic', verb: 'Take the Sun Relic from the Summit Vault (region 9), then return to the Trailhead.' },
  curse: { title: 'Break the Bell Curse', verb: 'Ring down the curse bell in the Summit Vault (region 9) — stand by it and press E three times — then return.' },
  beast: { title: 'Drive Out the Hollow Beast', verb: 'Slay the Hollow Beast in the Summit Vault (region 9), then return to the Trailhead.' },
};

export const PERKS = [
  { id: 'hearty', name: 'Hearty', text: '+8 max HP and heal 8 now' },
  { id: 'surefoot', name: 'Surefoot', text: 'scree and ice never slide you; +2 stamina' },
  { id: 'heavyhand', name: 'Heavy Hand', text: '+2 damage; shoves wound beasts' },
];
