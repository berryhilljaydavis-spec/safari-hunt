import * as THREE from '../lib/three.module.min.js';
import { noiseMap, time, SUN, air } from './materials.js?v=6';

const VERT = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const DEPTH = `uniform sampler2D tDepth; uniform vec2 uNF, uTan;
float eyeZ(vec2 p){ float d=texture2D(tDepth,p).x; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec3 eyeP(vec2 p){ float z=eyeZ(p); return vec3((p*2.-1.)*uTan*z,-z); }`;
/**
 * Draws the scene to a high-range buffer, then adds soft contact shading, drifting cloud shadows, haze, glow around bright light,
 * sun shafts and film colour. `quality` 2 is everything, 1 drops contact shading, 0 draws straight to the screen.
 */
export function createPost(renderer, scene, camera) {
  const gl = renderer.getContext(), able = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quad = new THREE.Mesh(tri), flat = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; flat.add(quad);
  const shared = { tDepth: { value: null }, uNF: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uNoise: noiseMap, uT: time };
  const pass = (frag, uniforms, tone = false) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: { ...shared, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: tone });
  const half = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  let main = null; const ao = half({ type: THREE.UnsignedByteType }), ao2 = half({ type: THREE.UnsignedByteType }), b1 = half(), b2 = half(), b3 = half(), b4 = half(), rays = half();
  const px = () => ({ value: new THREE.Vector2() }), tx = () => ({ value: null });
  const mAO = pass(`${DEPTH} varying vec2 v; void main(){ vec3 p=eyeP(v); float z=-p.z; if(z>90.){ gl_FragColor=vec4(1.); return; }
    vec3 n=normalize(cross(dFdx(p),dFdy(p))); float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283, o=0., R=mix(.55,1.6,smoothstep(3.,40.,z)); 
    for(int i=0;i<9;i++){ float t=(float(i)+.5)/9.; float r=t*R/z/uTan.y*.5; a+=2.4; vec2 q=v+vec2(cos(a)*uTan.y/uTan.x,sin(a))*min(r,.12); vec3 d=eyeP(q)-p; float l=dot(d,d); o+=max(0.,dot(d,n)-.03*(1.+z*.06))/(l+.06)*smoothstep(R*R*2.5,0.,l); }
    gl_FragColor=vec4(vec3(clamp(1.-o*.3,0.,1.)),1.); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),smoothstep(55.,90.,z)); }`, {});
  const mBlur = pass(`${DEPTH} uniform sampler2D tA; uniform vec2 uPx; varying vec2 v; void main(){ float z=eyeZ(v), s=0., w=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec2 q=v+(vec2(x,y)+.5)*uPx; float k=max(.001,1.-abs(eyeZ(q)-z)/(z*.06+.05)); s+=texture2D(tA,q).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }`, { tA: tx(), uPx: px() });
  // Bright pixels feed the glow; the alpha channel keeps open sky near the sun for the shafts.
  const mBright = pass(`${DEPTH} uniform sampler2D tA; uniform vec2 uPx, uSun; varying vec2 v; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 s=min(texture2D(tA,v+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb,vec3(12.)); c+=s/(1.+max(s.r,max(s.g,s.b))); } c*=.25; c/=max(.06,1.-max(c.r,max(c.g,c.b))); float l=max(c.r,max(c.g,c.b)); float sky=step(uNF.y*.55,eyeZ(v)); vec2 d=(v-uSun)*vec2(uTan.x/uTan.y,1.); gl_FragColor=vec4(c*smoothstep(1.,2.6,l),sky*smoothstep(.75,.0,length(d))); }`, { tA: tx(), uPx: px(), uSun: px() });
  const mDown = pass(`uniform sampler2D tA; uniform vec2 uPx; varying vec2 v; void main(){ vec4 c=texture2D(tA,v)*.25; for(int i=0;i<4;i++){ float a=float(i)*1.5708; c+=texture2D(tA,v+vec2(cos(a),sin(a))*uPx*1.6)*.1125+texture2D(tA,v+vec2(cos(a+.785),sin(a+.785))*uPx*2.8)*.075; } gl_FragColor=c; }`, { tA: tx(), uPx: px() });
  const mRays = pass(`uniform sampler2D tA; uniform vec2 uSun; varying vec2 v; void main(){ vec2 d=(uSun-v)/22.; vec2 p=v+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float s=0.,w=1.; for(int i=0;i<20;i++){ s+=texture2D(tA,p).a*w; w*=.94; p+=d; } gl_FragColor=vec4(vec3(s/14.),1.); }`, { tA: tx(), uSun: px() });
  const mFinal = pass(`${DEPTH} uniform sampler2D tA,tAO,tB1,tB2,tB3,tRay,uNoise; uniform vec2 uPx; uniform vec3 uCam,uX,uY,uZ,uSunDir; uniform float uAO,uRay,uT,uSlow,uHeat,uNight,uMist,uHot,uLens,uGlare; uniform vec3 uHaze,uWarm; uniform vec2 uSunP; varying vec2 v;
    void main(){ vec2 q=v; vec2 m=v*2.-1.; float asp=uTan.x/uTan.y; vec2 lp=m*vec2(max(1.,asp),max(1.,1./asp)); float lr=length(lp)/.9, rim=0.; if(uLens>0.){ rim=smoothstep(.62,1.,lr); q=.5+(v-.5)*(1.-.05*lr*lr); }
      if(uHot>0.){ float far=smoothstep(45.,190.,eyeZ(q)); q+=(vec2(texture2D(uNoise,vec2(q.x*3.,q.y*9.-uT*.35)).r,texture2D(uNoise,vec2(q.x*4.+.5,q.y*7.-uT*.3)).r)-.5)*.0065*far*uHot*(1.-abs(m.y)*.5)*(1.+uLens*2.); }
      vec3 c=texture2D(tA,q).rgb;
      if(uLens>0.){ vec2 e=(v-.5)*.011*rim; c.r=mix(c.r,texture2D(tA,q+e).r,rim); c.b=mix(c.b,texture2D(tA,q-e).b,rim); if(rim>.02){ vec3 b=c; for(int i=0;i<10;i++){ float a=float(i)*2.4; b+=texture2D(tA,q+vec2(cos(a)/asp,sin(a))*sqrt(float(i)+.5)*.0055*rim).rgb; } c=mix(c,b/11.,rim); } }
      if(uSlow>0.){ vec2 k=m*dot(m,m)*.006*uSlow; c=(c+texture2D(tA,q-k).rgb*vec3(1.,.9,.8)+texture2D(tA,q-k*2.).rgb*vec3(1.,.8,.6))/vec3(3.,2.7,2.4); }
      vec3 blur=.25*(texture2D(tA,q+vec2(uPx.x,0.)).rgb+texture2D(tA,q-vec2(uPx.x,0.)).rgb+texture2D(tA,q+vec2(0.,uPx.y)).rgb+texture2D(tA,q-vec2(0.,uPx.y)).rgb); c=max(c+clamp((c-blur)*.35,-.12,.12),0.);
      vec3 e=eyeP(q); float z=-e.z; vec3 wp=uCam+uX*e.x+uY*e.y+uZ*e.z; float land=step(z,uNF.y*.55), sun=max(dot(normalize(wp-uCam),uSunDir),0.);
      if(uAO>0.) c*=mix(1.,texture2D(tAO,q).r,uAO*land);
      // Clouds drifting between the sun and the plain.
      vec2 g=(wp.xz+uSunDir.xz/uSunDir.y*(60.-wp.y))*.0023+vec2(uT*.0016,uT*.0006); float cl=smoothstep(.47,.66,texture2D(uNoise,g).r); c*=mix(vec3(1.),mix(vec3(1.05,1.02,.98),vec3(.56,.62,.74),cl*(1.-uNight*.7)),land*smoothstep(.0,12.,z+4.));
      // Haze thickens with distance, glows towards the sun and settles in low ground.
      float h=(1.-exp(-max(0.,z-14.)*.0034))*mix(1.,.55,smoothstep(0.,26.,wp.y)); c=mix(c,mix(uHaze,uWarm*1.1,(pow(sun,5.)*.85+.12)*(1.-uNight*.7)),h*.42*land);
      if(uMist>0.){ float low=smoothstep(4.,-.6,wp.y+(texture2D(uNoise,wp.xz*.012+uT*.004).r-.5)*5.); c=mix(c,mix(uHaze*1.25,uWarm,.35*(1.-uNight)),low*(1.-exp(-max(0.,z-5.)*.022))*.72*uMist*land); }
      c+=texture2D(tB1,q).rgb*.10+texture2D(tB2,q).rgb*.10+texture2D(tB3,q).rgb*.12; c+=vec3(1.,.74,.42)*texture2D(tRay,q).r*uRay;
      if(uLens>0.){ c+=vec3(1.,.8,.5)*uGlare*(.10+.5*exp(-length((v-uSunP)*vec2(asp,1.))*3.)+.22*smoothstep(.16,.0,abs(length(m+uSunP*2.-1.)-.35))); c*=1.-.75*smoothstep(.72,1.,lr); c=mix(c,vec3(.004),smoothstep(.985,1.,lr)); }
      if(uHeat>0.){ float l=dot(c,vec3(.3,.6,.1)); c=vec3(.05+.3*pow(clamp(l*.5,0.,1.),.8))+smoothstep(4.,8.,l)*3.; c*=vec3(.92,1.,.96); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*91.,vec2(12.99,78.23)))*43758.5)-.5)*.05; }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      c=gl_FragColor.rgb; float L=dot(c,vec3(.2126,.7152,.0722)); if(uHeat<.5){ c=mix(vec3(L),c,1.04); c=mix(c,pow(c,vec3(.82)),smoothstep(.45,.0,L)); c*=mix(vec3(.95,.99,1.05),vec3(1.03,1.,.95),smoothstep(.05,.7,L)); vec3 s=c*c*(3.-2.*c); c=mix(c,s,.22); }
      if(uSlow>0.){ float l2=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(l2)*vec3(1.25,.98,.6),.62*uSlow); }
      c*=1.-smoothstep(.55,1.9,dot(m,m))*.42; c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uT)*43758.5453)-.5)*.018; gl_FragColor=vec4(clamp(c,0.,1.),1.);
      #include <colorspace_fragment>
    }`, { tA: tx(), tAO: tx(), tB1: tx(), tB2: tx(), tB3: tx(), tRay: tx(), uPx: px(), uCam: { value: new THREE.Vector3() }, uX: { value: new THREE.Vector3() }, uY: { value: new THREE.Vector3() }, uZ: { value: new THREE.Vector3() }, uSunDir: { value: SUN }, uAO: { value: 1 }, uRay: { value: 0 }, uSlow: { value: 0 }, uHeat: { value: 0 }, uLens: { value: 0 }, uGlare: { value: 0 }, uSunP: px(), ...air }, true);
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); }, size = new THREE.Vector2(), sp = new THREE.Vector3(), fwd = new THREE.Vector3();
  const post = {
    quality: able ? 2 : 0, slow: 0, heat: false, lens: false,
    get target() { return post.quality ? main : null; },
    resize() {
      renderer.getDrawingBufferSize(size); const w = size.x, h = size.y; main?.depthTexture.dispose(); main?.dispose();
      main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
      const s = (t, k) => t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); s(ao, 2); s(ao2, 2); s(b1, 4); s(b2, 8); s(b3, 16); s(b4, 4); s(rays, 8);
    },
    render() {
      if (!post.quality) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.setRenderTarget(main); renderer.render(scene, camera); const t = Math.tan(camera.fov * Math.PI / 360), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      shared.tDepth.value = main.depthTexture; shared.uNF.value.set(camera.near, camera.far); shared.uTan.value.set(t * camera.aspect, t);
      sp.copy(camera.position).addScaledVector(SUN, 500).project(camera); camera.getWorldDirection(fwd); const facing = fwd.dot(SUN), sx = sp.x * .5 + .5, sy = sp.y * .5 + .5; for (const m of [mBright, mRays]) m.uniforms.uSun.value.set(sx, sy);
      const F = mFinal.uniforms; if (post.quality > 1) { run(mAO, ao); mBlur.uniforms.tA.value = ao.texture; mBlur.uniforms.uPx.value.set(1 / ao.width, 1 / ao.height); run(mBlur, ao2); }
      mBright.uniforms.tA.value = main.texture; mBright.uniforms.uPx.value.set(1 / main.width, 1 / main.height); run(mBright, b4); const down = (a, b) => { mDown.uniforms.tA.value = a.texture; mDown.uniforms.uPx.value.set(1 / a.width, 1 / a.height); run(mDown, b); }; down(b4, b1); down(b1, b2); down(b2, b3);
      const ray = Math.max(0, facing - .25) * (camera.fov > 20 ? 1 : 0); if (ray > 0) { mRays.uniforms.tA.value = b4.texture; run(mRays, rays); }
      F.tA.value = main.texture; F.tAO.value = ao2.texture; F.tB1.value = b1.texture; F.tB2.value = b2.texture; F.tB3.value = b3.texture; F.tRay.value = rays.texture; F.uPx.value.set(1 / main.width, 1 / main.height); F.uCam.value.copy(camera.position); camera.matrixWorld.extractBasis(F.uX.value, F.uY.value, F.uZ.value); F.uAO.value = post.quality > 1 ? .7 : 0; F.uRay.value = ray * .55; F.uSlow.value = post.slow; F.uLens.value = post.lens ? 1 : 0; F.uGlare.value = Math.max(0, facing - .55) * 2 * (1 - air.uNight.value); F.uSunP.value.set(sx, sy); F.uRay.value *= 1 - air.uNight.value * .85; F.uHeat.value = post.heat ? 1 : 0;
      run(mFinal, null); renderer.shadowMap.autoUpdate = auto;
    }
  };
  return post;
}
