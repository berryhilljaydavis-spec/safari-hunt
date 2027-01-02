// The harvest inspection table and the organ charts in the field guide.
import * as THREE from '../lib/three.module.min.js';
import { models, skinned, coated } from './assets.js?v=6';
import { organMeshes } from './anatomy.js?v=6';
import { air } from './materials.js?v=6';

const V = THREE.Vector3;
function figure(kind, coat, zones, faint, lioness) {
  const m = models[lioness ? 'lioness' : kind], root = new THREE.Group(), { mesh, bones } = skinned(m); mesh.material = coated(m, coat); mesh.frustumCulled = false; root.add(mesh); const o = organMeshes(m, zones, faint); root.add(o.body); bones[9].add(o.head); return { m, root };
}
export function createStudio(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 100), key = new THREE.DirectionalLight('#ffe6c4', 4), rim = new THREE.DirectionalLight('#9db8e0', 2.2); scene.background = new THREE.Color('#1c170e'); key.position.set(-3, 5, 4); rim.position.set(4, 3, -5); scene.add(key, rim, new THREE.HemisphereLight('#dfe6f0', '#6b5a40', 1.5));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a2e1c', roughness: .95 })); scene.add(floor); let fig = null, size = 1, high = 1; const charts = {};
  const studio = {
    yaw: .9, tilt: .12, drag: false,
    show(a) {
      studio.clear(); const zones = [...new Set(a.wounds.flatMap(w => w.hit))]; fig = figure(a.kind, a.trophy.coat, zones, .16, a.model === models.lioness); scene.add(fig.root); const m = fig.m, dot = (p, c, r) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false })); o.position.copy(p); o.renderOrder = 20; fig.root.add(o); };
      size = m.length; high = m.body[0]; const r = size * .014; for (const w of a.wounds) if (!w.deflected) { dot(w.entry, '#ffe14d', r); if (w.through) dot(w.exit, '#ff6a3c', r * 1.25); const d = w.exit.clone().sub(w.entry), l = d.length(); if (l > .05) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r * .28, r * .28, l, 6), new THREE.MeshBasicMaterial({ color: '#ffd24d', depthTest: false, transparent: true, opacity: .8, toneMapped: false })); t.position.copy(w.entry).addScaledVector(d, .5); t.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); t.renderOrder = 19; fig.root.add(t); } }
      floor.scale.setScalar(size * .9); const e = a.wounds[0]?.entry; studio.yaw = e && e.x < 0 ? -1.2 : 1.2; studio.tilt = .12;
    },
    clear() { if (fig) { scene.remove(fig.root); fig = null; } },
    draw(dt, quiet) {
      if (!fig) return; if (!studio.drag) studio.yaw += dt * .25; const s = new THREE.Vector2(); renderer.getSize(s); const lit = air.uLit.value; air.uLit.value = 1; camera.aspect = s.x / s.y; const d = Math.max(size * 1.5, high * 2.6) / Math.tan(.279) * .47; camera.position.set(Math.sin(studio.yaw) * Math.cos(studio.tilt) * d, high + Math.sin(studio.tilt) * d, Math.cos(studio.yaw) * Math.cos(studio.tilt) * d); camera.lookAt(0, high * .82, 0);
      // The card covers the right of the screen, so the animal sits on the left.
      camera.setViewOffset(s.x, s.y, s.x * (s.x > s.y ? .2 : 0), s.x > s.y ? 0 : s.y * .22, s.x, s.y); const exp = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; renderer.setRenderTarget(null); renderer.render(scene, camera); renderer.toneMappingExposure = exp; air.uLit.value = lit;
    },
    /** A side view with the vital organs drawn in. */
    chart(kind) {
      if (charts[kind]) return charts[kind]; const W = 520, H = 320, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), f = figure(kind, '', ['brain', 'heart', 'lungs', 'spine'], .2), keep = fig; if (keep) keep.root.visible = false; scene.add(f.root); const bg = scene.background; scene.background = new THREE.Color('#2a2315'); floor.visible = false; const lit = air.uLit.value; air.uLit.value = 1;
      const box = new THREE.Box3().setFromBufferAttribute(f.m.geos.near.attributes.position), c = box.getCenter(new V()), q = box.getSize(new V()), h = Math.max(q.y, q.z * H / W) * .56, o = new THREE.OrthographicCamera(-h * W / H, h * W / H, h, -h, .1, 60); o.position.set(20, c.y, c.z); o.lookAt(0, c.y, c.z); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, o); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null); scene.remove(f.root); scene.background = bg; floor.visible = true; if (keep) keep.root.visible = true; air.uLit.value = lit; rt.dispose();
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const s = ((H - 1 - j) * W + i) * 4, d = (j * W + i) * 4; for (let n = 0; n < 3; n++) im.data[d + n] = 255 * (px[s + n] / 255) ** .4545; im.data[d + 3] = 255; } g.putImageData(im, 0, 0); return charts[kind] = cv.toDataURL('image/jpeg', .85);
    }
  };
  return studio;
}
