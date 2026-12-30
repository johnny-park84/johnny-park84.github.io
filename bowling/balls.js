// 볼링공 디자인. 1024x512 그림을 공에 둘러 씌운다. 얼굴은 앞뒤 두 군데(가로 256, 768)에 그린다.
import * as THREE from 'three';
const TAU = Math.PI * 2;
let g;
const dot = (x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry ?? rx, a, 0, TAU); g.fill(); };
const line = (c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };
const fill = (c) => { g.fillStyle = c; g.fillRect(0, 0, 1024, 512); };
const both = (f) => { for (const x of [256, 768]) { g.save(); g.translate(x, 256); f(); g.restore(); } };
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const eyes = (dx, y, r = 11) => { for (const s of [-1, 1]) { dot(s * dx, y, r, r * 1.15, '#2a1a17'); dot(s * dx + 4, y - 5, r * 0.36, r * 0.36, '#fff'); } };
const cheeks = (dx, y, c = '#ff9f9c') => { for (const s of [-1, 1]) dot(s * dx, y, 15, 10, c); };
const smile = (y, w = 11, c = '#2a1a17') => line(c, 5, () => { g.moveTo(-w, y); g.quadraticCurveTo(-w / 2, y + 11, 0, y + 1); g.quadraticCurveTo(w / 2, y + 11, w, y); });
const heart = (x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * 0.8); g.bezierCurveTo(x - s * 1.5, y - s * 0.3, x - s * 0.6, y - s * 1.2, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.5, y - s * 0.3, x, y + s * 0.8); g.fill(); };
const star = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
const scatter = (seed, n, f) => { const r = rnd(seed); for (let i = 0, k = 0; i < n && k < 900; k++) { const x = r() * 1024, y = 60 + r() * 392, d = Math.min(Math.hypot(x - 256, y - 256), Math.hypot(x - 768, y - 256)); if (d < 142) continue; f(x, y, r); i++; } };
function swirl(a, b) {
  fill(a); g.save(); g.filter = 'blur(7px)'; const r = rnd(7);
  for (let i = 0; i < 70; i++) { const y = r() * 512, x = r() * 1024, l = 120 + r() * 340; g.strokeStyle = i % 4 ? b : a; g.globalAlpha = 0.12 + r() * 0.3; g.lineWidth = 5 + r() * 34; for (const o of [-1024, 0, 1024]) { g.beginPath(); g.moveTo(x + o, y); g.bezierCurveTo(x + o + l * 0.3, y - 90, x + o + l * 0.7, y + 110, x + o + l, y + 20); g.stroke(); } }
  g.restore();
}
export const BALLS = [
  { name: '파랑 구슬', c: '#1f78cc', holes: true, draw: () => swirl('#1f78cc', '#74c8f8') },
  { name: '초록 구슬', c: '#1b8f5c', holes: true, draw: () => swirl('#1b8f5c', '#82dc9c') },
  { name: '빨강 구슬', c: '#cf2f1b', holes: true, draw: () => swirl('#cf2f1b', '#ff8450') },
  { name: '노랑 구슬', c: '#e08a08', holes: true, draw: () => swirl('#e08a08', '#ffd45c') },
  { name: '토끼', c: '#ff9dbb', draw: () => { fill('#ffa9c4'); scatter(5, 26, (x, y, r) => heart(x, y, 11 + r() * 8, r() < 0.5 ? '#fff' : '#ff6f9c'));
    both(() => { for (const s of [-1, 1]) { dot(s * 40, -88, 25, 66, '#fff', s * 0.14); dot(s * 40, -84, 12, 46, '#ffb3c4', s * 0.14); } dot(0, 20, 96, 82, '#fff'); eyes(40, 8, 12); cheeks(62, 36); dot(0, 28, 9, 7, '#ff6f8c'); smile(38); heart(58, -38, 17, '#ff4f7f'); }); } },
  { name: '곰돌이', c: '#a8693a', draw: () => { fill('#ffd98a'); scatter(9, 22, (x, y, r) => star(x, y, 13 + r() * 8, r() < 0.5 ? '#fff' : '#ff9d3c'));
    both(() => { for (const s of [-1, 1]) { dot(s * 70, -58, 33, 33, '#a8693a'); dot(s * 70, -56, 18, 18, '#f0c48e'); } dot(0, 12, 102, 88, '#a8693a'); dot(0, 40, 46, 36, '#f7dcb4'); eyes(42, 4, 12); cheeks(70, 34, '#e88a62'); dot(0, 26, 15, 11, '#3a2015'); smile(40); }); } },
  { name: '고양이', c: '#7fd6c2', draw: () => { fill('#7fdcc8'); scatter(3, 24, (x, y, r) => { dot(x, y, 11, 9, '#fff'); for (const [a, b] of [[-11, -10], [0, -15], [11, -10]]) dot(x + a, y + b, 5, 5, '#fff'); });
    both(() => { for (const s of [-1, 1]) { g.fillStyle = '#ff9d4a'; g.beginPath(); g.moveTo(s * 92, 0); g.lineTo(s * 86, -96); g.lineTo(s * 22, -56); g.fill(); g.fillStyle = '#ffd0b0'; g.beginPath(); g.moveTo(s * 78, -28); g.lineTo(s * 76, -74); g.lineTo(s * 42, -52); g.fill(); } dot(0, 14, 100, 82, '#ff9d4a'); for (const x of [-20, 0, 20]) line('#d9702a', 9, () => { g.moveTo(x, -62); g.lineTo(x * 0.8, -38); }); dot(0, 42, 40, 30, '#fff1df'); eyes(42, 6, 13); dot(0, 30, 8, 6, '#e8506a'); smile(38); for (const s of [-1, 1]) for (const y of [28, 44]) line('#7a3d18', 4, () => { g.moveTo(s * 58, y); g.lineTo(s * 96, y - 6 + (y - 28) * 0.8); }); }); } },
  { name: '병아리', c: '#ffd23f', draw: () => { fill('#8fd3ff'); scatter(12, 20, (x, y, r) => { for (let k = 0; k < 5; k++) dot(x + Math.cos(k * 1.257) * 10, y + Math.sin(k * 1.257) * 10, 8, 8, '#fff'); dot(x, y, 6, 6, '#ffb52e'); });
    both(() => { line('#f0a52a', 9, () => { g.moveTo(0, -80); g.quadraticCurveTo(-4, -104, -20, -106); g.moveTo(0, -80); g.quadraticCurveTo(8, -106, 24, -102); }); dot(0, 8, 98, 92, '#ffd84a'); eyes(38, -4, 13); cheeks(64, 26, '#ff9c6a'); g.fillStyle = '#ff8a24'; g.beginPath(); g.moveTo(-22, 20); g.quadraticCurveTo(0, 2, 22, 20); g.quadraticCurveTo(0, 46, -22, 20); g.fill(); line('#c95f10', 4, () => { g.moveTo(-20, 20); g.quadraticCurveTo(0, 26, 20, 20); }); }); } },
  { name: '판다', c: '#b7a4ee', draw: () => { fill('#c3b1f5'); scatter(21, 24, (x, y, r) => { line('#6fbf5a', 6, () => { g.moveTo(x, y + 14); g.lineTo(x + 3, y - 12); }); dot(x + 10, y - 8, 11, 5, '#86d66e', -0.5); dot(x - 7, y, 10, 5, '#86d66e', 0.6); });
    both(() => { for (const s of [-1, 1]) dot(s * 70, -58, 31, 31, '#2c2a33'); dot(0, 12, 102, 88, '#fff'); for (const s of [-1, 1]) dot(s * 42, 6, 27, 33, '#2c2a33', s * 0.5); for (const s of [-1, 1]) { dot(s * 39, 4, 11, 12, '#fff'); dot(s * 38, 5, 7, 8, '#17151c'); } cheeks(68, 44); dot(0, 32, 12, 8, '#2c2a33'); smile(42); }); } },
  { name: '딸기', c: '#ea2f45', draw: () => { fill('#ee3148'); for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) dot(x * 64 + (y % 2) * 32, 150 + y * 46, 5, 9, '#ffe08a'); g.fillStyle = '#3fae4c'; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 16; i++) g.lineTo(i * 64, i % 2 ? 128 : 62); g.lineTo(1024, 0); g.fill(); both(() => { eyes(34, 0, 12); cheeks(56, 24, '#ff8f8f'); smile(16); }); } },
  { name: '수박', c: '#2f9a4a', draw: () => { fill('#6fce62'); for (let i = 0; i < 12; i++) line('#1f7a3c', 34, () => { const x = i * 85.33; g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) g.lineTo(x + Math.sin(y * 0.06 + i) * 13, y); }); both(() => { dot(0, 0, 88, 82, '#ff5a5f'); line('#eafbd8', 9, () => g.ellipse(0, 0, 90, 84, 0, 0, TAU)); for (const [x, y] of [[-52, -34], [52, -34], [-24, -56], [24, -56], [0, 56], [-36, 46], [36, 46]]) dot(x, y, 5, 8, '#40201c'); eyes(32, -6, 11); smile(12); }); } },
  { name: '무지개 별', c: '#a46cf0', draw: () => { const q = g.createLinearGradient(0, 40, 0, 472); ['#ff5a5a', '#ffa03c', '#ffe04a', '#5fd46a', '#4aa8ff', '#9a6cf5'].forEach((c, i, a) => { q.addColorStop(i / a.length, c); q.addColorStop((i + 1) / a.length - 0.02, c); }); fill(q); scatter(33, 26, (x, y, r) => star(x, y, 9 + r() * 9, '#fff')); both(() => { g.shadowColor = 'rgba(120,60,0,.35)'; g.shadowBlur = 12; star(0, 4, 128, '#fff6c8'); g.shadowBlur = 0; star(0, 4, 112, '#ffd23f'); eyes(26, 0, 11); cheeks(44, 20, '#ff9a5c'); smile(16); }); } },
];
const cache = [];
export function skin(i) {
  if (cache[i]) return cache[i];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; g = c.getContext('2d'); BALLS[i].draw();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (cache[i] = t);
}
export function makeBall(R) {
  const b = new THREE.Group(), mat = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.05 }), m = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), mat), holes = new THREE.Group(); m.castShadow = m.receiveShadow = true; b.add(m, holes);
  for (const [x, y, r] of [[-0.2, 0.36, 0.05], [0.2, 0.36, 0.05], [0, -0.02, 0.06]]) { const d = new THREE.Vector3(x, y, 1).normalize(), h = new THREE.Mesh(new THREE.CircleGeometry(r / 0.34 * R, 28), new THREE.MeshBasicMaterial({ color: '#0d0706', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); h.position.copy(d).multiplyScalar(R * 1.002); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); holes.add(h); }
  b.wear = (i) => { mat.map = skin(i); mat.needsUpdate = true; holes.visible = !!BALLS[i].holes; }; return b;
}
export function thumbs(renderer, env) {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, 0.1, 10), b = makeBall(0.34), l = new THREE.DirectionalLight('#fff2e0', 3); c.position.set(0, 0.12, 1.62); c.lookAt(0, 0, 0); l.position.set(-1.5, 2, 2); s.add(b, l); s.environment = env; s.environmentIntensity = 1.2;
  const old = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(300, 300, false); renderer.setClearColor(0, 0);
  const out = BALLS.map((x, i) => { b.wear(i); b.rotation.set(0.08, 0, 0); renderer.render(s, c); return renderer.domElement.toDataURL('image/png'); });
  renderer.setPixelRatio(pr); renderer.setSize(old.x, old.y, false); return out;
}
