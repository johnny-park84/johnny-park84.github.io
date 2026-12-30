// 최종 순위: 숲속 시상대에 각자의 공이 통통 올라간다
import * as THREE from 'three';
import { makeBall } from './balls.js';
const COL = { 1: ['#ffd23f', '#f0a81c'], 2: ['#8fd4f7', '#5aaee0'], 3: ['#ffa9c0', '#f07c9c'], 4: ['#a9e6a0', '#74c76d'] }, HGT = { 1: 1.12, 2: 0.78, 3: 0.52, 4: 0.3 }, Z = -5.9, R = 0.42;
const place = { 1: [0], 2: [-0.8, 0.8], 3: [0, -1.5, 1.5], 4: [-0.75, 0.75, -2.25, 2.25] };
function plate(n) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fffaf0'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, q = i % 2 ? 108 : 124; g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } g.fill(); g.fillStyle = COL[n][1]; g.font = '170px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 140); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function crown() { const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#ffc22e', metalness: 0.7, roughness: 0.2, clearcoat: 1, emissive: '#c47a00', emissiveIntensity: 0.35, side: THREE.DoubleSide }), add = (geo, mat, p, s = [1, 1, 1], r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; g.add(o); }; add(new THREE.CylinderGeometry(0.26, 0.235, 0.12, 30, 1, true), m, [0, 0, 0]); for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; add(new THREE.ConeGeometry(0.075, 0.2, 4), m, [Math.cos(a) * 0.262, 0.14, Math.sin(a) * 0.262], [1, 1, 0.35], [0, -a + Math.PI / 2, 0]); add(new THREE.SphereGeometry(0.032, 12, 9), new THREE.MeshStandardMaterial({ color: ['#ff4f6d', '#4fb4ff', '#5fd068'][i % 3], roughness: 0.2, emissive: ['#ff4f6d', '#4fb4ff', '#5fd068'][i % 3], emissiveIntensity: 0.35 }), [Math.cos(a) * 0.268, 0.25, Math.sin(a) * 0.268]); } return g; }
export class Podium {
  constructor(scene, party) { this.scene = scene; this.party = party; this.on = false; this.happy = false; }
  // list: 순위대로 [{rank, ball}], land(i): 공이 올라섰을 때, crownOn(): 왕관이 씌워졌을 때
  start(list, land, crownOn) {
    this.stop(); this.on = true; this.t = 0; this.land = land; this.crownOn = crownOn; const g = (this.g = new THREE.Group()); this.scene.add(g); const xs = place[list.length];
    const wide = Math.max(...xs) * 2 + 2.1, base = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.34, 1.75), new THREE.MeshStandardMaterial({ color: '#c98743', roughness: 0.7 })), rug = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.18, 0.03, 1.6), new THREE.MeshStandardMaterial({ color: '#e0432c', roughness: 0.9 })); base.position.set(0, 0.06, Z); rug.position.set(0, 0.245, Z); base.receiveShadow = rug.receiveShadow = true; g.add(base, rug);
    this.items = list.map((p, i) => {
      const h = HGT[p.rank], x = xs[i], [c, d] = COL[p.rank], box = new THREE.Group(), step = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, h, 44), new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })), top = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.05, 12, 44).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.5 })), lid = new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.61, 0.05, 44), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.6 }));
      step.position.y = h / 2; top.position.y = h; lid.position.y = h; step.castShadow = step.receiveShadow = lid.receiveShadow = true; const s = Math.min(0.52, h * 0.86), n = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: plate(p.rank), transparent: true })); n.position.set(0, h * 0.48, 0.675); for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 9), new THREE.MeshStandardMaterial({ color: k % 2 ? '#fffaf0' : d, roughness: 0.4 })), a = 0.35 + k * 0.4; b.position.set(Math.cos(a) * 0.645, h - 0.13, Math.sin(a) * 0.645); if (Math.abs(a - Math.PI / 2) > 0.5) box.add(b); }
      box.add(step, top, lid, n); box.position.set(x, 0.26, Z); g.add(box); const b = makeBall(R); b.wear(p.ball); b.visible = false; g.add(b); return { ...p, i, x, y: 0.26 + h + R + 0.03, box, b, at: 0.7 + (list.length - 1 - i) * 1.05 + (i === 0 && list.length > 1 ? 0.7 : 0), hit: false, sq: 0 };
    });
    this.tops = this.items.filter((p) => p.rank === 1); this.crowns = this.tops.map(() => { const c = crown(); c.visible = false; g.add(c); return c; }); this.done = this.items[0].at + 1.1; this.crowned = false;
  }
  stop() { if (this.g) { this.scene.remove(this.g); this.g.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); this.g = null; } this.on = this.happy = false; }
  // 이름표를 붙일 화면 위치(0~1)
  spot(i, cam) { const p = this.items[i], v = new THREE.Vector3(p.x, 0.1, Z + 0.95).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }
  tick(dt, clock) {
    if (!this.on) return; this.t += dt; const { t, party: P } = this;
    for (const p of this.items) {
      const u = t - p.at, step = Math.min(1, Math.max(0, (t - 0.1 - (this.items.length - 1 - p.i) * 0.12) / 0.45)); p.box.scale.set(1, Math.max(0.001, 1 - (1 - step) ** 3 * (1 + 0.0 * step)), 1);
      if (u < 0) { p.b.visible = false; continue; } p.b.visible = true; const G = 13, H0 = 4.2, t1 = Math.sqrt(2 * H0 / G); let y = 0;
      if (u < t1) y = H0 - G * u * u / 2; else { if (!p.hit) { p.hit = true; p.sq = 1; for (let k = 0; k < 46; k++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2; P.spark(p.x, p.y - R, Z, Math.cos(a) * v, 1 + Math.random() * 1.6, Math.sin(a) * v, new THREE.Color(COL[p.rank][0]), 0.6 + Math.random() * 0.5); } this.land(p.i); } let e = u - t1, v = 4.3; while (v > 0.5 && e > 2 * v / G) { e -= 2 * v / G; v *= 0.5; } y = v > 0.5 ? v * e - G * e * e / 2 : 0; }
      p.sq *= Math.exp(-9 * dt); const joy = this.crowned ? Math.abs(Math.sin(clock * (p.rank === 1 ? 5.4 : 4.4) + p.i * 1.3)) * (p.rank === 1 ? 0.24 : 0.13) : 0, sq = 0.2 * p.sq * Math.cos(p.sq * 9); p.b.position.set(p.x, p.y + y + joy - R * sq, Z); p.b.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6); p.b.rotation.set(-0.12, Math.sin(clock * 1.3 + p.i) * 0.28, Math.sin(clock * 2.6 + p.i * 1.7) * (this.crowned ? 0.16 : 0.05));
    }
    const k = t - this.done; if (k > 0) { this.crowns.forEach((c, j) => { const p = this.tops[j]; c.visible = true; const u = Math.min(1, k / 1.1), e = u * u * (3 - 2 * u); c.position.set(p.x, p.b.position.y + R * 0.93 + 2.6 * (1 - e), Z); c.rotation.set(0.08, (1 - e) * 5 + 0.3, p.b.rotation.z * 0.8); if (u < 1 && Math.random() < 0.8) P.spark(p.x + (Math.random() - 0.5) * 0.7, c.position.y, Z + (Math.random() - 0.5) * 0.7, 0, -0.5, 0, new THREE.Color(1, 0.8, 0.3), 0.8); }); if (k > 1.1 && !this.crowned) { this.crowned = this.happy = true; this.next = 0; this.crownOn(); } }
    if (this.crowned && t > this.next) { this.next = t + 0.42 + Math.random() * 0.5; P.burst((Math.random() - 0.5) * 11, 4.4 + Math.random() * 2.6, Z - 5 - Math.random() * 6, Math.random(), 110, 3.6 + Math.random() * 1.6); }
  }
}
