// Episode 08 — "What If the Internet Shut Down for a Month?" Same grammar as ep03/ep07 (reference-matched):
// long continuous location shots, camera glides (~0.9 s ease-in-out) on every line + every ~2.5 s, constant slow push-in,
// dissolves between locations, story beats keyed to the voice lines (LN(i) = start of line i), vertical-aware (E.vertical).
import { E, registerShot, ease, clamp, lerp, text, rr, alpha, FONTS } from '/engine/core.js';
import { POSES, posesAt, breathe } from '/engine/rig2d.js';
import { kText } from '/engine/motion.js';
import { THREE } from '/engine/three-kit.js';
import * as W3 from '/engine/world3d.js';
import { room3d } from '../sets/room3d.js';
import { seabed3d, datacenter3d, street3d, router, boardGame } from '../sets/tech3d.js';
import { INK, PIP, LINES, talkOf } from '../cast.js';

const GOLD = '#ffd47e', CORAL = '#ff7a4a', MINT = '#7cf2a8', SKY = '#9fd0ff', CREAM = '#fff1dc', CYAN = '#7fe6ff';
const LN = (i, d = 0) => LINES[i][1] + d, LE = (i, d = 0) => LINES[i][2] + d;
const sstep = (u) => u * u * u * (u * (u * 6 - 15) + 10);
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
function card2d(g, x, y, w, h, fn) { g.save(); rr(g, x, y, w, h, 22); g.fillStyle = 'rgba(14,16,40,.82)'; g.fill(); g.lineWidth = 4; g.strokeStyle = alpha(GOLD, 0.7); g.stroke(); fn(); g.restore(); }
function stamp(g, G, t0, x, y, str, col = CORAL) { const k = ease.outBack(clamp((G - t0) / 0.35)); if (k <= 0) return; g.save(); g.translate(...(E.vertical ? [E.W / 2, VY0] : [x, y])); g.rotate(-0.12); g.scale(k, k); const w = Math.max(320, str.length * 50 + 60); rr(g, -w / 2, -55, w, 110, 16); g.lineWidth = 9; g.strokeStyle = col; g.stroke(); text(g, str, 0, 24, { size: 78, color: col, font: FONTS.ui, weight: 900 }); g.restore(); }
function badge(g, G, list) { let cur = null; for (const [t, s] of list) if (G >= t) cur = [t, s]; if (!cur) return; const k = ease.outBack(clamp((G - cur[0]) / 0.35)); const x = E.vertical ? E.W / 2 : 190, y = E.vertical ? 318 : 96;
  g.save(); g.translate(x, y); g.scale(k, k); rr(g, -130, -40, 260, 80, 40); g.fillStyle = 'rgba(14,16,40,.78)'; g.fill(); g.lineWidth = 4; g.strokeStyle = alpha(GOLD, 0.8); g.stroke(); text(g, cur[1], 0, 15, { size: 42, color: GOLD, font: FONTS.ui, weight: 900 }); g.restore(); }
// a phone (2D) popping up: 'nonet' = no connection, 'map' = blue dot in a white emptiness, 'spin' = a frozen video with a spinner
function phone2d(g, G, t0, t1, kind, x = E.W * 0.5, y = E.H * 0.42) {
  if (!win(G, t0, t1)) return; const k = ease.outBack(clamp((G - t0) / 0.4)) * (1 - ease.in(clamp((G - t1 + 0.3) / 0.3))); if (k <= 0.01) return;
  const t = G - t0; if (E.vertical) { x = E.W / 2; y = E.H * 0.42; }
  const wide = kind === 'spin', w = wide ? 520 : 300, h = wide ? 340 : 540;
  g.save(); g.translate(x, y); g.scale(k, k); g.rotate(-0.04);
  rr(g, -w / 2 - 18, -h / 2 - 18, w + 36, h + 36, 40); g.fillStyle = '#1a1622'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#05030a'; g.stroke();
  rr(g, -w / 2, -h / 2, w, h, 22); g.fillStyle = kind === 'map' ? '#f4f4f0' : kind === 'spin' ? '#2a3a5a' : '#202838'; g.fill();
  if (kind === 'nonet') { g.strokeStyle = '#8a92a8'; g.lineWidth = 16; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, -10, 40 + i * 40, Math.PI * 1.22, Math.PI * 1.78); g.stroke(); } g.fillStyle = '#8a92a8'; g.beginPath(); g.arc(0, -10, 12, 0, 7); g.fill();
    g.strokeStyle = CORAL; g.lineWidth = 18; g.beginPath(); g.moveTo(-90, -150); g.lineTo(90, 30); g.stroke(); text(g, 'NO', 0, 120, { size: 52, color: CREAM, font: FONTS.ui, weight: 900 }); text(g, 'CONNECTION', 0, 178, { size: 40, color: CREAM, font: FONTS.ui, weight: 900 }); }
  if (kind === 'map') { const p = 1 + 0.25 * Math.sin(t * 6); g.fillStyle = 'rgba(60,140,255,.25)'; g.beginPath(); g.arc(0, 0, 46 * p, 0, 7); g.fill(); g.fillStyle = '#3a8cff'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke();
    g.fillStyle = '#c8c8c8'; for (let i = 0; i < 3; i++) { rr(g, -110, 150 + i * 30, 220 - i * 50, 14, 7); g.fill(); } text(g, '?', 110, -170, { size: 70, color: '#b0b0b0', font: FONTS.ui, weight: 900 }); }
  if (kind === 'spin') { g.fillStyle = '#4a6a9a'; g.beginPath(); g.moveTo(-w / 2, h / 2); g.lineTo(-60, -30); g.lineTo(40, 60); g.lineTo(110, 0); g.lineTo(w / 2, h / 2); g.closePath(); g.fill(); g.fillStyle = '#ffd47e'; g.beginPath(); g.arc(150, -90, 36, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-w / 2, -h / 2, w, h); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.floor(t * 10) * Math.PI / 5; g.fillStyle = `rgba(255,255,255,${0.15 + 0.85 * i / 9})`; g.beginPath(); g.arc(Math.cos(a) * 50, Math.sin(a) * 50, 9, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; g.fillRect(-w / 2 + 20, h / 2 - 30, w - 40, 8); g.fillStyle = CORAL; g.fillRect(-w / 2 + 20, h / 2 - 30, (w - 40) * 0.93, 8); }
  g.restore();
}
function counterCard(g, G, t0, t1, n, title, sub) {   // 0 → n counter
  const k = ease.outBack(clamp((G - t0) / 0.4)); if (k <= 0 || !win(G, t0, t1)) return; const w = E.vertical ? 860 : 820, h = 220, x = E.W / 2 - w / 2, y = E.vertical ? E.H * 0.47 : 290;
  const u = clamp((G - t0 - 0.3) / 2.2), v = Math.round(n * ease.out(u));
  g.save(); g.translate(E.W / 2, y + h / 2); g.scale(k, k); g.translate(-E.W / 2, -y - h / 2);
  card2d(g, x, y, w, h, () => { text(g, `${v} ${title}`, E.W / 2, y + 100, { size: 78, color: GOLD, font: FONTS.ui, weight: 900 });
    const cols = Math.min(n, 38); for (let i = 0; i < cols; i++) { const cx = x + 50 + i * (w - 100) / (cols - 1); g.fillStyle = i < v ? CORAL : 'rgba(255,255,255,.18)'; g.fillRect(cx - 7, y + 140, 12, 26); }
    text(g, sub, E.W / 2, y + 200, { size: 28, color: CREAM, font: FONTS.ui, weight: 800 }); });
  g.restore();
}
function countdown(g, G, t0) { [['3', 0], ['2', 0.33], ['1', 0.62]].forEach(([s, d]) => { const u = (G - t0 - d) / 0.45; if (u < 0 || u > 1) return; g.save(); g.globalAlpha = 1 - Math.max(0, u - 0.6) / 0.4; g.translate(E.W / 2, E.vertical ? E.H * 0.42 : E.H * 0.42); g.scale(0.6 + ease.outBack(clamp(u * 2.5)) * 0.6, 0.6 + ease.outBack(clamp(u * 2.5)) * 0.6); text(g, s, 0, 70, { size: 220, color: CORAL, font: FONTS.ui, weight: 900 }); g.restore(); }); }
function blackout(g, G, t0, d = 1.1) { const u = (G - t0) / d; if (u < 0 || u > 1) return; const a = u < 0.12 ? u / 0.12 : u > 0.75 ? (1 - u) / 0.25 : 1; g.save(); g.globalAlpha = a; g.fillStyle = '#050308'; g.fillRect(0, 0, E.W, E.H); g.restore(); }

