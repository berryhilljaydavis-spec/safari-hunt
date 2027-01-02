import * as THREE from '../lib/three.module.min.js';
import { buildGun, dress } from './actors.js?v=6';

/** Side-on pictures of each gun for the shop and inventory, drawn once with the game's own renderer. */
export function gunPictures(renderer, kinds, prog) {
  const W = 480, H = 170, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.68, .68, .24, -.24, .1, 10), sun = new THREE.DirectionalLight('#fff4e0', 5), px = new Uint8Array(W * H * 4), out = {}, size = new THREE.Vector3(), box = new THREE.Box3(), old = { c: new THREE.Color(), a: renderer.getClearAlpha() };
  renderer.getClearColor(old.c); sun.position.set(-3, 4, 1); scene.add(sun, new THREE.HemisphereLight('#fff', '#a99', 4)); cam.position.set(-4, 0, 0); cam.lookAt(0, 0, 0); renderer.setClearColor(0, 0);
  for (const k of kinds) {
    const g = buildGun(k); g.flash.removeFromParent(); dress(g, k, prog.fitted(k, 'scope'), prog.fitted(k, 'muzzle')); box.setFromObject(g).getCenter(g.position).negate(); scene.add(g); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); scene.remove(g);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = ((H - 1 - j) * W + i) * 4, b = (j * W + i) * 4; for (let n = 0; n < 3; n++) im.data[b + n] = 255 * (px[a + n] / 255) ** .4545; im.data[b + 3] = px[a + 3]; }
    x.putImageData(im, 0, 0); out[k] = c.toDataURL();
  }
  renderer.setRenderTarget(null); renderer.setClearColor(old.c, old.a); rt.dispose(); return out;
}
