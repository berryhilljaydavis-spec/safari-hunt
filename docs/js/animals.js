import * as THREE from '../lib/three.module.min.js';
import { rr } from './geo.js?v=5';
import { ground, riverDist, riverX, riverBar, fordAt, alongFord, collide, WATER, BOUND, lerp } from './world.js?v=5';
import { SPECIES, HERDS } from './species.js?v=5';
import { models, skinned } from './assets.js?v=5';
import { sfx } from './audio.js?v=5';

const tmp = new THREE.Vector3(), turn = (a, b, m) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-m, Math.min(m, d)); };
export { turn };

/** How far each grazer lowers its head to feed. */
const GRAZE = { giraffe: .35, zebra: .95, impala: 1, kudu: .7, wildebeest: .45, buffalo: .1, elephant: .12, rhino: .3, hippo: .3, warthog: .35, ostrich: 1.2, cheetah: .1 };
class Animal {
  constructor(kind, herd, i, scene) {
    this.kind = kind; this.spec = SPECIES[kind]; this.herd = herd; this.i = i;
    const m = this.model = models[kind === 'lion' && i > 0 ? 'lioness' : kind];
    this.scale = rr(.92, 1.08) * (['elephant', 'zebra', 'giraffe'].includes(kind) && i > 2 && i % 3 === 0 ? .65 : 1);
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.tilt.scale.setScalar(this.scale);
    const { mesh, bones } = skinned(m); this.mesh = mesh; this.near = true; this.tilt.add(mesh); this.bones = bones; this.head = bones[9]; this.tail = bones[10]; this.legs = [1, 2, 3, 4].map(i => bones[i]); this.shins = [5, 6, 7, 8].map(i => bones[i]);
    this.radius = m.width; this.length = m.length;
    this.root.traverse(o => { o.userData.animal = this; }); scene.add(this.root);
    this.p = this.root.position; this.place();
  }
  place() {
    const h = this.herd, a = rr(0, 6.28), r = Math.sqrt(rr(0, 1)) * h.r;
    this.p.set(h.x + Math.cos(a) * r, 0, h.z + Math.sin(a) * r);
    if (this.kind === 'crocodile') { this.p.z = h.z + (h.ford ? (h.list ? h.list.indexOf(this) : this.i) / (h.n - 1) * 16 - 8 : 0); this.p.x = riverX(this.p.z) + rr(-5, 5); }
    collide(this.p, .5);
    this.yaw = rr(0, 6.28); this.hp = this.spec.hp; this.state = 'idle'; this.t = rr(0, 5); this.speed = 0; this.phase = rr(0, 6); this.graze = 0; this.dead = 0; this.cool = 0; this.lunge = 0; this.goal = null; this.pitch = 0; this.anger = 0; this.lost = 0;
    this.tilt.rotation.set(0, 0, 0); this.tilt.position.y = 0; this.root.visible = true; this.y = null;
  }
  detail(near) { if (near !== this.near) { this.near = near; this.mesh.geometry = this.model.geos[near ? 'near' : 'far']; } }
  set(s, t = 0) { this.state = s; this.t = t; }
  provoke() { if (this.spec.dmg) { this.anger = 14; if (this.state !== 'attack') this.set('attack'); this.lost = 0; } }

  update(dt, g) {
    const s = this.spec, p = this.p, foe = g.focus, dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz);
    this.root.visible = d < (g.zoom > 2 ? 440 : 260); this.mesh.castShadow = d < 45; this.detail(d < (this.near ? 30 : 27) * Math.max(1, g.zoom));
    if (this.dead) {
      this.dead += dt; const k = Math.min(1, this.dead / .55);
      this.tilt.rotation.z = 1.5 * k * k * this.fall; this.tilt.position.y = this.radius * .9 * this.scale * k;
      if (this.kind === 'crocodile') { this.tilt.rotation.z = 3 * k * this.fall; this.tilt.position.y = .55 * k; }
      if (this.dead > 22) this.tilt.position.y -= (this.dead - 22) * .5;
      if (this.dead > 25) this.root.visible = false;
      if (this.dead > 40 && !this.herd.ford && Math.hypot(this.herd.x - foe.x, this.herd.z - foe.z) > 130) this.place();
      return;
    }
    // Far animals stay dormant.
    if (d > 230 && this.state === 'idle') return;
    this.cool -= dt; this.t -= dt; this.lunge = Math.max(0, this.lunge - dt * 3); this.anger = Math.max(0, this.anger - dt);
    const croc = this.kind === 'crocodile', rd = croc ? riverDist(p.x, p.z) : 99, onFoot = !g.driving;
    let want = 0, dir = this.yaw, tr = 3;

