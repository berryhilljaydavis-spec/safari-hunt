import * as THREE from '../lib/three.module.min.js';
import { Geo, rnd, rr, mesh } from './geo.js?v=6';
import { surface, groundMaterial, foliage, skyMaterial, waterMaterial, contactMaterial, viewer, tex, rockMaterial, barkMaterial } from './materials.js?v=6';
import { models, bytes, unpack } from './assets.js?v=6';

export const loadFlora = () => Promise.all(['acacia', 'olive', 'rock'].map(async n => { models[n] = unpack(await bytes(n + '.bin')); }));

export const SIZE = 800, BOUND = 330, WATER = -1.1;
const N = 200, CELL = SIZE / N;
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;

export const riverX = z => 95 + 45 * Math.sin(z * .013) + 18 * Math.sin(z * .034 + 1);
const riverSlope = z => .585 * Math.cos(z * .013) + .612 * Math.cos(z * .034 + 1);
export const riverDist = (x, z) => Math.abs(x - riverX(z)) / Math.hypot(1, riverSlope(z));

/** The only shallow places where the river can be crossed. The water is too deep to walk or drive through anywhere else. */
export const FORDS = [-20, 152, -165].map((z, i) => ({ i, z, x: riverX(z), slope: riverSlope(z), name: ['Camp crossing', 'North crossing', 'South crossing'][i], open: false }));
const FORD_W = 10;
/** Metres along the river from the middle of a crossing. */
export const alongFord = (f, x, z) => ((x - f.x) * f.slope + (z - f.z)) / Math.hypot(1, f.slope);
export function fordAt(x, z) { let best = FORDS[0], m = 1e9; for (const f of FORDS) { const d = Math.hypot(x - f.x, z - f.z); if (d < m) { m = d; best = f; } } return best; }
/** True on the track leading to a crossing, which stays free of trees and rocks. */
const onRoad = (x, z) => riverDist(x, z) < 48 && Math.abs(alongFord(fordAt(x, z), x, z)) < FORD_W + 3;
const shallow = (x, z) => { const f = fordAt(x, z); return 1 - smooth(FORD_W - 1, FORD_W + 7, Math.abs(alongFord(f, x, z))); };
/** Keeps walkers and trucks out of deep water, and off a crossing until its crocodiles are dead. Returns the crossing or true when it pushed them back. */
export function riverBar(p, pad = 0) {
  const lim = 8.5 + pad, d = riverDist(p.x, p.z); if (d >= lim) return false;
  const f = fordAt(p.x, p.z), a = alongFord(f, p.x, p.z), w = FORD_W - pad, near = Math.hypot(p.x - f.x, p.z - f.z) < 30, n = Math.hypot(1, f.slope);
  if (near && f.open && Math.abs(a) < w + 1.5) { const over = a - Math.max(-w, Math.min(w, a)); p.x -= over * f.slope / n; p.z -= over / n; return false; }
  const s = riverSlope(p.z), k = Math.hypot(1, s), side = Math.sign(p.x - riverX(p.z)) || 1; p.x += side * (lim - d) / k; p.z -= side * (lim - d) * s / k; return near && !f.open && Math.abs(a) < w + 5 ? f : true;
}

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = smooth(0, 1, x - i), g = smooth(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g);
}
export { noise, hash };

