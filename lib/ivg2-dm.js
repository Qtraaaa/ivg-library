/* infinite visual grammar manual · 2판 DM 방향 시험 v 1.0.0 (가안)
 * 원칙(2판 설계 4-0 고침, 261210): 되풀이되는 패턴 자체의 생성 규칙이 다가감을 만든다.
 * DM 뜻(1판 p.48): "시각적 요소가 일정한 방향으로 이동하거나, 하나의 중심점으로 모일 때 … '끝없이 이어지는 통로'"
 *   핵심 시각 요소(1판): 소실점, 중심 수렴, 벡터 흐름, 축 방향의 반복. 2판: 끝으로 다가가는 값 = 위치 → 한 점 P. P에는 아무것도 그리지 않는다(법칙 1 · 10).
 * 방향 셋:
 *   affine : 한 변환의 궤도 — 패턴 전체를 한 선형 변환(줄임 × 돌림 × 찌그러뜨림)으로 거듭 옮긴다. 고정점 = P.
 *   flow   : 흐름의 궤도 — 패턴을 우물(P) 하나가 있는 벡터 흐름으로 한 걸음씩 실어 나른다. 복제가 휘며 모인다.
 *   droste : 로그 극좌표 되풀이 — 주기 패턴을 (ln r, θ) 좌표에 깔아 P로 끝없이 되풀이한다.
 * 밝기 맞춤(사용자 261210): 겹침 먼저(밝은 면 4–12%), 못 미치면 요소 불투명도를 올려 흰색에 가깝게. 순백 6% 이하.
 */
