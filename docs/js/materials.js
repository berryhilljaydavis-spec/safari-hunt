import * as THREE from '../lib/three.module.min.js';
import { texture } from './assets.js?v=5';

export const time = { value: 0 }, reach = { value: 1 }, peek = { value: 3 }, viewer = { value: new THREE.Vector3() };
export const SUN = new THREE.Vector3(-.605, .588, .537).normalize();

/** Tiling noise. R soft fbm, G fine grain, B cell distance, A ridged fbm. */
function noiseTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), rnd = (i, j, s) => { const q = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); };
  const val = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const h = (a, b) => rnd(((i + a) % p + p) % p, ((j + b) % p + p) % p, s); return (h(0, 0) * (1 - f) + h(1, 0) * f) * (1 - g) + (h(0, 1) * (1 - f) + h(1, 1) * f) * g; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let r = 0, a = 0, amp = .5, p = 4; for (let o = 0; o < 6; o++) { const q = val(x / N * p, y / N * p, p, o); r += q * amp; a += (1 - Math.abs(q * 2 - 1)) * amp; amp *= .5; p *= 2; }
    const g = val(x / 2, y / 2, 128, 9) * .55 + rnd(x, y, 3) * .45, C = 16, cx = x / N * C, cy = y / N * C, ci = Math.floor(cx), cj = Math.floor(cy); let m1 = 9, m2 = 9;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const u = (ci + i + C) % C, w = (cj + j + C) % C, q = Math.hypot(ci + i + rnd(u, w, 5) - cx, cj + j + rnd(u, w, 6) - cy); if (q < m1) { m2 = m1; m1 = q; } else if (q < m2) m2 = q; }
    const k = (y * N + x) * 4; d[k] = Math.min(255, r * 260); d[k + 1] = g * 255; d[k + 2] = Math.min(255, (m2 - m1) * 255); d[k + 3] = Math.min(255, a * 260);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const noiseMap = { value: noiseTexture() };

/** Photographic textures, filled in by `loadScenery` before any material is built. */
export const tex = {};
export async function loadScenery() {
  const list = { sky: ['sky.jpg'], soil: ['soil.jpg', 1], turf: ['turf.jpg', 1], litter: ['litter.jpg', 1], mud: ['mud.jpg', 1], soilN: ['soil_n.jpg', 1, 1], leaves: ['leaves.webp'], bush: ['bush.webp'], fern: ['fern.webp'], grass: ['grass.webp'], field: ['field.webp'], rock: ['rock.jpg', 1], rockN: ['rock_n.jpg', 1, 1], acacia0: ['acacia_bark0.jpg', 1], acacia1: ['acacia_bark1.jpg', 1], olive0: ['olive_bark0.jpg', 1], olive1: ['olive_bark1.jpg', 1] };
  await Promise.all(Object.entries(list).map(async ([k, [f, repeat, data]]) => { tex[k] = await texture(f, { repeat: !!repeat, color: !data, aniso: repeat ? 8 : 2 }); }));
  tex.sky.generateMipmaps = false; tex.sky.minFilter = THREE.LinearFilter; tex.sky.wrapS = THREE.RepeatWrapping;
}

