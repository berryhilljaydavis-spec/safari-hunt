import * as THREE from '../lib/three.module.min.js';
import { Geo, rr } from './geo.js?v=6';
import { surface } from './materials.js?v=6';

/** No free scanned ostrich exists, so this one is sculpted here and dressed in feather cards. */
export function buildOstrich(hairMap) {
  const skin = '#b98d78', dark = '#1c1917', J = [[0, 0, 0], [.13, 1.16, -.02], [-.13, 1.16, -.02], [.13, 1.16, -.02], [-.13, 1.16, -.02], [.15, .64, .1], [-.15, .64, .1], [.15, .64, .1], [-.15, .64, .1], [0, 1.42, .42], [0, 1.4, -.5]];
  const lod = (sides, rings, feathers) => {
    const P = [], N = [], C = [], A = [], U = [], SI = [], SW = [], push = (g, w) => { for (let i = 0; i < g.p.length; i += 3) { P.push(g.p[i], g.p[i + 1], g.p[i + 2]); N.push(g.n[i], g.n[i + 1], g.n[i + 2]); C.push(g.c[i], g.c[i + 1], g.c[i + 2]); A.push(g.a[i], g.a[i + 1], g.a[i + 2]); U.push(0, 0); const [a, b, k] = w(g.p[i], g.p[i + 1], g.p[i + 2]); SI.push(a, b, 0, 0); SW.push(1 - k, k, 0, 0); } };
    const body = new Geo(); body.loft([[0, 1.36, -.62, .05], [0, 1.4, -.46, .2, .19], [0, 1.4, -.12, .32, .31], [0, 1.38, .18, .29, .3], [0, 1.4, .4, .16, .2], [0, 1.46, .52, .07, .09]], dark, { sides, smooth: rings }); push(body, () => [0, 9, 0]);
    const neck = new Geo({ plain: ['#2a201a', '#a97a62'] }); neck.loft([[0, 1.4, .36, .12, .14], [0, 1.52, .55, .072, .085], [0, 1.72, .66, .05, .056], [0, 2, .69, .042, .046], [0, 2.24, .71, .038, .042], [0, 2.36, .75, .046, .046]], skin, { sides, smooth: rings });
    neck.loft([[0, 2.36, .7, .045, .04], [0, 2.4, .76, .066, .064], [0, 2.385, .84, .05, .048], [0, 2.365, .9, .036, .022], [0, 2.355, .99, .022, .01]], (x, y, z) => z > .87 ? '#a97a62' : skin, { sides, smooth: rings }); for (const m of [1, -1]) neck.ball(m * .056, 2.41, .79, .018, '#0c0806', { mask: 2 });
    push(neck, (x, y) => [0, 9, Math.min(1, Math.max(0, (y - 1.4) / .3))]);
    [1, -1].forEach((m, i) => { const l = new Geo(); l.loft([[m * .1, 1.36, -.04, .1, .16], [m * .13, 1.12, 0, .085, .12], [m * .145, .84, .06, .05, .06], [m * .15, .64, .1, .036, .042], [m * .15, .4, .06, .026, .03], [m * .15, .12, .02, .026, .03], [m * .15, .05, .03, .034, .04]], skin, { sides: Math.max(6, sides - 4), smooth: rings }); l.loft([[m * .14, .035, -.03, .03, .03], [m * .14, .03, .12, .034, .028], [m * .135, .02, .22, .014, .014]], '#94705c', { sides: 7 }); l.loft([[m * .17, .03, .02, .02], [m * .2, .02, .13, .01]], '#94705c', { sides: 6 }); push(l, (x, y) => [1 + i, 5 + i, Math.min(1, Math.max(0, (.72 - y) / .16))]); });
    const start = P.length / 3, col = new THREE.Color();
    for (let i = 0; i < feathers; i++) {
      const tail = i < feathers * .22, z = tail ? rr(-.62, -.45) : rr(-.52, .34), a = tail ? rr(-.2, 3.34) : rr(-.75, 3.89), k = Math.sqrt(Math.max(.02, 1 - ((z + .08) / .56) ** 2)), nx = Math.cos(a), ny = Math.sin(a), x = nx * .3 * k, y = 1.4 + ny * .29 * k, L = tail ? rr(.26, .42) : rr(.2, .32), w = (feathers > 200 ? .1 : .2) * rr(.8, 1.3), wing = !tail && Math.abs(nx) > .8 && z < -.12 && ny < .35;
      const f = new THREE.Vector3(nx * .3, tail ? rr(.05, .6) : -.35 - rr(0, .3), -1).normalize(), s = new THREE.Vector3(nx, ny, 0).cross(f).normalize(), n = new THREE.Vector3(nx, ny + .2, 0).normalize(), b = rr(.75, 1.25), u = Math.floor(rr(0, 4)) / 4; col.set(tail || wing ? '#cfc6b4' : '#221e1b').multiplyScalar(b);
      const p = (t, q) => [x + f.x * L * t + n.x * .06 * Math.sin(t * 3) + s.x * q * w / 2, y + f.y * L * t + n.y * .06 * Math.sin(t * 3) + s.y * q * w / 2, z + f.z * L * t + s.z * q * w / 2, u + (q + 1) / 8, 1 - t];
      for (const [t0, t1] of [[0, .5], [.5, 1]]) { const Q = [p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1)]; for (const m of [0, 1, 2, 0, 2, 3]) { const v = Q[m]; P.push(v[0], v[1], v[2]); N.push(n.x, n.y, n.z); C.push(col.r, col.g, col.b); A.push(0, 0, 0); U.push(v[3], v[4]); SI.push(tail ? 10 : 0, 0, 0, 0); SW.push(1, 0, 0, 0); } }
    }
    const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); set('position', P, 3); set('normal', N, 3); set('color', C, 3); set('aux', A, 3); set('uv', U, 2); set('skinWeight', SW, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.addGroup(0, start, 0); g.addGroup(start, P.length / 3 - start, 1); g.computeBoundingSphere(); return g;
  };
  return { joints: J, rest: [0, 0, 0, 0], biped: true, skull: [0, 2.38, .8], skullR: .13, body: [1.4, -.08, .34, .3], width: .3, length: 1.6, height: 2.45, geos: { near: lod(16, 4, 620), far: lod(7, 2, 110) }, materials: [surface('fur'), new THREE.MeshStandardMaterial({ map: hairMap, vertexColors: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .75 })] };
}
