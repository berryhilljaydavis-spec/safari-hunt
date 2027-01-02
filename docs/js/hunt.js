// Ballistics, wind and scent, tracks and blood, and the birds that find a carcass.
import * as THREE from '../lib/three.module.min.js';
import { ground, riverX, riverDist, cover, WATER, lerp, blocked } from './world.js?v=6';
import { CALIBERS } from './career.js?v=6';
import { viewer } from './materials.js?v=6';
import { Geo } from './geo.js?v=6';

const V = THREE.Vector3, G = 9.81 * 2.2, tmp = new V(), dir = new V(), N = 760;
export const wind = { a: 1.1, v: 3, aim: 1.1, want: 3, t: 20, x: 0, z: 0, turned: false };
/** Wind drifts slowly and now and then swings round. */
export function blow(dt) {
  wind.turned = false; if ((wind.t -= dt) < 0) { wind.t = 50 + Math.random() * 70; const was = wind.aim; wind.aim += (Math.random() - .5) * 2.2; wind.want = 1 + Math.random() * 7; wind.turned = Math.abs(wind.aim - was) > .7; }
  wind.a = lerp(wind.a, wind.aim, Math.min(1, dt * .12)); wind.v = lerp(wind.v, wind.want, Math.min(1, dt * .1)); wind.x = Math.sin(wind.a) * wind.v; wind.z = Math.cos(wind.a) * wind.v;
}

/** Moves a bullet along: gravity pulls it down and a side wind pushes it. */
function fly(b, dt) { const k = Math.exp(-b.drag * dt); b.v.multiplyScalar(k); b.v.y -= G * dt; b.v.x += (wind.x * b.drift) * b.drag * 1.6 * dt; b.v.z += wind.z * b.drift * b.drag * 1.6 * dt; b.was.copy(b.p); b.p.addScaledVector(b.v, dt); b.t += dt; b.gone += b.v.length() * dt; }
/** Angle to raise the barrel so a shot crosses the line of sight at the zero distance. */
export const holdUp = (v, zero) => { const t = zero / v * 1.04; return G * t / (2 * v); };
export function makeBullet(o, d, cal, zero, extra) {
  const C = CALIBERS[cal], v = d.clone(), up = holdUp(C.v, zero), flat = Math.hypot(v.x, v.z) || 1; v.y += up * flat; v.normalize().multiplyScalar(C.v);
  return { p: o.clone(), was: o.clone(), v, t: 0, gone: 0, drag: .42, drift: C.drift, ...extra };
}
/** Finds what one leg of the flight runs into: a target, the ground or nothing. */
function leg(b, cast) {
  dir.subVectors(b.p, b.was); const len = dir.length(); dir.divideScalar(len || 1); const hit = cast(b.was, dir, len, b.skip); let land = null;
  for (let t = 0; t <= len; t += 1.2) { tmp.copy(b.was).addScaledVector(dir, t); if (tmp.y < ground(tmp.x, tmp.z)) { land = t; break; } } { const w = blocked(b.was, dir, len); if (w !== null && (land === null || w < land)) land = w; } if (land !== null && (!hit || land < hit.t)) { tmp.copy(b.was).addScaledVector(dir, land); return { land: tmp.clone(), dir: dir.clone() }; }
  return hit ? { ...hit, o: b.was.clone(), dir: dir.clone(), at: b.was.clone().addScaledVector(dir, hit.t) } : null;
}
/** Advances a live bullet. Returns what it hit, or null while it is still flying. */
export function advance(b, dt, cast) { const n = Math.max(1, Math.ceil(dt / .012)); for (let i = 0; i < n; i++) { fly(b, dt / n); const h = leg(b, cast); if (h) return h; } return null; }
/** Runs a copy of the shot to its end at once. Used by the bullet-cam and the drop marker. */
export function foresee(b, cast, range, path) {
  const c = { ...b, p: b.p.clone(), was: b.was.clone(), v: b.v.clone() }; for (let i = 0; i < 700 && c.gone < range; i++) { fly(c, 1 / 120); path?.push(c.p.clone()); const h = leg(c, cast); if (h) { if (path) path[path.length - 1] = (h.at || h.land).clone(); return { ...h, dist: c.gone, time: c.t }; } } return null;
}
/** Where a shot would be, relative to the line of sight, after `dist` metres. */
export function dropAt(b, sight, dist) { const c = { ...b, p: b.p.clone(), was: b.was.clone(), v: b.v.clone() }, from = b.p.clone(); while (c.gone < dist && c.t < 2) fly(c, 1 / 240); return c.p.sub(from).addScaledVector(sight, -dist); }

