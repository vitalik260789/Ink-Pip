import { registerShot, E } from '/engine/core.js';
import { POSES } from '/engine/rig2d.js';
import * as W3 from '/engine/world3d.js';
import { brain3d } from '../sets/sleep3d.js';
import { PIP, INK } from '../cast.js';
registerShot('t1', { kind: '3d',
  init() { const W = W3.inkWorld({ look: 'night', fov: 40, fog: [12, 60], bloom: 0.7, exposure: 1.6, sky: ['#2a1a4a', '#6a3a7a'], lookOverride: { fog: '#5a3a6a', key: '#e8c8ff', hemiSky: '#c09ae0' } });
    const v = brain3d(W, { mode: 'tired' });
    const pip = W3.card(W, PIP, { outline: '#241726', rimColor: '#ffd8f0' }); const ink = W3.card(W, INK, { outline: '#241726', rimColor: '#ffd8f0' });
    return { stage: W, v, pip, ink }; },
  draw(s) {
    s.v.update(2.0, { snow: 0.9, dim: 0.0, amyg: 1 });
    W3.camKeys(s.stage, 0, [[0, { pos: [-0.2, 1.4, 4.4], look: [1.6, 1.7, -3.5], fov: 46 }]]); s.stage.lens(3.4, 4);
    s.pip.place(-0.9, 1.9); s.pip.set({ pose: POSES.handsOnHead, expr: 'shocked', facing: 1 });
    s.ink.place(0.2, 1.2); s.ink.set({ pose: POSES.stand, expr: 'sleepy', facing: 1 });
  } });
