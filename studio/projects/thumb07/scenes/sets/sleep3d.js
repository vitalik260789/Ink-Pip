// sets/sleep3d.js — episode 07 locations ("What If You Never Slept?"):
//   brain3d(W, {mode}) — inside Pip's head: a glowing forest of neurons on a soft tissue floor.
//     'day'   : warm violet light, sparks running along the branches, adenosine "sleep snow" falling and piling up
//               (update k.snow 0..1), a close neuron with receptor cups that caffeine corks plug (k.caf 0..1)
//     'wash'  : night shift — blue light, neurons drift apart (k.spread), a wave of clear fluid rolls through (k.wave 0..1)
//               and the snow melts away (k.snow), golden memory fireflies fly from the seahorse (hippocampus) to the library (k.mem)
//     'tired' : deep snow, flickering lights, patches go dark (k.dim 0..1), a red angry amygdala (k.amyg)
//     'dream' : purple haze, floating hallucinations: a giant football and a melting clock (k.dream)
//   sea3d(W) — night ocean under the moon: a small raft (cast stands on it, update returns its bob), a dolphin gliding
//               with one eye open, frigatebirds circling; update(t, {dolphin, birds})
//   Room props: wallClock(W, x, y, z) → set(hours) · gameTower(W, x, z) · snackBowl(W, x, z)
import { THREE, box, cyl, sphere } from '/engine/three-kit.js';
import * as W3 from '/engine/world3d.js';
import { rng, lerp, clamp } from '/engine/core.js';

const P = W3.paint;
const TX = {};
const tex = (k, f) => TX[k] ||= f();
const C = (c) => new THREE.Color(c);
const sstep = (u) => u * u * (3 - 2 * u);
const flat = (c) => P(c, null, { flatShading: true });
const softTex = () => W3.paintTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const tissueTex = (seed = 3) => W3.paintTex(1024, 1024, (g, w, h) => { g.fillStyle = '#e8dce4'; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(90,40,80,.16)'; g.lineWidth = 3 + r() * 5; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(120,50,100,.08)'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 70, 20 + r() * 40, r() * 3, 0, 7); g.fill(); } }, [10, 10]);

