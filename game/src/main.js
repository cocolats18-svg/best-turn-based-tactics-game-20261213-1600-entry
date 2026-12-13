// Emberfall Tactics — game logic: turns, movement, combat, enemy AI, input.
// Rendering lives in render.js, static data in data.js, sound in audio.js.

import { COLS, ROWS, MAP, TERRAIN, CLASSES, HEROES, ENEMIES, OBJECTIVE } from './data.js';
import { draw, tileCenter, TILE, OX, OY } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

// Deterministic seeded RNG (mulberry32) so battles and screenshots reproduce.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const S = {
  screen: 'title',          // title | battle | victory | defeat
  phase: 'player',          // player | enemy
  round: 1, score: 0, kills: 0, damageDealt: 0,
  units: [], selected: null, hasMoved: false,
  reachable: new Map(), targets: [], healTargets: [],
  cursor: { c: 1, r: 4 }, hover: null,
  floaters: [], particles: [], log: [],
  banner: null, paused: false, help: false,
  animating: false, shake: 0, buttons: [],
  objective: OBJECTIVE, muted: false, time: 0,
  rng: mulberry32(Number(params.get('seed')) || 7),
};

const key = (c, r) => c + ',' + r;
const inBounds = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
const terrainAt = (c, r) => TERRAIN[MAP[r][c]];
const unitAt = (c, r) => S.units.find(u => !u.dead && u.c === c && u.r === r) || null;
const dist = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
const alive = side => S.units.filter(u => !u.dead && u.side === side);

function makeUnit([cls, name, c, r], side, id) {
  const base = CLASSES[cls];
  const p = tileCenter(c, r);
  return { id, cls, name, side, c, r, x: p.x, y: p.y, hp: base.hp, maxhp: base.hp,
           acted: false, dead: false, flash: 0, lungeT: 0, lungeDx: 0, lungeDy: 0, bob: S.rng() * 6.28 };
}

function resetBattle() {
  S.units = [
    ...HEROES.map((h, i) => makeUnit(h, 'hero', i)),
    ...ENEMIES.map((e, i) => makeUnit(e, 'enemy', 100 + i)),
  ];
  S.round = 1; S.score = 0; S.kills = 0; S.damageDealt = 0;
  S.phase = 'player'; S.selected = null; S.hasMoved = false;
  S.reachable.clear(); S.targets = []; S.healTargets = [];
  S.floaters = []; S.particles = []; S.log = [];
  S.paused = false; S.help = false; S.animating = false;
  log('The Ashen host holds the far bank. Cross the Sarn and break them.');
}

function log(msg) {
  S.log.unshift(msg);
  if (S.log.length > 5) S.log.pop();
  statusEl.textContent = msg;
}

function banner(text, sub, color) {
  S.banner = { text, sub, color, t: 0, dur: 1700 };
}