(function (G) {
  'use strict';
  const C = G.IVG2;
  const VERSION = '1.6.1';
  const DIRS = ['affine', 'flow', 'droste'];   // 1.1.0: 남은 방향 = affine · flow. droste는 시험에서 뺌(날것의 도식, R9)
  const LIVE = ['affine', 'flow'];
  const KO = { affine: '한 변환의 궤도', flow: '흐름의 궤도', droste: '로그 극좌표 되풀이' };
  const SEED_KO = { dashRing: '점선 원/호', dotRow: '점 줄', tickRow: '눈금 줄', wave: '물결선', hatch: '빗금 띠' };
  const TAU = Math.PI * 2;
  const id = s => '2DM-' + String(s).padStart(6, '0');
  // 밝기 기준 (v 1.5.0, 가안): DM은 그린 넓이 자체가 화면의 4–9%라 'ED식 화면의 4–12%가 밝음'은 닿을 수 없다.
  //   그래서 '그린 것 가운데 밝은 몫(SHARE)'으로 잰다. 화면 상한(밝음 12% · 순백 6%)은 그대로.
  //   불투명으로 넘어가면 선이 내보내기 해상도에서 흰색으로 읽히도록 가장 가는 굵기를 WMIN_PX로 둔다(점에는 안 씀 → 덩어리 없음).
  const SHARE = 0.3, BRIGHT_MAX = 0.12, SOLID = 0.06, WMIN_PX = 2.4;

  function mood(seed, dir) {
    const M = C.rng('ivg2', 'DM', 'v1.0', 'mood', seed, dir);
    return { w: M.range(0.0006, 0.0016), alpha: M.range(0.3, 0.55),
      light: { x: M.range(-0.15, 1.15), y: M.range(-0.2, 0.75), reach: M.range(0.5, 0.95), floor: M.int(150, 215), glow: M.int(35, 80) }, beta: M.range(0.5, 0.8) };
  }
  function placeP(R, F) { // P: 화면 안 15–85% (가운데 피함) 또는 바로 밖
    for (let t = 0; t < 20; t++) {
      const out = R.chance(0.25), x = out ? R.range(-0.15, 1.15) : R.range(0.15, 0.85), y = out ? R.range(-0.15, 1.15) : R.range(0.15, 0.85);
      if (Math.hypot(x - 0.5, y - 0.5) > 0.12) return [x * F.W, y * F.H];
    }
    return [0.3 * F.W, 0.35 * F.H];
  }

  // ---------- 씨앗 패턴 (벡터) : 획 목록 [[x,y,x,y,…], …] 또는 점 ----------
  // v 1.6.0 (사용자 261216 "DM · SS 그래픽 완성도가 떨어진다, 채워 달라"): 씨앗이 P를 둘러싸지 않아(P에서 떨어진 줄 하나)
  //   사본이 나선 팔 한 줄기로만 모이고 화면 대부분이 비었다. 이제 씨앗은 P를 한 바퀴 두르는 닫힌 고리다 → 사본이 안으로 겹겹이 들어차
  //   화면 전체를 덮는다(고리와 그 다음 사본 사이 띠가 기본 조각). 고리 반지름 = P에서 가장 먼 화면 모서리 × 1.05–1.3.
  //   요소 크기(대시 · 점 · 눈금 · 빗금 길이)는 한 걸음 간격(고리 반지름 × c, c = |1 − s·e^{iθ}|)에 비례한다(아래 seedSizes).
  //   근거: 1판 DM01–03 캡션(원문구조.md) — 대시 선 하나를 105%·4–13° 돌림으로 105번 되풀이: 사본이 중심을 여러 바퀴 돌아 화면을 덮는다.
  function seedPattern(R, F, P, cstep, th) {
    const kind = R.wpick([['dashRing', 1], ['dotRow', 0.8], ['tickRow', 1], ['wave', 0.8], ['hatch', 0.8]]);
    const corner = Math.max(...[[0, 0], [F.W, 0], [0, F.H], [F.W, F.H]].map(q => Math.hypot(q[0] - P[0], q[1] - P[1])));
    const S = { kind, strokes: [], dots: [] }, D = Math.hypot(F.W, F.H) * R.range(0.9, 1.6), r0 = corner * R.range(1.05, 1.3), gap = r0 * cstep;
    const rot = R.f() * TAU, ring = (n, f) => { for (let i = 0; i < n; i++) f(rot + TAU * i / n, i); }, at = (a, r) => [P[0] + r * Math.cos(a), P[1] + r * Math.sin(a)];
    // v 1.6.1: 요소 크기는 사본이 이루는 격자에서 정한다.
    //   P를 두른 고리 위 요소 n개를 한 번 옮길 때마다 (줄어듦 s, 돌림 θ) → 로그 극좌표 (ln r, 각)에서 요소들은 격자
    //   b1 = (0, 2π/n) · b2 = (ln(1/s), θ)를 이룬다(반지름 r에서 실제 길이는 × r). 한 요소의 사본은 b2를 따라 나선 팔로 이어진다(1판 DM01 · 03).
    //   크기 = min(가장 짧은 격자 벡터 λ1의 0.42배, 덮임 cov × 격자 칸 넓이 A에서 나온 값). A = ln(1/s) · 2π/n.
    //   덮임 cov 0.15–0.28: 1판 DM01–03 잉크(≥60) 몫 0.24–0.37(본문_DM0*.jpg 실측, 바탕 빛 포함). 1.6.0은 덮임이 화면의 45–85%라 밝기 상한에 걸려 요소가 회색이 됐다.
    //   크기는 화면 평균 거리 r_ref에서 맞추고, β<1(안쪽일수록 굵기 ÷ 간격이 커짐)은 params에서 (r_ref/r0)^{1−β}로 바깥 크기에 되돌린다.
    let rref = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) rref += Math.hypot((i + 0.5) / 8 * F.W - P[0], (j + 0.5) / 8 * F.H - P[1]); rref /= 64;
    const cl = (v, a, b) => Math.min(b, Math.max(a, v)), cov = R.range(0.15, 0.28);
    const lr = -Math.log(1 - cstep), arms = R.chance(0.5);
    const nOn = arms ? R.int(6, 40) : Math.max(12, Math.min(2400, Math.round(TAU / (lr * R.range(1.2, 3)))));
    const A = lr * TAU / nOn, lam1 = (() => { let u = [0, TAU / nOn], v = [lr, th]; for (let k = 0; k < 40; k++) { if (u[0] ** 2 + u[1] ** 2 > v[0] ** 2 + v[1] ** 2) [u, v] = [v, u]; const m = Math.round((u[0] * v[0] + u[1] * v[1]) / (u[0] ** 2 + u[1] ** 2)); if (!m) break; v = [v[0] - m * u[0], v[1] - m * u[1]]; } return Math.min(Math.hypot(...u), Math.hypot(...v)); })();
    const dring = TAU / nOn;   // 고리 위 이웃 사이(단위 반지름)
    let w, dr = 0;   // 단위 반지름에서의 굵기 · 점 반지름
    if (kind === 'dashRing') { const duty = R.range(0.3, 0.85), len = duty * dring; w = Math.min(0.45 * lam1, cov * A / len); ring(nOn, a0 => { const a1 = a0 + dring * duty, L = []; for (let j = 0; j <= 8; j++) L.push(...at(a0 + (a1 - a0) * j / 8, r0)); S.strokes.push(L); }); }
    else if (kind === 'dotRow') { ring(nOn, a => S.dots.push([...at(a, r0), R.range(0.75, 1)])); dr = Math.min(0.42 * lam1, Math.sqrt(cov * A / Math.PI)); w = 2 * dr; }
    else if (kind === 'tickRow') { const L = lam1 * R.range(0.6, 1.3); w = Math.min(0.4 * lam1, cov * A / L); ring(nOn, a => S.strokes.push([...at(a, r0), ...at(a, r0 * (1 - L))])); }
    else if (kind === 'hatch') { const L = lam1 * R.range(0.3, 0.6), tw = R.range(0.6, 1.2); w = Math.min(0.4 * lam1, cov * A / (2 * L)); ring(nOn, a => { const c = at(a, r0), t = a + Math.PI / 2 + tw; S.strokes.push([c[0] - Math.cos(t) * L * r0, c[1] - Math.sin(t) * L * r0, c[0] + Math.cos(t) * L * r0, c[1] + Math.sin(t) * L * r0]); }); }
    else { const k = R.int(5, 24), Am = lr * R.range(0.3, 0.9), L = []; let len = 0; for (let i = 0; i <= 720; i++) { const a = rot + TAU * i / 720; L.push(...at(a, r0 * (1 + Am * Math.sin(k * (a - rot))))); if (i) len += Math.hypot(L[L.length - 2] - L[L.length - 4], L[L.length - 1] - L[L.length - 3]); } w = Math.min(0.45 * lr, cov * lr * TAU * r0 / len); S.strokes.push(L); }
    S.closed = true; S.r0 = r0; S.gap = gap; S.rref = rref; S.wref = w / cstep; S.drref = (dr || 0.1 * lam1) / cstep; S.cov = cov; S.nOn = nOn; S.arms = arms; S.lam1 = lam1;
    return S;
  }
  function seedPatternOld(R, F, P) {
    const kind = R.wpick([['dashRing', 1], ['dotRow', 0.8], ['tickRow', 1], ['wave', 0.8], ['hatch', 0.8]]);
    const S = { kind, strokes: [], dots: [] }, D = Math.hypot(F.W, F.H) * R.range(0.9, 1.6);
    if (kind === 'dashRing') {
      const n = R.int(24, 140), duty = R.range(0.25, 0.8), r = D * 0.6, rot = R.f() * TAU, closed = R.chance(0.5), span = closed ? 1 : R.range(0.3, 0.7); // 닫힌 원 또는 열린 호. '닫힌 고리 금지'는 흐름의 길에 대한 것이지 씨앗 모양에 대한 것이 아니다(사용자 261210)
      S.closed = closed;
      for (let i = 0; i < n * span; i++) { const a0 = rot + TAU * i / n, a1 = a0 + TAU / n * duty, L = []; for (let j = 0; j <= 6; j++) { const a = a0 + (a1 - a0) * j / 6; L.push(P[0] + r * Math.cos(a), P[1] + r * Math.sin(a)); } S.strokes.push(L); }
    } else {
      const ang = R.f() * TAU, ux = Math.cos(ang), uy = Math.sin(ang), off = D * R.range(0.45, 0.7), cx = P[0] - uy * off, cy = P[1] + ux * off; // P에서 떨어진 줄
      const n = R.int(30, 160), half = D * 0.9;
      for (let i = 0; i < n; i++) {
        const t = -half + 2 * half * i / (n - 1), x = cx + ux * t, y = cy + uy * t;
        if (kind === 'dotRow') S.dots.push([x, y, R.range(0.5, 1)]);
        else if (kind === 'tickRow') { const L = D * R.range(0.01, 0.05), dx = P[0] - x, dy = P[1] - y, dn = Math.hypot(dx, dy); S.strokes.push([x, y, x + dx / dn * L, y + dy / dn * L]); }
        else if (kind === 'hatch') { const L = D * 0.04, a = ang + R.range(0.6, 1.2); S.strokes.push([x - Math.cos(a) * L, y - Math.sin(a) * L, x + Math.cos(a) * L, y + Math.sin(a) * L]); }
      }
      if (kind === 'wave') { const L = [], A = D * R.range(0.02, 0.08), k = R.range(4, 14); for (let i = 0; i <= 400; i++) { const t = -half + 2 * half * i / 400, s = A * Math.sin(k * TAU * i / 400); L.push(cx + ux * t - uy * s, cy + uy * t + ux * s); } S.strokes.push(L); }
    }
    S.dotR = D * R.range(0.004, 0.012);
    return S;
  }

  function params(seed, dir, F) {
    if (dir === 'mix') dir = C.rng('ivg2', 'DM', 'v1.1', 'dir', seed).chance(0.55) ? 'flow' : 'affine';
    const R = C.rng('ivg2', 'DM', 'v1.0', dir, seed), P = { seed, dir, version: VERSION, Pt: placeP(R, F) };
    if (dir === 'affine') {
      P.s = R.range(0.9, 0.975); P.th = (R.chance(0.5) ? 1 : -1) * R.range(2, 16) * Math.PI / 180; P.aniso = R.chance(0.5) ? R.range(0.93, 1) : 1; P.shAng = R.f() * Math.PI;
      P.cstep = 1 - P.s * Math.sqrt(P.aniso);   // v 1.6.1: P를 두른 고리 사이 간격은 줄어드는 몫(지름 방향)만 정한다. 돌림은 고리를 제자리에서 돌릴 뿐이다(1.6.0은 돌림까지 넣어 간격을 최대 5배로 잡았다)
      P.pat = seedPattern(R, F, P.Pt, P.cstep, P.th);
    } else if (dir === 'flow') {
      P.lam = R.range(0.04, 0.12); P.om = (R.chance(0.5) ? 1 : -1) * R.range(0, 0.25);
      P.vort = []; const nv = R.int(1, 3); for (let i = 0; i < nv; i++) P.vort.push({ c: [R.range(0, 1) * F.W, R.range(0, 1) * F.H], a: (R.chance(0.5) ? 1 : -1) * R.range(0.05, 0.25), s: R.range(0.15, 0.45) });
      // v 1.6.1: 소용돌이는 모두 큰 흐름(om)과 같은 쪽으로 돈다. 반대로 도는 소용돌이 둘 사이는 늘이고 누르는 흐름이 되어
      //   사본이 한 줄로 쌓여 흰 줄기가 생겼다(DM 5). '한 점으로 모이는 방향'(문법 DM)을 흐트러뜨리지 않게 한 방향만 남긴다.
      { const sg = P.om >= 0 ? 1 : -1; for (const o of P.vort) o.a = sg * Math.abs(o.a); }
      P.cstep = 1 - Math.exp(-P.lam);   // 고리 사이 간격 = 한 걸음 동안 지름 방향으로 줄어드는 몫(v 1.6.1)
      P.pat = seedPattern(R, F, P.Pt, P.cstep, P.om);
    } else {
      P.n = R.int(3, 16); P.lp = R.range(0.25, 0.9); P.m = R.int(-3, 3); P.motif = R.wpick([['rings', 1], ['spokes', 0.8], ['dots', 0.9], ['cross', 0.7]]); P.wr = R.range(0.1, 0.4); P.beta = R.range(0.5, 0.85);
    }
    P.mood = mood(seed, dir);
    // v 1.6.0: 선 굵기 = 굵기 ÷ 걸음 간격(wr) × 바깥 고리의 걸음 간격. 1판 DM01–03 대시 굵기 0.5–3pt ÷ 대시 길이 1.5–3.6pt ≈ 0.2–1.
    if (P.pat) { const f = Math.pow(Math.min(1, P.pat.rref / P.pat.r0), 1 - Math.min(0.95, P.mood.beta)); P.wr = P.pat.wref * f; P.mood.w = P.wr * P.pat.gap; P.pat.dotR = P.pat.drref * f * P.pat.gap; }
    return P;
  }

  // ---------- 그리기 ----------
  function affineMap(P) {
    const c = Math.cos(P.th), s = Math.sin(P.th), ca = Math.cos(P.shAng), sa = Math.sin(P.shAng), a = P.aniso;
    // A = s · R(θ) · Q diag(1,a) Qᵀ
    const q11 = ca * ca + a * sa * sa, q12 = (1 - a) * ca * sa * -1 + 0, q22 = sa * sa + a * ca * ca, q21 = q12;
    const m11 = P.s * (c * q11 - s * q21), m12 = P.s * (c * q12 - s * q22), m21 = P.s * (s * q11 + c * q21), m22 = P.s * (s * q12 + c * q22);
    return (x, y) => { const dx = x - P.Pt[0], dy = y - P.Pt[1]; return [P.Pt[0] + m11 * dx + m12 * dy, P.Pt[1] + m21 * dx + m22 * dy]; };
  }
  function flowMap(P) {
    const v = (x, y) => { const dx = x - P.Pt[0], dy = y - P.Pt[1]; let vx = -P.lam * dx - P.om * dy, vy = -P.lam * dy + P.om * dx;
      for (const o of P.vort) { const ex = x - o.c[0], ey = y - o.c[1], g = o.a * Math.exp(-(ex * ex + ey * ey) / (o.s * o.s)); vx += -g * ey; vy += g * ex; }
      return [vx, vy]; };
    return (x, y) => { const h = 0.5; for (let i = 0; i < 2; i++) { const [k1x, k1y] = v(x, y), [k2x, k2y] = v(x + h / 2 * k1x, y + h / 2 * k1y), [k3x, k3y] = v(x + h / 2 * k2x, y + h / 2 * k2y), [k4x, k4y] = v(x + h * k3x, y + h * k3y); x += h / 6 * (k1x + 2 * k2x + 2 * k3x + k4x); y += h / 6 * (k1y + 2 * k2y + 2 * k3y + k4y); } return [x, y]; };
  }
  // 복제의 기하는 α·β와 상관없다 → 한 번만 만들어 둔다(맞춤 · 재기 · 그리기가 함께 씀).
  function buildGeo(P, F) {
    if (P._geo) return P._geo;
    const M = P.mood, T = P.dir === 'affine' ? affineMap(P) : flowMap(P), pat = P.pat;
    const eps = 0.5 / Math.min(F.export[0] / F.W, F.export[1] / F.H);
    // P 둘레는 비운다(법칙 1 · 10). 반지름은 저절로 정해진다(설계 4-3 5번):
    //   복제 사이 걸음 ≈ r·c (c = 한 번 옮길 때 줄어드는 몫). 걸음이 굵기만큼 좁아지는 r_m = w / c 안쪽부터 이웃이 겹쳐 흰 결이 되고,
    //   그 안쪽 0.2·r_m부터는 그리지 않는다 → 흰 결 띠 + 어둡게 빈 가운데. 걸음이 ε 아래가 되는 곳보다 안쪽으로는 가지 않는다.
    const c = P.dir === 'affine' ? 1 - P.s * Math.sqrt(P.aniso) : 1 - Math.exp(-P.lam);
    // v 1.6.0: 굵기가 걸음 간격과 같아지는 반지름 r_m = r0 · wr^{1/(1−β)}(그 안쪽은 이웃이 겹쳐 흰 띠), 그 0.2배 안쪽은 비운다(법칙 10).
    const ce = P.cstep || c, b = Math.min(0.95, M.beta);
    // v 1.6.1: 겹침이 시작되는 반지름은 가장 가까운 이웃(격자 λ1) 기준이다. 바깥에서 크기 ÷ λ1 = q 이면 r_m = r0 · q^{1/(1−β)}.
    //   (1.6.0은 지름 방향 간격 기준이라 팔이 성긴 점 시드에서 q > 1 → 비우는 원이 화면보다 커져 그림이 사라졌다, DM 29)
    const q = P.pat.lam1 ? Math.min(0.95, (P.pat.kind === 'dotRow' ? 2 * P.pat.dotR : M.w) / (P.pat.lam1 * P.pat.r0)) : 0;
    const rm = P.pat.r0 ? P.pat.r0 * Math.pow(q || Math.min(0.95, P.wr || 0.3), 1 / (1 - b)) : M.w / c;
    const rho = Math.max(eps / ce, 0.2 * rm), mg = 0.05;
    const keep = (x, y) => x > -mg && x < F.W + mg && y > -mg && y < F.H + mg && Math.hypot(x - P.Pt[0], y - P.Pt[1]) > rho;
    let strokes = pat.strokes.map(L => L.slice()), dots = pat.dots.map(d => d.slice()), ext0 = 0;
    const copies = [];
    for (let k = 0; k < 900; k++) {
      let ext = 0, n = 0;
      for (const L of strokes) for (let i = 0; i < L.length; i += 2) { ext += Math.hypot(L[i] - P.Pt[0], L[i + 1] - P.Pt[1]); n++; }
      for (const d of dots) { ext += Math.hypot(d[0] - P.Pt[0], d[1] - P.Pt[1]); n++; }
      ext /= Math.max(1, n);
      if (ext < rho) break;
      if (!ext0) ext0 = ext;
      const runs = [], ds = [], bb = [Infinity, Infinity, -Infinity, -Infinity], grow = (x, y) => { if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y; };
      for (const L of strokes) { let cur = null; for (let i = 0; i < L.length; i += 2) { if (keep(L[i], L[i + 1])) { (cur || (cur = [])).push(L[i], L[i + 1]); grow(L[i], L[i + 1]); } else if (cur) { runs.push(Float32Array.from(cur)); cur = null; } } if (cur) runs.push(Float32Array.from(cur)); }
      for (const d of dots) if (keep(d[0], d[1])) { ds.push(d[0], d[1], d[2]); grow(d[0], d[1]); }
      if (runs.length || ds.length) copies.push({ ext, runs, dots: ds, bb });
      strokes = strokes.map(L => { const o = new Array(L.length); for (let i = 0; i < L.length; i += 2) { const q = T(L[i], L[i + 1]); o[i] = q[0]; o[i + 1] = q[1]; } return o; });
      dots = dots.map(d => { const q = T(d[0], d[1]); return [q[0], q[1], d[2]]; });
    }
    return (P._geo = { copies, rho, ext0 });
  }
  // 그리기: 굵기·점 크기는 복제 크기에 β로만 따른다. win(화면 단위 상자)을 주면 그 밖의 복제는 건너뛴다.
  function drawGeo(ctx, P, geo, alpha, beta, win, wmin) {
    const M = P.mood, pat = P.pat, { rho, ext0 } = geo;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const cp of geo.copies) {
      const sc = Math.pow(cp.ext / ext0, beta), fade = Math.min(1, Math.max(0, (cp.ext - rho) / rho)), lw = Math.max(M.w * sc, wmin || 0), rr = pat.dotR * sc;
      if (win) { const pad = Math.max(lw, rr); if (cp.bb[2] + pad < win[0] || cp.bb[0] - pad > win[2] || cp.bb[3] + pad < win[1] || cp.bb[1] - pad > win[3]) continue; }
      ctx.strokeStyle = ctx.fillStyle = `rgba(255,255,255,${alpha * fade})`;
      if (cp.runs.length) { ctx.lineWidth = lw; ctx.beginPath(); for (const L of cp.runs) { ctx.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]); if (L.length === 2) ctx.lineTo(L[0] + 1e-6, L[1]); } ctx.stroke(); }
      if (cp.dots.length) { ctx.beginPath(); const D = cp.dots; for (let i = 0; i < D.length; i += 3) { const r = rr * D[i + 2]; ctx.moveTo(D[i] + r, D[i + 1]); ctx.arc(D[i], D[i + 1], r, 0, TAU); } ctx.fill(); }
    }
    return geo.copies.length;
  }
  function drosteRender(img, Wp, Hp, px, P, M, F, alpha) {
    const data = img.data, pix = 1 / px, n = P.n, lp = P.lp, kap = P.m * lp / TAU, gA = TAU / n, mod = (u, m) => ((u % m) + m) % m;
    const kRef = 1 / 0.3;
    for (let j = 0, o = 0; j < Hp; j++) for (let i = 0; i < Wp; i++, o += 4) {
      const x = (i + 0.5) / px - P.Pt[0], y = (j + 0.5) / px - P.Pt[1], r = Math.hypot(x, y) + 1e-9, th = Math.atan2(y, x);
      const u = Math.log(r) + kap * th, vth = th;      // (ln r + κθ, θ): κ = m·lp/2π 이면 이음매 없이 감긴다
      const k = 1 / r;                                  // 화면 → (ln r, θ) 배율
      const grow = Math.pow(Math.max(k / kRef, 1e-6), 1 - P.beta);
      let e = 0, cellPx = Math.min(lp, gA) / k * px, wF = Math.min(lp, gA) * P.wr, wS = Math.min(0.004, wF / k * grow);
      const cov = d => { const v = wS / 2 + pix / 2 - d; return v <= 0 ? 0 : Math.min(v, wS, pix) / pix; };
      let mean;
      if (P.motif === 'rings') mean = wF * grow / lp; else if (P.motif === 'spokes') mean = wF * grow / gA; else if (P.motif === 'cross') mean = wF * grow * (1 / lp + 1 / gA); else mean = Math.PI * (P.wr * 0.8) ** 2 * grow;
      let v;
      if (cellPx < 1.5) v = alpha * mean;
      else {
        if (P.motif === 'rings' || P.motif === 'cross') { const a = mod(u, lp); e += cov(Math.min(a, lp - a) / k); }
        if (P.motif === 'spokes' || P.motif === 'cross') { const b = mod(vth, gA); e += cov(Math.min(b, gA - b) / k); }
        if (P.motif === 'dots') { const a = mod(u, lp), b = mod(vth + 0.5 * gA * Math.floor(u / lp), gA), d0 = Math.hypot(Math.min(a, lp - a), Math.min(b, gA - b)), rr = Math.min(lp, gA) * P.wr * 0.8 * Math.sqrt(grow); const vis = (rr - d0) / k + pix / 2; e = vis <= 0 ? 0 : Math.min(1, vis / pix); }
        const t = Math.min(1, (cellPx - 1.5) / 3.5); v = t * alpha * e + (1 - t) * alpha * mean;
      }
      if (r < P.rho0) v *= Math.max(0, (r / P.rho0));   // P 둘레는 비운다(법칙 10)
      const g = Math.min(255, Math.round(255 * v)); data[o] = data[o + 1] = data[o + 2] = g; data[o + 3] = 255;
    }
  }

  function drawCore(ctx, P, F, pxW, pxH, alpha, beta, wmin) {
    const px = C.begin(ctx, F, pxW, pxH), eps = 0.5 / Math.min(F.export[0] / F.W, F.export[1] / F.H); let st = {};
    if (P.dir === 'droste') {
      P.rho0 = 0.01 * Math.max(F.W, F.H);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const img = ctx.createImageData(pxW, pxH); drosteRender(img, pxW, pxH, px, P, P.mood, F, alpha); ctx.putImageData(img, 0, 0); ctx.restore();
    } else st.copies = drawGeo(ctx, P, buildGeo(P, F), alpha, beta, null, wmin);
    return { px, st };
  }
  // 재기 (v 1.4.0): 밝기는 내보내기 해상도에서 정해진다(굵기 0.001 = 3000px에서 3px, 320px에서 0.3px).
  //   1) 320px 시험 렌더로 잉크 분포 v를 얻는다(해상도와 상관없는 몫: 덮인 넓이).
  //   2) v에 비례해 뽑은 창 16개(96×96, 내보내기 해상도)를 그려 밝은(≥191)·순백(≥250) 몫을 잰다.
  //   3) 밝은 넓이 ≈ mean(v) × mean_k(창 k의 밝은 몫 ÷ 같은 자리의 v 평균). 창 자리는 시드로 고정한다.
  function measureFit(P, F) {
    const n = 320, Wp = Math.round(n * F.W / Math.max(F.W, F.H)), Hp = Math.round(n * F.H / Math.max(F.W, F.H)), WIN = 96, K = 16;
    const mk = (w, h) => { const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return cv.getContext('2d', { willReadFrequently: true }); };
    const ctx = mk(Wp, Hp), wctx = P.dir === 'droste' ? null : mk(WIN, WIN), ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), pxP = Math.min(Wp / F.W, Hp / F.H), side = WIN / ex;
    const count = d => { let b = 0, w = 0, k = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] >= 191) b++; if (d[i] >= 250) w++; if (d[i] >= 60) k++; } const n = d.length / 4; return [b / n, w / n, k / n]; };
    const fin = r => Object.assign(r, { share: r.ink > 0 ? r.bright / r.ink : 0 });
    return (alpha, beta, wmin) => {
      drawCore(ctx, P, F, Wp, Hp, alpha, beta, wmin); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const d = ctx.getImageData(0, 0, Wp, Hp).data;
      if (!wctx) { const [b, w, k] = count(d); return fin({ bright: b, solid: w, ink: k }); }
      const N = Wp * Hp, cdf = new Float64Array(N); let V = 0;
      for (let i = 0; i < N; i++) { V += d[i * 4] / 255; cdf[i] = V; }
      if (V <= 0) return fin({ bright: 0, solid: 0, ink: 0 });
      const R = C.rng('ivg2', 'DM', 'measure', P.seed), geo = buildGeo(P, F), hw = Math.max(1, Math.round(side * pxP / 2));
      let sb = 0, sw = 0, si = 0, used = 0;
      for (let k = 0; k < K; k++) {
        const u = R.f() * V; let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
        const pi = lo % Wp, pj = (lo / Wp) | 0, cx = (pi + 0.5) / pxP, cy = (pj + 0.5) / pxP, x0 = cx - side / 2, y0 = cy - side / 2;
        let pv = 0, pc = 0; for (let j = Math.max(0, pj - hw); j <= Math.min(Hp - 1, pj + hw); j++) for (let i = Math.max(0, pi - hw); i <= Math.min(Wp - 1, pi + hw); i++) { pv += d[(j * Wp + i) * 4] / 255; pc++; }
        pv /= Math.max(1, pc); if (pv < 1e-4) continue;
        wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.globalCompositeOperation = 'source-over'; wctx.fillStyle = '#000'; wctx.fillRect(0, 0, WIN, WIN);
        wctx.setTransform(ex, 0, 0, ex, -x0 * ex, -y0 * ex); wctx.globalCompositeOperation = 'lighter';
        drawGeo(wctx, P, geo, alpha, beta, [x0, y0, x0 + side, y0 + side], wmin);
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
    // 1) 겹침 먼저: 바깥 굵기는 그대로, P 쪽으로 굵기가 주는 빠르기 β만 낮춰(0.1까지) 그린 것의 SHARE 이상이 밝게.
    // 2) 못 미치면 불투명: 요소 불투명도를 0.92로, 선의 가장 가는 굵기를 WMIN_PX로 → 선 자체가 흰색에 가깝게.
    // 3) 화면 상한(밝음 12% · 순백 6%)을 넘으면 불투명도를 낮춘다.
    const m = measureFit(P, F), a0 = P.mood.alpha, b0 = P.mood.beta, ex = Math.min(F.export[0] / F.W, F.export[1] / F.H);
    const cap = t => t.solid <= SOLID && t.bright <= BRIGHT_MAX, good = t => cap(t) && t.share >= SHARE;
    let alpha = a0, beta = b0, wmin = 0, r = m(alpha, beta, 0), tries = 1, mode = 'overlap';
    if (!good(r)) {
      let lo = 0.1, hi = b0; const t = m(alpha, lo, 0); tries++;
      if (good(t)) { r = t; beta = lo; for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2, u = m(alpha, mid, 0); tries++; if (good(u)) { lo = mid; r = u; beta = mid; } else hi = mid; } } // 되도록 큰 β(덜 바뀐 쪽)
      else mode = 'opaque';
    }
    if (mode === 'opaque') {
      beta = b0; wmin = WMIN_PX / ex; let t = m(0.92, beta, wmin); tries++;
      if (cap(t)) { alpha = 0.92; r = t; }
      else { let lo = 0.08, hi = 0.92; r = m(lo, beta, wmin); tries++; for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2, u = m(mid, beta, wmin); tries++; if (cap(u)) { lo = mid; r = u; } else hi = mid; } alpha = lo; }
    } else if (!cap(r)) { let lo = 0.08, hi = alpha; for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2, u = m(mid, beta, 0); tries++; if (cap(u)) { lo = mid; r = u; } else hi = mid; } alpha = lo; }
    P.fit = { mode, alpha: +alpha.toFixed(3), alpha0: +a0.toFixed(3), beta0: +b0.toFixed(3), beta: +beta.toFixed(3), wminPx: wmin ? WMIN_PX : 0, bright: +r.bright.toFixed(3), solid: +r.solid.toFixed(3), ink: +r.ink.toFixed(3), share: +r.share.toFixed(2), tries };
    return P.fit;
  }
  function render(ctx, P, F, pxW, pxH) {
    const t0 = performance.now(), f = fit(P, F);
    const { px, st } = drawCore(ctx, P, F, pxW, pxH, f.alpha, f.beta, f.wminPx ? f.wminPx / Math.min(F.export[0] / F.W, F.export[1] / F.H) : 0);
    ctx.setTransform(px, 0, 0, px, 0, 0); C.light(ctx, F, P.mood.light); C.glow(ctx, F, P.mood.light);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    st.ms = Math.round(performance.now() - t0); return st;
  }
  function describe(P) {
    const f = P.fit ? `${({ overlap: '겹침', opaque: '불투명' })[P.fit.mode]} β${P.fit.beta} a${P.fit.alpha} 밝은몫${P.fit.share}` : '';
    if (P.dir === 'affine') return `${f} · ${KO.affine} · ${P.s.toFixed(3)}×, ${Math.round(P.th * 180 / Math.PI)}°${P.aniso < 1 ? ', 찌그러짐 ' + P.aniso.toFixed(2) : ''} · ${SEED_KO[P.pat.kind]}`;
    if (P.dir === 'flow') return `${f} · ${KO.flow} · 소용돌이 ${P.vort.length} · ${SEED_KO[P.pat.kind]}`;
    return `${f} · ${KO.droste} · ${({ rings: '고리', spokes: '살', dots: '점', cross: '격자' })[P.motif]} · 감김 ${P.m} · ${P.n}갈래`;
  }
  G.IVG2.DM = { VERSION, DIRS, LIVE, KO, id, params, render, describe, fit };
})(typeof window !== 'undefined' ? window : globalThis);