function terrain(W, f, mat, size = 120, seg = 120) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; W.scene.add(m); return m;
}
function puffs(W, n, spawn, o = {}) {
  const mat = new THREE.SpriteMaterial({ map: tex('soft', softTex), color: o.color || '#ffffff', transparent: true, opacity: o.opacity ?? 0.5, depthWrite: false, fog: o.fog ?? true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const list = []; const r = rng(o.seed || 5);
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(mat.clone()); s.userData.noink = true; s.userData.seed = [r(), r(), r(), r()]; s.userData.base = spawn(r, i); W.scene.add(s); list.push(s); }
  return list;
}
function taper(points, r, mat, seg = 18, rad = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false); const p = geo.attributes.position;
  for (let i = 0; i <= seg; i++) { const c = curve.getPointAt(i / seg), k = r(i / seg); for (let j = 0; j <= rad; j++) { const idx = i * (rad + 1) + j; const v = new THREE.Vector3(p.getX(idx), p.getY(idx), p.getZ(idx)).sub(c).multiplyScalar(k).add(c); p.setXYZ(idx, v.x, v.y, v.z); } }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.curve = curve; return m;
}
const ell = (rx, ry, rz, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

// ================= BRAIN =================
const MODE_COL = {
  day: { floor: '#c07aa0', cell: '#9a6ad0', emis: '#3a1a5a', tip: '#ffd8a0', spark: [3.0, 2.4, 1.4] },
  wash: { floor: '#7a8ac8', cell: '#6a7ad8', emis: '#141a4a', tip: '#a8e0ff', spark: [1.2, 2.2, 3.0] },
  tired: { floor: '#8a6a88', cell: '#7a5a90', emis: '#1a0e26', tip: '#c8b0a0', spark: [2.0, 1.6, 1.0] },
  dream: { floor: '#a06ac0', cell: '#b07ae0', emis: '#3a1060', tip: '#ffb0f0', spark: [2.6, 1.2, 3.0] },
};
function neuron(W, x, z, s, M, r) {   // soma + up-reaching dendrites with glowing tips + roots into the floor
  const g = new THREE.Group(); g.position.set(x, 0, z); const y0 = (2.2 + r() * 2.2) * s;
  const soma = ell(0.62 * s, 0.55 * s, 0.62 * s, M.cell, 0, y0, 0); g.add(soma);
  const tips = [], paths = [];
  const nB = 4 + Math.floor(r() * 3);
  for (let i = 0; i < nB; i++) { const a = i / nB * Math.PI * 2 + r() * 0.6, L = (2.0 + r() * 2.4) * s, up = 0.6 + r() * 0.9;
    const p0 = [0, y0, 0], p1 = [Math.cos(a) * L * 0.35, y0 + L * 0.3 * up, Math.sin(a) * L * 0.35], p2 = [Math.cos(a) * L * 0.75, y0 + L * 0.55 * up + (r() - 0.5), Math.sin(a) * L * 0.75], p3 = [Math.cos(a + 0.3) * L, y0 + L * 0.65 * up + (r() - 0.3), Math.sin(a + 0.3) * L];
    const br = taper([p0, p1, p2, p3], u => lerp(0.2, 0.04, u) * s, M.cell); g.add(br); paths.push(br.userData.curve);
    // small twig
    const q = p2, q2 = [q[0] + (r() - 0.5) * 1.4 * s, q[1] + 0.6 * s, q[2] + (r() - 0.5) * 1.4 * s]; g.add(taper([q, [(q[0] + q2[0]) / 2, q[1] + 0.4 * s, (q[2] + q2[2]) / 2], q2], u => lerp(0.07, 0.025, u) * s, M.cell, 8, 6));
    for (const tp of [p3, q2]) { const t = sphere(0.11 * s, M.tipM.clone(), ...tp); t.castShadow = false; t.userData.noink = true; g.add(t); tips.push(t); } }
  // axon roots
  for (let i = 0; i < 3; i++) { const a = r() * 7, L = (1.4 + r()) * s; g.add(taper([[0, y0, 0], [Math.cos(a) * L * 0.3, y0 * 0.5, Math.sin(a) * L * 0.3], [Math.cos(a) * L, 0.05, Math.sin(a) * L]], u => lerp(0.22, 0.09, u) * s, M.cell, 10, 6)); }
  W.scene.add(g); g.userData = { tips, paths, soma, y0, home: [x, z], ph: r() * 7 };
  return g;
}
export function brain3d(W, o = {}) {
  const mode = o.mode || 'day', r = rng(mode === 'dream' ? 71 : 57), MC = MODE_COL[mode];
  const M = { cell: P(MC.cell, null, { emissive: C(MC.emis) }), tipM: new THREE.MeshBasicMaterial({ color: C(MC.tip).multiplyScalar(2.2) }) };
  const h = (x, z) => (0.18 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.4) + 0.12 * Math.sin(x * 1.3 + z * 0.9)) * sstep(clamp((Math.hypot(x, z - 0.8) - 2.6) / 3)) + (z < -14 ? (-14 - z) * 0.05 : 0);
  const floorM = new THREE.MeshLambertMaterial({ color: MC.floor, map: tex('tissue', () => tissueTex(7)), emissive: C(MC.emis).multiplyScalar(0.6) });
  terrain(W, h, floorM);
  const out = { h, mode, neurons: [] };
  // neuron forest (keep the cast area x -2.4..2.4, z -1.5..3.5 clear)
  const spots = [];
  for (let i = 0; i < 70 && spots.length < 30; i++) { const x = (r() - 0.5) * 34, z = 2 - r() * 30; if (Math.abs(x) < 3.2 && z > -3.2) continue; if ([[4.6, -5.4, 3.0], [3.0, -1.2, 2.6], [-4.6, -3.6, 2.6], [-3.6, -6, 2.4], [4.2, -5, 2.4]].some(([a, b, rr]) => Math.hypot(x - a, z - b) < rr)) continue; if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < 3.6)) continue; spots.push([x, z]); }
  for (const [x, z] of spots) out.neurons.push(neuron(W, x, z, 0.8 + r() * 0.6 + Math.max(0, -z - 10) * 0.03, M, r));
  // far glow haze
  out.haze = puffs(W, 26, (rr) => [(rr() - 0.5) * 60, 2 + rr() * 8, -18 - rr() * 30], { color: MC.tip, opacity: 0.18, seed: 9, add: true, fog: false });
  // sparks: run along random branches
  const sparkM = new THREE.MeshBasicMaterial({ color: new THREE.Color(...MC.spark), transparent: true });
  out.sparks = []; for (let i = 0; i < 40; i++) { const n = out.neurons[i % out.neurons.length], c = n.userData.paths[i % n.userData.paths.length]; const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), sparkM.clone()); m.userData.noink = true; n.add(m); out.sparks.push({ m, c, ph: r(), sp: 0.4 + r() * 0.5 }); }
  // adenosine snow: instanced pale balls on the floor + falling flakes
  const SN = 4200, snowM = new THREE.MeshLambertMaterial({ color: '#e8f2ff', emissive: C('#4a6a9a') });
  const snow = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), snowM, SN); snow.userData.seeds = []; const oo = new THREE.Object3D();
  for (let i = 0; i < SN; i++) { const x = (r() - 0.5) * 16, z = 3.6 - r() * 14; snow.userData.seeds.push([x, z, r(), r()]); oo.position.set(x, -1, z); oo.updateMatrix(); snow.setMatrixAt(i, oo.matrix); }
  snow.receiveShadow = true; W.scene.add(snow); out.snow = snow;
  out.flakes = puffs(W, 70, (rr) => [(rr() - 0.5) * 12, rr() * 6, 3 - rr() * 12], { color: '#eaf4ff', opacity: 0.85, seed: 13, fog: false });
  // receptor neuron near the cast (right): cups that caffeine corks plug
  if (mode === 'day') {
    const g = new THREE.Group(); g.position.set(3.0, 0, -1.2); W.scene.add(g); out.gate = g;
    const body = ell(0.9, 0.8, 0.9, M.cell, 0, 1.5, 0); g.add(body);
    for (const [a, b] of [[0.3, 0.4], [1.2, 0.9], [-0.6, 1.2], [2.4, 0.6], [-1.5, 0.3]]) g.add(taper([[0, 1.5, 0], [Math.cos(a) * 1.2, 1.5 + b, Math.sin(a) * 1.2], [Math.cos(a) * 2.2, 1.6 + b * 2, Math.sin(a) * 2.2]], u => lerp(0.22, 0.05, u), M.cell, 12, 6));
    out.cups = []; out.corks = [];
    const cupM = P('#ffcf6a', null, { emissive: C('#5a3a10') }), corkM = P('#7a4a2a');
    const dirs = [[-0.9, 0.35, 0.5], [-0.75, 0.0, 0.75], [-0.4, 0.65, 0.75], [-0.95, -0.25, 0.2], [-0.25, 0.25, 1.0], [-0.6, -0.4, 0.75]];
    for (const d of dirs) { const v = new THREE.Vector3(...d).normalize(); const pos = new THREE.Vector3(v.x * 0.88, 1.5 + v.y * 0.78, v.z * 0.88);
      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 8, 18), cupM); cup.position.copy(pos); cup.lookAt(pos.clone().add(v)); g.add(cup); out.cups.push(cup);
      const cork = cyl(0.1, 0.12, 0.2, corkM, 0, 0, 0, 10); cork.position.copy(pos.clone().add(v.clone().multiplyScalar(0.06))); cork.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); cork.userData.dir = v; cork.userData.base = cork.position.clone(); g.add(cork); out.corks.push(cork); } }
  // wash: fluid wave (a translucent rolling wall) + bubbles; memories: seahorse → library
  if (mode === 'wash') {
    const wg = new THREE.PlaneGeometry(40, 6, 60, 12); const wave = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ color: '#9ae0ff', emissive: C('#3a8ad0'), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    wave.userData.noink = true; wave.userData.p0 = Float32Array.from(wg.attributes.position.array); W.scene.add(wave); out.wave = wave;
    out.bubbles = puffs(W, 80, (rr) => [(rr() - 0.5) * 30, rr() * 4, 0], { color: '#c8f0ff', opacity: 0.8, seed: 17, fog: false, add: true });
    const gold = P('#e8b850', null, { emissive: C('#5a3a08') });
    const sea = new THREE.Group(); sea.position.set(-4.6, 0, -3.6); sea.rotation.y = 0.6; W.scene.add(sea); out.seahorse = sea;
    const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16, a = u * Math.PI * 1.6; pts.push([Math.sin(a) * (1.3 - u * 0.6), 0.4 + 2.6 * (1 - u) * 0.9 + Math.cos(a) * 0.3, Math.cos(a) * 0.4 - u]); }
    sea.add(taper(pts.reverse(), u => lerp(0.12, 0.42, Math.sin(u * Math.PI) ** 0.6), gold, 32, 10));
    const lib = new THREE.Group(); lib.position.set(7.5, 0, -20); W.scene.add(lib); out.library = lib;
    const shelfM = P('#6a4a8a', null, { emissive: C('#20103a') }); for (let i = 0; i < 5; i++) { const s = box(5.2, 0.18, 1.0, shelfM, 0, 0.8 + i * 1.3, 0); lib.add(s); } lib.add(box(0.2, 7.2, 1.0, shelfM, -2.6, 3.6, 0)); lib.add(box(0.2, 7.2, 1.0, shelfM, 2.6, 3.6, 0));
    out.slots = []; const slotM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.8) });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) { const b = box(0.42, 0.9, 0.55, slotM.clone(), -2.0 + j * 0.57, 0.8 + i * 1.3 + 0.55, 0); b.userData.noink = true; b.visible = false; lib.add(b); out.slots.push(b); }
    out.mems = []; for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.4, 1.0) })); m.userData.noink = true; W.scene.add(m);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#ffd070', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(0.8); halo.userData.noink = true; m.add(halo); out.mems.push({ m, ph: r(), side: (r() - 0.5) * 3 }); }
  }
  // tired: the amygdala — an almond-shaped cluster that glows red
  if (mode === 'tired') {
    const am = new THREE.Group(); am.position.set(4.6, 0, -5.4); W.scene.add(am); out.amyg = am;
    const amM = P('#c84a4a', null, { emissive: C('#3a0808') }); am.userData.mat = amM;
    const core = ell(1.0, 0.75, 0.7, amM, 0, 1.6, 0); am.add(core); for (const [a, b] of [[0.4, 1.0], [1.6, 0.6], [2.8, 1.2], [4.0, 0.7], [5.2, 1.1]]) am.add(taper([[0, 1.6, 0], [Math.cos(a) * 1.4, 1.6 + b, Math.sin(a) * 1.4], [Math.cos(a) * 2.4, 2.0 + b * 1.6, Math.sin(a) * 2.4]], u => lerp(0.24, 0.05, u), amM, 12, 6));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#ff4a3a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0, 1.8, 0); halo.scale.setScalar(6); halo.userData.noink = true; am.add(halo); am.userData.halo = halo;
    out.amygLight = new THREE.PointLight('#ff4a3a', 0, 10, 1.4); out.amygLight.position.set(4.6, 2.4, -4.2); W.scene.add(out.amygLight);
  }
  // dream: floating hallucinations
  if (mode === 'dream') {
    const fb = new THREE.Group(); fb.position.set(-3.6, 4.0, -6); W.scene.add(fb); out.football = fb;
    fb.add(ell(1.5, 0.9, 0.9, P('#8a4a2a'))); const lace = P('#ffffff'); fb.add(box(1.4, 0.08, 0.1, lace, 0, 0.88, 0)); for (let i = 0; i < 5; i++) fb.add(box(0.07, 0.07, 0.35, lace, -0.5 + i * 0.25, 0.9, 0));
    for (const sx of [-1, 1]) fb.add(box(0.06, 0.95, 0.94, lace, sx * 0.95, 0, 0));
    const ck = new THREE.Group(); ck.position.set(4.2, 3.2, -5); W.scene.add(ck); out.clock = ck;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 40, 1, false), [P('#e8c050'), P('#ffffff', W3.paintTex(256, 256, (g, w, hh) => { g.fillStyle = '#fff8e8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#2a1a2a'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100, 7, 0, 7); g.fill(); } })), P('#e8c050')]);
    face.rotation.x = Math.PI / 2; const fp = face.geometry.attributes.position, fp0 = Float32Array.from(fp.array); face.userData.p0 = fp0; ck.add(face); out.clockFace = face;
    out.clockHands = [box(0.06, 0.7, 0.04, P('#2a1a2a'), 0, 0.32, 0.12), box(0.05, 0.95, 0.04, P('#2a1a2a'), 0, 0.45, 0.13)].map(m => { const p = new THREE.Group(); p.position.set(0, 0, 0); p.add(m); ck.add(p); return p; });
    out.dreamBits = puffs(W, 40, (rr) => [(rr() - 0.5) * 20, 1 + rr() * 6, 2 - rr() * 14], { color: '#ffb0ff', opacity: 0.6, seed: 23, fog: false, add: true });
  }
  // light
  const pl = new THREE.PointLight(MC.tip, mode === 'tired' ? 4 : 7, 14, 1.3); pl.position.set(0, 3.4, 1.5); W.scene.add(pl); out.pl = pl; out.plI = pl.intensity;
  W.sunFrom([0.3, 1.0, 0.6], 30);
  const V = new THREE.Vector3();
  out.update = (t, k = {}) => {
    const spread = k.spread || 0, dim = k.dim || 0;
    for (const n of out.neurons) { const [x, z] = n.userData.home; const d = Math.hypot(x, z + 6) || 1; n.position.set(x + (x / d) * spread * 1.6, Math.sin(t * 0.6 + n.userData.ph) * 0.05, z + ((z + 6) / d) * spread * 1.6); n.rotation.y = Math.sin(t * 0.2 + n.userData.ph) * 0.06; }
    // flicker: each tip pulses; in tired mode patches go dark
    for (const n of out.neurons) { const off = dim > 0 && ((Math.sin(n.userData.ph * 13 + Math.floor(t * 3)) > 0.2) ? dim : dim * 0.3);
      for (const tp of n.userData.tips) { const pu = 0.65 + 0.35 * Math.sin(t * 2.2 + tp.position.x * 3 + n.userData.ph); tp.material.color.copy(M.tipM.color).multiplyScalar(pu * (1 - off * 0.95)); } }
    for (const s of out.sparks) { const u = (t * s.sp + s.ph) % 1; s.c.getPointAt(u, V); s.m.position.copy(V); s.m.material.opacity = Math.sin(u * Math.PI) * (1 - dim * 0.9); }
    // snow pile
    const sn = k.snow ?? 0.3, oo2 = new THREE.Object3D();
    for (let i = 0; i < SN; i++) { const [x, z, a, b] = snow.userData.seeds[i]; const show = a < sn; const depth = Math.max(0, sn - 0.35) * 0.9 * b * (Math.hypot(x, z - 0.9) < 2.2 ? 0.25 : 1); oo2.position.set(x, show ? h(x, z) + 0.04 + depth : -2, z); oo2.scale.setScalar(show ? 1 + sn * 0.5 : 0.001); oo2.updateMatrix(); snow.setMatrixAt(i, oo2.matrix); }
    snow.instanceMatrix.needsUpdate = true;
    const fall = k.fall ?? (mode === 'day' ? 1 : mode === 'tired' ? 0.6 : 0);
    out.flakes.forEach((f, i) => { const [a, b, c, d] = f.userData.seed, [x0, , z0] = f.userData.base; const y = 6 - ((t * (0.35 + d * 0.3) + a * 6) % 6); f.position.set(x0 + Math.sin(t * 0.8 + c * 6) * 0.3, y, z0); f.scale.setScalar(0.12 + b * 0.08); f.material.opacity = 0.85 * fall * clamp(y / 1.5); });
    out.haze.forEach((p) => { const [a, b] = p.userData.seed, [x, y, z] = p.userData.base; p.position.set(x + Math.sin(t * 0.1 + a * 6) * 2, y, z); p.scale.setScalar(8 + b * 10); p.material.opacity = 0.16 * (1 - dim * 0.8); });
    out.pl.intensity = out.plI * (1 - dim * 0.7);
    if (out.corks) out.corks.forEach((c, i) => { const u = clamp((k.caf || 0) * 6 - i * 0.8); c.visible = u > 0.01; c.position.copy(c.userData.base).add(c.userData.dir.clone().multiplyScalar((1 - sstep(u)) * 1.6)); c.scale.setScalar(Math.max(0.01, sstep(u))); });
    if (out.gate) out.gate.position.y = Math.sin(t * 0.7) * 0.04;
    if (out.wave) { const wv = k.wave ?? 0, z = lerp(-26, 8, wv), p = out.wave.geometry.attributes.position, p0 = out.wave.userData.p0;
      for (let i = 0; i < p.count; i++) { const x = p0[i * 3], y = p0[i * 3 + 1]; p.setXYZ(i, x, y + 3, Math.sin(x * 0.35 + t * 1.6) * 0.5 + (y + 3) * (y + 3) * 0.08 + Math.sin(x * 0.9 - t * 2) * 0.12); }
      p.needsUpdate = true; out.wave.geometry.computeVertexNormals(); out.wave.position.z = z; out.wave.visible = wv > 0.001 && wv < 0.999;
      out.bubbles.forEach(b => { const [a, bb, c] = b.userData.seed; b.position.set(b.userData.base[0], 0.3 + a * 5 + Math.sin(t * 2 + c * 6) * 0.2, z + 0.6 + (bb - 0.5) * 2.5); b.scale.setScalar(0.15 + bb * 0.25); b.material.opacity = 0.8 * (out.wave.visible ? 1 : 0); }); }
    if (out.mems) { const mk = k.mem ?? 0; const S = new THREE.Vector3(-4.6, 2.4, -3.6), Lb = new THREE.Vector3(7.5, 3.5, -20);
      out.mems.forEach((m, i) => { const u = clamp(mk * 1.6 - m.ph * 0.6); m.m.visible = u > 0.001 && u < 0.999; const c = new THREE.Vector3().lerpVectors(S, Lb, sstep(u)); c.y += Math.sin(u * Math.PI) * 4 + Math.sin(t * 3 + i) * 0.15; c.x += Math.sin(u * Math.PI) * m.side; m.m.position.copy(c); });
      const nSlot = Math.floor(out.slots.length * clamp(mk * 1.15 - 0.1)); out.slots.forEach((s, i) => s.visible = i < nSlot + 6); }
    if (out.amyg) { const a = k.amyg || 0, pu = 0.75 + 0.25 * Math.sin(t * 6); out.amyg.userData.mat.emissive.set('#3a0808').lerp(C('#ff2a1a'), a * pu * 0.8); out.amyg.userData.halo.material.opacity = 0.8 * a * pu; out.amygLight.intensity = 9 * a * pu; out.amyg.scale.setScalar(1 + a * 0.08 * Math.sin(t * 6)); }
    if (out.football) { const dr = k.dream ?? 1; out.football.visible = dr > 0.01; out.football.scale.setScalar(Math.max(0.01, sstep(clamp(dr)))); out.football.position.y = 4.0 + Math.sin(t * 0.8) * 0.4; out.football.rotation.set(Math.sin(t * 0.5) * 0.4, t * 0.4, 0.3);
      out.clock.position.y = 3.2 + Math.sin(t * 0.7 + 1) * 0.3; out.clock.rotation.y = Math.sin(t * 0.3) * 0.5; out.clock.scale.setScalar(Math.max(0.01, sstep(clamp(dr * 1.2 - 0.2))));
      const p = out.clockFace.geometry.attributes.position, p0 = out.clockFace.userData.p0, melt = 0.5 + 0.5 * Math.sin(t * 0.6);
      for (let i = 0; i < p.count; i++) { const x = p0[i * 3], y = p0[i * 3 + 1], z = p0[i * 3 + 2]; const low = Math.max(0, z) ; p.setXYZ(i, x, y, z + low * low * (0.6 + 0.5 * melt) * (1 - Math.abs(x) * 0.5)); } p.needsUpdate = true;
      out.clockHands[0].rotation.z = -t * 0.9; out.clockHands[1].rotation.z = t * 2.3;
      out.dreamBits.forEach(b => { const [a, bb, c] = b.userData.seed, [x, y, z] = b.userData.base; b.position.set(x + Math.sin(t * 0.5 + c * 6) * 1.2, y + Math.sin(t * 0.7 + a * 6) * 0.6, z); b.scale.setScalar(0.3 + bb * 0.6); }); }
  };
  return out;
}