const TRACK = { hoof: 0, paw: 1, round: 2, blood: 3 };
function signSheet() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; const el = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  el(25, 32, 8, 18, .12); el(39, 32, 8, 18, -.12); el(96, 40, 13, 11); for (const [x, y] of [[80, 26], [90, 17], [102, 17], [112, 26]]) el(x, y, 5, 7); el(160, 32, 22, 24); g.globalCompositeOperation = 'destination-out'; el(160, 34, 13, 14); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .5; el(160, 34, 13, 14); g.globalAlpha = 1;
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = r() * r() * 26; el(224 + Math.cos(a) * d, 32 + Math.sin(a) * d, 2 + r() * 7 * (1 - d / 30), 2 + r() * 6 * (1 - d / 30)); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
export function createSigns(scene, clock) {
  const geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), info = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), pos = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv); geo.setAttribute('iPos', pos); geo.setAttribute('iInfo', info); geo.instanceCount = N;
  const nor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); geo.setAttribute('iNor', nor);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { tS: { value: signSheet() }, uClock: { value: 0 }, uSense: { value: 0 }, uP: viewer, uLight: { value: 1 } },
    vertexShader: `attribute vec4 iPos, iInfo; attribute vec3 iNor; varying vec2 u; varying vec3 k; uniform float uClock, uSense; uniform vec3 uP; void main(){ float age=(uClock-iInfo.x)/iInfo.y, kind=iInfo.z, s=iInfo.w, c=cos(iPos.w), n=sin(iPos.w); float near=1.-smoothstep(38.,46.,distance(iPos.xz,uP.xz)); k=vec3(iInfo.y>0.?clamp(1.-age,0.,1.):0.,kind,near);
      vec3 p=position*s*(1.+uSense*near*.5); p=vec3(p.x*c+p.z*n,0.,p.z*c-p.x*n); p.y=-(p.x*iNor.x+p.z*iNor.z)/max(.3,iNor.y)+.03; u=vec2((uv.x*.96+.02+kind)*.25,uv.y); k.x*=age<0.?0.:1.; gl_Position=projectionMatrix*viewMatrix*vec4(iPos.xyz+p,1.); if(k.x<=0.||distance(iPos.xz,uP.xz)>90.) gl_Position=vec4(2.,2.,2.,1.); u.y=clamp(u.y,.02,.98); }`,
    fragmentShader: `uniform sampler2D tS; uniform float uSense, uLight; varying vec2 u; varying vec3 k; void main(){ float blood=step(2.5,k.y); float a=texture2D(tS,u).a*smoothstep(0.,.25,k.x); if(a<.03) discard; vec3 c=mix(vec3(.055,.035,.02),mix(vec3(.05,.006,.004),vec3(.2,.012,.008),k.x),blood)*uLight; float g=uSense*k.z; c=mix(c,mix(vec3(1.,.72,.2),vec3(1.,.13,.06),blood)*2.4,g*.85); gl_FragColor=vec4(c,a*mix(mix(.42,.85,blood),1.,g));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh); const list = Array.from({ length: N }, () => null); let next = 0, sense = 0;
  return {
    list, mat,
    /** Leaves a mark. size in metres, life in seconds. `back` ages it on arrival. */
    put(x, z, yaw, kind, size, life, a, back = 0) {
      const i = next; next = (next + 1) % N; const y = ground(x, z); if (y < WATER + .02) return; pos.setXYZW(i, x, y, z, yaw); nor.setXYZ(i, ground(x - .3, z) - ground(x + .3, z), .6, ground(x, z - .3) - ground(x, z + .3)); tmp.fromBufferAttribute(nor, i).normalize(); nor.setXYZ(i, tmp.x, tmp.y, tmp.z); info.setXYZW(i, clock() - back, life, TRACK[kind], size); pos.needsUpdate = nor.needsUpdate = info.needsUpdate = true; list[i] = { x, z, yaw, kind, animal: a, born: clock() - back, life };
    },
    clear() { for (let i = 0; i < N; i++) { info.setXYZW(i, 0, 0, 0, 0); list[i] = null; } info.needsUpdate = true; },
    near(p, r, want = () => true) { let best = null, m = r; for (const s of list) { if (!s || clock() - s.born > s.life || !want(s)) continue; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < m) { m = d; best = s; } } return best && { ...best, d: m }; },
    pulse() { sense = 6; }, get sensing() { return sense > 0; },
    update(dt, light) { sense = Math.max(0, sense - dt); mat.uniforms.uClock.value = clock(); mat.uniforms.uSense.value = Math.min(1, sense, (6 - sense) * 3) * (sense > 0 ? 1 : 0); mat.uniforms.uLight.value = light; }
  };
}

/** Vultures wheel over the freshest carcasses. */
export function createVultures(scene) {
  const g = new Geo(), dark = '#2b2420'; g.loft([[0, 0, -.5, .03], [0, .02, -.2, .12], [0, .03, .15, .13], [0, .05, .36, .05], [0, .03, .5, .03]], dark, { sides: 7, smooth: 2 }); g.tri(new V(-.16, 0, -.75), new V(.16, 0, -.75), new V(0, .02, -.25), '#3a302a');
  const wing = s => { const w = new Geo(), q = (a, b, c, d, k) => { w.quad(a, b, c, d, k); }; q(new V(0, 0, .2), new V(s * .6, .05, .24), new V(s * .6, .03, -.24), new V(0, 0, -.22), '#3b302a'); q(new V(s * .6, .05, .24), new V(s * 1.25, .03, .1), new V(s * 1.2, .02, -.3), new V(s * .6, .03, -.24), '#1f1a17'); return w; };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), gb = g.build(), wl = wing(1).build(), wr = wing(-1).build(), birds = Array.from({ length: 7 }, (_, i) => { const r = new THREE.Group(), L = new THREE.Mesh(wl, mat), R = new THREE.Mesh(wr, mat); r.add(new THREE.Mesh(gb, mat), L, R); r.visible = false; r.scale.setScalar(1.25); scene.add(r); return { r, L, R, a: i * 2.1, h: 15 + i * 2.6, d: 7 + i * 2.2 }; });
  let t = 0; return { update(dt, bodies) {
    t += dt; birds.forEach((b, i) => { const at = bodies[i % Math.max(1, Math.min(2, bodies.length))]; if (!at || (bodies.length === 1 && i > 4)) { b.r.visible = false; return; } b.r.visible = true; b.a += dt * 7 / b.d * .8; const y = ground(at.p.x, at.p.z) + b.h + Math.sin(t * .3 + i) * 2 + Math.max(0, 40 - at.dead * 2), flap = Math.sin(t * 6 + i * 2) * Math.max(0, Math.sin(t * .5 + i * 1.7) - .3) * .8; b.r.position.set(at.p.x + Math.cos(b.a) * b.d, y, at.p.z + Math.sin(b.a) * b.d); b.r.rotation.set(0, -b.a, .38, 'YXZ'); b.L.rotation.z = .16 + flap; b.R.rotation.z = -.16 - flap; });
  } };
}

/**
 * How easily animals notice the hunter. stance: 0 standing, 1 crouched, 2 lying. Returns seen and loud, each around 1 for a standing walk in daylight.
 */
export function presence(man, stance, night, prog) {
  const grass = Math.min(1, cover(man.p.x, man.p.z) * 1.4), hid = [1, .58, .32][stance], v = man.speed, seen = hid * (v < .3 ? .82 : v > 4.5 ? 1.35 : 1.02) * (1 - grass * .45) * lerp(1, .5, night), loud = (v < .3 ? 0 : v > 4.5 ? 30 : v > 2.4 ? 15 : 8) * [1, .6, .5][stance] * (1 - .12 * prog.rank('quiet')) * (riverDist(man.p.x, man.p.z) < 9 ? 1.4 : 1); return { seen, loud };
}
/** True when the hunter's scent reaches an animal. (dx, dz) points from the animal to the hunter. */
export function smells(a, dx, dz, d, mult) { const reach = a.spec.nose * mult * Math.min(1.15, .55 + wind.v * .1); if (d > reach || d < .1) return false; const v = wind.v || 1; return -(dx * wind.x + dz * wind.z) / (d * v) > .8; }
export const HEAD = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'];
/** Compass name for a yaw. North is +Z on the map and east is -X on screen. */
export const heading = yaw => HEAD[((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8];
