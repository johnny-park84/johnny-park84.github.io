import * as THREE from 'three';
import RAPIER from 'rapier';
import { tally, streakOf } from './score.js';
import { PINS, pinLook, goldLook, pinThumbs } from './pins.js';
import { Streak, Helper, STREAK } from './show.js';
import { BALLS, makeBall, thumbs } from './balls.js';
import { mesh, laneMesh, mirror, sky, bulbs, Party, beasts, makeBeast, mood } from './world.js';
import { paint, awards } from './board.js';
import { Podium } from './podium.js';
import { Magic } from './magic.js';
import { Swing, startCam, stopCam, camOn, fresh } from './motion.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- 상태 ---------- */
const S = { phase: 'menu', nf: 5, cur: 0, sound: true, players: ['아빠', '엄마', '첫째', '둘째'].map((name, i) => ({ name, on: true, rail: i > 1, ball: [0, 1, 4, 7][i], pin: [0, 0, 1, 6][i], rolls: [], bonus: 0 })) };
const KEY = 'forest-bowling-1';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ nf: S.nf, sound: S.sound, players: S.players.map(({ name, on, rail, ball, pin }) => ({ name, on, rail, ball, pin })) })); } catch {} };
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { S.nf = d.nf; S.sound = d.sound; d.players.forEach((p, i) => Object.assign(S.players[i], p)); } } catch {}
const P = () => S.players[S.cur];
const total = (p) => tally(p.rolls, S.nf).total + p.bonus;
const active = () => S.players.map((p, i) => i).filter((i) => S.players[i].on);

/* ---------- 소리 (파일 없이 직접 만듦) ---------- */
let ac, noise, roll;
function audio() {
  if (ac) return ac.resume();
  ac = new (window.AudioContext || window.webkitAudioContext)();
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); let b = 0;
  for (let i = 0; i < d.length; i++) { b = (b + 0.03 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 340;
  roll = ac.createGain(); roll.gain.value = 0; s.connect(f).connect(roll).connect(ac.destination); s.start();
}
function clack(v) {
  if (!ac || !S.sound) return; const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(Math.min(0.5, v * 0.07), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); g.connect(ac.destination);
  for (const [f, q] of [[820, 1], [1370, 0.6], [2250, 0.35]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * (0.92 + Math.random() * 0.16); a.gain.value = q * 0.5; o.connect(a).connect(g); o.start(t); o.stop(t + 0.14); }
}
// 축하 음악: 금관 소리를 직접 만들어 짧은 팡파르를 연주한다
let hall;
function bus() { if (!hall) { hall = ac.createGain(); hall.gain.value = 0.62; const c = ac.createDynamicsCompressor(), d = ac.createDelay(1), f = ac.createGain(), l = ac.createBiquadFilter(); d.delayTime.value = 0.19; f.gain.value = 0.26; l.type = 'lowpass'; l.frequency.value = 2400; hall.connect(c).connect(ac.destination); hall.connect(d); d.connect(l).connect(f).connect(d); f.connect(c); } return hall; }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function brass(n, t, len, v) {
  const f = ac.createBiquadFilter(), a = ac.createGain(); f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(hz(n) * 1.5, t); f.frequency.linearRampToValueAtTime(hz(n) * 5.5, t + 0.05); f.frequency.linearRampToValueAtTime(hz(n) * 3.2, t + len);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(v, t + 0.025); a.gain.setValueAtTime(v * 0.85, t + Math.max(0.03, len - 0.06)); a.gain.linearRampToValueAtTime(0.0001, t + len + 0.05); f.connect(a).connect(bus());
  for (const d of [-6, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; if (len > 0.5) { const w = ac.createOscillator(), k = ac.createGain(); w.frequency.value = 5.4; k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(9, t + len * 0.6); w.connect(k).connect(o.detune); w.start(t); w.stop(t + len + 0.1); } o.connect(f); o.start(t); o.stop(t + len + 0.1); }
}
function bell(n, t, v = 0.12) { for (const [m, k, l] of [[1, 1, 0.9], [2.76, 0.35, 0.35]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = hz(n) * m; a.gain.setValueAtTime(v * k, t); a.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(a).connect(bus()); o.start(t); o.stop(t + l); } }
function drum(t, v = 0.5, n = 43) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(hz(n) * 1.5, t); o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.06); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.42); o.connect(a).connect(bus()); o.start(t); o.stop(t + 0.45); }
// [시작 박, 길이, 음...] 한 박은 0.15초
const SONG = {
  strike: { b: [[0, 0.8, 67, 64, 60], [1, 0.8, 67, 64, 60], [2, 0.8, 67, 64, 60], [3, 2.6, 72, 67, 64], [6, 0.9, 67, 64, 60], [7, 1.8, 72, 67, 64], [9, 2.6, 76, 72, 67], [12, 0.9, 77, 72, 69], [13, 0.9, 77, 72, 69], [14, 1.8, 77, 72, 69], [16, 1.8, 79, 74, 71], [18, 1.8, 79, 74, 71], [20, 8, 84, 79, 76, 72]], d: [3, 9, 12, 14, 16, 18, 20, 21, 22, 23, 24], p: [84, 88, 91, 96, 91, 96, 100, 103], at: 20.5 },
  spare: { b: [[0, 0.8, 67, 64, 60], [1, 0.8, 72, 67, 64], [2, 0.8, 76, 72, 67], [3, 2.6, 79, 76, 72], [6, 1.6, 77, 74, 71], [8, 6, 79, 76, 72]], d: [3, 6, 8, 9, 10], p: [84, 88, 91, 96], at: 8.5 },
};
function fanfare(kind, streakN = 1) {
  if (!ac || !S.sound) return; const s = SONG[kind === 'strike' || kind === 'perfect' ? 'strike' : 'spare'], up = kind === 'perfect' ? 2 : kind === 'good' ? -2 : Math.min(5, streakN - 1), T = ac.currentTime + 0.06, B = 0.15;
  for (const [t, l, ...n] of s.b) n.forEach((x, i) => brass(x + up, T + t * B, l * B, i ? 0.075 : 0.13)); for (const t of s.d) drum(T + t * B, 0.42, 43 + up); s.p.forEach((n, i) => bell(n + up, T + (s.at + i * 0.6) * B));
}
function shine(k) { shout({ star: '별빛 공!', comet: '무지개 혜성!', fairy: '숲 요정의 공!' }[k]); setTimeout(() => { if (S.phase === 'roll') shout(''); }, 1100); if (!ac || !S.sound) return; const t = ac.currentTime; [76, 79, 83, 88, 91, 95, 100, 103].forEach((n, i) => bell(n, t + i * 0.07, 0.09)); }
function boom() { // 폭죽: 부드러운 북소리와 반짝이는 종소리
  if (!ac || !S.sound) return; const t = ac.currentTime + Math.random() * 0.04; drum(t, 0.16, 38 + Math.random() * 5); const s = [96, 98, 100, 103, 105, 108]; for (let i = 0; i < 3; i++) bell(s[Math.random() * 6 | 0], t + 0.05 + i * 0.05, 0.022);
}
function tune(notes, step = 0.11, type = 'triangle') {
  if (!ac || !S.sound) return;
  notes.forEach((n, i) => { const t = ac.currentTime + i * step, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((n - 69) / 12); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.4); });
}