    if (this.state === 'attack') {
      const off = croc && (rd > 24 || riverDist(foe.x, foe.z) > 27);
      this.lost = d > 65 || (g.driving && !s.ram) ? this.lost + dt : 0;
      if (off || this.lost > 4 || g.over || (g.driving && croc)) { this.set('return', 2.5); this.anger = 0; }
      else {
        // Pack members spread out around the target before closing in.
        const spread = d > 7 && this.herd.list.length > 1 ? Math.sin(this.herd.list.indexOf(this) * 2.4) * Math.min(.6, d * .025) : 0;
        dir = Math.atan2(dx, dz) + spread; want = s.run; tr = 6;
        const reach = s.reach * (this.scale * .5 + .5) + (g.driving ? 1.3 : 0);
        if (d < reach) {
          want = g.driving ? 0 : 1.5;
          if (this.cool <= 0) { this.cool = s.ram ? 1.7 : 1.15; this.lunge = 1; if (onFoot) g.hurt(s.dmg, this); else if (s.ram) g.ramTruck(s.ram, this); }
        } else if (this.cool > (s.ram ? .9 : .7)) want *= .3;
      }
    } else if (this.state === 'warn') {
      dir = Math.atan2(dx, dz); tr = 4;
      if (d > this.range() * 2) this.set('idle', 2);
    } else if (this.state === 'flee') {
      want = s.run; tr = 4.5; dir = Math.atan2(-dx, -dz) + this.jit;
      if (Math.hypot(p.x, p.z) > BOUND - 25) dir = Math.atan2(-p.x, -p.z);
      if (this.t < 0 && d > 60) this.set('idle', 1);
    } else {
      if (!this.goal && this.t < 0) {
        if (Math.random() < .55 || this.state === 'return') {
          const h = this.herd, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * h.r;
          this.goal = { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r };
          if (croc) { this.goal.z = p.z + (h.z - p.z) * .5 + (Math.random() - .5) * 24; this.goal.x = riverX(this.goal.z) + (Math.random() - .5) * 8; }
        } else this.t = 2 + Math.random() * 6;
      }
      if (croc && onFoot && d < 40 && riverDist(foe.x, foe.z) < 30 && !g.over) {
        // Drift towards prey standing near the bank.
        const z = foe.z, side = Math.sign(foe.x - riverX(z)); this.goal = { x: riverX(z) + side * 6, z };
      }
      if (this.goal) {
        const gx = this.goal.x - p.x, gz = this.goal.z - p.z, gd = Math.hypot(gx, gz);
        want = gd > 40 ? s.run * .5 : croc && d < 40 ? 2.4 : s.walk; dir = Math.atan2(gx, gz);
        if (gd < 1.5) { this.goal = null; this.t = 2 + Math.random() * 7; if (this.state === 'return') this.state = 'idle'; want = 0; }
      }
    }

    // Reactions to the hunter and the truck
    if (this.state !== 'attack' && this.state !== 'flee' && !g.over) {
      const r = this.range();
      if (s.fear) { if (d < (g.driving ? s.fear * (.6 + Math.min(1, g.speed / 12) * .6) : g.crouch ? s.fear * .6 : s.fear)) this.herd.flee(); }
      else if (onFoot && (this.state !== 'return' || this.t < -1)) {
        if (d < r && (!croc || riverDist(foe.x, foe.z) < 21)) { this.herd.attack(g); }
        else if (!croc && d < r * 1.7 && this.state === 'idle' && !s.stalk) { this.set('warn'); this.goal = null; g.warn(this); }
      } else if (s.ram && g.driving && d < s.charge * .55) this.herd.attack(g, this);
    }

    this.yaw = turn(this.yaw, dir, tr * dt * (want > 0 || this.state === 'warn' ? 1 : 0));
    this.speed += Math.max(-14 * dt, Math.min(12 * dt, want - this.speed));
    let nx = Math.sin(this.yaw) * this.speed, nz = Math.cos(this.yaw) * this.speed;
    for (const o of this.herd.list) if (o !== this && !o.dead) {
      const ox = p.x - o.p.x, oz = p.z - o.p.z, q = ox * ox + oz * oz, min = (this.radius + o.model.radius) * 1.25;
      if (q < min * min && q > .0001) { const l = Math.sqrt(q), f = (min - l) * 2.5; nx += ox / l * f; nz += oz / l * f; }
    }
    p.x += nx * dt; p.z += nz * dt;
    // Keep bodies from passing through the hunter.
    const gap = this.model.length * .36 * this.scale + .3;
    if (onFoot && !g.over && d < gap && d > .01) { p.x -= dx / d * (gap - d); p.z -= dz / d * (gap - d); }
    if (this.speed > .1) {
      collide(p, this.radius * .6);
      if (croc) { const f = fordAt(p.x, p.z), a = alongFord(f, p.x, p.z), mine = this.herd.ford === f; if (mine ? Math.abs(a) > 13 : !this.herd.ford && Math.abs(a) < 17 && rd < 24 && Math.hypot(p.x - f.x, p.z - f.z) < 40) p.z += (mine ? -1 : 1) * Math.sign(a) * 3 * dt; }
      else if (this.kind !== 'hippo') riverBar(p);
    }

