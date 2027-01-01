// 웹캠 동작 인식. 영상은 이 브라우저 안에서만 쓰고 어디에도 보내거나 저장하지 않는다.
const map = (v, a, b, c, d) => c + (d - c) * Math.min(1, Math.max(0, (v - a) / (b - a)));

const DEG = 180 / Math.PI;
// 몸 좌표를 받아 굴리기 동작(내리기, 뒤로, 앞으로)을 찾는다. on = {aim(x), throw({power,side,spin}), raise(), state(이름)}
export class Swing {
  constructor(on) { this.on = on; this.reset(); }
  reset() { this.a = [0, 1].map(() => ({ H: [], low: 0, armed: false, hold: 0, back: 0, elbow: 0.4, fast: 0 })); this.short = 0; this.up = 0; this.block = 0; this.slow = 0; }
  live = true; seen = 0; body = []; // live: 굴리기를 받을지. seen: 이 사람이 보이기 시작한 때
  gone() { this.seen = 0; this.body.length = 0; const b = this.block; this.reset(); this.block = b; }
  feed(lm, world, t, aspect = 4 / 3) {
    const see = (i, v) => lm && lm[i] && (lm[i].visibility ?? 1) > v;
    if (![11, 12, 23, 24].every((i) => see(i, 0.35))) { this.gone(); this.line = 0; this.on.state('nobody'); return; }
    const mid = (a, b) => ({ x: (lm[a].x + lm[b].x) / 2, y: (lm[a].y + lm[b].y) / 2 }), sh = mid(11, 12), hip = mid(23, 24);
    const torso = Math.hypot((sh.x - hip.x) * aspect, sh.y - hip.y); if (torso < 0.06) { this.on.state('far'); return; }
    // 걸어 들어오거나 자리를 바꾸는 중에는 팔이 흔들려도 굴리기로 보지 않는다
    const X = hip.x * aspect, B = this.body; this.seen ||= t; B.push({ t, X, torso }); while (t - B[0].t > 1200) B.shift();
    const span = (ms) => { const c = B.filter((b) => t - b.t < ms), x = c.map((b) => b.X), s = c.map((b) => b.torso); return [(Math.max(...x) - Math.min(...x)) / torso, Math.max(...s) / Math.min(...s)]; };
    const far = span(1200), near = span(500), edge = (i, m = 0.03) => lm[i].x < m || lm[i].x > 1 - m, inside = hip.x > 0.12 && hip.x < 0.88 && !edge(11) && !edge(12);
    const still = t - this.seen > 900 && inside && far[0] < 0.42 && far[1] < 1.16, calm = inside && near[0] < 0.45 && near[1] < 1.5; // still: 준비할 때는 제자리에, calm: 휘두르는 동안은 조금 움직여도 된다
    let raised = false, busy = false, cutoff = false;
    for (const k of [0, 1]) {
      const A = this.a[k], s = 11 + k, e = 13 + k, w = 15 + k;
      // 손이 몸 뒤로 가려지면 팔꿈치 방향으로 손 위치를 짐작한다
      // 손이나 팔꿈치가 화면 가장자리를 벗어나면 위치가 튀므로 그 팔은 처음부터 다시 본다
      if ((lm[w] && (edge(w, 0.065) || lm[w].y > 1.02)) || (lm[e] && edge(e, 0.05))) { A.H.length = 0; A.armed = false; A.back = A.low = 0; cutoff = true; continue; }
      const guess = !see(w, 0.3); if (guess && !see(e, 0.3)) { if (A.armed) { A.back ||= t; busy = true; } continue; }
      const at = (L) => { const p = (c) => (guess ? L[e][c] + (L[e][c] - L[s][c]) * 0.85 : L[w][c]); return { x: p('x'), y: p('y'), z: p('z') }; };
      const p = at(lm), q = world && world[s] ? at(world) : null;
      const h = (hip.y - p.y) / torso, side = -((p.x - lm[s].x) * aspect) / torso; // h: 0 = 골반, 1 = 어깨 높이. side: 거울 방향, 오른쪽이 +
      const fwd = q ? world[s].z - q.z : 1, ang = q ? Math.atan2(fwd, Math.max(0.02, q.y - world[s].y)) * DEG : h * 80; // ang: 늘어뜨린 팔이 0, 앞이 +, 뒤가 -
      const H = A.H; H.push({ t, h, side, ang, guess }); while (H.length && t - H[0].t > 900) H.shift();
      const need = Math.min(0.68, Math.max(0.5, A.elbow + 0.14)); // 손이 올라와야 하는 높이: 늘어뜨린 팔꿈치보다 확실히 위, 어깨보다는 아래
      const low = h < 0.17 && Math.abs(ang) < 38; if (low) { if (see(e, 0.3)) A.elbow += ((hip.y - lm[e].y) / torso - A.elbow) * 0.1; A.low ||= t; if (t - A.low > 160 && still) { A.armed = true; A.back = 0; } if (A.armed) A.hold = t; } else A.low = 0;
      if (A.armed && (ang < -13 || (h > 0.1 && fwd < 0.03))) { A.back ||= t; A.hold = t; } // 뒤로 빼고 있는 동안은 계속 기다린다
      if (!low && h > 0.16) busy = true; if (Math.abs(ang) > 24 && h > 0.05) busy = true; if (h > 1.35) raised = true;
      if (A.armed && t - A.hold > 1500) { A.armed = false; A.back = 0; }
      if (!calm || !this.live) { A.armed = false; A.back = 0; A.low = 0; continue; }
      if (!A.armed || t < this.block || guess) continue; // 짐작한 위치로는 굴리지 않는다
      let v = 0, u = 0; // 손이 올라가는 속도(몸통/초), 팔이 앞으로 도는 속도(도/초)
      for (let i = H.length - 1; i > 0 && t - H[i].t < 260; i--) for (let j = i - 1; j >= 0; j--) { const d = H[i].t - H[j].t; if (d < 45 || H[i].guess || H[j].guess) continue; if (d > 240 && j < i - 1) break; v = Math.max(v, (H[i].h - H[j].h) / d * 1000); u = Math.max(u, (H[i].ang - H[j].ang) / d * 1000); }
      const high = h > need, rise = high && fwd > 0, turn = high && ang > 30 && (A.back || H.some((x) => x.ang < 10));
      if ((rise && v > 1.25) || (turn && u > 170)) {
        const start = H.reduce((a, b) => (b.h < a.h ? b : a)), m = H[Math.max(0, H.length - 3)]; this.reset(); this.block = t + 1200;
        this.on.throw({ power: Math.max(map(v, 1.25, 10, 0, 1), map(u, 170, 700, 0, 1)), side: side - start.side, spin: Math.max(-1, Math.min(1, (side - m.side) * 2)) }); return;
      }
      if (rise) this.slow = t;
      // 휘두르긴 했는데 손이 덜 올라온 경우 알려 준다
      if (!high && h > 0.2 && fwd > 0 && (v > 1.25 || u > 170)) A.fast = Math.max(A.fast, h); else if (A.fast && low) { if (A.fast > 0.24) this.short = t; A.fast = 0; }
    }
    if (raised && t - this.seen > 500) { this.up ||= t; if (t - this.up > 550) { this.up = t + 1500; this.on.raise(); } } else this.up = 0;
    if (!busy) this.on.aim((0.5 - hip.x) * 2);
    const on = this.a.filter((x) => x.armed); this.line = hip.y - Math.min(0.68, Math.max(0.5, Math.max(this.a[0].elbow, this.a[1].elbow) + 0.14)) * torso;
    this.on.state(this.short && t - this.short < 1800 ? 'short' : !inside || (cutoff && !on.length) ? 'edge' : !calm || (!on.length && !still) ? 'settle' : this.slow && t - this.slow < 1300 ? 'slow' : on.some((x) => x.back) ? 'back' : on.length ? 'ready' : 'lower');
  }
}

