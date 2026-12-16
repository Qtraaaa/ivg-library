/* infinite visual grammar manual · 2판 IT 방향 시험 v 1.0.0 (가안)
 * 원칙(2판 설계 4-0 고침, 261210): 되풀이되는 패턴 자체의 생성 규칙이 다가감을 만든다. 모양 라이브러리를 길에 얹지 않는다.
 * IT 뜻(2판 정의): 되풀이마다 조금씩 달라지되 그 차이가 점점 작아진다. 0이 되지 않으므로 바뀜은 끝나지 않는다.
 *   1판: IT01 Roughen + Blend 35단계 · IT02 힐베르트 곡선 단계를 세로로 이어 붙임 · IT03 하프톤 + Bloat.
 * 방향 셋 — 앞 되풀이에 같은 연산을 한 번 더 해서 다음 되풀이를 만든다(차이는 연산이 스스로 줄인다):
 *   smooth : 매끈해지는 되풀이 — 거친 곡선에 같은 매끈하게 하기를 거듭. 주파수마다 dᵏ로 줄어 끝내 0이 되지 않는다(IT01의 일반화).
 *   stage  : 단계가 오르는 곡선 — 다시 쓰기 규칙(힐베르트 · 용 · 레비 C · 시에르핀스키 화살촉)을 띠마다 한 단계 올린다(IT02의 일반화).
 *   settle : 가라앉는 무질서 — 흩어진 점이 이웃을 밀어내며 질서로 가라앉는다. 화면을 가로질러 되풀이 횟수가 오른다(설계 "Schotter의 반대 방향").
 * 밝기: SS v 1.3.0과 같은 맞춤(겹침 먼저 — 굵기 배율 1→3, 못 미치면 불투명 0.92). 재기는 내보내기 해상도 창 16개.
 */