/* ---------- 3D 화면 ---------- */
const stage = $('stage'), renderer = new THREE.WebGLRenderer({ canvas: $('gl'), alpha: true, antialias: true, preserveDrawingBuffer: false });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 160);
const sun = new THREE.DirectionalLight('#fff0dc', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); scene.add(sun, sun.target);
const lamp = new THREE.PointLight('#fff0d8', 6, 6, 1.6), show = new THREE.PointLight('#fff', 0, 14, 1.3); scene.add(lamp, show);
const party = new Party(scene), magic = new Magic(scene), streak = new Streak(scene, party), helper = new Helper(scene), podium = new Podium(scene, party);
let W = 0, H = 0;
function size() {
  W = innerWidth; H = innerHeight; const a = W / H; cam.aspect = a; cam.fov = a > 1.6 ? 35 : 35 + (1.6 - a) * 15; cam.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, 2300 / Math.max(W, H))); renderer.setSize(W, H, false);
  const f = $('fx'); f.width = W; f.height = H; for (const a of Object.values(ARENA)) if (a.lights) a.lights.glow.material.uniforms.h.value = H * renderer.getPixelRatio() / 2; party.d.m.material.uniforms.h.value = H * renderer.getPixelRatio() / 2;
}

const PROF = [[0.10, 0], [0.115, 0.02], [0.135, 0.09], [0.165, 0.2], [0.178, 0.3], [0.172, 0.39], [0.145, 0.49], [0.11, 0.57], [0.083, 0.65], [0.075, 0.71], [0.08, 0.78], [0.095, 0.85], [0.1, 0.91], [0.092, 0.97], [0.066, 1.02], [0.03, 1.045], [0.002, 1.05]];
const COM = 0.42; // 핀 몸체의 원점을 무게중심 근처에 둔다
const curve = new THREE.SplineCurve(PROF.map(([r, y]) => new THREE.Vector2(r, y - COM))), pts = curve.getPoints(46);
pts.forEach((p) => { p.x = Math.max(0.0005, p.x); }); pts.unshift(new THREE.Vector2(0.0005, -COM));
const pinGeo = new THREE.LatheGeometry(pts, 26);
function pinSkin(body, band) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d'); g.fillStyle = body; g.fillRect(0, 0, 4, 512); g.fillStyle = band;
  for (let y = 0; y < 512; y++) { const f = (1 - y / 511) * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), z = pts[i].y + (pts[i + 1].y - pts[i].y) * (f - i) + COM; if ((z > 0.635 && z < 0.665) || (z > 0.7 && z < 0.73)) g.fillRect(0, y, 4, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.08 });
}
const pinMat = pinSkin('#fbf5e8', '#d93622');

/* ---------- 경기장: 숲(정식 판)과 무지개(보너스 판) ---------- */
const GAP = 0.76, STEP = 1 / 120, L = 32.4;
const ARENA = {
  forest: { R: 0.34, half: 1.25, head: -(7.62 + L), aimMax: 0.88, v: [12.8, 7.6], mass: 2.8, spin: 1.65, cam: { p: [0, 2.5, 5.5], l: [0, 1.32, -5.2] } },
  rainbow: { R: 0.8, half: 3.7, head: -21, aimMax: 2.7, v: [11.5, 7.5], mass: 26, spin: 2.6, cam: { p: [0, 4.1, 8.2], l: [0, 1.25, -6] } },
};
let A = ARENA.forest; // 지금 쓰는 경기장
function build(a) {
  const rain = a === ARENA.rainbow, group = (a.group = new THREE.Group()); group.visible = false; scene.add(group);
  const world = (a.world = new RAPIER.World({ x: 0, y: -20, z: 0 })); world.timestep = STEP; a.events = new RAPIER.EventQueue(true); a.rails = []; a.pins = [];
  const solid = (hx, hy, hz, x, y, z, fr = 0.3, re = 0.2) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(fr).setRestitution(re));
  if (rain) {
    solid(a.half, 0.2, 18, 0, -0.2, -12, 0.35, 0.1); for (const s of [-1, 1]) solid(0.2, 3, 18, s * (a.half + 0.2), 3, -12, 0.05, 0.5); solid(6, 3, 0.2, 0, 1, -32.5, 0.6, 0); solid(6, 0.1, 2, 0, -2.4, -31.5, 0.8, 0);
  } else {
    solid(1.25, 0.2, 8.4 + L / 2, 0, -0.2, -2.3 - L / 2, 0.35, 0.1);
    for (const s of [-1, 1]) {
      solid(0.4, 0.1, 8.4 + L / 2, s * 1.55, -0.38, -2.3 - L / 2, 0.2, 0); solid(0.1, 0.4, 8.4 + L / 2, s * 1.96, -0.3, -2.3 - L / 2, 0.2, 0.1); solid(0.1, 2, 1.4, s * 2.3, 1.7, -9.5 - L, 0.4, 0.25);
      a.rails.push(solid(0.05, 1, 6.9 + L / 2, s * 1.31, 1, -0.7 - L / 2, 0.05, 0.55));
    }
    solid(3, 2, 0.1, 0, 1.6, -10.6 - L, 0.6, 0.05); solid(3, 0.1, 1, 0, -0.7, -10.9 - L, 0.6, 0);
    const y = new THREE.MeshStandardMaterial({ color: '#f5b62e', roughness: 0.35 }), k = new THREE.MeshStandardMaterial({ color: '#2a2f31', roughness: 0.5 }); a.bars = new THREE.Group();
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 14 + L, 16), y); b.rotation.x = Math.PI / 2; b.position.set(s * 1.31, 0.2, -0.8 - L / 2); a.bars.add(b); const n = 24, p = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), k, n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) p.setMatrixAt(i, m.makeTranslation(s * 1.31, 0.08, 5 - i * 1.5)); a.bars.add(p); }
    group.add(a.bars);
  }
  a.ballB = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setTranslation(0, a.R, -0.35));
  world.createCollider(RAPIER.ColliderDesc.ball(a.R).setMass(a.mass).setFriction(0.12).setRestitution(0.1).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), a.ballB);
  a.ball = makeBall(a.R); group.add(a.ball);
  const hull = []; for (const [r, y] of PROF) for (let i = 0; i < 14; i++) hull.push(r * Math.cos(i * Math.PI / 7), y - COM, r * Math.sin(i * Math.PI / 7));
  const rows = rain ? Array(10).fill(10) : [1, 2, 3, 4], paint = rain ? ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc'].map((c) => pinSkin(c, '#ffffff')) : [pinMat];
  rows.forEach((n, row) => { for (let k = 0; k < n; k++) {
    const home = { x: (k - (n - 1) / 2 + (rain ? (row % 2 ? 0.25 : -0.25) : 0)) * (rain ? 0.68 : GAP), z: a.head - row * (rain ? 0.78 : GAP * 0.866) }, body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setAngularDamping(rain ? 0.35 : 0.8));
    world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(hull)).setMass(rain ? 1.45 : 1.9).setFriction(rain ? 0.45 : 0.5).setRestitution(rain ? 0.35 : 0.2).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    const m = new THREE.Mesh(pinGeo, paint[row % paint.length]); m.castShadow = m.receiveShadow = true; group.add(m); a.pins.push({ home, body, mesh: m, base: { geo: pinGeo, mat: m.material }, up: true, drop: 0 });
  } });
  const len = rain ? 36 : 16.8 + L, c = new THREE.Mesh(new THREE.PlaneGeometry(a.half * 2, len), new THREE.ShadowMaterial({ color: rain ? '#5a2a6a' : '#3a1c08', opacity: rain ? 0.3 : 0.5 })); c.rotation.x = -Math.PI / 2; c.position.set(0, 0.004, 6 - len / 2); c.receiveShadow = true; group.add(c); a.flat = [c];
}
async function dress(a, name, animals) {
  const rain = a === ARENA.rainbow, [meta, tex, ...parts] = await Promise.all([fetch(`bk/${name}.json`).then((r) => r.json()), new THREE.TextureLoader().loadAsync(`bk/${name}.jpg`), ...(rain ? ['rainbow_a', 'rainbow_b'] : ['forest_a', 'forest_b', 'forest_c']).map((n) => mesh(`bk/${n}.data`))]);
  const lane = laneMesh(tex, a.half, meta.lane[0], meta.lane[1]); a.group.add(lane, ...parts, rain ? sky('#fff0c9', '#ffc9e3', '#8fc9ff') : sky('#fbe6c6', '#c4dfea', '#74afd8')); a.flat.push(lane);
  a.lights = bulbs(meta.bulbs); a.group.add(a.lights);
  a.fans = meta.fans.map(([k, x, y, z, s]) => { const b = makeBeast(animals[k], x, y, z, s); a.group.add(b); return b; });
}
function enter(a) { if (A.group) A.group.visible = false; A = a; a.group.visible = true; lamp.position.set(0, 2.1, a.head - 1.1); lamp.intensity = a === ARENA.forest ? 6 : 0; party.place(a.head - 1.2, a === ARENA.forest ? 0.4 : 0.2, a === ARENA.forest ? 3.6 : 6); cut_ = true; }
let cut_ = true, hold = null; // hold: 카메라를 한곳에 고정할 때
// // 카메라를 바로 옮길지, 부드럽게 옮길지