const COMMON = `
uniform sampler2D uNoise; float H = 0.;
vec3 bumpN(vec3 n, float h, float k){ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), r1=cross(dy,n), r2=cross(n,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k; return normalize(abs(det)*n-g); }
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
vec3 cell(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), o=h2(i+g)*.8+.1; float d=length(g+o-f); if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d; } return vec3(a,b,id); }
float aa(float e, float x){ float w=fwidth(x)*.9+.0001; return smoothstep(e-w,e+w,x); }
`;
const FUR = `vec2 q=vAux.xy; vec4 n=texture2D(uNoise,vec2(q.x*1.1,q.y*5.5)), n2=texture2D(uNoise,q*.9+.3), n3=texture2D(uNoise,vec2(q.x*4.,q.y*18.)); float M=step(.5,vAux.z)*step(vAux.z,1.5);`;
const FURTEX = `col*=mix(1.,.66+.34*n.r+.38*n3.r,M)*(.82+.36*n2.r); H=(n.r*.6+n3.r*.5)*.012*M;`;
const COATS = {
  fur: [FUR + FURTEX, .82, .5],
  zebra: [FUR + `float s=q.x*50.+(n2.r-.5)*7.+sin(q.y*5.)*.9; float k=aa(.02,sin(s)+(n2.a-.5)*.5); col=mix(col,mix(vec3(.80,.76,.68),vec3(.035,.03,.028),k),M);` + FURTEX, .8, .4],
  leopard: [FUR + `vec3 c=cell(q/.082+(n2.r-.5)*1.1); float ring=(1.-aa(.44,c.x))*aa(.2,c.x)*step(.34,texture2D(uNoise,q*7.).r); col=mix(col,col*vec3(.72,.55,.42),(1.-aa(.3,c.x))*M*.8); col=mix(col,vec3(.03,.02,.015),ring*M);` + FURTEX, .8, .5],
  cheetah: [FUR + `vec3 c=cell(q/.058); col=mix(col,vec3(.03,.022,.016),(1.-aa(.27,c.x+(n2.r-.5)*.1))*M);` + FURTEX, .8, .5],
  hyena: [FUR + `vec3 c=cell(q/.105+(n2.r-.5)); col=mix(col,vec3(.045,.03,.02),(1.-smoothstep(.24,.42,c.x))*M*.85);` + FURTEX, .92, .4],
  giraffe: [FUR + `vec3 c=cell(q/.25+(n2.r-.5)*.5); col=mix(col,vec3(.70,.55,.34),(1.-aa(.1,c.y-c.x))*M); col*=mix(1.,.8+.5*c.z,M);` + FURTEX, .82, .4],
  hide: [FUR + `vec4 w=texture2D(uNoise,vec2(q.x*2.2,q.y*.8)), w2=texture2D(uNoise,q*3.); float cr=w2.a*.45+w.a*.55; col*=mix(1.,.42+.85*cr,M)*(.75+.5*n2.r); H=(cr*.02+w2.r*.012)*M;`, .88, .25],
  scale: [FUR + `vec3 c=cell(q/.052); float e=smoothstep(.0,.28,c.y-c.x); col*=mix(1.,.38+.72*e,M)*(.7+.6*n2.r); H=e*.016*M;`, .5, .2],
  bark: [`vec2 q=vAux.xy; vec4 n=texture2D(uNoise,vec2(q.y*1.6,q.x*.28)), n2=texture2D(uNoise,q*.5); col*=.38+.95*n.a*n.a+.35*n2.r; H=n.a*.07;`, .95, 0],
  rock: [`vec4 n=texture2D(uNoise,vObj.xz*.6+vObj.y*.37), n2=texture2D(uNoise,vObj.yx*.9+vObj.z*.21); col*=.5+.55*n.r+.45*n2.a; H=n.a*.09+n2.r*.05;`, .95, 0],
  cloth: [`vec2 q=vAux.xy; vec4 n=texture2D(uNoise,q*1.6), n2=texture2D(uNoise,q*14.); float M=step(.5,vAux.z)*step(vAux.z,1.5); col*=mix(1.,.62+.5*n.r+.24*n2.g,M); H=(n.r*.03+n2.g*.0012)*M;`, .9, .15],
  paint: [`vec4 n=texture2D(uNoise,vObj.xz*.5+vObj.y*.4), n2=texture2D(uNoise,vObj.zy*1.7+vObj.x); float d=smoothstep(.95,.2,vObj.y+(n.r-.5)*1.1)*.75+smoothstep(.55,.75,n2.r)*.18; col=mix(col,vec3(.42,.27,.13),clamp(d,0.,.85)*step(vAux.z,1.5)); roughnessFactorX=mix(.38,.95,d);`, .4, 0]
};
const cache = {};
/** Standard material with procedural surface detail driven by the `aux` attribute. */
export function surface(kind) {
  if (cache[kind]) return cache[kind];
  const [code, rough, rim] = COATS[kind], m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: kind === 'paint' ? 1 : .55 });
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = noiseMap;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux; varying vec3 vAux; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=aux; vObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAux; varying vec3 vObj; float roughnessFactorX=-1.;')
      .replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\n' + COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 col=diffuseColor.rgb; ${code} diffuseColor.rgb=col; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(roughnessFactorX>0.) roughnessFactor=roughnessFactorX; if(vAux.z>1.5) roughnessFactor=.12;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpN(normal,H,1./(1.+length(vViewPosition)*.05));')
      .replace('#include <opaque_fragment>', `float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=diffuseColor.rgb*rim*${rim.toFixed(2)}*vec3(1.,.86,.62);\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'surface-' + kind;
  return cache[kind] = m;
}

export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .6 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: noiseMap, tSoil: { value: tex.soil }, tTurf: { value: tex.turf }, tLit: { value: tex.litter }, tMud: { value: tex.mud }, tNor: { value: tex.soilN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux; varying vec3 vAux; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=aux; vObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAux; varying vec3 vObj; uniform sampler2D uNoise,tSoil,tTurf,tLit,tMud,tNor; vec3 gN; float gK;
      // Two rotated scales hide the repeat of each photo texture.
      vec3 tile2(sampler2D t, vec2 p, float m){ return mix(texture2D(t,p*.36).rgb,texture2D(t,mat2(.8,.6,-.6,.8)*p*.095+.37).rgb,m); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p=vObj.xz; float dist=length(vViewPosition), m=mix(.32,.8,smoothstep(8.,55.,dist)); gK=1./(1.+dist*.05);
        vec4 a=texture2D(uNoise,p*.021), b=texture2D(uNoise,mat2(.8,.6,-.6,.8)*p*.11);
        vec3 soil=tile2(tSoil,p,m), turf=tile2(tTurf,p,m), lit=tile2(tLit,p,m), mud=texture2D(tMud,p*.3).rgb;
        float g=smoothstep(.3,.62,clamp(vAux.x+(a.r-.5)*1.5+(b.r-.5)*.9+(dot(turf,vec3(.33))-.12),0.,1.));
        vec3 c=mix(soil*vec3(1.55,1.32,1.05),turf*vec3(2.35,2.05,1.45),g); c=mix(c,lit*vec3(.95,.92,.8),smoothstep(.25,.6,vAux.z+(b.r-.5)*.5)); c=mix(c,mud*vec3(.42,.36,.3),smoothstep(.3,.7,vAux.y+(b.r-.5)*.4));
        vec3 tint=diffuseColor.rgb/max(dot(diffuseColor.rgb,vec3(.33)),.02); c=mix(vec3(dot(c,vec3(.33))),c,.72); diffuseColor.rgb=c*mix(vec3(1.),tint,.45)*(.72+.56*a.r)*(1.-.3*vAux.z);
        gN=(texture2D(tNor,p*.36).xyz*2.-1.)*vec3(1.,1.,1.); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(gN.x,0.,-gN.y,0.)).xyz*.95*gK);');
  };
  return m;
}

/** Alpha-cut foliage that sways in the wind. `fade` hides instances far from the player. */
export function foliage(tex, { sway = .05, fade = 0, glow = .3, thin = 1 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.uniforms.uP = viewer; s.uniforms.uR = reach; s.uniforms.uC = peek;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uR; uniform vec3 uP; varying float vEye;').replace('#include <begin_vertex>', `vec3 transformed=position;
      #ifdef USE_INSTANCING
      vec3 o=instanceMatrix[3].xyz; ${fade ? `transformed*=1.-smoothstep(${(fade * .72).toFixed(1)},${fade.toFixed(1)},distance(o.xz,uP.xz)/uR);` : ''}
      float gust=sin(uT*.7+o.x*.05+o.z*.04)*.5+.9; vec2 w=vec2(sin(uT*1.9+o.x*.7+position.y*.6+position.x),cos(uT*1.5+o.z*.6+position.z));
      transformed.xz+=w*gust*${sway.toFixed(3)}*max(position.y,0.);
      #endif`).replace('#include <project_vertex>', '#include <project_vertex>\nvEye=length(mvPosition.xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uC; varying float vEye;').replace('#include <map_fragment>', `#include <map_fragment>\n${tex ? `{ vec2 t=vMapUv*vec2(textureSize(map,0)); diffuseColor.a*=1.+.22*max(0.,.5*log2(max(dot(dFdx(t),dFdx(t)),dot(dFdy(t),dFdy(t))))); }` : ''}\nif(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>smoothstep(uC*${(.62 * thin).toFixed(2)},uC*${(1.02 * thin).toFixed(2)},vEye)) discard;`).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*vec3(.86,.95,.5)*${glow.toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `leaf-${sway}-${fade}-${glow}-${thin}-${!!tex}`;
  return m;
}

