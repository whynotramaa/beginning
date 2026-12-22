import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { U, LAMPS } from './materials.js';
import { smooth } from './layout.js';

const col = (h) => new THREE.Color(h);
const KEYS = [
  { top: col('#050c18'), low: col('#0c1622'), sun: col('#8fb0e8'), sunI: 0.12, dir: [0.35, 0.8, 0.5], hs: col('#5f7aa5'), hg: col('#1a1c18'), hI: 0.13, fog: col('#0c1520'), den: 0.0105, lamp: 1, stars: 1, glow: 0, env: 0.035, exp: 1.12 },
  { top: col('#42608c'), low: col('#949aa8'), sun: col('#ffc58a'), sunI: 0.95, dir: [0.78, 0.34, -0.12], hs: col('#a7aebd'), hg: col('#564c40'), hI: 1.75, fog: col('#7f8791'), den: 0.0024, lamp: 0.2, stars: 0, glow: 1, env: 0.1, exp: 1.02 },
  { top: col('#2f6bb5'), low: col('#b5cde0'), sun: col('#fff3e2'), sunI: 3.6, dir: [0.45, 0.8, 0.42], hs: col('#b9d2f2'), hg: col('#6f6650'), hI: 2, fog: col('#b3c3d1'), den: 0.0016, lamp: 0, stars: 0, glow: 0.25, env: 0.12, exp: 0.85 },
];