/** Dense woodland where baboons and leopards live. Each has a winding trail through it. */
export const THICKETS = [[-78, -62, 58, .7], [48, 100, 42, 2.2], [-75, 205, 62, 1.2], [205, 190, 54, .3], [178, -215, 54, 1.9], [-232, 80, 64, 2.7]].map(([x, z, r, a]) => ({ x, z, r, a }));
/** 0 outside, rising to 1 in the heart of a thicket. */
export function cover(x, z) { let m = 0; for (const t of THICKETS) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.r + 8) m = Math.max(m, 1 - smooth(t.r - 8, t.r + 7, d + (noise(x * .12, z * .12) - .5) * 9)); } return m; }
function onTrail(x, z) { for (const t of THICKETS) { const c = Math.cos(t.a), s = Math.sin(t.a), u = (x - t.x) * c + (z - t.z) * s, w = (z - t.z) * c - (x - t.x) * s; if ((Math.abs(u) < t.r + 8 && Math.abs(w - Math.sin(u * .11) * 5) < 2.7) || (Math.abs(w) < t.r + 8 && Math.abs(u - Math.sin(w * .09 + 1) * 6) < 2.4)) return true; } return false; }
function rawHeight(x, z) {
  const d = riverDist(x, z), r = Math.hypot(x, z);
  let h = Math.max(0, noise(x * .012 + 9, z * .012 + 4) * 9 - 2) + noise(x * .05, z * .05) * 1.1;
  h *= smooth(14, 70, d) * lerp(.15, 1, smooth(18, 60, r));
  h -= lerp(4.6, 1.36, shallow(x, z)) * (1 - smooth(5, 15, d));
  return h + smooth(BOUND, 400, r) * 10 * smooth(10, 40, d);
}
const H = new Float32Array((N + 1) ** 2);
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = rawHeight(i * CELL - SIZE / 2, j * CELL - SIZE / 2);
export function ground(x, z) {
  const u = Math.min(N - .001, Math.max(0, (x + SIZE / 2) / CELL)), w = Math.min(N - .001, Math.max(0, (z + SIZE / 2) / CELL));
  const i = u | 0, j = w | 0, f = u - i, g = w - j, k = j * (N + 1) + i;
  const a = H[k], b = H[k + 1], c = H[k + N + 1], d = H[k + N + 2];
  return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}

const C = h => new THREE.Color(h);
const gold = C('#a2854a'), pale = C('#b89c62'), green = C('#75833a'), mud = C('#6b5236'), bed = C('#3d3a28'), dirt = C('#b07f4e'), moss = C('#4d5a2a');
/** Ground tint. `aux`, when given, receives grass amount, mud cracks and shade. */
function groundColor(x, z, out, aux) {
  const d = riverDist(x, z), c = cover(x, z), camp = 1 - smooth(9, 19, Math.hypot(x, z)), bare = smooth(.62, .8, noise(x * .021 + 40, z * .021)) * (1 - c), trail = c > .1 && onTrail(x, z) ? 1 : 0;
  out.copy(gold).lerp(pale, noise(x * .03, z * .03)).lerp(dirt, bare * .7);
  out.lerp(green, Math.max((1 - smooth(16, 60, d)) * .85, smooth(.55, .8, noise(x * .015, z * .015 + 80)) * .5)).lerp(moss, c * .8);
  out.lerp(mud, 1 - smooth(11, 16, d)).lerp(bed, 1 - smooth(7, 10.5, d)).lerp(dirt, Math.max(camp * .8, trail * .6));
  if (aux) { const bank = 1 - smooth(11.5, 15.5, d); aux.push(Math.max(0, .78 - bare * .7 - bank - camp - trail * .7), bank, c * .9); }
  return out;
}