// ---------- characters ----------
function poseOf(spec, t, speaking) { const p = spec?.[1] ?? 'stand'; let pose = POSES[p] || POSES.stand; if (speaking && (p === 'stand' || p === 'relaxed')) pose = posesAt(t, [[0, POSES.stand], [0.3, POSES.talk]]); return pose; }
// per-line acting: [pip [expr, pose], ink [expr, pose]] (default: speaker stand/explain, listener stand)
const A = {
  0: [['shocked', 'handsOnHead'], ['neutral', 'stand']], 1: [['angry', 'phone'], ['curious', 'stand']], 2: [['worried', 'phone'], ['neutral', 'stand']], 3: [['angry', 'crossArms'], ['smirk', 'crossArms']], 4: [['sad', 'shrug'], ['smirk', 'stand']],
  5: [['curious', 'stand'], ['smirk', 'pointUp']], 6: [['shocked', 'handsOnHead'], ['smirk', 'stand']], 7: [['surprised', 'stand'], ['neutral', 'explain']], 8: [['sad', 'phone'], ['smirk', 'stand']], 9: [['curious', 'stand'], ['smile', 'point']], 10: [['joy', 'pointUp'], ['smirk', 'stand']],
  11: [['confused', 'shrug'], ['smirk', 'stand']], 13: [['surprised', 'point'], ['neutral', 'stand']], 15: [['confused', 'shrug'], ['neutral', 'stand']], 17: [['curious', 'stand'], ['neutral', 'stand']], 19: [['curious', 'think'], ['neutral', 'stand']],
  21: [['curious', 'stand'], ['neutral', 'stand']], 22: [['awe', 'handsOnHead'], ['smile', 'explain']], 23: [['curious', 'pointUp'], ['neutral', 'stand']], 25: [['joy', 'cheer'], ['smirk', 'stand']], 26: [['happy', 'stand'], ['smile', 'stand']], 27: [['curious', 'think'], ['neutral', 'stand']],
  29: [['joy', 'point'], ['smile', 'stand']], 31: [['smirk', 'crossArms'], ['smile', 'stand']], 32: [['scared', 'handsOnHead'], ['neutral', 'stand']], 33: [['scared', 'stand'], ['smirk', 'explain']], 34: [['curious', 'stand'], ['smirk', 'stand']],
  36: [['sad', 'shrug'], ['smile', 'stand']], 37: [['curious', 'stand'], ['neutral', 'pointUp']], 38: [['shocked', 'stand'], ['neutral', 'stand']], 40: [['shocked', 'handsOnHead'], ['neutral', 'stand']], 42: [['curious', 'think'], ['neutral', 'stand']],
  44: [['joy', 'cheer'], ['smile', 'stand']], 46: [['happy', 'stand'], ['smile', 'stand']], 47: [['curious', 'stand'], ['smirk', 'point']],
  48: [['nervous', 'crossArms'], ['smile', 'stand']], 50: [['confused', 'pointUp'], ['neutral', 'stand']], 51: [['surprised', 'stand'], ['smirk', 'explain']], 52: [['nervous', 'crossArms'], ['neutral', 'stand']], 54: [['curious', 'stand'], ['neutral', 'stand']],
  56: [['curious', 'stand'], ['neutral', 'stand']], 58: [['happy', 'phone'], ['neutral', 'stand']], 60: [['curious', 'think'], ['neutral', 'stand']], 62: [['joy', 'cheer'], ['smile', 'stand']], 63: [['curious', 'stand'], ['neutral', 'stand']],
  65: [['curious', 'stand'], ['neutral', 'stand']], 66: [['surprised', 'stand'], ['smirk', 'explain']], 67: [['joy', 'handsOnHead'], ['smile', 'stand']], 68: [['happy', 'stand'], ['smile', 'stand']], 69: [['smirk', 'crossArms'], ['neutral', 'stand']], 70: [['nervous', 'stand'], ['smirk', 'pointUp']],
  71: [['shocked', 'phone'], ['neutral', 'stand']], 73: [['confused', 'shrug'], ['neutral', 'stand']], 75: [['worried', 'stand'], ['neutral', 'stand']], 77: [['sad', 'shrug'], ['neutral', 'stand']], 78: [['nervous', 'stand'], ['smirk', 'stand']],
  79: [['curious', 'stand'], ['neutral', 'stand']], 81: [['happy', 'phone'], ['neutral', 'stand']], 82: [['curious', 'stand'], ['smile', 'pointUp']], 83: [['surprised', 'stand'], ['neutral', 'stand']], 85: [['sad', 'phone'], ['smirk', 'stand']],
  87: [['curious', 'phone'], ['neutral', 'stand']], 89: [['angry', 'cheer'], ['smirk', 'stand']], 91: [['worried', 'stand'], ['neutral', 'stand']], 93: [['curious', 'think'], ['neutral', 'stand']], 95: [['worried', 'stand'], ['neutral', 'stand']],
  97: [['curious', 'stand'], ['neutral', 'stand']], 99: [['sad', 'shrug'], ['neutral', 'stand']], 101: [['happy', 'stand'], ['smile', 'stand']], 103: [['joy', 'cheer'], ['smile', 'stand']], 104: [['curious', 'stand'], ['neutral', 'stand']], 106: [['sad', 'crossArms'], ['smirk', 'stand']],
  108: [['curious', 'stand'], ['neutral', 'stand']], 110: [['curious', 'think'], ['neutral', 'stand']], 112: [['joy', 'point'], ['smile', 'stand']], 113: [['happy', 'stand'], ['smile', 'stand']], 114: [['sad', 'stand'], ['smile', 'stand']],
  116: [['surprised', 'shrug'], ['smile', 'stand']], 118: [['curious', 'stand'], ['neutral', 'stand']], 119: [['awe', 'stand'], ['neutral', 'explain']], 120: [['worried', 'stand'], ['neutral', 'stand']], 122: [['sad', 'stand'], ['neutral', 'stand']],
  124: [['curious', 'stand'], ['neutral', 'stand']], 126: [['curious', 'think'], ['neutral', 'stand']], 128: [['surprised', 'handsOnHead'], ['neutral', 'stand']], 129: [['happy', 'stand'], ['smile', 'stand']],
  130: [['curious', 'think'], ['neutral', 'stand']], 131: [['curious', 'stand'], ['smirk', 'crossArms']], 132: [['surprised', 'stand'], ['smirk', 'stand']], 134: [['curious', 'stand'], ['neutral', 'stand']], 136: [['happy', 'point'], ['smile', 'stand']],
  138: [['smirk', 'crossArms'], ['neutral', 'stand']], 140: [['sad', 'shrug'], ['smile', 'stand']], 141: [['joy', 'stand'], ['smile', 'stand']], 142: [['curious', 'think'], ['neutral', 'stand']], 143: [['curious', 'stand'], ['curious', 'stand']],
  144: [['happy', 'point'], ['smile', 'stand']], 145: [['happy', 'stand'], ['smile', 'stand']], 146: [['joy', 'wave'], ['smile', 'stand']], 147: [['happy', 'stand'], ['smile', 'point']], 148: [['joy', 'phone'], ['smile', 'wave']],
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
function actCast(s, g, t, y0 = 0, y1 = y0) {
  const pt = talkOf('PIP', g), it = talkOf('INK', g), [ta, pa, ia] = actAt(g);
  s.pip.set({ pose: breathe(poseOf(pa, t, pt > 0), t), expr: pa[0], talk: pt, facing: 1, blink: W3.blinkAt(g, 1) });
  s.ink.set({ pose: breathe(poseOf(ia, t, it > 0), t, 1, 3), expr: ia[0], talk: it, facing: -1, blink: W3.blinkAt(g, 2) });
  const hop = pa[1] === 'cheer' ? Math.max(0, Math.sin(clamp((g - ta - 0.05) / 0.45) * Math.PI)) * 0.12 : 0;
  s.pip.group.position.y = y0 + hop; s.ink.group.position.y = y1; s.pip.blob.material.opacity = 0.75 * clamp(1 - hop * 2.2);
}
const OUT = {
  two: { pos: [0.05, 1.4, 4.4], look: [0.0, 0.85, -2.5], fov: 38, lens: [4.2, 7] }, pip: { pos: [-0.3, 1.3, 4.0], look: [-0.8, 1.1, 0.6], fov: 34, lens: [3.0, 10] },
  ink: { pos: [1.2, 1.3, 3.9], look: [0.75, 1.1, 0.5], fov: 34, lens: [3.1, 10] }, two2: { pos: [-1.4, 1.2, 4.0], look: [0.3, 0.95, -1.0], fov: 36, lens: [4.2, 8] },
};
const castPick = (who, i) => who === 'PIP' ? OUT.pip : who === 'INK' ? (i % 2 ? OUT.two2 : OUT.ink) : OUT.two;

// ================= ROOM (start: day, the video freezes, the router blinks red · end: evening, board game, router green) =================
const RF = {
  wide: { pos: [0.2, 1.45, 3.3], look: [0.25, 1.05, -1.2], fov: 38, lens: [3.6, 6] },
  two: { pos: [0.05, 1.3, 2.8], look: [0.05, 1.0, -0.6], fov: 36, lens: [2.9, 10] },
  window: { pos: [2.0, 1.45, 0.5], look: [1.3, 1.6, -3.0], fov: 38, lens: [3.4, 8] },
  router: { pos: [-1.35, 1.2, -1.0], look: [-2.15, 0.9, -2.3], fov: 32, lens: [1.5, 12] },
  game: { pos: [0.1, 1.55, 2.1], look: [0.0, 0.55, 0.4], fov: 38, lens: [1.9, 10] },
  pip: { pos: [-0.25, 1.3, 2.4], look: [-0.55, 1.2, -0.2], fov: 34, lens: [2.6, 12] },
  pip2: { pos: [-0.05, 1.22, 2.55], look: [-0.5, 1.15, -0.3], fov: 35, lens: [2.8, 11] },
  ink: { pos: [1.1, 1.32, 2.3], look: [0.72, 1.2, -0.45], fov: 34, lens: [2.6, 12] },
  ink2: { pos: [0.55, 1.28, 2.6], look: [0.6, 1.15, -0.5], fov: 35, lens: [3.0, 10] },
};
const roomPick = (g, i, who) => (win(g, LN(2, 1.0), LN(3, 0.5)) || win(g, LN(147), LN(148))) ? RF.router : win(g, LN(5), LN(6)) ? RF.window
  : (win(g, LN(144), LN(145)) || win(g, LN(142, 0.5), LN(143))) ? RF.game : (win(g, LN(131), LN(132)) || win(g, LN(146), LN(147))) ? RF.two
  : who === 'PIP' ? (i % 2 ? RF.pip2 : RF.pip) : who === 'INK' ? (i % 3 === 2 ? RF.two : i % 2 ? RF.ink2 : RF.ink) : RF.two;
function buildRoom(p) {
  const night = p.part === 'end';
  const W = W3.inkWorld({ look: night ? 'night' : 'golden', fov: 38, fog: [14, 60], bloom: 0.5, exposure: night ? 1.6 : 1.62 });
  const room = room3d(W, { night, foreground: [-0.72, 1.6] });
  if (!night) { const fill = new THREE.PointLight('#ffe8d0', 7, 9, 1.2); fill.position.set(-0.4, 2.6, 1.8); W.scene.add(fill); }
  const rt = router(W); if (night) boardGame(W, 0.0, 0.5);
  return { stage: W, room, rt, ...castCards(W), part: p.part };
}
function roomFram(p, a, b) {
  const F = framings(a, b, roomPick, []);
  F[0] = [0, { ...RF.wide }];
  if (p.part === 'end') { const j = F.findIndex(x => x[0] > b - a - 4.6); if (j > 0) F.splice(j); F.push([b - a - 4.2, RF.wide]); }
  return F;
}
function roomDraw(s, t, info) {
  const g = info.globalT; s.F ||= roomFram(info, info.shot.start, info.shot.end); applyCam(s.stage, camState(s.F, t));
  s.rt.set(s.part === 'start' ? (g < LN(0, 0.2) ? 'green' : 'red') : 'green', t);
  actCast(s, g, t);
}
function roomOverlay(g, t, info, s) {
  const G = info.globalT;
  if (s.part === 'start') {
    phone2d(g, G, 0.0, LN(1, 0.4), 'spin', E.W * 0.5, E.H * 0.36);
    lab(g, G, 'NO INTERNET', LN(2, 1.0), LN(3), E.W * 0.5, 150, { size: 72, color: CORAL, mode: 'slam' });
    lab(g, G, '10 SECONDS', LN(3, 0.6), LN(4, 1.2), E.W * 0.5, 150, { size: 72, color: GOLD });
    lab(g, G, 'A WHOLE MONTH?', LN(5, 2.6), LN(6), E.W * 0.5, 150, { size: 80, color: GOLD, mode: 'slam' });
    lab(g, G, '≈ 6 BILLION PEOPLE ONLINE', LN(7, 0.6), LN(7, 3.0), E.W * 0.5, 150, { size: 62 }); lab(g, G, '3 OUT OF 4 HUMANS', LN(7, 3.0), LN(8), E.W * 0.5, 150, { size: 70, color: MINT, mode: 'slam' });
    lab(g, G, 'SATELLITES?', LN(10, 1.2), LN(11), E.W * 0.5, 150, { size: 80, color: SKY, mode: 'slam' });
  }
  if (s.part === 'end') {
    lab(g, G, 'NO BIG BUTTON', LN(131, 1.0), LN(132), E.W * 0.5, 150, { size: 80, color: GOLD, mode: 'slam' });
    lab(g, G, 'A WEB OF NETWORKS', LN(133, 0.6), LN(133, 3.0), E.W * 0.5, 150, { size: 66, color: SKY }); lab(g, G, 'ROAD BROKEN? TAKE ANOTHER ROAD', LN(133, 3.0), LN(134), E.W * 0.5, 150, { size: 52, color: CREAM });
    lab(g, G, 'BUILT TO SURVIVE DAMAGE', LN(135, 2.4), LN(136), E.W * 0.5, 150, { size: 60, color: MINT });
    lab(g, G, '600+ CABLES · REPAIR SHIPS', LN(139, 1.0), LN(140), E.W * 0.5, 150, { size: 56, color: GOLD });
    if (G > LN(146)) endScreen(g, G - LN(146));
  }
}
function endScreen(g, t) {
  const k = ease.outBack(clamp(t / 0.5)); g.save(); g.translate(E.W * 0.5, E.vertical ? VY0 : E.H * 0.2); g.scale(k, k);
  rr(g, -230, -60, 460, 120, 60); g.fillStyle = '#e8322e'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1a0d12'; g.stroke();
  text(g, 'SUBSCRIBE', 0, 18, { size: 64, color: '#ffffff', font: FONTS.ui, weight: 900 }); g.restore();
  if (t > 3.2) kText(g, t - 3.2, 'WHAT SHOULD WE SWITCH OFF NEXT?', E.W / 2, E.vertical ? VY0 + 150 : E.H * 0.36, { start: 0.05, mode: 'drop', size: vSize('WHAT SHOULD WE SWITCH OFF NEXT?', 54), color: GOLD, glow: 20 });
}

// ================= SEABED (on: cable, shark, net, anchor, repair hook · break: Tonga) =================
const SB = {
  wide: { pos: [0.3, 1.7, 5.6], look: [0.6, 0.9, -6], fov: 42, lens: [6, 0] },
  cable: { pos: [2.2, 0.95, 1.4], look: [2.9, 0.25, -1.65], fov: 36, lens: [3.2, 8] },
  glass: { pos: [3.7, 0.7, 0.7], look: [4.3, 0.28, -1.2], fov: 30, lens: [2.0, 14] },
  far: { pos: [-1.2, 1.1, 2.4], look: [-12, 0.3, -6], fov: 40, lens: [10, 0] },
  up: { pos: [0.6, 1.0, 4.6], look: [5.0, 5.5, -5.0], fov: 54, lens: [14, 0] },
  shark: { pos: [3.7, 1.0, 1.9], look: [2.5, 0.55, -1.35], fov: 38, lens: [3.4, 8] },
  net: { pos: [0.3, 1.9, 5.2], look: [-1.0, 1.0, -6.5], fov: 46, lens: [10, 0] },
  anchor: { pos: [-1.0, 1.7, 3.0], look: [-3.4, 1.4, -4.2], fov: 42, lens: [7, 2] },
  hook: { pos: [5.4, 1.8, 4.2], look: [8.2, 1.6, 0.6], fov: 42, lens: [5, 2] },
  volc: { pos: [0.4, 1.6, 5.4], look: [-6, 5.0, -30], fov: 44, lens: [30, 0] },
  pieces: { pos: [-0.6, 1.8, 2.2], look: [-2.2, 0.2, -2.4], fov: 40, lens: [4, 6] },
  lift: { pos: [-0.4, 1.4, 3.0], look: [-2.0, 2.2, -2.4], fov: 44, lens: [5, 2] },
};
function seaPick(p) { return (g, i, who) => {
  const cast = castPick(who, i);
  if (p.mode === 'on') {
    if (g < LN(12)) return SB.wide; if (win(g, LN(12, 2.0), LN(13, 1.4))) return SB.cable; if (win(g, LN(14, 1.6), LN(16, 4))) return SB.glass; if (win(g, LN(18, 1.0), LN(18, 6))) return SB.glass;
    if (win(g, LN(20, 2.0), LN(20, 6)) || win(g, LN(22), LN(23))) return SB.far; if (win(g, LN(24, 0.5), LN(24, 5)) || win(g, LN(28, 0.4), LN(29, 1))) return SB.up;
    if (win(g, LN(32, -0.4), LN(33, 1)) || win(g, LN(35, 0.5), LN(36, 1.5))) return SB.shark; if (win(g, LN(37, 1.0), LN(37, 3.4))) return SB.net;
    if (win(g, LN(37, 3.4), LN(38, 1.2)) || win(g, LN(39, 0.5), LN(39, 3))) return SB.anchor; if (win(g, LN(41, 1.0), LN(42))) return SB.up; if (win(g, LN(42), LN(44, 1))) return SB.hook;
    if (win(g, LN(45, 1.0), LN(45, 4))) return SB.far; return cast; }
  if (g < LN(119, 1.0)) return SB.volc; if (win(g, LN(119, 4.5), LN(119, 9))) return SB.volc; if (win(g, LN(121, 0.5), LN(121, 6))) return SB.pieces;
  if (win(g, LN(125, 0.5), LN(126, 1))) return SB.lift; if (win(g, LN(127, 0.5), LN(127, 5))) return SB.pieces; return cast; }; }
function buildSea(p) {
  const brk = p.mode === 'break';
  const W = W3.inkWorld({ look: 'day', fov: 40, fog: brk ? [5, 46] : [6, 60], bloom: 0.55, exposure: brk ? 1.5 : 1.45, sky: brk ? ['#4a5a6a', '#1e2a38'] : ['#4ab0e0', '#0f4a7a'],
    lookOverride: { fog: brk ? '#2a3442' : '#16588a', key: brk ? '#d8c8b8' : '#cfeeff', hemiSky: brk ? '#8a98a8' : '#8ad0ff', hemiGround: brk ? '#3a3a40' : '#2a5a6a', keyI: 3.0 } });
  const v = seabed3d(W, { mode: p.mode });
  return { stage: W, v, mode: p.mode, ...castCards(W, { rim: brk ? '#ffc8a0' : '#bfefff' }) };
}
function seaK(s, g) {
  if (s.mode === 'on') return { shark: 0.45 * ramp(g, LN(31, 0.6), LN(32, 0.9)) + 0.15 * ramp(g, LN(32, 0.9), LN(36, 0.5)) + 0.4 * ramp(g, LN(36, 0.5), LN(37, 1.5)),
    net: ramp(g, LN(37, 0.6), LN(38, 1.5)), anchor: ramp(g, LN(37, 3.0), LN(39, 2.5)), hook: ramp(g, LN(41, 0.8), LN(43, 1)) * 0.52 + ramp(g, LN(43, 3.0), LN(44, 1)) * 0.48 };
  return { hook: ramp(g, LN(125, 0.6), LN(125, 3)) * 0.52 + ramp(g, LN(125, 3.2), LN(126, 1)) * 0.48 };
}
function seaDraw(s, t, info) {
  const g = info.globalT; s.F ||= framings(info.shot.start, info.shot.end, seaPick(info));
  if (s.mode === 'on' && !s.F.fixed) { s.F[0] = [0, { pos: [0.3, 7.5, 9], look: [0.6, 1, -6], fov: 46, lens: [12, 0], creep: false }]; s.F.splice(1, 0, [0.05, { ...SB.wide, m: 2.4 }]); s.F.fixed = 1; }
  CAM_PUSH = (g < LN(12)) ? 1.3 : 1; applyCam(s.stage, camState(s.F, t)); CAM_PUSH = 1;
  s.v.update(t, seaK(s, g));
  actCast(s, g, t, s.v.h(PIP_AT[0], PIP_AT[1]) + 0.02, s.v.h(INK_AT[0], INK_AT[1]) + 0.02);
}
function seaOverlay(g, t, info, s) {
  const G = info.globalT;
  if (s.mode === 'on') {
    if (win(G, LN(11, 0.4), LN(12, 0.6))) { const k = ease.outBack(clamp((G - LN(11, 0.4)) / 0.5)), sc = k * (E.vertical ? 0.62 : 1); g.save(); g.translate(E.W / 2, E.vertical ? E.H * 0.3 : E.H * 0.38); g.scale(sc, sc);
      text(g, 'WHAT IF THE INTERNET', 0, -50, { size: 96, color: CREAM, font: FONTS.ui, weight: 900 }); text(g, 'SHUT DOWN FOR A MONTH?', 0, 70, { size: 104, color: GOLD, font: FONTS.ui, weight: 900 }); g.restore(); }
    lab(g, G, 'ALMOST ALL DATA BETWEEN', LN(12, 2.6), LN(13), E.W * 0.5, 150, { size: 60, color: CREAM }); lab(g, G, 'CONTINENTS: CABLES', LN(12, 3.6), LN(13), E.W * 0.5, 232, { size: 70, color: GOLD, mode: 'slam' });
    lab(g, G, '≈ A GARDEN HOSE', LN(13, 0.6), LN(14), E.W * 0.5, 150, { size: 72, color: MINT });
    lab(g, G, 'GLASS FIBRES', LN(14, 2.2), LN(15), E.W * 0.5, 150, { size: 76, color: CYAN, mode: 'slam' }); lab(g, G, 'THIN AS A HAIR', LN(14, 3.2), LN(15), E.W * 0.5, 232, { size: 52, color: CREAM });
    lab(g, G, 'FLASHES OF LASER LIGHT', LN(16, 0.6), LN(17), E.W * 0.5, 150, { size: 62, color: CYAN });
    lab(g, G, '≈ 200,000 KM', LN(18, 1.4), LN(19), E.W * 0.5, 150, { size: 84, color: GOLD, mode: 'slam' }); lab(g, G, 'EVERY SECOND', LN(18, 2.8), LN(19), E.W * 0.5, 240, { size: 54, color: CREAM });
    lab(g, G, '600+ CABLES', LN(20, 0.8), LN(20, 3.2), E.W * 0.5, 150, { size: 80, color: GOLD, mode: 'slam' }); lab(g, G, '1.5 MILLION KM', LN(20, 3.2), LN(21), E.W * 0.5, 150, { size: 80, color: MINT, mode: 'slam' });
    lab(g, G, '≈ 37 × AROUND THE EARTH', LN(22, 0.5), LN(23), E.W * 0.5, 150, { size: 66, color: GOLD });
    lab(g, G, 'SATELLITES: A TINY SLICE', LN(24, 2.6), LN(25), E.W * 0.5, 150, { size: 62, color: SKY });
    lab(g, G, 'CABLE SHIPS', LN(28, 0.6), LN(29), E.W * 0.5, 150, { size: 72, color: GOLD });
    lab(g, G, 'NEAR THE COAST:', LN(30, 1.4), LN(31), E.W * 0.5, 150, { size: 56, color: CREAM }); lab(g, G, 'ARMOUR + BURIED', LN(30, 2.6), LN(31), E.W * 0.5, 232, { size: 66, color: GOLD });
    if (win(G, LN(33, 2.0), LN(34, 0.6))) stamp(g, G, LN(33, 2.0), E.W * 0.5, E.H * 0.24, 'MYTH?', GOLD);
    lab(g, G, 'FISH BITES 2007-2014:', LN(35, 2.0), LN(36), E.W * 0.5, 150, { size: 58, color: CREAM }); lab(g, G, '0 CABLE BREAKS', LN(35, 4.4), LN(36), E.W * 0.5, 240, { size: 76, color: MINT, mode: 'slam' });
    if (win(G, LN(36, 0.2), LN(37))) stamp(g, G, LN(36, 0.2), E.W * 0.5, E.H * 0.26, 'MYTH BUSTED', MINT);
    lab(g, G, 'FISHING NETS', LN(37, 1.4), LN(37, 3.4), E.W * 0.5, 150, { size: 72, color: CORAL, mode: 'slam' }); lab(g, G, 'SHIP ANCHORS', LN(37, 3.4), LN(38, 1.0), E.W * 0.5, 150, { size: 72, color: CORAL, mode: 'slam' });
    lab(g, G, '≈ 2/3 OF ALL DAMAGE', LN(39, 0.4), LN(39, 3.0), E.W * 0.5, 150, { size: 70, color: GOLD }); lab(g, G, '≈ 200 FAULTS A YEAR', LN(39, 3.0), LN(40), E.W * 0.5, 150, { size: 70, color: CORAL, mode: 'slam' });
    lab(g, G, 'REPAIR SHIP', LN(41, 1.6), LN(42), E.W * 0.5, 150, { size: 72, color: GOLD });
    lab(g, G, 'HOOK · LIFT · SPLICE', LN(43, 1.2), LN(44), E.W * 0.5, 150, { size: 66, color: MINT });
    lab(g, G, 'TRAFFIC TAKES ANOTHER PATH', LN(45, 1.6), LN(46), E.W * 0.5, 150, { size: 56, color: SKY });
  } else {
    badge(g, G, [[LN(119, 0.4), 'JAN 2022']]);
    lab(g, G, 'TONGA · PACIFIC OCEAN', LN(119, 2.4), LN(119, 5.6), E.W * 0.5, 150, { size: 64, color: GOLD }); lab(g, G, 'HEARD IN ALASKA', LN(119, 5.6), LN(120), E.W * 0.5, 150, { size: 70, color: CORAL, mode: 'slam' });
    lab(g, G, 'THE ONLY CABLE', LN(121, 0.6), LN(121, 3.4), E.W * 0.5, 150, { size: 70, color: CREAM }); lab(g, G, '≈ 80 KM SMASHED', LN(121, 3.4), LN(122), E.W * 0.5, 150, { size: 76, color: CORAL, mode: 'slam' });
    lab(g, G, 'A FEW SATELLITE LINKS', LN(123, 0.6), LN(124), E.W * 0.5, 150, { size: 62, color: SKY });
    counterCard(g, G, LN(125, -0.1), LN(125, 3.2), 38, 'DAYS OFFLINE', 'TONGA · 15 JAN - 22 FEB 2022');
    lab(g, G, '≈ 2.5 KM DEEP', LN(125, 3.3), LN(126), E.W * 0.5, 150, { size: 72, color: GOLD });
    lab(g, G, 'ONE PIECE: 5 KM AWAY', LN(127, 0.6), LN(127, 3.0), E.W * 0.5, 150, { size: 62, color: CREAM }); lab(g, G, '30 CM OF MUD', LN(127, 3.0), LN(128), E.W * 0.5, 150, { size: 72, color: GOLD, mode: 'slam' });
    if (win(G, LN(128, 0.4), LN(129))) stamp(g, G, LN(128, 0.5), E.W * 0.5, E.H * 0.26, '38 > 31', GOLD);
  }
}

// ================= DATA CENTER =================
const DF = {
  wide: { pos: [0.0, 1.75, 5.4], look: [0.0, 1.4, -20], fov: 42, lens: [8, 0] }, racks: { pos: [-0.9, 1.4, 1.6], look: [-2.6, 1.3, -3.2], fov: 38, lens: [3.2, 8] },
  mist: { pos: [0.6, 0.55, 2.6], look: [-0.5, 0.5, -7], fov: 40, lens: [4, 6] }, term: { pos: [1.05, 1.22, -0.8], look: [1.75, 1.05, -2.0], fov: 32, lens: [1.4, 12] },
  ceil: { pos: [0.0, 1.0, 3.4], look: [0.0, 3.6, -14], fov: 46, lens: [10, 0] }, aisle: { pos: [0.0, 2.2, 6.4], look: [0.0, 1.3, -30], fov: 40, lens: [20, 0] },
};
const dcPick = (g, i, who) => { const cast = castPick(who, i);
  if (g < LN(49)) return DF.wide; if (win(g, LN(49, 0.3), LN(49, 3.5))) return DF.racks; if (win(g, LN(51, 1.0), LN(51, 4.5))) return DF.wide; if (win(g, LN(53, 0.2), LN(53, 4))) return DF.mist;
  if (win(g, LN(55, 0.2), LN(55, 3.5))) return DF.aisle; if (win(g, LN(59, 0.4), LN(59, 4))) return DF.ceil; if (win(g, LN(61, 0.4), LN(61, 4))) return DF.racks;
  if (win(g, LN(64, 2.0), LN(65, 1)) || win(g, LN(66, -0.2), LN(67, 2.2))) return DF.term; if (win(g, LN(69, 2.2), LN(72))) return DF.aisle; return cast; };
function buildDC() {
  const W = W3.inkWorld({ look: 'night', fov: 40, fog: [10, 70], bloom: 0.7, exposure: 1.6, sky: ['#0e1630', '#1e2a4a'], lookOverride: { fog: '#1a2440', key: '#c8dcff', hemiSky: '#9ab8f0', hemiGround: '#2a3248', hemiI: 1.9 } });
  const v = datacenter3d(W); return { stage: W, v, ...castCards(W, { rim: '#bfe0ff' }) };
}
function dcDraw(s, t, info) {
  const g = info.globalT; s.F ||= framings(info.shot.start, info.shot.end, dcPick);
  applyCam(s.stage, camState(s.F, t));
  s.v.update(t, { lo: ramp(g, LN(66, 1.0), LN(66, 2.0)), off: ramp(g, LN(70, 0.5), info.shot.end - 0.25) });
  actCast(s, g, t);
}
function dcOverlay(g, t, info, s) {
  const G = info.globalT;
  lab(g, G, 'DATA CENTER', LN(49, 0.4), LN(50), E.W * 0.5, 150, { size: 80, color: CYAN, mode: 'slam' });
  lab(g, G, 'THE CLOUD =', LN(51, 0.6), LN(52), E.W * 0.5, 150, { size: 66, color: CREAM }); lab(g, G, 'COMPUTERS IN BUILDINGS', LN(51, 1.8), LN(52), E.W * 0.5, 232, { size: 62, color: GOLD });
  lab(g, G, 'COOLING · DAY AND NIGHT', LN(53, 1.0), LN(54), E.W * 0.5, 150, { size: 62, color: SKY });
  lab(g, G, 'THOUSANDS WORLDWIDE', LN(55, 0.4), LN(56), E.W * 0.5, 150, { size: 66, color: GOLD });
  lab(g, G, 'VIDEOS · PHOTOS · GAMES · MAPS', LN(57, 1.0), LN(58), E.W * 0.5, 150, { size: 54, color: CREAM });
  lab(g, G, 'IN LESS THAN A SECOND', LN(59, 2.6), LN(60), E.W * 0.5, 150, { size: 62, color: MINT });
  lab(g, G, 'BACKUP COMPUTERS', LN(61, 2.6), LN(62), E.W * 0.5, 150, { size: 66, color: GOLD });
  lab(g, G, '1969 · ARPANET', LN(64, 1.4), LN(65), E.W * 0.5, 150, { size: 72, color: GOLD, mode: 'slam' }); lab(g, G, 'FIRST WORD: "LOGIN"', LN(64, 4.4), LN(65), E.W * 0.5, 232, { size: 54, color: CREAM });
  if (win(G, LN(66, 2.2), LN(67))) stamp(g, G, LN(66, 2.3), E.W * 0.5, E.H * 0.24, 'CRASH!', CORAL);
  lab(g, G, '"LO"', LN(67, 1.0), LN(68, 1.0), E.W * 0.5, 160, { size: 110, color: MINT, mode: 'slam' });
  countdown(g, G, LN(70, 0.0));
}

// ================= STREET (day 1 · week 1 · week 4) =================
const ST = {
  wide: { pos: [0.0, 1.8, 6.0], look: [0.0, 1.6, -12], fov: 42, lens: [8, 0] }, kiosk: { pos: [2.1, 1.75, 0.4], look: [3.5, 1.1, -2.3], fov: 34, lens: [2.9, 8] },
  atm: { pos: [-2.4, 1.6, -1.6], look: [-4.9, 1.4, -4.3], fov: 36, lens: [3.6, 6] }, sky: { pos: [0.0, 1.2, 4.0], look: [0.0, 8.5, -10], fov: 48, lens: [10, 0] },
  van: { pos: [1.6, 1.6, -3.0], look: [3.6, 1.3, -9.5], fov: 38, lens: [6, 2] }, screen: { pos: [-1.2, 2.2, -2.6], look: [-4.9, 4.4, -9], fov: 38, lens: [7, 2] },
  clock: { pos: [-1.0, 2.0, -2.4], look: [-2.9, 3.0, -7.2], fov: 40, lens: [5, 4] }, library: { pos: [-0.6, 1.8, -6.2], look: [-4.5, 1.7, -12.5], fov: 40, lens: [6, 2] },
  shop: { pos: [1.3, 1.7, -2.6], look: [5.0, 1.5, -5.6], fov: 38, lens: [4, 4] }, street: { pos: [0.6, 1.4, 3.0], look: [0.0, 1.5, -24], fov: 40, lens: [14, 0] },
};
function streetPick(p) { return (g, i, who) => { const cast = castPick(who, i);
  if (p.mode === 'day1') {
    if (g < LN(72)) return ST.wide; if (win(g, LN(72, 2.4), LN(72, 5.5))) return ST.screen; if (win(g, LN(74, 0.3), LN(75, 1))) return ST.kiosk; if (win(g, LN(76, 3.0), LN(76, 7))) return ST.atm;
    if (win(g, LN(80, 0.4), LN(80, 4))) return ST.street; if (win(g, LN(84, 0.4), LN(84, 3.6))) return ST.sky; if (win(g, LN(88, 2.5), LN(88, 6))) return ST.street;
    if (win(g, LN(92, 0.6), LN(92, 5))) return ST.van; if (win(g, LN(96, 0.5), LN(96, 3.5))) return ST.van; if (win(g, LN(98, 0.6), LN(98, 4.5))) return ST.screen; if (win(g, LN(102, 0.5), LN(102, 3.5))) return ST.street; return cast; }
  if (g < LN(109)) return ST.wide; if (win(g, LN(109, 1.4), LN(109, 4.4))) return ST.shop; if (win(g, LN(111, 1.0), LN(112, 3.5))) return ST.clock; if (win(g, LN(113, 0.2), LN(113, 2.6))) return ST.library;
  if (win(g, LN(115, 1.0), LN(115, 4.5))) return ST.street; return cast; }; }
function buildStreet(p) {
  const W = W3.inkWorld({ look: 'day', fov: 40, fog: [30, 120], bloom: 0.45, exposure: 1.5 });
  const v = street3d(W, { mode: p.mode }); return { stage: W, v, mode: p.mode, ...castCards(W) };
}
function streetDraw(s, t, info) {
  const g = info.globalT; s.F ||= framings(info.shot.start, info.shot.end, streetPick(info));
  CAM_PUSH = g < LN(72) ? 1.2 : 1; applyCam(s.stage, camState(s.F, t)); CAM_PUSH = 1;
  s.v.update(t); actCast(s, g, t);
}
function streetOverlay(g, t, info, s) {
  const G = info.globalT;
  if (s.mode === 'day1') {
    badge(g, G, [[LN(71, 0.2), 'DAY 1'], [LN(91, 0.0), 'WEEK 1']]);
    phone2d(g, G, LN(71, 1.6), LN(72, 0.8), 'nonet', E.W * 0.5, E.H * 0.4);
    lab(g, G, 'MESSAGES · CALLS · GAMES: GONE', LN(72, 0.4), LN(72, 3.4), E.W * 0.5, 150, { size: 52, color: CREAM });
    lab(g, G, 'CARD PAYMENTS', LN(74, 0.2), LN(74, 2.2), E.W * 0.5, 150, { size: 72, color: GOLD }); lab(g, G, 'CHECKED ONLINE', LN(74, 2.2), LN(75), E.W * 0.5, 150, { size: 72, color: CORAL, mode: 'slam' });
    lab(g, G, 'CASH ONLY', LN(76, 0.2), LN(76, 2.6), E.W * 0.5, 150, { size: 84, color: MINT, mode: 'slam' }); lab(g, G, 'CASH MACHINES: OFFLINE', LN(76, 4.6), LN(77), E.W * 0.5, 150, { size: 62, color: CORAL });
    lab(g, G, '3 COINS + 1 BUTTON', LN(77, 0.3), LN(78), E.W * 0.5, 150, { size: 66, color: GOLD });
    lab(g, G, 'BUS SCREENS: BLANK', LN(80, 1.6), LN(81), E.W * 0.5, 150, { size: 64, color: CREAM });
    lab(g, G, 'GPS = SATELLITES', LN(84, 0.6), LN(84, 3.8), E.W * 0.5, 150, { size: 72, color: SKY, mode: 'slam' }); lab(g, G, 'NO INTERNET NEEDED', LN(84, 3.8), LN(84, 6.2), E.W * 0.5, 150, { size: 64, color: MINT });
    lab(g, G, 'MAP NOT SAVED?', LN(84, 6.2), LN(85), E.W * 0.5, 150, { size: 64, color: CORAL });
    phone2d(g, G, LN(85, 0.1), LN(86, 1.0), 'map', E.W * 0.5, E.H * 0.42);
    lab(g, G, 'PHONE LINES: JAMMED', LN(88, 2.6), LN(89), E.W * 0.5, 150, { size: 66, color: CORAL });
    lab(g, G, 'SHOPS ORDER ONLINE', LN(92, 0.6), LN(93), E.W * 0.5, 150, { size: 64, color: GOLD });
    lab(g, G, 'DELIVERIES: LATE', LN(96, 1.2), LN(97), E.W * 0.5, 150, { size: 70, color: CORAL });
    lab(g, G, 'SCHOOL & OFFICES: OFFLINE', LN(98, 0.6), LN(99), E.W * 0.5, 150, { size: 58, color: CREAM });
    lab(g, G, 'RADIO & TV: STILL ON AIR', LN(100, 1.6), LN(101), E.W * 0.5, 150, { size: 60, color: MINT });
    lab(g, G, 'TALK · READ · WRITE LETTERS', LN(102, 0.6), LN(103), E.W * 0.5, 150, { size: 58, color: GOLD });
    lab(g, G, 'ONLINE GAMES: OFF', LN(105, 1.8), LN(106), E.W * 0.5, 150, { size: 68, color: CORAL });
  } else {
    badge(g, G, [[LN(108, 0.2), 'WEEK 4']]);
    lab(g, G, 'OLD TRICKS', LN(109, 0.6), LN(109, 2.4), E.W * 0.5, 150, { size: 80, color: GOLD, mode: 'slam' }); lab(g, G, 'CASH · PAPER ORDERS', LN(109, 2.4), LN(110), E.W * 0.5, 150, { size: 64, color: CREAM });
    lab(g, G, 'MEET AT 3:00 · UNDER THE CLOCK', LN(112, 0.6), LN(113), E.W * 0.5, 150, { size: 54, color: GOLD });
    lab(g, G, 'LIBRARIES: FULL', LN(113, 0.2), LN(113, 1.4), E.W * 0.5, 150, { size: 68, color: MINT }); lab(g, G, 'BOARD GAMES: SOLD OUT', LN(113, 1.4), LN(114), E.W * 0.5, 150, { size: 64, color: GOLD });
    lab(g, G, 'A LETTER: A FEW DAYS', LN(115, 2.6), LN(116), E.W * 0.5, 150, { size: 64, color: CREAM });
  }
}

// ---------- register ----------
for (const shot of E.shots) {
  const p = shot.params || {};
  const reg = (init, draw, overlay) => registerShot(shot.id, { kind: '3d', init: () => init(p), draw, overlay });
  if (shot.kind === 'room') reg(buildRoom, roomDraw, roomOverlay);
  if (shot.kind === 'seabed') reg(buildSea, seaDraw, seaOverlay);
  if (shot.kind === 'dc') reg(buildDC, dcDraw, dcOverlay);
  if (shot.kind === 'street') reg(buildStreet, streetDraw, streetOverlay);
}
