/* infinite visual grammar manual · 2판 SS 방향 시험 v 1.0.0 (가안)
 * 원칙(2판 설계 4-0 고침, 261210): 되풀이되는 패턴 자체의 생성 규칙이 다가감을 만든다.
 * SS 뜻(1판 p.49): "점점 작아지는 형태, 극단적으로 확대된 디테일, 스케일이 모호한 패턴은 보는 이의 시점을 흔들며 …"
 *   1판 SS01–03 Components: 모두 "Scale Strokes & Effects" — 획 굵기가 사본 크기와 같은 비율로 준다(간격 ÷ 크기 그대로).
 *   2판 정의: 같은 구조가 같은 비율로 작아지거나 커지며 되풀이되어, 화면보다 큰 것과 보이지 않을 만큼 작은 것이 한 화면에. 한 점이 필요 없다.
 * v 1.1.0 고침: 모티프를 뼈대(마디 · 칸 · 격자점)에 찍던 것을 없앴다 — '요소와 배열의 분리'(ED 실패의 뿌리)와 같았다.
 *   이제 획은 생성 자체의 관계다: 가지 = 마디→아이 마디를 잇는 줄기, 갈라 나눔 = 칸을 가르는 선, 나선 격자 = 이웃 격자점을 잇는 선. 굵기는 그 선의 길이에 비례.
 * 방향 셋 (모두 크기 사다리 ≥ 10³: 가장 큰 사본은 화면을 넘고, 가장 작은 사본은 내보내기 1.5px 아래에서 멈춘다):
 *   ifs   : 가지(반복 함수계) — 2–4개의 닮음 변환을 거듭 합성해, 모티프가 여러 곳에서 여러 크기로 열린다.
 *   subst : 갈라 나눔 — 칸이 g×g로 갈라지고, 칸의 '형' 규칙이 어느 아이가 다시 갈라질지 정한다. 갈라지지 않는 칸에 모티프.
 *   doyle : 두 겹 나선 격자 — 로그 좌표의 격자(두 닮음 변환의 모든 합성) 위에 모티프. 크기가 0과 화면 너머로 함께 간다.
 * 밝기 (v 1.3.1, 사용자 261210 "또렷한 선으로 충분"): 겹침 면을 찾지 않고 선 불투명도 0.92, 상한만 지킨다. 아래 두 줄은 v 1.3.0까지의 규칙:
 *   겹침 먼저 — 굵기 배율(모든 사본 같은 비율, Scale Strokes 유지)을 올려 그린 것의 밝은 몫 30% 이상.
 *   못 미치면 불투명 0.92. 상한: 화면 밝음 12% · 순백 6%.
 */