export const colliders = [];
const grid = new Map(), key = (x, z) => Math.floor(x / 10) * 1000 + Math.floor(z / 10);
export function addCollider(x, z, r) {
  const c = { x, z, r }; colliders.push(c);
  const k = key(x, z); grid.has(k) ? grid.get(k).push(c) : grid.set(k, [c]);
}
/** How far a camera boom from `p` along (dx, dz) can extend before a trunk or rock blocks it. */
export function boom(p, dx, dz, len) {
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const c of grid.get(key(p.x + i * 10, p.z + j * 10)) || []) {
    const x = c.x - p.x, z = c.z - p.z, t = x * dx + z * dz; if (t <= 0 || t > len + c.r) continue; const q = x * x + z * z - t * t, R = c.r + .22; if (q < R * R) len = Math.min(len, Math.max(.7, t - Math.sqrt(R * R - q)));
  }
  return len;
}
/** Distance along a short ray to the first trunk, rock or tent that stops a bullet, or null. */
export function blocked(o, d, len) {
  const mx = o.x + d.x * len / 2, mz = o.z + d.z * len / 2, flat = d.x * d.x + d.z * d.z; let best = null; if (flat < 1e-6) return null;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const c of grid.get(key(mx + i * 10, mz + j * 10)) || []) {
    const x = c.x - o.x, z = c.z - o.z, t = (x * d.x + z * d.z) / flat, q = x * x + z * z - t * t * flat, R = c.r * .85; if (q > R * R) continue; const u = t - Math.sqrt((R * R - q) / flat); if (u < 0 || u > len || (best !== null && u > best)) continue;
    if (o.y + d.y * u < ground(c.x, c.z) + (c.r < .8 ? 5 : c.r * 1.3)) best = u;
  } return best;
}
/** Pushes a circle out of trees and rocks. Returns true on contact. */
export function collide(p, radius) {
  let hit = false;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const c of grid.get(key(p.x + i * 10, p.z + j * 10)) || []) {
    const dx = p.x - c.x, dz = p.z - c.z, min = c.r + radius, d = Math.hypot(dx, dz);
    if (d < min && d > .001) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; hit = true; }
  }
  const r = Math.hypot(p.x, p.z);
  if (r > BOUND) { p.x *= BOUND / r; p.z *= BOUND / r; hit = true; }
  return hit;
}

export function buildWorld(scene) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [], aux = [], c = C('#fff');
  for (let i = 0; i < pos.count; i++) { pos.setY(i, H[i]); groundColor(pos.getX(i), pos.getZ(i), c, aux); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(aux, 3)); g.computeVertexNormals();
  const land = new THREE.Mesh(g, groundMaterial()); land.receiveShadow = true; scene.add(land);

  const wv = [], wu = [], wi = [], cols = 16, rows = 400;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const z = j / rows * SIZE - SIZE / 2; wv.push(riverX(z) + (i / cols - .5) * 28 * Math.hypot(1, riverSlope(z)), WATER, z); { const x = riverX(z) + (i / cols - .5) * 28 * Math.hypot(1, riverSlope(z)); wu.push(i / cols, WATER - rawHeight(x, z), shallow(x, z)); }
    if (j < rows && i < cols) { const k = j * (cols + 1) + i, l = k + cols + 1; wi.push(k, l, k + 1, k + 1, l, l + 1); }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3)); wg.setAttribute('uv2x', new THREE.Float32BufferAttribute(wu, 3)); wg.setIndex(wi);
  scene.add(new THREE.Mesh(wg, waterMaterial()));

  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMaterial()); sky.renderOrder = -2; scene.add(sky);
  scatter(scene); camp(scene); treeShade(scene);
  const grass = buildGrass(scene);
  return { sky, /** Separate blades underfoot, which slow phones go without. */ blades(on) { grass.near.visible = on; }, update(p) { viewer.value.copy(p); sky.position.set(p.x, 0, p.z); grass(p); for (const t of trees) { const far = Math.hypot(t.c.x - p.x, t.c.z - p.z) > 62; if (t.hide) t.m.visible = Math.hypot(t.c.x - p.x, t.c.z - p.z) < t.hide + t.m.boundingSphere.radius; if (t.far && far !== t.isFar) { t.isFar = far; t.m.geometry = far ? t.far : t.near; t.m.castShadow = !far; } } } };
}

