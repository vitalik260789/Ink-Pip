// sets/tech3d.js — episode 08 locations ("What If the Internet Shut Down for a Month?"):
//   seabed3d(W, {mode}) — deep ocean floor with an internet cable.
//     'on'    : blue water, light shafts, marine snow, a fish school; the cable snakes across the sand behind the cast and
//               has a see-through glass section (right of Ink) with hair-thin fibres and racing light pulses;
//               a shark (k.shark 0..1 swims in, noses the cable, leaves), a dragged fishing net (k.net 0..1),
//               a ship's anchor on a chain (k.anchor 0..1: drops, scrapes), a repair ship's grapnel (k.hook: 0..0.5 down, 0.5..1 lifts a loop of cable)
//               and the repair ship's hull seen from below on the surface.
//     'break' : darker grey water near an underwater volcano (glowing vent, ash plume), ash on the sand,
//               the cable torn into pieces; the grapnel lifts one piece (k.hook).
//   datacenter3d(W) — a long cold hall of server racks with blinking LEDs, cable trays with light pulses, cold mist;
//               a retro 1969 terminal (k.lo 0..1 types "LO"); k.off 0..1 switches the racks off from the far end to the near end.
//   street3d(W, {mode}) — a small-town pedestrian street in daylight: café, kiosk with a card reader (red ✗), bank with a cash
//               machine ("OUT OF SERVICE"), library, post office, a big screen ("NO SIGNAL"), delivery van, town clock, people.
//               'day1': queue at the kiosk · 'week4': "CASH ONLY" signs, people under the clock, a busy library.
//   Room props: router(W, x, y, z) → set(state 'red'|'green'|'blink', t) · boardGame(W, x, z) · tablet(W, x, y, z) → set(frozen)
import { THREE, box, cyl, sphere } from '/engine/three-kit.js';
import * as W3 from '/engine/world3d.js';
import { rng, lerp, clamp } from '/engine/core.js';

const P = W3.paint;
const TX = {};
const tex = (k, f) => TX[k] ||= f();
const C = (c) => new THREE.Color(c);
const sstep = (u) => u * u * (3 - 2 * u);
const softTex = () => W3.paintTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const shaftTex = () => W3.paintTex(64, 256, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
const sandTex = (base, seed, dots = '#ffffff') => W3.paintTex(1024, 1024, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.09)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = 6; for (let i = 0; i < 40; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 14); g.stroke(); } }, [8, 8]);
const causticTex = () => W3.paintTex(512, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const r = rng(77); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { g.lineWidth = 2 + r() * 5; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { const nx = x + (r() - 0.5) * 120, ny = y + (r() - 0.5) * 120; g.quadraticCurveTo((x + nx) / 2 + (r() - 0.5) * 40, (y + ny) / 2 + (r() - 0.5) * 40, nx, ny); x = nx; y = ny; } g.stroke(); } }, [6, 6]);