export class Atmosphere {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene;
    this.sun = new THREE.DirectionalLight('#fff', 1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    const c = this.sun.shadow.camera; c.left = c.bottom = -42; c.right = c.top = 42; c.near = 1; c.far = 190;
    this.hemi = new THREE.HemisphereLight('#fff', '#444', 1);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.cur = Object.fromEntries(Object.entries(KEYS[0]).map(([k, v]) => [k, v.isColor ? v.clone() : Array.isArray(v) ? [...v] : v]));
    this.dir = new THREE.Vector3();
    this.lamps = []; this.dyn = []; this.lampT = 0; this.tod = -1;

    this.skyU = { uTop: U.uSkyTop, uLow: U.uSkyLow, uSun: { value: this.dir }, uGlow: { value: 0 }, uStars: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 uTop,uLow,uSun;uniform float uGlow,uStars;
float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float e=max(v.y,0.);vec3 c=mix(uLow,uTop,pow(e,.52));
float s=max(dot(v,normalize(uSun)),0.);c+=uGlow*(vec3(1.,.72,.42)*pow(s,5.)*.3+vec3(1.,.85,.6)*pow(s,60.)*.5);
vec2 q=v.xz/(e+.18)*1.5;float cl=vn(q)*.5+vn(q*2.1+3.)*.3+vn(q*4.7)*.2;c=mix(c,c*1.12+uLow*.1,smoothstep(.5,.85,cl)*smoothstep(0.,.25,e)*.6);
vec3 g=v*150.,gi=floor(g);float st=step(.9988,h(gi))*smoothstep(.2,.0,length(fract(g)-.5))*smoothstep(.1,.5,e);c+=uStars*st*vec3(.16,.18,.22)*h(gi+3.);
gl_FragColor=vec4(c,1.);}`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);

    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.fogU = {
      tColor: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, tDiffuse: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
      uFog: { value: new THREE.Color() }, uDen: { value: 0.01 }, uScat: { value: 0 }, uHurt: { value: 0 }, uLamp: U.uLamp, uLampC: U.uLampC, uLampD: U.uLampD,
    };
    const fogMat = new THREE.ShaderMaterial({
      uniforms: this.fogU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D tColor,tDepth;uniform mat4 uInv;uniform vec3 uCam,uFog;uniform float uDen,uScat,uHurt;
uniform vec4 uLamp[${LAMPS}];uniform vec3 uLampC[${LAMPS}];uniform vec4 uLampD[${LAMPS}];
void main(){vec3 c=texture2D(tColor,u).rgb;float z=texture2D(tDepth,u).r;
vec4 w=uInv*vec4(u*2.-1.,min(z,.99999)*2.-1.,1.);vec3 p=w.xyz/w.w,d=p-uCam;float L=length(d);d/=L;if(z>.99999)L=900.;
float Lf=min(L,34./max(d.y,1e-3));float f=1.-exp(-uDen*Lf*(1.+.25*uDen*Lf));c=mix(c,uFog,f);
vec3 s=vec3(0.);float D=min(Lf,220.);
for(int i=0;i<${LAMPS};i++){float I=uLamp[i].w;if(I<=0.)continue;vec3 q=uCam-uLamp[i].xyz;float b=dot(d,q),cc=dot(q,q);float k=inversesqrt(max(cc-b*b,.0)+.1);
float l=k*(atan((D+b)*k)-atan(b*k));vec3 cp=q+d*clamp(-b,0.,D);float r=length(cp)+.001;
float m=uLampD[i].w<-1.5?.5:mix(.12,1.,smoothstep(uLampD[i].w-.15,uLampD[i].w+.75,dot(cp/r,uLampD[i].xyz)));
s+=uLampC[i]*vec3(.86,.97,1.1)*I*l*m*exp(-max(-b,0.)*uDen*1.6);}
c+=s*uScat;
vec2 v=u-.5;float vg=smoothstep(1.05,.28,length(v*vec2(1.,.92)));c*=mix(.62,1.,vg);
c=mix(c,vec3(.35,.01,.0),uHurt*smoothstep(.25,.75,length(v)));
gl_FragColor=vec4(c,1.);}`,
    });
    this.comp = new EffectComposer(renderer);
    const pass = new ShaderPass(fogMat); pass.needsSwap = true;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.6, 1.0);
    this.comp.addPass(pass); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  }
  resize(w, h, pr) {
    this.r.setPixelRatio(pr); this.r.setSize(w, h);
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    this.rt.setSize(W, H); this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
  }
  setTime(t) {
    if (Math.abs(t - this.tod) < 0.002) return false;
    this.tod = t;
    const i = Math.min(1, Math.floor(t)), f = t - i, a = KEYS[i], b = KEYS[i + 1], c = this.cur;
    for (const k in a) { if (a[k].isColor) c[k].copy(a[k]).lerp(b[k], f); else if (Array.isArray(a[k])) c[k] = a[k].map((v, j) => v + (b[k][j] - v) * f); else c[k] = a[k] + (b[k] - a[k]) * f; }
    this.dir.set(...c.dir).normalize();
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI; this.hemi.color.copy(c.hs); this.hemi.groundColor.copy(c.hg); this.hemi.intensity = c.hI;
    U.uSkyTop.value.copy(c.top); U.uSkyLow.value.copy(c.low); this.skyU.uGlow.value = c.glow; this.skyU.uStars.value = c.stars;
    this.fogU.uFog.value.copy(c.fog); this.fogU.uDen.value = c.den; this.fogU.uScat.value = 0.00021 * c.lamp;
    this.r.toneMappingExposure = c.exp; this.scene.environmentIntensity = c.env;
    this.shadowKey = '';
    return true;
  }
  update(dt, cam, focus, force) {
    const clear = 1 - 0.62 * smooth(34, 14, cam.position.z) * this.cur.lamp;
    this.fogU.uDen.value = this.cur.den * clear; this.fogU.uScat.value = 0.00016 * this.cur.lamp * clear;
    this.lampT -= dt;
    if (this.lampT <= 0) {
      this.lampT = 0.2;
      this.near = this.lamps.map((l) => [(l.p[0] - cam.position.x) ** 2 + (l.p[2] - cam.position.z) ** 2, l]).sort((a, b) => a[0] - b[0]).slice(0, LAMPS - 3).map((x) => x[1]);
    }
    const put = (i, l, k) => {
      if (!l || !(l.I * k > 0)) { U.uLamp.value[i].w = 0; return; }
      U.uLamp.value[i].set(l.p[0], l.p[1], l.p[2], l.I * k); U.uLampC.value[i].set(...l.c); U.uLampD.value[i].set(l.d[0], l.d[1], l.d[2], l.w);
    };
    for (let i = 0; i < 3; i++) put(i, this.dyn[i], 1);
    for (let i = 3; i < LAMPS; i++) put(i, this.near[i - 3], this.cur.lamp);
    const g = 7, kx = Math.round(focus.x / g), kz = Math.round(focus.z / g), key = `${kx},${kz}`;
    if (key !== this.shadowKey || force) {
      this.shadowKey = key;
      this.sun.target.position.set(kx * g, 0, kz * g); this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 95);
    }
    this.r.shadowMap.needsUpdate = true;
  }
  render(cam) {
    this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(this.scene, cam); this.r.setRenderTarget(null);
    this.fogU.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); this.fogU.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    this.comp.render();
  }
}