// --- Movement: Dijkstra over terrain costs; enemies block, allies can be passed. ---
function computeReachable(unit) {
  const mov = CLASSES[unit.cls].mov;
  const best = new Map([[key(unit.c, unit.r), { c: unit.c, r: unit.r, cost: 0, path: [] }]]);
  const queue = [{ c: unit.c, r: unit.r, cost: 0, path: [] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const c = cur.c + dc, r = cur.r + dr;
      if (!inBounds(c, r)) continue;
      const step = terrainAt(c, r).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(c, r);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > mov) continue;
      const prev = best.get(key(c, r));
      if (prev && prev.cost <= cost) continue;
      const node = { c, r, cost, path: [...cur.path, { c, r }] };
      best.set(key(c, r), node);
      queue.push(node);
    }
  }
  // Cannot end a move on an occupied tile.
  for (const [k, node] of best) {
    const occ = unitAt(node.c, node.r);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

function rangeOf(unit) {
  const [lo, hi] = CLASSES[unit.cls].rng;
  const hillBonus = MAP[unit.r][unit.c] === 'H' && hi > 1 ? 1 : 0;
  return [lo, hi + hillBonus];
}

function computeTargets(unit) {
  const [lo, hi] = rangeOf(unit);
  S.targets = alive(unit.side === 'hero' ? 'enemy' : 'hero')
    .filter(u => { const d = dist(unit, u); return d >= lo && d <= hi; });
  S.healTargets = unit.cls === 'cleric'
    ? alive('hero').filter(u => u !== unit && u.hp < u.maxhp && dist(unit, u) >= 1 && dist(unit, u) <= 2)
    : [];
}

function select(unit) {
  S.selected = unit;
  S.hasMoved = false;
  S.cursor = { c: unit.c, r: unit.r };
  S.reachable = computeReachable(unit);
  computeTargets(unit);
  sfx.select();
}

function deselect() {
  S.selected = null; S.hasMoved = false;
  S.reachable.clear(); S.targets = []; S.healTargets = [];
}

const sleep = ms => new Promise(res => {
  const step = () => { if (S.paused) { setTimeout(step, 60); } else setTimeout(res, ms); };
  step();
});

async function animateMove(unit, path) {
  S.animating = true;
  for (const tile of path) {
    const from = { x: unit.x, y: unit.y };
    const to = tileCenter(tile.c, tile.r);
    const t0 = performance.now();
    sfx.step();
    await new Promise(res => {
      const tick = now => {
        const t = Math.min(1, (now - t0) / 130);
        unit.x = from.x + (to.x - from.x) * t;
        unit.y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 7;
        if (t < 1 && !S.paused) requestAnimationFrame(tick);
        else if (t < 1) setTimeout(() => requestAnimationFrame(tick), 60);
        else res();
      };
      requestAnimationFrame(tick);
    });
    unit.c = tile.c; unit.r = tile.r;
    const p = tileCenter(unit.c, unit.r); unit.x = p.x; unit.y = p.y;
  }
  S.animating = false;
}

function floater(unit, text, color, big = false) {
  S.floaters.push({ x: unit.x, y: unit.y - 52, text, color, t: 0, big });
}

function burst(unit, colors, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = S.rng() * Math.PI * 2, v = 40 + S.rng() * 130;
    S.particles.push({ x: unit.x, y: unit.y - 18, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
                       t: 0, life: 0.45 + S.rng() * 0.4, color: colors[i % colors.length], size: 2 + S.rng() * 3.5 });
  }
}

function damageRoll(attacker, defender) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  let dmg = a.atk - d.def - terrainAt(defender.c, defender.r).def;
  if (attacker.cls === 'archer' && MAP[attacker.r][attacker.c] === 'H') dmg += 3;
  if (defender.cls === 'knight') dmg -= 2;
  dmg += Math.floor(S.rng() * 5) - 2;               // ±2 variance
  const crit = S.rng() < 0.12;
  if (crit) dmg = Math.round(dmg * 1.6);
  return { dmg: Math.max(1, dmg), crit };
}

