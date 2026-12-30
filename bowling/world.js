// 배경: Blender에서 빛까지 계산해 둔 3D 모델을 불러와 보여 준다.
import * as THREE from 'three';

export const mood = { night: { value: 0 }, clipY: { value: -99 }, lp: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, -50, 0)) }, lc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) } };
const LIT = `uniform float night; uniform vec3 lp[4]; uniform vec3 lc[4];
vec3 lit(vec3 c, vec3 w){ vec3 t=mix(vec3(1.),vec3(.30,.34,.60),night), a=vec3(0.); for(int i=0;i<4;i++){ float d=length(lp[i]-w); a+=lc[i]/(1.+d*d*.07);} return c*t+(c+.05)*a; }`;
export const baked = new THREE.ShaderMaterial({
  uniforms: { ...mood }, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: 'attribute vec3 tone; varying vec3 vC,vW; void main(){ vC=tone; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vC,vW; uniform float clipY; ${LIT} void main(){ if(vW.y<clipY) discard; gl_FragColor=vec4(lit(vC,vW),1.); }`,
});

export async function mesh(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await r.arrayBuffer(), d = new DataView(b);
  const n = d.getUint32(0, true), t = d.getUint32(4, true), f = (i) => d.getFloat32(8 + i * 4, true), lo = [f(0), f(1), f(2)], hi = [f(3), f(4), f(5)];
  const g = new THREE.BufferGeometry(); let o = 32;
  g.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(b, o, n * 3), 3, true)); o += n * 6;
  g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(b, o, n * 3), 3, true)); o += n * 3; o += (4 - (o - 32) % 4) % 4;
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o, t), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.87);
  const m = new THREE.Mesh(g, baked); m.position.set(...lo); m.scale.set(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); return m;
}

/* 광택 있는 레인: 위에서 본 나무 결 + 거울처럼 비친 장면 */
const mirrorT = new THREE.WebGLRenderTarget(1024, 576, { type: THREE.UnsignedByteType, samples: 0 }), mirrorM = new THREE.Matrix4(), mirrorC = new THREE.PerspectiveCamera();
export function laneMesh(tex, half, z0, z1) {
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 16; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const len = z0 - z1, m = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, len), new THREE.ShaderMaterial({
    uniforms: { ...mood, map: { value: tex }, refl: { value: mirrorT.texture }, rm: { value: mirrorM } }, toneMapped: false,
    vertexShader: 'uniform mat4 rm; varying vec2 vU; varying vec4 vR; varying vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vR=rm*w; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map,refl; varying vec2 vU; varying vec4 vR; varying vec3 vW; ${LIT}
void main(){ vec3 c=lit(texture2D(map,vU).rgb,vW); vec2 q=vR.xy/vR.w; vec3 r=vec3(0.); float b=.0022;
for(int i=-2;i<=2;i++){ r+=texture2D(refl,q+vec2(0.,float(i)*b*2.)).rgb*.12; r+=texture2D(refl,q+vec2(b*float(i),0.)).rgb*.08; }
float f=1.-normalize(cameraPosition-vW).y; gl_FragColor=vec4(mix(c,r,.07+.36*f*f*f*f),1.); }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, 0, (z0 + z1) / 2); return m;
}
export function mirror(renderer, scene, cam, hide) {
  const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), d = cam.getWorldDirection(new THREE.Vector3());
  mirrorC.position.set(p.x, -p.y, p.z); mirrorC.up.set(0, -1, 0); mirrorC.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); mirrorC.updateMatrixWorld(); mirrorC.projectionMatrix.copy(cam.projectionMatrix); mirrorC.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  mirrorM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorC.projectionMatrix).multiply(mirrorC.matrixWorldInverse);
  const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); mood.clipY.value = 0.004; const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(mirrorT); renderer.clear(); renderer.render(scene, mirrorC); renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = sh; mood.clipY.value = -99; hide.forEach((o, i) => { o.visible = was[i]; });
}

