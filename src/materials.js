import * as THREE from 'three';
import { rng, roadGlsl } from './layout.js';

export const LAMPS = 14;
const arr = (f) => Array.from({ length: LAMPS }, f);
export const U = {
  uLamp: { value: arr(() => new THREE.Vector4(0, -999, 0, 0)) },
  uLampC: { value: arr(() => new THREE.Vector3()) },
  uLampD: { value: arr(() => new THREE.Vector4(0, -1, 0, -2)) },
  uTime: { value: 0 },
  uSkyTop: { value: new THREE.Color() },
  uSkyLow: { value: new THREE.Color() },
};

const lampGlsl = `
varying vec3 vWp;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampC[${LAMPS}]; uniform vec4 uLampD[${LAMPS}];
uniform float uTime; uniform vec3 uSkyTop; uniform vec3 uSkyLow;`;

export function lit(mat, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime;`)
      .replace('#include <project_vertex>', `
${o.wind ? `{ vec3 ip=vec3(0.);
#ifdef USE_INSTANCING
ip=instanceMatrix[3].xyz;
#endif
float w_=${o.wind.toFixed(3)}*max(transformed.y,0.); float t_=uTime*1.1+ip.x*.3+ip.z*.2;
transformed.x+=w_*(sin(t_)+.5*sin(t_*2.7+position.x*2.+position.y)); transformed.z+=w_*(cos(t_*.8)+.5*sin(t_*3.1+position.z*2.)); }` : ''}
#include <project_vertex>
vec4 wp_=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp_=instanceMatrix*wp_;
#endif
vWp=(modelMatrix*wp_).xyz;`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${lampGlsl}\n${o.head || ''}`);
    if (o.map) f = f.replace('#include <map_fragment>', o.map);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough}`);
    if (o.foliage) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal}`);
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  float gls=1.-roughnessFactor; vec3 V_=normalize(vViewPosition);
  for(int i=0;i<${LAMPS};i++){
    float I=uLamp[i].w; if(I<=0.) continue;
    vec3 d=uLamp[i].xyz-vWp; float r2=dot(d,d); vec3 l=d*inversesqrt(r2);
    float a=min(I/(r2+.6),I*.045)*smoothstep(2300.,300.,r2)*smoothstep(uLampD[i].w,uLampD[i].w+.4,dot(-l,uLampD[i].xyz));
    vec3 L=normalize((viewMatrix*vec4(l,0.)).xyz);
    ${o.foliage ? 'float n_=.05+.6*max(dot(normal,L),0.)+.25*pow(max(dot(-V_,L),0.),3.); a*=exp(-max(length(d.xz)-5.,0.)*.13);' : 'float n_=max(dot(normal,L),0.);'}
    ${o.dapple ? 'a*=mix(1.,dapple_(vWp.xz),.55);' : ''}
    reflectedLight.directDiffuse+=uLampC[i]*a*n_*diffuseColor.rgb*RECIPROCAL_PI*(1.-metalnessFactor);
    ${o.foliage ? 'reflectedLight.directSpecular+=uLampC[i]*a*pow(max(dot(normalize(normal+(diffuseColor.rgb-.05)*2.),normalize(L+V_)),0.),14.)*1.1*diffuseColor.g*diffuseColor.rgb;' : `vec3 H=normalize(L+V_); float p_=mix(6.,240.,gls*gls);
    vec3 F0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor); F0+=(1.-F0)*pow(1.-max(dot(H,V_),0.),5.);
    reflectedLight.directSpecular+=uLampC[i]*a*n_*F0*pow(max(dot(normal,H),0.),p_)*(p_+8.)*.0398*mix(.25,1.,gls);`}
  }
  ${o.end || ''}
}`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => JSON.stringify(o);
  return mat;
}

const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export function tex(c, { srgb = true, rx = 1, ry = rx, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

function noiseField(n, seed, base, oct) {
  const out = new Float32Array(n * n), r = rng(seed);
  let amp = 1, tot = 0;
  for (let o = 0, f = base; o < oct; o++, f *= 2, amp *= 0.55) {
    const g = Float32Array.from({ length: f * f }, r);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x / n) * f, v = (y / n) * f, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % f, j1 = (j + 1) % f;
      out[y * n + x] += amp * ((g[j * f + i] * (1 - s) + g[j * f + i1] * s) * (1 - t) + (g[j1 * f + i] * (1 - s) + g[j1 * f + i1] * s) * t);
    }
    tot += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

function surface(n, fn, bump = 2) {
  const [c, g] = cv(n), [c2, g2] = cv(n), im = g.createImageData(n, n), nm = g2.createImageData(n, n), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, [r, gg, b, h] = fn(x, y, i);
    im.data.set([r, gg, b, 255], i * 4);
    H[i] = h;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * bump, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * bump, k = 1 / Math.hypot(dx, dy, 1);
    nm.data.set([(-dx * k * 0.5 + 0.5) * 255, (dy * k * 0.5 + 0.5) * 255, (k * 0.5 + 0.5) * 255, 255], (y * n + x) * 4);
  }
  g.putImageData(im, 0, 0);
  g2.putImageData(nm, 0, 0);
  return { map: tex(c), normalMap: tex(c2, { srgb: false }) };
}

const N = 512;
const big = noiseField(N, 1, 4, 5), mid = noiseField(N, 2, 16, 4), fine = noiseField(N, 3, 128, 3);
const R = rng(9);
const speck = Float32Array.from({ length: N * N }, R);

const asphalt = surface(N, (x, y, i) => {
  const s = speck[i], g = 50 + fine[i] * 62 + big[i] * 22 + (s > 0.93 ? 46 * (s - 0.93) * 14 : 0) - (s < 0.08 ? 16 : 0);
  return [g * 1.0, g * 0.985, g * 0.96, fine[i] * 1.2 + s * 0.35];
}, 2.4);
const soil = surface(N, (x, y, i) => {
  const v = 0.45 + big[i] * 0.55 + fine[i] * 0.5 - 0.35, l = speck[i] > 0.975;
  return l ? [150, 112, 52, 1.4] : [112 * v, 84 * v, 56 * v, fine[i] * 1.6 + mid[i]];
}, 2);
const grass = surface(N, (x, y, i) => {
  const k = Math.floor(x + mid[i] * 40) * 7919 % 97 / 97, v = 0.35 + fine[i] * 0.75 + k * 0.18, d = big[i];
  return [(70 + d * 52) * v, (104 + d * 22) * v, 38 * v, fine[i] * 2 + k];
}, 2.2);
const paver = surface(N, (x, y, i) => {
  const row = Math.floor(y / 64), xx = (x + (row % 2) * 64) % N, u = xx % 128, w = y % 64, m = u < 3 || w < 3, id = ((Math.floor(xx / 128) * 31 + row * 17) % 7) / 7;
  const g = m ? 46 : 112 + id * 34 + fine[i] * 40 - 20;
  return [g, g * 0.88, g * 0.74, m ? 0 : 1.4 + fine[i] * 0.4];
}, 1.6);
export const plasterTex = surface(N, (x, y, i) => {
  const v = 222 + mid[i] * 26 + fine[i] * 14 - Math.max(0, big[i] - 0.58) * 90;
  return [v, v * 0.99, v * 0.97, fine[i] * 0.7 + mid[i] * 0.7];
}, 1.2);
export const concreteTex = surface(N, (x, y, i) => {
  const v = 120 + big[i] * 110 + fine[i] * 40 - (speck[i] > 0.996 ? 60 : 0);
  return [v, v * 0.985, v * 0.95, fine[i] + mid[i]];
}, 1.4);
export const brickTex = surface(N, (x, y, i) => {
  const row = Math.floor(y / 32), xx = (x + (row % 2) * 32) % N, m = xx % 64 < 3 || y % 32 < 3, id = ((Math.floor(xx / 64) * 13 + row * 29) % 11) / 11, v = 0.72 + id * 0.3 + fine[i] * 0.3 - 0.15;
  return m ? [88, 74, 68, 0] : [150 * v, 62 * v, 50 * v, 1.5 + fine[i] * 0.5];
}, 1.5);
export const tileTex = surface(N, (x, y, i) => {
  const m = x % 64 < 3 || y % 64 < 3, id = ((Math.floor(x / 64) * 13 + Math.floor(y / 64) * 29) % 9) / 9, v = 0.8 + id * 0.25 + big[i] * 0.2 - 0.1;
  return m ? [150, 170, 180, 0] : [52 * v, 124 * v, 178 * v, 1.2];
}, 1.2);
export const barkTex = surface(N, (x, y, i) => {
  const s = mid[(Math.floor(y / 5) * N + x) % (N * N)], v = 0.45 + s * 0.7 + fine[i] * 0.25;
  return [128 * v, 112 * v, 92 * v, s * 4 + fine[i]];
}, 2);
export const metalTex = surface(N, (x, y, i) => { const v = 205 + fine[i] * 30 + big[i] * 20; return [v, v, v, fine[i] * 0.3]; }, 0.8);

export function pbr(t, color, o = {}, l = {}) {
  const { scale = 1, bump = t === plasterTex ? 0.3 : 1, ...rest } = o, m = { roughness: 0.85, ...rest, color };
  if (t) {
    m.map = t.map.clone(); m.normalMap = t.normalMap.clone();
    for (const x of [m.map, m.normalMap]) { x.repeat.set(scale, scale); x.needsUpdate = true; }
    m.normalScale = new THREE.Vector2(bump, bump);
  }
  return lit(new THREE.MeshStandardMaterial(m), l);
}

const dapple = `
float h2_(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2_(i),h2_(i+vec2(1,0)),f.x),mix(h2_(i+vec2(0,1)),h2_(i+vec2(1,1)),f.x),f.y);}
float dapple_(vec2 p){float n=vn_(p*.55)*.5+vn_(p*1.7+7.)*.3+vn_(p*4.3)*.2;return smoothstep(.3,.62,n);}`;

export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, map: asphalt.map });
  const o = {
    dapple: true,
    head: `${dapple}\n${roadGlsl}
