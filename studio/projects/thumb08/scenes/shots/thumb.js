import { registerShot, E } from '/engine/core.js';
import { POSES } from '/engine/rig2d.js';
import * as W3 from '/engine/world3d.js';
import { seabed3d } from '../sets/tech3d.js';
import { PIP, INK } from '../cast.js';
registerShot('t1', { kind: '3d',
  init() { const W = W3.inkWorld({ look: 'day', fov: 40, fog: [6, 60], bloom: 0.7, exposure: 1.45, sky: ['#4ab0e0', '#0f4a7a'], lookOverride: { fog: '#16588a', key: '#cfeeff', hemiSky: '#8ad0ff', hemiGround: '#2a5a6a', keyI: 3.0 } });
    const v = seabed3d(W, { mode: 'on' });
    const pip = W3.card(W, PIP, { outline: '#241726', rimColor: '#bfefff' }); const ink = W3.card(W, INK, { outline: '#241726', rimColor: '#bfefff' });
    return { stage: W, v, pip, ink }; },
  draw(s) {
    s.v.update(3.0, { shark: 0.5 });
    W3.camKeys(s.stage, 0, [[0, { pos: [4.2, 1.15, 2.8], look: [3.4, 0.9, -1.3], fov: 46 }]]); s.stage.lens(3.6, 4);
    s.pip.place(2.0, 0.6); s.pip.set({ pose: POSES.handsOnHead, expr: 'shocked', facing: 1 }); s.pip.group.position.y = 0.2;
    s.ink.place(1.75, -0.9); s.ink.set({ pose: POSES.point, expr: 'surprised', facing: 1 }); s.ink.group.position.y = 0.1;
  } });