function terrain(W, f, mat, size = 140, seg = 140) {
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
const ell = (rx, ry, rz, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
const tube = (curve, r, mat, seg = 120, rad = 12) => { const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, rad, false), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const V3 = (a) => new THREE.Vector3(...a);
const curveOf = (pts) => new THREE.CatmullRomCurve3(pts.map(V3));
function subCurve(curve, a, b, n = 24) { const pts = []; for (let i = 0; i <= n; i++) pts.push(curve.getPointAt(lerp(a, b, i / n))); return new THREE.CatmullRomCurve3(pts); }
const labelTex = (w, h, draw) => W3.paintTex(w, h, draw);

// ================= SEABED =================
function shark() {
  const g = new THREE.Group(), m = P('#6a8aa8'), belly = P('#e8eef2'), dk = P('#4a6480');
  g.add(ell(1.25, 0.36, 0.36, m)); g.add(ell(1.0, 0.2, 0.28, belly, 0.1, -0.16, 0)); g.add(ell(0.5, 0.26, 0.3, m, 0.95, -0.02, 0));
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 3), dk); fin.position.set(-0.05, 0.55, 0); fin.rotation.z = 0.45; fin.scale.z = 0.25; g.add(fin);
  const tail = new THREE.Group(); tail.position.set(-1.15, 0, 0); g.add(tail);
  tail.add(ell(0.5, 0.16, 0.16, m, -0.35, 0.02, 0)); for (const [a, l] of [[0.75, 0.75], [-0.9, 0.45]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, l, 3), dk); f.position.set(-0.8, Math.sin(a) * l * 0.45, 0); f.rotation.z = a + Math.PI / 2 * 0; f.rotation.z = (a > 0 ? 1 : -1) * 2.4; f.scale.z = 0.25; tail.add(f); }
  for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 3), dk); f.position.set(0.3, -0.25, sz * 0.38); f.rotation.set(sz * 1.25, 0, 2.3); f.scale.z = 0.3; g.add(f); }
  for (const sz of [-1, 1]) { const e = sphere(0.06, P('#101018'), 1.12, 0.08, sz * 0.24); g.add(e); const hl = sphere(0.02, P('#ffffff'), 1.15, 0.11, sz * 0.27); g.add(hl); }
  for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) g.add(box(0.015, 0.16, 0.01, dk, 0.62 - i * 0.06, 0.0, sz * 0.31));   // gills
  g.userData.update = (t) => { tail.rotation.y = Math.sin(t * 3.2) * 0.32; };
  return g;
}
function anchorModel() {
  const g = new THREE.Group(), iron = P('#4a4a52', null, { flatShading: true });
  g.add(cyl(0.12, 0.12, 2.6, iron, 0, 1.3, 0, 10)); g.add(box(1.6, 0.16, 0.16, iron, 0, 2.3, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 20), iron); ring.position.set(0, 2.75, 0); g.add(ring);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.11, 8, 24, Math.PI), iron); arm.rotation.z = Math.PI; arm.position.set(0, 0.95, 0); g.add(arm);
  for (const sx of [-1, 1]) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), iron); fl.position.set(sx * 0.95, 1.1, 0); fl.rotation.z = -sx * 0.2; g.add(fl); }
  return g;
}
function grapnel() {
  const g = new THREE.Group(), iron = P('#8a6a4a', null, { flatShading: true });
  g.add(cyl(0.06, 0.06, 1.2, iron, 0, 0.6, 0, 8));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, hk = new THREE.Group(); hk.rotation.y = a; g.add(hk); const c = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 14, Math.PI * 0.9), iron); c.position.set(0.3, 0.1, 0); c.rotation.z = Math.PI; hk.add(c); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 14), iron); ring.position.y = 1.25; g.add(ring);
  return g;
}
function chainLine(W, n = 46, link = 0.32, mat = P('#3a3a44')) {   // a chain of torus links; place(points) bends it along a curve
  const links = []; for (let i = 0; i < n; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 6, 12), mat); l.scale.set(1, 1.6, 1); W.scene.add(l); links.push(l); }
  return { links, place(curve) { const L = curve.getLength(); links.forEach((l, i) => { const u = Math.min(1, i * link / L); l.visible = i * link <= L + 0.1; const p = curve.getPointAt(u), tg = curve.getTangentAt(u); l.position.copy(p); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg); if (i % 2) l.rotateY(Math.PI / 2); }); } };
}
export function seabed3d(W, o = {}) {
  const mode = o.mode || 'on', brk = mode === 'break', r = rng(brk ? 91 : 61), out = { mode };
  const h = (x, z) => 0.22 * Math.sin(x * 0.35 + 0.5) * Math.cos(z * 0.28) + 0.1 * Math.sin(x * 1.1 + z * 0.7) + (z < -18 ? (-18 - z) * 0.08 : 0) + (brk ? Math.max(0, 9 - Math.hypot(x + 9, z + 34) * 0.55) : 0);
  out.h = h;
  const sand = new THREE.MeshLambertMaterial({ color: brk ? '#8a8a90' : '#d8c49a', map: tex(brk ? 'ash' : 'sand', () => sandTex(brk ? '#9a9aa0' : '#e0cc9e', brk ? 12 : 4)) });
  terrain(W, h, sand);
  // caustics: additive animated pattern just above the sand
  const caus = tex('caus', causticTex); const cg = new THREE.PlaneGeometry(60, 60, 60, 60); cg.rotateX(-Math.PI / 2); const cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) cp.setY(i, h(cp.getX(i), cp.getZ(i)) + 0.03);
  const cm = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: caus, color: brk ? '#3a4a5a' : '#7ac8e8', transparent: true, opacity: brk ? 0.25 : 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); cm.position.z = -12; cm.userData.noink = true; W.scene.add(cm); out.caus = cm;
  // rocks + seaweed (keep the cast area x -2.4..2.4, z -1.4..3.5 clear)
  const rockM = P(brk ? '#5a5a62' : '#8a7a6a', null, { flatShading: true }), weedM = P(brk ? '#4a5a4a' : '#3f8a5a'), weeds = [];
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 34, z = 3 - r() * 30; if (Math.abs(x) < 3.4 && z > -3) continue; if (Math.hypot(x + 3.6, z + 4.4) < 3.2 || Math.hypot(x - 8, z - 1) < 3 || Math.hypot(x - 4, z + 1.4) < 2.4) continue; const s = 0.3 + r() * 0.9; const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockM); rk.position.set(x, h(x, z) + s * 0.3, z); rk.rotation.set(r() * 3, r() * 3, r() * 3); rk.scale.y = 0.6; rk.castShadow = true; rk.receiveShadow = true; W.scene.add(rk);
    if (!brk && r() < 0.6) for (let j = 0; j < 3; j++) { const ht = 0.8 + r() * 1.6, wd = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, ht, 6, 6), weedM); wd.geometry.translate(0, ht / 2, 0); wd.position.set(x + (r() - 0.5) * 0.8, h(x, z), z + (r() - 0.5) * 0.8); wd.userData.ph = r() * 7; W.scene.add(wd); weeds.push(wd); } }
  out.weeds = weeds;
  // cable path (behind the cast, crossing right in front of the camera on the right)
  const path = curveOf([[-34, 0, -22], [-16, 0, -9], [-6, 0, -2.6], [0, 0, -1.9], [3.2, 0, -1.6], [6.5, 0, -0.2], [12, 0, 4], [22, 0, 10]]);
  { const pts = []; for (let i = 0; i <= 200; i++) { const p = path.getPointAt(i / 200); p.y = h(p.x, p.z) + 0.1; pts.push(p); } out.path = new THREE.CatmullRomCurve3(pts); }
  const cableM = P('#2a2a32'), stripeM = P('#e8c040');
  const GA = 0.665, GB = 0.692;     // glass section (u range) — x≈3.4..5.0
  out.glassU = [GA, GB];
  if (!brk) {
    out.cables = [tube(subCurve(out.path, 0, GA, 160), 0.1, cableM, 300, 12), tube(subCurve(out.path, GB, 1, 120), 0.1, cableM, 200, 12)]; out.cables.forEach(c => W.scene.add(c));
    // yellow stripe so it reads as a cable
    for (const [a, b] of [[0, GA], [GB, 1]]) { const st = subCurve(out.path, a, b, 140); const pts = st.getSpacedPoints(300).map(p => p.clone().add(new THREE.Vector3(0, 0.085, 0))); const s = tube(new THREE.CatmullRomCurve3(pts), 0.022, stripeM, 300, 5); W.scene.add(s); }
    // glass section: clear sleeve + fibres
    const gc = subCurve(out.path, GA, GB, 20); const glass = tube(gc, 0.13, new THREE.MeshLambertMaterial({ color: '#cfefff', emissive: C('#1a4a6a'), transparent: true, opacity: 0.28, depthWrite: false }), 60, 18); glass.castShadow = false; glass.userData.noink = true; W.scene.add(glass);
    for (const i of [0, 1]) { const c = out.path.getPointAt(i ? GB : GA), tg = out.path.getTangentAt(i ? GB : GA); const cap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 8, 20), P('#c0c0c8')); cap.position.copy(c); cap.lookAt(c.clone().add(tg)); W.scene.add(cap); }
    out.fibres = []; const fibM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.9, 1.2) });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = i ? 0.06 : 0; const pts = gc.getSpacedPoints(30).map((p, j) => { const tg = gc.getTangentAt(j / 30), nrm = new THREE.Vector3(0, 1, 0).cross(tg).normalize(), up = tg.clone().cross(nrm).normalize(); return p.clone().add(nrm.multiplyScalar(Math.cos(a) * rr)).add(up.multiplyScalar(Math.sin(a) * rr)); });
      const fc = new THREE.CatmullRomCurve3(pts); const f = tube(fc, 0.008, fibM, 60, 5); f.userData.noink = true; f.castShadow = false; W.scene.add(f); out.fibres.push(fc); }
    // pulses: in the glass (bright sprites riding the fibres) + faint ones along the whole cable top
    const pm = (c) => new THREE.SpriteMaterial({ map: tex('soft', softTex), color: c, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    out.pulses = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(pm(i % 3 ? '#9fe8ff' : '#ffffff')); s.userData.noink = true; W.scene.add(s); out.pulses.push({ s, f: i % 8, ph: i * 0.137 % 1, sp: 1.2 + (i % 5) * 0.2 }); }
    out.runners = []; for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(pm('#7fd8ff')); s.userData.noink = true; W.scene.add(s); out.runners.push({ s, ph: i / 26, sp: 0.03 }); }
    // a second cable far away
    const far = curveOf([[-40, 0, -30], [-10, 0, -16], [10, 0, -14], [40, 0, -24]]); const fp = far.getSpacedPoints(80).map(p => { p.y = h(p.x, p.z) + 0.06; return p; }); W.scene.add(tube(new THREE.CatmullRomCurve3(fp), 0.09, cableM, 160, 8));
  } else {
    // broken pieces scattered (moved, half-buried), frayed ends glowing faintly
    out.pieces = []; const segs = [[0.0, 0.3, [0, 0, 0]], [0.33, 0.43, [0.6, -0.05, 1.4]], [0.46, 0.52, [-0.4, -0.08, 2.4]], [0.545, 0.6, [0.2, -0.02, 0.5]], [0.63, 0.75, [1.6, -0.06, -1.6]], [0.78, 1.0, [0, 0, 0]]];
    for (const [a, b, off] of segs) { const sc = subCurve(out.path, a, b, 30); const pts = sc.getSpacedPoints(60).map((p, j) => { const q = p.clone().add(V3(off)); q.y = h(q.x, q.z) + 0.04 + off[1] + Math.sin(j * 0.3) * 0.03; return q; });
      const cc = new THREE.CatmullRomCurve3(pts); const m = tube(cc, 0.1, cableM, 80, 10); W.scene.add(m); out.pieces.push({ m, cc });
      for (const u of [0, 1]) { const p = cc.getPointAt(u); const fr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#ffb070', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); fr.position.copy(p); fr.scale.setScalar(0.35); fr.userData.noink = true; W.scene.add(fr); } }
    // ash mounds over some pieces
    for (let i = 0; i < 14; i++) { const u = 0.3 + r() * 0.5, p = out.path.getPointAt(u); const m = ell(0.6 + r() * 0.9, 0.18 + r() * 0.15, 0.5 + r() * 0.6, P('#8a8a92'), p.x + (r() - 0.5) * 1.5, h(p.x, p.z), p.z + (r() - 0.5) * 1.5); if (Math.abs(m.position.x) < 2.4 && m.position.z > -1.5) continue; W.scene.add(m); }
    // volcano: crater glow + rising plume
    const vg = new THREE.PointLight('#ff6a2a', 30, 30, 1.2); vg.position.set(-9, 11, -34); W.scene.add(vg); out.vlight = vg;
    const vent = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#ff7a3a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); vent.position.set(-9, 9.6, -34); vent.scale.setScalar(7); vent.userData.noink = true; W.scene.add(vent); out.vent = vent;
    out.plume = puffs(W, 40, (rr) => [-9 + (rr() - 0.5) * 2, 10, -34], { color: '#3a3a44', opacity: 0.55, seed: 41 });
    out.ashfall = puffs(W, 90, (rr) => [(rr() - 0.5) * 20, rr() * 8, 3 - rr() * 18], { color: '#c8c8d0', opacity: 0.7, seed: 43, fog: false });
  }
  // marine snow + bubbles + fish school
  out.snow = puffs(W, 140, (rr) => [(rr() - 0.5) * 18, rr() * 7, 4 - rr() * 18], { color: brk ? '#b0b0b8' : '#e8f8ff', opacity: 0.6, seed: 9, fog: false });
  if (!brk) { const fm = P('#ffcf6a'); out.fish = []; for (let i = 0; i < 36; i++) { const f = new THREE.Group(); f.add(ell(0.16, 0.07, 0.04, fm)); const tl = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 3), fm); tl.rotation.z = Math.PI / 2; tl.position.x = -0.2; tl.scale.z = 0.3; f.add(tl); W.scene.add(f); out.fish.push({ f, ph: r() * 7, rr: 0.8 + r() * 1.6, dy: (r() - 0.5) * 1.2 }); } }
  // light shafts from the surface
  out.shafts = []; for (let i = 0; i < 7; i++) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 22), new THREE.MeshBasicMaterial({ map: tex('shaft', shaftTex), color: brk ? '#6a7a8a' : '#cfeeff', transparent: true, opacity: brk ? 0.035 : 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    sh.position.set(-9 + i * 3, 9, -5 - (i % 3) * 4); sh.rotation.set(0, (i % 2) * 0.6, 0.22); sh.userData.noink = true; W.scene.add(sh); out.shafts.push(sh); }
  // the surface seen from below + a repair ship hull
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: brk ? '#6a7a8a' : '#bfeaff', transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false })); surf.rotation.x = Math.PI / 2; surf.position.y = 16; surf.userData.noink = true; W.scene.add(surf);
  const ship = new THREE.Group(); ship.position.set(7.5, 15.6, -1.5); W.scene.add(ship); out.ship = ship;
  const hullM = P(brk ? '#2a2a30' : '#3a4a60'); const hull = ell(5.0, 0.9, 1.1, hullM); ship.add(hull); ship.add(ell(1.2, 0.5, 0.9, hullM, 4.6, 0.1, 0)); ship.add(box(8, 0.25, 0.25, P('#b03a2a'), 0, -0.8, 0));
  const prop = cyl(0.35, 0.35, 0.08, P('#c8a050'), -5.0, -0.4, 0, 12); prop.rotation.z = Math.PI / 2; ship.add(prop); out.prop = prop;
  // net, anchor + chain, grapnel + rope (mode 'on'); grapnel also in 'break'
  if (!brk) {
    const netTex = labelTex(256, 256, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.strokeStyle = 'rgba(40,60,50,1)'; g.lineWidth = 4; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 30, hh); g.stroke(); g.beginPath(); g.moveTo(i * 16 + 30, 0); g.lineTo(i * 16, hh); g.stroke(); } });
    netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(4, 2);
    const ng = new THREE.PlaneGeometry(8, 3, 20, 8); const net = new THREE.Mesh(ng, new THREE.MeshLambertMaterial({ map: netTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: '#c8d8a8' })); net.userData.p0 = Float32Array.from(ng.attributes.position.array); W.scene.add(net); out.net = net;
    out.netRopes = [0, 1].map(() => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), P('#c8b890')); W.scene.add(l); return l; });
    out.anchor = anchorModel(); out.anchor.scale.setScalar(0.8); W.scene.add(out.anchor); out.chain = chainLine(W, 60);
    out.dust = puffs(W, 30, (rr) => [0, 0, 0], { color: '#d8c8a0', opacity: 0.6, seed: 51 });
    out.shark = shark(); W.scene.add(out.shark);
  }
  out.grap = grapnel(); W.scene.add(out.grap); out.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), P('#d8c8a0')); W.scene.add(out.rope);
  out.loop = null;
  const lp = new THREE.PointLight(brk ? '#ffb080' : '#bfe8ff', 6, 12, 1.3); lp.position.set(0.5, 3.5, 2); W.scene.add(lp);
  W.sunFrom([0.2, 1, 0.3], 30);
  const tmp = new THREE.Vector3();
  const segPos = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); };
  out.update = (t, k = {}) => {
    caus.offset.set(t * 0.03, t * 0.02); cm.material.opacity = (brk ? 0.22 : 0.45) + 0.08 * Math.sin(t * 1.3);
    for (const w of weeds) { w.rotation.z = Math.sin(t * 0.9 + w.userData.ph) * 0.18; w.rotation.x = Math.cos(t * 0.7 + w.userData.ph) * 0.12; }
    out.snow.forEach(p => { const [a, b, c] = p.userData.seed, [x, y, z] = p.userData.base; p.position.set(x + Math.sin(t * 0.3 + c * 6) * 0.4, ((y - t * 0.12 * (0.5 + b)) % 7 + 7) % 7, z); p.scale.setScalar(0.04 + b * 0.05); });
    for (const sh of out.shafts) sh.material.opacity = (brk ? 0.03 : 0.07) * (0.7 + 0.3 * Math.sin(t * 0.6 + sh.position.x));
    if (out.fish) out.fish.forEach(({ f, ph, rr, dy }, i) => { const a = t * 0.35 + ph, cx = -5, cz = -6; f.position.set(cx + Math.cos(a) * (3 + rr), 2.2 + dy + Math.sin(t + ph) * 0.2, cz + Math.sin(a) * (2 + rr)); f.rotation.y = -a; });
    if (out.pulses) { const on = 1 - (k.dark || 0);
      for (const p of out.pulses) { const u = (t * p.sp * 0.35 + p.ph) % 1; out.fibres[p.f].getPointAt(u, tmp); p.s.position.copy(tmp); p.s.scale.setScalar(0.16 + 0.06 * Math.sin(t * 9 + p.ph * 20)); p.s.material.opacity = on; }
      for (const p of out.runners) { const u = (t * p.sp + p.ph) % 1; out.path.getPointAt(u, tmp); p.s.position.copy(tmp).add(new THREE.Vector3(0, 0.13, 0)); p.s.scale.setScalar(0.22); p.s.material.opacity = 0.55 * on * (u > GA - 0.01 && u < GB + 0.01 ? 0 : 1); } }
    // shark: far left → noses the cable at x≈3.4 → turns away up-right
    if (out.shark) { const s = k.shark ?? 0; const A = V3([-12, 2.4, -8]), B = V3([2.6, 0.55, -1.35]), Cc = V3([10, 3.4, -9]); const u1 = sstep(clamp(s / 0.45)), u2 = sstep(clamp((s - 0.6) / 0.4));
      const pos = s < 0.6 ? A.clone().lerp(B, u1) : B.clone().lerp(Cc, u2); if (s >= 0.45 && s < 0.6) pos.y += Math.sin((s - 0.45) / 0.15 * Math.PI) * 0.05;
      const nxt = s < 0.6 ? (u1 < 0.999 ? B.clone().sub(A) : V3([1, 0, 0.2])) : Cc.clone().sub(B);
      out.shark.position.copy(pos); out.shark.rotation.set(0, Math.atan2(-nxt.z, nxt.x), Math.atan2(nxt.y, Math.hypot(nxt.x, nxt.z)) * 0.5); out.shark.visible = s > 0.001 && s < 0.999; out.shark.userData.update(t); }
    // net: dragged left→right behind the cable, ropes up to the surface
    if (out.net) { const nk = k.net ?? 0, x = lerp(-22, 22, nk), z = -6.5, p = out.net.geometry.attributes.position, p0 = out.net.userData.p0;
      for (let i = 0; i < p.count; i++) { const xx = p0[i * 3], yy = p0[i * 3 + 1]; p.setXYZ(i, xx * 0.9, yy + 1.5 + Math.sin(xx * 0.8 + t * 2) * 0.1, Math.sin(xx * 0.5 + t * 1.5) * 0.25 - (yy + 1.5) * 0.35); } p.needsUpdate = true; out.net.geometry.computeVertexNormals();
      out.net.position.set(x, h(x, z) + 0.05, z); out.net.visible = nk > 0.001 && nk < 0.999;
      out.netRopes.forEach((rp, i) => { const a = V3([x + (i ? 3.6 : -3.6), h(x, z) + 2.9, z - 1]), b = V3([x - 8 + i * 2, 16, z - 10]); segPos(rp, a, b); rp.visible = out.net.visible; }); }
    // anchor: comes down at x=-3.8, z=-4.6 then drags toward the camera a little, chain to the surface
    if (out.anchor) { const ak = k.anchor ?? 0, d = sstep(clamp(ak / 0.45)), dr = sstep(clamp((ak - 0.5) / 0.5)); const ax = -3.8 + dr * 1.2, az = -4.6 + dr * 1.6; const ay = lerp(17, h(ax, az) - 0.25, d);
      out.anchor.position.set(ax, ay, az); out.anchor.rotation.set(0.25 * dr, 0.5, -0.35 * dr + Math.sin(t * 1.3) * 0.05 * (1 - d)); out.anchor.visible = ak > 0.001;
      const top = V3([ax, ay + 2.2, az]), sky = V3([ax - 6, 17, az - 12]); out.chain.place(new THREE.CatmullRomCurve3([top, top.clone().lerp(sky, 0.5).add(V3([0, -1.5 * d, 0])), sky])); out.chain.links.forEach(l => l.visible = l.visible && ak > 0.001);
      out.dust.forEach((p, i) => { const [a, b, c] = p.userData.seed; const on = ak > 0.45 ? clamp((ak - 0.45) * 6) * (1 - clamp((ak - 0.97) * 30)) : 0; p.position.set(ax + (a - 0.5) * 2.6, h(ax, az) + 0.2 + b * 0.9 + ((t * 0.3 + c) % 1) * 0.5, az + (c - 0.5) * 2.4 + 1); p.scale.setScalar(0.5 + b * 0.8); p.material.opacity = 0.5 * on; }); }
    // grapnel: down to the cable at hook point, then lifts a loop (on) / a piece (break)
    const hk = k.hook ?? 0, hu = brk ? 0.56 : 0.76, hp = (brk ? out.pieces[3].cc.getPointAt(0.5) : out.path.getPointAt(hu)).clone();
    const down = sstep(clamp(hk / 0.5)), lift = sstep(clamp((hk - 0.55) / 0.45)), gy = lerp(17, hp.y + 0.05, down) + lift * 3.2;
    out.grap.position.set(hp.x, gy, hp.z); out.grap.rotation.y = t * 0.2 * (1 - down); out.grap.visible = hk > 0.001; segPos(out.rope, V3([hp.x, gy + 1.3, hp.z]), V3([hp.x + 0.5, 17, hp.z - 1])); out.rope.visible = out.grap.visible;
    if (out.loop) { W.scene.remove(out.loop); out.loop.geometry.dispose(); out.loop = null; }
    if (lift > 0.001) { if (!brk) { const a = out.path.getPointAt(hu - 0.03), b = out.path.getPointAt(hu + 0.03); const mid = V3([hp.x, gy + 0.05, hp.z]);
        out.loop = tube(new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).add(V3([0, lift * 0.6, 0])), mid, b.clone().lerp(mid, 0.5).add(V3([0, lift * 0.6, 0])), b]), 0.1, cableM, 40, 8); W.scene.add(out.loop); out.cables.forEach(c => c.visible = true); }
      else { const pc = out.pieces[3]; pc.m.position.set(0, lift * 3.2, 0); pc.m.rotation.z = Math.sin(t) * 0.02 * lift; } }
    out.ship.position.x = 7.5 + Math.sin(t * 0.2) * 0.2; out.prop.rotation.x = t * 3; out.ship.rotation.z = Math.sin(t * 0.5) * 0.02;
    if (brk) { out.vent.material.opacity = 0.75 + 0.25 * Math.sin(t * 3.1); out.vlight.intensity = 26 + 8 * Math.sin(t * 2.3);
      out.plume.forEach(p => { const [a, b, c] = p.userData.seed; const u = (t * 0.06 + a) % 1; p.position.set(-9 + (c - 0.5) * 3 + u * 6 * (b - 0.3), 10 + u * 14, -34 + (b - 0.5) * 3); p.scale.setScalar(3 + u * 9); p.material.opacity = 0.5 * Math.sin(u * Math.PI); });
      out.ashfall.forEach(p => { const [a, b, c] = p.userData.seed, [x, y, z] = p.userData.base; p.position.set(x + Math.sin(t * 0.4 + c * 6) * 0.5, ((y - t * 0.25 * (0.5 + b)) % 8 + 8) % 8, z); p.scale.setScalar(0.05 + b * 0.06); }); }
  };
  return out;
}