// 화면 가운데에 선 사람을 골라 그 사람만 따라간다. 창(c ± w) 밖은 가려서 옆 사람이 잡히지 않게 한다
export class Focus {
  constructor(again) { this.again = again; this.free(); } // again: 사람을 새로 찾게 한다
  free() { this.on = false; this.c = 0.5; this.w = 0.2; this.x = 0.5; this.seen = 0; this.miss = 0; }
  retry(t) { if (t - (this.last ?? -1e9) > 350) { this.last = t; this.again(); } }
  // 돌려주는 값: ok = 이 사람, lost = 안 보임, off = 가운데가 아님, skip = 잠깐 다른 사람으로 튐
  pick(lm, t, live, aspect = 4 / 3) {
    const good = lm && [11, 12, 23, 24].every((i) => (lm[i].visibility ?? 1) > 0.35);
    if (!good) { if (this.on && t - this.seen > 900) { this.free(); this.again(); } return 'lost'; }
    const x = (lm[23].x + lm[24].x) / 2, torso = Math.hypot(((lm[11].x + lm[12].x) / 2 - x) * aspect, (lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2);
    if (!this.on) { if (Math.abs(x - 0.5) > 0.14) { this.retry(t); return 'off'; } this.on = true; this.x = x; this.seen = t; }
    else if (!live && Math.abs(x - 0.5) > 0.2) { this.free(); this.again(); return 'off'; } // 차례를 기다릴 때 가운데를 떠나면 놓아준다
    else if (Math.abs(x - this.x) * aspect > Math.max(0.1, torso * 0.55) && t - this.seen < 350) { if (++this.miss > 2) this.retry(t); return 'skip'; }
    this.miss = 0; this.seen = t; this.x = x; this.c = x; this.w = Math.max(0.24, 1.6 * torso / aspect); return 'ok';
  }
}

const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src)); document.head.append(s); });
let pose, stream; const focus = new Focus(() => pose?.reset?.()), eye = document.createElement('canvas');
export const camOn = () => !!stream;
export async function startCam(video, canvas, swing, say) {
  stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: { ideal: 60 }, facingMode: 'user' } });
  stream.getTracks()[0].addEventListener('ended', stopCam);
  video.srcObject = stream; await video.play();
  const g = canvas.getContext('2d');
  let res = null, vc = 0.5, vw2 = 0.2; focus.free();
  const draw = () => {
    if (!stream) return;
    const W = canvas.width, H = canvas.height, vw = video.videoWidth, vh = video.videoHeight, k = Math.max(W / vw, H / vh);
    const px = (p) => [W / 2 - (p.x - 0.5) * vw * k, H / 2 + (p.y - 0.5) * vh * k];
    g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(video, (W - vw * k) / 2, (H - vh * k) / 2, vw * k, vh * k); g.restore();
    // 지금 보고 있는 구역만 밝게 보여 준다
    vc += (focus.c - vc) * 0.15; vw2 += (focus.w - vw2) * 0.15; const L = px({ x: vc + vw2 })[0], R = px({ x: vc - vw2 })[0];
    g.fillStyle = 'rgba(8,30,28,.62)'; g.fillRect(0, 0, L, H); g.fillRect(R, 0, W - R, H);
    if (!focus.on) { g.strokeStyle = '#ffd23f'; g.lineWidth = 5; g.strokeRect(L, 3, R - L, H - 6); }
    const lm = res && res.poseLandmarks;
    if (lm && swing.live && swing.line) { const y = px({ x: 0, y: swing.line })[1]; g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]); } // 손이 넘어야 하는 높이
    if (lm) {
      g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#ffc93f'; g.beginPath();
      [16, 14, 12, 11, 13, 15].forEach((i, n) => g[n ? 'lineTo' : 'moveTo'](...px(lm[i]))); g.stroke();
      for (const i of [15, 16]) { g.fillStyle = '#e0432c'; g.strokeStyle = '#fff6e3'; g.lineWidth = 4; g.beginPath(); g.arc(...px(lm[i]), 11, 0, 7); g.fill(); g.stroke(); }
    }
    requestAnimationFrame(draw);
  };
  draw();
  if (!pose) {
    say('동작 인식을 준비하고 있어요');
    const base = new URL('pose/', document.baseURI).href;
    await loadScript(base + 'pose.js');
    const p = new window.Pose({ locateFile: (f) => base + (window.POSE_NAMES?.[f] ?? f) });
    p.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    p.onResults((r) => pose.cb?.(r));
    await p.initialize(); pose = p;
  }
  pose.cb = (r) => {
    const t = performance.now(), asp = video.videoWidth / video.videoHeight, k = focus.pick(r.poseLandmarks, t, swing.live, asp);
    if (k === 'skip') return; res = k === 'ok' ? r : null;
    if (k === 'off') { swing.gone(); swing.line = 0; swing.on.state('center'); } else swing.feed(k === 'ok' ? r.poseLandmarks : null, r.poseWorldLandmarks, t, asp);
  };
  const look = () => { // 보는 구역 밖을 회색으로 가린 그림을 인식기에 준다
    const w = (eye.width = video.videoWidth), h = (eye.height = video.videoHeight), e = eye.getContext('2d'), a = Math.max(0, (focus.c - focus.w) * w), b = Math.min(w, (focus.c + focus.w) * w);
    e.fillStyle = '#808080'; e.fillRect(0, 0, w, h); e.drawImage(video, a, 0, b - a, h, a, 0, b - a, h); return eye;
  };
  const loop = async () => {
    if (!stream) return;
    if (video.readyState >= 2 && !document.hidden) { try { await pose.send({ image: look() }); } catch (e) { console.error(e); stopCam(); say('동작 인식이 멈췄어요. 다시 켜 주세요'); return; } }
    setTimeout(loop, 8);
  };
  loop();
}
export function fresh() { focus.free(); pose?.reset?.(); } // 차례가 바뀌면 사람을 새로 찾는다
export function stopCam() { stream?.getTracks().forEach((t) => t.stop()); stream = null; dispatchEvent(new Event('camoff')); }
