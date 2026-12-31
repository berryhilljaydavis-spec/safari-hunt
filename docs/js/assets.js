import * as THREE from '../lib/three.module.min.js';

const base = new URL('../assets/', import.meta.url).href, texLoader = new THREE.TextureLoader();
export const progress = { done: 0, total: 0, on: null };
const track = p => { progress.total++; return p.then(v => { progress.done++; progress.on?.(progress.done / progress.total); return v; }); };
export function texture(file, { color = true, repeat = false, aniso = 4 } = {}) {
  return track(texLoader.loadAsync(base + file)).then(t => { if (color) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; });
}
export const bytes = file => track(fetch(base + file).then(r => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); }));

/** Reads a packed model: JSON header, then quantised vertex buffers for each level of detail. */
export function unpack(buf) {
  const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), at = 4 + len, geos = {};
  for (const [k, l] of Object.entries(head.lods)) {
    const g = new THREE.BufferGeometry(), src = new Uint16Array(buf, at + l.pos, l.n * 3), pos = new Float32Array(l.n * 3); for (let i = 0; i < pos.length; i++) pos[i] = src[i] * head.scale + head.lo[i % 3];
    const u = new Int16Array(buf, at + l.uv, l.n * 2), uv = new Float32Array(l.n * 2); for (let i = 0; i < uv.length; i++) uv[i] = u[i] / 4096;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, at + l.nor, l.n * 3), 3, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, at + l.jo, l.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, at + l.we, l.n * 4), 4, true));
    if (l.col !== undefined) g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, at + l.col, l.n * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, at + l.ix, l.i), 1));
    if (l.groups) l.groups.forEach(([start, count, m]) => g.addGroup(start, count, m)); else { g.addGroup(0, l.hair * 1, 0); if (l.i > l.hair) g.addGroup(l.hair, l.i - l.hair, 1); }
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.25; geos[k] = g;
  }
  return { ...head, geos };
}
/** Hair cards keep one outward normal on both faces, so they shade like a soft volume. */
const twoFaced = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; return m; };
/** Light through the coat edge, so fur does not look like plastic. */
function furRim(m) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rimF=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.); outgoingLight+=diffuseColor.rgb*rimF*.55;\n#include <opaque_fragment>'); };
  return m;
}
const HAIR = { lion: '#8a5a30', warthog: '#4a3020', baboon: '#81704c' }, ROUGH = { hippo: .5, crocodile: .55, elephant: .9, rhino: .9, buffalo: .75 };
export const models = {};
export async function loadAnimals(names) {
  names = names.filter(n => n !== 'ostrich');
  const hairMap = texture('hair.png');
  await Promise.all(names.map(async n => {
    const m = unpack(await bytes(n + '.bin')), [map, normalMap] = await Promise.all([texture(n + '.jpg'), m.normal ? texture(n + '_n.jpg', { color: false }) : null]);
    m.materials = [furRim(new THREE.MeshStandardMaterial({ map, normalMap, roughness: ROUGH[n] || .85, envMapIntensity: .8 }))];
    if (HAIR[n]) m.materials.push(twoFaced(new THREE.MeshStandardMaterial({ map: await hairMap, color: HAIR[n], alphaTest: .35, side: THREE.DoubleSide, roughness: .8, envMapIntensity: .6 })));
    models[n] = m;
  }));
  return hairMap;
}
const LIMBS = [-1, 0, 0, 0, 0, 1, 2, 3, 4, 0, 0];
export function skinned(m, lod = 'near', materials = m.materials) {
  const par = m.parents || LIMBS, bones = m.joints.map((j, i) => { const b = new THREE.Bone(), p = i ? m.joints[par[i]] : [0, 0, 0]; b.position.set(j[0] - p[0], j[1] - p[1], j[2] - p[2]); return b; });
  bones.forEach((b, i) => { if (i) bones[par[i]].add(b); });
  const mesh = new THREE.SkinnedMesh(m.geos[lod], materials.length > 1 ? materials : materials[0]); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = m.geos.near.boundingSphere;
  return { mesh, bones };
}
export async function loadGear() {
  await Promise.all(['hunter', 'poacher', 'rifle', 'shotgun', 'double', 'dmr', 'sniper', 'ar15', 'ak', 'truck'].map(async n => { const [b, map] = await Promise.all([bytes(n + '.bin'), texture(n + '.jpg', { repeat: true })]); models[n] = { ...unpack(b), map }; }));
}