const Z3 = { x: 0, y: 0, z: 0 }, Q0 = { x: 0, y: 0, z: 0, w: 1 };
function setPin(p, on) {
  p.up = on; p.mesh.visible = on; p.body.setGravityScale(on ? 1 : 0, true);
  // 치운 핀은 레인에서 멀리 옮긴다. 물리 엔진에서 끄기만 하면 보이지 않는 채로 공을 막는 일이 있었다.
  if (!on) { p.body.setTranslation({ x: p.home.x * 4, y: -60, z: 60 - p.home.z * 4 }, true); p.body.setLinvel(Z3, true); p.body.setAngvel(Z3, true); p.body.sleep(); }
  if (on) { p.body.setTranslation({ x: p.home.x, y: COM + 0.002, z: p.home.z }, true); p.body.setRotation(Q0, true); p.body.setLinvel(Z3, true); p.body.setAngvel(Z3, true); }
}
// 선수마다 고른 핀으로 갈아입힌다. 무지개 판에서 기본 핀은 알록달록한 색을 쓴다
const GOLD = 0.15, GOLD_POINT = 3; let gold = null;
function wearPins(i) { const k = i ? pinLook(i) : null; for (const p of A.pins) { const l = p === gold ? goldLook() : k || p.base; p.mesh.geometry = l.geo; p.mesh.material = l.mat; } }
function rack(full) { for (const p of A.pins) { setPin(p, full || p.up); if (full) p.drop = calm ? 0 : 1; } }
const isUp = (p) => { const q = p.body.rotation(), t = p.body.translation(); return 1 - 2 * (q.x * q.x + q.z * q.z) > 0.9 && t.y > COM - 0.08 && Math.abs(t.x) < A.half + 0.05 && Math.hypot(t.x - p.home.x, t.z - p.home.z) < 0.3; }; // 선 채로 밀려난 핀도 쓰러진 것으로 센다

/* ---------- 조준과 굴리기 ---------- */
const aim = { x: 0, back: 0 };
let shot = null, slow = 1, bonus = false;
function placeBall() { const b = A.ballB; b.setTranslation({ x: aim.x, y: A.R + 0.002, z: -0.35 + aim.back }, true); b.setLinvel(Z3, true); b.setAngvel(Z3, true); b.setLinearDamping(0); }
// power 0~1, target: 핀 앞에서의 좌우 위치, spin -1~1
// 반짝 공: 도랑 막기를 켠 사람에게 낮은 확률로 나온다. 숲에서는 핀 10개를 노릴 때, 무지개 판에서는 드문 기회라 조금 더 자주
const LUCK = 0.1, LUCK_RAINBOW = 0.2, KINDS = ['star', 'comet', 'fairy']; let lastKind = '';
function lucky() {
  if (!P().rail || (!bonus && tally(P().rolls, S.nf).standing !== 10) || Math.random() >= (bonus ? LUCK_RAINBOW : LUCK)) return null;
  const k = KINDS.filter((x) => x !== lastKind); return (lastKind = k[Math.random() * k.length | 0]); // 같은 종류가 연달아 나오지 않게
}
function throwBall({ power, target, spin = 0, magicKind }) {
  if (S.phase !== 'aim') return;
  audio(); if (bonus) target *= 1.6; else if (P().rail) { target *= 0.6; power = Math.max(power, 0.2); }
  const v = A.v[0] + A.v[1] * clamp(power, 0, 1), dz = -A.head - 0.35, R = A.R; aim.back = 0; placeBall();
  const vx = clamp((clamp(target, -A.half * 1.7, A.half * 1.7) - aim.x) / dz, -0.3, 0.3) * v;
  A.ballB.setLinvel({ x: vx, y: 0, z: -v }, true); A.ballB.setAngvel({ x: -v / R, y: -spin * 6, z: -vx / R }, true);
  shot = { t: 0, spin, v, hit: 0, gutter: false, magic: magicKind === undefined ? lucky() : magicKind, lit: false }; A.ballB.collider(0).setMass(A.mass); S.phase = 'roll'; tip(Math.abs(spin) > 0.22 ? (spin < 0 ? '왼쪽 스핀!' : '오른쪽 스핀!') : '');
}
function physics(dt) {
  shot.t += dt; const { ballB, pins, R, head } = A, p = ballB.translation(), v = ballB.linvel();
  if (shot.magic) {
    if (!shot.lit && p.z < -2.2) { shot.lit = true; magic.start(shot.magic, R, A.half); slow = 0.42; setTimeout(() => { if (slow === 0.42) slow = 1; }, 800); ballB.collider(0).setMass(A.mass * 2); shine(shot.magic); }
    if (shot.lit && p.z > head + 0.2) { const left = (p.z - head) / Math.max(1, -v.z); ballB.setLinvel({ x: v.x + ((0.13 - p.x) / Math.max(0.25, left) - v.x) * Math.min(1, dt * 3), y: v.y, z: Math.min(v.z, -13.5) }, true); } // 스트라이크가 잘 나는 자리로 살짝 이끈다
  }
  // 실제 공처럼 레인 중반을 지나면서 휘기 시작한다
  if (p.z < head * 0.42 && p.z > head + 0.4 && p.y > R - 0.05) ballB.applyImpulse({ x: shot.spin * A.mass * A.spin * (shot.v / 16.6) ** 2 * dt, y: 0, z: 0 }, true);
  if (!bonus && p.y < R - 0.08 && p.z > head + 0.2) shot.gutter = true;
  if (p.z < head - (bonus ? 8.6 : 2.1)) ballB.setLinearDamping(6);
  if (p.z < head + 0.6 && !shot.hit) shot.hit = shot.t;
  A.world.step(A.events);
  A.events.drainCollisionEvents((a, b, on) => { if (!on) return; const X = A.world.getCollider(a)?.parent(), Y = A.world.getCollider(b)?.parent(); if (!X || !Y) return; const u = X.linvel(), w = Y.linvel(), s = Math.hypot(u.x - w.x, u.y - w.y, u.z - w.z); if (s > 1.4) clack(s * (bonus ? 0.6 : 1)); });
  const since = shot.hit ? shot.t - shot.hit : 0;
  if (since > 0.55 && !shot.gutter && pins.every((q) => !q.up || !isUp(q))) return finish();
  const still = pins.every((q) => !q.up || q.body.isSleeping() || (Math.hypot(...Object.values(q.body.linvel())) < 0.12 && Math.hypot(...Object.values(q.body.angvel())) < 0.25));
  if ((since > 1.7 && still) || since > 5 || shot.t > 12 || (shot.t > 3 && Math.abs(v.z) < 0.05 && !shot.hit)) finish();
}