// ================= SEA (night) =================
export function dolphin(s = 1) {
  const g = new THREE.Group(), m = P('#8aaed0'), belly = P('#e8f0f6');
  g.add(ell(1.25, 0.42, 0.42, m, 0, 0, 0)); g.add(ell(1.0, 0.25, 0.32, belly, 0.1, -0.18, 0));
  g.add(ell(0.42, 0.2, 0.2, m, 1.25, -0.05, 0));                          // beak
  g.add(ell(0.36, 0.34, 0.34, m, 0.85, 0.06, 0));                          // melon
  const tail = taper([[-1.0, 0, 0], [-1.6, 0.04, 0], [-2.1, 0.1, 0]], u => lerp(0.3, 0.1, u), m, 10, 8); g.add(tail);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.12, 3), m); fl.scale.set(1, 1, 2.6); fl.rotation.set(Math.PI / 2, 0, Math.PI / 2); fl.position.set(-2.15, 0.1, 0); g.add(fl);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 3), m); fin.position.set(-0.15, 0.5, 0); fin.rotation.z = 0.5; fin.scale.z = 0.35; g.add(fin);
  for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 3), m); f.position.set(0.45, -0.25, sz * 0.38); f.rotation.set(sz * 1.2, 0, 2.2); f.scale.z = 0.3; g.add(f); }
  // eyes: the near (+z) eye OPEN, the far one closed (a short dark line)
  const eo = new THREE.Group(); eo.position.set(0.95, 0.02, -0.33); const w = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), P('#fff8e8')); const pu = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), P('#140c10')); pu.position.set(0.035, 0, -0.03); eo.add(w, pu); g.add(eo);
  const ec = box(0.13, 0.02, 0.02, P('#1a1a2a'), 0.95, 0.02, 0.36); g.add(ec);
  g.scale.setScalar(s); g.userData.update = (t) => { tail.rotation.z = Math.sin(t * 1.4) * 0.12; fl.position.y = 0.1 + Math.sin(t * 1.4) * 0.12; };
  return g;
}
export function frigatebird(s = 1) {
  const g = new THREE.Group(), m = P('#1e1a24'), pouch = P('#e8302a', null, { emissive: C('#4a0806') });
  g.add(ell(0.5, 0.15, 0.15, m, 0, 0, 0)); g.add(ell(0.16, 0.13, 0.13, m, 0.52, 0.05, 0)); g.add(ell(0.22, 0.04, 0.04, P('#8a8a90'), 0.78, 0.03, 0)); g.add(ell(0.18, 0.12, 0.1, pouch, 0.3, -0.12, 0));
  const wings = [];
  for (const sz of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(0.05, 0.04, sz * 0.1); g.add(sh); const in1 = box(0.32, 0.03, 0.9, m, 0, 0, sz * 0.45); sh.add(in1);
    const el = new THREE.Group(); el.position.set(0, 0, sz * 0.9); sh.add(el); const out1 = box(0.26, 0.03, 1.1, m, -0.18, 0, sz * 0.55); out1.rotation.y = sz * 0.35; el.add(out1); wings.push([sh, el, sz]); }
  for (const sz of [-1, 1]) { const tl = box(0.7, 0.02, 0.06, m, -0.75, 0, sz * 0.09); tl.rotation.y = sz * 0.25; g.add(tl); }
  g.scale.setScalar(s); g.userData.update = (t, ph = 0) => { for (const [sh, el, sz] of wings) { sh.rotation.x = sz * (-0.12 + Math.sin(t * 0.9 + ph) * 0.06); el.rotation.x = sz * 0.25; } };
  return g;
}
export function sea3d(W, o = {}) {
  const r = rng(33), out = {};
  const geo = new THREE.PlaneGeometry(200, 200, 140, 140); geo.rotateX(-Math.PI / 2); const p0 = Float32Array.from(geo.attributes.position.array);
  const sea = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#2a4a80', emissive: C('#0a1430') })); sea.receiveShadow = true; W.scene.add(sea); out.sea = sea;
  const wave = (x, z, t) => 0.12 * Math.sin(x * 0.45 + t * 1.1) + 0.09 * Math.sin(z * 0.6 - t * 0.9 + x * 0.2) + 0.05 * Math.sin((x + z) * 1.3 + t * 1.8);
  out.wave = wave;
  // moon + its silver path on the water
  const moon = new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.35, 2.1), fog: false })); moon.position.set(-18, 26, -120); moon.lookAt(0, 2, 5); moon.userData.noink = true; W.scene.add(moon);
  const mh = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#c8d0ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); mh.position.copy(moon.position); mh.scale.setScalar(36); mh.userData.noink = true; W.scene.add(mh);
  out.glints = puffs(W, 120, (rr) => [-18 * (0.15 + rr() * 0.85) * 0.9 + (rr() - 0.5) * 3, 0.05, -120 * (0.1 + rr() * 0.9) * 0.9], { color: '#e8ecff', opacity: 0.8, seed: 19, fog: false, add: true });
  // stars
  const sg = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 600; i++) { const a = r() * Math.PI - Math.PI, e = 0.08 + r() * 0.9; sp.push(Math.cos(a) * Math.cos(e) * 150, Math.sin(e) * 150, Math.sin(a) * Math.cos(e) * 150); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(2, 2, 2), size: 0.6, fog: false })); stars.userData.noink = true; W.scene.add(stars);
  // raft
  const raft = new THREE.Group(); W.scene.add(raft); out.raft = raft; const wood = P('#8a5a3a'), dark = P('#5a3a2a');
  for (let i = 0; i < 7; i++) raft.add(box(0.36, 0.14, 2.0, i % 2 ? wood : P('#9a6a44'), -1.2 + i * 0.4, -0.07, 0.6)); raft.add(box(2.9, 0.08, 0.12, dark, 0, -0.16, -0.15)); raft.add(box(2.9, 0.08, 0.12, dark, 0, -0.16, 1.35));
  const lamp = cyl(0.05, 0.05, 0.9, dark, -1.25, 0.45, -0.25); raft.add(lamp); const bulb = sphere(0.1, W3.glow('#ffd59a', 2.6), -1.25, 0.95, -0.25); bulb.userData.noink = true; raft.add(bulb);
  const ll = new THREE.PointLight('#ffc68a', 5, 6, 1.4); ll.position.set(-1.25, 1.0, -0.25); raft.add(ll);
  // dolphin + birds
  out.dolphin = dolphin(1.0); W.scene.add(out.dolphin); const dl = new THREE.PointLight('#c8d8ff', 6, 7, 1.2); dl.position.set(1.8, 1.6, 0.2); W.scene.add(dl);
  out.birds = [0, 1, 2, 3, 4].map(i => { const b = frigatebird(i === 0 ? 1.4 : 0.9 + (i % 2) * 0.2); W.scene.add(b); b.userData.ph = i * 1.3; b.userData.R = [7, 11, 15, 9, 13][i]; b.userData.H = [6, 9, 12, 14, 8][i]; b.userData.c = [[-2, -10], [3, -16], [-6, -22], [6, -12], [0, -28]][i]; return b; });
  W.sunFrom([-0.4, 0.7, -1], 30);
  out.update = (t, k = {}) => {
    const p = sea.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p0[i * 3], z = p0[i * 3 + 2]; p.setY(i, wave(x, z, t)); } p.needsUpdate = true; sea.geometry.computeVertexNormals();
    const bob = wave(0, 0.6, t) * 0.8; raft.position.y = 0.05 + bob; raft.rotation.z = Math.sin(t * 0.9) * 0.025; raft.rotation.x = Math.sin(t * 0.7 + 1) * 0.02; out.bob = raft.position.y;
    out.glints.forEach(gl => { const [a, b] = gl.userData.seed; gl.position.set(gl.userData.base[0], 0.15, gl.userData.base[2]); gl.scale.setScalar((0.3 + b * 0.9) * (0.4 + 0.6 * Math.abs(Math.sin(t * 2 + a * 20)))); });
    // dolphin: slow glide right→left a few metres off the raft, rising to breathe every few seconds
    const d = out.dolphin, dk = k.dolphin ?? 0.5, x = lerp(3.0, -8, dk), z = -3.2, rise = Math.max(0, Math.sin(t * 0.9)) ** 3;
    d.position.set(x, wave(x, z, t) - 0.18 + rise * 0.22, z); d.rotation.set(0, Math.PI, Math.sin(t * 0.9) * 0.06); d.userData.update(t);
    for (const b of out.birds) { const { ph, R, H, c } = b.userData, a = t * 0.16 * (11 / R) + ph; b.position.set(c[0] + Math.cos(a) * R, H + Math.sin(t * 0.4 + ph) * 0.5, c[1] + Math.sin(a) * R * 0.6); b.rotation.set(0, -a - Math.PI / 2 + Math.PI, 0.35); b.rotation.order = 'YXZ'; b.userData.update(t, ph); }
  };
  return out;
}