    const L = this.model.length * .35, sx = Math.sin(this.yaw) * L, sz = Math.cos(this.yaw) * L, gy = ground(p.x, p.z), swim = this.kind === 'hippo' ? WATER - .95 : croc ? WATER - (d < 40 && this.state !== 'attack' ? .4 : .3) : -99;
    const y = Math.max(gy, swim); this.y = this.y === null ? y : lerp(this.y, y, Math.min(1, dt * 10)); p.y = this.y;
    const slope = y > gy + .01 ? 0 : Math.atan2(ground(p.x + sx, p.z + sz) - ground(p.x - sx, p.z - sz), 2 * L);
    this.pitch = lerp(this.pitch, slope, Math.min(1, dt * 6));
    this.root.rotation.y = this.yaw; this.tilt.rotation.x = -this.pitch - this.lunge * .22;
    this.animate(dt, croc);
  }
  range() { return this.spec.aggro || this.spec.charge || 0; }
  animate(dt, croc) {
    const v = this.speed, m = this.model, leg = m.joints[1][1] * this.scale, run = v > this.spec.walk * 2.4, T = performance.now() * .001 + this.fallSeed();
    this.phase += dt * (run ? 5 + v * .75 / Math.sqrt(leg) : v * 2.3 / Math.max(leg, .35));
    const f = this.phase; this.gait = lerp(this.gait || 0, v < .1 ? 0 : run ? .72 : .4, Math.min(1, dt * 6));
    const amp = this.gait, pose = (i, q, back) => {
      // Stride around vertical while moving, and settle into the sculpted stance at rest.
      const s = Math.sin(q), up = Math.max(0, Math.cos(q)), k = Math.min(1, amp * 3); this.legs[i].rotation.x = s * amp * -1 - m.rest[i] * k; this.shins[i].rotation.x = up * amp * (back ? 1.15 : 1.35);
    };
    if (croc) { const w = Math.min(1, v * .5); this.root.rotation.y += Math.sin(f) * .07 * w; this.tail.rotation.y = Math.sin(f - 1.2) * (.12 + .3 * w) + Math.sin(T * .7) * .05; this.head.rotation.y = -Math.sin(f) * .12 * w; this.head.rotation.x = this.state === 'attack' ? -.12 - this.lunge * .3 : 0; return; }
    if (m.biped) { pose(0, f, false); pose(1, f + Math.PI, false); }
    else if (run) { pose(0, f, false); pose(1, f + .5, false); pose(2, f + 2.7, true); pose(3, f + 3.2, true); }
    else { pose(0, f, false); pose(1, f + Math.PI, false); pose(2, f + Math.PI * 1.35, true); pose(3, f + Math.PI * .35, true); }
    this.tilt.position.y = run ? Math.abs(Math.sin(f)) * .1 * leg : Math.sin(f * 2) * .008 * leg * Math.min(1, amp * 3);
    if (run) this.tilt.rotation.x += Math.sin(f + 1.2) * .05;
    this.tail.rotation.x = run ? .35 : 0; this.tail.rotation.y = Math.sin(T * 1.7) * .25 * (Math.sin(T * .37) > 0 ? 1 : .2);
    const eat = v < .15 && !this.goal && this.state === 'idle' && !this.spec.aggro ? 1 : 0; this.graze = lerp(this.graze, eat, Math.min(1, dt * 2));
    if (this.kind === 'baboon') {
      // Resting baboons sit upright.
      const k = this.graze; this.tilt.rotation.x -= k * .7; this.tilt.position.y -= k * .1; this.legs[2].rotation.x = this.legs[3].rotation.x = -k * .8 + this.legs[2].rotation.x * (1 - k); this.legs[0].rotation.x += k * .65; this.legs[1].rotation.x += k * .65; this.head.rotation.x = k * .5; this.head.rotation.y = k * Math.sin(T * .8) * .8; return;
    }
    this.head.rotation.x = this.graze * (GRAZE[this.kind] ?? .5) + Math.sin(f * (run ? 1 : .5)) * .05 * Math.min(1, v) + Math.sin(T * 1.1) * .015 + (this.state === 'attack' ? .1 - this.lunge * .4 : 0);
    if (!eat && v < .1) this.head.rotation.y = Math.sin(T * .6) * .35; else this.head.rotation.y *= .9;
  }
  fallSeed() { return this.scale * 90; }

  /** Ray test. Returns { t, head } or null. */
  hit(o, d, pad) {
    if (this.dead || !this.root.visible) return null;
    const [y, z, half, br] = this.model.body, S = this.scale, sk = this.model.skull, nk = this.model.joints[9]; let best = null;
    const ball = (c, r, head) => {
      const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0) return;
      const q = x * x + y * y + z * z - t * t, R = r + pad * Math.min(1, t / 40) ;
      if (q < R * R && (!best || (head && !best.head) || (head === best.head && t < best.t))) best = { t: t - Math.sqrt(Math.max(0, r * r - q)), head };
    };
    this.root.updateMatrixWorld(true);
    for (let i = -2; i <= 2; i++) ball(tmp.set(0, y, z + half * i / 2).applyMatrix4(this.tilt.matrixWorld), br * .95 * S, false);
    if (this.model.joints[1][1] > .55) for (const q of [half, -half]) ball(tmp.set(0, y * .45, z + q).applyMatrix4(this.tilt.matrixWorld), br * .55 * S, false);
    if (this.kind === 'giraffe') for (let i = 1; i < 5; i++) ball(tmp.set(0, (sk[1] - nk[1]) * i / 5, (sk[2] - nk[2]) * i / 5).applyMatrix4(this.head.matrixWorld), .25 * S, false);
    ball(tmp.set(0, sk[1] - nk[1], sk[2] - nk[2]).applyMatrix4(this.head.matrixWorld), this.model.skullR * S, true);
    return best;
  }
  damage(n) {
    this.hp -= n; if (this.hp > 0) return false;
    this.dead = .001; this.fall = Math.random() < .5 ? 1 : -1; return true;
  }
}