/* ---------- 축하 효과: 화면을 멈추지 않고 핀 쪽을 비춘다 ---------- */
let fest = null;
function celebrate(kind, secs, n = 1) {
  fest = { kind, t: 0, secs, next: 0.15 }; party.gold = kind === 'spare'; party.want = calm ? 0.4 : 1; slow = calm ? 1 : 0.28; setTimeout(() => { slow = 1; }, 750); fanfare(kind, n); document.body.classList.add('fest'); setTimeout(() => magic.stop(), 900);
}
function festTick(dt, t) {
  const nightTo = podium.on ? 0.3 : magic.on && !fest ? 0.5 : fest ? { strike: 0.86, perfect: 0.86, spare: 0.6, good: 0.45 }[fest.kind] : 0; mood.night.value += (nightTo - mood.night.value) * Math.min(1, dt * 2.6);
  sun.intensity = 3.1 * (1 - 0.72 * mood.night.value); scene.environmentIntensity = 1.15 * (1 - 0.6 * mood.night.value); party.tick(dt, t);
  if (!fest) { show.intensity *= Math.exp(-4 * dt); return; }
  fest.t += dt; const big = fest.kind === 'strike' || fest.kind === 'perfect', z = A.head, w = A.half + 2;
  show.position.set(Math.sin(t * 1.4) * 2, 2.6, z + 2); show.color.setHSL((fest.kind === 'spare' ? 0.1 : t * 0.16) % 1, 1, 0.6); show.intensity = 26;
  mood.lp.value[3].set(Math.sin(t * 1.4) * 2.5, 2.4, z + 1.5); mood.lc.value[3].set(show.color.r, show.color.g, show.color.b).multiplyScalar(0.55 * Math.min(1, fest.t * 2));
  if (fest.t > fest.next && fest.t < fest.secs - 0.9) { fest.next = fest.t + (streak.n > 2 ? 0.85 : big ? 0.27 : 0.5) * (calm ? 3 : 1) * (0.7 + Math.random() * 0.6); party.burst((Math.random() - 0.5) * (w * 3.4), 4.6 + Math.random() * 3.6, z - 1 - Math.random() * 5, fest.kind === 'spare' ? 0.08 + Math.random() * 0.1 : Math.random(), big ? 150 : 110, 4.2 + Math.random() * 2); boom(); }
  if (big && !calm && streak.n < 3 && fest.t < fest.secs - 1.2) for (const s of [-1, 1]) party.fountain(s * (A.half + 1.0), 0.2, z + 1.2, t * 0.3 + s * 0.2);
}
const closeFest = () => { streak.stop(); fest = null; document.body.classList.remove('fest'); party.want = 0; mood.lc.value[3].set(0, 0, 0); };

