// Emberfall Tactics — static game data: the Ashen Vale map, terrain rules,
// hero and enemy classes. Everything here is original to this entry.

export const COLS = 12;
export const ROWS = 9;

// Terrain glyphs, one character per tile, west (heroes) to east (the Ashen host).
//   . meadow   F pinewood   H high hill   ~ river   = timber bridge
//   R old ruins   M crag (impassable)
export const MAP = [
  '..F....~.M..',
  '.F..HH.~..F.',
  '....H..=..F.',
  '.R....F~.R..',
  '..F....~.F..',
  '.H...F.~....',
  '...R...=..H.',
  '.F....F~.F..',
  '..F.H..~....',
];

export const TERRAIN = {
  '.': { name: 'Meadow',       cost: 1,        def: 0, note: 'Open grass. No cover.' },
  'F': { name: 'Pinewood',     cost: 2,        def: 2, note: 'Slow going, but +2 DEF in the trees.' },
  'H': { name: 'High Hill',    cost: 2,        def: 1, note: '+1 DEF and +1 range for ranged units.' },
  '~': { name: 'River Sarn',   cost: Infinity, def: 0, note: 'Too deep to ford. Use a bridge.' },
  '=': { name: 'Timber Bridge',cost: 1,        def: 0, note: 'The only way across the Sarn.' },
  'R': { name: 'Old Ruins',    cost: 2,        def: 3, note: 'Broken walls give +3 DEF.' },
  'M': { name: 'Crag',         cost: Infinity, def: 0, note: 'Sheer rock. Impassable.' },
};

// Unit classes. rng is [min, max] Manhattan distance; spd drives the turn-order bar.
export const CLASSES = {
  knight: { label: 'Knight',  hp: 34, atk: 12, def: 6, mov: 4, rng: [1, 1], spd: 5,
            cloak: '#3b6fd4', trim: '#ffd98a', skin: '#f2c49b', weapon: 'sword',
            ability: 'Bulwark — takes 2 less damage from every hit.' },
  archer: { label: 'Archer',  hp: 22, atk: 10, def: 3, mov: 4, rng: [2, 3], spd: 8,
            cloak: '#3f9e5f', trim: '#e8f3c9', skin: '#e8b088', weapon: 'bow',
            ability: 'Longshot — +3 damage when firing from a hill.' },
  mage:   { label: 'Pyromancer', hp: 22, atk: 12, def: 2, mov: 3, rng: [1, 2], spd: 6,
            cloak: '#8a4fd0', trim: '#ffb35c', skin: '#f6cf9f', weapon: 'staff',
            ability: 'Emberburst — splash hits enemies beside the target for half.' },
  cleric: { label: 'Cleric',  hp: 24, atk: 7,  def: 4, mov: 4, rng: [1, 2], spd: 7,
            cloak: '#e8e2d2', trim: '#d9a441', skin: '#c98a5e', weapon: 'mace',
            ability: 'Mend — click a wounded ally in range to heal 14 HP instead.' },
  scout:  { label: 'Scout',   hp: 24, atk: 9,  def: 3, mov: 6, rng: [1, 1], spd: 11,
            cloak: '#d97b2f', trim: '#fff0d6', skin: '#a96a42', weapon: 'daggers',
            ability: 'Flurry — strikes twice when the target cannot counter.' },
  brute:  { label: 'Ash Brute', hp: 32, atk: 10, def: 4, mov: 3, rng: [1, 1], spd: 4,
            cloak: '#7a3038', trim: '#2b2b33', skin: '#9aa06b', weapon: 'axe',
            ability: 'A wall of ash and muscle.' },
  stinger:{ label: 'Stinger', hp: 19, atk: 7,  def: 2, mov: 5, rng: [1, 1], spd: 10,
            cloak: '#4a3b63', trim: '#c9b8ff', skin: '#d8c9a8', weapon: 'daggers',
            ability: 'Fast, spiteful, fragile.' },
  hexer:  { label: 'Hexer',   hp: 18, atk: 9,  def: 1, mov: 3, rng: [1, 2], spd: 6,
            cloak: '#33302e', trim: '#7fe0c3', skin: '#b8c4b0', weapon: 'staff',
            ability: 'Curses from behind the line.' },
  wraith: { label: 'Wraith',  hp: 22, atk: 8, def: 3, mov: 5, rng: [1, 2], spd: 9,
            cloak: '#5d6b7a', trim: '#bfe9ff', skin: '#dfe9ee', weapon: 'scythe',
            ability: 'Drifts over the field like cold smoke.' },
  warlord:{ label: 'Warlord Vex', hp: 42, atk: 12, def: 5, mov: 4, rng: [1, 1], spd: 7,
            cloak: '#5e1f24', trim: '#ffb35c', skin: '#c98a5e', weapon: 'greatsword',
            ability: 'Break the Warlord and the host breaks with him.' },
};

// Starting rosters: [class, name, col, row]
export const HEROES = [
  ['knight', 'Ser Branna', 1, 4],
  ['archer', 'Tilo',       0, 2],
  ['mage',   'Maera',      0, 6],
  ['cleric', 'Sister Odile', 1, 7],
  ['scout',  'Pell',       2, 3],
];

export const ENEMIES = [
  ['brute',   'Ghor',    10, 4],
  ['stinger', 'Vespa',    9, 2],
  ['stinger', 'Sibil',    9, 6],
  ['hexer',   'Mother Cyn', 11, 3],
  ['wraith',  'The Pale', 10, 1],
  ['brute',   'Usk',     11, 6],
  ['warlord', 'Vex',     11, 4],
];

export const OBJECTIVE = 'Defeat the Ashen host — Warlord Vex and all six of his raiders.';
