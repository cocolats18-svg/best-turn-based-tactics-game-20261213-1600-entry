// Emberfall Tactics — all canvas rendering: the Ashen Vale battlefield, unit
// figures, HUD panel, turn-order bar and every overlay screen. Pure drawing;
// game state arrives as `S` from main.js.

import { COLS, ROWS, MAP, TERRAIN, CLASSES } from './data.js';

export const TILE = 66;
export const OX = 28;
export const OY = 92;
export const tileCenter = (c, r) => ({ x: OX + c * TILE + TILE / 2, y: OY + r * TILE + TILE / 2 });

const W = 1280, H = 800;
const PANEL_X = 844, PANEL_W = 408;
const INK = '#eef1f8', DIM = '#a7b0c4', GOLD = '#ffd98a';

// Stable per-tile pseudo-random so terrain detail never flickers.
function hash(c, r, n) {
  let x = Math.sin(c * 127.1 + r * 311.7 + n * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

function rr(ctx, x, y, w, h, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, { font = '600 15px system-ui, sans-serif', color = INK, align = 'left', alpha = 1 } = {}) {
  ctx.save();
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.globalAlpha = alpha;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrap(ctx, str, x, y, maxW, lineH, opts = {}) {
  ctx.save();
  ctx.font = opts.font || '14px system-ui, sans-serif';
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, opts); line = word; yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, opts);
  ctx.restore();
  return yy + lineH;
}

function button(ctx, S, id, x, y, w, h, label, { primary = false, danger = false, disabled = false, font = '700 16px system-ui, sans-serif' } = {}) {
  if (!disabled) S.buttons.push({ id, x, y, w, h });
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { g.addColorStop(0, '#2a3042'); g.addColorStop(1, '#222839'); }
  else if (primary) { g.addColorStop(0, '#e8a83e'); g.addColorStop(1, '#c47b1e'); }
  else if (danger) { g.addColorStop(0, '#8c3a3a'); g.addColorStop(1, '#6e2b2b'); }
  else { g.addColorStop(0, '#39435f'); g.addColorStop(1, '#2b3350'); }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = g; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = primary ? '#ffe1a3' : 'rgba(255,217,138,.4)';
  ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { font, color: disabled ? '#6b748c' : primary ? '#2a1a05' : INK, align: 'center' });
  ctx.restore();
}

// ---------- Terrain ----------
function drawTile(ctx, S, c, r) {
  const x = OX + c * TILE, y = OY + r * TILE;
  const kind = MAP[r][c];
  const v = hash(c, r, 1);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, TILE, TILE); ctx.clip();

  if (kind === '~' || kind === '=') {
    const g = ctx.createLinearGradient(x, y, x + TILE, y);
    g.addColorStop(0, '#2e6ea8'); g.addColorStop(0.5, '#3f8fc9'); g.addColorStop(1, '#2a639c');
    ctx.fillStyle = g; ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = 'rgba(210,240,255,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = y + 14 + i * 20 + Math.sin(S.time * 1.6 + c + i * 2) * 2;
      const wx = x + 8 + hash(c, r, i + 2) * 26;
      ctx.beginPath(); ctx.arc(wx, wy, 7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(wx + 24, wy + 4, 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    // sandy banks
    ctx.fillStyle = 'rgba(232,214,160,.85)';
    ctx.fillRect(x, y, 5, TILE); ctx.fillRect(x + TILE - 5, y, 5, TILE);
    if (kind === '=') {
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(x, y + 8, TILE, TILE - 16);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#9c6a3d' : '#7d502c';
        ctx.fillRect(x + 3 + i * 10.5, y + 10, 8.5, TILE - 20);
      }
      ctx.fillStyle = '#5e3c1f';
      ctx.fillRect(x, y + 8, TILE, 5); ctx.fillRect(x, y + TILE - 13, TILE, 5);
      ctx.fillStyle = '#3f2812';
      for (const px of [x + 8, x + TILE - 8]) for (const py of [y + 10, y + TILE - 10]) {
        ctx.beginPath(); ctx.arc(px, py, 3.4, 0, 7); ctx.fill();
      }
    }
  } else {
    // meadow base, gently varied, warmer toward the east bank
    const warm = c / COLS;
    const g = ctx.createLinearGradient(x, y, x, y + TILE);
    g.addColorStop(0, `rgb(${86 + v * 22 + warm * 26},${148 + v * 20 - warm * 14},${74 + v * 12})`);
    g.addColorStop(1, `rgb(${66 + v * 18 + warm * 24},${122 + v * 16 - warm * 12},${60 + v * 10})`);
    ctx.fillStyle = g; ctx.fillRect(x, y, TILE, TILE);
    // grass tufts + occasional flowers
    ctx.strokeStyle = 'rgba(38,84,40,.5)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const gx = x + 6 + hash(c, r, 10 + i) * (TILE - 12);
      const gy = y + 10 + hash(c, r, 20 + i) * (TILE - 16);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 2, gy); ctx.lineTo(gx + 3.5, gy - 7);
      ctx.stroke();
    }
    if (hash(c, r, 30) > 0.55 && kind === '.') {
      for (let i = 0; i < 4; i++) {
        const fx = x + 10 + hash(c, r, 31 + i) * (TILE - 20);
        const fy = y + 12 + hash(c, r, 41 + i) * (TILE - 24);
        ctx.fillStyle = ['#ffd9e8', '#fff3b0', '#ffffff'][i % 3];
        ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#f2b33d';
        ctx.beginPath(); ctx.arc(fx, fy, 1.1, 0, 7); ctx.fill();
      }
    }
    if (kind === 'F') drawPines(ctx, x, y, c, r);
    if (kind === 'H') drawHill(ctx, x, y, c, r);
    if (kind === 'R') drawRuins(ctx, x, y, c, r);
    if (kind === 'M') drawCrag(ctx, x, y, c, r);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,34,22,.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
}

