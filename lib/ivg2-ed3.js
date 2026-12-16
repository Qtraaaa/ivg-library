/* infinite visual grammar manual · 2판 ED 방향 시험 v 3.0.0 (가안)
 * 근거: 2판 설계 4-0 고침(261210) — "되풀이되는 패턴 자체의 생성 규칙이 다가감을 만든다."
 * ED 뜻(사용자 261210): "무한히 반복되는 어떠한 패턴이 (멀어질 수록) 간격이 좁아져 그 경계를 가늠할 수 없음"
 * 방향 셋 — 어느 것도 요소를 무늬로 얹지 않는다. 패턴의 되풀이 규칙이 곧 간격을 좁힌다.
 *   hyper : 쌍곡 반사 — 한 조각을 거울 셋으로 끝없이 되비춘다. 되비친 조각은 경계원으로 갈수록 작아진다(원반 모형).
 *   orbit : 닮음 궤도 — 패턴 전체를 닮음 변환 2–3개로 거듭 옮긴다. 복제는 끌개(그려지지 않음)로 몰린다.
 *   persp : 원근 곡면 — 고른 격자가 휜 면을 따라 멀어진다. 간격은 지평선으로 갈수록 0.
 * 끝(경계원·끌개·지평선)은 그리지 않는다. 간격이 화소보다 좁아진 곳은 겹친 선의 평균 밝기로 칠한다(빛 더하기와 같은 값).
 */