/* ---------- 한 번 굴린 뒤 ---------- */
let gen = 0;
function golden(p) { const t = p.body.translation(); for (let i = 0; i < 150; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 3.6; party.spark(t.x, 0.7, t.z, Math.cos(a) * v, 1.5 + Math.random() * 4, Math.sin(a) * v, new THREE.Color().setHSL(0.11 + Math.random() * 0.05, 1, 0.55 + Math.random() * 0.3, THREE.LinearSRGBColorSpace), 1 + Math.random()); } party.flash(t.x, 1.2, t.z + 1.5, new THREE.Color(1, 0.75, 0.25), 1.1); if (ac && S.sound) [88, 92, 95, 100, 104].forEach((n, i) => bell(n, ac.currentTime + i * 0.06, 0.13)); }
// 핀이 한두 개 남고 판이 끝날 때, 도랑 막기를 켠 사람에게 가끔 동물 친구가 와서 밀어 준다
const HELP = 0.4, FRIEND = ['여우', '곰돌이', '토끼', '오소리'];
async function rescue(my, me) {
  const left = A.pins.filter((p) => p.up), far = A.fans.map((f, i) => [f, i]).filter(([f]) => f.home[2] < A.head + 6); if (!left.length || !far.length) return false;
  const [fan, k] = far[Math.random() * far.length | 0], who = FRIEND[{ 2: 0, 3: 1, 6: 2, 7: 3 }[k] ?? 1]; shout(''); tip('어? 누가 도와주러 와요!'); tune([64, 67, 71]);
  const at = left.map((p) => { const t = p.body.translation(); return { x: t.x, z: t.z, p }; });
  await helper.start(fan, at, (o, d) => { o.p.body.setLinvel({ x: d * 3.4, y: 0.7, z: -0.5 }, true); o.p.body.setAngvel({ x: 0, y: 0, z: -d * 7 }, true); clack(6); tune([76, 84], 0.06); }, A.head); if (my !== gen) return true;
  for (const p of left) p.up = false; me.rolls[me.rolls.length - 1] += left.length; hud(); shout('스페어!'); celebrate('spare', 3.6); confetti(110); tip(who + ' 친구가 도와줬어요!'); await wait(3500); if (my === gen) closeFest(); return true;
}
async function finish() {
  S.phase = 'show'; const my = ++gen, me = P(), standing = A.pins.filter((p) => p.up); let down = 0; for (const p of standing) if (!isUp(p)) { p.up = false; down++; }
  const gone = () => my !== gen;
  if (bonus) {
    const pt = Math.floor(down / 10); me.bonus += pt; hud(); const all = down === A.pins.length;
    shout(all ? '퍼펙트!' : down + '개!'); celebrate(all ? 'perfect' : 'good', all ? 5 : 3.4); confetti(all ? 260 : 130); tip(pt ? '보너스 점수 +' + pt : '핀 10개마다 1점이에요'); await wait(all ? 5000 : 3400); if (gone()) return;
    closeFest(); shout(''); await fade(() => { bonus = false; enter(ARENA.forest); advance(); }); return;
  }
  const before = tally(me.rolls, S.nf); me.rolls.push(down); const shiny = gold && standing.includes(gold) && !gold.up; if (shiny) { me.bonus += GOLD_POINT; golden(gold); gold = null; } hud(); const now = tally(me.rolls, S.nf), strike = down === 10 && before.standing === 10, spare = !strike && down === before.standing && down > 0;
  const plus = shiny ? ' 황금 핀 +' + GOLD_POINT + '점!' : '';
  if (strike) {
    const n = streakOf(me.rolls, S.nf), many = n > 1, s = STREAK[n] || (many ? [n + '연속!', n + '번 연속! 볼링 왕관을 받았어요'] : ['스트라이크!', '열 개를 한 번에!']), secs = streak.secs(n);
    shout(s[0]); if (many) { streak.start(n, A.head); setTimeout(() => { if (my === gen) shout(''); }, 2300); } celebrate('strike', secs, n); confetti(many ? 130 : 200); tip(s[1] + plus); await wait(secs * 1000 - 100); if (gone()) return;
    closeFest(); shout('');
    if (ARENA.rainbow.ready) { await fade(() => { bonus = true; enter(ARENA.rainbow); turn(true); }); return; }
  } else if (spare) { shout('스페어!'); celebrate('spare', 3.6); confetti(110); tip('남은 핀을 모두 쓰러뜨렸어요!' + plus); await wait(3500); if (gone()) return; closeFest(); }
  else if (before.ball === 1 && P().rail && 10 - me.rolls.at(-2) - down <= 2 && Math.random() < HELP && (await rescue(my, me))) { if (gone()) return; }
  else { shout(down ? down + '개!' : shot.gutter ? '아이쿠!' : '아깝다!'); tune(down ? [67, 72, 76].slice(0, down > 5 ? 3 : 2) : [60, 57]); tip(plus || (down ? '' : '괜찮아요, 다시 해 봐요')); await wait(1500); if (gone()) return; }
  shout(''); advance();
}
function advance() {
  const t = tally(P().rolls, S.nf);
  if (t.over || t.ball === 0) { const a = active(), k = a.indexOf(S.cur); S.cur = a[(k + 1) % a.length]; if (tally(P().rolls, S.nf).over) return end(); turn(true); }
  else turn(t.standing === 10);
}
const fade = async (f) => { $('veil').classList.add('on'); await wait(420); f(); await wait(120); $('veil').classList.remove('on'); };
let lastWho = -1;
function turn(full) {
  magic.stop(); S.phase = 'aim'; const other = !bonus && lastWho !== S.cur; if (!bonus) lastWho = S.cur; shot = null; slow = 1; aim.x = 0; aim.back = 0; rack(full); placeBall(); swing.reset();
  if (full) gold = !bonus && Math.random() < GOLD ? A.pins[[0, 1, 2, 3, 5, 6, 9][Math.random() * 7 | 0]] : null; else if (gold && !gold.up) gold = null;
  wearPins(P().pin || 0);
  const q = P(); if (!bonus) { A.rails.forEach((c) => c.setEnabled(q.rail)); A.bars.visible = q.rail; } A.ball.wear(q.ball);
  hud(); hint(); if (!camOn()) tip(bonus ? '무지개 보너스! 핀 100개를 노려요' : q.name + ' 차례! ' + (matchMedia('(pointer:coarse)').matches ? '공을 위로 쓸어 올려요' : '공을 위로 밀어 올려요')); else if (other) prepare();
}
/* 웹캠 차례 준비: 손 드는 그림을 보여 주고, 다음 사람이 손을 들어야 시작한다 */
let prep = null;
const aiming = () => S.phase === 'aim' || S.phase === 'prep';
function dock(big) { if (big) $('prepView').append($('cam')); else $('guide').after($('cam')); }
function prepare() { S.phase = 'prep'; prep = { t: 0 }; swing.live = false; swing.gone(); fresh(); camState = ''; $('prep').querySelector('h2').textContent = P().name + ' 차례!'; dock(true); $('prep').hidden = false; document.body.classList.add('fest'); tip(''); }
function endPrep() { prep = null; $('prep').hidden = true; dock(false); swing.live = true; document.body.classList.remove('fest'); }
function go() { if (!prep) return; endPrep(); S.phase = 'aim'; swing.reset(); swing.block = performance.now() + 300; camState = ''; tune([72, 79]); hint(); }
function prepTick(dt) {
  if (!prep) return; prep.t += dt; const here = camState && camState !== 'nobody' && camState !== 'center' && camState !== 'far', held = here && swing.up ? clamp((performance.now() - swing.up) / 550, 0, 1) : 0;
  $('ring').setAttribute('stroke-dasharray', `${held * 100} 100`); $('ring').style.opacity = held > 0.02 ? 1 : 0; $('prepMsg').textContent = here ? '준비되면 손을 번쩍 들어 주세요' : camState === 'far' ? '조금만 가까이 와 주세요' : '가운데 밝은 칸에 몸이 다 보이게 서 주세요';
}
let doneAt = 0; // 시상식이 끝난 시각. 만세를 해도 시상식이 끊기지 않게 한다
function end() {
  S.phase = 'over'; doneAt = 0; const my = gen, r = active().map((i) => ({ i, n: S.players[i].name, s: total(S.players[i]), ball: S.players[i].ball })).sort((a, b) => b.s - a.s); r.forEach((x, k) => { x.rank = k && r[k - 1].s === x.s ? r[k - 1].rank : k + 1; });
  const prize = awards(r.map((x) => S.players[x.i]), stat), top = r.filter((x) => x.rank === 1), O = $('over'); $('hud').hidden = true; tip(''); shout('');
  const title = O.querySelector('h2'); title.textContent = '두구두구두구…'; title.className = ''; O.querySelector('footer').classList.remove('on'); O.hidden = false;
  $('tags').replaceChildren(...r.map((x, k) => { const d = el('div', undefined, 'tag r' + x.rank), s = el('b', '0'), a = el('small', prize[k]); d.append(el('span', x.n), s, a); return d; }));
  const tall = innerHeight > innerWidth, wide = r.length > 3; hold = tall ? [[0, 3.1, wide ? 7.2 : 4.4], [0, 0.9, -5.9]] : [[0, 2.05, wide ? 3 : 2.7], [0, 0.98, -5.9]]; cut_ = true;
  if (ac && S.sound) for (let k = 0; k < 14; k++) drum(ac.currentTime + 0.1 + k * 0.11, 0.1 + k * 0.012, 45);
  podium.start(r, (k) => { if (my !== gen) return; const d = $('tags').children[k], b = d.querySelector('b'), T = performance.now(); d.classList.add('on'); const run = () => { const u = Math.min(1, (performance.now() - T) / 700); b.textContent = Math.round(r[k].s * u); if (u < 1 && my === gen) requestAnimationFrame(run); }; run(); clack(4); tune([60 + (4 - r[k].rank) * 4, 67 + (4 - r[k].rank) * 4]); },
    () => { if (my !== gen) return; title.textContent = r.length === 1 ? '참 잘했어요!' : top.length > 1 ? '공동 1등이에요!' : top[0].n + ' 1등!'; title.className = 'win'; doneAt = performance.now(); $('tags').classList.add('win'); O.querySelector('footer').classList.add('on'); fanfare('strike', 2); confetti(240); });
  $('tags').classList.remove('win');
}
function tagSpots() { if (!podium.on) return; [...$('tags').children].forEach((d, k) => { const [x, y] = podium.spot(k, cam); d.style.left = x * 100 + '%'; d.style.top = y * 100 + '%'; }); }
function begin() {
  if (prep) endPrep(); lastWho = -1;
  if (!ready || !active().length) return; audio(); gen++; podium.stop(); hold = null; for (const k in shown) delete shown[k]; helper.stop(); save(); S.players.forEach((p) => { p.rolls = []; p.bonus = 0; }); bonus = false; closeFest(); enter(ARENA.forest); S.cur = active()[0];
  $('menu').hidden = $('over').hidden = true; $('hud').hidden = false; turn(true); tune([67, 72, 76]);
}
function home() { gen++; podium.stop(); hold = null; cut_ = true; helper.stop(); magic.stop(); if (prep) endPrep(); lastWho = -1; S.phase = 'menu'; shot = null; bonus = false; closeFest(); shout(''); $('over').hidden = $('hud').hidden = true; $('menu').hidden = false; }

