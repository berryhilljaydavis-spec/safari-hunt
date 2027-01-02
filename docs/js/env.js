// The day: where the sun and moon stand, the colour of light, sky, haze and mist, plus lamps, fireflies and dust in the air.
import * as THREE from '../lib/three.module.min.js';
import { SUN, air, time, viewer } from './materials.js?v=6';
import { ground, WATER } from './world.js?v=6';

const C = h => new THREE.Color(h), lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const PHASES = [[5, 'Dawn'], [7.5, 'Morning'], [11, 'Midday'], [15.5, 'Golden hour'], [18.3, 'Dusk'], [20, 'Night']];
export const phaseName = h => { let n = 'Night'; for (const [t, k] of PHASES) if (h >= t) n = k; return n; };
export const clockText = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}`;
/** Each row: height of the sun, then colours for sunlight, fog, upper sky, horizon, cloud, haze and haze towards the sun. */
const RAMP = [
  [-.25, '#8fb2ff', '#0d1420', '#050a18', '#13203a', '#1b2740', '#10192a', '#1a2740'],
  [-.06, '#9db0e8', '#2b2c3f', '#0f1a38', '#5a4354', '#3d3a52', '#30324a', '#6b4650'],
  [.04, '#ff8a3c', '#c08062', '#2f4372', '#ef9052', '#e08f6c', '#a5776a', '#ff9a4d'],
  [.2, '#ffb36b', '#dcb083', '#5480b4', '#f2c48c', '#ffdcb4', '#b8a28c', '#ffbf7d'],
  [.5, '#ffe2bd', '#d9c9ab', '#4f8acb', '#cfdcdf', '#ffffff', '#8c9ead', '#ffdb8c'],
  [1, '#fff3e0', '#dcd3bf', '#3f7fca', '#cddfe8', '#ffffff', '#95a8b5', '#fff0c8']
].map(([y, ...c]) => [y, ...c.map(C)]);
const mixed = RAMP[0].slice(1).map(() => new THREE.Color());
function ramp(y) { let i = 1; while (i < RAMP.length - 1 && y > RAMP[i][0]) i++; const a = RAMP[i - 1], b = RAMP[i], t = lim((y - a[0]) / (b[0] - a[0])); mixed.forEach((m, k) => m.copy(a[k + 1]).lerp(b[k + 1], t)); return mixed; }

export function createDay({ scene, renderer, sun, sky: hemi, truck, hunter, fire }) {
  const spot = new THREE.SpotLight('#ffe9c4', 0, 75, .5, .55, 1.15), camp = new THREE.PointLight('#ff9040', 0, 26, 1.5); scene.add(spot, spot.target, camp); camp.position.set(fire.x, ground(fire.x, fire.z) + 1, fire.z);
  const glowMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#fff8'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const lamps = [.62, -.62].map(x => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ffe2b0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.set(x, .95, 2.5); s.scale.setScalar(1.1); s.visible = false; truck.tilt.add(s); return s; });
  // One cloud of points serves as drifting dust by day and fireflies by night.
  const N = 220, seed = new Float32Array(N * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: time, uP: viewer, uNight: air.uNight, uH: { value: 400 }, uDay: { value: 1 } },
    vertexShader: `uniform float uT,uNight,uH; uniform vec3 uP; varying float a; void main(){ vec3 s=position; float R=mix(11.,26.,uNight); vec3 p; p.x=(fract(s.x+uT*.006*(s.y-.5)-uP.x/R/2.)-.5)*2.*R; p.z=(fract(s.z+uT*.005*(s.x-.5)-uP.z/R/2.)-.5)*2.*R; p.x+=sin(uT*(.5+s.y)+s.z*40.)*.5; p.z+=cos(uT*(.4+s.x)+s.y*40.)*.5; p.y=.25+s.y*mix(3.2,1.5,uNight)+sin(uT*.8+s.x*50.)*.2; vec4 m=viewMatrix*vec4(uP.x+p.x,uP.y+p.y,uP.z+p.z,1.); gl_Position=projectionMatrix*m; float d=-m.z;
      float blink=pow(max(0.,sin(uT*(.9+s.z)+s.x*60.)),6.); a=mix(.16*smoothstep(R,R*.4,length(p.xz)),blink*step(s.z,.55),uNight)*smoothstep(.4,1.6,d); gl_PointSize=mix(.018,.085,uNight)*projectionMatrix[1][1]*uH/max(.3,d); }`,
    fragmentShader: `uniform float uNight,uDay; varying float a; void main(){ float r=length(gl_PointCoord*2.-1.); float k=smoothstep(1.,0.,r); gl_FragColor=vec4(mix(vec3(1.,.85,.6)*uDay,vec3(1.3,2.,.35)*2.,uNight)*a*k,1.); }` });
  const specks = new THREE.Points(geo, mat); specks.frustumCulled = false; scene.add(specks);
  const fwd = new THREE.Vector3(), at = new THREE.Vector3();
  const day = {
    hour: 7.2, light: 1, lamp: false, specks,
    /** Real height of the sun, -1 to 1. */
    get high() { return Math.sin((day.hour - 6) / 12 * Math.PI); },
    update(dt, view) {
      const h = day.hour, t = (h - 6) / 12 * Math.PI, y = day.high, night = ease(.02, -.16, y), moon = y < -.07, a = moon ? t - Math.PI : t, up = Math.max(.1, Math.abs(Math.sin(a)) * .95);
      SUN.set(-Math.cos(a), up, .55).normalize(); const [light, fog, top, hor, cloud, haze, warm] = ramp(y), strength = moon ? .75 * ease(-.07, -.2, y) : 4 * ease(-.07, .3, y) ** .8;
      sun.color.copy(light); sun.intensity = strength; hemi.intensity = .42 + 1.74 * ease(-.16, .3, y); hemi.color.copy(top).lerp(C2, .45 + .3 * lim(y)); hemi.groundColor.copy(fog).multiplyScalar(.75);
      scene.fog.color.copy(fog); const mist = h > 4 && h < 10 ? ease(4, 5.6, h) * (1 - ease(7, 9.6, h)) : night * .35; scene.fog.near = 60 - 35 * mist; scene.fog.far = 460 - 130 * mist - 60 * night; renderer.toneMappingExposure = 1.05 + night * .55;
      air.uNight.value = night; air.uLit.value = day.light = .07 + .93 * ease(-.16, .34, y); air.uTop.value.copy(top); air.uHor.value.copy(hor); air.uCloud.value.copy(cloud); air.uMix.value = 1 - ease(.34, .72, y); air.uMoon.value = moon ? 1 : 0; air.uHaze.value.copy(haze); air.uWarm.value.copy(warm); air.uMist.value = mist; air.uHot.value = ease(.72, .95, y); mat.uniforms.uDay.value = ease(-.05, .2, y) * (1 + 2 * ease(.5, .1, y));
      camp.intensity = (8 + 30 * night) * (.85 + .15 * Math.sin(time.value * 13) * Math.sin(time.value * 7.3)) * (day.light < .75 ? 1 : .25);
      const dark = day.light < .42, drive = view.driving; for (const s of lamps) s.visible = drive && dark;
      if (drive ? dark : day.lamp) {
        if (drive) { fwd.set(Math.sin(view.car.yaw), 0, Math.cos(view.car.yaw)); at.copy(view.car.p).addScaledVector(fwd, 2.3); at.y += 1; spot.intensity = 120; spot.angle = .52; } else { view.camera.getWorldDirection(fwd); at.copy(view.man.p); at.y += 1.75 - view.low; spot.intensity = 55; spot.angle = .36; }
        spot.position.copy(at); spot.target.position.copy(at).addScaledVector(fwd, 20); spot.target.position.y += drive ? -1.6 : 0;
      } else spot.intensity = 0;
    }
  };
  const C2 = C('#cfdcf0'); return day;
}