// ================= DATA CENTER =================
const rackFaceTex = () => W3.paintTex(256, 512, (g, w, h) => { g.fillStyle = '#20242e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { const y = 16 + i * 27; g.fillStyle = i % 4 === 0 ? '#2e3442' : '#262b36'; g.fillRect(14, y, w - 28, 22); g.fillStyle = '#14161c'; for (let k = 0; k < 10; k++) g.fillRect(24 + k * 12, y + 6, 6, 10); g.fillStyle = '#3a4050'; g.fillRect(w - 46, y + 5, 22, 12); }
  g.strokeStyle = '#0a0b10'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
const floorTileTex = () => W3.paintTex(512, 512, (g, w, h) => { g.fillStyle = '#9aa4b4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a7284'; g.lineWidth = 6; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
  g.fillStyle = 'rgba(40,50,70,.35)'; for (let i = 0; i < 4; i += 2) for (let j = 0; j < 4; j++) for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) g.fillRect(i * 128 + 18 + a * 16, j * 128 + 18 + b * 16, 8, 8); }, [10, 30]);
const termTex = (lo) => W3.paintTex(256, 192, (g, w, h) => { g.fillStyle = '#0a1a10'; g.fillRect(0, 0, w, h); g.fillStyle = '#5aff8a'; g.font = '700 26px monospace'; g.fillText('UCLA > SRI', 14, 40); g.font = '700 92px monospace'; g.fillText(lo, 18, 150); if (lo.length < 2 || lo === 'L') { g.fillRect(18 + lo.length * 56, 92, 46, 64); } });
export function datacenter3d(W, o = {}) {
  const out = {}, r = rng(19);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 90), P('#ffffff', tex('dcFloor', floorTileTex))); floor.rotation.x = -Math.PI / 2; floor.position.z = -30; floor.receiveShadow = true; W.scene.add(floor);
  const ceilM = P('#3a4050'); const ceil = box(30, 0.2, 90, ceilM, 0, 4.6, -30); W.scene.add(ceil);
  for (const sx of [-1, 1]) W.scene.add(box(0.3, 4.8, 90, P('#4a5264'), sx * 12, 2.3, -30));
  W.scene.add(box(30, 4.8, 0.3, P('#4a5264'), 0, 2.3, -72));
  // ceiling light strips
  out.strips = []; for (let i = 0; i < 16; i++) for (const sx of [-1, 1]) { const s = box(0.25, 0.05, 3.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.0) }), sx * 1.2, 4.48, 2 - i * 4.5); s.userData.noink = true; W.scene.add(s); out.strips.push(s); }
  // racks: rows facing the aisle at x=±2.7, outer rows at ±6.8 / ±10 (backs)
  const faceT = tex('rack', rackFaceTex), side = P('#1a1d26'), face = P('#ffffff', faceT);
  const rackGeo = new THREE.BoxGeometry(1.1, 2.3, 0.62);
  const rows = [[-2.7, 1], [2.7, -1], [-6.6, 1], [6.6, -1], [-9.6, 1], [9.6, -1]], racks = [];
  for (const [x, f] of rows) for (let i = 0; i < 70; i++) { const z = 1.2 - i * 0.64; const m = new THREE.Mesh(rackGeo, [f > 0 ? face : side, f > 0 ? side : face, side, side, side, side]); m.position.set(x, 1.15, z); m.castShadow = true; m.receiveShadow = true; W.scene.add(m); racks.push([x, z, f]); }
  // a gap + end panel near the camera so the cast stands in a clean aisle
  // LEDs (instanced)
  const per = 14, N = racks.length * per; const ledGeo = new THREE.BoxGeometry(0.03, 0.03, 0.03);
  const led = new THREE.InstancedMesh(ledGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), N); led.userData.noink = true; const oo = new THREE.Object3D(); out.led = led; out.ledInfo = [];
  const pal = [[0.4, 2.6, 1.0], [0.4, 1.6, 2.8], [0.4, 2.6, 1.0], [2.8, 2.0, 0.4], [0.4, 2.6, 1.0]];
  let n = 0; for (const [x, z, f] of racks) for (let j = 0; j < per; j++) { const y = 0.2 + (j % 7) * 0.3 + 0.08, dz = (Math.floor(j / 7) - 0.5) * 0.36; oo.position.set(x + f * 0.56, y, z + dz); oo.updateMatrix(); led.setMatrixAt(n, oo.matrix); const c = pal[Math.floor(r() * pal.length)]; out.ledInfo.push([z, r() * 7, 0.6 + r() * 3, c]); led.setColorAt(n, new THREE.Color(...c)); n++; }
  W.scene.add(led);
  // cable trays over the aisles with blue pulses
  const trayM = P('#e8c040'); out.trayPulses = [];
  for (const x of [-1.9, 1.9]) { W.scene.add(box(0.5, 0.08, 90, P('#6a7284'), x, 3.55, -30)); for (let k = 0; k < 4; k++) W.scene.add(box(0.06, 0.06, 90, trayM, x - 0.18 + k * 0.12, 3.63, -30));
    for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#8fd8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.userData.noink = true; W.scene.add(s); out.trayPulses.push({ s, x, ph: i / 18 }); } }
  // cold mist from floor vents
  out.mist = puffs(W, 40, (rr) => [(rr() - 0.5) * 4, 0.1, 2 - rr() * 30], { color: '#bfe4ff', opacity: 0.18, seed: 29 });
  // retro terminal (1969) on a little table behind Ink
  const tg = new THREE.Group(); tg.position.set(1.75, 0, -2.0); tg.rotation.y = -0.5; W.scene.add(tg); out.term = tg;
  tg.add(box(0.9, 0.06, 0.6, P('#8a6a4a'), 0, 0.78, 0)); for (const [lx, lz] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) tg.add(box(0.05, 0.78, 0.05, P('#5a4a3a'), lx, 0.39, lz));
  tg.add(box(0.62, 0.5, 0.5, P('#d8cdb0'), 0, 1.07, -0.05)); tg.add(box(0.7, 0.06, 0.26, P('#c8bda0'), 0, 0.84, 0.2));
  out.termTex = { '': termTex(''), L: termTex('L'), LO: termTex('LO') }; const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.33), new THREE.MeshBasicMaterial({ map: out.termTex[''], color: new THREE.Color(0.95, 0.95, 0.95) })); scr.position.set(0, 1.09, 0.205); scr.userData.noink = true; tg.add(scr); out.scr = scr;
  const sl = new THREE.PointLight('#7aff9a', 0, 3, 1.5); sl.position.set(1.75, 1.2, -1.5); W.scene.add(sl); out.termLight = sl;
  const cool = new THREE.PointLight('#aee0ff', 8, 12, 1.2); cool.position.set(0, 3.6, 1.5); W.scene.add(cool); out.cool = cool;
  W.sunFrom([0.1, 1, 0.4], 30);
  const col = new THREE.Color();
  out.update = (t, k = {}) => {
    const off = k.off || 0, front = lerp(-46, 4, off);  // racks with z < front are dark
    for (let i = 0; i < N; i++) { const [z, ph, sp, c] = out.ledInfo[i]; const dark = off > 0 && z < front; const bl = (Math.sin(t * sp + ph) > -0.3 ? 1 : 0.15) * (0.7 + 0.3 * Math.sin(t * sp * 2.3 + ph * 3));
      if (dark) col.setRGB(0.02, 0.02, 0.03); else col.setRGB(c[0] * bl, c[1] * bl, c[2] * bl); led.setColorAt(i, col); }
    led.instanceColor.needsUpdate = true;
    for (const p of out.trayPulses) { const z = 4 - ((t * 0.12 + p.ph) % 1) * 70; p.s.position.set(p.x, 3.72, z); p.s.scale.setScalar(0.4); p.s.material.opacity = (off > 0 && z < front) ? 0 : 0.9; }
    out.mist.forEach(m => { const [a, b, c] = m.userData.seed, [x, , z] = m.userData.base; const u = (t * 0.15 + a) % 1; m.position.set(x + Math.sin(t * 0.3 + c * 6) * 0.3, 0.1 + u * 1.2, z); m.scale.setScalar(1 + u * 2); m.material.opacity = 0.16 * Math.sin(u * Math.PI) * (1 - off * 0.5); });
    const lo = k.lo || 0; out.scr.material.map = lo < 0.33 ? out.termTex[''] : lo < 0.66 ? out.termTex.L : out.termTex.LO; out.termLight.intensity = lo > 0 ? 1.0 : 0.5;
    out.cool.intensity = 8 * (1 - off * 0.4);
  };
  return out;
}