/* ---------- 글자 화면 ---------- */
const el = (t, s, c) => { const e = document.createElement(t); if (s !== undefined) e.textContent = s; if (c) e.className = c; return e; };
const dot = (i) => { const d = el('img', undefined, 'dot'); d.src = pics[S.players[i].ball] || ''; d.alt = ''; return d; };
let pics = [], pinPics = [], ready = false;
function tip(s) { $('tip').textContent = s; $('tip').hidden = !s; $('tip').className = S.phase === 'show' ? 'low' : ''; }
function shout(s) { const v = $('shout'); v.classList.remove('on'); if (!s) return; v.setAttribute('aria-label', s); v.querySelectorAll('text').forEach((t) => { t.textContent = s; t.setAttribute('font-size', 150); }); void v.getBoundingClientRect(); v.classList.add('on'); }
let theme = 'train', popped = -1; const shown = {}; // 점수판 모양
function hud() {
  const me = P(), t = tally(me.rolls, S.nf), have = t.frames.filter((f) => f.done).length, key = S.cur; popped = shown[key] !== undefined && have > shown[key] ? have - 1 : -1; shown[key] = have;
  paint(theme, $('board'), $('list'), { name: me.name, ball: pics[me.ball], label: bonus ? '무지개!' : Math.min(t.cur + 1, S.nf) + '번째 판', frames: t.frames, cur: t.cur, popped, total: total(me), bonus: me.bonus, rows: active().map((i) => ({ name: S.players[i].name, ball: pics[S.players[i].ball], total: total(S.players[i]), now: i === S.cur })) });
}
// 상을 정하는 데 쓰는 기록
function stat(p) {
  const t = tally(p.rolls, S.nf), m = t.frames.map((f) => f.m), n = (c) => m.reduce((s, x) => s + x.filter((y) => y === c).length, 0), per = t.frames.map((f, i) => (f.t ?? 0) - (i ? t.frames[i - 1].t ?? 0 : 0));
  return { strikes: n('X'), spares: n('/'), bonus: p.bonus, pins: p.rolls.reduce((a, b) => a + b, 0), best: Math.max(0, ...per), steady: per.length && Math.min(...per) > 3 ? Math.min(...per) : 0 };
}
function cards() {
  $('cards').replaceChildren(...S.players.map((p, i) => {
    const c = el('section', undefined, 'card panel' + (p.on ? '' : ' off')), n = el('button', undefined, 'name'), row = el('div'), on = el('button', p.on ? '참가' : '쉬기'), r = el('button', '도랑 막기');
    n.id = 'name' + i; n.append(el('span', p.name)); n.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.2 4.3a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19z"/></svg>'); n.setAttribute('aria-label', p.name + ' 이름 바꾸기'); n.onclick = () => rename(i);
    on.setAttribute('aria-pressed', p.on); on.onclick = () => { p.on = !p.on; save(); cards(); }; r.setAttribute('aria-pressed', p.rail); r.onclick = () => { p.rail = !p.rail; save(); cards(); };
    const pick = el('button', undefined, 'pick'), im = el('img'); im.src = pics[p.ball] || ''; im.alt = BALLS[p.ball].name; pick.append(im, el('span', '공 바꾸기')); pick.onclick = () => picker(i); pick.disabled = !pics.length; const pp = el('button', undefined, 'pinpick'), pi = el('img'); pi.src = pinPics[p.pin || 0] || ''; pi.alt = PINS[p.pin || 0].name + ' 핀'; pp.append(pi, el('span', '핀 바꾸기')); pp.onclick = () => picker(i, 'pin'); pp.disabled = !pinPics.length; const top = el('div', undefined, 'gear'); top.append(pick, pp);
    row.append(on, r); c.append(n, row); const w = el('div', undefined, 'slot'); w.append(top, c); return w;
  }));
  $('rounds').replaceChildren(...[3, 5, 10].map((k) => { const b = el('button', k + '판'); b.setAttribute('aria-pressed', S.nf === k); b.onclick = () => { S.nf = k; save(); cards(); }; return b; }));
  $('start').disabled = !active().length;
}
// 이름 편집창. 태블릿 키보드에 가리지 않게 화면 맨 위에 띄운다
let naming = -1;
function rename(i) { const p = S.players[i], n = $('nameIn'); naming = i; $('nameBall').src = pics[p.ball] || ''; n.value = p.name; $('namer').hidden = false; n.focus({ preventScroll: true }); n.select(); }
function renamed(keep) {
  if (naming < 0) return; const i = naming; naming = -1; if (keep) { S.players[i].name = $('nameIn').value.trim().slice(0, 6) || '선수 ' + (i + 1); save(); }
  $('nameIn').blur(); $('namer').hidden = true; cards(); scrollTo(0, 0);
}
$('namer').querySelector('form').onsubmit = (e) => { e.preventDefault(); renamed(true); };
$('nameNo').onclick = () => renamed(false); $('namer').onclick = (e) => { if (e.target === $('namer')) renamed(true); };
$('nameIn').onkeydown = (e) => { if (e.key === 'Escape' && !e.isComposing) renamed(false); };
function picker(i, what = 'ball') {
  const p = S.players[i], d = $('picker'), list = what === 'pin' ? PINS : BALLS, art = what === 'pin' ? pinPics : pics; d.querySelector('h2').textContent = p.name + (what === 'pin' ? '의 핀 고르기' : '의 공 고르기');
  d.querySelector('div').replaceChildren(...list.map((b, k) => { const e = el('button'), im = el('img'); im.src = art[k]; im.alt = ''; if (what === 'pin') im.className = 'tall'; e.append(im, el('span', b.name)); e.setAttribute('aria-pressed', k === p[what]); e.onclick = () => { p[what] = k; save(); d.hidden = true; cards(); }; return e; }));
  d.hidden = false; d.querySelector('[aria-pressed=true]').focus();
}
$('picker').onclick = (e) => { if (e.target === $('picker') || e.target.id === 'pickClose') $('picker').hidden = true; };
const bits = [];
function confetti(n) { if (calm) return; const w = innerWidth; for (let i = 0; i < n; i++) bits.push({ x: Math.random() * w, y: -Math.random() * innerHeight * 0.6, vx: (Math.random() - 0.5) * 80, vy: 160 + Math.random() * 260, a: Math.random() * 6, s: 6 + Math.random() * 9, c: ['#ff5a3c', '#ffd23f', '#2fb5a8', '#fff', '#4f9fe0'][i % 5] }); }
function drawFx(dt) { const f = $('fx'), g = f.getContext('2d'); if (!bits.length && !f.dirty) return; g.clearRect(0, 0, f.width, f.height); f.dirty = bits.length; for (let i = bits.length; i--;) { const b = bits[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 5; if (b.y > f.height + 20) { bits.splice(i, 1); continue; } g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.a * 1.7)); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.65); g.restore(); } }

