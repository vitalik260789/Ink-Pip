// Episode 07 — "What If You Never Slept?" Same grammar as ep03/ep04 (reference-matched):
// long continuous location shots, camera glides (~0.9 s ease-in-out) on every line + every ~2.5 s, constant slow push-in,
// dissolves between locations, story beats keyed to the voice lines (LN(i) = start of line i), vertical-aware (E.vertical).
import { E, registerShot, ease, clamp, lerp, text, rr, alpha, FONTS } from '/engine/core.js';
import { POSES, posesAt, breathe } from '/engine/rig2d.js';
import { kText } from '/engine/motion.js';
import { THREE } from '/engine/three-kit.js';
import * as W3 from '/engine/world3d.js';
import { room3d } from '../sets/room3d.js';
import { brain3d, sea3d, wallClock, gameTower } from '../sets/sleep3d.js';
import { INK, PIP, LINES, talkOf } from '../cast.js';

const GOLD = '#ffd47e', CORAL = '#ff7a4a', MINT = '#7cf2a8', SKY = '#9fd0ff', CREAM = '#fff1dc', WATER = '#6ac8ff';
const LN = (i, d = 0) => LINES[i][1] + d, LE = (i, d = 0) => LINES[i][2] + d;
const sstep = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const toScreen = (v, cam) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * E.W, (1 - p.y) / 2 * E.H, p.z]; };
const win = (g, a, b) => g >= a && g < b;
const ramp = (g, a, b) => sstep(clamp((g - a) / (b - a)));
// vertical (Shorts) layout: labels stack in the centre column under the Short's question
const VY0 = 400;
function vPos(x, y, o) { if (!E.vertical || o.anchor) return [E.vertical ? Math.max(220, Math.min(E.W - 220, x)) : x, y]; const side = x < E.W * 0.35 ? 0 : x > E.W * 0.65 ? 1 : 0; return [E.W / 2, VY0 + (y - 150) + side * 92]; }
const vSize = (s, size) => E.vertical ? Math.min(size * 0.9, 980 / (0.6 * s.length)) : size;
const lab = (g, G, s, a, b, x, y, o = {}) => { if (win(G, a, b)) { const [px, py] = vPos(x, y, o); kText(g, G - a, s, px, py, { start: 0.05, mode: o.mode || 'drop', size: vSize(s, o.size || 64), color: o.color || GOLD, glow: 22 }); } };

// ---------- camera: framings + glides + creep (same as ep03) ----------
const CREEP = 0.035, CREEP_MAX = 0.2;
function camState(F, t) {
  let i = 0; while (i < F.length - 1 && t >= F[i + 1][0]) i++;
  const [t0, f] = F[i], m = f.m ?? 0.9;
  const prev = i ? camState(F, t0 - 1e-4) : { ...f };
  const u = i ? (f.ease === 'in' ? ease.in(clamp((t - t0) / m)) : sstep(clamp((t - t0) / m))) : 1;
  const L = (a, b) => a.map((v, j) => lerp(v, b[j], u));
  const st = { pos: L(prev.pos, f.pos), look: L(prev.look, f.look), fov: lerp(prev.fov, f.fov ?? prev.fov, u), roll: lerp(prev.roll || 0, f.roll ?? 0, u),
    lens: [lerp(prev.lens?.[0] ?? 3, f.lens?.[0] ?? prev.lens?.[0] ?? 3, u), lerp(prev.lens?.[1] ?? 0, f.lens?.[1] ?? prev.lens?.[1] ?? 0, u)] };
  const hold = Math.max(0, t - t0 - (i ? m : 0)), k = f.creep === false ? 0 : Math.min(CREEP_MAX, hold * CREEP);
  st.pos = st.pos.map((v, j) => st.look[j] + (v - st.look[j]) * (1 - k));
  return st;
}
let CAM_PUSH = 1;   // vertical: wide shots pull back a little
function applyCam(W, s) { const c = W.camera; if (E.vertical) { const k = CAM_PUSH, sp = CAM_PUSH > 1; const look = [s.look[0] * (sp ? 0.4 : 1), s.look[1] - (sp ? 0 : 0.08), s.look[2]];
    s = { ...s, look, pos: s.pos.map((v, j) => look[j] + (v - s.look[j]) * k), fov: Math.min(72, s.fov * (sp ? 1.35 : 1.25)) }; }
  c.position.set(...s.pos); c.up.set(0, 1, 0); c.lookAt(...s.look); if (s.roll) c.rotateZ(s.roll * Math.PI / 180); c.fov = s.fov; c.updateProjectionMatrix(); W.lens(s.lens[0], s.lens[1]); }
function moveTimes(a, b) {
  const ts = [0]; for (const l of LINES) if (l[1] > a + 0.6 && l[1] < b - 0.8) ts.push(l[1] - a - 0.1);
  ts.push(b - a); const out = [0];
  for (let i = 1; i < ts.length; i++) { let p = out[out.length - 1]; while (ts[i] - p > 2.6 + 0.9) { p += 2.4; out.push(p); } if (ts[i] < b - a - 0.5 && ts[i] - out[out.length - 1] > 1.2) out.push(ts[i]); }
  return out;
}
const speakerAt = (g) => (LINES.find(l => g >= l[1] - 0.15 && g <= l[2]) || [null])[0];
function framings(a, b, pick, extra = []) {
  const F = moveTimes(a, b).map((t, i) => [t, { ...pick(a + t + 0.2, i, speakerAt(a + t + 0.2)) }]);
  for (const [t, f] of extra) { let j = F.findIndex(x => x[0] > t); if (j < 0) j = F.length; F.splice(j, 0, [t, f]); }
  return F.filter((x, i) => i === 0 || x[0] - F[i - 1][0] > 0.35);
}

