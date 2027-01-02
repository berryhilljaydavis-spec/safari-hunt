import * as THREE from '../lib/three.module.min.js';
import { SPECIES } from './species.js?v=6';
import { CALIBERS, ROUNDS } from './career.js?v=6';

const V = THREE.Vector3, o1 = new V(), d1 = new V(), o2 = new V(), d2 = new V(), q = new V(), inv = new THREE.Matrix4(), ab = new V();
/** Chest measurements taken from the sculpted body itself, just behind the front legs. */
function chest(m) {
  const J = m.joints, front = m.biped ? .22 : J[1][2], L = m.biped ? .7 : Math.max(.3, J[1][2] - J[3][2]), zc = front - L * .12, g = m.geos.near, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight; let back = -9, belly = 9, wide = 0;
  for (let i = 0; i < P.count; i++) { if (Math.abs(P.getZ(i) - zc) > L * .16) continue; let w = 0; for (let k = 0; k < 4; k++) if (I.getComponent(i, k) === 0) w += W.getComponent(i, k); if (w < .7) continue; back = Math.max(back, P.getY(i)); belly = Math.min(belly, P.getY(i)); wide = Math.max(wide, Math.abs(P.getX(i))); }
  if (back < belly) { const [y, , , r] = m.body; back = y + r; belly = y - r; wide = m.width; } return { front, L, back, belly, h: back - belly, w: Math.min(wide, m.width * 1.3) };
}
/** Vital organs as capsules. Those with `head` move with the head and neck bone; the rest sit in the body. */
export function organsOf(m) {
  if (m.organs) return m.organs; const q = m.chest = chest(m), nk = m.joints[9], sk = [0, m.skull[1] - nk[1], m.skull[2] - nk[2]], R = m.skullR, { front: f, L, back, belly, h, w } = q, c = (key, a, b, r, head) => ({ key, a: new V(...a), b: new V(...b), r, head }), rl = Math.min(h * .21, w * .62);
  return m.organs = [
    c('brain', [0, sk[1] + R * .22, sk[2] - R * .25], [0, sk[1] + R * .2, sk[2] + R * .05], R * .46, true), c('neck', [0, 0, 0], [0, sk[1] * .78, sk[2] * .78], R * .6, true),
    c('heart', [w * .08, belly + h * .3, f - L * .1], [w * .08, belly + h * .38, f - L * .03], Math.min(h * .14, w * .5)), c('spine', [0, back - h * .13, f - L], [0, back - h * .14, f + L * .06], h * .07),
    c('lungL', [w * .4, belly + h * .56, f - L * .34], [w * .38, belly + h * .58, f - L * .02], rl), c('lungR', [-w * .4, belly + h * .56, f - L * .34], [-w * .38, belly + h * .58, f - L * .02], rl)
  ];
}
const inside = (p, k) => { ab.subVectors(k.b, k.a); const t = Math.max(0, Math.min(1, q.subVectors(p, k.a).dot(ab) / Math.max(1e-6, ab.lengthSq()))); return q.copy(k.a).addScaledVector(ab, t).distanceToSquared(p) < k.r * k.r; };
const RANK = ['brain', 'heart', 'spine', 'lungs', 'neck', 'lung', 'head', 'flesh'];
export const ZONES = { brain: 'Brain', heart: 'Heart', spine: 'Spine', lungs: 'Both lungs', neck: 'Neck', lung: 'One lung', head: 'Jaw', flesh: 'Flesh' };
export const VITAL = ['brain', 'heart', 'spine', 'lungs'];
/** Follows a bullet through an animal from where it enters. Returns the best zone hit, entry and exit points in the animal's own space, and whether it bounced off. */
export function trace(a, o, d, t, head, pen) {
  const m = a.model, S = a.scale, organs = organsOf(m), c = m.chest, hide = SPECIES[a.kind].hide, gap = pen - hide, skip = gap < -1, depth = skip ? .04 : gap < 0 ? c.w * .8 : Math.max(c.w * 2.3, c.L * .5) + gap * c.L * .35, got = new Set();
  inv.copy(a.tilt.matrixWorld).invert(); o1.copy(o).addScaledVector(d, t).applyMatrix4(inv); d1.copy(d).transformDirection(inv);
  // Carry on from the rough outline to the skin itself.
  let lead = 0; if (!head) for (let i = 0; i < 40; i++) { const u = i * m.body[3] * .06, x = o1.x + d1.x * u, y = o1.y + d1.y * u, z = o1.z + d1.z * u; if (Math.abs(x) < c.w && y > c.belly && y < c.back && z < c.front + c.L * .35 && z > c.front - c.L * 1.3) { lead = u; break; } } o1.addScaledVector(d1, lead); const entry = o1.clone();
  inv.copy(a.head.matrixWorld).invert(); o2.copy(o).addScaledVector(d, t + lead * S).applyMatrix4(inv); d2.copy(d).transformDirection(inv);
  const n = 26, step = depth / n, p = new V(); if (!skip) for (const k of organs) for (let i = 0; i <= n; i++) { p.copy(k.head ? o2 : o1).addScaledVector(k.head ? d2 : d1, i * step); if (inside(p, k)) { got.add(k.key); break; } }
  if (got.has('lungL') && got.has('lungR')) got.add('lungs'); else if (got.has('lungL') || got.has('lungR')) got.add('lung'); got.delete('lungL'); got.delete('lungR'); got.add(head ? 'head' : 'flesh');
  // A big animal's skull stops anything too light.
  if (gap < 0) { got.delete('spine'); if (gap < -.5 && hide > 3) got.delete('brain'); }
  return { zone: RANK.find(k => got.has(k)), hit: [...got], entry, exit: entry.clone().addScaledVector(d1, depth), through: gap >= 1 && !skip, deflected: skip };
}
export const penOf = (spec, round) => CALIBERS[spec.cal].pen + ROUNDS[round].pen;
/** Health and bleeding caused by a wound. Blood runs from 100 to 0. */
const EFFECT = { brain: [99, 0], spine: [99, 0], heart: [2, 30], lungs: [.9, 13], neck: [.9, 10], lung: [.5, 4], head: [.6, 1.6], flesh: [.38, 1] };
export function injure(a, spec, round, hit, dist, g, share = 1) {
  const R = ROUNDS[round], [hurt, bleed] = EFFECT[hit.zone], far = Math.max(.5, 1 - dist / 900), n = spec.hurt * R.hurt * far * share * (hit.deflected ? .1 : hurt); a.bleed += hit.deflected ? 0 : bleed * R.bleed * (share < 1 ? .4 : 1);
  a.wounds.push({ zone: hit.zone, hit: hit.hit, entry: hit.entry, exit: hit.exit, through: hit.through, deflected: hit.deflected, dist }); a.pen = Math.max(a.pen || 0, penOf(spec, round)); if (!a.vital && VITAL.includes(hit.zone)) a.vital = hit.zone; return a.damage(n, 'hunter', g);
}
const TONE = { brain: '#ffb0c8', heart: '#ff2a1a', spine: '#fff3cf', lungL: '#ff8f86', lungR: '#ff8f86', neck: '#e0b0a0' };
/** Glowing organs that can be laid over an animal. Returns the objects to add to its body and head. */
export function organMeshes(m, lit = [], faint = .28) {
  const body = new THREE.Group(), head = new THREE.Group(), on = k => lit.includes(k) || (k.startsWith('lung') && (lit.includes('lungs') || lit.includes('lung')));
  for (const k of organsOf(m)) {
    const len = k.a.distanceTo(k.b), g = new THREE.CapsuleGeometry(k.r, len, 6, 14), hot = on(k.key), o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: TONE[k.key], emissive: TONE[k.key], emissiveIntensity: hot ? .5 : .35, transparent: true, opacity: hot ? .95 : faint, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); if (k.key === 'neck' && !hot) continue;
    o.position.addVectors(k.a, k.b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new V(0, 1, 0), ab.subVectors(k.b, k.a).normalize()); if (k.key === 'heart') o.scale.set(1, 1, 1.15); o.renderOrder = hot ? 12 : 11; (k.head ? head : body).add(o);
  }
  return { body, head };
}