async function strike(attacker, defender, { counter = false } = {}) {
  const weapon = CLASSES[attacker.cls].weapon;
  attacker.lungeDx = Math.sign(defender.x - attacker.x) * 16;
  attacker.lungeDy = Math.sign(defender.y - attacker.y) * 10;
  attacker.lungeT = 1;
  if (weapon === 'bow') sfx.bow();
  else if (weapon === 'staff') sfx.magic();
  else sfx.sword();
  await sleep(210);
  const { dmg, crit } = damageRoll(attacker, defender);
  defender.hp -= dmg;
  defender.flash = 1;
  S.shake = crit ? 7 : 3.5;
  if (crit) sfx.crit(); else sfx.hurt();
  floater(defender, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd24d' : '#ff8a7a', crit);
  burst(defender, crit ? ['#ffd24d', '#ff9a3d', '#fff3c9'] : ['#ff8a7a', '#d94f3d', '#ffd9c9']);
  if (attacker.side === 'hero') { S.damageDealt += dmg; S.score += dmg * 10 + (crit ? 50 : 0); }
  log(`${attacker.name} ${counter ? 'counters' : 'hits'} ${defender.name} for ${dmg}${crit ? ' — critical!' : ''}.`);
  if (defender.hp <= 0 && !defender.dead) {
    defender.hp = 0; defender.dead = true;
    sfx.death();
    burst(defender, ['#cfd8e6', '#8fa3bf', '#ffffff'], 26);
    floater(defender, 'FALLEN', '#cfd8e6', true);
    log(`${defender.name} has fallen.`);
    if (defender.side === 'enemy') { S.kills++; S.score += defender.cls === 'warlord' ? 1000 : 250; }
  }
  await sleep(330);
  return dmg;
}

async function performAttack(attacker, defender) {
  S.animating = true;
  await strike(attacker, defender);
  // Pyromancer splash: enemies beside the target take half (rounded down, min 1).
  if (attacker.cls === 'mage') {
    for (const other of alive(defender.side)) {
      if (other === defender || dist(other, defender) !== 1) continue;
      const splash = Math.max(1, Math.floor(CLASSES.mage.atk / 2) - CLASSES[other.cls].def);
      other.hp -= splash; other.flash = 1;
      floater(other, '-' + splash, '#ffb35c');
      burst(other, ['#ffb35c', '#ff7a3d'], 10);
      if (other.hp <= 0) { other.hp = 0; other.dead = true; sfx.death(); log(`${other.name} is caught in the emberburst and falls.`); if (other.side === 'enemy') { S.kills++; S.score += 250; } }
    }
    await sleep(200);
  }
  const [lo, hi] = rangeOf(defender);
  const canCounter = !defender.dead && dist(defender, attacker) >= lo && dist(defender, attacker) <= hi;
  if (canCounter) await strike(defender, attacker, { counter: true });
  else if (attacker.cls === 'scout' && !defender.dead) {
    log('Pell strikes again — flurry!');
    await strike(attacker, defender);
  }
  S.animating = false;
  checkEnd();
}

async function performHeal(cleric, ally) {
  S.animating = true;
  sfx.heal();
  const amount = Math.min(14, ally.maxhp - ally.hp);
  ally.hp += amount;
  floater(ally, '+' + amount, '#8fe388', true);
  burst(ally, ['#8fe388', '#d8ffd0', '#fff7c9'], 20);
  log(`${cleric.name} mends ${ally.name} for ${amount} HP.`);
  S.score += amount * 5;
  await sleep(420);
  S.animating = false;
}

function finishUnit(unit) {
  unit.acted = true;
  if (S.selected === unit) deselect();
  const next = alive('hero').find(u => !u.acted);
  if (next && S.phase === 'player' && S.screen === 'battle') select(next);
  else if (S.phase === 'player' && S.screen === 'battle') log('All heroes have acted — end the turn when ready.');
}

function checkEnd() {
  if (S.screen !== 'battle') return;
  if (alive('enemy').length === 0) {
    S.screen = 'victory';
    S.score += Math.max(0, 1500 - (S.round - 1) * 150) + alive('hero').reduce((s, u) => s + u.hp * 5, 0);
    banner('VICTORY', 'The Ashen host is broken', '#ffd98a');
    sfx.victory();
  } else if (alive('hero').length === 0) {
    S.screen = 'defeat';
    banner('DEFEAT', 'The vale falls silent', '#ff8a7a');
    sfx.defeat();
  }
}

// --- Enemy AI: advance on the nearest hero, prefer a tile that can strike. ---
async function enemyPhase() {
  S.phase = 'enemy';
  deselect();
  banner('ENEMY PHASE', 'The Ashen host advances', '#ff9a8a');
  sfx.enemyTurn();
  await sleep(950);
  for (const enemy of alive('enemy')) {
    if (S.screen !== 'battle') return;
    const reach = computeReachable(enemy);
    const [lo, hi] = rangeOf(enemy);
    let bestPlan = null;
    for (const node of reach.values()) {
      for (const hero of alive('hero')) {
        const d = Math.abs(node.c - hero.c) + Math.abs(node.r - hero.r);
        const canHit = d >= lo && d <= hi;
        const value = (canHit ? 1000 : 0) - d * 12 - hero.hp * 0.3
          + terrainAt(node.c, node.r).def * 6 - node.cost * 0.5;
        if (!bestPlan || value > bestPlan.value) bestPlan = { node, hero, canHit, value };
      }
    }
    if (!bestPlan) continue;
    if (bestPlan.node.path.length) await animateMove(enemy, bestPlan.node.path);
    computeTargets(enemy);
    if (S.targets.length) {
      const target = S.targets.sort((a, b) => a.hp - b.hp)[0];
      await performAttack(enemy, target);
      if (S.screen !== 'battle') return;
    }
    enemy.acted = true;
    await sleep(180);
  }
  S.round++;
  for (const u of S.units) u.acted = false;
  S.phase = 'player';
  S.targets = []; S.healTargets = [];
  banner('ROUND ' + S.round, 'Your move, commander', '#a8d8ff');
  sfx.turn();
  const first = alive('hero')[0];
  if (first) select(first);
}

async function endTurn() {
  if (S.screen !== 'battle' || S.phase !== 'player' || S.animating) return;
  deselect();
  await enemyPhase();
}

async function clickTile(c, r) {
  if (S.screen !== 'battle' || S.phase !== 'player' || S.animating || S.paused || S.help) return;
  S.cursor = { c, r };
  const clicked = unitAt(c, r);
  const sel = S.selected;
  if (sel && !sel.acted) {
    if (S.targets.includes(clicked)) { await performAttack(sel, clicked); finishUnit(sel); return; }
    if (S.healTargets.includes(clicked)) { await performHeal(sel, clicked); finishUnit(sel); return; }
    if (!S.hasMoved && S.reachable.has(key(c, r)) && !(c === sel.c && r === sel.r)) {
      const node = S.reachable.get(key(c, r));
      await animateMove(sel, node.path);
      S.hasMoved = true;
      S.reachable.clear();
      computeTargets(sel);
      if (!S.targets.length && !S.healTargets.length) log(`${sel.name} advances. No target in range — Wait to finish.`);
      else log(`${sel.name} advances. Choose a target, or Wait.`);
      return;
    }
  }
  if (clicked && clicked.side === 'hero' && !clicked.acted) { select(clicked); return; }
  if (clicked && clicked.side === 'hero' && clicked.acted) { sfx.denied(); log(`${clicked.name} has already acted this round.`); return; }
  if (sel && !S.hasMoved) { deselect(); sfx.cursor(); }
}

function startBattle() {
  resetBattle();
  S.screen = 'battle';
  banner('ROUND 1', 'Your move, commander', '#a8d8ff');
  sfx.turn();
  select(alive('hero')[0]);
}

function handleButton(id) {
  sfx.unlock();
  sfx.click();
  switch (id) {
    case 'start': case 'again': startBattle(); break;
    case 'help': S.help = true; break;
    case 'close-help': S.help = false; break;
    case 'pause': S.paused = true; break;
    case 'resume': S.paused = false; break;
    case 'mute': S.muted = sfx.toggleMute(); break;
    case 'restart': startBattle(); break;
    case 'title': S.screen = 'title'; S.paused = false; S.help = false; resetBattle(); break;
    case 'end-turn': endTurn(); break;
    case 'wait': if (S.selected) { log(`${S.selected.name} holds position.`); finishUnit(S.selected); } break;
  }
}

// --- Input ---
function fitCanvas() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 800);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(800 * scale) + 'px';
}
addEventListener('resize', fitCanvas);
fitCanvas();

function pointerPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) * 1280 / rect.width, y: (ev.clientY - rect.top) * 800 / rect.height };
}
function tileAtPoint(p) {
  const c = Math.floor((p.x - OX) / TILE), r = Math.floor((p.y - OY) / TILE);
  return inBounds(c, r) ? { c, r } : null;
}

canvas.addEventListener('pointermove', ev => {
  const p = pointerPos(ev);
  S.hover = tileAtPoint(p);
  if (S.hover && S.screen === 'battle') S.cursor = S.hover;
});
canvas.addEventListener('pointerdown', ev => {
  canvas.focus();
  sfx.unlock();
  const p = pointerPos(ev);
  const btn = [...S.buttons].reverse().find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { handleButton(btn.id); return; }
  const tile = tileAtPoint(p);
  if (tile) clickTile(tile.c, tile.r);
});

addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) ev.preventDefault();
  sfx.unlock();
  if (k === 'm') { handleButton('mute'); return; }
  if (S.help) { if (k === 'escape' || k === 'h' || k === 'enter') S.help = false; return; }
  if (S.screen === 'title') {
    if (k === 'enter' || k === ' ') startBattle();
    if (k === 'h') S.help = true;
    return;
  }
  if (S.screen === 'victory' || S.screen === 'defeat') {
    if (k === 'enter' || k === 'r') startBattle();
    return;
  }
  if (k === 'escape' || k === 'p') {
    if (S.paused) S.paused = false;
    else if (S.selected && !S.hasMoved) deselect();
    else S.paused = true;
    return;
  }
  if (S.paused) { if (k === 'r') startBattle(); return; }
  if (k === 'h') { S.help = true; return; }
  if (k === 'r') { startBattle(); return; }
  if (k === 'e') { endTurn(); return; }
  if (k === 'tab') {
    ev.preventDefault();
    const ready = alive('hero').filter(u => !u.acted);
    if (ready.length) {
      const i = ready.indexOf(S.selected);
      select(ready[(i + 1) % ready.length]);
    }
    return;
  }
  const moves = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1], arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] };
  if (moves[k]) {
    const [dc, dr] = moves[k];
    S.cursor = { c: Math.max(0, Math.min(COLS - 1, S.cursor.c + dc)), r: Math.max(0, Math.min(ROWS - 1, S.cursor.r + dr)) };
    sfx.cursor();
    return;
  }
  if (k === 'enter' || k === ' ') clickTile(S.cursor.c, S.cursor.r);
  if (k === 'q' && S.selected) handleButton('wait');
});

