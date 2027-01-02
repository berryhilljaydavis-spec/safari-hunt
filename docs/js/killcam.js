// Follows a deciding shot in slow motion and shows where it struck.
import * as THREE from '../lib/three.module.min.js';
import { organMeshes } from './anatomy.js?v=6';

const V = THREE.Vector3, a = new V(), b = new V(), dir = new V(), side = new V(), eye = new V(), UP = new V(0, 1, 0), ease = x => x * x * (3 - 2 * x);
export function createKillCam(scene) {
  const shell = new THREE.Group(), copper = new THREE.MeshStandardMaterial({ color: '#d08a4a', metalness: .9, roughness: .25, emissive: '#5a2c0c', emissiveIntensity: .6 }), brass = new THREE.Mesh(new THREE.LatheGeometry([[0, .5], [.05, .43], [.1, .28], [.135, .05], [.135, -.32], [.11, -.42], [0, -.42]].map(p => new THREE.Vector2(...p)), 20).rotateX(Math.PI / 2), copper); shell.add(brass);
  const wake = new THREE.Mesh(new THREE.ConeGeometry(.1, 2.4, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1.5), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .05, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); shell.add(wake); shell.scale.setScalar(.2); shell.visible = false; scene.add(shell);
  let path, len, t, run, hit, done, land, organs, on = false, out, spin;
  const cam = {
    get on() { return on; },
    /** path: points of the flight. zones: what to light up. onLand runs when the bullet arrives. */
    play(points, h, zones, onLand, onEnd) {
      path = points; hit = h; land = onLand; done = onEnd; t = 0; out = 0; on = true; len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + path[i].distanceTo(path[i - 1])); run = Math.min(2, .9 + len.at(-1) / 160); shell.visible = true; spin = Math.random() < .5 ? 1 : -1;
      organs = organMeshes(h.a.model, zones, .2); organs.body.visible = organs.head.visible = false; h.a.tilt.add(organs.body); h.a.head.add(organs.head);
    },
    at(s, to) { let i = 1; while (i < len.length - 1 && len[i] < s) i++; return to.lerpVectors(path[i - 1], path[i], Math.min(1, (s - len[i - 1]) / Math.max(1e-5, len[i] - len[i - 1]))); },
    stop() { if (!on) return; if (land) { land(); land = null; } on = false; shell.visible = false; for (const g of [organs.body, organs.head]) { g.removeFromParent(); g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } done?.(); },
    update(dt, camera) {
      if (!on) return; t += dt; const L = len.at(-1);
      if (land) {
        // Fast away from the barrel, slow on arrival.
        const u = Math.min(1, t / run), k = 1 - (1 - u) ** 2.2, s = L * k; cam.at(s, a); cam.at(Math.min(L, s + .6), b); dir.subVectors(b, a); if (dir.lengthSq() < 1e-6) dir.subVectors(path.at(-1), path.at(-2)); dir.normalize(); side.crossVectors(dir, UP).normalize(); shell.position.copy(a); shell.lookAt(b.copy(a).add(dir)); brass.rotation.z = t * 26;
        const near = ease(Math.min(1, t / .5)), back = .75 + .35 * (1 - near); eye.copy(a).addScaledVector(dir, -back).addScaledVector(side, spin * (.14 + .3 * u)).addScaledVector(UP, .1); camera.position.copy(eye); camera.lookAt(b.copy(a).addScaledVector(dir, 1.6)); fov(camera, 46);
        if (L - s < 2.4) organs.body.visible = organs.head.visible = true; if (u >= 1) { land(); land = null; shell.visible = false; out = 0; }
      } else {
        out += dt; organs.body.visible = organs.head.visible = true; const A = hit.a, d = A.model.length * A.scale * .8 + 1.1, q = Math.min(1, out / 1.15); dir.subVectors(path.at(-1), path.at(-2)).normalize(); side.crossVectors(dir, UP).normalize(); b.copy(hit.at);
        eye.copy(b).addScaledVector(dir, -d * (.75 + .25 * ease(q))).addScaledVector(side, spin * d * (.25 + .4 * ease(q))).addScaledVector(UP, .2 + .35 * q); camera.position.copy(eye); camera.lookAt(b); fov(camera, 48); if (out > 1.2) cam.stop();
      }
    }
  };
  const fov = (c, f) => { if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } };
  return cam;
}