// ---------- 2D helpers ----------
function burst(g, t, t0, x, y, col = '#fff6d8', n = 14, R = 120) {
  const u = (t - t0) / 0.6; if (u < 0 || u > 1) return; g.save(); g.globalAlpha = 1 - u;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + i, r = R * ease.out(u) * (0.6 + 0.4 * ((i * 7) % 5) / 5), sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r, s = 14 * (1 - u) + 4;
    g.fillStyle = col; g.beginPath(); for (let k = 0; k < 8; k++) { const aa = k * Math.PI / 4, rr2 = k % 2 ? s * 0.35 : s; g.lineTo(sx + Math.cos(aa) * rr2, sy + Math.sin(aa) * rr2); } g.closePath(); g.fill(); }
  g.restore();
}
function card2d(g, x, y, w, h, fn) { g.save(); rr(g, x, y, w, h, 22); g.fillStyle = 'rgba(14,16,40,.82)'; g.fill(); g.lineWidth = 4; g.strokeStyle = alpha(GOLD, 0.7); g.stroke(); fn(); g.restore(); }
function stamp(g, G, t0, x, y, str, col = CORAL) { const k = ease.outBack(clamp((G - t0) / 0.35)); if (k <= 0) return; g.save(); g.translate(...(E.vertical ? [E.W / 2, VY0] : [x, y])); g.rotate(-0.12); g.scale(k, k); rr(g, -160, -55, 320, 110, 16); g.lineWidth = 9; g.strokeStyle = col; g.stroke(); text(g, str, 0, 24, { size: 78, color: col, font: FONTS.ui, weight: 900 }); g.restore(); }
// time badge (top-left): HOUR 1 → HOUR 16 → NIGHT → HOUR 24 → DAY 4
function badge(g, G, list) { let cur = null; for (const [t, s] of list) if (G >= t) cur = [t, s]; if (!cur) return; const k = ease.outBack(clamp((G - cur[0]) / 0.35)); const x = E.vertical ? E.W / 2 : 190, y = E.vertical ? 318 : 96;
  g.save(); g.translate(x, y); g.scale(k, k); rr(g, -130, -40, 260, 80, 40); g.fillStyle = 'rgba(14,16,40,.78)'; g.fill(); g.lineWidth = 4; g.strokeStyle = alpha(GOLD, 0.8); g.stroke(); text(g, cur[1], 0, 15, { size: 42, color: GOLD, font: FONTS.ui, weight: 900 }); g.restore(); }
function teardrop2d(g, x, y, s, col = WATER) { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 7; g.strokeStyle = '#1a0d12'; g.fillStyle = col; g.beginPath(); g.moveTo(0, -80); g.bezierCurveTo(30, -30, 52, 0, 52, 26); g.arc(0, 26, 52, 0, Math.PI); g.bezierCurveTo(-52, 0, -30, -30, 0, -80); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-20, 14, 9, 16, 0.4, 0, 7); g.fill(); g.restore(); }

// ---------- characters ----------
function poseOf(spec, t, speaking) { const p = spec?.[1] ?? 'stand'; let pose = POSES[p] || POSES.stand; if (speaking && (p === 'stand' || p === 'relaxed')) pose = posesAt(t, [[0, POSES.stand], [0.3, POSES.talk]]); return pose; }
// per-line acting: [pip [expr, pose], ink [expr, pose]] (default: speaker stand/explain, listener stand)
const A = {
  0: [['joy', 'point'], ['neutral', 'stand']], 1: [['joy', 'crossArms'], ['surprised', 'stand']], 2: [['smirk', 'shrug'], ['neutral', 'stand']], 3: [['curious', 'stand'], ['smirk', 'pointUp']], 4: [['shocked', 'stand'], ['smirk', 'stand']],
  5: [['surprised', 'handsOnHead'], ['smirk', 'explain']], 6: [['joy', 'cheer'], ['smirk', 'crossArms']], 7: [['happy', 'stand'], ['smile', 'explain']], 8: [['confused', 'shrug'], ['smirk', 'stand']], 9: [['nervous', 'stand'], ['smile', 'point']],
  10: [['awe', 'handsOnHead'], ['smile', 'stand']], 12: [['joy', 'cheer'], ['smile', 'stand']], 13: [['curious', 'think'], ['neutral', 'point']], 14: [['curious', 'point'], ['neutral', 'stand']], 16: [['confused', 'shrug'], ['smirk', 'stand']],
  18: [['curious', 'stand'], ['neutral', 'stand']], 19: [['sleepy', 'stand'], ['neutral', 'explain']], 20: [['smirk', 'crossArms'], ['neutral', 'stand']], 21: [['curious', 'stand'], ['smirk', 'pointUp']], 22: [['surprised', 'stand'], ['neutral', 'stand']],
  24: [['curious', 'think'], ['neutral', 'stand']], 25: [['shocked', 'handsOnHead'], ['neutral', 'explain']], 26: [['confused', 'shrug'], ['neutral', 'stand']], 27: [['curious', 'stand'], ['smile', 'point']],
  28: [['awe', 'point'], ['smile', 'stand']], 30: [['curious', 'stand'], ['neutral', 'stand']], 32: [['joy', 'handsOnHead'], ['smirk', 'stand']], 33: [['curious', 'stand'], ['smile', 'point']], 34: [['awe', 'pointUp'], ['smile', 'stand']],
  36: [['surprised', 'shrug'], ['smirk', 'stand']], 38: [['joy', 'cheer'], ['smile', 'stand']], 39: [['happy', 'stand'], ['neutral', 'explain']], 40: [['curious', 'think'], ['neutral', 'stand']], 42: [['joy', 'stand'], ['smirk', 'stand']],
  44: [['smirk', 'shrug'], ['smirk', 'stand']], 46: [['joy', 'cheer'], ['smile', 'stand']], 47: [['happy', 'stand'], ['smirk', 'stand']], 48: [['curious', 'crossArms'], ['neutral', 'stand']], 49: [['nervous', 'stand'], ['neutral', 'point']],
  50: [['worried', 'stand'], ['neutral', 'stand']], 52: [['sleepy', 'shrug'], ['neutral', 'stand']], 53: [['shocked', 'handsOnHead'], ['neutral', 'explain']], 54: [['surprised', 'stand'], ['neutral', 'stand']], 56: [['worried', 'stand'], ['sad', 'stand']],
  58: [['shocked', 'stand'], ['neutral', 'stand']], 60: [['worried', 'point'], ['neutral', 'stand']], 62: [['angry', 'crossArms'], ['smirk', 'stand']], 63: [['sleepy', 'stand'], ['smirk', 'explain']], 64: [['happy', 'stand'], ['smirk', 'stand']],
  66: [['angry', 'cheer'], ['smirk', 'stand']], 68: [['curious', 'shrug'], ['neutral', 'stand']], 70: [['shocked', 'handsOnHead'], ['smirk', 'stand']],
  72: [['confused', 'pointUp'], ['neutral', 'stand']], 74: [['nervous', 'stand'], ['neutral', 'stand']], 76: [['curious', 'stand'], ['neutral', 'stand']], 78: [['shocked', 'handsOnHead'], ['neutral', 'stand']], 80: [['sad', 'shrug'], ['neutral', 'stand']],
  82: [['smirk', 'crossArms'], ['neutral', 'stand']], 83: [['curious', 'stand'], ['smirk', 'pointUp']], 84: [['smirk', 'shrug'], ['neutral', 'stand']], 86: [['worried', 'stand'], ['neutral', 'stand']], 88: [['curious', 'think'], ['smile', 'stand']], 90: [['curious', 'stand'], ['neutral', 'stand']], 91: [['joy', 'cheer'], ['smile', 'point']],
  92: [['awe', 'point'], ['smile', 'stand']], 94: [['joy', 'wave'], ['smile', 'stand']], 96: [['smirk', 'shrug'], ['smirk', 'stand']], 97: [['curious', 'stand'], ['neutral', 'pointUp']], 98: [['curious', 'pointUp'], ['neutral', 'stand']], 100: [['curious', 'stand'], ['neutral', 'stand']],
  102: [['joy', 'cheer'], ['smile', 'stand']], 104: [['happy', 'stand'], ['smile', 'stand']], 106: [['curious', 'think'], ['neutral', 'stand']], 108: [['joy', 'cheer'], ['smirk', 'stand']], 110: [['confused', 'shrug'], ['smirk', 'stand']], 111: [['curious', 'think'], ['neutral', 'stand']], 113: [['joy', 'point'], ['smile', 'stand']],
  114: [['sleepy', 'stand'], ['smile', 'stand']], 116: [['confused', 'shrug'], ['smile', 'stand']], 118: [['happy', 'stand'], ['smile', 'stand']], 120: [['sleepy', 'wave'], ['smile', 'stand']], 121: [['sleepy', 'stand'], ['smile', 'wave']], 122: [['joy', 'point'], ['smile', 'stand']], 123: [['happy', 'wave'], ['smile', 'wave']],
};
const ACT = LINES.map((l, i) => { const a = A[i]; const def = l[0] === 'PIP' ? [['neutral', 'stand'], ['neutral', 'stand']] : [['neutral', 'stand'], ['neutral', 'explain']];
  const p = a ? a[0] : (A[i - 1]?.[0] || def[0]), k = a ? a[1] : def[1]; return [i === 0 ? 0 : LN(i), p, l[0] === 'INK' && !a ? def[1] : k]; });