/** The sky is a photographed South African afternoon, turned so its sun matches the scene light. */
const SKY = `uniform sampler2D uNoise, uSky; uniform float uT; uniform vec3 uSun;
vec3 skyColor(vec3 n){ float u=.5986+(atan(n.x,-n.z)-atan(uSun.x,-uSun.z))/6.28318, v=acos(clamp(n.y,-1.,1.))/3.14159/.5625; vec3 c=texture2D(uSky,vec2(u,1.-min(v,.93))).rgb; float s=max(dot(n,uSun),0.); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.88); return c*mix(1.15,.85,clamp(n.y*2.,0.,1.))+vec3(1.,.66,.32)*(pow(s,10.)*.13+pow(s,140.)*.6); }`;
export function skyMaterial() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uNoise: noiseMap, uSky: { value: tex.sky }, uT: time, uSun: { value: SUN } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: SKY + `varying vec3 d;void main(){vec3 n=normalize(d),c=skyColor(n);c*=1.+2.2*smoothstep(.55,1.,min(c.r,min(c.g,c.b)));c+=vec3(9.,7.4,5.)*smoothstep(.9985,.9998,dot(n,uSun));gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
export function waterMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `varying vec3 w, u; attribute vec3 uv2x;
      #include <fog_pars_vertex>
      void main(){u=uv2x;w=position;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: SKY + `varying vec3 w, u;
      #include <fog_pars_fragment>
      vec2 slope(vec2 p, float e){ float h=texture2D(uNoise,p).r; return vec2(texture2D(uNoise,p+vec2(e,0.)).r-h,texture2D(uNoise,p+vec2(0.,e)).r-h)/e; }
      void main(){ vec2 p=w.xz; float D=distance(cameraPosition,w), near=1./(1.+D*.035), ford=u.z;
      // Broad swell, wind ripples and fine chop, all drifting downstream.
      vec2 s=slope(p*.028+vec2(.003,.014)*uT,.006)*.010+slope(p*.11+vec2(-.012,.03)*uT,.006)*.013*near+slope(p*.41+vec2(.03,.06)*uT,.006)*(.008+.012*ford)*near*near;
      vec4 c=texture2D(uNoise,p*.018-vec2(0.,.006)*uT), b=texture2D(uNoise,p*.13+vec2(-.018,.034)*uT); vec3 n=normalize(vec3(-s.x,1.,-s.y)), V=normalize(cameraPosition-w);
      float F=.02+.98*pow(1.-max(dot(n,V),0.),5.); vec3 r=reflect(-V,n); r.y=abs(r.y)+.015; r=normalize(r); vec3 sky=skyColor(r); sky=mix(vec3(dot(sky,vec3(.33))),sky,.8);
      float dp=max(0.,u.y+(b.r-.5)*.12), bank=smoothstep(.1,1.5,dp); vec3 refl=mix(vec3(.075,.085,.035),sky,smoothstep(.015,.14+.1*c.r,r.y));
      vec3 deep=mix(vec3(.20,.155,.08),vec3(.055,.07,.036),bank*(1.-ford*.75))*(.75+.6*c.r); vec3 col=mix(deep,refl,clamp(F,0.,1.));
      col+=vec3(1.,.82,.56)*(pow(max(dot(r,uSun),0.),420.)*9.+pow(max(dot(r,uSun),0.),40.)*.22);
      float foam=smoothstep(.1,.02,dp)*smoothstep(.45,.7,b.a)*.35+ford*smoothstep(.1,.3,dp)*smoothstep(.62,.86,b.a+(b.r-.5)*.4)*.3; col=mix(col,vec3(.62,.58,.48),foam);
      gl_FragColor=vec4(col,clamp(smoothstep(0.,.16,dp)*mix(.5,.96,bank)+foam*.3,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`, onBeforeCompile(s) { Object.assign(s.uniforms, { uNoise: noiseMap, uSky: { value: tex.sky }, uT: time, uSun: { value: SUN } }); } });
}
/** Soft dark discs that ground objects where real shadows are too faint. */
export function contactMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=length(u);gl_FragColor=vec4(.05,.03,.01,.5*smoothstep(1.,.1,d));}' });
}
/** Scanned rock: photo texture and normal map. */
export const rockMaterial = () => new THREE.MeshStandardMaterial({ map: tex.rock, normalMap: tex.rockN, roughness: .92 });
export const barkMaterial = map => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .95, color: '#fff2e0' });