(function (G) {
  'use strict';
  const C = G.IVG2;
  const VERSION = '1.2.1';
  const DIRS = ['smooth', 'stage', 'settle', 'derham'];  // v 1.1.0: 남은 방향 = smooth · derham. stage(띠마다 같은 곡선 = 벽지, 띠 사이 점프) · settle(밀어내기는 고른 흩뿌림까지만 → 바뀜이 안 보임)는 뺌
  const LIVE = ['smooth', 'derham'];
  const KO = { smooth: '매끈해지는 되풀이', stage: '단계가 오르는 곡선', settle: '가라앉는 무질서', derham: '잦아드는 갈라짐' };
  const TAU = Math.PI * 2;
  const id = s => '2IT-' + String(s).padStart(6, '0');
  const SHARE = 0.3, BRIGHT_MAX = 0.12, SOLID = 0.06, KW = [1, 1.5, 2.2, 3], MAXPTS = 1.5e6;

  function mood(seed, dir) {
    const M = C.rng('ivg2', 'IT', 'v1.0', 'mood', seed, dir);
    return { alpha: M.range(0.3, 0.55), w: M.range(0.0008, 0.002),
      light: { x: M.range(-0.15, 1.15), y: M.range(-0.2, 0.75), reach: M.range(0.5, 0.95), floor: M.int(150, 215), glow: M.int(35, 80) } };
  }

  function params(seed, dir, F) {
    if (dir === 'mix') dir = C.rng('ivg2', 'IT', 'v1.1', 'dir', seed).chance(0.5) ? 'smooth' : 'derham';
    const R = C.rng('ivg2', 'IT', 'v1.0', dir, seed), P = { seed, dir, version: VERSION }, Lg = Math.max(F.W, F.H);
    if (dir === 'smooth') {
      P.closed = R.chance(0.45); P.d = R.range(0.9, 0.975); P.NF = 120;
      P.K = Math.max(40, Math.min(200, Math.ceil(Math.log(0.12) / Math.log(P.d) * R.range(0.9, 1.15))));  // v 1.2.1 펼침: 낮은 결이 화면 끝에서 약 1/8 — 높은 결은 앞 1/3에서 먼저 잦아든다
      const gam = R.range(0.3, 0.75), pw = R.range(0.5, 2.5); P.modes = [];
      for (let f = 1; f <= P.NF; f++) P.modes.push({ f, a: Math.pow(f, -gam) * R.range(-1, 1), ph: R.f() * TAU, w: 1 + pw * f / P.NF });
      let rms = 0; for (const m of P.modes) rms += m.a * m.a / 2; rms = Math.sqrt(rms);
      P.sig0 = R.range(0, 0.015);
      if (P.closed) {
        P.c = [R.range(0.1, 0.9) * F.W, R.range(0.1, 0.9) * F.H]; P.geo = R.chance(0.5);
        P.R0 = R.range(0.01, 0.05) * Lg; const Dm = Math.max(...[[0, 0], [F.W, 0], [0, F.H], [F.W, F.H]].map(q => Math.hypot(q[0] - P.c[0], q[1] - P.c[1]))) * 1.03;
        P.gap = (Dm - P.R0) / P.K; P.q = Math.pow(Dm / P.R0, 1 / P.K);  // 마지막 고리가 가장 먼 모서리에 닿는다
        P.flip = P.geo ? true : R.chance(0.5);  // 거친 쪽이 안(false) / 바깥(true). 등비 고리는 안쪽 고리가 작아 거친 쪽이 점이 되므로 바깥
      } else {
        P.ang = R.f() * Math.PI; P.gap = Lg * R.range(1.0, 1.25) / P.K; P.flip = R.chance(0.5);
      }
      P.ampG = R.range(1.2, 3.5) / rms;  // 그 자리 간격의 배수
    } else if (dir === 'stage') {
      P.curve = R.wpick([['hilbert', 1], ['dragon', 1], ['levy', 0.8], ['arrow', 0.8]]);
      P.arr = R.wpick([['stack', 1], ['ring', 0.8]]); P.n0 = R.int(1, 2); P.bands = R.int(5, 9);
      P.ang = R.chance(0.5) ? 0 : R.range(-0.5, 0.5); P.c = [R.range(0.2, 0.8) * F.W, R.range(0.2, 0.8) * F.H]; P.rIn = R.range(0.03, 0.12) * Lg;
      P.bh = Lg * R.range(1.1, 1.6) / P.bands; P.up = R.chance(0.5);
    } else if (dir === 'derham') {
      // 드 람 곡선: f0(z) = a·z(또는 a·z̄), f1(z) = a + (1−a)·z(또는 z̄). a 하나로 코흐(a = ½ + i√3/6) · 레비 C(½ + i/2) · 곧은 선(½)이 이어진다.
      // 줄 r의 a_r = a∞ − (a∞ − a₀)·d^r : 이웃 줄은 이어지고, 바뀜은 등비로 느려진다.
      const pick = () => { for (;;) { const x = R.range(0.2, 0.8), y = R.range(-0.6, 0.6); if (Math.hypot(x, y) < 0.95 && Math.hypot(1 - x, y) < 0.95) return [x, y]; } };
      P.conj = R.chance(0.5); let a0; do a0 = pick(); while (Math.abs(a0[1]) < 0.22); P.a0 = a0; P.ainf = R.chance(0.35) ? [0.5, R.range(-0.05, 0.05)] : pick(); P.d = R.range(0.85, 0.96);
      P.rows = Math.max(24, Math.min(110, Math.ceil(Math.log(0.12) / Math.log(P.d) * R.range(0.9, 1.15)))); P.segs = R.int(2, 6); P.ang = R.f() * Math.PI; P.gap = Lg * R.range(0.9, 1.25) / P.rows; P.flip = R.chance(0.5);
    } else {
      P.N = R.int(700, 2600); P.T = 36; P.psi = R.f() * TAU; P.mark = R.wpick([['links', 1], ['dots', 0.8], ['ticks', 0.8]]);
      P.u0 = R.range(-0.2, 0.15); P.span = R.range(0.9, 1.4); P.dotr = R.range(0.25, 0.55);
    }
    P.mood = mood(seed, dir);
    return P;
  }

  // ---------- 다시 쓰기 곡선 (단위 상자 [0,1]²) ----------
  function hilbert(n) { const N = 1 << n, out = []; for (let d = 0; d < N * N; d++) { let t = d, x = 0, y = 0; for (let s = 1; s < N; s *= 2) { const rx = 1 & (t / 2), ry = 1 & (t ^ rx); if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } const tt = x; x = y; y = tt; } x += s * rx; y += s * ry; t = Math.floor(t / 4); } out.push((x + 0.5) / N, (y + 0.5) / N); } return out; }
  function turtle(turns, ang) { let x = 0, y = 0, a = 0; const p = [0, 0]; for (const t of turns) { x += Math.cos(a); y += Math.sin(a); p.push(x, y); a += t * ang; } x += Math.cos(a); y += Math.sin(a); p.push(x, y); return p; }
  function dragon(n) { let s = []; for (let i = 0; i < n; i++) s = [...s, 1, ...s.slice().reverse().map(v => -v)]; return turtle(s, Math.PI / 2); }
  function levy(n) { let p = [[0, 0], [1, 0]]; for (let i = 0; i < n; i++) { const q = [p[0]]; for (let j = 1; j < p.length; j++) { const a = p[j - 1], b = p[j], mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) / 2, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) / 2; q.push([mx, my], b); } p = q; } return p.flat(); }
  function arrow(n) { let s = 'A'; for (let i = 0; i < n; i++) s = s.replace(/[AB]/g, c => c === 'A' ? 'B-A-B' : 'A+B+A'); let x = 0, y = 0, a = n % 2 ? Math.PI / 3 : 0; const p = [0, 0]; for (const c of s) { if (c === 'A' || c === 'B') { x += Math.cos(a); y += Math.sin(a); p.push(x, y); } else a += (c === '+' ? 1 : -1) * Math.PI / 3; } return p; }
  function unitCurve(kind, n) {
    const p = kind === 'hilbert' ? hilbert(n) : kind === 'dragon' ? dragon(n + 2) : kind === 'levy' ? levy(n + 1) : arrow(n);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    const s = 1 / Math.max(x1 - x0, y1 - y0, 1e-9), o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = (p[i] - x0) * s; o[i + 1] = (p[i + 1] - y0) * s; } return o;
  }
  // 단계를 올릴 때 한 칸(마디 사이)의 크기가 몇 분의 1로 주는가 — 멈춤(1.5px)을 셈하는 데 쓴다
  const SHRINK = { hilbert: 2, dragon: Math.SQRT2 * Math.SQRT2, levy: Math.SQRT2, arrow: 2 };
  const unitSeg = (kind, n) => kind === 'hilbert' ? 1 / (1 << n) : kind === 'dragon' ? 1 / Math.pow(Math.SQRT2, n + 2) * 0.7 : kind === 'levy' ? 1 / Math.pow(Math.SQRT2, n + 1) : 1 / Math.pow(2, n);

  // ---------- 기하 (한 번만) ----------
  function buildGeo(P, F) {
    if (P._geo) return P._geo;
    const ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), px15 = 1.5 / ex, mg = 0.02, items = [], M = P.mood, Lg = Math.max(F.W, F.H);
    let npts = 0;
    const push = (pts, lw) => {
      const bb = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < pts.length; i += 2) { if (pts[i] < bb[0]) bb[0] = pts[i]; if (pts[i + 1] < bb[1]) bb[1] = pts[i + 1]; if (pts[i] > bb[2]) bb[2] = pts[i]; if (pts[i + 1] > bb[3]) bb[3] = pts[i + 1]; }
      if (bb[2] < -mg || bb[0] > F.W + mg || bb[3] < -mg || bb[1] > F.H + mg) return; npts += pts.length / 2; items.push({ runs: [pts instanceof Float32Array ? pts : Float32Array.from(pts)], lw, bb });
    };
    if (P.dir === 'smooth') {
      const NS = 600, J = C.rng('ivg2', 'IT', 'v1.0', 'jit', P.seed);
      for (let k = 0; k < P.K; k++) {
        const kk = P.flip ? P.K - 1 - k : k;      // kk = 매끈하게 한 횟수
        const sig = P.sig0 * Math.pow(P.d, kk), jp = J.f() * TAU, jf = J.int(2, 9);   // 흔들림도 함께 준다
        const fac = P.modes.map(m => m.a * Math.pow(P.d, kk * m.w));
        const pts = new Float32Array((NS + (P.closed ? 1 : 0)) * 2);
        for (let i = 0; i <= NS - (P.closed ? 0 : 1); i++) {
          const s = i / (P.closed ? NS : NS - 1); let disp = 0;
          for (let q = 0; q < P.modes.length; q++) { const m = P.modes[q]; disp += fac[q] * Math.cos(TAU * m.f * s + m.ph); }
          const lg = P.closed && P.geo ? P.R0 * Math.pow(P.q, k) * (P.q - 1) : P.gap;  // 그 자리의 간격
          disp = disp * P.ampG * lg + sig * Lg * Math.sin(TAU * jf * s + jp);
          let x, y;
          if (P.closed) { const r = P.geo ? P.R0 * Math.pow(P.q, k) : P.R0 + k * P.gap, rr = r + disp, a = TAU * s; x = P.c[0] + rr * Math.cos(a); y = P.c[1] + rr * Math.sin(a); }
          else { const L = Math.hypot(F.W, F.H) * 1.2, ux = Math.cos(P.ang), uy = Math.sin(P.ang), off = (k - P.K / 2) * P.gap + disp, t = (s - 0.5) * L; x = F.W / 2 + ux * t - uy * off; y = F.H / 2 + uy * t + ux * off; }
          pts[i * 2] = x; pts[i * 2 + 1] = y;
        }
        push(pts, M.w);
      }
    } else if (P.dir === 'derham') {
      const L = Math.hypot(F.W, F.H) * 1.25, Ls = L / P.segs, n = Math.max(3, Math.min(13, Math.floor(Math.log2(Ls * ex / 1.5)))), ux = Math.cos(P.ang), uy = Math.sin(P.ang);
      for (let r = 0; r < P.rows; r++) {
        const k = P.flip ? P.rows - 1 - r : r, dk = Math.pow(P.d, k), a = [P.ainf[0] - (P.ainf[0] - P.a0[0]) * dk, P.ainf[1] - (P.ainf[1] - P.a0[1]) * dk];
        // 단위 곡선: 0 → 1을 n번 갈라 2ⁿ+1 점
        let pts = [[0, 0], [1, 0]];
        for (let i = 0; i < n; i++) { const q = [pts[0]]; for (let j = 1; j < pts.length; j++) { const p0 = pts[j - 1], p1 = pts[j], dx = p1[0] - p0[0], dy = p1[1] - p0[1], ay = P.conj && (i % 2) ? -a[1] : a[1]; q.push([p0[0] + a[0] * dx - ay * dy, p0[1] + a[0] * dy + ay * dx], p1); } pts = q; }
        const off = (r - P.rows / 2) * P.gap;
        for (let sg = 0; sg < P.segs; sg++) {
          const o = new Float32Array(pts.length * 2), t0 = -L / 2 + sg * Ls;
          for (let i = 0; i < pts.length; i++) { const t = t0 + pts[i][0] * Ls, v = off + pts[i][1] * Ls; o[i * 2] = F.W / 2 + ux * t - uy * v; o[i * 2 + 1] = F.H / 2 + uy * t + ux * v; }
          push(o, M.w);
        }
      }
    } else if (P.dir === 'stage') {
      // 띠 k: 단계 n0 + k. 띠 안에 단위 곡선을 이어 깐다. 한 칸이 내보내기 1.5px 아래가 되면 그 단계에서 멈춘다(그 아래는 결로 녹음).
      for (let b = 0; b < P.bands && npts < MAXPTS; b++) {
        const k = P.up ? b : P.bands - 1 - b, h = P.bh; let n = P.n0 + k;
        while (n > P.n0 && unitSeg(P.curve, n) * h < px15) n--;
        const U = unitCurve(P.curve, n), cosA = Math.cos(P.ang), sinA = Math.sin(P.ang);
        if (P.arr === 'stack') {
          const L = Math.hypot(F.W, F.H) * 1.3, y0 = -L / 2 + b * h * 1.02, tiles = Math.ceil(L / h);
          for (let t = 0; t < tiles && npts < MAXPTS; t++) { const x0 = -L / 2 + t * h, o = new Float32Array(U.length); for (let i = 0; i < U.length; i += 2) { const lx = x0 + U[i] * h, ly = y0 + U[i + 1] * h; o[i] = F.W / 2 + cosA * lx - sinA * ly; o[i + 1] = F.H / 2 + sinA * lx + cosA * ly; } push(o, M.w); }
        } else {
          const r0 = P.rIn + b * h * 1.02, circ = TAU * (r0 + h / 2), tiles = Math.max(3, Math.round(circ / h));
          for (let t = 0; t < tiles && npts < MAXPTS; t++) { const o = new Float32Array(U.length); for (let i = 0; i < U.length; i += 2) { const a = TAU * (t + U[i]) / tiles + P.ang, r = r0 + U[i + 1] * h; o[i] = P.c[0] + r * Math.cos(a); o[i + 1] = P.c[1] + r * Math.sin(a); } push(o, M.w); }
        }
      }
    } else {
      // 가라앉는 무질서: 둘레를 이은(토러스) 넓은 칸에서 점이 이웃을 밀어낸다. 되풀이마다 위치를 남긴다.
      const R = C.rng('ivg2', 'IT', 'v1.0', 'pts', P.seed), mgD = 0.15, W = F.W + 2 * mgD, H = F.H + 2 * mgD, N = P.N, A = W * H, r0 = 1.0746 * Math.sqrt(A / N), rc = 1.5 * r0;
      let X = new Float32Array(N * 2); for (let i = 0; i < N; i++) { X[i * 2] = R.f() * W; X[i * 2 + 1] = R.f() * H; }
      const hist = [X.slice()], gx = Math.max(1, Math.floor(W / rc)), gy = Math.max(1, Math.floor(H / rc));
      for (let t = 0; t < P.T; t++) {
        const cells = new Map(), key = (a, b) => ((a + gx) % gx) * gy + ((b + gy) % gy);
        for (let i = 0; i < N; i++) { const k = key(Math.floor(X[i * 2] / W * gx), Math.floor(X[i * 2 + 1] / H * gy)); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
        const Y = new Float32Array(N * 2);
        for (let i = 0; i < N; i++) {
          const xi = X[i * 2], yi = X[i * 2 + 1], cx = Math.floor(xi / W * gx), cy = Math.floor(yi / H * gy); let fx = 0, fy = 0;
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = cells.get(key(cx + a, cy + b)); if (!L) continue; for (const j of L) { if (j === i) continue; let dx = xi - X[j * 2], dy = yi - X[j * 2 + 1]; dx -= W * Math.round(dx / W); dy -= H * Math.round(dy / H); const d = Math.hypot(dx, dy); if (d < rc && d > 1e-9) { const f = 1 - d / rc; fx += f * dx / d; fy += f * dy / d; } } }
          Y[i * 2] = ((xi + 0.25 * r0 * fx) % W + W) % W; Y[i * 2 + 1] = ((yi + 0.25 * r0 * fy) % H + H) % H;
        }
        X = Y; hist.push(X.slice());
      }
      // 그릴 자리: 처음 자리를 ψ 방향으로 잰 u에 따라 되풀이 횟수 τ = T·clamp(u0 + u·span). 흩어진 쪽 → 가라앉은 쪽.
      const ux = Math.cos(P.psi), uy = Math.sin(P.psi), D0 = hist[0], pos = new Float32Array(N * 2), ext = Math.abs(ux) * W + Math.abs(uy) * H;
      for (let i = 0; i < N; i++) {
        const u = ((D0[i * 2] - W / 2) * ux + (D0[i * 2 + 1] - H / 2) * uy) / ext + 0.5, tau = P.T * Math.min(1, Math.max(0, P.u0 + u * P.span)), t0 = Math.floor(tau), t1 = Math.min(P.T, t0 + 1), f = tau - t0;
        let dx = hist[t1][i * 2] - hist[t0][i * 2], dy = hist[t1][i * 2 + 1] - hist[t0][i * 2 + 1]; dx -= W * Math.round(dx / W); dy -= H * Math.round(dy / H);
        pos[i * 2] = hist[t0][i * 2] + f * dx - mgD; pos[i * 2 + 1] = hist[t0][i * 2 + 1] + f * dy - mgD;
      }
      if (P.mark === 'dots') { for (let i = 0; i < N; i++) push([pos[i * 2], pos[i * 2 + 1], pos[i * 2] + 1e-5, pos[i * 2 + 1]], r0 * P.dotr); }
      else {
        const rl = 1.3 * r0;
        for (let i = 0; i < N; i++) { let best = -1, bd = Infinity; for (let j = 0; j < N; j++) { if (j === i) continue; const dx = pos[j * 2] - pos[i * 2], dy = pos[j * 2 + 1] - pos[i * 2 + 1]; if (Math.abs(dx) > rl || Math.abs(dy) > rl) continue; const d = Math.hypot(dx, dy);
            if (P.mark === 'links') { if (j > i && d < rl) push([pos[i * 2], pos[i * 2 + 1], pos[j * 2], pos[j * 2 + 1]], M.w); } else if (d < bd) { bd = d; best = j; } }
          if (P.mark === 'ticks' && best >= 0) { const dx = pos[best * 2] - pos[i * 2], dy = pos[best * 2 + 1] - pos[i * 2 + 1], L = 0.4 / Math.max(1e-9, Math.hypot(dx, dy)) * r0; push([pos[i * 2] - dy * L, pos[i * 2 + 1] + dx * L, pos[i * 2] + dy * L, pos[i * 2 + 1] - dx * L], M.w * 1.5); } }
      }
    }
    return (P._geo = { items });
  }
  function drawGeo(ctx, P, geo, alpha, kw, win) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    for (const it of geo.items) {
      const lw = it.lw * kw;
      if (win && (it.bb[2] + lw < win[0] || it.bb[0] - lw > win[2] || it.bb[3] + lw < win[1] || it.bb[1] - lw > win[3])) continue;
      ctx.lineWidth = lw; ctx.beginPath(); for (const L of it.runs) { ctx.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]); } ctx.stroke();
    }
    return geo.items.length;
  }
  function drawCore(ctx, P, F, pxW, pxH, alpha, kw) { const px = C.begin(ctx, F, pxW, pxH); const n = drawGeo(ctx, P, buildGeo(P, F), alpha, kw); return { px, st: { items: n } }; }
  function measureFit(P, F) {
    const n = 320, Wp = Math.round(n * F.W / Math.max(F.W, F.H)), Hp = Math.round(n * F.H / Math.max(F.W, F.H)), WIN = 96, K = 16;
    const mk = (w, h) => { const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return cv.getContext('2d', { willReadFrequently: true }); };
    const ctx = mk(Wp, Hp), wctx = mk(WIN, WIN), ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), pxP = Math.min(Wp / F.W, Hp / F.H), side = WIN / ex;
    const count = d => { let b = 0, w = 0, k = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] >= 191) b++; if (d[i] >= 250) w++; if (d[i] >= 60) k++; } const q = d.length / 4; return [b / q, w / q, k / q]; };
    const fin = r => Object.assign(r, { share: r.ink > 0 ? r.bright / r.ink : 0 });
    return (alpha, kw) => {
      drawCore(ctx, P, F, Wp, Hp, alpha, kw); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const d = ctx.getImageData(0, 0, Wp, Hp).data, N = Wp * Hp, cdf = new Float64Array(N); let V = 0;
      for (let i = 0; i < N; i++) { V += d[i * 4] / 255; cdf[i] = V; }
      if (V <= 0) return fin({ bright: 0, solid: 0, ink: 0 });
      const R = C.rng('ivg2', 'IT', 'measure', P.seed), geo = buildGeo(P, F), hw = Math.max(1, Math.round(side * pxP / 2)); let sb = 0, sw = 0, si = 0, used = 0;
      for (let k = 0; k < K; k++) {
        const u = R.f() * V; let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
        const pi = lo % Wp, pj = (lo / Wp) | 0, cx = (pi + 0.5) / pxP, cy = (pj + 0.5) / pxP, x0 = cx - side / 2, y0 = cy - side / 2;
        let pv = 0, pc = 0; for (let j = Math.max(0, pj - hw); j <= Math.min(Hp - 1, pj + hw); j++) for (let i = Math.max(0, pi - hw); i <= Math.min(Wp - 1, pi + hw); i++) { pv += d[(j * Wp + i) * 4] / 255; pc++; }
        pv /= Math.max(1, pc); if (pv < 1e-4) continue;
        wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.globalCompositeOperation = 'source-over'; wctx.fillStyle = '#000'; wctx.fillRect(0, 0, WIN, WIN);
        wctx.setTransform(ex, 0, 0, ex, -x0 * ex, -y0 * ex); wctx.globalCompositeOperation = 'lighter'; drawGeo(wctx, P, geo, alpha, kw, [x0, y0, x0 + side, y0 + side]);
        wctx.setTransform(1, 0, 0, 1, 0, 0); const [b, w, kk] = count(wctx.getImageData(0, 0, WIN, WIN).data); sb += b / pv; sw += w / pv; si += kk / pv; used++;
      }
      const Vm = V / N; return fin(used ? { bright: Math.min(1, Vm * sb / used), solid: Math.min(1, Vm * sw / used), ink: Math.min(1, Vm * si / used) } : { bright: 0, solid: 0, ink: 0 });
    };
  }
  function fit(P, F) {
    if (P.fit) return P.fit;
    const m = measureFit(P, F), a0 = P.mood.alpha, cap = t => t.solid <= SOLID && t.bright <= BRIGHT_MAX, good = t => cap(t) && t.share >= SHARE;
    let alpha = a0, kw = 1, r = null, tries = 0, mode = 'overlap';
    for (const k of KW) { const t = m(a0, k); tries++; if (!cap(t)) break; kw = k; r = t; if (good(t)) break; }
    if (!r || !good(r)) {
      mode = 'opaque'; alpha = 0.92; r = null; kw = 1;
      for (const k of KW) { const t = m(0.92, k); tries++; if (!cap(t)) break; kw = k; r = t; if (good(t)) break; }
      if (!r) { let lo = 0.08, hi = 0.92; r = m(lo, 1); tries++; for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2, u = m(mid, 1); tries++; if (cap(u)) { lo = mid; r = u; } else hi = mid; } alpha = lo; kw = 1; }
    }
    P.fit = { mode, alpha: +alpha.toFixed(3), alpha0: +a0.toFixed(3), kw, bright: +r.bright.toFixed(3), solid: +r.solid.toFixed(3), ink: +r.ink.toFixed(3), share: +r.share.toFixed(2), tries };
    return P.fit;
  }
  function render(ctx, P, F, pxW, pxH) {
    const t0 = performance.now(), f = fit(P, F), { px, st } = drawCore(ctx, P, F, pxW, pxH, f.alpha, f.kw);
    ctx.setTransform(px, 0, 0, px, 0, 0); C.light(ctx, F, P.mood.light); C.glow(ctx, F, P.mood.light);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    st.ms = Math.round(performance.now() - t0); return st;
  }
  function describe(P) {
    const f = P.fit ? `${({ overlap: '겹침', opaque: '불투명' })[P.fit.mode]} a${P.fit.alpha} ×${P.fit.kw} 밝은몫${P.fit.share}` : '';
    if (P.dir === 'smooth') return `${f} · ${KO.smooth} · ${P.closed ? (P.geo ? '고리 · 등비' : '고리') : '줄'} ${P.K}번, d ${P.d.toFixed(2)}`;
    if (P.dir === 'derham') return `${f} · ${KO.derham} · ${P.rows}줄 × ${P.segs}, d ${P.d.toFixed(2)}${P.conj ? ', 뒤집기' : ''}`;
    if (P.dir === 'stage') return `${f} · ${KO.stage} · ${({ hilbert: '힐베르트', dragon: '용', levy: '레비 C', arrow: '화살촉' })[P.curve]} · ${P.arr === 'stack' ? '띠' : '고리 띠'} ${P.bands}`;
    return `${f} · ${KO.settle} · 점 ${P.N} · ${({ links: '이웃 잇기', dots: '점', ticks: '눈금' })[P.mark]}`;
  }
  G.IVG2.IT = { VERSION, DIRS, LIVE, KO, id, params, render, describe, fit };
})(typeof window !== 'undefined' ? window : globalThis);