// --- Deterministic screenshot staging (?shot=start|play|end) ---
function stageShot(kind) {
  resetBattle();
  if (kind === 'start') { S.screen = 'title'; return; }
  S.screen = 'battle';
  if (kind === 'play') {
    S.round = 3; S.score = 1840; S.kills = 2; S.damageDealt = 96;
    const place = (name, c, r, hp, acted = false) => {
      const u = S.units.find(u => u.name === name);
      u.c = c; u.r = r; u.hp = hp; u.acted = acted;
      const p = tileCenter(c, r); u.x = p.x; u.y = p.y;
      return u;
    };
    place('Ser Branna', 5, 4, 24, true);
    const tilo = place('Tilo', 4, 2, 20);
    place('Maera', 3, 6, 15);
    place('Sister Odile', 4, 7, 22);
    place('Pell', 6, 3, 13, true);
    place('Ghor', 8, 4, 21);
    place('Vespa', 8, 2, 12);
    place('Sibil', 9, 6, 19);
    place('Mother Cyn', 10, 3, 18);
    place('The Pale', 9, 1, 14);
    place('Usk', 10, 6, 30);
    place('Vex', 10, 4, 37);
    S.units.find(u => u.name === 'Vespa').flash = 0;
    log('Ser Branna holds the bridge approach.');
    log('Tilo lines up a shot across the Sarn.');
    select(tilo);
    S.hover = { c: 8, r: 2 };   // Vespa, in Longshot range from the hill — shows the forecast
    floater(S.units.find(u => u.name === 'Ghor'), '-9', '#ff8a7a');
    floater(S.units.find(u => u.name === 'Pell'), '-6', '#ff8a7a');
    return;
  }
  if (kind === 'end') {
    S.round = 6; S.score = 5210; S.kills = 7; S.damageDealt = 238;
    for (const u of alive('enemy')) { u.dead = true; u.hp = 0; }
    const spots = [['Ser Branna', 9, 4, 18], ['Tilo', 8, 2, 14], ['Maera', 8, 6, 11], ['Sister Odile', 9, 7, 22], ['Pell', 10, 3, 9]];
    for (const [name, c, r, hp] of spots) {
      const u = S.units.find(u => u.name === name);
      u.c = c; u.r = r; u.hp = hp;
      const p = tileCenter(c, r); u.x = p.x; u.y = p.y;
    }
    S.screen = 'victory';
  }
}

resetBattle();
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  S.time += dt;
  if (S.banner) { S.banner.t += dt * 1000; if (S.banner.t > S.banner.dur) S.banner = null; }
  for (const f of S.floaters) { f.t += dt; f.y -= dt * 42; }
  S.floaters = S.floaters.filter(f => f.t < 1.25);
  for (const p of S.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  S.particles = S.particles.filter(p => p.t < p.life);
  for (const u of S.units) { u.flash = Math.max(0, u.flash - dt * 3.2); u.lungeT = Math.max(0, u.lungeT - dt * 4.5); }
  S.shake = Math.max(0, S.shake - dt * 26);
  draw(ctx, S);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated play-testing.
window.__game = { S, clickTile, startBattle, endTurn, handleButton, select };
