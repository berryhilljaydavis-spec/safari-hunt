import * as THREE from '../lib/three.module.min.js';
import { Geo, mesh } from './geo.js?v=6';
import { noiseMap } from './materials.js?v=6';
import { models, skinned } from './assets.js?v=6';

const V = THREE.Vector3, wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), mats = {};
const flashMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 32); for (let i = 0; i < 9; i++) { const k = g.createLinearGradient(0, 0, 30, 0); k.addColorStop(0, '#fffbe8'); k.addColorStop(.4, '#ffc560cc'); k.addColorStop(1, '#ff7a1000'); g.fillStyle = k; g.rotate(.698); g.beginPath(); g.moveTo(0, -5); g.lineTo(18 + i % 3 * 6, 0); g.lineTo(0, 5); g.fill(); } return new THREE.CanvasTexture(c); })();
function flashAt(z) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashMap, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); f.position.set(0, 0, z + .12); f.scale.setScalar(.34); f.visible = false; return f; }
/** Guns share one frame: origin above the pistol grip, bore along +Z. z: how far forward the grip sits when shouldered. */
const FIT = { rifle: { grip: [0, -.055, 0], fore: [0, -.05, .25], z: .245 }, shotgun: { grip: [0, -.06, 0], fore: [0, -.05, .27], z: .2 }, double: { grip: [0, -.06, -.01], fore: [0, -.045, .22], z: .26 }, sniper: { grip: [0, -.1, .02], fore: [0, -.07, .27], z: .215 }, dmr: { grip: [0, -.09, 0], fore: [0, -.04, .28], z: .2 }, ar15: { grip: [0, -.09, -.03], fore: [0, -.04, .27], z: .2 }, ak: { grip: [0, -.09, -.03], fore: [0, -.04, .27], z: .2 } };
export function buildGun(kind) {
  const g = new THREE.Group(), m = models[kind], shiny = kind === 'ar15' || kind === 'ak' ? .35 : .15;
  Object.assign(g, FIT[kind]); g.muzzle = m.muzzle; g.builtin = ['rifle', 'dmr', 'sniper'].includes(kind);
  g.add(mesh(m.geos.near, mats[kind] ||= new THREE.MeshStandardMaterial({ map: m.map, roughness: .5, metalness: shiny })), g.flash = flashAt(m.muzzle)); return g;
}
const kitMat = new THREE.MeshStandardMaterial({ color: '#191a1b', roughness: .42, metalness: .55 }), lensMat = new THREE.MeshStandardMaterial({ color: '#241a3a', roughness: .05, metalness: .9 }), rails = {};
/** Highest point of the gun over the receiver, where a scope mounts. */
function railOf(kind) {
  if (rails[kind] !== undefined) return rails[kind]; const p = models[kind].geos.near.attributes.position; let y = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) > .02 && p.getZ(i) < .12 && Math.abs(p.getX(i)) < .02) y = Math.max(y, p.getY(i)); return rails[kind] = y;
}
/** Shows the fitted suppressor and scope on a gun. */
export function dress(g, kind, scope, quiet) {
  const key = `${scope}|${quiet}`; if (g.kit?.key === key) return; if (g.kit) g.remove(g.kit); const k = g.kit = new THREE.Group(); k.key = key; g.add(k); g.flash.position.z = g.muzzle + (quiet ? .3 : .12); g.flash.scale.setScalar(quiet ? .1 : .34);
  const tube = (r1, r2, l, y, z, m = kitMat) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 20).rotateX(Math.PI / 2), m); c.position.set(0, y, z); c.castShadow = true; k.add(c); return c; }, box = (w, h, l, y, z) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), kitMat); c.position.set(0, y, z); c.castShadow = true; k.add(c); };
  if (quiet) { tube(.021, .021, .2, 0, g.muzzle + .07); tube(.0225, .0225, .02, 0, g.muzzle - .02); tube(.0225, .0225, .015, 0, g.muzzle + .16); }
  if (scope && !(g.builtin && scope !== 'heat')) {
    const y = railOf(kind) + (g.builtin ? .012 : .03), z = .06; box(.018, .03, .09, y - .022, z);
    if (scope === 'sight') { box(.036, .04, .06, y + .008, z); const l = tube(.014, .014, .062, y + .012, z, lensMat); l.castShadow = false; }
    else if (scope === 'heat') { box(.05, .052, .15, y + .014, z); tube(.027, .024, .05, y + .016, z + .09); tube(.022, .022, .052, y + .016, z + .091, lensMat); tube(.02, .017, .04, y + .016, z - .09); }
    else { const n = scope === 'long' ? 1.25 : 1; tube(.0135, .0135, .22 * n, y + .012, z); tube(.023, .0135, .07, y + .012, z + .12 * n); tube(.0135, .019, .06, y + .012, z - .12 * n); tube(.021, .021, .004, y + .012, z + .156 * n, lensMat); box(.012, .05, .014, y + .02, z); }
  }
}