function drawPines(ctx, x, y, c, r) {
  const spots = [[20, 44, 1], [44, 40, 1.15], [32, 54, 0.9]];
  for (const [dx, dy, s] of spots) {
    const px = x + dx + (hash(c, r, dx) - 0.5) * 6, py = y + dy;
    ctx.fillStyle = 'rgba(20,40,24,.35)';
    ctx.beginPath(); ctx.ellipse(px, py + 3, 13 * s, 4.5 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5e3c1f'; ctx.fillRect(px - 2.2 * s, py - 6 * s, 4.4 * s, 8 * s);
    for (let tier = 0; tier < 3; tier++) {
      const tw = (30 - tier * 7) * s, ty = py - 6 * s - tier * 11 * s;
      const g = ctx.createLinearGradient(px - tw / 2, ty, px + tw / 2, ty);
      g.addColorStop(0, '#1f5c36'); g.addColorStop(0.55, '#2e7d46'); g.addColorStop(1, '#1c5230');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(px - tw / 2, ty); ctx.lineTo(px, ty - 17 * s); ctx.lineTo(px + tw / 2, ty);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawHill(ctx, x, y, c, r) {
  const cx = x + TILE / 2, cy = y + TILE - 8;
  const g = ctx.createRadialGradient(cx, cy - 26, 6, cx, cy, 46);
  g.addColorStop(0, '#c9b078'); g.addColorStop(0.55, '#a98f57'); g.addColorStop(1, 'rgba(120,104,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, cy, 34, 30, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(90,72,38,.55)'; ctx.lineWidth = 2;
  for (const [rad, yy] of [[26, 12], [17, 22], [9, 31]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy - yy + 10, rad, rad * 0.42, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  }
  ctx.fillStyle = '#8d8574';
  for (let i = 0; i < 3; i++) {
    const rx = x + 14 + hash(c, r, 50 + i) * 38, ry = y + 42 + hash(c, r, 55 + i) * 14;
    ctx.beginPath(); ctx.ellipse(rx, ry, 4.5, 3.2, 0.4, 0, 7); ctx.fill();
  }
}

function drawRuins(ctx, x, y, c, r) {
  ctx.fillStyle = 'rgba(120,116,104,.5)';
  ctx.beginPath(); ctx.ellipse(x + 33, y + 52, 27, 9, 0, 0, 7); ctx.fill();
  const column = (cx, h, broken) => {
    const g = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
    g.addColorStop(0, '#9a958a'); g.addColorStop(0.5, '#cfc9ba'); g.addColorStop(1, '#8a857a');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 6, y + 54 - h, 12, h);
    ctx.fillRect(cx - 8, y + 50, 16, 5);
    if (!broken) ctx.fillRect(cx - 8, y + 54 - h - 5, 16, 5);
    else {
      ctx.beginPath();
      ctx.moveTo(cx - 6, y + 54 - h); ctx.lineTo(cx - 1, y + 48 - h);
      ctx.lineTo(cx + 3, y + 54 - h); ctx.lineTo(cx + 6, y + 50 - h);
      ctx.lineTo(cx + 6, y + 54 - h); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70,66,58,.5)'; ctx.lineWidth = 1;
    for (const off of [-3, 0, 3]) {
      ctx.beginPath(); ctx.moveTo(cx + off, y + 54 - h + 3); ctx.lineTo(cx + off, y + 50); ctx.stroke();
    }
  };
  column(x + 20, 34, false);
  column(x + 45, 22, true);
  ctx.fillStyle = '#b5afa0';
  ctx.save(); ctx.translate(x + 36, y + 56); ctx.rotate(0.5); ctx.fillRect(-9, -3.5, 18, 7); ctx.restore();
  ctx.fillStyle = 'rgba(74,124,70,.8)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(x + 12 + hash(c, r, 60 + i) * 42, y + 50 + hash(c, r, 65 + i) * 10, 5, 2.6, 0, 0, 7);
    ctx.fill();
  }
}

function drawCrag(ctx, x, y, c, r) {
  const peak = (cx, base, h, w, shade) => {
    const g = ctx.createLinearGradient(cx - w, base, cx + w, base);
    g.addColorStop(0, shade); g.addColorStop(0.52, '#8d95a3'); g.addColorStop(1, '#5d6572');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w, base); ctx.lineTo(cx - w * 0.3, base - h * 0.55);
    ctx.lineTo(cx, base - h); ctx.lineTo(cx + w * 0.42, base - h * 0.5);
    ctx.lineTo(cx + w, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f8fc';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.22, base - h * 0.78); ctx.lineTo(cx, base - h);
    ctx.lineTo(cx + w * 0.2, base - h * 0.76); ctx.lineTo(cx + w * 0.05, base - h * 0.84);
    ctx.lineTo(cx - w * 0.08, base - h * 0.74); ctx.closePath(); ctx.fill();
  };
  peak(x + 22, y + 60, 44, 24, '#6b7482');
  peak(x + 45, y + 62, 54, 27, '#79828f');
}

// ---------- Unit figures ----------
export function drawFigure(ctx, unit, cx, cy, s, time) {
  const cls = CLASSES[unit.cls];
  const bob = Math.sin(time * 2.2 + unit.bob) * 1.6 * s;
  const top = cy - 30 * s + bob;
  ctx.save();
  // ground shadow
  ctx.fillStyle = 'rgba(12,22,16,.38)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 16 * s, 17 * s, 5.5 * s, 0, 0, 7); ctx.fill();
  // cloak / body
  const g = ctx.createLinearGradient(cx - 15 * s, top, cx + 15 * s, cy + 16 * s);
  g.addColorStop(0, cls.cloak); g.addColorStop(1, shade(cls.cloak, -42));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 8 * s, top + 14 * s);
  ctx.quadraticCurveTo(cx - 16 * s, cy + 6 * s, cx - 14 * s, cy + 15 * s);
  ctx.quadraticCurveTo(cx, cy + 19 * s, cx + 14 * s, cy + 15 * s);
  ctx.quadraticCurveTo(cx + 16 * s, cy + 6 * s, cx + 8 * s, top + 14 * s);
  ctx.quadraticCurveTo(cx, top + 9 * s, cx - 8 * s, top + 14 * s);
  ctx.fill();
  // trim sash + belt
  ctx.strokeStyle = cls.trim; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 9 * s, top + 26 * s); ctx.quadraticCurveTo(cx, top + 30 * s, cx + 9 * s, top + 26 * s); ctx.stroke();
  ctx.fillStyle = cls.trim;
  ctx.beginPath(); ctx.arc(cx, top + 19 * s, 3 * s, 0, 7); ctx.fill();
  // arms
  ctx.strokeStyle = shade(cls.cloak, -18); ctx.lineWidth = 5.5 * s;
  ctx.beginPath(); ctx.moveTo(cx - 8 * s, top + 17 * s); ctx.lineTo(cx - 14 * s, top + 29 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 8 * s, top + 17 * s); ctx.lineTo(cx + 14 * s, top + 28 * s); ctx.stroke();
  // head
  ctx.fillStyle = cls.skin;
  ctx.beginPath(); ctx.arc(cx, top + 7 * s, 8.6 * s, 0, 7); ctx.fill();
  // eyes
  ctx.fillStyle = '#26202a';
  ctx.beginPath(); ctx.arc(cx - 3 * s, top + 7.5 * s, 1.25 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3 * s, top + 7.5 * s, 1.25 * s, 0, 7); ctx.fill();
  drawHeadgear(ctx, unit, cx, top, s);
  drawWeapon(ctx, unit, cx, top, s, time);
  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * 0.75;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy - 8 * s, 17 * s, 27 * s, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const cl = v => Math.max(0, Math.min(255, v));
  const r = cl((n >> 16) + amt), g = cl(((n >> 8) & 255) + amt), b = cl((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

function drawHeadgear(ctx, unit, cx, top, s) {
  const cls = CLASSES[unit.cls];
  ctx.save();
  if (unit.cls === 'knight' || unit.cls === 'warlord' || unit.cls === 'brute') {
    const steel = unit.cls === 'knight' ? '#c7d2e0' : '#4c4f58';
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.arc(cx, top + 6 * s, 9.6 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9.6 * s, top + 5 * s, 19.2 * s, 3 * s);
    // plume / horns
    if (unit.cls === 'knight') {
      ctx.fillStyle = '#d94f3d';
      ctx.beginPath();
      ctx.moveTo(cx - 2 * s, top - 3 * s);
      ctx.quadraticCurveTo(cx + 10 * s, top - 9 * s, cx + 13 * s, top + 2 * s);
      ctx.quadraticCurveTo(cx + 5 * s, top - 1 * s, cx + 2 * s, top + 2 * s);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = '#e8ddc4'; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 8 * s, top + 2 * s);
        ctx.quadraticCurveTo(cx + dir * 16 * s, top - 2 * s, cx + dir * 15 * s, top - 10 * s);
        ctx.stroke();
      }
    }
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = shade(cls.cloak, -14);
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, top + 4 * s); ctx.lineTo(cx + 3 * s, top - 17 * s); ctx.lineTo(cx + 13 * s, top + 4 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(cls.cloak, 22);
    ctx.beginPath(); ctx.ellipse(cx, top + 4.5 * s, 13.5 * s, 3.6 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = cls.trim;
    ctx.beginPath(); ctx.arc(cx + 3 * s, top - 17 * s, 2.6 * s, 0, 7); ctx.fill();
  } else if (unit.cls === 'archer' || unit.cls === 'scout' || unit.cls === 'stinger') {
    // hood behind the face, then the face redrawn inside its opening
    ctx.fillStyle = shade(cls.cloak, -10);
    ctx.beginPath(); ctx.arc(cx, top + 7 * s, 10.6 * s, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 10.6 * s, top + 7 * s); ctx.lineTo(cx - 12 * s, top + 19 * s); ctx.lineTo(cx - 5 * s, top + 14 * s);
    ctx.lineTo(cx + 5 * s, top + 14 * s); ctx.lineTo(cx + 12 * s, top + 19 * s); ctx.lineTo(cx + 10.6 * s, top + 7 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = cls.skin;
    ctx.beginPath(); ctx.arc(cx, top + 8 * s, 7.4 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#26202a';
    ctx.beginPath(); ctx.arc(cx - 2.8 * s, top + 8 * s, 1.25 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 2.8 * s, top + 8 * s, 1.25 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(cls.cloak, 26); ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.arc(cx, top + 7.4 * s, 8.6 * s, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  } else if (unit.cls === 'cleric') {
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.ellipse(cx, top - 5 * s, 8 * s, 3 * s, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#4a3428';
    ctx.beginPath(); ctx.arc(cx, top + 5 * s, 9 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  } else if (unit.cls === 'wraith') {
    ctx.fillStyle = 'rgba(210,232,244,.85)';
    ctx.beginPath(); ctx.arc(cx, top + 6 * s, 10 * s, Math.PI, 0); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, top + 6 * s); ctx.lineTo(cx - 8 * s, top + 20 * s); ctx.lineTo(cx - 4 * s, top + 12 * s);
    ctx.lineTo(cx + 4 * s, top + 12 * s); ctx.lineTo(cx + 8 * s, top + 20 * s); ctx.lineTo(cx + 10 * s, top + 6 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawWeapon(ctx, unit, cx, top, s, time) {
  const cls = CLASSES[unit.cls];
  const hx = cx + 14 * s, hy = top + 28 * s;
  ctx.save();
  ctx.lineCap = 'round';
  const w = cls.weapon;
  if (w === 'sword' || w === 'greatsword') {
    ctx.strokeStyle = '#dfe7f2'; ctx.lineWidth = (w === 'greatsword' ? 4.4 : 3.4) * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 9 * s, hy - 22 * s); ctx.stroke();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(hx - 4 * s, hy - 4 * s); ctx.lineTo(hx + 4 * s, hy + 1 * s); ctx.stroke();
    if (unit.cls === 'knight') {
      const sx = cx - 15 * s, sy = top + 27 * s;
      const g = ctx.createLinearGradient(sx - 8 * s, sy, sx + 8 * s, sy);
      g.addColorStop(0, '#2f5cb8'); g.addColorStop(1, '#4a7fe0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - 8 * s, sy - 11 * s); ctx.lineTo(sx + 8 * s, sy - 11 * s);
      ctx.lineTo(sx + 8 * s, sy + 3 * s); ctx.quadraticCurveTo(sx, sy + 13 * s, sx - 8 * s, sy + 3 * s);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8 * s; ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(sx, sy - 2 * s, 3 * s, 0, 7); ctx.fill();
    }
  } else if (w === 'bow') {
    ctx.strokeStyle = '#7d502c'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(hx + 2 * s, hy - 8 * s, 15 * s, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,.85)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(hx + 2 * s + 15 * s * Math.cos(-Math.PI * 0.42), hy - 8 * s + 15 * s * Math.sin(-Math.PI * 0.42));
    ctx.lineTo(hx + 2 * s + 15 * s * Math.cos(Math.PI * 0.42), hy - 8 * s + 15 * s * Math.sin(Math.PI * 0.42));
    ctx.stroke();
  } else if (w === 'staff') {
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.2 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy + 8 * s); ctx.lineTo(hx + 3 * s, hy - 26 * s); ctx.stroke();
    const pulse = 1 + Math.sin(time * 3.4 + unit.bob) * 0.16;
    const orb = ctx.createRadialGradient(hx + 3 * s, hy - 30 * s, 1, hx + 3 * s, hy - 30 * s, 8 * s * pulse);
    orb.addColorStop(0, '#fff6d8'); orb.addColorStop(0.45, cls.trim); orb.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(hx + 3 * s, hy - 30 * s, 8 * s * pulse, 0, 7); ctx.fill();
  } else if (w === 'mace') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.2 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy + 4 * s); ctx.lineTo(hx + 6 * s, hy - 13 * s); ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.arc(hx + 7 * s, hy - 16 * s, 5.6 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c9';
    ctx.beginPath(); ctx.arc(hx + 5.4 * s, hy - 18 * s, 1.8 * s, 0, 7); ctx.fill();
  } else if (w === 'axe') {
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.6 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy + 6 * s); ctx.lineTo(hx + 5 * s, hy - 18 * s); ctx.stroke();
    ctx.fillStyle = '#aab4c2';
    ctx.beginPath();
    ctx.moveTo(hx + 4 * s, hy - 22 * s);
    ctx.quadraticCurveTo(hx + 18 * s, hy - 18 * s, hx + 15 * s, hy - 6 * s);
    ctx.quadraticCurveTo(hx + 8 * s, hy - 10 * s, hx + 4 * s, hy - 10 * s);
    ctx.closePath(); ctx.fill();
  } else if (w === 'daggers') {
    ctx.strokeStyle = '#dfe7f2'; ctx.lineWidth = 2.8 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 8 * s, hy - 13 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 14 * s, top + 29 * s); ctx.lineTo(cx - 21 * s, top + 18 * s); ctx.stroke();
  } else if (w === 'scythe') {
    ctx.strokeStyle = '#4c4238'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy + 9 * s); ctx.lineTo(hx + 4 * s, hy - 26 * s); ctx.stroke();
    ctx.strokeStyle = '#cfe6f2'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.arc(hx - 4 * s, hy - 24 * s, 13 * s, -Math.PI * 0.15, Math.PI * 0.62); ctx.stroke();
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, S, unit) {
  if (unit.dead) return;
  const lunge = Math.sin(Math.min(1, 1 - unit.lungeT) * Math.PI) * (unit.lungeT > 0 ? 1 : 0);
  const x = unit.x + unit.lungeDx * lunge;
  const y = unit.y + unit.lungeDy * lunge;
  const scale = unit.cls === 'warlord' || unit.cls === 'brute' ? 1.14 : 1;
  ctx.save();
  if (unit.acted && S.phase === 'player' && unit.side === 'hero') ctx.globalAlpha = 0.55;
  // faction base ring
  ctx.strokeStyle = unit.side === 'hero' ? '#57b6ff' : '#ff6a55';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(unit.x, unit.y + 17, 19, 7, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(87,182,255,.18)' : 'rgba(255,106,85,.18)';
  ctx.beginPath(); ctx.ellipse(unit.x, unit.y + 17, 19, 7, 0, 0, 7); ctx.fill();
  drawFigure(ctx, unit, x, y, scale, S.time);
  ctx.restore();
  // HP bar
  const bw = 46, bx = unit.x - bw / 2, by = unit.y + 27;
  const frac = Math.max(0, unit.hp / unit.maxhp);
  ctx.save();
  rr(ctx, bx - 1, by - 1, bw + 2, 8, 3); ctx.fillStyle = 'rgba(10,14,20,.78)'; ctx.fill();
  const g = ctx.createLinearGradient(bx, by, bx + bw, by);
  if (unit.side === 'hero') { g.addColorStop(0, '#57d977'); g.addColorStop(1, '#2ea85c'); }
  else { g.addColorStop(0, '#ff8a5c'); g.addColorStop(1, '#e04a3a'); }
  if (frac > 0) { rr(ctx, bx, by, Math.max(5, bw * frac), 6, 3); ctx.fillStyle = g; ctx.fill(); }
  text(ctx, `${unit.hp}`, unit.x, by + 3.5, { font: '800 10px system-ui, sans-serif', color: '#fff', align: 'center' });
  if (unit.acted && unit.side === 'hero' && S.phase === 'player') {
    text(ctx, '✓', unit.x + 22, unit.y - 26, { font: '800 15px system-ui, sans-serif', color: '#a8d8ff', align: 'center' });
  }
  ctx.restore();
}

// ---------- HUD ----------
function drawTopBar(ctx, S) {
  const g = ctx.createLinearGradient(0, 0, 0, 78);
  g.addColorStop(0, '#262e47'); g.addColorStop(1, '#1a2033');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 78);
  ctx.fillStyle = 'rgba(255,217,138,.5)'; ctx.fillRect(0, 77, W, 1.5);
  text(ctx, 'EMBERFALL TACTICS', 28, 27, { font: '700 21px Georgia, serif', color: GOLD });
  text(ctx, 'The Ashen Vale', 28, 53, { font: 'italic 14px Georgia, serif', color: DIM });
  const phaseLabel = S.screen === 'battle'
    ? (S.phase === 'player' ? 'Your phase' : 'Enemy phase') : '';
  if (S.screen === 'battle' || S.screen === 'victory' || S.screen === 'defeat') {
    text(ctx, `ROUND ${S.round}`, 268, 27, { font: '800 17px system-ui, sans-serif', color: INK });
    text(ctx, phaseLabel, 268, 53, { font: '600 13px system-ui, sans-serif', color: S.phase === 'player' ? '#8fe388' : '#ff9a8a' });
  }
  // turn-order bar: fastest first, acted units dimmed
  text(ctx, 'TURN ORDER', 420, 18, { font: '700 10px system-ui, sans-serif', color: DIM });
  const order = S.units.filter(u => !u.dead).sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  order.forEach((u, i) => {
    const cx = 438 + i * 42, cy = 48;
    ctx.save();
    if (u.acted) ctx.globalAlpha = 0.32;
    ctx.fillStyle = CLASSES[u.cls].cloak;
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.fill();
    ctx.strokeStyle = S.selected === u ? GOLD : u.side === 'hero' ? '#57b6ff' : '#ff6a55';
    ctx.lineWidth = S.selected === u ? 3.4 : 2.2;
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke();
    text(ctx, u.name.replace('Ser ', '').replace('Sister ', '').replace('Mother ', '').replace('The ', '')[0], cx, cy + 1,
      { font: '800 14px system-ui, sans-serif', color: '#fff', align: 'center' });
    ctx.restore();
  });
  text(ctx, `SCORE ${S.score}`, 1252, 27, { font: '800 17px system-ui, sans-serif', color: INK, align: 'right' });
  text(ctx, `Foes felled ${S.kills} / 7`, 1252, 53, { font: '600 13px system-ui, sans-serif', color: DIM, align: 'right' });
}

function statChip(ctx, x, y, label, value) {
  rr(ctx, x, y, 86, 44, 8);
  ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.22)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, label, x + 43, y + 13, { font: '700 10px system-ui, sans-serif', color: DIM, align: 'center' });
  text(ctx, value, x + 43, y + 31, { font: '800 17px system-ui, sans-serif', color: INK, align: 'center' });
}

function drawPanel(ctx, S) {
  const x = PANEL_X, w = PANEL_W;
  const g = ctx.createLinearGradient(x, 92, x, 786);
  g.addColorStop(0, '#232b42'); g.addColorStop(1, '#171d2e');
  rr(ctx, x, 92, w, 694, 14); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.35)'; ctx.lineWidth = 1.4; ctx.stroke();

  text(ctx, 'OBJECTIVE', x + 20, 116, { font: '700 11px system-ui, sans-serif', color: GOLD });
  wrap(ctx, S.objective, x + 20, 136, w - 40, 19, { font: '600 14.5px system-ui, sans-serif', color: INK });

  const hoverUnit = S.hover ? S.units.find(u => !u.dead && u.c === S.hover.c && u.r === S.hover.r) : null;
  // Keep the selected hero's card up while aiming at a target; the forecast
  // line below carries the target's numbers instead.
  const aiming = hoverUnit && (S.targets.includes(hoverUnit) || S.healTargets.includes(hoverUnit));
  const shown = aiming ? S.selected : (hoverUnit || S.selected);
  let y = 186;
  if (shown) {
    const cls = CLASSES[shown.cls];
    rr(ctx, x + 16, y, w - 32, 196, 12);
    ctx.fillStyle = shown.side === 'hero' ? 'rgba(87,182,255,.09)' : 'rgba(255,106,85,.09)'; ctx.fill();
    ctx.strokeStyle = shown.side === 'hero' ? 'rgba(87,182,255,.45)' : 'rgba(255,106,85,.45)'; ctx.stroke();
    // portrait
    rr(ctx, x + 28, y + 14, 76, 92, 10);
    const pg = ctx.createLinearGradient(x + 28, y + 14, x + 28, y + 106);
    pg.addColorStop(0, '#3d5a46'); pg.addColorStop(1, '#24382c');
    ctx.fillStyle = pg; ctx.fill();
    ctx.save();
    rr(ctx, x + 28, y + 14, 76, 92, 10); ctx.clip();
    drawFigure(ctx, shown, x + 66, y + 76, 1.35, S.time);
    ctx.restore();
    text(ctx, shown.name, x + 118, y + 28, { font: '700 21px Georgia, serif', color: INK });
    text(ctx, cls.label + (shown.side === 'hero' ? ' · Hero' : ' · Ashen host'), x + 118, y + 52,
      { font: '600 13px system-ui, sans-serif', color: shown.side === 'hero' ? '#8fd0ff' : '#ffab9a' });
    // hp bar
    const bx = x + 118, bw = w - 32 - 102;
    rr(ctx, bx, y + 66, bw, 15, 6); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
    const frac = Math.max(0, shown.hp / shown.maxhp);
    if (frac > 0) {
      const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      hg.addColorStop(0, shown.side === 'hero' ? '#57d977' : '#ff8a5c');
      hg.addColorStop(1, shown.side === 'hero' ? '#2ea85c' : '#e04a3a');
      rr(ctx, bx, y + 66, Math.max(8, bw * frac), 15, 6); ctx.fillStyle = hg; ctx.fill();
    }
    text(ctx, `HP ${shown.hp} / ${shown.maxhp}`, bx + bw / 2, y + 74, { font: '800 12px system-ui, sans-serif', color: '#fff', align: 'center' });
    wrap(ctx, cls.ability, x + 118, y + 96, bw, 17, { font: 'italic 12.5px Georgia, serif', color: '#d8deec' });
    const [lo, hi] = cls.rng;
    statChip(ctx, x + 28, y + 128, 'MOVE', String(cls.mov));
    statChip(ctx, x + 122, y + 128, 'RANGE', lo === hi ? String(lo) : `${lo}–${hi}`);
    statChip(ctx, x + 216, y + 128, 'ATTACK', String(cls.atk));
    statChip(ctx, x + 310, y + 128, 'DEFENSE', String(cls.def));
    y += 212;
  } else {
    rr(ctx, x + 16, y, w - 32, 110, 12);
    ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,.22)'; ctx.stroke();
    text(ctx, 'Select a hero to command', x + w / 2, y + 36, { font: '700 17px Georgia, serif', color: INK, align: 'center' });
    wrap(ctx, 'Blue tiles are where they can move. Red rings mark foes in weapon range. Forests, hills and ruins grant defense.',
      x + 36, y + 62, w - 72, 18, { font: '13.5px system-ui, sans-serif', color: DIM });
    y += 126;
  }

  // terrain / forecast line
  const tile = S.cursor;
  const terr = TERRAIN[MAP[tile.r][tile.c]];
  text(ctx, `${terr.name}`, x + 20, y + 6, { font: '700 14px system-ui, sans-serif', color: GOLD });
  text(ctx, terr.def ? `+${terr.def} DEF` : '', x + w - 20, y + 6, { font: '700 13px system-ui, sans-serif', color: '#8fe388', align: 'right' });
  wrap(ctx, terr.note, x + 20, y + 27, w - 40, 17, { font: '13px system-ui, sans-serif', color: DIM });
  y += 52;
  // combat forecast while aiming at a foe (or a heal target)
  if (aiming && S.selected) {
    const atk = CLASSES[S.selected.cls], def = CLASSES[hoverUnit.cls];
    let label;
    if (S.healTargets.includes(hoverUnit)) {
      label = `Mend ${hoverUnit.name}: +${Math.min(14, hoverUnit.maxhp - hoverUnit.hp)} HP`;
    } else {
      let base = atk.atk - def.def - TERRAIN[MAP[hoverUnit.r][hoverUnit.c]].def;
      if (S.selected.cls === 'archer' && MAP[S.selected.r][S.selected.c] === 'H') base += 3;
      if (hoverUnit.cls === 'knight') base -= 2;
      const lo = Math.max(1, base - 2), hi = Math.max(1, base + 2);
      label = `Forecast vs ${hoverUnit.name}: ${lo}–${hi} dmg${hi >= hoverUnit.hp ? ' · possible KO!' : ''}`;
    }
    rr(ctx, x + 16, y - 6, w - 32, 30, 8);
    ctx.fillStyle = 'rgba(255,83,64,.14)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,100,.5)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, label, x + w / 2, y + 9, { font: '700 13.5px system-ui, sans-serif', color: '#ffc4b8', align: 'center' });
    y += 34;
  } else {
    y += 6;
  }

  // action buttons
  const inBattle = S.screen === 'battle' && S.phase === 'player' && !S.animating;
  button(ctx, S, 'end-turn', x + 16, y, 238, 50, 'End Turn  (E)', { primary: true, disabled: !inBattle });
  button(ctx, S, 'wait', x + 264, y, 128, 50, 'Wait  (Q)', { disabled: !(inBattle && S.selected) });
  y += 62;
  button(ctx, S, 'pause', x + 16, y, 86, 40, '❚❚ Pause', { font: '700 13px system-ui, sans-serif' });
  button(ctx, S, 'mute', x + 110, y, 86, 40, S.muted ? '♪ Off' : '♪ Sound', { font: '700 13px system-ui, sans-serif' });
  button(ctx, S, 'help', x + 204, y, 86, 40, '? Help', { font: '700 13px system-ui, sans-serif' });
  button(ctx, S, 'restart', x + 298, y, 94, 40, '↻ Restart', { font: '700 13px system-ui, sans-serif' });
  y += 58;

  // battle log
  text(ctx, 'BATTLE LOG', x + 20, y, { font: '700 11px system-ui, sans-serif', color: GOLD });
  y += 20;
  S.log.slice(0, 4).forEach((line, i) => {
    y = wrap(ctx, '• ' + line, x + 20, y, w - 40, 17,
      { font: '13px system-ui, sans-serif', color: i === 0 ? INK : DIM, alpha: 1 - i * 0.16 }) + 3;
  });
}

function drawBottom(ctx, S) {
  const y = 700;
  rr(ctx, OX, y, 792, 86, 12);
  ctx.fillStyle = 'rgba(23,29,46,.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.28)'; ctx.lineWidth = 1.2; ctx.stroke();
  const hints = [
    ['Click / Enter', 'select · move · attack'],
    ['Arrows / WASD', 'move cursor'],
    ['Tab', 'next hero'],
    ['E', 'end turn'],
    ['Q', 'wait'],
    ['Esc / P', 'pause'],
    ['M', 'mute'],
    ['R', 'restart'],
  ];
  ctx.save();
  let hx = OX + 20, hy = y + 25;
  for (const [k, v] of hints) {
    ctx.font = '700 12px system-ui, sans-serif';
    const kw = ctx.measureText(k).width;
    ctx.font = '12.5px system-ui, sans-serif';
    const vw = ctx.measureText(v).width;
    const total = kw + vw + 34;
    if (hx + total > OX + 780) { hx = OX + 20; hy += 37; }
    rr(ctx, hx, hy - 12, kw + 16, 24, 6);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,.25)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, k, hx + 8, hy + 1, { font: '700 12px system-ui, sans-serif', color: GOLD });
    text(ctx, v, hx + kw + 24, hy + 1, { font: '12.5px system-ui, sans-serif', color: DIM });
    hx += total + 14;
  }
  ctx.restore();
}

function drawHighlights(ctx, S) {
  if (S.screen !== 'battle') return;
  const pulse = 0.5 + Math.sin(S.time * 4) * 0.14;
  for (const node of S.reachable.values()) {
    if (S.selected && node.c === S.selected.c && node.r === S.selected.r) continue;
    const x = OX + node.c * TILE, y = OY + node.r * TILE;
    ctx.fillStyle = `rgba(64,170,255,${0.30 * pulse + 0.12})`;
    rr(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(150,215,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(220,245,255,.9)';
    ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 3.2, 0, 7); ctx.fill();
  }
  // path preview to hovered reachable tile
  if (S.hover && S.selected && !S.hasMoved) {
    const node = S.reachable.get(S.hover.c + ',' + S.hover.r);
    if (node && node.path.length) {
      ctx.save();
      ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([1, 11]);
      ctx.beginPath();
      ctx.moveTo(S.selected.x, S.selected.y);
      for (const t of node.path) { const p = tileCenter(t.c, t.r); ctx.lineTo(p.x, p.y); }
      ctx.stroke();
      ctx.restore();
    }
  }
  const ring = (unit, color) => {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]); ctx.lineDashOffset = -S.time * 30;
    ctx.beginPath(); ctx.ellipse(unit.x, unit.y + 6, 29, 24, 0, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    // bouncing marker chevron above the unit
    const my = unit.y - 52 + Math.sin(S.time * 5) * 3.5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(unit.x - 8, my); ctx.lineTo(unit.x + 8, my); ctx.lineTo(unit.x, my + 11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  for (const t of S.targets) ring(t, '#ff5340');
  for (const t of S.healTargets) ring(t, '#57d977');
  if (S.selected && !S.selected.dead) ring(S.selected, GOLD);
  // cursor brackets
  const cx = OX + S.cursor.c * TILE, cy = OY + S.cursor.r * TILE;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const L = 15, o = 2.5;
  for (const [sx, sy, dx, dy] of [[cx + o, cy + o, 1, 1], [cx + TILE - o, cy + o, -1, 1], [cx + o, cy + TILE - o, 1, -1], [cx + TILE - o, cy + TILE - o, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(sx + dx * L, sy); ctx.lineTo(sx, sy); ctx.lineTo(sx, sy + dy * L);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBanner(ctx, S) {
  if (!S.banner) return;
  const t = S.banner.t / S.banner.dur;
  const alpha = t < 0.14 ? t / 0.14 : t > 0.78 ? (1 - t) / 0.22 : 1;
  const slide = (1 - Math.min(1, t / 0.18)) * 46;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = OX + 396;
  const g = ctx.createLinearGradient(cx - 330, 0, cx + 330, 0);
  g.addColorStop(0, 'rgba(16,20,32,0)'); g.addColorStop(0.22, 'rgba(16,20,32,.88)');
  g.addColorStop(0.78, 'rgba(16,20,32,.88)'); g.addColorStop(1, 'rgba(16,20,32,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - 330, 330 - slide, 660, 104);
  ctx.fillStyle = S.banner.color; ctx.fillRect(cx - 250, 330 - slide, 500, 2);
  ctx.fillRect(cx - 250, 432 - slide, 500, 2);
  text(ctx, S.banner.text, cx, 368 - slide, { font: '700 46px Georgia, serif', color: S.banner.color, align: 'center' });
  text(ctx, S.banner.sub, cx, 406 - slide, { font: 'italic 17px Georgia, serif', color: INK, align: 'center' });
  ctx.restore();
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,10,16,.62)';
  ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#2a3350'); g.addColorStop(1, '#1a2033');
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  return { x, y };
}

// Title-screen side panel: the enemy force you are about to face.
function drawTitleHostPanel(ctx, S) {
  const x = PANEL_X, w = PANEL_W;
  const g = ctx.createLinearGradient(x, 92, x, 786);
  g.addColorStop(0, '#2b2333'); g.addColorStop(1, '#1c1622');
  rr(ctx, x, 92, w, 694, 14); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,110,.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, 'THE ASHEN HOST', x + w / 2, 126, { font: '700 20px Georgia, serif', color: '#ffb09a', align: 'center' });
  text(ctx, 'Seven raiders hold the east bank', x + w / 2, 150, { font: 'italic 13.5px Georgia, serif', color: DIM, align: 'center' });
  const foes = S.units.filter(u => u.side === 'enemy');
  foes.forEach((u, i) => {
    const ry = 186 + i * 72;
    rr(ctx, x + 18, ry - 32, w - 36, 64, 10);
    ctx.fillStyle = u.cls === 'warlord' ? 'rgba(255,120,80,.13)' : 'rgba(255,255,255,.04)'; ctx.fill();
    ctx.strokeStyle = u.cls === 'warlord' ? 'rgba(255,150,90,.55)' : 'rgba(255,255,255,.09)'; ctx.stroke();
    drawFigure(ctx, u, x + 56, ry + 8, 0.82, S.time + i * 0.6);
    text(ctx, u.name, x + 96, ry - 12, { font: '700 16.5px Georgia, serif', color: INK });
    text(ctx, CLASSES[u.cls].label, x + 96, ry + 10, { font: '12.5px system-ui, sans-serif', color: '#ffab9a' });
    const cls = CLASSES[u.cls];
    text(ctx, `HP ${cls.hp} · ATK ${cls.atk} · MOV ${cls.mov}`, x + w - 34, ry - 12,
      { font: '700 12.5px system-ui, sans-serif', color: DIM, align: 'right' });
    text(ctx, cls.rng[0] === cls.rng[1] ? `range ${cls.rng[0]}` : `range ${cls.rng[0]}–${cls.rng[1]}`,
      x + w - 34, ry + 10, { font: '12.5px system-ui, sans-serif', color: DIM, align: 'right' });
  });
  wrap(ctx, 'Break them all — Warlord Vex included — and the vale is yours. Lose your five heroes and it falls.',
    x + 30, 716, w - 60, 19, { font: 'italic 13.5px Georgia, serif', color: '#d8deec' });
}

function drawTitle(ctx, S) {
  ctx.fillStyle = 'rgba(8,10,18,.55)';
  ctx.fillRect(0, 78, W, H - 78);
  const vg = ctx.createRadialGradient(640, 380, 120, 640, 400, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,10,.72)');
  ctx.fillStyle = vg; ctx.fillRect(0, 78, W, H - 78);
  const BC = 424; // board centre — the side panel carries the enemy roster
  text(ctx, 'EMBERFALL', BC, 196, { font: '700 84px Georgia, serif', color: '#ffe9b8', align: 'center' });
  text(ctx, 'T A C T I C S', BC, 256, { font: '700 38px Georgia, serif', color: GOLD, align: 'center' });
  ctx.fillStyle = GOLD; ctx.fillRect(BC - 170, 286, 340, 2);
  text(ctx, 'Five heroes. One river. The Ashen host on the far bank.', BC, 318,
    { font: 'italic 19px Georgia, serif', color: INK, align: 'center' });
  // hero roster
  const heroes = S.units.filter(u => u.side === 'hero');
  heroes.forEach((u, i) => {
    const cx = BC + (i - 2) * 132;
    // soft spotlight disc behind each hero
    const spot = ctx.createRadialGradient(cx, 428, 6, cx, 428, 62);
    spot.addColorStop(0, 'rgba(255,220,150,.20)'); spot.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = spot;
    ctx.beginPath(); ctx.arc(cx, 428, 62, 0, 7); ctx.fill();
    drawFigure(ctx, u, cx, 428, 1.5, S.time + i);
    text(ctx, u.name, cx, 482, { font: '700 14.5px system-ui, sans-serif', color: INK, align: 'center' });
    text(ctx, CLASSES[u.cls].label, cx, 502, { font: '12px system-ui, sans-serif', color: DIM, align: 'center' });
  });
  button(ctx, S, 'start', BC - 140, 536, 280, 60, '⚔  Start Battle', { primary: true, font: '800 21px system-ui, sans-serif' });
  button(ctx, S, 'help', BC - 140, 610, 280, 48, 'How to Play', { font: '700 16px system-ui, sans-serif' });
  text(ctx, 'Mouse or keyboard · Arrows + Enter · Tab cycles heroes · E ends the turn', BC, 706,
    { font: '14px system-ui, sans-serif', color: DIM, align: 'center' });
  text(ctx, 'Terrain matters: pinewood, hills and ruins grant defense — the river only yields at its bridges.', BC, 734,
    { font: '13.5px system-ui, sans-serif', color: DIM, align: 'center' });
  drawTitleHostPanel(ctx, S);
}

function drawHelp(ctx, S) {
  const { x, y } = overlayPanel(ctx, 720, 560);
  text(ctx, 'How to Play', 640, y + 48, { font: '700 34px Georgia, serif', color: GOLD, align: 'center' });
  const lines = [
    ['Goal', 'Defeat all seven of the Ashen host, Warlord Vex included, before your five heroes fall.'],
    ['Your phase', 'Click a hero (or Tab to cycle). Blue tiles show where they can move; click one to advance.'],
    ['Attack', 'Red-ringed foes are in weapon range — click to strike. Foes counterattack if you are in their range.'],
    ['Abilities', 'Knight shrugs off damage · Archer hits harder from hills · Pyromancer splashes neighbours ·'],
    ['', 'Cleric heals wounded allies (green ring) · Scout strikes twice when no counter is possible.'],
    ['Terrain', 'Pinewood +2 DEF, ruins +3 DEF, hills +1 DEF and +1 ranged reach. The river is impassable'],
    ['', 'except at the two timber bridges — hold them, or be held.'],
    ['Enemy phase', 'Press End Turn (E) and the host advances on your nearest heroes. Watch the turn-order bar:'],
    ['', 'it lists everyone fastest-first, dimming as they act.'],
    ['Keys', 'Arrows/WASD cursor · Enter confirm · Q wait · Esc/P pause · M mute · R restart.'],
  ];
  let yy = y + 96;
  for (const [head, body] of lines) {
    if (head) text(ctx, head, x + 44, yy, { font: '800 15px system-ui, sans-serif', color: GOLD });
    text(ctx, body, x + 176, yy, { font: '15px system-ui, sans-serif', color: INK });
    yy += 34;
  }
  button(ctx, S, 'close-help', 530, y + 472, 220, 52, 'Back to Battle', { primary: true });
}

function drawPause(ctx, S) {
  const { x, y } = overlayPanel(ctx, 420, 400);
  text(ctx, 'Paused', 640, y + 58, { font: '700 38px Georgia, serif', color: GOLD, align: 'center' });
  text(ctx, `Round ${S.round} · Score ${S.score}`, 640, y + 98, { font: '15px system-ui, sans-serif', color: DIM, align: 'center' });
  button(ctx, S, 'resume', x + 80, y + 128, 260, 52, 'Resume', { primary: true });
  button(ctx, S, 'restart', x + 80, y + 194, 260, 48, 'Restart Battle');
  button(ctx, S, 'mute', x + 80, y + 254, 260, 48, S.muted ? '♪ Sound: Off' : '♪ Sound: On');
  button(ctx, S, 'title', x + 80, y + 314, 260, 48, 'Abandon to Title', { danger: true });
}

function drawEnd(ctx, S) {
  const won = S.screen === 'victory';
  ctx.fillStyle = won ? 'rgba(20,16,6,.45)' : 'rgba(16,6,6,.55)';
  ctx.fillRect(0, 78, W, H - 78);
  const { x, y } = overlayPanel(ctx, 620, 520);
  text(ctx, won ? 'VICTORY' : 'DEFEAT', 640, y + 66,
    { font: '700 58px Georgia, serif', color: won ? '#ffe9b8' : '#ff9a8a', align: 'center' });
  text(ctx, won ? 'The Ashen host is broken and the vale breathes again.' : 'The vale falls silent beneath the ash.',
    640, y + 112, { font: 'italic 16.5px Georgia, serif', color: INK, align: 'center' });
  if (won) {
    const heroes = S.units.filter(u => u.side === 'hero' && !u.dead);
    heroes.forEach((u, i) => {
      const cx = 640 + (i - (heroes.length - 1) / 2) * 104;
      drawFigure(ctx, u, cx, y + 196, 1.35, S.time + i * 0.7);
      text(ctx, u.name, cx, y + 240, { font: '700 12.5px system-ui, sans-serif', color: INK, align: 'center' });
    });
  }
  const grade = !won ? '—' : S.score >= 5200 ? 'S' : S.score >= 4200 ? 'A' : S.score >= 3200 ? 'B' : 'C';
  const rows = [
    ['Rounds taken', String(S.round)],
    ['Foes felled', `${S.kills} / 7`],
    ['Damage dealt', String(S.damageDealt)],
    ['Heroes standing', `${S.units.filter(u => u.side === 'hero' && !u.dead).length} / 5`],
    ['Final score', String(S.score)],
  ];
  let yy = y + (won ? 282 : 170);
  for (const [label, value] of rows) {
    text(ctx, label, x + 120, yy, { font: '15px system-ui, sans-serif', color: DIM });
    text(ctx, value, x + 500, yy, { font: '800 17px system-ui, sans-serif', color: INK, align: 'right' });
    yy += 32;
  }
  if (won) {
    ctx.save();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + 548, y + 74, 32, 0, 7); ctx.stroke();
    text(ctx, grade, x + 548, y + 76, { font: '700 38px Georgia, serif', color: GOLD, align: 'center' });
    text(ctx, 'GRADE', x + 548, y + 118, { font: '700 10px system-ui, sans-serif', color: DIM, align: 'center' });
    ctx.restore();
  }
  button(ctx, S, 'again', 470, y + 448, 240, 54, won ? '⚔  Play Again' : '↻  Try Again', { primary: true, font: '800 18px system-ui, sans-serif' });
  button(ctx, S, 'title', 726, y + 448, 150, 54, 'Title');
}

export function draw(ctx, S) {
  S.buttons = [];
  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1b2236'); bg.addColorStop(1, '#10141f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  // board frame + tiles
  rr(ctx, OX - 8, OY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fillStyle = '#2c2418'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) drawTile(ctx, S, c, r);
  drawHighlights(ctx, S);
  // units sorted by row for depth
  [...S.units].sort((a, b) => a.y - b.y).forEach(u => drawUnitOnBoard(ctx, S, u));
  // particles + floaters
  for (const p of S.particles) {
    ctx.save();
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const f of S.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1.25 - f.t) * 2.4);
    ctx.font = `800 ${f.big ? 27 : 21}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(10,12,18,.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  ctx.restore();

  drawTopBar(ctx, S);
  if (S.screen !== 'title') {
    drawPanel(ctx, S);
    drawBottom(ctx, S);
  }
  drawBanner(ctx, S);
  // Overlays own the button list while they are up — nothing beneath is clickable.
  if (S.screen === 'title') { S.buttons = []; drawTitle(ctx, S); }
  if (S.screen === 'victory' || S.screen === 'defeat') { S.buttons = []; drawEnd(ctx, S); }
  if (S.paused && S.screen === 'battle') { S.buttons = []; drawPause(ctx, S); }
  if (S.help) { S.buttons = []; drawHelp(ctx, S); }
}