const shade = [], trees = [];
function treeShade(scene) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), contactMaterial(), shade.length), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  shade.forEach(([x, z, r], i) => { o.position.set(x, ground(x, z) + .05, z); n.set(ground(x - 1, z) - ground(x + 1, z), 2, ground(x, z - 1) - ground(x, z + 1)).normalize(); o.quaternion.setFromUnitVectors(up, n); o.scale.setScalar(r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.computeBoundingSphere(); scene.add(m);
}
/** `parts` is a list of variants, each a list of [geometry, material]. */
function instanced(scene, parts, list, { cast = true, tint = .12, size = 130, hide = 0 } = {}) {
  const o = new THREE.Object3D(), buckets = new Map(), c = new THREE.Color();
  for (const s of list) { const k = `${Math.floor(s.x / size)},${Math.floor(s.z / size)},${s.v % parts.length}`; buckets.has(k) ? buckets.get(k).push(s) : buckets.set(k, [s]); }
  for (const b of buckets.values()) for (const [geo, material] of parts[b[0].v % parts.length]) {
    const m = new THREE.InstancedMesh(geo, material, b.length);
    b.forEach((s, i) => { o.position.set(s.x, ground(s.x, s.z) - .12, s.z); o.rotation.set(0, s.a, 0); o.scale.set(s.s, s.s * (s.h || 1), s.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (material.isMeshStandardMaterial) return; const h = hash(s.x, s.z); m.setColorAt(i, c.setRGB(1 + (h - .5) * tint * 2, 1 + (hash(s.z, s.x) - .5) * tint, 1 - h * tint)); });
    m.castShadow = cast; m.receiveShadow = material.isMeshStandardMaterial || false; m.computeBoundingSphere(); scene.add(m); if (geo.userData.far || hide) trees.push({ m, c: m.boundingSphere.center, near: geo, far: geo.userData.far, isFar: false, hide });
  }
}
function spots(n, ok, scale, r, blot) {
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const x = rr(-370, 370), z = rr(-370, 370);
    if (Math.hypot(x, z) < 26 || riverDist(x, z) < 15 || cover(x, z) > .05 || onRoad(x, z) || !ok(x, z)) continue;
    place(out, x, z, scale, r, blot);
  }
  return out;
}
function place(out, x, z, scale, r, blot) { const s = { x, z, a: rr(0, 6.28), s: rr(...scale), v: rnd() * 1000 | 0 }; out.push(s); if (r) addCollider(x, z, r * s.s); if (blot) shade.push([x, z, blot * s.s]); }
/** Fills every thicket with evenly spaced plants, leaving the trail open. */
function thicket(gap, scale, r, blot, clear = 0, inner = 0) {
  const out = [];
  for (const t of THICKETS) for (let x = -t.r - 6; x < t.r + 6; x += gap) for (let z = -t.r - 6; z < t.r + 6; z += gap) {
    const px = t.x + x + rr(-.38, .38) * gap, pz = t.z + z + rr(-.38, .38) * gap, c = cover(px, pz);
    if (c < .3 + inner || rnd() > c + .25 || onTrail(px, pz) || onRoad(px, pz) || riverDist(px, pz) < 15 || (clear && (onTrail(px + clear, pz) || onTrail(px - clear, pz) || onTrail(px, pz + clear) || onTrail(px, pz - clear)))) continue;
    place(out, px, pz, scale, r, blot);
  }
  return out;
}
function scatter(scene) {
  const bark = surface('bark'), rockM = surface('rock'), limb = (g, pts, col, sides = 8) => g.loft(pts, col, { sides, smooth: 3 }), white = c => c;
  const leaf = foliage(tex.leaves, { sway: .006, glow: .2 }), shrub = foliage(tex.bush, { sway: .012, glow: .2 }), frond = foliage(tex.fern, { sway: .03, glow: .15, fade: 120 });
  const tree = n => { const g = models[n].geos.near; g.userData.far = models[n].geos.far; return [[g, [barkMaterial(tex[n + 0]), barkMaterial(tex[n + 1]), leaf]]]; };
  const acacia = tree('acacia'), olive = tree('olive');
  instanced(scene, [acacia], spots(190, (x, z) => noise(x * .02 + 5, z * .02) > .42, [1.05, 2.1], .2, 2.2), { size: 60 });
  instanced(scene, [olive], spots(60, (x, z) => riverDist(x, z) < 36, [1, 1.7], .32, 2.4), { size: 60 });
  instanced(scene, [olive, olive, acacia], thicket(6.3, [1.05, 1.75], .3, 2.6, 1.2), { size: 50, tint: .2 });
  const bush = [0, 1, 2, 3].map(i => [[cards(3, 1.9, 1.9, k => [(i + k) % 4 / 4, 0, 1 / 4, 1], '#ffffff', .55), shrub]]);
  instanced(scene, bush, spots(300, () => true, [.6, 1.25], 0, 1));
  instanced(scene, bush, thicket(3.3, [.8, 1.7], 0, 1.2, .5), { size: 60, tint: .22, hide: 210 });
  instanced(scene, [[[cards(3, 1.5, 1.5, k => [k % 2 / 2, 0, .5, 1], '#ffffff', .5), frond]]], thicket(2.6, [.5, 1.05], 0, 0), { cast: false, size: 60, tint: .25, hide: 120 });

  const baobab = new Geo(), bl = new Geo();
  baobab.loft([[0, -.6, 0, 2.1], [0, .5, 0, 1.6], [0, 2.6, 0, 1.4], [0, 5.2, 0, 1.2], [0, 6.5, 0, .6]], '#a08c7a', { sides: 14, smooth: 4 });
  for (let i = 0; i < 8; i++) { const a = i * .785, x = Math.cos(a), z = Math.sin(a), e = rr(2.8, 3.8), y = rr(7.4, 8.8); limb(baobab, [[x * .4, 5.2, z * .4, .5], [x * 1.7, 6.7, z * 1.7, .25], [x * e, y, z * e, .06]], '#a08c7a', 7); bl.leaves(x * e, y + .1, z * e, 1.1, .6, 14, 1.2, '#7c8c45'); }
  const bg = bl.build(true), bu = bg.attributes.uv; for (let i = 0; i < bu.count; i++) bu.setXY(i, bu.getX(i) / 4, bu.getY(i) / 2);
  instanced(scene, [[[baobab.build(), bark], [bg, leaf]]], spots(14, (x, z) => riverDist(x, z) > 45, [.9, 1.3], 1.6, 3.4));

  const rocks = [[[models.rock.geos.near, rockMaterial()]]];
  instanced(scene, rocks, spots(100, (x, z) => noise(x * .03, z * .03 + 30) > .5, [.35, 1.3], 1.15, 1.8)); instanced(scene, rocks, thicket(15, [.4, .9], 1.15, 1.8, 1.5), { size: 70 });
  const mound = new Geo(); mound.loft([[0, -.3, 0, .9], [0, .3, 0, .62], [.05, 1, 0, .42], [.1, 1.7, 0, .28], [.12, 2.2, 0, .06]], '#b0683c', { sides: 10, smooth: 3 }); mound.loft([[.3, -.2, .3, .5], [.35, .8, .35, .24], [.35, 1.2, .35, .05]], '#b0683c', { sides: 8, smooth: 3 });
  instanced(scene, [[[mound.build(), rockM]]], spots(40, () => true, [.6, 1.2], .5, 1.2));
  const log = new Geo(); limb(log, [[-1.7, .22, 0, .2], [-.4, .24, .1, .24], [1.2, .2, 0, .19], [2, .22, -.1, .12]], '#7a6753', 9); limb(log, [[.6, .3, .1, .1], [1, .8, .4, .05]], '#7a6753', 6);
  instanced(scene, [[[log.build(), bark]]], thicket(12, [.8, 1.3], .8, 1.5, 2), { size: 70 });
  const reedM = foliage(tex.grass, { sway: .03, glow: .2 }), reeds = [];
  for (let i = 0; i < 420; i++) { const z = rr(-370, 370), d = rr(9.4, 14) * (rnd() < .5 ? -1 : 1); reeds.push({ x: riverX(z) + d * Math.hypot(1, riverSlope(z)), z, a: rr(0, 6), s: rr(1.1, 1.9), h: rr(1, 1.5), v: 0 }); }
  instanced(scene, [[[tuft('#93a34e', 1), reedM]]], reeds, { cast: false, tint: .25 });
}
/** Upright crossed cards. `tile` gives each card's [u, v, width, height] in its sheet; `base` darkens the root. */
function cards(n, w, h, tile, color, base) {
  const g = new Geo(), k = C(color);
  for (let i = 0; i < n; i++) { const a = i * Math.PI / n, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, [u0, v0, uw, vh] = tile(i), q = [[-c, 0, -s, 0, 0], [c, 0, s, 1, 0], [c, h, s, 1, 1], [-c, h, -s, 0, 1]]; for (const m of [0, 1, 2, 0, 2, 3]) { const [x, y, z, u, v] = q[m], b = base + v * (1 - base), l = Math.hypot(x * .8, 1, z * .8); g.p.push(x, y - .04, z); g.n.push(x * .8 / l, 1 / l, z * .8 / l); g.c.push(k.r * b, k.g * b, k.b * b); g.a.push(u0 + (.01 + u * .98) * uw, v0 + (.005 + v * .985) * vh, 1); } }
  return g.build(true);
}
const tuft = (color, w) => cards(3, w, w * .8, i => [i / 4, 0, .25, 1], color, .62);
/** Ridge tent of sagging canvas with poles, open flaps and guy ropes. */
function canvasTent(g, x, y, z) {
  const W = 1.75, H = 2.25, L = 2.25, wall = .5, NU = 14, NV = 9, V = (a, b, c) => new THREE.Vector3(a, b, c), base = C('#b7a67f'), low = C('#8a7049'), k = new THREE.Color();
  const sheet = (f, nu, nv, dirt) => { face(f, nu, nv, dirt); face((u, v) => f(1 - u, v), nu, nv, dirt); };
  const face = (f, nu, nv, dirt) => { // Smooth surface from f(u, v), with normals taken from its slope.
    const at = (u, v) => { const p = f(u, v), e = .01, n = f(u + e, v).sub(p).cross(f(u, v + e).sub(p)).normalize(); return { p, n, u, v }; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)]; for (const m of [0, 1, 2, 0, 2, 3]) { const { p, n, u, v } = q[m]; g.p.push(x + p.x, y + p.y, z + p.z); g.n.push(n.x, n.y, n.z); k.copy(base).lerp(low, Math.max(0, dirt(v)) * (.7 + .3 * noise(u * 9 + x, v * 5))); g.c.push(k.r, k.g, k.b); g.a.push(u * 4, v * 2, 1); } }
  };
  for (const s of [1, -1]) sheet((u, v) => { const a = s > 0 ? u : 1 - u, l = (a * 2 - 1) * L, r = Math.min(1, v / .78), d = Math.max(0, (v - .78) / .22), dip = .1 * (1 - (a * 2 - 1) ** 2) * (1 - r), sag = .15 * Math.sin(r * Math.PI) * (.75 + .25 * Math.cos(l * 3)), fold = .018 * Math.sin(l * 9 + v * 4) * r; return V(s * (W * r - sag * .75 + fold + d * .06), H - dip - (H - wall) * r - sag * .6 - d * wall, l); }, NU, NV, v => (v - .55) * 1.6);
  for (const e of [1, -1]) for (const s of [1, -1]) { const open = e > 0 ? .62 : 0; sheet((u, v) => { const a = s * e > 0 ? u : 1 - u, h = (H - .03) * (1 - v), half = Math.min(W, (H - h) / (H - wall) * W), inner = open * half * v; return V(s * lerp(inner, half * .985, a), h, e * (L - .03) - e * .12 * Math.sin(a * 5 + v * 2) * v - e * open * .3 * (1 - a) * v); }, 5, 8, v => (v - .7) * 2); }
  const rope = (a, b) => g.loft([[...a, .012], [...b, .012]].map(q => [x + q[0], y + q[1], z + q[2], q[3]]), '#d9cba6', { sides: 5, smooth: 1 }), pole = (a, b, r) => g.loft([[x + a[0], y + a[1], z + a[2], r], [x + b[0], y + b[1], z + b[2], r]], '#6b4d30', { sides: 7, smooth: 1 });
  for (const e of [1, -1]) { pole([0, -.1, e * (L - .02)], [0, H + .16, e * (L - .02)], .032); rope([0, H + .05, e * L], [0, .02, e * (L + 1.9)]); for (const s of [1, -1]) { rope([s * W, wall, e * L], [s * (W + 1.1), .02, e * (L + .5)]); pole([s * (W + 1.08), -.1, e * (L + .5)], [s * (W + 1.16), .16, e * (L + .52)], .018); } }
}
function camp(scene) {
  const g = new Geo({ round: .05 }), y = ground(-9, 6);
  for (const [x, z] of [[-10, 9], [-14, 3]]) { canvasTent(g, x, y, z); addCollider(x, z, 2); }
  for (let i = 0; i < 8; i++) { const a = i * .785; g.box(-6.5 + Math.cos(a) * .8, y + .1, 4 + Math.sin(a) * .8, .35, .3, .35, '#7c6d60', .7, .7); }
  g.box(-6.5, y + .15, 4, 1.1, .16, .16, '#4a3222'); g.box(-6.5, y + .25, 4, .16, .16, 1.1, '#4a3222');
  g.box(-8, y + .3, .5, 1, .6, .6, '#7a5b36'); g.box(-7.6, y + .3, -.6, .6, .6, .6, '#556040');
  shade.push([-10, 9, 3.4], [-14, 3, 3.4], [-6.5, 4, 1.5]); scene.add(mesh(g, surface('cloth')));
}
/** Instances that follow the player on a wrapping grid, so only newly exposed cells are rebuilt. */
function carpet(scene, geo, material, S, STEP, put, tilt = false) {
  const m = new THREE.InstancedMesh(geo, material, S * S), o = new THREE.Object3D(), c = new THREE.Color(), seen = new Int32Array(S * S * 2).fill(1e9); let lx = 1e9, lz = 1e9; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; scene.add(m); const nrm = new THREE.Vector3(), lean = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  return Object.assign(q => {
    if (Math.hypot(q.x - lx, q.z - lz) < STEP * 1.5) return; lx = q.x; lz = q.z; const ci = Math.round(q.x / STEP), cj = Math.round(q.z / STEP);
    for (let i = -S / 2; i < S / 2; i++) for (let j = -S / 2; j < S / 2; j++) {
      const a = ci + i, b = cj + j, k = (((a % S) + S) % S) * S + (((b % S) + S) % S); if (seen[k * 2] === a && seen[k * 2 + 1] === b) continue; seen[k * 2] = a; seen[k * 2 + 1] = b;
      const h1 = hash(a, b), h2 = hash(b + 50, a), x = (a + h1) * STEP, z = (b + h2) * STEP; c.set('#fff'); o.rotation.set(0, h1 * 20, 0); put(o, c, x, z, h1, h2); if (tilt) { nrm.set(ground(x - .6, z) - ground(x + .6, z), 1.2, ground(x, z - .6) - ground(x, z + .6)).normalize(); o.quaternion.premultiply(lean.setFromUnitVectors(UP, nrm)); } o.position.set(x, ground(x, z) + (o.position.y || 0), z); o.updateMatrix(); o.position.y = 0; m.setMatrixAt(k, o.matrix); m.setColorAt(k, c);
    }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }, { mesh: m });
}
/** How thickly grass grows, 0 to 1, in broad natural patches. */
function sward(x, z) {
  const d = riverDist(x, z), camp = Math.hypot(x, z); if (d < 12.5 || camp < 11) return 0; const w = cover(x, z); if ((w > .1 && onTrail(x, z)) || (d < 48 && onRoad(x, z) && Math.abs(alongFord(fordAt(x, z), x, z)) < 5)) return 0;
  const bare = smooth(.62, .8, noise(x * .021 + 40, z * .021)) * (1 - w), n = noise(x * .06, z * .06 + 9) * .65 + noise(x * .19 + 3, z * .19) * .35; return smooth(.2, .55, n) * (1 - bare * .85) * (1 - w * .55) * smooth(11, 17, camp) * smooth(12, 17, d);
}
const lushness = (x, z) => Math.min(1, Math.max((1 - smooth(14, 52, riverDist(x, z))) * .85, smooth(.55, .8, noise(x * .015, z * .015 + 80)) * .5, cover(x, z) * .8)), straw = C('#f4ecdc'), sap = C('#b3bd86');
function buildGrass(scene) {
  // Separate curved blades underfoot.
  const blade = new Geo(), dark = C('#77683f'), tip = C('#dccb9c'), k = new THREE.Color();
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = .06 + .34 * Math.sqrt((i + .5) / 9), x = Math.cos(a) * r, z = Math.sin(a) * r, h = rr(.14, .42), b = rr(.05, .28), t = a + rr(-1, 1), dx = Math.cos(t), dz = Math.sin(t), w = rr(.009, .016), at = u => [x + dx * b * u * u, h * u * (1 - .15 * u), z + dz * b * u * u, w * (1 - u) + .001, u], v = [at(0), at(.55), at(1)];
    for (let j = 0; j < 2; j++) { const [p, q] = [v[j], v[j + 1]], c4 = [[p, -1], [p, 1], [q, 1], [q, -1]]; for (const n of j < 1 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { const [e, s] = c4[n]; blade.p.push(e[0] - dz * e[3] * s, e[1], e[2] + dx * e[3] * s); const l = Math.hypot(dx * .35, 1); blade.n.push(dx * .35 / l, 1 / l, dz * .35 / l); k.copy(dark).lerp(tip, Math.min(1, e[4] * 1.15)); blade.c.push(k.r, k.g, k.b); blade.a.push(0, 0, 1); } }
  }
  const near = carpet(scene, blade.build(true), foliage(null, { sway: .12, fade: 17, glow: .16, thin: .2, part: true }), 68, .5, (o, c, x, z, h1, h2) => { const g = sward(x, z), s = g < .08 || h2 > g * 1.5 + .12 ? 0 : .65 + h1 * .55 + g * .35; o.scale.set(s, s * (.7 + h2 * .7), s); c.copy(straw).lerp(sap, lushness(x, z) * (.7 + h2 * .3)).multiplyScalar(.8 + h1 * .5); });
  // Wide overlapping strips make a continuous field further out.
  const strip = cards(3, 2.5, 1.12, i => [i / 4, 0, .25, 1], '#ffffff', .9), far = carpet(scene, strip, foliage(tex.field, { sway: .07, fade: 72, glow: .14, thin: .5, part: true }), 104, 1.38, (o, c, x, z, h1, h2) => { const g = sward(x, z), s = g < .12 || h2 > g * 1.9 ? 0 : .62 + g * .5 + h1 * .25; o.position.y = -.09; o.scale.set(s, s * (.36 + h2 * h2 * .55 + g * .12), s); c.copy(straw).lerp(sap, lushness(x, z)).multiplyScalar(.95 + h1 * .3); }, true);
  // Pebbles and clods.
  const pebble = new THREE.IcosahedronGeometry(1, 1), pp = pebble.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), k = .75 + noise(x * 1.7 + 5, y * 1.7 + z * 2.1 + 7) * .5; pp.setXYZ(i, x * k, y * k * .62, z * k * .85); } pebble.computeVertexNormals();
  const stone = carpet(scene, pebble, rockMaterial(), 30, 1.9, (o, c, x, z, h1, h2) => { const s = h2 < .45 || riverDist(x, z) < 6 ? 0 : .025 + h1 * h1 * .1; o.position.y = -s * .25; o.rotation.set(h1 * 9, h2 * 9, 0); o.scale.setScalar(s); c.set('#e8c49a').multiplyScalar(.7 + h1 * .5); });
  return Object.assign(q => { if (near.mesh.visible) near(q); far(q); stone(q); }, { near: near.mesh });
}