const S = new V(), T = new V(), E = new V(), D = new V(), Q = new THREE.Quaternion(), QI = new THREE.Quaternion(), POLE = new V();
/** Bends a two-bone limb so its end lands on `target`, given in the space of parent joint `c`. */
function reach(m, bones, i, target, pole, c = m.joints[1]) {
  const J = m.joints, sh = J[i], el = J[i + 1], ha = J[i + 2], a = Math.hypot(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]), b = Math.hypot(ha[0] - el[0], ha[1] - el[1], ha[2] - el[2]);
  S.set(sh[0] - c[0], sh[1] - c[1], sh[2] - c[2]); D.subVectors(target, S); const d = Math.max(Math.abs(a - b) + .02, Math.min(D.length(), (a + b) * .997)); D.normalize(); const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - k * k));
  POLE.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); E.copy(S).addScaledVector(D, k).addScaledVector(POLE, h);
  T.set(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]).normalize(); Q.setFromUnitVectors(T, E.clone().sub(S).normalize()); bones[i].quaternion.copy(Q);
  T.set(ha[0] - el[0], ha[1] - el[1], ha[2] - el[2]).normalize(); D.multiplyScalar(d).add(S).sub(E).normalize(); QI.setFromUnitVectors(T, D); bones[i + 1].quaternion.copy(Q.invert()).multiply(QI);
}
const ELBOW_R = new V(-.8, -1, -.35), ELBOW_L = new V(.55, -1, -.1), KNEE = new V(), at = new V(), hand = new V(), BACK = new V(0, -.03, -.07);
const eu = new THREE.Euler(0, 0, 0, 'YXZ'), qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), spin = (q, x, y, z) => q.setFromEuler(eu.set(x, y, z));
const mix = (a, b, t) => a + (b - a) * t, lim = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => { x = lim(x, 0, 1); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Left hand during a reload: handguard, magazine, belt pouch, magazine, handguard. */
const RELOAD = [[0, null], [.18, [0, -.14, .1]], [.34, [.16, -.42, -.12]], [.5, [.16, -.42, -.12]], [.68, [0, -.14, .1]], [.8, [0, -.12, .1]], [1, null]];
export function buildHuman(kind, guns, tint) {
  const m = models[kind], J = m.joints, key = kind + (tint || ''), mat = mats[key] ||= new THREE.MeshStandardMaterial({ map: m.map, color: tint || '#fff', roughness: .85, envMapIntensity: .8 });
  const root = new THREE.Group(), body = new THREE.Group(), { mesh: sk, bones } = skinned(m, 'near', [mat]); root.add(body); body.add(sk); sk.frustumCulled = false;
  const chest = J[1], arms = new THREE.Group(), armY = J[3][1] - .02 - chest[1], armZ = .04 - chest[2]; arms.position.set(0, armY, armZ); bones[1].add(arms);
  const held = {}, st = { ph: Math.random(), amp: 0, run: 0, up: 0, hip: 0, lean: 0, roll: 0, look: 0, nod: 0, sp: 0, acc: 0, kick: 0, t: Math.random() * 9, work: 0 };
  const o = {
    root, body, bones, arms, gun: null, kind: '', st,
    hold(g) { if (!held[g]) { held[g] = buildGun(g); held[g].position.set(-.13, .07, held[g].z); arms.add(held[g]); } for (const k in held) held[k].visible = k === g; o.gun = held[g]; o.kind = g; },
    dress(scope, quiet) { dress(o.gun, o.kind, scope, quiet); },
    /**
     * Full-body pose. Feet are planted by inverse kinematics while the hips, chest and arms counter-move.
     * s: { speed, x, z (travel direction in body space), turn, aim, pitch, look, sit, reload (0-1 or null), kick, still, foot(side, forward) }
     */
    /** low: 0 to 1 crouched. flat: 0 to 1 lying on the ground. */
    pose(s, dt) {
      const k = r => 1 - Math.exp(-dt * r); st.t += dt; o.gun.visible = !s.sit;
      if (s.sit) {
        bones[0].position.set(...J[0]); bones[0].quaternion.identity(); bones[1].quaternion.identity(); spin(bones[2].quaternion, .05, s.look || 0, 0);
        for (const i of [9, 12]) { spin(bones[i].quaternion, -1.45, 0, 0); spin(bones[i + 1].quaternion, 1.3, 0, 0); bones[i + 2].quaternion.identity(); }
        arms.position.set(0, armY, armZ); spin(arms.quaternion, .8, .5, 0); st.amp = st.run = st.up = 0; return o.hands(1);
      }
      const v = s.speed, step = v < .35 ? lim((Math.abs(s.turn || 0) - .5) / 3, 0, .45) : 0, go = Math.max(lim(v / 1.3, 0, 1), step);
      st.acc = mix(st.acc, lim((v - st.sp) / Math.max(dt, .001), -14, 14), k(8)); st.sp = v;
      st.amp = mix(st.amp, go, k(go > st.amp ? 9 : 7)); st.run = mix(st.run, lim((v - 3.2) / 2.6, 0, 1), k(7)); st.up = mix(st.up, s.aim ? 1 : 0, k(s.aim ? 15 : 7)); st.work = mix(st.work, s.reload != null ? 1 : 0, k(10));
      const { amp, run } = st, up = ease(st.up), cycle = mix(mix(.9, 1.5, lim(v / 2.4, 0, 1)), 3.1, run), duty = mix(.62, .37, run), reachZ = step ? .06 : cycle * duty / 2;
      const beat = st.ph * 2 | 0; st.ph = (st.ph + (step ? 1.5 * dt : v * dt / cycle)) % 1; const ph = st.ph; if (s.step && v > .35 && (ph * 2 | 0) !== beat) s.step(run > .5); const w = ph * Math.PI * 2;
      // Hips turn towards the direction of travel, so strafing legs do not cross over.
      const dir = Math.atan2(s.x, s.z), back = Math.abs(dir) > 1.75, away = back ? wrap(dir + Math.PI) : dir; st.hip = mix(st.hip, go > .2 && !step ? lim(away * .65, -.8, .8) : -.3 * mix(.6, 1, up), k(8));
      const dx = step ? 0 : Math.sin(dir), dz = step ? 1 : Math.cos(dir), fw = lim(dz, -1, 1);
      const swing = Math.cos(w) * amp * (step ? .2 : 1), sway = Math.sin(w) * amp, bob = -Math.cos(2 * w - 2.3 * run) * amp * mix(.017, .038, run), breath = Math.sin(st.t * 1.7) * (1 - amp * .7);
      st.lean = mix(st.lean, (mix(.04, .33, run) * fw + lim(st.acc * .012, -.09, .12)) * lim(v, 0, 1) + up * .05, k(9)); st.roll = mix(st.roll, lim(-(s.turn || 0) * v * .009, -.16, .16), k(6));
      const px = sway * mix(.024, .012, run), low = st.low = mix(st.low || 0, s.low || 0, k(9)), flat = st.flat = mix(st.flat || 0, s.flat || 0, k(6)), py = -.03 - .028 * amp - .035 * run - .03 * up + bob - .4 * low;
      bones[0].position.set(J[0][0] + px, J[0][1] + py, J[0][2] - st.lean * .1); spin(qP, st.lean * .7 + low * .22, st.hip - swing * mix(.1, .2, run), sway * -.035 + st.roll * .5); bones[0].quaternion.copy(qP);
      const blade = mix(-.05, -.42, up); spin(qC, st.lean + low * .42 * (1 - up * .45) + breath * .008 + bob * .5 - (s.kick || 0) * .8, mix(st.hip * .35, 0, up) * (1 - up) + blade + swing * mix(.07, .2, run) * (1 - up * .7), sway * .02 + st.roll); bones[1].quaternion.copy(qB.copy(qP).invert().multiply(qC));
      st.look = mix(st.look, lim(s.look || 0, -1.1, 1.1), k(9)); st.nod = mix(st.nod, up > .3 ? s.pitch * .75 : lim(s.pitch || 0, -.35, .35) * .5, k(12)); spin(qH, st.nod + up * .1, st.look * (1 - up) - .06 * up, -.13 * up); bones[2].quaternion.copy(qB.copy(qC).invert().multiply(qH));
      // Arms: carried low across the body, up at a run, square to the target when aiming.
      st.kick = mix(st.kick, s.kick || 0, k(30)); arms.position.set(-up * .01, armY + mix(-.1, .055, up) + bob * .4, armZ - st.kick * 1.1 + mix(-.075, .02, up)); const shake = Math.sin(w) * amp;
      spin(qA, mix(.62, .12, run) + Math.sin(2 * w) * .035 * amp + breath * .012 - st.work * .55, mix(.68, 1.12, run) + shake * mix(.05, .13, run) - st.work * .2, mix(-.1, -.3, run) + st.work * .45); qB.copy(qC).invert(); spin(qH, (s.pitch || 0) - flat * 1.42 - st.kick * 1.6, 0, 0); qB.multiply(qH); arms.quaternion.copy(qA).slerp(qB, up * (1 - st.work * .8));
      // Legs.
      for (let i = 0; i < 2; i++) {
        const b = 9 + i * 3, side = i ? -1 : 1, p = (ph + i * .5) % 1, A = J[b + 2]; let along, lift, tip;
        if (p < duty) { const u = p / duty, h = Math.max(0, (u - .62) / .38) ** 2; along = 1 - 2 * u; tip = h * .8 - (u < .16 ? .28 * (1 - u / .16) * (1 - run * .7) : 0); lift = h * .095; }
        else { const u = (p - duty) / (1 - duty), e = ease(u); along = -1 + 2 * e; tip = mix(.8, -.28 * (1 - run * .7), e) + run * 1.1 * Math.sin(u * Math.PI) * (1 - u); lift = .095 * (1 - e) + Math.sin(u * Math.PI) * mix(step ? .05 : .055, .27, run) * (1.25 - u * .5); }
        tip *= mix(.35, 1, lim(fw, 0, 1)) * (step ? .3 : 1); const wide = mix(side * .105, side * mix(.09, .055, run), amp) + mix(0, side * .035, up), stand = side * mix(.09, .16, up), hx = along * reachZ;
        const tx = wide + amp * dx * hx, tz = A[2] + mix(stand, dz * hx - .05 * run * fw, amp), floor = s.foot ? lim(s.foot(tx, tz), -.28, .28) : 0;
        at.set(tx, A[1] + floor + lift * amp, tz).sub(bones[0].position).applyQuaternion(qB.copy(qP).invert()); KNEE.set(side * .12, .1, 1).applyQuaternion(qB); reach(m, bones, b, at, KNEE, J[0]);
        qB.copy(qP).multiply(bones[b].quaternion).multiply(bones[b + 1].quaternion).invert(); bones[b + 2].quaternion.copy(qB.multiply(spin(qH, tip * amp, mix(side * .16 + st.hip * .5, st.hip * .8, amp), 0)));
      }
      o.hands(s.reload);
    },
    /** Hands follow wherever the gun points, and work the magazine while reloading. */
    hands(u) {
      arms.updateMatrix(); const g = o.gun; g.updateMatrix(); reach(m, bones, 6, at.set(...g.grip).applyMatrix4(g.matrix).applyMatrix4(arms.matrix).add(BACK), ELBOW_R); hand.set(...g.fore);
      if (u > 0 && u < 1) { let i = 1; while (RELOAD[i][0] < u) i++; const [a, p] = RELOAD[i - 1], [b, q] = RELOAD[i], f = g.fore; at.set(...(p || f)); hand.set(...(q || f)); hand.lerpVectors(at, hand, ease((u - a) / (b - a))); }
      reach(m, bones, 3, hand.applyMatrix4(g.matrix).applyMatrix4(arms.matrix).add(BACK), ELBOW_L);
    }
  };
  for (const g of guns) o.hold(g); o.hold(guns[0]); o.pose({ speed: 0, x: 0, z: 1, pitch: 0 }, .016); return o;
}

/** Gun trader's table at camp. */
export function buildStall() {
  const g = new Geo({ round: .02 }), root = new THREE.Group(), top = .86;
  for (let i = 0; i < 4; i++) g.box(0, top, -.36 + i * .24, 2.6, .05, .22, i % 2 ? '#7d5c3a' : '#866440');
  for (const x of [-1.15, 1.15]) for (const z of [-.36, .36]) g.box(x, top / 2, z, .08, top, .08, '#5e4329');
  for (const x of [-1.5, 1.5]) for (const z of [-.9, .7]) g.box(x, 1.2, z, .06, 2.4 + (z < 0 ? .25 : 0), .06, '#4f3a25');
  g.box(-.75, .3, -.1, .9, .5, .5, '#4c5638'); g.box(.6, .25, -.1, .8, .42, .45, '#6d5233');
  const c = '#7b7a55', V3 = (x, y, z) => new V(x, y, z); g.quad(V3(-1.65, 2.4, .85), V3(1.65, 2.4, .85), V3(1.65, 2.66, -1.05), V3(-1.65, 2.66, -1.05), c); g.quad(V3(-1.65, 2.36, -1.05 + 1.9), V3(-1.65, 2.62, -1.05), V3(1.65, 2.62, -1.05), V3(1.65, 2.36, .85), '#5c5b40'); g.quad(V3(-1.65, 2.16, .86), V3(1.65, 2.16, .86), V3(1.65, 2.4, .85), V3(-1.65, 2.4, .85), '#6c6b49');
  root.add(mesh(g, wood)); [['sniper', .22], ['double', -.04], ['shotgun', -.28]].forEach(([k, z], i) => { const w = buildGun(k); w.rotation.set(0, Math.PI / 2, Math.PI / 2); w.position.set(-.2 + i * .1, top + .06, z); root.add(w); });
  return root;
}

/** Painted steel with dust thrown up from the wheels. */
function paint(color, dirt) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .42, metalness: .1 });
  m.onBeforeCompile = s => { s.uniforms.uNoise = noiseMap; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform sampler2D uNoise; float dirtK;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 n=texture2D(uNoise,vObj.xz*.5+vObj.y*.4), n2=texture2D(uNoise,vObj.zy*1.7+vObj.x); dirtK=clamp(smoothstep(1.05,.25,vObj.y+(n.r-.5)*1.1)*.8+smoothstep(.5,.8,n2.r)*.3,0.,.9)*${dirt.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.235,.12),dirtK);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,dirtK);'); };
  m.customProgramCacheKey = () => 'dirt' + dirt; return m;
}
export function buildTruck({ color = '#a58a58', dirt = .9 } = {}) {
  const m = models.truck, root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const dark = mats.dark ||= new THREE.MeshStandardMaterial({ color: '#17171a', roughness: .65 }), glass = mats.glass ||= new THREE.MeshStandardMaterial({ color: '#1b2326', roughness: .06, metalness: .4, transparent: true, opacity: .42 }), tex = mats.truck ||= new THREE.MeshStandardMaterial({ map: m.map, roughness: .6, metalness: .15 });
  tilt.add(mesh(m.geos.body, [paint(color, dirt), dark, glass, tex]));
  const [x, y, z] = m.wheel, wheels = [[x, z], [-x, z], [x, z - 2.895], [-x, z - 2.895]].map(([wx, wz]) => { const h = new THREE.Group(), s = new THREE.Group(), w = mesh(m.geos.wheel, [dark, dark, dark, tex]); h.position.set(wx, y, wz); s.rotation.y = wx > 0 ? 0 : Math.PI; h.add(s); s.add(w); root.add(h); return { h, m: w, side: wx > 0 ? 1 : -1 }; });
  return { root, tilt, wheels, radius: y };
}