(function (G) {
  'use strict';
  const C = G.IVG2;
  const VERSION = '1.7.0';
  const DIRS = ['ifs', 'subst', 'doyle'];   // v 1.2.0: 남은 방향 = ifs · doyle. subst는 뺌(정사각 격자 + 굵은 막대 = 기초 도형 · 단순 격자, 가장 큰 선이 크기 기준)
  const LIVE = ['ifs', 'doyle'];
  const KO = { ifs: '가지', subst: '갈라 나눔', doyle: '두 겹 나선 격자' };
  const TAU = Math.PI * 2;
  const id = s => '2SS-' + String(s).padStart(6, '0');
  const SHARE = 0.3, BRIGHT_MAX = 0.12, SOLID = 0.06, BUDGET = 150000, STOP_PX = 1.5, STOPW_PX = 0.15; // 가지: 굵기가 내보내기 0.15px 아래면 보이지 않으므로 거기서 멈춘다(v 1.5.0)
  const KW = [1, 1.5, 2.2, 3];

  function mood(seed, dir) {
    const M = C.rng('ivg2', 'SS', 'v1.0', 'mood', seed, dir);
    return { alpha: M.range(0.3, 0.55),
      light: { x: M.range(-0.15, 1.15), y: M.range(-0.2, 0.75), reach: M.range(0.5, 0.95), floor: M.int(150, 215), glow: M.int(35, 80) } };
  }
  // 복소 닮음 변환 g(z) = A·(flip ? z̄ : z) + B
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], conj = a => [a[0], -a[1]];
  const compose = (p, c) => ({ A: cmul(p.A, p.fl ? conj(c.A) : c.A), B: [cmul(p.A, p.fl ? conj(c.B) : c.B)[0] + p.B[0], cmul(p.A, p.fl ? conj(c.B) : c.B)[1] + p.B[1]], fl: p.fl !== c.fl });

  // v 1.7.0: 맞닿은 원 나선(Doyle). 로그 좌표 격자 u = (ln|a|, arg a), v = (−p·u₀/q, (2π − p·u₁)/q)(p·u + q·v = (0, 2π), 한 바퀴에 닫힘)에서
  //   각 격자점 z에 반지름 k·|z|인 원을 둔다. 이웃 z·a, z·b, z·ab(또는 z·b/a)와 모두 맞닿는 k가 있도록 u를 푼다(뉴턴법, 시작점 12×12 격자).
  //   F = [k(a) − k(b), k(a) − k(셋째 이웃)], k(w) = |1 − w| / (1 + |w|).
  function doyleSolve(p, q, mode) {
    const ab = z => Math.hypot(z[0], z[1]), cx = (l, t) => [Math.exp(l) * Math.cos(t), Math.exp(l) * Math.sin(t)];
    const F = (x, y) => { const a = cx(x, y), b = cx(-p * x / q, (TAU - p * y) / q), ra = Math.hypot(1 - a[0], a[1]) / (1 + ab(a)), rb = Math.hypot(1 - b[0], b[1]) / (1 + ab(b));
      let d; if (mode) d = Math.hypot(a[0] - b[0], a[1] - b[1]) / (ab(a) + ab(b)); else { const c = [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; d = Math.hypot(1 - c[0], c[1]) / (1 + ab(c)); }
      return [ra - rb, ra - d, ra]; };
    let best = null;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      let x = -0.04 - 1.4 * i / 11, y = -1.5 + 3 * j / 11;
      for (let k = 0; k < 50; k++) { const f = F(x, y), h = 1e-7, fx = F(x + h, y), fy = F(x, y + h), A = (fx[0] - f[0]) / h, B = (fy[0] - f[0]) / h, Cc = (fx[1] - f[1]) / h, D = (fy[1] - f[1]) / h, det = A * D - B * Cc;
        if (!isFinite(det) || Math.abs(det) < 1e-14) break; const dx = (D * f[0] - B * f[1]) / det, dy = (-Cc * f[0] + A * f[1]) / det; x -= dx; y -= dy; if (Math.abs(dx) + Math.abs(dy) < 1e-13) break; }
      const f = F(x, y); if (!(Math.abs(f[0]) + Math.abs(f[1]) < 1e-10 && x < -0.02 && x > -1.5 && f[2] > 0.03 && f[2] < 0.7 && (!best || f[2] > best.k))) continue;
      // 세 이웃과 맞닿아도 다른 격자 원을 파고드는 해가 있다(그 셋이 가장 가까운 이웃이 아닐 때) → m ±6 · n ±q 안의 모든 원(한 바퀴 돌아 자기 자신인 점은 뺌)과 겹치지 않는 해만 받는다.
      const vx = -p * x / q, vy = (TAU - p * y) / q; let ok = true;
      for (let m = -6; m <= 6 && ok; m++) for (let n = -q; n <= q; n++) { const w = cx(m * x + n * vx, m * y + n * vy), dd = Math.hypot(1 - w[0], w[1]); if (dd < 1e-6) continue; if (dd - f[2] * (1 + ab(w)) < -1e-6) { ok = false; break; } }
      if (ok) best = { x, y, k: f[2] };
    }
    return best;
  }
  function params(seed, dir, F) {
    if (dir === 'mix') dir = C.rng('ivg2', 'SS', 'v1.2', 'dir', seed).chance(0.5) ? 'ifs' : 'doyle';
    const R = C.rng('ivg2', 'SS', 'v1.0', dir, seed), P = { seed, dir, version: VERSION }, Lg = Math.max(F.W, F.H);
    P.wr = R.range(0.006, 0.022);      // (v 1.5.0까지) 굵기 ÷ 선 길이 (1판 SS02·03 획 ≈ 칸 크기의 1–3%)
    // v 1.6.0 (사용자 261216 "DM · SS 완성도가 떨어진다, 채워 달라"): 굵기 ÷ 선 길이를 2.5–6%로. 1판 SS02 캡션 "Stroke 5pt, Scale Strokes"(원문구조.md)
    //   — 가장 큰 사본의 획이 굵고 사본과 같은 비율로 준다. 가는 선만으로는 사본 사이가 비어 화면이 성겼다.
    P.wr = C.rng('ivg2', 'SS', 'v1.6', 'wr', seed, dir).range(0.025, 0.06);
    if (dir === 'ifs') {
      // v 1.6.0: 차원 1.6–1.95, 3–4갈래 쪽으로. 차원이 낮은 가지(1.2–1.5)는 화면 위 한 줄기 그림이 되어 바탕이 비었다.
      // v 1.6.1: 차원 1.9–2.0. 굵기 ∝ 길이(Scale Strokes)라 한 단계가 덮는 넓이는 앞 단계의 n·s² = n^{1−2/D}배다.
      //   D < 2면 넓이가 줄기 몇 개에 몰리고(1.6이면 3갈래에서 단계마다 0.66배) 바탕이 빈다(SS 13 · 14 · 19). D ≈ 2면 단계마다 같은 넓이 → 여러 크기가 고르게 덮는다.
      const n = R.wpick([[2, 0.5], [3, 1], [4, 0.8]]), D = 1.9 + (R.range(1.6, 1.95) - 1.6) / 0.35 * 0.1, s0 = Math.pow(n, -1 / D);
      P.n = n; P.D = D; P.maps = [];
      for (let i = 0; i < n; i++) { const s = s0 * R.range(0.88, 1.08), th = (R.chance(0.5) ? 1 : -1) * R.range(0, 40) * Math.PI / 180, rho = R.range(0.6, 1.4), ph = TAU * i / n + R.range(-0.5, 0.5);
        P.maps.push({ A: [s * Math.cos(th), s * Math.sin(th)], B: [rho * Math.cos(ph), rho * Math.sin(ph)], fl: R.chance(0.25) }); }
      P.mr = 0; P.bend = R.chance(0.5) ? R.range(-0.35, 0.35) : 0;
      let Rb = 0.1; for (const m of P.maps) { const s = Math.hypot(m.A[0], m.A[1]); Rb = Math.max(Rb, Math.hypot(m.B[0], m.B[1]) * (1 + Math.abs(P.bend)) / (1 - s)); }
      P.Rb = Rb;
      // 시점: 끌개 위의 한 곳(무작위로 3–6번 내려간 자리)을 화면 안에 둔다. 끌개 지름은 화면의 1.5–4배.
      // 배치 후보 6개(사용자 261210 "겹침면이 최대한 생기도록 배치") — fit()에서 밝은 넓이가 가장 큰 것을 고른다.
      P.views = [];
      for (let c = 0; c < 12; c++) {
        let g = { A: [1, 0], B: [0, 0], fl: false }; const d = R.int(2, 8); for (let i = 0; i < d; i++) g = compose(g, P.maps[R.int(0, n - 1)]);
        const V = R.range(1.5, 4) * Lg / (2 * Rb), psi = R.f() * TAU, ea = [V * Math.cos(psi), V * Math.sin(psi)], sx = R.range(0.25, 0.75) * F.W, sy = R.range(0.25, 0.75) * F.H, fz = cmul(ea, g.B);
        P.views.push({ A: ea, B: [sx - fz[0], sy - fz[1]], fl: false });
      }
      P.view = 0; P.root = P.views[0];
    } else if (dir === 'subst') {
      const g = R.chance(0.5) ? 2 : 3, c = g === 2 ? 2 : R.int(3, 4), m = g * g, idx = []; for (let i = 0; i < m; i++) idx.push(i);
      for (let i = m - 1; i > 0; i--) { const j = R.int(0, i); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      P.g = g; P.c = c; P.mask = new Array(m).fill(false); for (let i = 0; i < c; i++) P.mask[idx[i]] = true;
      P.tri = R.chance(0.5); P.step = R.int(1, m - 1); P.S0 = R.range(1.5, 3) * Lg; P.x0 = -R.f() * (P.S0 - F.W); P.y0 = -R.f() * (P.S0 - F.H);
    } else {
      P.Pt = [R.range(0.15, 0.85) * F.W, R.range(0.15, 0.85) * F.H];
      const lu = -R.range(0.08, 0.45), tu = R.range(-0.6, 0.6), p = R.int(1, 4), q = R.int(5, 20);
      P.u = [lu, tu]; P.v = [-p * lu / q, (TAU - p * tu) / q]; P.p = p; P.q = q;
      const nrm = w => Math.hypot(w[0], w[1]); P.d = Math.min(nrm(P.u), nrm(P.v), nrm([P.u[0] - P.v[0], P.u[1] - P.v[1]]), nrm([P.u[0] + P.v[0], P.u[1] + P.v[1]]));
      P.fam = R.wpick([['uv', 1], ['u', 0.6], ['v', 0.6]]);
      // v 1.6.0: 늘 두 줄(u · v)을 함께 잇는다. 한 줄만 이으면 나선 팔 몇 개만 남아 칸이 닫히지 않고 비었다. 두 줄이면 칸이 닫혀 평면을 덮는다.
      P.fam = 'uv';
      // v 1.7.0 (사용자 261216 "SS 격자도 손보기"): 격자점을 잇는 직선(거미줄 꼴) 대신, 격자점마다 이웃과 맞닿는 원 — 같은 원이 a · b배로
      //   작아지며 되풀이된다(1판 SS02 "Scale 70.5%, Rotate 11.25°, Copies 100, Scale Strokes & Effects"의 맞닿은 원 나선). 원 크기는 풀이에서 나온다.
      //   35%는 원을 1.08–1.3배로 키워 이웃끼리 겹치게 한다(겹침 면, 사용자 261210 규칙). 원 반지름 ≤ 0.55·|z|(더 크면 원이 중심을 감싸 화면이 덮였다, 시험 SS 15).
      const R7 = C.rng('ivg2', 'SS', 'v1.7', 'disk', seed), mode = R7.chance(0.5) ? 1 : 0, s1 = doyleSolve(p, q, mode), sol = s1 || doyleSolve(p, q, 1 - mode);
      if (sol) { P.mode = s1 ? mode : 1 - mode; P.u = [sol.x, sol.y]; P.v = [-p * sol.x / q, (TAU - p * sol.y) / q]; P.kr = sol.k; P.g = R7.chance(0.35) ? Math.min(R7.range(1.08, 1.3), 0.55 / sol.k) : 1; P.fam = 'disk';
        P.d = Math.min(nrm(P.u), nrm(P.v), nrm([P.u[0] - P.v[0], P.u[1] - P.v[1]]), nrm([P.u[0] + P.v[0], P.u[1] + P.v[1]])); }
    }
    P.mood = mood(seed, dir);
    return P;
  }

  // ---------- 기하 (한 번만) : 사본마다 {runs, lw, bb} ----------
  function buildGeo(P, F, budget) {
    if (P._geo && !budget) return P._geo;
    const BUDGET_ = budget || (P.dir === 'ifs' ? 100000 : BUDGET);   // v 1.6.1: 가지 10만(층 순서라 잘리는 것은 가장 작은 선)
    const ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), stop = STOP_PX / ex, mg = 0.02, items = [];
    const vis = (cx, cy, r) => cx + r > -mg && cx - r < F.W + mg && cy + r > -mg && cy - r < F.H + mg;
    const seg = (pts, len) => { // 선 하나: 굵기 = wr × 그 선의 길이
      const bb = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < pts.length; i += 2) { if (pts[i] < bb[0]) bb[0] = pts[i]; if (pts[i + 1] < bb[1]) bb[1] = pts[i + 1]; if (pts[i] > bb[2]) bb[2] = pts[i]; if (pts[i + 1] > bb[3]) bb[3] = pts[i + 1]; }
      if (bb[2] < -mg || bb[0] > F.W + mg || bb[3] < -mg || bb[1] > F.H + mg) return;
      items.push({ runs: [Float32Array.from(pts)], lw: P.wr * len, len, bb });
    };
    const ap = (g, x, y) => { const yy = g.fl ? -y : y; return [g.A[0] * x - g.A[1] * yy + g.B[0], g.A[1] * x + g.A[0] * yy + g.B[1]]; };
    if (P.dir === 'ifs') {
      // 줄기: 마디 g의 자리 g(0)에서 아이 마디 g∘m의 자리 g(m(0))까지. 휨이 있으면 g(m(0)/2 + 수직 · bend)를 지나는 곡선.
      const st = [P.root]; let head = 0;   // 층 순서(큰 것부터)
      while (head < st.length && items.length < BUDGET_) {
        const g = st[head++], sg = Math.hypot(g.A[0], g.A[1]); if (head > 4096) { st.splice(0, head); head = 0; }
        if (!vis(g.B[0], g.B[1], sg * P.Rb)) continue;
        for (const m of P.maps) {
          const bx = m.B[0], by = m.B[1], L = sg * Math.hypot(bx, by);
          if (L < stop || P.wr * L * ex < STOPW_PX) continue;
          const pts = []; for (let t = 0; t <= 8; t++) { const u = t / 8, w = 4 * u * (1 - u) * P.bend, q = ap(g, bx * u - by * w, by * u + bx * w); pts.push(q[0], q[1]); }
          seg(pts, L);
          st.push(compose(g, m));
        }
      }
    } else if (P.dir === 'subst') {
      // 칸이 갈라질 때 그 가르는 선을 그린다. 아이의 형 = (형 + 자리 × step) mod g², 다시 갈라질지는 mask[(자리 + 형) mod g²].
      const g = P.g, m = g * g;
      if (!P.tri) {
        const st = [[P.x0, P.y0, P.S0, 0]];
        while (st.length && items.length < BUDGET) {
          const [x, y, S, t] = st.pop(); if (x > F.W + mg || y > F.H + mg || x + S < -mg || y + S < -mg) continue;
          const h = S / g; if (h < stop) continue;
          for (let i = 1; i < g; i++) { seg([x + i * h, y, x + i * h, y + S], S); seg([x, y + i * h, x + S, y + i * h], S); }
          for (let k = 0; k < m; k++) if (P.mask[(k + t) % m]) st.push([x + (k % g) * h, y + ((k / g) | 0) * h, h, (t + k * P.step) % m]);
        }
      } else {
        // 삼각 칸: 세 변의 가운데를 이어 넷으로(g와 상관없이 4), 가운데 칸은 뒤집힌 꼴.
        const H = P.S0, st = [[[P.x0, P.y0 + H], [P.x0 + H * 1.1547, P.y0 + H], [P.x0 + H * 0.5774, P.y0 - H * 0.0], 0]];
        st[0][2] = [P.x0 + H * 0.5774, P.y0 + H - H]; // 정삼각형 꼭짓점
        while (st.length && items.length < BUDGET) {
          const [a, b, c, t] = st.pop(), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), y0 = Math.min(a[1], b[1], c[1]), y1 = Math.max(a[1], b[1], c[1]);
          if (x0 > F.W + mg || y0 > F.H + mg || x1 < -mg || y1 < -mg || L / 2 < stop) continue;
          const ab = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bc = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], ca = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2];
          seg([ab[0], ab[1], bc[0], bc[1], ca[0], ca[1], ab[0], ab[1]], L / 2);
          const kids = [[a, ab, ca], [ab, b, bc], [ca, bc, c], [bc, ca, ab]];
          for (let k = 0; k < 4; k++) if (P.mask[(k + t) % m]) st.push([...kids[k], (t + k * P.step) % m]);
        }
      }
    } else {
      // 이웃 격자점을 잇는다: (m,n)→(m+1,n) [u 줄], (m,n)→(m,n+1) [v 줄]. 굵기 = wr × 이은 선의 길이.
      const rmax = 4 * Math.max(F.W, F.H), L1 = Math.log(rmax), dl = Math.hypot(P.u[0], P.u[1]) + Math.hypot(P.v[0], P.v[1]);
      const at = (mm, n) => { const lr = mm * P.u[0] + n * P.v[0], th = mm * P.u[1] + n * P.v[1], r = Math.exp(lr); return [P.Pt[0] + r * Math.cos(th), P.Pt[1] + r * Math.sin(th), r]; };
      if (P.fam === 'disk') {
        // 원: 중심 z, 반지름 ρ = k·g·|z|. 굵기 = wr × 지름(Scale Strokes). ρ가 내보내기 1.5px 아래면 멈춘다.
        for (let n = 0; n < P.q && items.length < BUDGET; n++) {
          const base = n * P.v[0], ma = Math.floor((L1 - base) / P.u[0]) - 1;
          for (let mm = ma; items.length < BUDGET; mm++) {
            const z = at(mm, n), rho = P.kr * P.g * z[2]; if (rho < stop) break;
            if (!vis(z[0], z[1], rho)) continue;
            const N = Math.max(16, Math.min(160, Math.round(rho * ex / 4))), pts = [];
            for (let i = 0; i <= N; i++) { const t = TAU * i / N; pts.push(z[0] + rho * Math.cos(t), z[1] + rho * Math.sin(t)); }
            seg(pts, 2 * rho);
          }
        }
        return (P._geo = { items });
      }
      const fams = P.fam === 'uv' ? [[1, 0], [0, 1]] : P.fam === 'u' ? [[1, 0]] : [[0, 1]];
      for (let n = 0; n < P.q && items.length < BUDGET; n++) {
        const base = n * P.v[0], ma = Math.floor((L1 - base) / P.u[0]) - 1;  // u[0] < 0: m이 클수록 작아짐
        for (let mm = ma; items.length < BUDGET; mm++) {
          const z = at(mm, n); let done = false;
          for (const [dm, dn] of fams) { const w = at(mm + dm, n + dn), L = Math.hypot(w[0] - z[0], w[1] - z[1]); if (L < stop) { done = done || dm === 1 || P.fam === 'v'; continue; } if (vis((z[0] + w[0]) / 2, (z[1] + w[1]) / 2, L / 2)) seg([z[0], z[1], w[0], w[1]], L); }
          if (done || z[2] < stop * 1e-3) break;
        }
      }
    }
    if (budget) return { items };
    return (P._geo = { items });
  }
  function drawGeo(ctx, P, geo, alpha, kw, win) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    for (const it of geo.items) {
      const lw = it.lw * kw;
      if (win && (it.bb[2] + lw < win[0] || it.bb[0] - lw > win[2] || it.bb[3] + lw < win[1] || it.bb[1] - lw > win[3])) continue;
      ctx.lineWidth = lw; ctx.beginPath();
      for (const L of it.runs) { ctx.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]); }
      ctx.stroke();
    }
    return geo.items.length;
  }
  function drawCore(ctx, P, F, pxW, pxH, alpha, kw) { const px = C.begin(ctx, F, pxW, pxH); const n = drawGeo(ctx, P, buildGeo(P, F), alpha, kw); return { px, st: { copies: n } }; }

  // 재기: DM v 1.5.0과 같다(320px 잉크 분포 → 내보내기 해상도 창 16개, 중요도 표본).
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
      const R = C.rng('ivg2', 'SS', 'measure', P.seed), geo = buildGeo(P, F), hw = Math.max(1, Math.round(side * pxP / 2));
      let sb = 0, sw = 0, si = 0, used = 0;
      for (let k = 0; k < K; k++) {
        const u = R.f() * V; let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
        const pi = lo % Wp, pj = (lo / Wp) | 0, cx = (pi + 0.5) / pxP, cy = (pj + 0.5) / pxP, x0 = cx - side / 2, y0 = cy - side / 2;
        let pv = 0, pc = 0; for (let j = Math.max(0, pj - hw); j <= Math.min(Hp - 1, pj + hw); j++) for (let i = Math.max(0, pi - hw); i <= Math.min(Wp - 1, pi + hw); i++) { pv += d[(j * Wp + i) * 4] / 255; pc++; }
        pv /= Math.max(1, pc); if (pv < 1e-4) continue;
        wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.globalCompositeOperation = 'source-over'; wctx.fillStyle = '#000'; wctx.fillRect(0, 0, WIN, WIN);
        wctx.setTransform(ex, 0, 0, ex, -x0 * ex, -y0 * ex); wctx.globalCompositeOperation = 'lighter';
        drawGeo(wctx, P, geo, alpha, kw, [x0, y0, x0 + side, y0 + side]);
        wctx.setTransform(1, 0, 0, 1, 0, 0); const [b, w, kk] = count(wctx.getImageData(0, 0, WIN, WIN).data);
        sb += b / pv; sw += w / pv; si += kk / pv; used++;
      }
      const Vm = V / N, r = used ? { bright: Math.min(1, Vm * sb / used), solid: Math.min(1, Vm * sw / used), ink: Math.min(1, Vm * si / used) } : { bright: 0, solid: 0, ink: 0 };
      // v 1.6.0: 상한은 바탕 빛을 더한 최종 그림으로도 잰다(요소가 많아지면 바탕 빛이 회색 요소를 밝음 위로 올린다). 둘 중 큰 값.
      ctx.setTransform(pxP, 0, 0, pxP, 0, 0); C.light(ctx, F, P.mood.light); C.glow(ctx, F, P.mood.light); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const [b2, w2] = count(ctx.getImageData(0, 0, Wp, Hp).data); r.bright = Math.max(r.bright, b2); r.solid = Math.max(r.solid, w2);
      return fin(r);
    };
  }
  function fit(P, F) {
    if (P.fit) return P.fit;
    // 1) 겹침 먼저: 처음 불투명도에서 굵기 배율(모든 사본 같은 비율)을 1 → 3으로 올려 그린 것의 밝은 몫 30% 이상.
    // 2) 못 미치면 불투명 0.92 — 상한 안에서 가장 굵은 배율.  3) 상한을 넘으면 불투명도를 낮춘다.
    let pick = null;
    if (P.views) {
      // 배치 (v 1.4.0): 후보 시점 12개에서 '보이는 크기 단계'를 센다. 선 길이를 내보내기 px의 자릿수(2배 단위)로 나눠,
      // 단계마다 그린 넓이(굵기 × 길이)를 화면의 0.3%까지만 쳐서 더한다 → 굵은 큰 줄기 하나가 점수를 차지하지 못하고,
      // 여러 크기가 함께 보이는 시점이 이긴다(설계 4-2 "크기 단계가 두세 개뿐이면 안 된다"). 기하만 보므로 렌더하지 않는다.
      const ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), A0 = 0.003 * F.W * F.H; let best = -1, bestSteps = 0;
      for (let c = 0; c < P.views.length; c++) {
        // v 1.6.1: 시점 점수는 큰 선부터 2만 개로만 센다(층 순서라 잘리는 것은 가장 작은 선들). 15만 개를 12번 만들던 것이 SS 가지 시간의 대부분이었다.
        P.root = P.views[c]; P._geo = null; const geo = buildGeo(P, F, 20000), bins = new Float64Array(20);
        for (const it of geo.items) { const o = Math.max(0, Math.min(19, Math.floor(Math.log2(Math.max(1, it.len * ex))))); bins[o] += it.lw * it.len; }
        let sc = 0, steps = 0; for (const a of bins) { sc += Math.min(a, A0); if (a >= A0 * 0.25) steps++; }
        // v 1.6.0: 화면을 12×12로 나눠 선이 지나는 칸의 몫(덮임)을 곱한다 → 한쪽에 몰린 시점보다 화면을 고루 덮는 시점이 이긴다.
        const G = 12, cell = new Uint8Array(G * G); let cov = 0;
        for (const it of geo.items) for (const L of it.runs) for (let i = 0; i < L.length; i += 2) { const gx = Math.floor(L[i] / F.W * G), gy = Math.floor(L[i + 1] / F.H * G); if (gx >= 0 && gx < G && gy >= 0 && gy < G && !cell[gy * G + gx]) { cell[gy * G + gx] = 1; cov++; } }
        sc *= cov / (G * G);
        if (sc > best) { best = sc; P.view = c; bestSteps = steps; }
      }
      P.root = P.views[P.view]; P._geo = null; pick = { view: P.view, of: P.views.length, steps: bestSteps };
    }
    // SS는 또렷한 선(사용자 261210 "또렷한 선으로 충분"): 겹침 면을 찾지 않는다. 선은 처음부터 흰색에 가깝게(0.92),
    // 굵기는 사본 크기 그대로(배율 1, Scale Strokes). 화면 상한(밝음 12% · 순백 6%)을 넘을 때만 불투명도를 낮춘다.
    const m = measureFit(P, F), a0 = P.mood.alpha, cap = t => t.solid <= SOLID && t.bright <= BRIGHT_MAX;
    let alpha = 0.92, kw = 1, r = m(alpha, kw), tries = 1, mode = 'line';
    if (!cap(r)) { let lo = 0.08, hi = 0.92; r = m(lo, kw); tries++; for (let i = 0; i < 4; i++) { /* v 1.6.1: 6 → 4번(정밀도 0.05) */ const mid = (lo + hi) / 2, u = m(mid, kw); tries++; if (cap(u)) { lo = mid; r = u; } else hi = mid; } alpha = lo; }
    P.fit = { mode, alpha: +alpha.toFixed(3), alpha0: +a0.toFixed(3), kw, bright: +r.bright.toFixed(3), solid: +r.solid.toFixed(3), ink: +r.ink.toFixed(3), share: +r.share.toFixed(2), tries, pick };
    return P.fit;
  }
  function render(ctx, P, F, pxW, pxH) {
    const t0 = performance.now(), f = fit(P, F), { px, st } = drawCore(ctx, P, F, pxW, pxH, f.alpha, f.kw);
    ctx.setTransform(px, 0, 0, px, 0, 0); C.light(ctx, F, P.mood.light); C.glow(ctx, F, P.mood.light);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    st.ms = Math.round(performance.now() - t0); return st;
  }
  function describe(P) {
    const f = P.fit ? `선 a${P.fit.alpha} 밝은몫${P.fit.share}` : '';
    if (P.dir === 'ifs') return `${f} · ${KO.ifs} · ${P.n}갈래, 차원 ${P.D.toFixed(2)}${P.bend ? ', 휨' : ''}${P.fit && P.fit.pick ? ' · 단계 ' + P.fit.pick.steps : ''}`;
    if (P.dir === 'subst') return `${f} · ${KO.subst} · ${P.tri ? '삼각 4칸' : P.g + '×' + P.g} · 다시 갈라짐 ${P.c}/${P.g * P.g}`;
    return `${f} · ${KO.doyle} · ${P.p}:${P.q}, 한 단계 ${Math.exp(P.u[0]).toFixed(2)}× · ${(P.fam === 'disk' ? (P.g > 1 ? '겹친 원 ×' + P.g.toFixed(2) : '맞닿은 원') : ({ uv: '두 줄', u: 'u 줄', v: 'v 줄' })[P.fam])}`;
  }
  G.IVG2.SS = { VERSION, DIRS, LIVE, KO, id, params, render, describe, fit, doyleSolve };
})(typeof window !== 'undefined' ? window : globalThis);