/* ---------- 손가락, 마우스, 키보드 ---------- */
let drag = null;
const unit = () => 2 * (cam.position.z + 0.35) * Math.tan(cam.fov * Math.PI / 360) * cam.aspect / W;
stage.addEventListener('pointerdown', (e) => { if (S.phase !== 'aim') return; audio(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: aim.x, s: [[e.timeStamp, e.clientX, e.clientY]] }; try { stage.setPointerCapture(e.pointerId); } catch {} });
stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || S.phase !== 'aim') return; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) drag.s.push([c.timeStamp, c.clientX, c.clientY]); while (e.timeStamp - drag.s[0][0] > 140) drag.s.shift();
  if (e.clientY > drag.y - 25) aim.x = clamp(drag.x0 + (e.clientX - drag.x) * unit(), -A.aimMax, A.aimMax);
  aim.back = clamp((e.clientY - drag.y) * unit() * 0.8, -0.25, 0.6); placeBall();
});
const drop = (e) => {
  if (!drag || e.pointerId !== drag.id) return; const s = drag.s; drag = null; aim.back = 0; if (S.phase !== 'aim') return;
  if (s.length > 1 && e.timeStamp - s[s.length - 1][0] < 130) { const a = s[0], m = s[s.length >> 1], b = s[s.length - 1], dt = Math.max(0.016, (b[0] - a[0]) / 1000), up = (a[2] - b[2]) / dt / innerHeight;
    if (up > 0.35 && a[2] - b[2] > 12) { const k = (b[1] - a[1]) / (a[2] - b[2]), bend = (b[1] - m[1]) / Math.max(4, m[2] - b[2]) - (m[1] - a[1]) / Math.max(4, a[2] - m[2]); return throwBall({ power: clamp((up - 0.35) / 2.6, 0, 1), target: aim.x + clamp(k, -1, 1) * 2.6 * A.half / 1.25, spin: clamp(bend * 0.8, -1, 1) }); } }
  placeBall();
};
stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
let charge = 0;
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || S.phase !== 'aim') return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { aim.x = clamp(aim.x + (e.key === 'ArrowLeft' ? -0.07 : 0.07), -A.aimMax, A.aimMax); placeBall(); e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur?.(); charge ||= performance.now(); }
});
addEventListener('keyup', (e) => { if (e.code === 'Space' && charge) { const p = power(); charge = 0; throwBall({ power: p, target: aim.x }); } });
const power = () => { const t = ((performance.now() - charge) / 1100) % 2; return t < 1 ? t : 2 - t; };

/* ---------- 웹캠 ---------- */
let camState = '';
const TEXT = { back: '좋아요! 이제 앞으로 휙!', slow: '조금만 더 빠르게 휙!', short: '팔을 어깨 가까이까지 올려요!', nobody: '화면 가운데에 몸이 다 보이게 서 주세요', center: '화면 가운데 밝은 칸에 서 주세요', settle: '제자리에 서 주세요', edge: '화면 가운데로 조금 와 주세요', far: '조금만 가까이 와 주세요', lower: '팔을 편하게 내려 주세요', ready: '팔을 뒤로 뺐다가 앞으로 굴려요!' };
function hint() { if (camOn() && S.phase === 'aim') tip(TEXT[camState] || TEXT.nobody); }
const swing = new Swing({
  aim: (x) => { if (S.phase === 'aim' && !drag) { aim.x += (clamp(x * 2.5 * A.aimMax, -A.aimMax, A.aimMax) - aim.x) * 0.18; placeBall(); } },
  throw: (o) => throwBall({ power: o.power, target: aim.x + o.side * 1.3 * A.half / 1.25, spin: o.spin }),
  raise: () => { if (prep) { if (prep.t > 1) go(); } else if (S.phase === 'menu') { if (naming < 0) begin(); } else if (S.phase === 'over' && doneAt && performance.now() - doneAt > 6000) begin(); },
  state: (s) => { if (s !== camState) { camState = s; $('camMsg').textContent = ['ready', 'back', 'slow', 'short'].includes(s) ? '손을 점선 위로 휙!' : TEXT[s]; hint(); } },
});
// 그림 안내: 지금 할 동작을 토끼가 보여 준다
const mix = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
let armNow = 0, stepNow = -1;
function guide(t, dt) {
  if ($('guide').hidden || S.phase !== 'aim') return; let want = 0, step = 0;
  if (camState === 'back') { const k = (t * 1.5) % 1; want = k < 0.45 ? -55 : mix(-55, 80, (k - 0.45) / 0.2); step = 2; }
  else if (camState === 'ready' || camState === 'slow' || camState === 'short') { const k = (t * 0.42) % 1; step = k < 0.18 ? 0 : k < 0.52 ? 1 : 2; want = k < 0.18 ? 0 : k < 0.45 ? mix(0, -55, (k - 0.18) / 0.2) : k < 0.52 ? -55 : k < 0.86 ? mix(-55, 80, (k - 0.52) / 0.1) : mix(80, 0, (k - 0.86) / 0.12); }
  armNow += (want - armNow) * Math.min(1, dt * 22); $('gArm').setAttribute('transform', `rotate(${(-armNow).toFixed(1)} 100 92)`); $('gBody').setAttribute('transform', `rotate(${(armNow * 0.09).toFixed(1)} 98 170)`);
  $('gBack').style.opacity = step === 1 ? 1 : 0.15; $('gFwd').style.opacity = step === 2 ? 1 : 0.15;
  if (step !== stepNow) { stepNow = step; [...$('gSteps').children].forEach((e, i) => { e.className = i === step ? 'on' : ''; }); }
}
async function camera() {
  const say = (s) => { $('camMsg').textContent = s; };
  if (camOn()) { stopCam(); return; }
  for (const b of ['camBtn', 'camBtn2']) $(b).disabled = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    $('camBtn2').textContent = '준비하고 있어요'; await startCam($('vid'), $('cam'), swing, say);
    $('cam').hidden = $('guide').hidden = false; $('camBtn').textContent = $('camBtn2').textContent = '웹캠 끄기'; camState = ''; if (S.phase === 'aim') prepare(); else hint();
  } catch (e) {
    console.error(e); stopCam();
    say(e.name === 'NotAllowedError' ? '여기서는 웹캠을 쓸 수 없어요. 노트북 크롬에서 허용한 뒤 다시 눌러 주세요' : e.name === 'NotFoundError' ? '연결된 웹캠이 없어요' : '동작 인식을 켜지 못했어요. 손으로 밀어서 해 주세요');
    $('camBtn2').textContent = e.name === 'NotAllowedError' ? '웹캠 다시 켜기' : '웹캠 켜기';
  }
  for (const b of ['camBtn', 'camBtn2']) $(b).disabled = false;
}
addEventListener('camoff', () => { if (prep) { endPrep(); S.phase = 'aim'; tip(P().name + ' 차례! 공을 위로 밀어 올려요'); } $('cam').hidden = $('guide').hidden = true; $('camBtn').textContent = '웹캠 켜기'; $('camBtn2').textContent = '웹캠 켜기'; $('camMsg').textContent = '공을 위로 쓸어 올리면 굴러가요'; });
$('camBtn').onclick = $('camBtn2').onclick = camera;
$('start').onclick = begin; $('again').onclick = begin; $('home').onclick = $('quit').onclick = home;
$('prepGo').onclick = go;
const fulls = [...document.querySelectorAll('.full')], fullUi = () => { for (const b of fulls) { b.hidden = !document.fullscreenEnabled; b.textContent = document.fullscreenElement ? '전체 화면 끄기' : '전체 화면'; } };
const fullToggle = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }))?.catch?.(() => {}); };
for (const b of fulls) b.onclick = () => { fullToggle(); b.blur(); };
document.addEventListener('fullscreenchange', fullUi); fullUi();
addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) fullToggle(); });
const sndUi = () => { $('snd').setAttribute('aria-pressed', S.sound); $('snd').textContent = S.sound ? '소리 켜짐' : '소리 꺼짐'; };
$('snd').onclick = () => { S.sound = !S.sound; sndUi(); save(); };