const actAt = (g) => { let a = ACT[0]; for (const x of ACT) if (g >= x[0] - 0.08) a = x; return a; };
const PIP_AT = [-0.75, -0.15], INK_AT = [0.7, -0.35];
function castCards(W, o = {}) {
  const pip = W3.card(W, PIP, { x: o.pip?.[0] ?? PIP_AT[0], z: o.pip?.[1] ?? PIP_AT[1], outline: '#241726', rimDir: [0.6, -0.8], rimColor: o.rim || '#ffd2a0' });
  const ink = W3.card(W, INK, { x: o.ink?.[0] ?? INK_AT[0], z: o.ink?.[1] ?? INK_AT[1], outline: '#241726', rimDir: [0.6, -0.8], rimColor: o.rim || '#ffd2a0', gain: 1.0 });
  return { pip, ink };
}
function actCast(s, g, t, y0 = 0) {
  const pt = talkOf('PIP', g), it = talkOf('INK', g), [ta, pa, ia] = actAt(g);
  s.pip.set({ pose: breathe(poseOf(pa, t, pt > 0), t), expr: pa[0], talk: pt, facing: 1, blink: pa[0] === 'sleepy' ? 0 : W3.blinkAt(g, 1) });
  s.ink.set({ pose: breathe(poseOf(ia, t, it > 0), t, 1, 3), expr: ia[0], talk: it, facing: -1, blink: W3.blinkAt(g, 2) });
  const hop = pa[1] === 'cheer' ? Math.max(0, Math.sin(clamp((g - ta - 0.05) / 0.45) * Math.PI)) * 0.12 : 0;
  s.pip.group.position.y = y0 + hop; s.ink.group.position.y = y0; s.pip.blob.material.opacity = 0.75 * clamp(1 - hop * 2.2);
}
function flash(g, G, t0, d = 0.9, col = '#fff6e0') { const u = (G - t0) / d; if (u < 0 || u > 1) return; g.save(); g.globalAlpha = Math.pow(1 - u, 2); g.fillStyle = col; g.fillRect(0, 0, E.W, E.H); g.restore(); }
function blackout(g, G, t0, d = 1.1) { const u = (G - t0) / d; if (u < 0 || u > 1) return; const a = u < 0.12 ? u / 0.12 : u > 0.75 ? (1 - u) / 0.25 : 1; g.save(); g.globalAlpha = a; g.fillStyle = '#050308'; g.fillRect(0, 0, E.W, E.H); g.restore(); }