(function (G) {
  'use strict';
  const C = G.IVG2;
  const VERSION = '3.5.0';
  const DIRS = ['hyper', 'orbit', 'persp', 'mirror'];   // 3.1.0: 남은 방향 = mirror (hyper를 넓힘). orbit · persp는 시험에서 뺌 — 기록 참조
  const KO = { hyper: '쌍곡 반사', orbit: '닮음 궤도', persp: '원근 곡면', mirror: '거울 되비침' };
  const TAU = Math.PI * 2;
  const RANGE = { w: [0.0005, 0.001], alpha: [0.35, 0.6], glow: [35, 80], glowReach: [0.5, 0.95], lightX: [-0.15, 1.15], lightY: [-0.2, 0.75], floor: [150, 215] };
  const id = s => '2ED3-' + String(s).padStart(6, '0');

  function mood(seed, dir) {
    const M = C.rng('ivg2', 'ED3', 'v3.0', 'mood', seed, dir);
    return { w: M.range(...RANGE.w), alpha: M.range(...RANGE.alpha),
      light: { x: M.range(...RANGE.lightX), y: M.range(...RANGE.lightY), reach: M.range(...RANGE.glowReach), floor: M.int(...RANGE.floor), glow: M.int(...RANGE.glow) } };
  }

  // ---------------- hyper ----------------
  const PQ = [[3, 7], [3, 8], [4, 5], [4, 6], [5, 4], [5, 5], [6, 4], [7, 3], [8, 3], [4, 8], [6, 6]];
  function hyperSetup(p, q) {
    const a = Math.PI / p, b = Math.PI / q, s = Math.sin(a), c = Math.cos(b);
    const d = 1 / Math.sqrt(1 - (s * s) / (c * c)), r = d * s / c;
    const t2 = d * Math.cos(a) - Math.sqrt(d * d * Math.cos(a) ** 2 - 1), P1 = [d - r, 0], P2 = [t2 * Math.cos(a), t2 * Math.sin(a)];
    const th1 = Math.atan2(P1[1], P1[0] - d), th2 = Math.atan2(P2[1], P2[0] - d);
    let dth = th2 - th1; while (dth > Math.PI) dth -= TAU; while (dth < -Math.PI) dth += TAU;
    const poly = [0, 0, P1[0], P1[1]];
    for (let i = 1; i < 32; i++) { const t = th1 + dth * i / 32; poly.push(d + r * Math.cos(t), r * Math.sin(t)); }
    poly.push(P2[0], P2[1]);
    let A = 0; for (let i = 0; i < poly.length; i += 2) { const j = (i + 2) % poly.length; A += poly[i] * poly[j + 1] - poly[j] * poly[i + 1]; }
    return { p, q, a, d, r, c2: Math.cos(2 * a), s2: Math.sin(2 * a), ca: Math.cos(a), sa: Math.sin(a), A: Math.abs(A) / 2,
      len: { arc: Math.abs(dth) * r, L1: P1[0], L2: t2 }, cell: d - r };
  }
  function hyperParams(seed, F) {
    const R = C.rng('ivg2', 'ED3', 'v3.0', 'hyper', seed);
    const [p, q] = PQ[R.int(0, PQ.length - 1)];
    const edges = R.pick ? R.pick(['poly', 'poly', 'tri', 'spoke']) : ['poly', 'poly', 'tri', 'spoke'][R.int(0, 3)];
    const Rad = R.range(0.7, 3), beta = R.range(0, TAU), Q = [R.range(0.2, 0.8) * F.W, R.range(0.2, 0.8) * F.H];
    const am = R.range(0, 0.75), aa = R.range(0, TAU);
    return { dir: 'hyper', p, q, edges, R: Rad, O: [Q[0] - Rad * Math.cos(beta), Q[1] - Rad * Math.sin(beta)],
      a: [am * Math.cos(aa), am * Math.sin(aa)], phi: R.range(0, TAU), both: R.chance(0.7), fill: R.chance(0.45) ? R.range(0.03, 0.09) : 0 };
  }
  function hyperRender(img, Wp, Hp, px, P, M, F) {
    const S = hyperSetup(P.p, P.q), w = M.w, pix = 1 / px, al = M.alpha;
    const drawArc = 1, drawL1 = P.edges === 'tri', drawL2 = P.edges !== 'poly';
    const Ld = (S.len.arc + (drawL1 ? S.len.L1 : 0) + (drawL2 ? S.len.L2 : 0)) / 2;
    const ax = P.a[0], ay = P.a[1], aN = 1 - ax * ax - ay * ay, cph = Math.cos(P.phi), sph = Math.sin(P.phi);
    const cov = dd => { const v = w / 2 + pix / 2 - dd; return v <= 0 ? 0 : Math.min(v, w, pix) / pix; };
    const data = img.data; let o = 0;
    for (let j = 0; j < Hp; j++) {
      const sy = (j + 0.5) / px;
      for (let i = 0; i < Wp; i++, o += 4) {
        const sx = (i + 0.5) / px;
        const ux = (sx - P.O[0]) / P.R, uy = (sy - P.O[1]) / P.R;
        // z = e^{iφ}(u − a)/(1 − ā u)
        const nx = ux - ax, ny = uy - ay, dx = 1 - (ax * ux + ay * uy), dy = -(ax * uy - ay * ux), dn = dx * dx + dy * dy;
        let zx = (nx * dx + ny * dy) / dn, zy = (ny * dx - nx * dy) / dn;
        let k = aN / (P.R * dn);
        { const t = zx * cph - zy * sph; zy = zx * sph + zy * cph; zx = t; }
        const m2 = zx * zx + zy * zy;
        let v = 0;
        if (m2 > 1) { if (!P.both) { data[o] = data[o + 1] = data[o + 2] = 0; data[o + 3] = 255; continue; } zx /= m2; zy /= m2; k /= m2; }
        let n = 0;
        for (let it = 0; it < 90; it++) {
          let ang = Math.atan2(zy, zx); const m = Math.floor(ang / (2 * S.a));
          if (m) { const rr = -m * 2 * S.a, c = Math.cos(rr), s = Math.sin(rr), t = zx * c - zy * s; zy = zx * s + zy * c; zx = t; ang = Math.atan2(zy, zx); }
          if (ang > S.a) { const t = S.c2 * zx + S.s2 * zy; zy = S.s2 * zx - S.c2 * zy; zx = t; n++; }
          const ex = zx - S.d, D2 = ex * ex + zy * zy;
          if (D2 < S.r * S.r) { const f = S.r * S.r / D2; zx = S.d + ex * f; zy = zy * f; k *= f; n++; } else break;
        }
        const cellPx = S.cell / k * px;
        const mean = al * w * k * Ld / S.A + P.fill * 0.5;
        if (cellPx < 1.5) v = mean;
        else {
          const dA = Math.abs(Math.hypot(zx - S.d, zy) - S.r) / k;
          let e = cov(dA);
          if (drawL1) e += cov(Math.abs(zy) / k);
          if (drawL2) e += cov(Math.abs(zx * S.sa - zy * S.ca) / k);
          const exact = al * e + (n & 1 ? P.fill : 0);
          const t = Math.min(1, (cellPx - 1.5) / 3.5);
          v = t * exact + (1 - t) * mean;
        }
        const g = Math.min(255, Math.round(255 * v));
        data[o] = data[o + 1] = data[o + 2] = g; data[o + 3] = 255;
      }
    }
  }

  // ---------------- mirror (v 3.1.0) — 거울 되비침: 거울 배치 × 조각 안의 패턴 ----------------
  // 패턴은 기본 조각(거울들이 둘러싼 칸) 안에만 그린다. 거울이 그 조각을 끝없이 되비추어 패턴 전체를 만든다.
  // 되비친 조각은 거울의 극한(경계원 또는 먼지 같은 점들)으로 갈수록 작아진다 → 간격 → 0. 극한은 그리지 않는다.
  const MOTIF_KO = { edge: '거울 변', hatch: '빗금', ring: '고리', dot: '점' };
  // v 3.5.0 (사용자 261216 "ED 문법 고치기"): 원 배치를 "서로 맞닿은 거울"로 바꾼다.
  // 3.4.3의 원 배치는 떨어진 원 3–7개라 극한이 흩어진 점(먼지)이었다. 화면 대부분이 되비침 없는 기본 조각으로 남아
  // 패턴이 그대로 깔리거나(회색 면) 원 몇 개만 보였다(R8 2번 · 미완성). 맞닿은 원은 기본 조각이 맞닿음 자리의 좁은 틈(곡선 삼각형)뿐이라
  // 화면 어디서나 되비친 조각이 맞닿음 점으로 작아지며 겹겹이 들어찬다. 바깥 원 하나가 나머지를 감싸고, 그 밖은 안으로 되비친다(경계가 끊기지 않음).
  const cx = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], csq = a => { const r = Math.sqrt(Math.hypot(a[0], a[1])), t = Math.atan2(a[1], a[0]) / 2; return [r * Math.cos(t), r * Math.sin(t)]; };
  function soddy(A, B, Cc) {   // 세 원에 모두 맞닿는 원(데카르트 정리, 복소 중심). 바깥 원은 곡률이 음수
    const k = o => (o.out ? -1 : 1) / o.r, ka = k(A), kb = k(B), kc = k(Cc), out = [];
    const root = Math.sqrt(Math.max(0, ka * kb + kb * kc + kc * ka));
    const za = A.c, zb = B.c, zc = Cc.c, kz = (kk, z) => [kk * z[0], kk * z[1]];
    const S = [ka * za[0] + kb * zb[0] + kc * zc[0], ka * za[1] + kb * zb[1] + kc * zc[1]];
    const Q = csq([cx(kz(ka, za), kz(kb, zb))[0] + cx(kz(kb, zb), kz(kc, zc))[0] + cx(kz(ka, za), kz(kc, zc))[0], cx(kz(ka, za), kz(kb, zb))[1] + cx(kz(kb, zb), kz(kc, zc))[1] + cx(kz(ka, za), kz(kc, zc))[1]]);
    for (const s1 of [1, -1]) { const k4 = ka + kb + kc + s1 * 2 * root; if (k4 <= 1e-9) continue;
      for (const s2 of [1, -1]) { const z = [(S[0] + s2 * 2 * Q[0]) / k4, (S[1] + s2 * 2 * Q[1]) / k4], r = 1 / k4, tan = o => { const d = Math.hypot(z[0] - o.c[0], z[1] - o.c[1]); return Math.abs(o.out ? d - (o.r - r) : d - (o.r + r)) < 1e-6 * (1 + o.r); };
        if (tan(A) && tan(B) && tan(Cc)) out.push({ c: z, r }); } }
    return out;
  }
  function pack(seed, F) {
    const R = C.rng('ivg2', 'ED3', 'v3.5', 'pack', seed), L = Math.max(F.W, F.H);
    const R0 = R.range(0.42, 1.25) * L, a0 = R.range(0, TAU), off = R.range(0, 0.45) * R0;
    const C0 = { c: [F.W / 2 + off * Math.cos(a0), F.H / 2 + off * Math.sin(a0)], r: R0, out: true };
    const r1 = R0 * R.range(0.3, 0.62), t1 = R.range(0, TAU), C1 = { c: [C0.c[0] + (R0 - r1) * Math.cos(t1), C0.c[1] + (R0 - r1) * Math.sin(t1)], r: r1 };
    const r2 = (R0 - r1) * R.range(0.3, 0.97), d1 = R0 - r1, d2 = R0 - r2, ph = Math.acos(Math.max(-1, Math.min(1, (d1 * d1 + d2 * d2 - (r1 + r2) ** 2) / (2 * d1 * d2)))), t2 = t1 + (R.chance(0.5) ? ph : -ph);
    const C2 = { c: [C0.c[0] + d2 * Math.cos(t2), C0.c[1] + d2 * Math.sin(t2)], r: r2 };
    const cs = [C0, C1, C2], same = (a, b) => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < 1e-6 && Math.abs(a.r - b.r) < 1e-6;
    let gaps = [[0, 1, 2], [0, 1, 2]];   // 두 원과 바깥 원 사이에는 틈이 둘
    const fillGap = gi => { const [i, j, k] = gaps[gi], cand = soddy(cs[i], cs[j], cs[k]).filter(c => !cs.some(o => same(o, c)));
      if (!cand.length) { gaps.splice(gi, 1); return false; }
      const n = cand.sort((a, b) => b.r - a.r)[0]; cs.push(n); const m = cs.length - 1; gaps.splice(gi, 1, [i, j, m], [i, k, m], [j, k, m]); return true; };
    // 가장 큰 틈부터 채운다. 남은 가장 큰 틈(그 틈에 들어갈 원의 반지름)이 화면의 tau 아래가 되면 멈춘다.
    // 기본 조각(틈)이 크면 패턴이 되비침 없이 넓게 깔려 비어 보인다(v3.5.0 첫 시트 16 · 57).
    const tau = R.range(0.05, 0.11) * L, gapR = g => { const c = soddy(cs[g[0]], cs[g[1]], cs[g[2]]).filter(c => !cs.some(o => same(o, c))); return c.length ? Math.max(...c.map(o => o.r)) : 0; };
    for (let t = 0; t < 14 && gaps.length; t++) {
      let bi = -1, br = 0; for (let i = 0; i < gaps.length; i++) { const r = gapR(gaps[i]); if (r > br) { br = r; bi = i; } }
      if (bi < 0 || (cs.length >= 4 && br < tau)) break; fillGap(bi);
    }
    return cs;
  }
  function mirrorParams(seed, F) {
    const R = C.rng('ivg2', 'ED3', 'v3.1', 'mirror', seed);
    const arr = R.chance(0.55) ? 'tri' : 'circ';
    const P = { dir: 'mirror', arr, motif: R.wpick([['edge', 1], ['hatch', 1.3], ['ring', 1], ['dot', 0.8]]), fill: R.chance(0.35) ? R.range(0.03, 0.08) : 0 };
    if (arr === 'tri') {
      const [p, q] = PQ[R.int(0, PQ.length - 1)]; Object.assign(P, { p, q });
      const Rad = R.range(0.7, 3), beta = R.range(0, TAU), Q = [R.range(0.2, 0.8) * F.W, R.range(0.2, 0.8) * F.H], am = R.range(0, 0.75), aa = R.range(0, TAU);
      Object.assign(P, { R: Rad, O: [Q[0] - Rad * Math.cos(beta), Q[1] - Rad * Math.sin(beta)], a: [am * Math.cos(aa), am * Math.sin(aa)], phi: R.range(0, TAU), both: R.chance(0.75),
        edges: R.pick(['poly', 'tri', 'spoke']) });
      const S = hyperSetup(p, q); P.g = S.cell * R.range(0.07, 0.3);
    } else {
      const n = R.int(3, 7), cs = [];
      for (let t = 0; t < 400 && cs.length < n; t++) {
        const r = R.range(0.06, 0.42), c = [R.range(-0.1, 1.1) * F.W, R.range(-0.1, 1.1) * F.H];
        if (cs.every(o => Math.hypot(o.c[0] - c[0], o.c[1] - c[1]) > (o.r + r) * 1.04)) cs.push({ c, r });
      }
      // 패턴 간격은 맞닿은 원들의 가운데 크기에 맞춘다(가장 작은 원에 맞추면 패턴이 화소보다 잘아져 회색 면이 된다 — v3.5.0 첫 시트 2 · 20 · 27).
      P.circles = pack(seed, F); const rs = P.circles.filter(o => !o.out).map(o => o.r).sort((a, b) => a - b), rm = rs[Math.floor(rs.length / 2)]; P.g = rm * R.range(0.06, 0.2);
    }
    P.gam = R.range(0, Math.PI); P.dotR = R.range(0.1, 0.24); P.rings = R.int(3, 9);
    // v 3.2.0: 선 굵기도 패턴의 일부로 되비친다(굵기 ÷ 간격 = wr 고정). 극한에서 패턴은 제 평균 톤으로 녹는다 — 빛나는 선·덩어리 없음
    P.wr = R.range(0.15, 0.55);
    // v 3.3.0: 굵기는 간격보다 더디게 준다 — 화면 굵기 ∝ (조각 크기)^β, β < 1. 극한으로 갈수록 선이 서로 겹쳐 여러 단계에 걸쳐 밝은 면이 된다(사용자 261210 "요소겹침이 덜해서 확실하게 밝은 면이 좀 안보인다")
    P.beta = R.range(0.55, 0.85);
    if (P.fill && R.chance(0.5)) P.fill = 0;   // 홀짝 면 칠은 깎은 면(장식 문양) 인상 → 절반으로 줄임
    // v 3.5.0: 원반 밖을 검게 비우던 "한쪽"을 없앤다. 반쪽이 비면 극한(경계원)이 또렷한 선으로 읽혀 ED 뜻("경계를 가늠할 수 없음")과 어긋난다.
    if (arr === 'tri') P.both = true;
    // v 3.5.0: 고리는 기본 조각을 끝까지 채운다. 조각 일부만 채우면 빈 자리가 같이 되비쳐 화면이 성기다(3 · 12).
    { const ext = arr === 'tri' ? (() => { const S = hyperSetup(P.p, P.q); return Math.max(S.len.L1, S.len.L2); })() : Math.max(...P.circles.filter(o => !o.out).map(o => o.r));
      P.rings = Math.max(P.rings, Math.ceil(ext / P.g)); }
    return P;
  }
  function mirrorRender(img, Wp, Hp, px, P, M, F) {
    const w = M.w, pix = 1 / px, al = M.alpha, data = img.data, tri = P.arr === 'tri';
    const S = tri ? hyperSetup(P.p, P.q) : null;
    const drawL1 = tri && P.edges === 'tri', drawL2 = tri && P.edges !== 'poly';
    const Ld = tri ? (S.len.arc + (drawL1 ? S.len.L1 : 0) + (drawL2 ? S.len.L2 : 0)) / 2 : 0;
    const cs = P.circles || [], ins = cs.filter(o => !o.out), rMean = ins.length ? ins.reduce((a, o) => a + o.r, 0) / ins.length : 1;
    const wMax = 0.004, kRef = (tri ? S.cell : rMean) / 0.25;   // 조각 하나가 화면의 1/4일 때를 기준으로 굵기를 맞춘다
    const covW = (dd, ws) => { const v = ws / 2 + pix / 2 - dd; return v <= 0 ? 0 : Math.min(v, ws, pix) / pix; };
    const g = P.g, cg = Math.cos(P.gam), sg = Math.sin(P.gam), mod = (u, m) => ((u % m) + m) % m;
    const ax = tri ? P.a[0] : 0, ay = tri ? P.a[1] : 0, aN = 1 - ax * ax - ay * ay, cph = tri ? Math.cos(P.phi) : 1, sph = tri ? Math.sin(P.phi) : 0;
    const cellF = P.motif === 'edge' ? (tri ? S.cell : rMean) : g;
    const dens = P.motif === 'edge' ? (tri ? Ld / S.A : 2 / rMean) : P.motif === 'dot' ? 0 : 1 / g;
    const dotA = Math.PI * (P.dotR * g) ** 2 / (g * g);
    let o = 0;
    for (let j = 0; j < Hp; j++) {
      const sy = (j + 0.5) / px;
      for (let i = 0; i < Wp; i++, o += 4) {
        const sx = (i + 0.5) / px; let zx, zy, k, n = 0;
        if (tri) {
          const ux = (sx - P.O[0]) / P.R, uy = (sy - P.O[1]) / P.R, nx = ux - ax, ny = uy - ay, dx = 1 - (ax * ux + ay * uy), dy = -(ax * uy - ay * ux), dn = dx * dx + dy * dy;
          zx = (nx * dx + ny * dy) / dn; zy = (ny * dx - nx * dy) / dn; k = aN / (P.R * dn);
          { const t = zx * cph - zy * sph; zy = zx * sph + zy * cph; zx = t; }
          const m2 = zx * zx + zy * zy;
          if (m2 > 1) { if (!P.both) { data[o] = data[o + 1] = data[o + 2] = 0; data[o + 3] = 255; continue; } zx /= m2; zy /= m2; k /= m2; }
          for (let it = 0; it < 90; it++) {
            let ang = Math.atan2(zy, zx); const m = Math.floor(ang / (2 * S.a));
            if (m) { const rr = -m * 2 * S.a, c = Math.cos(rr), s2 = Math.sin(rr), t = zx * c - zy * s2; zy = zx * s2 + zy * c; zx = t; ang = Math.atan2(zy, zx); }
            if (ang > S.a) { const t = S.c2 * zx + S.s2 * zy; zy = S.s2 * zx - S.c2 * zy; zx = t; n++; }
            const ex = zx - S.d, D2 = ex * ex + zy * zy;
            if (D2 < S.r * S.r) { const f = S.r * S.r / D2; zx = S.d + ex * f; zy = zy * f; k *= f; n++; } else break;
          }
        } else {
          zx = sx; zy = sy; k = 1;
          for (let it = 0; it < 160; it++) {
            let hit = -1; for (let c = 0; c < cs.length; c++) { const ex = zx - cs[c].c[0], ey = zy - cs[c].c[1], d2 = ex * ex + ey * ey, r2 = cs[c].r * cs[c].r; if (cs[c].out ? d2 > r2 : d2 < r2) { hit = c; break; } }
            if (hit < 0) break;
            const C0 = cs[hit], ex = zx - C0.c[0], ey = zy - C0.c[1], D2 = ex * ex + ey * ey, f = C0.r * C0.r / D2;
            zx = C0.c[0] + ex * f; zy = C0.c[1] + ey * f; k *= f; n++;
          }
        }
        const cellPx = cellF / k * px, wF = P.motif === 'edge' ? cellF * P.wr * 0.25 : g * P.wr, grow = Math.pow(Math.max(k / kRef, 1e-6), 1 - P.beta), wS = Math.min(wMax, wF / k * grow), cov = dd => covW(dd, wS);
        const mean = (P.motif === 'dot' ? al * dotA * grow : al * wF * grow * dens) + P.fill * 0.5;   // 덧셈 — 1을 넘는 곳은 흰 면
        let v;
        if (cellPx < 1.5) { v = mean; if (img.halo && v >= 0.75) img.halo.n++; }
        else {
          let e = 0;
          if (P.motif === 'edge') {
            if (tri) { e = cov(Math.abs(Math.hypot(zx - S.d, zy) - S.r) / k); if (drawL1) e += cov(Math.abs(zy) / k); if (drawL2) e += cov(Math.abs(zx * S.sa - zy * S.ca) / k); }
            else { let dm = 1e9; for (const C0 of cs) dm = Math.min(dm, Math.abs(Math.hypot(zx - C0.c[0], zy - C0.c[1]) - C0.r)); e = cov(dm / k); }   // 바깥 원도 |거리 − r|
            e *= al;
          } else if (P.motif === 'hatch') { const u = mod(zx * cg + zy * sg, g), ov = wS * k / g; e = ov > 1 ? al * ov : al * cov(Math.min(u, g - u) / k); }   // 굵기 > 간격: 이웃 선이 겹친 만큼 더한다
          else if (P.motif === 'ring') {
            let rho; if (tri) rho = Math.hypot(zx, zy); else { rho = 1e9; for (const C0 of cs) rho = Math.min(rho, C0.out ? C0.r - Math.hypot(zx - C0.c[0], zy - C0.c[1]) : Math.hypot(zx - C0.c[0], zy - C0.c[1]) - C0.r); }
            if (rho < g * P.rings) { const u = mod(rho, g), ov = wS * k / g; e = ov > 1 ? al * ov : al * cov(Math.min(u, g - u) / k); }
          } else { // dot
            const u = zx * cg + zy * sg, vv = -zx * sg + zy * cg, du = mod(u, g), dv = mod(vv, g), d0 = Math.hypot(Math.min(du, g - du), Math.min(dv, g - dv));
            const vis = (P.dotR * g * Math.sqrt(grow) - d0) / k + pix / 2; e = vis <= 0 ? 0 : al * Math.min(1, vis / pix);
          }
          const exact = e + (n & 1 ? P.fill : 0), t = Math.min(1, (cellPx - 1.5) / 3.5);
          v = t * exact + (1 - t) * mean;
        }
        const gv = Math.min(255, Math.round(255 * v)); data[o] = data[o + 1] = data[o + 2] = gv; data[o + 3] = 255;
      }
    }
  }

  // v 3.4.1 맞춤 (사용자 261210): "겹침면이 최대한 생기도록 배치하는게 좋겠지만, 만약 그러지 못한다면, 요소의 투명도를 낮춰서 자체적으로 흰색에 가깝게"
  // 1) 겹침 먼저: β(굵기가 줄어드는 더딤)를 찾아 겹침으로 밝아진 면(값 ≥ 0.75)이 화면의 BRIGHT[0]–BRIGHT[1]이 되게 한다. 위 한계는 흰 면 과다·피로감 방지(사용자 261210).
  // 2) β를 가장 낮춰도 못 미치면: 요소 불투명도를 0.85–0.95로 올려 요소 자체가 흰색에 가깝게 보이게 한다.
  const BRIGHT = [0.04, 0.12], BETA = [0.4, 0.92], SOLID = 0.06;   // SOLID: 순백(≥250) 면의 상한 — 흰 면 과다·피로감(사용자 261210)
  function measure(P, M, F) {
    const n = 320, Wp = Math.round(n * F.W / Math.max(F.W, F.H)), Hp = Math.round(n * F.H / Math.max(F.W, F.H)), px = Math.min(Wp / F.W, Hp / F.H);
    const img = { data: new Uint8ClampedArray(Wp * Hp * 4), halo: { n: 0 } }; mirrorRender(img, Wp, Hp, px, P, M, F);
    let b = 0, w = 0; for (let i = 0; i < img.data.length; i += 4) { const v = img.data[i]; if (v >= 191) b++; if (v >= 250) w++; }
    return { bright: b / (Wp * Hp), solid: w / (Wp * Hp), halo: 0 };   // v 3.5.0: 빛번짐 상한을 없앤다. 그 상한은 극한이 점 먼지인 옛 원 배치 때문이었다. 맞닿은 원의 극한은 쌍곡 삼각처럼 이어진 곡선이고, 거기 밝은 면은 사용자가 원한 겹침 면이다
  }
  const HALO = 0.03;   // 화소보다 촘촘해진 곳의 밝은 무리(빛번짐 덩어리) 상한
  const tooBright = m => m.bright > BRIGHT[1] || m.solid > SOLID || m.halo > HALO, ok = m => !tooBright(m) && m.bright >= BRIGHT[0];
  function mirrorFit(P, M, F) {
    const b0 = P.beta, a0 = M.alpha; let m = measure(P, M, F), tries = 1;
    if (!ok(m)) {
      // 1) 겹침: β를 낮출수록 밝다. [BETA0, BETA1]에서 맞는 β를 찾는다
      let lo = BETA[0], hi = BETA[1]; P.beta = lo; const mLo = measure(P, M, F); tries++;
      if (mLo.bright < BRIGHT[0] && !tooBright(mLo)) m = mLo;
      else {
        let best = null;
        for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; P.beta = mid; const t = measure(P, M, F); tries++; if (tooBright(t)) lo = mid; else { hi = mid; best = { beta: mid, m: t }; if (ok(t)) break; } }
        if (best) { P.beta = best.beta; m = best.m; } else { P.beta = BETA[1]; m = measure(P, M, F); tries++; }
      }
    }
    P.fit = { beta0: +b0.toFixed(3), beta: +P.beta.toFixed(3), bright: +m.bright.toFixed(3), solid: +m.solid.toFixed(3), tries, mode: 'overlap', alpha0: +a0.toFixed(3) };
    if (m.bright < BRIGHT[0]) {
      // 2) 겹침으로 못 미침 → β는 처음 값으로 되돌리고, 요소 불투명도를 순백 상한 안에서 0.95까지 올린다
      P.beta = b0; let lo = a0, hi = 0.95;   // v 3.5.0: 원 배치의 β ≥ 0.9 하한을 없앤다(극한이 더는 점 먼지가 아니다)
      M.alpha = hi; let t = measure(P, M, F); tries++;
      if (t.solid > SOLID || t.halo > HALO) { for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; M.alpha = mid; const u = measure(P, M, F); tries++; if (u.solid > SOLID || u.halo > HALO) hi = mid; else { lo = mid; t = u; } } M.alpha = lo; }
      Object.assign(P.fit, { mode: 'opaque', beta: +P.beta.toFixed(3), halo: +t.halo.toFixed(3), alpha: +M.alpha.toFixed(3), bright: +t.bright.toFixed(3), solid: +t.solid.toFixed(3), tries });
    }
  }

  // ---------------- orbit ----------------
  function orbitParams(seed, F) {
    const R = C.rng('ivg2', 'ED3', 'v3.0', 'orbit', seed);
    const nm = R.chance(0.6) ? 2 : 3, maps = [];
    for (let i = 0; i < nm; i++) {
      const s = nm === 2 ? R.range(0.6, 0.8) : R.range(0.45, 0.62), th = (R.chance(0.5) ? 1 : -1) * R.range(10, 80) * Math.PI / 180;
      maps.push({ s, th, P: [R.range(0.15, 0.85) * F.W, R.range(0.15, 0.85) * F.H], flip: R.chance(0.25) });
    }
    const arcs = R.int(1, 5), rad = R.range(0.15, 0.4), span = R.range(0.6, 2.4), gap = R.range(0.01, 0.04);
    return { dir: 'orbit', maps, seedArc: { arcs, rad, span, gap, rot: R.range(0, TAU), c: [F.W / 2, F.H / 2] }, d0: R.int(2, 4) };
  }
  function orbitRender(ctx, px, P, M, F) {
    const sa = P.seedArc, pts = [];
    for (let a = 0; a < sa.arcs; a++) { const rr = sa.rad + a * sa.gap, L = []; for (let i = 0; i <= 16; i++) { const t = sa.rot + sa.span * (i / 16 - 0.5); L.push([sa.c[0] + rr * Math.cos(t), sa.c[1] + rr * Math.sin(t)]); } pts.push(L); }
    const size = sa.rad * sa.span + sa.arcs * sa.gap;
    // 변환 T(z) = A z + B (복소), 반사가 있으면 A conj(z) + B
    const maps = P.maps.map(m => { const Ax = m.s * Math.cos(m.th), Ay = m.s * Math.sin(m.th); return { Ax, Ay, flip: m.flip, Bx: m.P[0] - (Ax * m.P[0] - Ay * (m.flip ? -m.P[1] : m.P[1])), By: m.P[1] - (Ay * m.P[0] + Ax * (m.flip ? -m.P[1] : m.P[1])) }; });
    const stopPx = 2.0, cap = 90000; let copies = 0;
    ctx.strokeStyle = `rgba(255,255,255,${M.alpha})`; ctx.lineWidth = M.w; ctx.lineCap = 'round';
    const stack = [[1, 0, 0, 0, false, 0]]; // Ax Ay Bx By flip depth
    while (stack.length && copies < cap) {
      const [Ax, Ay, Bx, By, fl, dpt] = stack.pop(), sc = Math.hypot(Ax, Ay);
      if (dpt >= P.d0) {
        ctx.beginPath();
        for (const L of pts) for (let i = 0; i < L.length; i++) { let x = L[i][0], y = fl ? -L[i][1] : L[i][1]; const X = Ax * x - Ay * y + Bx, Y = Ay * x + Ax * y + By; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
        ctx.stroke(); copies++;
      }
      if (sc * size * px < stopPx || dpt > 40) continue;
      for (const m of maps) { // T∘m : z → A(m z) + B
        const fx = m.flip ? !fl : fl;
        // m z = mA·z' + mB, z' = conj(z) if m.flip. compose: (A ∘ m)
        let nAx, nAy; if (!fl) { nAx = Ax * m.Ax - Ay * m.Ay; nAy = Ax * m.Ay + Ay * m.Ax; } else { nAx = Ax * m.Ax + Ay * m.Ay; nAy = Ay * m.Ax - Ax * m.Ay; }
        const bx = m.Bx, by = fl ? -m.By : m.By, nBx = Ax * bx - Ay * by + Bx, nBy = Ay * bx + Ax * by + By;
        stack.push([nAx, nAy, nBx, nBy, fx, dpt + 1]);
      }
    }
    return copies;
  }

  // ---------------- persp ----------------
  function perspParams(seed, F) {
    const R = C.rng('ivg2', 'ED3', 'v3.0', 'persp', seed);
    const bumps = []; const nb = R.int(1, 3);
    for (let i = 0; i < nb; i++) bumps.push({ x: R.range(-4, 4), y: R.range(2, 14), sx: R.range(1.2, 6), sy: R.range(1.5, 8), h: (R.chance(0.7) ? 1 : -1) * R.range(0.4, 1.4) });
    const wave = R.chance(0.5) ? { a: R.range(0.1, 0.5), k: R.range(0.3, 1.2), ang: R.range(0, Math.PI) } : null;
    return { dir: 'persp', bumps, wave, camH: 1, f: R.range(0.55, 1.3), hy: R.range(0.15, 0.6) * F.H, cx: R.range(0.3, 0.7) * F.W, roll: R.range(-28, 28) * Math.PI / 180,
      dy: R.range(0.08, 0.3), elem: R.chance(0.65) ? 'line' : 'dot', dxDot: R.range(0.06, 0.2), y0: 0.6 };
  }
  function perspH(P, x, y) {
    let h = 0; for (const b of P.bumps) h += b.h * Math.exp(-(((x - b.x) / b.sx) ** 2 + ((y - b.y) / b.sy) ** 2));
    if (P.wave) h += P.wave.a * Math.sin(P.wave.k * (x * Math.cos(P.wave.ang) + y * Math.sin(P.wave.ang)));
    return h;
  }
  function perspRender(ctx, px, P, M, F, eps) {
    const cr = Math.cos(P.roll), sr = Math.sin(P.roll), diag = Math.hypot(F.W, F.H);
    const proj = (x, y) => { const X = P.f * x / y, Y = P.f * (P.camH - perspH(P, x, y)) / y; return [P.cx + X * cr - Y * sr, P.hy + X * sr + Y * cr]; };
    ctx.lineCap = 'round'; let rows = 0, y = P.y0;
    const dotR = M.w * 0.9;
    while (rows < 20000) {
      const spacing = P.f * P.camH * (1 / y - 1 / (y + P.dy)); // 화면 위 줄 간격(평지 기준)
      let step = P.dy, wMul = 1;
      if (spacing * px < 0.8) { step = P.dy * (0.8 / px) / spacing; wMul = step / P.dy; }   // 화소보다 좁은 곳: 줄을 묶어 평균 밝기로
      const toH = P.f * P.camH / y; if (toH < eps) break;
      const xr = diag * y / P.f * 1.1, N = Math.min(1600, Math.max(120, Math.ceil(2 * xr / y * P.f * px / 2)));
      // 묶은 줄: 폭 = 화면 줄 간격(0.8px), 밝기 = 묶인 줄들의 평균(빛 더하기 값, 1에서 포화)
      const merged = wMul > 1, aEff = merged ? Math.min(1, M.alpha * M.w * wMul * px / 0.8) : M.alpha;
      ctx.strokeStyle = ctx.fillStyle = `rgba(255,255,255,${aEff})`;
      ctx.lineWidth = merged ? 0.8 / px : M.w;
      if (P.elem === 'line' || wMul > 1) {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) { const [X, Y] = proj(-xr + 2 * xr * i / N, y); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
        ctx.stroke();
      } else {
        const n = Math.ceil(2 * xr / P.dxDot); ctx.beginPath();
        for (let i = 0; i <= n; i++) { const [X, Y] = proj(-xr + i * P.dxDot, y); if (X < -0.02 || X > F.W + 0.02 || Y < -0.02 || Y > F.H + 0.02) continue; ctx.moveTo(X + dotR, Y); ctx.arc(X, Y, dotR, 0, TAU); }
        ctx.fill();
      }
      y += step; rows++;
    }
    return rows;
  }

  function params(seed, dir, F) {
    const P = dir === 'mirror' ? mirrorParams(seed, F) : dir === 'hyper' ? hyperParams(seed, F) : dir === 'orbit' ? orbitParams(seed, F) : perspParams(seed, F);
    P.seed = seed; P.version = VERSION; P.mood = mood(seed, dir);
    if (dir === 'mirror') mirrorFit(P, P.mood, F);
    return P;
  }
  function render(ctx, P, F, pxW, pxH) {
    const t0 = performance.now(), M = P.mood, st = {};
    const px = C.begin(ctx, F, pxW, pxH), eps = 0.5 / Math.min(F.export[0] / F.W, F.export[1] / F.H);
    if (P.dir === 'hyper' || P.dir === 'mirror') {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const img = ctx.createImageData(pxW, pxH); (P.dir === 'mirror' ? mirrorRender : hyperRender)(img, pxW, pxH, px, P, M, F); ctx.putImageData(img, 0, 0); ctx.restore();
    } else if (P.dir === 'orbit') st.copies = orbitRender(ctx, px, P, M, F);
    else st.rows = perspRender(ctx, px, P, M, F, eps);
    ctx.setTransform(px, 0, 0, px, 0, 0);
    C.light(ctx, F, M.light); C.glow(ctx, F, M.light);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    st.ms = Math.round(performance.now() - t0); return st;
  }
  function describe(P) {
    if (P.dir === 'mirror') return `${P.fit ? (P.fit.mode === 'opaque' ? `불투명 ${P.fit.alpha}` : `겹침 β ${P.fit.beta}`) + ' · ' : ''}${KO.mirror} · ${P.arr === 'tri' ? `쌍곡 삼각 {${P.p},${P.q}}${P.both ? ' 양쪽' : ' 한쪽'}` : `맞닿은 원 ${P.circles.length - 1}개 + 바깥 원`} · 패턴 ${MOTIF_KO[P.motif]}${P.fill ? ' · 면 ' + P.fill.toFixed(2) : ''}`;
    if (P.dir === 'hyper') return `${KO.hyper} {${P.p},${P.q}} · ${({ poly: '다각형 변', tri: '거울 셋 모두', spoke: '변 + 꼭짓점 선' })[P.edges]}${P.both ? ' · 경계 양쪽' : ' · 한쪽'}${P.fill ? ' · 면 ' + P.fill.toFixed(2) : ''}`;
    if (P.dir === 'orbit') return `${KO.orbit} · 변환 ${P.maps.length}개 (${P.maps.map(m => m.s.toFixed(2) + '·' + Math.round(m.th * 180 / Math.PI) + '°' + (m.flip ? '·뒤집음' : '')).join(' / ')}) · 호 ${P.seedArc.arcs}`;
    return `${KO.persp} · 언덕 ${P.bumps.length}${P.wave ? ' + 물결' : ''} · ${P.elem === 'line' ? '줄' : '점'} · 기울기 ${Math.round(P.roll * 180 / Math.PI)}°`;
  }
  G.IVG2.ED3 = { VERSION, DIRS, KO, RANGE, id, params, render, describe, hyperSetup, mirrorRender };
})(typeof window !== 'undefined' ? window : globalThis);