uniform sampler2D tSoil,tGrass,tPaver,tAN,tSN,tPN; float mRoad,mPav,mGrass; float wet_;`,
    map: `
vec2 gp=vWp.xz; float n1=vn_(gp*.35),n2=vn_(gp*2.2+3.);
float rd=road_(gp); mRoad=1.-smoothstep(-.03,.03,rd);
mPav=step(-7.4,gp.x)*step(gp.x,-5.)*step(13.5,gp.y)*(1.-mRoad);
vec3 as=texture2D(map,gp*.42).rgb*mix(.72,1.08,vn_(gp*.09))*mix(.8,1.,vn_(gp*vec2(1.2,.05)+9.));
as*=mix(1.,texture2D(map,gp*.057).g*4.4+.35,.5)*mix(.75,1.25,smoothstep(.02,.09,texture2D(map,gp*1.7).g)); as*=vec3(.74,.70,.65);
float edge=smoothstep(-1.3,.0,rd+n2*.55-.2); as=mix(as,texture2D(tSoil,gp*.3).rgb*.8,edge*.6);
vec3 so=texture2D(tSoil,gp*.27).rgb, gr=texture2D(tGrass,gp*.37).rgb;
float lawn=smoothstep(-24.,-32.,gp.y);
mGrass=smoothstep(.62-.42*lawn,.78-.38*lawn,n1*.65+n2*.35);
vec3 c_=mix(so,gr,mGrass);
c_=mix(c_,mix(texture2D(tPaver,gp*.42).rgb*.5,so,smoothstep(.62,.8,n1*.5+n2*.5)*.7),mPav);
c_*=mix(.72,1.,lawn); c_=mix(c_,as,mRoad); diffuseColor.rgb*=c_;
wet_=mRoad*smoothstep(.45,.75,vn_(gp*.16+4.));`,
    rough: 'roughnessFactor=mix(.96,mix(.78,.5,wet_),mRoad);',
    normal: `