// ================= ROOM PROPS =================
export function wallClock(W, x = -2.6, y = 2.25, z = -2.93) {
  const g = new THREE.Group(); g.position.set(x, y, z); W.scene.add(g);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.34, 40), P('#ffffff', W3.paintTex(256, 256, (gg, w, h) => { gg.fillStyle = '#fff8e8'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#2a1a2a';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; gg.beginPath(); gg.arc(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104, i % 3 ? 5 : 10, 0, 7); gg.fill(); } })));
  face.position.z = 0.03; g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 10, 40), P('#b0443c')); rim.position.z = 0.03; g.add(rim);
  const hand = (len, w, zz) => { const pv = new THREE.Group(); pv.position.z = zz; const m = box(w, len, 0.015, P('#2a1a2a'), 0, len / 2 - 0.03, 0); pv.add(m); g.add(pv); return pv; };
  const hh = hand(0.19, 0.035, 0.05), mm = hand(0.27, 0.025, 0.06);
  g.add(sphere(0.03, P('#b0443c'), 0, 0, 0.07));
  return { group: g, set(hours) { hh.rotation.z = -(hours % 12) / 12 * Math.PI * 2; mm.rotation.z = -(hours % 1) * Math.PI * 2; } };
}
export function gameTower(W, x = -1.55, z = 0.2) {
  const g = new THREE.Group(); g.position.set(x, 0, z); W.scene.add(g); const r = rng(4);
  const cols = ['#e84a4a', '#3a8ad8', '#f4c03a', '#6ab04a', '#8a6ac8', '#ff8a3a', '#3ac8b0', '#e86ab0'];
  let y = 0; for (let i = 0; i < 8; i++) { const w = 0.42 + r() * 0.12, hgt = 0.07 + r() * 0.05; const b = box(w, hgt, 0.3 + r() * 0.08, P(cols[i]), (r() - 0.5) * 0.05, y + hgt / 2, 0); b.rotation.y = (r() - 0.5) * 0.4; g.add(b); y += hgt; }
  const can = cyl(0.05, 0.05, 0.16, P('#d8302a'), 0.32, 0.08, 0.12, 14); g.add(can);
  return g;
}