// ================= ROOM (start: night, almost midnight, a tower of games · end: morning, Pip yawning) =================
const RF = {
  wide: { pos: [0.2, 1.45, 3.3], look: [0.25, 1.05, -1.2], fov: 38, lens: [3.6, 6] },
  two: { pos: [0.05, 1.3, 2.8], look: [0.05, 1.0, -0.6], fov: 36, lens: [2.9, 10] },
  window: { pos: [2.0, 1.45, 0.5], look: [1.3, 1.6, -3.0], fov: 38, lens: [3.4, 8] },
  tower: { pos: [-0.9, 1.0, 1.7], look: [-1.35, 0.55, 0.0], fov: 36, lens: [1.8, 12] },
  clock: { pos: [-1.6, 1.85, 0.4], look: [-2.6, 2.1, -2.9], fov: 32, lens: [3.4, 10] },
  pip: { pos: [-0.25, 1.3, 2.4], look: [-0.55, 1.2, -0.2], fov: 34, lens: [2.6, 12] },
  pip2: { pos: [-0.05, 1.22, 2.55], look: [-0.5, 1.15, -0.3], fov: 35, lens: [2.8, 11] },
  ink: { pos: [1.1, 1.32, 2.3], look: [0.72, 1.2, -0.45], fov: 34, lens: [2.6, 12] },
  ink2: { pos: [0.55, 1.28, 2.6], look: [0.6, 1.15, -0.5], fov: 35, lens: [3.0, 10] },
};
const roomPick = (g, i, who) => (win(g, LN(0), LN(1)) || win(g, LN(6), LN(7))) ? RF.tower : (win(g, LN(3), LN(4)) || win(g, LN(120, 0.8), LN(121))) ? RF.clock
  : (win(g, LN(114), LN(115)) || win(g, LN(119), LN(120))) ? RF.two : win(g, LN(7, 1.5), LN(8)) ? RF.window
  : who === 'PIP' ? (i % 2 ? RF.pip2 : RF.pip) : who === 'INK' ? (i % 3 === 2 ? RF.two : i % 2 ? RF.ink2 : RF.ink) : RF.two;
function buildRoom(p) {
  const night = p.part === 'start';
  const W = W3.inkWorld({ look: night ? 'night' : 'golden', fov: 38, fog: [14, 60], bloom: 0.5, exposure: night ? 1.6 : 1.62 });
  const room = room3d(W, { night, foreground: [-0.72, 1.6] });
  if (!night) { const fill = new THREE.PointLight('#ffe8d0', 7, 9, 1.2); fill.position.set(-0.4, 2.6, 1.8); W.scene.add(fill); }
  const clock = wallClock(W); gameTower(W);
  return { stage: W, room, clock, ...castCards(W), part: p.part };
}
function roomFram(p, a, b) {
  const F = framings(a, b, roomPick, []);
  F[0] = [0, { ...RF.wide }];
  if (p.part === 'end') { const j = F.findIndex(x => x[0] > b - a - 4.6); if (j > 0) F.splice(j); F.push([b - a - 4.2, RF.wide]); }
  return F;
}
function roomDraw(s, t, info) {
  const g = info.globalT; s.F ||= roomFram(info, info.shot.start, info.shot.end); applyCam(s.stage, camState(s.F, t));
  if (s.part === 'start') s.clock.set(23 + 48 / 60 + t / 60 * 6 + 2.0 * ramp(g, LN(7, 1.0), LN(7, 2.2)) * 0 + 0.0); else s.clock.set(9 + 10 / 60 + t / 60 * 6);
  actCast(s, g, t);
}
function roomOverlay(g, t, info, s) {
  const G = info.globalT;
  if (s.part === 'start') {
    lab(g, G, '1/3 OF YOUR LIFE: ASLEEP', LN(3, 0.8), LN(4), E.W * 0.5, 150, { size: 64 });
    lab(g, G, '≈ 25 YEARS', LN(5, 1.6), LN(6), E.W * 0.5, 150, { size: 84, color: GOLD, mode: 'slam' }); lab(g, G, 'WITH YOUR EYES CLOSED', LN(5, 3.0), LN(6), E.W * 0.5, 235, { size: 50, color: CREAM });
    if (G > LN(7, 1.0) && G < LN(8)) stamp(g, G, LN(7, 1.0), E.W * 0.5, E.H * 0.24, 'NO SLEEP!', CORAL);
    flash(g, G, LN(9, 1.6), 1.2, '#f2d8ff');
  }
  if (s.part === 'end') {
    lab(g, G, 'RANDY SLEPT ≈ 14 HOURS', LN(115, 2.0), LN(116), E.W * 0.5, 150, { size: 62, color: GOLD });
    lab(g, G, 'DEEP SLEEP FIRST', LN(117, 1.4), LN(118), E.W * 0.5, 150, { size: 72, color: MINT, mode: 'slam' }); lab(g, G, 'NOT HOUR FOR HOUR', LN(117, 2.6), LN(118), E.W * 0.5, 232, { size: 50, color: CREAM });
    lab(g, G, 'CLEAN · SAVE · RECHARGE', LN(119, 1.2), LN(120), E.W * 0.5, 150, { size: 62, color: GOLD });
    lab(g, G, 'Z z z', LN(121, 0.2), LN(122), E.W * 0.3, 260, { size: 72, color: SKY, mode: 'drop', anchor: 1 });
    if (G > LN(122)) endScreen(g, G - LN(122));
  }
}
function endScreen(g, t) {
  const k = ease.outBack(clamp(t / 0.5)); g.save(); g.translate(E.W * 0.5, E.vertical ? VY0 : E.H * 0.2); g.scale(k, k);
  rr(g, -230, -60, 460, 120, 60); g.fillStyle = '#e8322e'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1a0d12'; g.stroke();
  text(g, 'SUBSCRIBE', 0, 18, { size: 64, color: '#ffffff', font: FONTS.ui, weight: 900 }); g.restore();
  if (t > 3.2) kText(g, t - 3.2, 'WHAT SHOULD WE CHANGE NEXT?', E.W / 2, E.vertical ? VY0 + 150 : E.H * 0.36, { start: 0.05, mode: 'drop', size: vSize('WHAT SHOULD WE CHANGE NEXT?', 56), color: GOLD, glow: 20 });
}

