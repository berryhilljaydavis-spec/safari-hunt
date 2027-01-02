import * as THREE from '../lib/three.module.min.js';
import { ground, collide, boom, riverBar, lerp } from './world.js?v=6';
import { turn } from './animals.js?v=6';
import { buildHuman } from './actors.js?v=6';
import { sfx } from './audio.js?v=6';

const V = THREE.Vector3, from = new V(), to = new V(), tmp = new V(), SEAT = [-.36, -.02, .02], BED = [0, .62, -1.45];
/** A hired gun who follows on foot, rides in the truck and shoots at whoever threatens the hunter. */
export function createSidekick(scene) {
  const h = buildHuman('hunter', ['ak'], '#a9b8c9'), root = h.root, p = root.position, B = h.body; root.visible = false; scene.add(root); B.rotation.order = 'YXZ';
  const line = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, 1), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); line.visible = false; scene.add(line);
  let car0 = p; const mate = {
    on: false, order: 'follow', post: new V(), hp: 150, down: 0, aboard: false, sit: false, yaw: 0, speed: 0, wait: 1, burst: 0, flash: 0, p, h, root,
    reset(on, P) { mate.on = root.visible = on; mate.hp = 150; mate.down = 0; leave(); p.set(P.x - 2, 0, P.z + 1); collide(p, .35); p.y = ground(p.x, p.z); mate.speed = 0; mate.go = false; mate.order = 'follow'; line.visible = false; B.rotation.set(0, 0, 0); B.position.set(0, 0, 0); },
    /** order: follow, hold (stay here) or cover (shoot at whatever the hunter aims at). */
    command(o) { mate.order = o; if (o === 'hold') mate.post.copy(mate.aboard ? car0 : p); },
    where: out => root.getWorldPosition(out),
    /** Goes down for a while rather than dying. */
    hurt(n, g) { if (!mate.on || mate.down) return; mate.hp -= n; if (mate.hp > 0) return; mate.down = 20; leave(); p.y = ground(p.x, p.z); sfx.groan(p); g.mateDown(true); },
    /** env: { man, yaw (camera), car, truck, driving, raid, threats } */
    update(dt, g, env) {
      if (!mate.on) return; const { man, car, truck, raid } = env; car0 = car.p; const hold = mate.order === 'hold' && !mate.aboard, side = env.yaw; line.visible = line.visible && (mate.lineT -= dt) > 0; mate.flash -= dt; h.gun.flash.visible = mate.flash > 0;
      if (mate.down) {
        mate.down -= dt; const k = Math.min(1, (20 - mate.down) / .6) * Math.min(1, mate.down / .7); h.pose({ speed: 0, x: 0, z: 1, pitch: .4 }, dt); B.rotation.x = -1.5 * k * k; B.position.y = .14 * k * k; p.y = ground(p.x, p.z);
        if (mate.down <= 0) { mate.down = 0; mate.hp = 90; B.rotation.set(0, 0, 0); B.position.set(0, 0, 0); g.mateDown(false); } return;
      }
      if (mate.hp < 150) mate.hp = Math.min(150, mate.hp + 2.5 * dt);
      const fight = env.threats.length > 0;
      if (env.driving && !hold) { if (!mate.aboard) { const near = Math.hypot(p.x - car.p.x, p.z - car.p.z) < 14; mate.board = near ? 9 : (mate.board || 0) + dt; if (mate.board > 2) { mate.aboard = true; truck.tilt.add(root); mate.yaw = 0; } } if (mate.aboard) { mate.sit = !(raid.active && fight); p.set(...(mate.sit ? SEAT : BED)); } }
      else if (mate.aboard) { leave(); const c = Math.cos(car.yaw), s = Math.sin(car.yaw); p.set(car.p.x - c * 1.9, 0, car.p.z + s * 1.9); collide(p, .35); mate.yaw = car.yaw; }
      mate.where(from); let foe = null, best = 60;
      for (const t of env.threats) { t.where(tmp); const dx = tmp.x - from.x, dz = tmp.z - from.z, d = Math.hypot(dx, dz) || .01; if (d < best && boom({ x: from.x, z: from.z }, dx / d, dz / d, d) > d - .9) { best = d; foe = t; to.copy(tmp); } }
      const face = foe ? Math.atan2(to.x - from.x, to.z - from.z) : null, was = mate.yaw; let lx = 0, lz = 1;
      if (mate.aboard) { mate.yaw = foe && !mate.sit ? turn(mate.yaw, turn(0, face - car.yaw, 9), dt * 5) : turn(mate.yaw, 0, dt * 5); root.rotation.set(0, mate.sit ? 0 : mate.yaw, 0); }
      else {
        // Walks beside the hunter, out of the camera's way.
        const fx = Math.sin(side), fz = Math.cos(side), gx = (hold ? mate.post.x : man.p.x + fz * 2.5 + fx * 1.3) - p.x, gz = (hold ? mate.post.z : man.p.z - fx * 2.5 + fz * 1.3) - p.z, d = Math.hypot(gx, gz);
        if (d > 48 && !hold) { p.set(man.p.x - fx * 16 + fz * 3, 0, man.p.z - fz * 16 - fx * 3); collide(p, .35); riverBar(p, .5); mate.speed = 0; }
        if (d > 2.1) mate.go = true; else if (d < .5) mate.go = false; const want = !mate.go ? 0 : d > 9 ? 7.6 : d > 4 || man.speed > 4 ? 6.4 : Math.min(3.4, 1.4 + d);
        mate.speed = lerp(mate.speed, want, Math.min(1, dt * 7)); if (mate.speed < .05) mate.speed = 0;
        const a = Math.atan2(gx, gz); if (mate.speed && d > .05) { p.x += gx / d * mate.speed * dt; p.z += gz / d * mate.speed * dt; collide(p, .35); riverBar(p); }
        const mx = p.x - man.p.x, mz = p.z - man.p.z, m = Math.hypot(mx, mz); if (m < .9 && m > .01) { p.x += mx / m * dt * 2; p.z += mz / m * dt * 2; }
        mate.yaw = turn(mate.yaw, foe && mate.speed < 5 ? face : mate.speed > .3 ? a : mate.yaw, dt * 7); p.y = lerp(p.y, ground(p.x, p.z), Math.min(1, dt * 14)); root.rotation.set(0, mate.yaw, 0); const s = Math.sin(mate.yaw), c = Math.cos(mate.yaw), vx = d ? gx / d : 0, vz = d ? gz / d : 1; lx = vx * c - vz * s; lz = vx * s + vz * c;
      }
      const ready = !!foe && !mate.sit && mate.speed < 5, base = mate.aboard ? car.yaw : 0, on = ready && Math.abs(turn(0, face - base - mate.yaw, 9)) < .25, pitch = foe ? -Math.atan2(to.y + foe.h - from.y - 1.5, best) : .1;
      mate.wait -= dt; if (on && mate.wait < 0) { if (mate.burst <= 0) mate.burst = 3; mate.burst--; mate.wait = mate.burst > 0 ? .13 : 1.1 + Math.random() * .9; shoot(foe, best, g); }
      h.pose({ low: env.low && !mate.aboard && mate.speed < 4 ? 1 : 0, sit: mate.sit, speed: mate.aboard ? 0 : mate.speed, x: lx, z: lz, turn: mate.aboard || dt < .001 ? 0 : turn(0, mate.yaw - was, 9) / dt, aim: ready, pitch: ready ? pitch : .1, look: 0, kick: mate.flash > 0 ? .03 : 0 }, dt);
    }
  };
  function leave() { if (mate.aboard) { mate.where(tmp); scene.add(root); p.copy(tmp); } mate.aboard = mate.sit = false; mate.board = 0; }
  function shoot(foe, d, g) {
    mate.flash = .05; h.gun.flash.getWorldPosition(from); sfx.enemy(from, 'ak'); const hit = Math.random() < Math.max(.2, .62 - d * .007); to.y += foe.h; if (!hit) to.add(tmp.set(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(2));
    line.position.copy(from).lerp(to, .5); line.lookAt(to); line.scale.z = from.distanceTo(to); line.visible = true; mate.lineT = .06; if (hit) g.mateHit(foe, to);
  }
  return mate;
}