vec3 tn=mix(mix(texture2D(tSN,gp*.27).xyz,texture2D(tPN,gp*.42).xyz,mPav),texture2D(tAN,gp*.42).xyz,mRoad)*2.-1.;
normal=normalize(normal+(viewMatrix*vec4(tn.x,0.,-tn.y,0.)).xyz*mix(.75,.45,mRoad));`,
  };
  lit(m, o);
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSoil: { value: soil.map }, tGrass: { value: grass.map }, tPaver: { value: paver.map }, tAN: { value: asphalt.normalMap }, tSN: { value: soil.normalMap }, tPN: { value: paver.normalMap } });
    base(s);
  };
  return m;
}
export const lawnMaterial = () => pbr(grass, '#ffffff', { scale: 0.37, roughness: 1 });

export function leafTexture(seed, cols, n = 46, wide = 0.42, size = 1, wild = 0) {
  const S = 512, [c, g] = cv(S), r = rng(seed);
  g.lineCap = 'round';
  const leaf = (x, y, a, len, col) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const w = len * wide * (0.85 + r() * 0.3), gr = g.createLinearGradient(0, -w, 0, w);
    gr.addColorStop(0, col[0]); gr.addColorStop(0.5, col[1]); gr.addColorStop(1, col[2]);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.25, -w * 0.75, len * 0.7, -w * 0.6, len, 0); g.bezierCurveTo(len * 0.7, w * 0.6, len * 0.25, w * 0.75, 0, 0); g.fill();
    g.strokeStyle = 'rgba(235,240,190,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.94, 0); g.stroke();
    g.restore();
  };
  const twig = (x, y, a, len, k) => {
    g.strokeStyle = '#4a3d28'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y);
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    g.lineTo(ex, ey); g.stroke();
    for (let i = 0; i < k; i++) {
      const t = (i + 1) / k, s = i % 2 ? 1 : -1;
      leaf(x + (ex - x) * t + (r() - 0.5) * wild * 50, y + (ey - y) * t + (r() - 0.5) * wild * 50, a + s * (0.95 - t * 0.6) + (r() - 0.5) * (0.4 + wild * 2.4), (36 + r() * 24) * size, cols[(r() * cols.length) | 0]);
    }
  };
  for (const [a, l] of [[-1.57, 400], [-2.25, 270], [-0.9, 270], [-2.75, 170], [-0.4, 170]]) twig(S / 2, S - 26, a, l, Math.round((n * l) / 1000) + 2);
  const im = g.getImageData(0, 0, S, S), d = im.data, q = cols[0][1], fr = parseInt(q.slice(1, 3), 16), fg = parseInt(q.slice(3, 5), 16), fb = parseInt(q.slice(5, 7), 16);
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export function textTexture(w, h, draw) { const [c, g] = cv(w, h); draw(g, w, h); return tex(c, { wrap: false }); }