// ================= BRAIN (day · wash · tired · dream) =================
const OUT = {
  two: { pos: [0.05, 1.4, 4.4], look: [0.0, 0.85, -2.5], fov: 38, lens: [4.2, 7] }, pip: { pos: [-0.3, 1.3, 4.0], look: [-0.8, 1.1, 0.6], fov: 34, lens: [3.0, 10] },
  ink: { pos: [1.2, 1.3, 3.9], look: [0.75, 1.1, 0.5], fov: 34, lens: [3.1, 10] }, two2: { pos: [-1.4, 1.2, 4.0], look: [0.3, 0.95, -1.0], fov: 36, lens: [4.2, 8] },
};
const BF = {
  wide: { pos: [0.3, 2.3, 7.0], look: [0.0, 2.6, -12], fov: 44, lens: [12, 0] }, high: { pos: [-1.2, 4.6, 4.6], look: [-3.0, 3.6, -14], fov: 42, lens: [16, 0] },
  floor: { pos: [0.5, 0.75, 3.4], look: [0.3, 0.15, -1.2], fov: 40, lens: [3.2, 8] }, gate: { pos: [1.3, 1.7, 1.9], look: [3.0, 1.5, -1.2], fov: 34, lens: [2.8, 10] },
  far: { pos: [0.2, 1.7, 5.8], look: [0.0, 2.0, -20], fov: 42, lens: [20, 0] }, sea: { pos: [-1.5, 1.9, 1.8], look: [-4.6, 1.8, -3.6], fov: 36, lens: [3.8, 8] },
  lib: { pos: [1.6, 2.6, 3.8], look: [7.5, 3.8, -20], fov: 34, lens: [24, 0] }, fly: { pos: [2.3, 0.9, 2.2], look: [2.2, 4.6, -10], fov: 46, lens: [12, 0] },
  amyg: { pos: [2.1, 1.8, 0.9], look: [4.6, 1.9, -5.4], fov: 38, lens: [6.5, 4] }, ball: { pos: [-0.6, 1.8, 3.6], look: [-3.6, 4.0, -6], fov: 40, lens: [10, 2] },
  clock: { pos: [1.4, 1.8, 3.4], look: [4.2, 3.2, -5], fov: 38, lens: [9, 2] },
};
function brainPick(p) { return (g, i, who) => {
  const cast = who === 'PIP' ? OUT.pip : who === 'INK' ? (i % 2 ? OUT.two2 : OUT.ink) : OUT.two;
  if (p.mode === 'day') { if (g < LN(11)) return BF.wide; if (win(g, LN(11), LN(11, 3))) return BF.high; if (win(g, LN(12), LN(13))) return BF.wide; if (win(g, LN(13, 2.5), LN(15, 2)) || win(g, LN(17), LN(18))) return BF.floor;
    if (win(g, LN(21, 1.0), LN(22)) || win(g, LN(23), LN(23, 3))) return BF.gate; if (win(g, LN(25), LN(26))) return BF.floor; return cast; }
  if (p.mode === 'wash') { if (g < LN(29)) return BF.far; if (win(g, LN(30), LN(31, 3)) ) return [BF.far, BF.wide][i % 2]; if (win(g, LN(33), LN(34, 1))) return BF.fly;
    if (win(g, LN(35, 2), LN(36)) || win(g, LN(36, 0.8), LN(37, 2))) return BF.sea; if (win(g, LN(37, 2), LN(38))) return BF.lib; if (win(g, LN(43, 1), LN(44))) return BF.far; return cast; }
  if (p.mode === 'tired') { if (g < LN(51)) return BF.wide; if (win(g, LN(53), LN(53, 3))) return BF.floor; if (win(g, LN(60), LN(61, 3))) return BF.amyg; if (win(g, LN(62), LN(63))) return BF.amyg; return cast; }
  if (p.mode === 'dream') { if (g < LN(73)) return BF.ball; if (win(g, LN(74), LN(75, 2))) return BF.clock; if (win(g, LN(79), LN(79, 3))) return BF.ball; if (win(g, LN(85), LN(86))) return BF.high; return cast; }
  return cast; }; }
