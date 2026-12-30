// 볼링 점수 계산. rolls: 한 사람이 굴린 결과(쓰러뜨린 핀 수)의 목록, nf: 전체 판 수
export function tally(rolls, nf) {
  const out = [];
  let i = 0, cum = 0, open = false, cur = -1, ball = 0, standing = 10;
  const mark = (n) => (n === undefined ? '' : n === 0 ? '-' : String(n));
  for (let f = 0; f < nf; f++) {
    const last = f === nf - 1, [a, b, c] = [rolls[i], rolls[i + 1], rolls[i + 2]];
    let m, score, done, used;
    if (last) {
      const bonus = a === 10 || (b !== undefined && a + b === 10);
      done = bonus ? c !== undefined : b !== undefined;
      m = [a === 10 ? 'X' : mark(a)];
      m.push(b === undefined ? '' : a === 10 ? (b === 10 ? 'X' : mark(b)) : a + b === 10 ? '/' : mark(b));
      if (bonus) m.push(c === undefined ? '' : a === 10 && b !== 10 ? (b + c === 10 ? '/' : mark(c)) : c === 10 ? 'X' : mark(c));
      score = done ? a + b + (bonus ? c : 0) : undefined;
      used = [a, b, c].filter((v) => v !== undefined).length;
      if (!done) {
        ball = used;
        standing = used === 0 ? 10 : used === 1 ? (a === 10 ? 10 : 10 - a) : a === 10 && b !== 10 ? 10 - b : 10;
      }
    } else if (a === 10) {
      m = ['', 'X']; done = true; used = 1;
      score = b !== undefined && c !== undefined ? 10 + b + c : undefined;
    } else {
      m = [mark(a), b === undefined ? '' : a + b === 10 ? '/' : mark(b)];
      done = b !== undefined; used = done ? 2 : a === undefined ? 0 : 1;
      score = !done ? undefined : a + b === 10 ? (c === undefined ? undefined : 10 + c) : a + b;
      if (!done) { ball = used; standing = used ? 10 - a : 10; }
    }
    if (score === undefined) open = true;
    if (!open) cum += score;
    out.push({ m, t: open ? null : cum, done });
    if (!done && cur < 0) { cur = f; break; }
    i += used;
  }
  const n = out.length;
  while (out.length < nf) out.push({ m: ['', ''], t: null, done: false });
  return { frames: out, total: cum, cur: cur < 0 ? nf : n - 1, ball, standing, over: cur < 0 };
}

// 지금까지 이어진 연속 스트라이크 수. 스페어로 넘어뜨린 10개는 세지 않는다
export function streakOf(rolls, nf) {
  let run = 0, i = 0;
  for (let f = 0; f < nf && i < rolls.length; f++) {
    if (f < nf - 1) { if (rolls[i] === 10) { run++; i++; } else { if (i + 1 >= rolls.length) return 0; run = 0; i += 2; } }
    else { let up = 10, fresh = true; for (; i < rolls.length; i++) { if (fresh && rolls[i] === 10) run++; else { run = 0; up -= rolls[i]; fresh = up <= 0; if (fresh) up = 10; } } }
  }
  return run;
}