export function sky(low, mid, top) {
  const v = (h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  const m = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), new THREE.ShaderMaterial({ uniforms: { ...mood, a: { value: v(low) }, b: { value: v(mid) }, c: { value: v(top) } }, side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c; uniform float night; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
void main(){ vec3 n=normalize(d); float y=n.y; vec3 s=y<.14?mix(a,b,smoothstep(-.05,.14,y)):mix(b,c,smoothstep(.14,.6,y)); vec3 k=mix(vec3(.16,.15,.36),vec3(.03,.05,.17),smoothstep(0.,.5,y));
vec3 g=floor(n*70.); float t=step(.985,h(g))*(1.-smoothstep(.1,.45,length(fract(n*70.)-.5))); gl_FragColor=vec4(mix(s,k+t,night),1.); }` }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}

/* 꼬마전구와 빛 번짐 */
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function dots(n, size) {
  const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(n * 3), 3), c = new THREE.BufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('position', p); g.setAttribute('ink', c);
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { map: { value: glowTex }, h: { value: 720 }, size: { value: size } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute vec4 ink; varying vec4 vI; uniform float h,size; void main(){ vI=ink; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=ink.a<=0.?0.:min(h*.12,size*h*projectionMatrix[1][1]/-v.z*(.35+.65*ink.a)); }',
    fragmentShader: 'uniform sampler2D map; varying vec4 vI; void main(){ float a=texture2D(map,gl_PointCoord).r*texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vI.rgb*a*vI.a,1.); }' }));
  m.frustumCulled = false; return { m, p, c };
}
const hsl = (h, l = 0.6) => new THREE.Color().setHSL(((h % 1) + 1) % 1, 1, l, THREE.LinearSRGBColorSpace);
export function bulbs(list) {
  const g = new THREE.Group(), inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshBasicMaterial({ toneMapped: false }), list.length), glow = dots(list.length, 0.42), M = new THREE.Matrix4(), warm = new THREE.Color(1, 0.84, 0.6), c = new THREE.Color();
  list.forEach(([x, y, z, r], i) => { inst.setMatrixAt(i, M.makeScale(r, r * 1.2, r).setPosition(x, y, z)); glow.p.setXYZ(i, x, y, z); }); inst.frustumCulled = false; g.add(inst, glow.m);
  g.tick = (t, party) => { for (let i = 0; i < list.length; i++) { const w = 0.75 + 0.25 * Math.sin(t * 6 - list[i][2] * 1.1); c.copy(warm); if (party > 0) c.lerp(hsl(list[i][2] * 0.06 + t * 0.45), party); inst.setColorAt(i, c); glow.c.setXYZW(i, c.r, c.g, c.b, (0.28 + 0.6 * mood.night.value) * (party ? w : 1)); } inst.instanceColor.needsUpdate = glow.c.needsUpdate = true; };
  g.glow = glow.m; return g;
}

/* 폭죽, 회전 조명 */
export class Party {
  constructor(scene) {
    this.n = 4200; this.d = dots(this.n, 0.26); this.v = new Float32Array(this.n * 3); this.life = new Float32Array(this.n); this.max = new Float32Array(this.n).fill(1); this.i = 0; this.rockets = []; scene.add(this.d.m); this.d.m.renderOrder = 5;
    this.beams = new THREE.Group(); scene.add(this.beams); this.level = 0; this.want = 0; this.lamp = 0; this.gold = 0;
    const geo = new THREE.ConeGeometry(1.5, 16, 28, 1, true).translate(0, -8, 0).rotateX(Math.PI);
    for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ink: { value: new THREE.Color() }, a: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'varying float y; varying vec3 n,e; void main(){ y=position.y/16.; vec4 v=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-v.xyz); gl_Position=projectionMatrix*v; }',
      fragmentShader: 'uniform vec3 ink; uniform float a; varying float y; varying vec3 n,e; void main(){ float s=pow(abs(dot(normalize(n),normalize(e))),1.6); gl_FragColor=vec4(ink*a*s*pow(1.-y,1.5),1.); }' })); this.beams.add(m); }
  }
  spark(x, y, z, vx, vy, vz, c, life) { const i = this.i; this.i = (i + 1) % this.n; this.d.p.setXYZ(i, x, y, z); this.v.set([vx, vy, vz], i * 3); this.life[i] = this.max[i] = life; this.d.c.setXYZW(i, c.r, c.g, c.b, 1); }
  flash(x, y, z, c, k) { const i = this.lamp = (this.lamp + 1) % 3; mood.lp.value[i].set(x, y, z); mood.lc.value[i].set(c.r, c.g, c.b).multiplyScalar(k); }
  burst(x, y, z, hue, n = 130, sp = 5) {
    const ring = Math.random() < 0.3, c1 = hsl(hue, 0.6), c2 = hsl(hue + 0.12, 0.72);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (ring ? 1 : 0.75 + Math.random() * 0.3); this.spark(x, y, z, (ring ? Math.cos(a) : q * Math.cos(a)) * s, (ring ? Math.sin(a) : u) * s, (ring ? 0.1 * u : q * Math.sin(a)) * s, i % 3 ? c1 : c2, 1.1 + Math.random() * 0.8); }
    this.flash(x, y - 1, z + 2, c1, 0.9);
  }
  fountain(x, y, z, hue) { for (let i = 0; i < 4; i++) this.spark(x, y, z, (Math.random() - 0.5) * 1.4, 5 + Math.random() * 3, (Math.random() - 0.5) * 1.4, hsl(hue + Math.random() * 0.1, 0.5), 0.6 + Math.random() * 0.5); }
  place(z, y, w) { this.beams.children.forEach((m, k) => m.position.set((k % 2 ? 1 : -1) * w * (0.55 + 0.22 * (k >> 1)), y, z - (k >> 1) * 0.5)); }
  tick(dt, t) {
    const { p, c } = this.d; let live = false;
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) continue; live = true; this.life[i] -= dt; const j = i * 3, dr = Math.exp(-1.5 * dt); this.v[j] *= dr; this.v[j + 1] = this.v[j + 1] * dr - 2.6 * dt; this.v[j + 2] *= dr; p.setXYZ(i, p.getX(i) + this.v[j] * dt, p.getY(i) + this.v[j + 1] * dt, p.getZ(i) + this.v[j + 2] * dt); const k = Math.max(0, this.life[i] / this.max[i]); c.setW(i, k * (k < 0.4 ? 0.6 + 0.4 * Math.sin(t * 40 + i) : 1)); }
    if (live || this.live) p.needsUpdate = c.needsUpdate = true; this.live = live; this.d.m.visible = live;
    for (let i = 0; i < 3; i++) mood.lc.value[i].multiplyScalar(Math.exp(-2.6 * dt));
    this.level += (this.want - this.level) * Math.min(1, dt * 3); this.beams.visible = this.level > 0.01;
    if (this.beams.visible) this.beams.children.forEach((m, k) => { m.rotation.set(-0.22 + 0.22 * Math.sin(t * 1.3 + k), 0, (k % 2 ? 1 : -1) * (0.1 + 0.42 * Math.sin(t * 1.1 + k * 0.9))); m.material.uniforms.a.value = 0.42 * this.level; m.material.uniforms.ink.value.copy(this.gold ? hsl(0.11 + 0.03 * Math.sin(k), 0.62) : hsl(k / 8 + t * 0.12, 0.6)); });
  }
}

/* 구경하는 동물들 */
export async function beasts() {
  const kinds = ['fox', 'bear', 'rabbit', 'badger'], out = {};
  await Promise.all(kinds.map(async (k) => { out[k] = await Promise.all([mesh(`bk/${k}.data`), mesh(`bk/${k}_l.data`), mesh(`bk/${k}_r.data`)]); })); return out;
}
export function makeBeast(parts, x, y, z, s = 1) {
  const g = new THREE.Group(), arms = []; g.position.set(x, y, z); g.scale.setScalar(s); g.add(parts[0].clone());
  [parts[1], parts[2]].forEach((m, i) => { const sg = i ? 1 : -1, pv = new THREE.Group(), k = m.clone(), at = new THREE.Vector3(sg * 0.27, 0.74, 0.12); pv.position.copy(at); k.position.sub(at); pv.add(k); g.add(pv); arms.push(pv); });
  let joy = 0; const ph = Math.random() * 6; g.home = [x, y, z]; g.away = false; g.pose = (k, t) => arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * k * (2.35 + 0.25 * Math.sin(t * 13 + ph)); });
  g.tick = (t, dt, want) => { if (g.away) return; joy += (want - joy) * Math.min(1, dt * 6); const j = Math.abs(Math.sin(t * 6.5 + ph)); g.position.y = y + joy * j * 0.42 * s; g.scale.set(s * (1 - 0.05 * joy * j), s * (1 + 0.07 * joy * j), s); arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * joy * (2.35 + 0.3 * Math.sin(t * 13 + ph)); }); g.rotation.z = 0.02 * Math.sin(t * 1.3 + ph) + joy * 0.07 * Math.sin(t * 6.5 + ph); };
  return g;
}