const CPOS = { pip: [-0.8, 1.1], ink: [0.75, 0.9] };
const BSKY = { day: ['#2a1a4a', '#6a3a7a'], wash: ['#0e1a44', '#2a4a8a'], tired: ['#120a1e', '#2a1a30'], dream: ['#3a1050', '#a04a9a'] };
const BFOG = { day: '#5a3a6a', wash: '#24406e', tired: '#1e1424', dream: '#7a3a80' };
function buildBrain(p) {
  const mode = p.mode;
  const W = W3.inkWorld({ look: 'night', fov: 40, fog: mode === 'tired' ? [8, 40] : [12, 60], bloom: 0.65, exposure: mode === 'tired' ? 1.3 : 1.7, sky: BSKY[mode],
    lookOverride: { fog: BFOG[mode], key: mode === 'wash' ? '#9fc8ff' : mode === 'tired' ? '#a890a0' : '#e8c8ff', hemiSky: mode === 'wash' ? '#8ab0f0' : '#c09ae0' } });
  const v = brain3d(W, { mode });
  return { stage: W, v, mode, ...castCards(W, { ...CPOS, rim: mode === 'wash' ? '#b8e0ff' : '#ffd8f0' }) };
}
function brainK(s, g, t) {
  if (s.mode === 'day') return { snow: 0.15 + 0.55 * ramp(g, LN(13), LN(19, 2)) + 0.15 * ramp(g, LN(25, 0.3), LN(25, 1.5)), caf: ramp(g, LN(21, 2.2), LN(21, 4.5)) * (1 - ramp(g, LN(24, 0.5), LN(25, 0.4))) };
  if (s.mode === 'wash') { const w1 = ramp(g, LN(28, 0.3), LN(31, 4)), w2 = ramp(g, LN(43, 1.5), LN(46)); return { spread: ramp(g, LN(28, -0.3), LN(29, 1)) * (1 - 0.6 * ramp(g, LN(48), LN(49, 2))), wave: g < LN(40) ? w1 : w2, snow: 0.85 * (1 - ramp(g, LN(29, 2), LN(32))), mem: ramp(g, LN(33, 0.5), LN(39, 2)), fall: 0 }; }
  if (s.mode === 'tired') { const bo = win(g, LN(52, 1.7), LN(52, 2.8)) || win(g, LN(53, 2.6), LN(53, 3.4)) ? 1 : 0; return { snow: 1.0, dim: Math.max(bo, 0.25 + 0.15 * Math.sin(t * 2.3)), amyg: ramp(g, LN(60, -0.4), LN(60, 0.6)) * (1 - ramp(g, LN(67), LN(68))) }; }
  if (s.mode === 'dream') return { snow: 0.9, dim: 0.15, dream: ramp(g, LN(72, -0.6), LN(72, 0.6)) };
  return {};
}
function brainDraw(s, t, info) {
  const g = info.globalT, v = s.v; s.F ||= framings(info.shot.start, info.shot.end, brainPick(info));
  if (s.mode === 'day' && !s.F.fixed) { s.F[0] = [0, { pos: [0.6, 6.5, 14], look: [0, 3, -10], fov: 46, lens: [16, 0], creep: false }]; s.F.splice(1, 0, [0.05, { ...BF.wide, m: 2.4 }]); s.F.fixed = 1; }
  CAM_PUSH = (g < LN(11) || (s.mode === 'wash' && g < LN(29))) ? 1.3 : 1; applyCam(s.stage, camState(s.F, t)); CAM_PUSH = 1;
  const k = brainK(s, g, t); v.update(t, k); s.k = k;
  if (s.mode === 'tired' && k.dim > 0.9) { s.stage.hemi.intensity = s.stage.L.hemiI * 0.2; } else s.stage.hemi.intensity = s.stage.L.hemiI;
  actCast(s, g, t, 0);
}
function hoursCard(g, G, t0, t1) {   // 0 → 264 HOURS counter + 11 day pips
  const k = ease.outBack(clamp((G - t0) / 0.4)); if (k <= 0) return; const w = E.vertical ? 860 : 900, h = 230, x = E.W / 2 - w / 2, y = E.vertical ? E.H * 0.47 : 300;
  const u = clamp((G - t0 - 0.3) / (t1 - t0 - 0.3)), hrs = Math.round(264 * ease.out(u)), days = Math.floor(hrs / 24);
  g.save(); g.translate(E.W / 2, y + h / 2); g.scale(k, k); g.translate(-E.W / 2, -y - h / 2);
  card2d(g, x, y, w, h, () => { text(g, `${hrs} HOURS AWAKE`, E.W / 2, y + 92, { size: 70, color: GOLD, font: FONTS.ui, weight: 900 });
    for (let i = 0; i < 11; i++) { const cx = x + 90 + i * (w - 180) / 10, on = i < days || (hrs === 264); g.fillStyle = on ? CORAL : 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(cx, y + 160, 22, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#1a0d12'; g.stroke(); }
    text(g, 'DAY 1 ... DAY 11', E.W / 2, y + 212, { size: 28, color: CREAM, font: FONTS.ui, weight: 800 }); });
  g.restore();
}
function brainOverlay(g, t, info, s) {
  const G = info.globalT;
  if (s.mode === 'day') {
    badge(g, G, [[LN(10, 0.6), 'HOUR 1'], [LN(17, 1.0), 'HOUR 8'], [LN(19, 0.4), 'HOUR 16']]);
    lab(g, G, 'NEURONS', LN(11, 2.2), LN(12), E.W * 0.5, 150, { size: 80, color: MINT, mode: 'slam' }); lab(g, G, '≈ 86 BILLION', LN(11, 4.0), LN(12), E.W * 0.5, 232, { size: 56, color: CREAM });
    if (win(G, LN(12, 1.4), LN(13, 0.6))) { const k = ease.outBack(clamp((G - LN(12, 1.4)) / 0.5)), sc = k * (E.vertical ? 0.66 : 1); g.save(); g.translate(E.W / 2, E.vertical ? E.H * 0.3 : E.H * 0.4); g.scale(sc, sc); text(g, 'WHAT IF YOU', 0, -40, { size: 104, color: CREAM, font: FONTS.ui, weight: 900 }); text(g, 'NEVER SLEPT?', 0, 80, { size: 128, color: GOLD, font: FONTS.ui, weight: 900 }); g.restore(); }
    lab(g, G, 'ADENOSINE', LN(15, 2.6), LN(16, 0.8), E.W * 0.5, 150, { size: 80, color: SKY, mode: 'slam' });
    lab(g, G, '"SLEEP SNOW"', LN(17, 0.8), LN(18), E.W * 0.5, 150, { size: 72, color: CREAM }); lab(g, G, 'PILES UP EVERY HOUR', LN(17, 2.4), LN(18), E.W * 0.5, 232, { size: 50, color: GOLD });
    lab(g, G, 'SLEEP PRESSURE', LN(19, 1.6), LN(20), E.W * 0.5, 150, { size: 76, color: GOLD, mode: 'slam' });
    lab(g, G, 'CAFFEINE = A PLUG', LN(21, 2.0), LN(22), E.W * 0.5, 150, { size: 68, color: '#e8b070' }); lab(g, G, 'THE SNOW STAYS', LN(21, 3.6), LN(22), E.W * 0.5, 232, { size: 50, color: CREAM });
    lab(g, G, 'HALF STILL THERE AFTER ≈ 5 H', LN(23, 3.4), LN(24), E.W * 0.5, 150, { size: 58 });
    if (win(G, LN(25, 0.6), LN(26))) stamp(g, G, LN(25, 0.7), E.W * 0.5, E.H * 0.3, 'CRASH!', CORAL);
  }
  if (s.mode === 'wash') {
    badge(g, G, [[LN(28, 0.0), 'NIGHT']]);
    lab(g, G, 'THE NIGHT SHIFT', LN(29, 0.3), LN(29, 3.2), E.W * 0.5, 150, { size: 72, color: SKY, mode: 'slam' }); lab(g, G, 'GAPS ≈ 60% WIDER', LN(29, 4.4), LN(30), E.W * 0.5, 150, { size: 66, color: GOLD }); lab(g, G, '(SLEEPING MICE)', LN(29, 6.0), LN(30), E.W * 0.5, 228, { size: 46, color: CREAM });
    lab(g, G, 'BRAIN WASH', LN(31, 1.6), LN(32), E.W * 0.5, 150, { size: 80, color: WATER, mode: 'slam' });
    lab(g, G, 'MEMORIES', LN(35, 0.4), LN(35, 3.4), E.W * 0.5, 150, { size: 72, color: GOLD }); lab(g, G, 'HIPPOCAMPUS = NOTEBOOK', LN(35, 4.2), LN(36), E.W * 0.5, 150, { size: 58, color: CREAM });
    lab(g, G, '"SEAHORSE"', LN(37, 0.2), LN(37, 2.4), E.W * 0.5, 150, { size: 72, color: GOLD }); lab(g, G, 'NOTEBOOK TO LIBRARY', LN(37, 3.0), LN(38), E.W * 0.5, 150, { size: 64, color: MINT });
    if (win(G, LN(38, 0.6), LN(39))) stamp(g, G, LN(38, 0.7), E.W * 0.5, E.H * 0.3, 'SAVED!', MINT);
    lab(g, G, '4-6 SLEEP CYCLES', LN(41, 1.2), LN(42), E.W * 0.5, 150, { size: 66, color: SKY }); lab(g, G, '≈ 90 MINUTES EACH', LN(41, 3.6), LN(42), E.W * 0.5, 230, { size: 50, color: CREAM });
    lab(g, G, 'LIGHT · DEEP · REM', LN(43, 1.4), LN(44), E.W * 0.5, 150, { size: 66, color: GOLD });
    lab(g, G, 'RAPID EYE MOVEMENT', LN(45, 0.6), LN(46), E.W * 0.5, 150, { size: 62, color: CREAM }); lab(g, G, '= DREAMS', LN(45, 2.6), LN(46), E.W * 0.5, 230, { size: 56, color: '#ffb0f0' });
  }
  if (s.mode === 'tired') {
    badge(g, G, [[LN(50, 0.3), 'HOUR 24']]);
    blackout(g, G, LN(52, 1.7), 1.1); blackout(g, G, LN(53, 2.6), 0.8);
    lab(g, G, 'MICROSLEEP', LN(53, 0.4), LN(53, 2.5), E.W * 0.5, 150, { size: 80, color: CORAL, mode: 'slam' }); lab(g, G, 'A FEW SECONDS · EYES OPEN', LN(53, 3.5), LN(54), E.W * 0.5, 150, { size: 54, color: CREAM });
    lab(g, G, '17 H AWAKE ≈ ALCOHOL', LN(57, 0.6), LN(57, 4.4), E.W * 0.5, 150, { size: 64, color: GOLD }); lab(g, G, '24 H: OVER THE LIMIT', LN(57, 4.6), LN(58), E.W * 0.5, 150, { size: 64, color: CORAL });
    lab(g, G, 'PILOTS · TRUCK DRIVERS: REST RULES', LN(59, 1.0), LN(60), E.W * 0.5, 150, { size: 50, color: CREAM });
    lab(g, G, 'AMYGDALA', LN(61, 0.3), LN(61, 3.2), E.W * 0.5, 150, { size: 80, color: CORAL, mode: 'slam' }); lab(g, G, '≈ 60% STRONGER REACTION', LN(61, 3.6), LN(62), E.W * 0.5, 150, { size: 60, color: GOLD });
    if (win(G, LN(62, 0.3), LN(63))) stamp(g, G, LN(62, 0.4), E.W * 0.5, E.H * 0.3, 'GRUMPY!', CORAL);
    lab(g, G, 'MORE HUNGER · LESS "FULL"', LN(65, 1.6), LN(66), E.W * 0.5, 150, { size: 58, color: GOLD });
    lab(g, G, 'IMMUNE SYSTEM', LN(69, 0.2), LN(70), E.W * 0.5, 150, { size: 72, color: MINT });
    lab(g, G, '< 6 H SLEEP', LN(71, 1.6), LN(72), E.W * 0.5, 150, { size: 66, color: CREAM }); lab(g, G, '≈ 4 TIMES MORE COLDS', LN(71, 3.6), LN(72), E.W * 0.5, 232, { size: 66, color: CORAL, mode: 'slam' });
  }
  if (s.mode === 'dream') {
    badge(g, G, [[LN(72, 0.0), 'DAY 4']]);
    lab(g, G, 'HALLUCINATIONS', LN(75, 0.2), LN(75, 2.2), E.W * 0.5, 150, { size: 72, color: '#ffb0f0', mode: 'slam' });
    lab(g, G, 'RANDY GARDNER · 1964', LN(75, 4.2), LN(76), E.W * 0.5, 150, { size: 62, color: GOLD }); lab(g, G, 'AGE 17 · SAN DIEGO', LN(75, 6.0), LN(76), E.W * 0.5, 230, { size: 50, color: CREAM });
    if (win(G, LN(77, -0.1), LN(78, 1.4))) hoursCard(g, G, LN(77, -0.1), LN(77, 3.0));
    lab(g, G, 'MEMORY · SPEECH · MOOD', LN(79, 3.4), LN(80), E.W * 0.5, 150, { size: 58, color: CREAM });
    lab(g, G, 'NO MORE RECORDS', LN(81, 2.0), LN(82), E.W * 0.5, 150, { size: 68, color: CORAL }); lab(g, G, '(TOO DANGEROUS)', LN(81, 3.2), LN(82), E.W * 0.5, 230, { size: 48, color: CREAM });
    if (win(G, LN(82, 2.4), LN(83, 1.0))) stamp(g, G, LN(82, 2.5), E.W * 0.5, E.H * 0.3, 'MYTH?', GOLD);
    lab(g, G, '6 H A NIGHT · 2 WEEKS', LN(83, 2.6), LN(84), E.W * 0.5, 150, { size: 62, color: GOLD });
    lab(g, G, '= 1-2 NIGHTS WITH NO SLEEP', LN(85, 1.0), LN(86), E.W * 0.5, 150, { size: 58, color: CORAL });
    lab(g, G, 'FELT: "A LITTLE SLEEPY"', LN(87, 1.0), LN(88), E.W * 0.5, 150, { size: 60, color: CREAM });
    lab(g, G, 'MYTH BUSTED', LN(88, 0.4), LN(89), E.W * 0.5, 160, { size: 84, color: MINT, mode: 'slam' });
    lab(g, G, 'ADULTS 7-9 H · KIDS & TEENS: MORE', LN(89, 3.2), LN(90), E.W * 0.5, 150, { size: 52, color: GOLD });
  }
}

// ================= SEA (night ocean · dolphin · frigatebirds) =================
const SF = {
  wide: { pos: [0.3, 1.9, 6.2], look: [0.0, 1.3, -10], fov: 42, lens: [8, 0] }, dol: { pos: [1.0, 1.35, 1.2], look: [2.3, 0.1, -3.2], fov: 38, lens: [4.6, 6] },
  dol2: { pos: [1.3, 1.35, 1.1], look: [0.5, 0.1, -3.2], fov: 40, lens: [4.4, 6] }, birds: { pos: [0.2, 1.0, 3.6], look: [0.0, 9.5, -16], fov: 50, lens: [18, 0] },
  moon: { pos: [0.3, 1.4, 4.4], look: [-16, 20, -110], fov: 44, lens: [60, 0] },
};
const SPOS = { pip: [-0.6, 0.75], ink: [0.55, 0.6] };
const seaPick = (g, i, who) => { const cast = who === 'PIP' ? OUT.pip : who === 'INK' ? (i % 2 ? OUT.two2 : OUT.ink) : OUT.two;
  if (g < LN(92, 1.2)) return SF.wide; if (win(g, LN(93), LN(94, 1)) ) return SF.dol; if (win(g, LN(95, 1), LN(96))) return SF.dol2; if (win(g, LN(97, 2), LN(98, 1.5)) || win(g, LN(99, 1), LN(100)) || win(g, LN(101, 1), LN(101, 5))) return SF.birds;
  if (win(g, LN(103, 1), LN(104))) return SF.birds; if (win(g, LN(105, 1), LN(105, 4))) return SF.moon; if (win(g, LN(112, 1), LN(113))) return SF.moon; return cast; };
function buildSea() {
  const W = W3.inkWorld({ look: 'night', fov: 40, fog: [20, 150], bloom: 0.6, exposure: 1.8, sky: ['#0c1238', '#2e3a7a'], lookOverride: { fog: '#28346a', key: '#c8d4ff' } });
  const v = sea3d(W); return { stage: W, v, ...castCards(W, { ...SPOS, rim: '#c8d0ff' }) };
}
function seaDraw(s, t, info) {
  const g = info.globalT; s.F ||= framings(info.shot.start, info.shot.end, seaPick);
  applyCam(s.stage, camState(s.F, t));
  s.v.update(t, { dolphin: ramp(g, LN(92, -1), LN(97, 2)) * 0.25 + ramp(g, LN(97, 2), LN(110)) * 0.75 });
  actCast(s, g, t, s.v.bob);
}
function seaOverlay(g, t, info, s) {
  const G = info.globalT;
  lab(g, G, 'ONE EYE OPEN', LN(93, 2.2), LN(94, 1.5), E.W * 0.5, 150, { size: 72, color: GOLD, mode: 'slam' });
  lab(g, G, 'HALF-BRAIN SLEEP', LN(95, 0.8), LN(96), E.W * 0.5, 150, { size: 72, color: SKY }); lab(g, G, 'ONE SIDE SLEEPS · ONE SIDE WATCHES', LN(95, 3.0), LN(96), E.W * 0.5, 230, { size: 46, color: CREAM });
  lab(g, G, 'FRIGATEBIRDS', LN(97, 2.4), LN(98), E.W * 0.5, 150, { size: 76, color: MINT, mode: 'slam' });
  lab(g, G, 'WEEKS WITHOUT LANDING', LN(99, 0.4), LN(100), E.W * 0.5, 150, { size: 62, color: CREAM });
  lab(g, G, '≈ 42 MIN OF SLEEP A DAY', LN(101, 0.6), LN(102), E.W * 0.5, 150, { size: 62, color: GOLD }); lab(g, G, 'NAPS ≈ 12 SECONDS', LN(101, 3.0), LN(102), E.W * 0.5, 230, { size: 54, color: CREAM });
  lab(g, G, 'ON LAND: 12+ HOURS', LN(103, 1.8), LN(104), E.W * 0.5, 150, { size: 68, color: MINT, mode: 'slam' });
  lab(g, G, 'EVEN FRUIT FLIES & JELLYFISH', LN(105, 2.4), LN(106), E.W * 0.5, 150, { size: 54, color: CREAM });
  lab(g, G, 'BROWN BAT ≈ 20 H', LN(107, 1.4), LN(108, 1.6), E.W * 0.5, 150, { size: 68, color: GOLD });
  lab(g, G, 'GIRAFFE < 5 H', LN(109, 1.4), LN(110, 1.4), E.W * 0.5, 150, { size: 68, color: '#e8b070' }); lab(g, G, 'SHORT NAPS · STANDING UP', LN(109, 3.4), LN(110, 1.4), E.W * 0.5, 230, { size: 48, color: CREAM });
  lab(g, G, 'FIRST-NIGHT EFFECT', LN(112, 1.2), LN(113), E.W * 0.5, 150, { size: 66, color: SKY }); lab(g, G, 'HALF THE BRAIN ON GUARD', LN(112, 3.6), LN(113), E.W * 0.5, 230, { size: 50, color: CREAM });
}

// ---------- register ----------
for (const shot of E.shots) {
  const p = shot.params || {};
  const reg = (init, draw, overlay) => registerShot(shot.id, { kind: '3d', init: () => init(p), draw, overlay });
  if (shot.kind === 'room') reg(buildRoom, roomDraw, roomOverlay);
  if (shot.kind === 'brain') reg(buildBrain, brainDraw, brainOverlay);
  if (shot.kind === 'sea') reg(buildSea, seaDraw, seaOverlay);
}
