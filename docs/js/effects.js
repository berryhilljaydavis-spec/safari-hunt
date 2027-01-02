import * as THREE from '../lib/three.module.min.js';
import { noiseMap, viewer, air } from './materials.js?v=6';
import { ground, WATER } from './world.js?v=6';

const N = 420, r = (a, b) => a + Math.random() * (b - a);
/** kind: 0 smoke or dust, 1 flame, 2 spark, 3 droplets and grit. */
export function createEffects(scene) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), dat = new Float32Array(N * 4), list = Array.from({ length: N }, () => ({ t: 0 })), geo = new THREE.BufferGeometry(); let next = 0;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('dat', new THREE.BufferAttribute(dat, 4));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uNoise: noiseMap, uH: { value: 400 }, uLit: air.uLit },
    vertexShader: `attribute vec3 color; attribute vec4 dat; uniform float uH; varying vec3 c; varying vec4 d; void main(){ c=color; d=dat; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(dat.x*projectionMatrix[1][1]*uH/max(.1,-m.z),500.); if(dat.y<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uLit; varying vec3 c; varying vec4 d; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); if(r>1.) discard; float s=sin(d.w), k=cos(d.w); vec2 q=mat2(k,-s,s,k)*p; vec4 n=texture2D(uNoise,q*.22+d.w*.37); float a;
      if(d.z<.5){ a=smoothstep(1.,.1,r+(n.r-.5)*1.1)*d.y; vec3 l=c*(.72+.4*clamp(-p.y*.6-p.x*.5+n.a*.5,0.,1.))*(.15+.85*uLit); gl_FragColor=vec4(l*a,a); }
      else if(d.z<1.5){ a=smoothstep(.95,.15,r+(n.a-.45)*1.2)*d.y; gl_FragColor=vec4(c*a*mix(1.,3.2,smoothstep(.55,0.,r)),a*.35); }
      else if(d.z<2.5){ a=smoothstep(1.,0.,r)*d.y; gl_FragColor=vec4(c*a*4.,0.); }
      else { a=smoothstep(1.,.5,r+(n.g-.5)*.9)*d.y; gl_FragColor=vec4(c*a*(.15+.85*uLit),a); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const flash = new THREE.PointLight('#ffb060', 0, 60, 1.6); scene.add(flash); let glow = 0;
  const C = {}, color = c => C[c] ||= new THREE.Color(c);
  /** Launches one particle. o: life, size, grow, v, drag, fall, alpha, kind. */
  function emit(x, y, z, c, o) { const q = list[next]; next = (next + 1) % N; Object.assign(q, { x, y, z, c: color(c), t: o.life, life: o.life, size: o.size, grow: o.grow || 0, vx: o.v?.[0] || 0, vy: o.v?.[1] || 0, vz: o.v?.[2] || 0, drag: o.drag || 0, fall: o.fall || 0, a: o.alpha ?? 1, kind: o.kind || 0, spin: Math.random() * 6.3, sv: r(-.5, .5) }); }
  const fx = {
    update(dt, h) {
      mat.uniforms.uH.value = h / 2; let any = false;
      for (let i = 0; i < N; i++) {
        const q = list[i], k = i * 4; if (q.t <= 0) { dat[k + 1] = 0; continue; } any = true; q.t -= dt; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vy = q.vy * f - q.fall * dt; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.spin += q.sv * dt;
        const u = Math.max(0, q.t / q.life), age = 1 - u; pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; col[i * 3] = q.c.r; col[i * 3 + 1] = q.c.g; col[i * 3 + 2] = q.c.b; dat[k] = q.size * (1 + q.grow * age); dat[k + 1] = q.a * Math.min(1, age * 12 + .15) * (q.kind === 1 ? u : u * u * (3 - 2 * u)); dat[k + 2] = q.kind; dat[k + 3] = q.spin;
      }
      pts.visible = any; if (any) for (const a of ['position', 'color', 'dat']) geo.attributes[a].needsUpdate = true;
      glow = Math.max(0, glow - dt * 2.4); flash.intensity = glow * glow * 900;
    },
    dust(x, z, size = 1, a = .3) { emit(x + r(-.2, .2), ground(x, z) + .2, z + r(-.2, .2), '#b98f5e', { life: r(.9, 1.6), size, grow: 2.2, v: [r(-.6, .6), r(.4, 1), r(-.6, .6)], drag: 1.2, alpha: a }); },
    /** Bullet striking earth, water, metal or an animal. */
    strike(p, what) {
      if (what === 'metal') { for (let i = 0; i < 9; i++) emit(p.x, p.y, p.z, '#ffb050', { life: r(.12, .4), size: .06, v: [r(-4, 4), r(0, 5), r(-4, 4)], fall: 9, kind: 2 }); emit(p.x, p.y, p.z, '#8d8a84', { life: .5, size: .3, grow: 2, alpha: .4 }); return; }
      const [c, g] = { water: ['#c9d8d4', '#dfeceb'], blood: ['#5d1712', '#4a0f0b'], earth: ['#b08a5c', '#6b4c2c'] }[what]; const b = what === 'blood';
      for (let i = 0; i < (b ? 3 : 5); i++) emit(p.x, p.y, p.z, c, { life: r(.35, .9), size: b ? .16 : .35, grow: b ? 2 : 2.6, v: [r(-.7, .7), r(.6, what === 'water' ? 4 : 2.2), r(-.7, .7)], drag: 2.2, alpha: b ? .55 : .5 });
      for (let i = 0; i < 8; i++) emit(p.x, p.y, p.z, g, { life: r(.3, .7), size: b ? .035 : .06, v: [r(-1.8, 1.8), r(1, b ? 2.6 : 4), r(-1.8, 1.8)], fall: 9, kind: 3 });
    },
    muzzle(p, d) { for (let i = 0; i < 3; i++) emit(p.x + d.x * i * .15, p.y + d.y * i * .15, p.z + d.z * i * .15, '#b9b2a6', { life: r(.35, .8), size: .12, grow: 4, v: [d.x * r(1, 3), d.y * 2 + .3, d.z * r(1, 3)], drag: 3, alpha: .22 }); },
    burn(x, y, z, s = 1, heavy = 0) {
      emit(x + r(-.35, .35) * s, y, z + r(-.35, .35) * s, Math.random() < .5 ? '#ff7a1a' : '#ffa53a', { life: r(.35, .8), size: .7 * s, grow: -.4, v: [r(-.2, .2), r(1.4, 2.8) * Math.sqrt(s), r(-.2, .2)], kind: 1 });
      if (Math.random() < .12) emit(x, y, z, '#ff9a40', { life: r(.7, 1.6), size: .05, v: [r(-.5, .5), r(1.5, 3), r(-.5, .5)], kind: 2 });
      if (Math.random() < .25 + heavy * .4) fx.smoke(x, y + s * .9, z, s, heavy);
    },
    smoke(x, y, z, s = 1, heavy = 0) { emit(x + r(-.2, .2), y, z + r(-.2, .2), heavy ? '#1d1a18' : '#8f8980', { life: r(2, 3.6) * (1 + heavy * .5), size: .8 * s, grow: 2.6, v: [r(.2, .7), r(1.4, 2.4), r(-.2, .2)], drag: .25, alpha: heavy ? .62 : .22 }); },
    splash(x, z, s = 1) { for (let i = 0; i < 3; i++) emit(x + r(-.6, .6), WATER + .05, z + r(-.6, .6), '#d3dfdb', { life: r(.4, .8), size: .4 * s, grow: 1.6, v: [r(-.8, .8), r(.8, 2.4) * s, r(-.8, .8)], fall: 5, alpha: .4 }); },
    boom(p) {
      const { x, z } = p, y = p.y + 1; glow = 1; flash.position.set(x, y + 1.5, z);
      for (let i = 0; i < 34; i++) { const a = r(0, 6.3), s = r(1, 9); emit(x, y, z, Math.random() < .5 ? '#ff6a12' : '#ffb347', { life: r(.35, .95), size: r(1.6, 3.4), grow: .9, v: [Math.cos(a) * s, r(1, 9), Math.sin(a) * s], drag: 3.2, kind: 1 }); }
      for (let i = 0; i < 26; i++) { const a = r(0, 6.3), s = r(1, 6); emit(x, y, z, Math.random() < .7 ? '#1c1917' : '#4b4239', { life: r(2.4, 5), size: r(1.8, 3.4), grow: 1.7, v: [Math.cos(a) * s, r(2, 8), Math.sin(a) * s], drag: 1.3, alpha: .75 }); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.3; emit(x + Math.cos(a) * 2, y - .8, z + Math.sin(a) * 2, '#b98f5e', { life: r(1, 2), size: 1.4, grow: 2, v: [Math.cos(a) * 13, r(.4, 1.4), Math.sin(a) * 13], drag: 2.4, alpha: .4 }); }
      for (let i = 0; i < 60; i++) { const a = r(0, 6.3), s = r(3, 17); emit(x, y, z, i % 3 ? '#ffae45' : '#241f1a', { life: r(.7, 1.9), size: i % 3 ? .1 : r(.1, .3), v: [Math.cos(a) * s, r(4, 15), Math.sin(a) * s], fall: 10, drag: .4, kind: i % 3 ? 2 : 3 }); }
    }
  };
  return fx;
}