/* ---------- 매 화면 ---------- */
let last = 0, acc = 0, clock = 0; const eye = new THREE.Vector3(), look = new THREE.Vector3(), eyeT = new THREE.Vector3(), lookT = new THREE.Vector3(), E1 = new THREE.Euler();
function shotCam(b, dt) {
  if (hold) { const m = cut_ ? 1 : 1 - Math.exp(-4 * dt); cut_ = false; eye.lerp(eyeT.set(...hold[0]), m); look.lerp(lookT.set(...hold[1]), m); cam.position.copy(eye); cam.lookAt(look); cam.updateMatrixWorld(); return; }
  const { head, cam: c } = A, big = A === ARENA.rainbow, z0 = c.p[2]; let k = 5;
  if (S.phase === 'roll' || S.phase === 'show') {
    const f = clamp((-b.z - 0.3) / (-head - 0.3), 0, 1), stop = head + (big ? 9.5 : 7.4); eyeT.set(b.x * 0.25, c.p[1] - 0.65 * f, Math.max(stop, b.z + z0 + 0.2)); lookT.set(0, c.l[1] * (1 - f) + 0.75 * f, Math.max(head - 1.5, eyeT.z - 10.7)); k = 7;
    if (shot?.hit) { eyeT.set(0, big ? 2.7 : 1.75, head + (big ? 8.2 : 5.9)); lookT.set(0, 0.75, head - 1.2); k = 3; }
    if (fest) { // 처음엔 핀 가까이, 이어서 뒤로 물러나며 하늘의 폭죽까지
      const u = clamp((fest.t - 0.7) / 1.8, 0, 1), s = u * u * (3 - 2 * u), a = Math.sin(fest.t * 0.55) * 0.9; if (!calm) { eyeT.set(a * (1 + s), (big ? 2.4 : 1.35) + s * 1.0, head + (big ? 7 : 4.6) + s * (big ? 6 : 7)); lookT.set(0, 0.8 + s * 2.5, head - 1.5); } k = 2.6; }
  } else { eyeT.set(aim.x * 0.12, c.p[1], z0); lookT.set(...c.l); k = 6; }
  if (cut_ || aiming() && eye.z < head + 14) { eye.copy(eyeT); look.copy(lookT); cut_ = false; } else { const m = 1 - Math.exp(-k * dt); eye.lerp(eyeT, m); look.lerp(lookT, m); }
  cam.position.copy(eye); cam.lookAt(look); cam.updateMatrixWorld();
}
let slowMs = 0, coarse = false;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000 || 0, dt = Math.min(0.05, raw); last = t; drawFx(dt); if (!ready || S.phase === 'menu') return; clock += dt;
  if (!coarse && raw < 0.5) { slowMs = slowMs * 0.98 + raw * 20; if (slowMs > 30 && clock > 5) { coarse = true; renderer.setPixelRatio(Math.min(1, renderer.getPixelRatio() * 0.7)); renderer.setSize(W, H, false); } } // 느린 기기에서는 해상도를 낮춘다
  acc += dt * slow; while (acc > STEP) { acc -= STEP; if (S.phase === 'roll') physics(STEP); else if (S.phase === 'show') A.world.step(); }
  const b = A.ballB.translation(), v = A.ballB.linvel(); A.ball.position.copy(b); A.ball.visible = !podium.on;
  if (aiming()) A.ball.quaternion.setFromEuler(E1.set(-0.32 + Math.sin(clock * 1.6) * 0.03, Math.sin(clock * 0.9) * 0.1, -aim.x * 0.5)); else A.ball.quaternion.copy(A.ballB.rotation());
  for (const p of A.pins) { p.mesh.position.copy(p.body.translation()); p.mesh.quaternion.copy(p.body.rotation()); if (p.drop > 0) { p.drop = Math.max(0, p.drop - dt * 1.7); p.mesh.position.y += 2.4 * p.drop * p.drop; } }
  if (roll) roll.gain.value += ((S.phase === 'roll' && S.sound && b.z > A.head - 2 ? Math.min(0.9, Math.abs(v.z) * 0.055) : 0) - roll.gain.value) * 0.2;
  $('power').hidden = !charge || S.phase !== 'aim'; if (charge) $('power').firstChild.style.width = power() * 100 + '%';
  prepTick(Math.min(0.5, raw)); guide(clock, dt); shotCam(b, dt); festTick(dt, clock); magic.tick(dt * (S.phase === 'roll' ? slow : 1), clock, A.ball.position, S.phase === 'roll', H * renderer.getPixelRatio() / 2); const cz = podium.on ? -5.9 : aiming() ? 0 : clamp(b.z, A.head - 1, 0) - 0.5; sun.position.set(-7, 9, cz + 6.5); sun.target.position.set(0, 0, cz);
  A.lights?.tick(clock, fest || podium.happy ? 1 : A === ARENA.rainbow ? 0.75 : 0); A.fans?.forEach((f) => f.tick(clock, dt, fest || podium.happy ? 1 : 0)); helper.tick(dt, clock); streak.tick(dt, clock); podium.tick(dt, clock); tagSpots();
  if (gold && gold.up && aiming()) { const h = gold.home; if (Math.random() < dt * 9) { const a = Math.random() * 6.283; party.spark(h.x + Math.cos(a) * 0.24, 0.2 + Math.random() * 1.1, h.z + Math.sin(a) * 0.24, 0, 0.35, 0, new THREE.Color(1, 0.85, 0.4), 0.8); } }
  scene.updateMatrixWorld(); if (!coarse) mirror(renderer, scene, cam, [...A.flat, ...magic.parts(), magic.pts, party.d.m, party.beams]); renderer.render(scene, cam);
}

cards(); sndUi(); size(); addEventListener('resize', size);
$('start').disabled = true; $('start').textContent = '불러오는 중';
(async () => {
  const [, env, animals] = await Promise.all([RAPIER.init(), new THREE.TextureLoader().loadAsync('start.jpg'), beasts()]);
  env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace; scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(env).texture; scene.environmentIntensity = 1.15;
  pics = thumbs(renderer, scene.environment); pinPics = pinThumbs(renderer, scene.environment); cards(); build(ARENA.forest); await dress(ARENA.forest, 'forest', animals); size(); enter(ARENA.forest); rack(true); placeBall(); renderer.compile(scene, cam);
  ready = true; $('start').textContent = '게임 시작'; $('start').disabled = !active().length;
  build(ARENA.rainbow); await dress(ARENA.rainbow, 'rainbow', animals); size(); ARENA.rainbow.ready = true; // 보너스 판은 뒤에서 마저 불러온다
})().catch((e) => { console.error(e); if (!ready) $('start').textContent = '불러오지 못했어요'; });
requestAnimationFrame(frame);
window.bowling = { S, ARENA, aim, throwBall, swing, begin, physics, rack, placeBall, enter, tune: (m, k, d, f) => { for (const x of ARENA.forest.pins) { x.body.setAngularDamping(d); const c = x.body.collider(0); c.setMass(m); c.setRestitution(k); c.setFriction(f); } }, get A() { return A; }, get ready() { return ready; }, end, hud, podium, theme: (t) => { theme = t; hud(); }, newGen: () => { gen++; podium.stop(); }, PINS, streak, helper, STREAK, shout, tip, fanfare, confetti, rescue, golden, wearPins, camera: (h) => { hold = h; cut_ = true; }, setGold: (k) => { gold = k === null ? null : A.pins[k]; wearPins(P().pin || 0); }, get gen() { return gen; }, closeFest, get pinPics() { return pinPics; }, setPhase: (s) => { S.phase = s; }, startShow: () => { audio(); $('menu').hidden = true; S.cur = 0; enter(ARENA.forest); }, magic, lucky, bonus: (v) => { bonus = v; }, turn, celebrate, prepare, bump: () => { gen++; helper.stop(); closeFest(); }, view: () => ({ eye, look }) }; // 시험용