// ================= STREET =================
function facadeTex(o) { return W3.paintTex(512, 512, (g, w, h) => { g.fillStyle = o.wall; g.fillRect(0, 0, w, h); const r = rng(o.seed || 3);
  for (let i = 0; i < 120; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * w, r() * h, 20 + r() * 50, 8 + r() * 20); }
  // upper windows
  for (let fl = 0; fl < 2; fl++) for (let i = 0; i < 3; i++) { const x = 40 + i * 160, y = 30 + fl * 120; g.fillStyle = '#f2e8d8'; g.fillRect(x - 6, y - 6, 92, 92); g.fillStyle = o.glass || '#6a8ab0'; g.fillRect(x, y, 80, 80); g.fillStyle = '#f2e8d8'; g.fillRect(x + 37, y, 6, 80); g.fillRect(x, y + 37, 80, 6); }
  // shop front
  g.fillStyle = o.shop || '#3a5a7a'; g.fillRect(0, 290, w, 222); g.fillStyle = '#9ac8e8'; g.fillRect(30, 340, 260, 150); g.fillStyle = '#5a3a2a'; g.fillRect(330, 330, 120, 182); g.fillStyle = '#e8c86a'; g.fillRect(430, 420, 8, 8);
  g.fillStyle = o.signBg || '#f6ead2'; g.fillRect(20, 250, w - 40, 56); g.strokeStyle = '#1a1018'; g.lineWidth = 5; g.strokeRect(20, 250, w - 40, 56);
  g.fillStyle = o.signFg || '#2a1a2a'; g.font = '800 40px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText(o.sign, w / 2, 292);
  if (o.note) { g.save(); g.translate(160, 410); g.rotate(-0.06); g.fillStyle = '#fffbe8'; g.fillRect(-110, -40, 220, 80); g.strokeStyle = '#c83a2a'; g.lineWidth = 4; g.strokeRect(-110, -40, 220, 80); g.fillStyle = '#c83a2a'; g.font = '800 34px Fredoka, sans-serif'; g.fillText(o.note, 0, 12); g.restore(); }
  g.strokeStyle = 'rgba(20,10,20,.85)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); }); }
function person(col, s = 1, r = Math.random) {
  const g = new THREE.Group(), cm = P(col), skin = P(['#f2c8a0', '#c89a70', '#8a5a3a', '#e8b890'][Math.floor(r() * 4)]);
  g.add(cyl(0.16, 0.2, 0.75, cm, 0, 0.98, 0, 10)); g.add(sphere(0.14, skin, 0, 1.5, 0)); g.add(cyl(0.07, 0.07, 0.62, P('#2a2a3a'), -0.08, 0.31, 0, 8)); g.add(cyl(0.07, 0.07, 0.62, P('#2a2a3a'), 0.08, 0.31, 0, 8));
  const hair = sphere(0.145, P(['#2a1a10', '#6a3a1a', '#d8b060', '#1a1a1a'][Math.floor(r() * 4)]), 0, 1.56, -0.02); hair.scale.set(1, 0.7, 1); g.add(hair);
  g.scale.setScalar(s); return g;
}
export function street3d(W, o = {}) {
  const mode = o.mode || 'day1', wk = mode === 'week4', r = rng(wk ? 8 : 6), out = { mode };
  const cob = W3.paintTex(512, 512, (g, w, h) => { g.fillStyle = '#b8a890'; g.fillRect(0, 0, w, h); const rr = rng(5); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${30 + rr() * 10},${15 + rr() * 10}%,${58 + rr() * 12}%)`; g.beginPath(); g.ellipse(i * 32 + 16 + (j % 2) * 16, j * 32 + 16, 13, 12, 0, 0, 7); g.fill(); } }, [14, 40]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 90), P('#ffffff', cob)); ground.rotation.x = -Math.PI / 2; ground.position.z = -30; ground.receiveShadow = true; W.scene.add(ground);
  // buildings on both sides (fronts face the street)
  const shops = [
    { sign: 'CAFÉ', wall: '#e8b878', shop: '#7a3a2a', signBg: '#2a4a3a', signFg: '#f6ead2', note: wk ? 'CASH ONLY' : null },
    { sign: 'BANK', wall: '#d8d0c0', shop: '#4a5a6a', note: null, atm: true },
    { sign: 'LIBRARY', wall: '#c88a6a', shop: '#3a4a7a', note: wk ? 'FULL TODAY!' : null },
    { sign: 'POST OFFICE', wall: '#f0d080', shop: '#b03a2a', signBg: '#fff2c0' },
    { sign: 'GROCERY', wall: '#a8c890', shop: '#3a6a3a', note: wk ? 'CASH ONLY' : 'CARD ✗' },
    { sign: 'BAKERY', wall: '#e8c0c8', shop: '#8a4a5a', note: wk ? 'CASH ONLY' : null },
    { sign: 'PHONES', wall: '#b8c8e8', shop: '#2a3a5a', note: 'NO SIGNAL' },
    { sign: 'BOOKS', wall: '#d8b8e8', shop: '#5a3a7a' },
  ];
  out.atms = [];
  for (let i = 0; i < 12; i++) for (const sx of [-1, 1]) { const sp = shops[(i * 2 + (sx > 0 ? 1 : 0)) % shops.length], w = 5.6, z = 0.5 - i * 5.8, hgt = 6 + ((i * 7 + (sx > 0 ? 3 : 0)) % 3) * 1.2;
    const ft = facadeTex({ ...sp, seed: i * 2 + sx }); const side = P(sp.wall); const b = new THREE.Mesh(new THREE.BoxGeometry(4, hgt, w), [sx < 0 ? P('#ffffff', ft) : side, sx > 0 ? P('#ffffff', ft) : side, P('#8a4a3a'), side, side, side]);
    b.position.set(sx * 7.0, hgt / 2, z); b.castShadow = true; b.receiveShadow = true; W.scene.add(b);
    const aw = box(1.1, 0.08, w * 0.9, P(['#c83a3a', '#3a8a5a', '#e8a030', '#3a6ab0'][(i + (sx > 0 ? 1 : 0)) % 4]), sx * 4.5, 2.75, z); aw.rotation.z = sx * 0.35; W.scene.add(aw);
    if (sp.atm && i < 6) { const scrT = labelTex(256, 160, (g, ww, hh) => { g.fillStyle = '#0a1a3a'; g.fillRect(0, 0, ww, hh); g.fillStyle = '#ff5a4a'; g.font = '800 34px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('OUT OF', ww / 2, 66); g.fillText('SERVICE', ww / 2, 110); });
      const atm = new THREE.Group(); atm.position.set(sx * 4.98, 0, z + 1.6); atm.rotation.y = -sx * Math.PI / 2; W.scene.add(atm); atm.add(box(0.9, 1.6, 0.12, P('#5a6a7a'), 0, 1.2, 0)); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38), new THREE.MeshBasicMaterial({ map: scrT, color: new THREE.Color(1.5, 1.5, 1.5) })); sc.position.set(0, 1.5, 0.07); sc.userData.noink = true; atm.add(sc); atm.add(box(0.5, 0.06, 0.12, P('#2a2a32'), 0, 1.1, 0.07)); out.atms.push(atm); } }
  // big screen on the left building ("NO SIGNAL")
  const bigT = labelTex(512, 288, (g, w, h) => { g.fillStyle = '#10121a'; g.fillRect(0, 0, w, h); const cols = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0']; for (let i = 0; i < 7; i++) { g.fillStyle = cols[i]; g.globalAlpha = 0.35; g.fillRect(i * w / 7, 0, w / 7 + 1, h * 0.7); } g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.font = '800 64px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('NO SIGNAL', w / 2, h * 0.88); });
  const big = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.36), new THREE.MeshBasicMaterial({ map: bigT, color: new THREE.Color(1.3, 1.3, 1.3) })); big.position.set(-4.96, 4.6, -9); big.rotation.y = Math.PI / 2; big.userData.noink = true; W.scene.add(big); W.scene.add(box(0.15, 2.6, 4.5, P('#1a1a22'), -5.05, 4.6, -9));
  // kiosk with a card reader (red cross), front right of the cast
  const kx = 3.3, kz = -2.4; const kiosk = new THREE.Group(); kiosk.position.set(kx, 0, kz); kiosk.rotation.y = -0.4; W.scene.add(kiosk); out.kiosk = kiosk;
  kiosk.add(box(1.8, 1.0, 0.9, P('#3a7a9a'), 0, 0.5, 0)); kiosk.add(box(1.9, 0.08, 1.0, P('#f6ead2'), 0, 1.04, 0)); for (const sx of [-0.85, 0.85]) kiosk.add(box(0.07, 1.5, 0.07, P('#2a3a4a'), sx, 1.8, 0.4));
  const roof = box(2.2, 0.1, 1.4, P('#e8a030'), 0, 2.55, 0.15); roof.rotation.x = -0.15; kiosk.add(roof);
  for (let i = 0; i < 5; i++) kiosk.add(box(0.26, 0.12, 0.2, P(['#e8c890', '#c8643a', '#8fbf5a', '#e8d0a0', '#f2a0a0'][i]), -0.6 + i * 0.3, 1.14, -0.1));   // sandwiches
  const rdT = labelTex(128, 128, (g, w, h) => { g.fillStyle = '#1a1a22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff3a2a'; g.lineWidth = 16; g.beginPath(); g.moveTo(30, 30); g.lineTo(98, 98); g.moveTo(98, 30); g.lineTo(30, 98); g.stroke(); });
  kiosk.add(box(0.22, 0.08, 0.32, P('#2a2a32'), 0.6, 1.12, 0.3)); const rd = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: rdT, color: new THREE.Color(1.6, 1.6, 1.6) })); rd.position.set(0.6, 1.165, 0.3); rd.rotation.x = -Math.PI / 2; rd.userData.noink = true; kiosk.add(rd);
  // delivery van (parked), town clock, lamps, planters, bunting
  const van = new THREE.Group(); van.position.set(3.8, 0, -9.5); van.rotation.y = 0.05; W.scene.add(van); van.add(box(1.9, 1.9, 4.4, P('#f2f2f2'), 0, 1.35, 0)); van.add(box(1.9, 1.1, 1.2, P('#f2f2f2'), 0, 0.95, 2.6)); van.add(box(1.7, 0.6, 0.05, P('#7ab0d8'), 0, 1.5, 3.2));
  for (const [x, z] of [[-0.95, 1.9], [0.95, 1.9], [-0.95, -1.4], [0.95, -1.4]]) { const wl = cyl(0.38, 0.38, 0.28, P('#1a1a1a'), x, 0.38, z, 18); wl.rotation.z = Math.PI / 2; van.add(wl); }
  const vanT = labelTex(512, 256, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8a030'; g.fillRect(0, 150, w, 40); g.fillStyle = '#2a3a5a'; g.font = '800 62px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('FAST DELIVERY', w / 2, 110); });
  const vs = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), P('#ffffff', vanT)); vs.position.set(-0.96, 1.4, 0); vs.rotation.y = -Math.PI / 2; van.add(vs);
  const ck = new THREE.Group(); ck.position.set(-2.9, 0, -7.2); W.scene.add(ck); out.clock = ck; ck.add(cyl(0.1, 0.14, 3.4, P('#2a3a2a'), 0, 1.7, 0, 10));
  const ckT = labelTex(256, 256, (g, w, h) => { g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#2a1a2a'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100, i % 3 ? 6 : 11, 0, 7); g.fill(); } g.lineWidth = 12; g.strokeStyle = '#2a1a2a'; g.beginPath(); g.moveTo(128, 128); g.lineTo(200, 128); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 32); g.stroke(); });
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.45, 40), P('#ffffff', ckT)); f.position.set(0, 3.7, sx * 0.11); f.rotation.y = sx > 0 ? 0 : Math.PI; ck.add(f); }
  { const disc = cyl(0.5, 0.5, 0.2, P('#2a3a2a'), 0, 3.7, 0, 32); disc.rotation.x = Math.PI / 2; ck.add(disc); }
  for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) { const z = -3 - i * 8; W.scene.add(cyl(0.06, 0.08, 3.6, P('#2a2a32'), sx * 4.3, 1.8, z, 8)); const lmp = sphere(0.18, P('#fff2d0'), sx * 4.3, 3.7, z); W.scene.add(lmp);
    const pl = new THREE.Group(); pl.position.set(sx * 4.4, 0, z + 3.6); W.scene.add(pl); pl.add(box(0.8, 0.5, 0.8, P('#8a6a4a'), 0, 0.25, 0)); for (let j = 0; j < 4; j++) { const bush = sphere(0.3, P('#4f8a4a', null, { flatShading: true }), (r() - 0.5) * 0.4, 0.65 + r() * 0.2, (r() - 0.5) * 0.4); pl.add(bush); } }
  // bunting across the street
  for (let i = 0; i < 4; i++) { const z = -4 - i * 9; for (let j = 0; j < 16; j++) { const x = -4.8 + j * 0.64, y = 5.2 - Math.sin(j / 15 * Math.PI) * 0.8; const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 3), P(['#c83a3a', '#e8c040', '#3a8ad8', '#5ab05a'][j % 4])); fl.position.set(x, y - 0.2, z); fl.rotation.x = Math.PI; fl.scale.z = 0.2; W.scene.add(fl); } }
  // people: a queue (day1: at the kiosk + bank) · week4: under the clock, at the library and the bank
  const cols = ['#c83a3a', '#3a6ab0', '#e8a030', '#5a8a4a', '#8a5ab0', '#2a8a8a', '#d86a8a', '#6a6a7a'];
  const spots = wk ? [[-2.4, -6.6, 0.3], [-3.4, -6.9, -0.6], [-2.6, -7.9, 2.8], [-3.6, -6.1, 0.9], [4.2, -14.5, -1.4], [4.0, -15.3, -1.4], [4.3, -16.1, -1.4], [-3.9, -12, 1.4], [-3.9, -12.9, 1.4], [-3.8, -13.8, 1.4], [1.2, -18, 3], [-0.8, -21, 0]]
    : [[3.2, -4.0, 2.7], [3.6, -4.9, 2.7], [3.9, -5.8, 2.7], [-4.0, -4.6, 1.5], [-4.0, -5.4, 1.5], [-3.9, -6.2, 1.5], [-3.8, -7.0, 1.5], [1.0, -14, 3], [-1.5, -17, 0.2], [2.4, -20, 3.1], [-2.2, -11, 0.5]];
  out.people = spots.map(([x, z, ry], i) => { const p = person(cols[i % cols.length], 1.0 + (r() - 0.5) * 0.15, r); p.position.set(x, 0, z); p.rotation.y = ry; W.scene.add(p); p.userData.ph = r() * 7; return p; });
  // phones in some hands: tiny glowing-grey rectangles (no signal)
  out.people.forEach((p, i) => { if (i % 3 === 0) { const ph = box(0.08, 0.15, 0.015, P('#1a1a22'), 0.12, 1.15, 0.2); ph.rotation.x = -0.6; p.add(ph); } });
  W.sunFrom([0.5, 0.9, 0.6], 30);
  out.update = (t) => { out.people.forEach((p) => { p.position.y = Math.abs(Math.sin(t * 1.3 + p.userData.ph)) * 0.015; p.rotation.z = Math.sin(t * 0.8 + p.userData.ph) * 0.02; }); };
  return out;
}

// ================= ROOM PROPS =================
export function router(W, x = -2.15, y = 0.815, z = -2.3) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.4; W.scene.add(g);
  g.add(box(0.36, 0.07, 0.24, P('#f2f2f2'), 0, 0.035, 0)); for (const sx of [-1, 1]) { const a = cyl(0.012, 0.012, 0.28, P('#2a2a32'), sx * 0.15, 0.2, -0.1, 6); a.rotation.z = -sx * 0.18; g.add(a); }
  const leds = [0, 1, 2, 3].map(i => { const m = box(0.025, 0.012, 0.01, new THREE.MeshBasicMaterial({ color: '#40ff70' }), -0.09 + i * 0.06, 0.05, 0.123); m.userData.noink = true; g.add(m); return m; });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('soft', softTex), color: '#40ff70', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0, 0.06, 0.15); halo.scale.setScalar(0.35); halo.userData.noink = true; g.add(halo);
  const pl = new THREE.PointLight('#40ff70', 0.6, 1.5, 1.5); pl.position.set(0, 0.15, 0.25); g.add(pl);
  return { group: g, set(state, t) { const red = state === 'red' || (state === 'blink' && Math.floor(t * 3) % 2 === 0); const c = red ? [3.0, 0.3, 0.2] : [0.5, 3.0, 0.9];
    leds.forEach((m, i) => { const on = red ? (i === 3 || Math.floor(t * 2.5) % 2 === 0) : (Math.sin(t * (5 + i * 1.7) + i) > -0.4); m.material.color.setRGB(...c.map(v => v * (on ? 1 : 0.15))); });
    halo.material.color.setRGB(c[0] / 3, c[1] / 3, c[2] / 3); halo.material.opacity = 0.5 + 0.2 * Math.sin(t * 4); pl.color.setRGB(c[0] / 3, c[1] / 3, c[2] / 3); } };
}
export function boardGame(W, x = 0, z = 0.55) {
  const g = new THREE.Group(); g.position.set(x, 0, z); W.scene.add(g);
  g.add(cyl(0.42, 0.42, 0.05, P('#8a5a3a'), 0, 0.36, 0, 32)); g.add(cyl(0.05, 0.08, 0.36, P('#5a3a2a'), 0, 0.18, 0, 10));
  const bt = W3.paintTex(256, 256, (gg, w, h) => { gg.fillStyle = '#f6ead2'; gg.fillRect(0, 0, w, h); const cs = ['#c83a3a', '#3a8ad8', '#e8c040', '#5ab05a']; for (let i = 0; i < 8; i++) { gg.fillStyle = cs[i % 4]; gg.fillRect(i * 32, 0, 32, 32); gg.fillRect(0, i * 32, 32, 32); gg.fillRect(224, i * 32, 32, 32); gg.fillRect(i * 32, 224, 32, 32); } gg.strokeStyle = '#2a1a1a'; gg.lineWidth = 4; gg.strokeRect(2, 2, w - 4, h - 4); });
  const board = box(0.5, 0.02, 0.5, P('#ffffff', bt), 0, 0.395, 0); board.rotation.y = 0.3; g.add(board);
  for (const [px, pz, c] of [[-0.12, 0.08, '#c83a3a'], [0.1, -0.1, '#3a8ad8'], [0.16, 0.14, '#e8c040']]) { g.add(cyl(0.025, 0.035, 0.07, P(c), px, 0.44, pz, 10)); g.add(sphere(0.025, P(c), px, 0.49, pz)); }
  const die = box(0.05, 0.05, 0.05, P('#ffffff'), -0.18, 0.43, -0.15); die.rotation.y = 0.6; g.add(die);
  return g;
}