class Herd {
  constructor([kind, n, x, z, r, ford], scene) {
    this.kind = kind; this.n = n; this.ford = ford; this.x = x === 'r' ? riverX(z) : x; this.z = z; this.r = r;
    this.list = Array.from({ length: n }, (_, i) => new Animal(kind, this, i, scene));
  }
  flee(t = 7) { if (this.kind === 'baboon' && this.list.some(a => !a.dead && a.state !== 'flee')) sfx.call('baboon', this.list.find(a => !a.dead).p); else if (this.list.some(a => !a.dead && a.state !== 'flee')) { const a = this.list.find(a => !a.dead); if (sfx.speaks(this.kind)) sfx.call(this.kind, a.p, .8); } for (const a of this.list) if (!a.dead && a.state !== 'flee') { a.set('flee', t + Math.random() * 3); a.jit = (Math.random() - .5) * .7; a.goal = null; } }
  attack(g, only) {
    let fresh = false; if (this.ford && this.list.filter(a => !a.dead && a.state === 'attack').length > 1) return;
    // Lions and hyenas attack together; heavy animals charge one at a time.
    for (const a of this.list) if (!a.dead && a.state !== 'attack' && (this.pack() || a === only || (!only && a === this.nearest(g.focus)))) { a.set('attack'); a.goal = null; a.lost = 0; fresh = true; }
    if (fresh) g.attacked(this.list.find(a => a.state === 'attack'));
  }
  nearest(p) { return this.list.filter(a => !a.dead).sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p))[0]; }
  pack() { return this.kind === 'lion' || this.kind === 'hyena'; }
}

export function createAnimals(scene) {
  const herds = HERDS.map(h => new Herd(h, scene)), all = herds.flatMap(h => h.list);
  return {
    herds, all,
    update(dt, g) { for (const a of all) a.update(dt, g); },
    reset() { for (const h of herds) if (h.ford) h.ford.open = false; for (const a of all) a.place(); },
    /** Crocodiles still holding a crossing. */
    guards: f => herds.find(h => h.ford === f).list.filter(a => !a.dead).length,
    /** Gunfire scares prey and angers whatever was wounded. */
    noise(p, target, g, reach = 95) {
      for (const h of herds) {
        const near = h.list.some(a => !a.dead && Math.hypot(a.p.x - p.x, a.p.z - p.z) < reach), hitHere = target?.herd === h;
        if (!near && !hitHere) continue;
        if (SPECIES[h.kind].fear) h.flee(9);
        else if (hitHere) { if (!target.dead) target.provoke(); const close = Math.hypot(target.p.x - p.x, target.p.z - p.z) < Math.min(80, reach); if (close || !target.dead) h.attack(g, target); }
      }
    }
  };
}
