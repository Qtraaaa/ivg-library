/* Effect Library v 0.1.0 (가안) — 문법별 조절 손잡이.
 * 문법 파일(lib/ivg2-*.js)은 고치지 않는다. 여기서는 params()가 낸 P를 받아 값을 바꾸고, 그 값에 딸린 값만 다시 셈한다.
 * 바꾼 뒤에는 기하 · 밝기 맞춤 캐시(P._geo, P.fit)를 지워 문법 파일의 맞춤 규칙이 다시 돈다(ED는 params 안에서 맞춤이 끝나므로 굵기 지수 β를 직접 연다).
 * 손잡이: { key, label, type: 'range' | 'select' | 'check', min, max, step, options, get(P), set(P, v, F) }
 */
(function (G) {
  'use strict';
  const C = G.IVG2, D2R = Math.PI / 180;
  // 빛(광원) 손잡이는 열지 않는다. 빛은 그림의 꾸밈이고 문법이 아니다(사용자 261216 "빛 요소는 전부 제외"). 문법 파일의 빛 값은 시드대로 그대로 쓴다.

  const GRAM = {
    ED: {
      lib: () => C.ED3, dirs: ['mirror'], name: 'Edge Dissolution', ko: '경계의 흐려짐', fmt: '거울 되비침',
      rule: '기본 조각 안의 패턴을 거울이 끝없이 되비춘다. 되비친 조각은 극한으로 갈수록 작아진다.',
      refit: false,
      ctrls(P) {
        const out = [
          { key: 'motif', label: '패턴', type: 'select', options: [['edge', '거울 변'], ['hatch', '빗금'], ['ring', '고리'], ['dot', '점']], get: P => P.motif, set: (P, v) => { P.motif = v; } },
          { key: 'beta', label: '굵기 지수 β (낮을수록 겹침)', type: 'range', min: 0.3, max: 1, step: 0.01, get: P => P.beta, set: (P, v) => { P.beta = v; } },
          { key: 'wr', label: '굵기 ÷ 간격', type: 'range', min: 0.05, max: 0.8, step: 0.01, get: P => P.wr, set: (P, v) => { P.wr = v; } },
          { key: 'gam', label: '빗금 각도', type: 'range', min: 0, max: 180, step: 1, get: P => P.gam / D2R, set: (P, v) => { P.gam = v * D2R; } },
          { key: 'rings', label: '고리 수', type: 'range', min: 2, max: 40, step: 1, get: P => P.rings, set: (P, v) => { P.rings = v; } },
        ];
        if (P.arr === 'tri') out.unshift({ key: 'pq', label: '쌍곡 삼각 {p, q}', type: 'select', options: [[3, 7], [3, 8], [4, 5], [4, 6], [5, 4], [5, 5], [6, 4], [7, 3], [8, 3], [4, 8], [6, 6]].map(a => [a.join(','), `{${a[0]}, ${a[1]}}`]),
          get: P => P.p + ',' + P.q, set: (P, v) => { const [p, q] = String(v).split(',').map(Number), k = P.g / C.ED3.hyperSetup(P.p, P.q).cell; P.p = p; P.q = q; P.g = C.ED3.hyperSetup(p, q).cell * k; } });
        return out;
      },
    },
    DM: {
      lib: () => C.DM, dirs: ['affine', 'flow'], name: 'Directed Movement', ko: '중심과 방향성', fmt: '한 점으로',
      rule: '씨앗 패턴 전체를 한 변환 또는 우물 하나인 흐름으로 거듭 옮겨 한 점으로 모은다.',
      refit: true,
      ctrls(P) {
        const out = P.dir === 'affine' ? [
          { key: 's', label: '한 번에 줄어드는 비', type: 'range', min: 0.85, max: 0.99, step: 0.001, get: P => P.s, set: (P, v) => { P.s = v; } },
          { key: 'th', label: '한 번에 도는 각', type: 'range', min: -30, max: 30, step: 0.1, get: P => P.th / D2R, set: (P, v) => { P.th = v * D2R; } },
          { key: 'an', label: '찌그러짐', type: 'range', min: 0.85, max: 1, step: 0.001, get: P => P.aniso, set: (P, v) => { P.aniso = v; } },
        ] : [
          { key: 'lam', label: '우물 세기', type: 'range', min: 0.02, max: 0.2, step: 0.001, get: P => P.lam, set: (P, v) => { P.lam = v; } },
          { key: 'om', label: '돌림', type: 'range', min: -0.4, max: 0.4, step: 0.005, get: P => P.om, set: (P, v) => { P.om = v; } },
          { key: 'vs', label: '소용돌이 세기 배수', type: 'range', min: 0, max: 2.5, step: 0.01, get: P => P._vs ?? 1, set: (P, v) => { if (!P._va) P._va = P.vort.map(o => o.a); P.vort.forEach((o, i) => { o.a = P._va[i] * v; }); P._vs = v; } },
        ];
        return out;
      },
    },
    SS: {
      lib: () => C.SS, dirs: ['ifs', 'doyle'], name: 'Scale Shift', ko: '축소와 확대', fmt: '자릿수의 사다리',
      rule: '같은 꼴이 같은 비율로 작아지며 되풀이된다(가지, 맞닿은 원). 굵기는 크기에 비례하고, 가장 큰 것은 화면을 넘고 가장 작은 것은 해상도 아래에서 멈춘다.',
      refit: true,
      ctrls(P) {
        const wr = { key: 'wr', label: '굵기 ÷ 선 길이', type: 'range', min: 0.002, max: 0.08, step: 0.0005, get: P => P.wr, set: (P, v) => { P.wr = v; } };
        const out = P.dir === 'ifs' ? [
          { key: 'D', label: '차원 (가지가 평면을 채우는 정도)', type: 'range', min: 1.05, max: 1.95, step: 0.01, get: P => P.D,
            set: (P, v) => { const k = Math.pow(P.n, -1 / v) / Math.pow(P.n, -1 / P.D); for (const m of P.maps) { m.A = [m.A[0] * k, m.A[1] * k]; const s = Math.hypot(m.A[0], m.A[1]); if (s > 0.96) m.A = [m.A[0] * 0.96 / s, m.A[1] * 0.96 / s]; } P.D = v; rb(P); } },
          { key: 'bend', label: '휨', type: 'range', min: -0.5, max: 0.5, step: 0.01, get: P => P.bend, set: (P, v) => { P.bend = v; rb(P); } },
          wr,
        ] : [
          { key: 'p', label: '나선 갈래 p', type: 'range', min: 1, max: 6, step: 1, get: P => P.p, set: (P, v) => { P.p = v; doyle(P); } },
          { key: 'q', label: '나선 갈래 q', type: 'range', min: 3, max: 24, step: 1, get: P => P.q, set: (P, v) => { P.q = v; doyle(P); } },
          { key: 'fam', label: '그리는 것', type: 'select', options: [['disk', '맞닿은 원'], ['uv', '두 줄'], ['u', 'u 줄'], ['v', 'v 줄']], get: P => P.fam, set: (P, v) => { P.fam = v; doyle(P); } },
          ...(P.fam === 'disk' ? [{ key: 'g', label: '원 크기 배율 (1 = 맞닿음)', type: 'range', min: 1, max: 1.3, step: 0.01, get: P => P.g, set: (P, v) => { P.g = Math.min(v, 0.55 / P.kr); } }] : []),
          wr,
        ];
        return out;
      },
    },
    UM: {
      lib: () => C.UM, dirs: ['orbit', 'fan'], name: 'Uncertainty Margin', ko: '불확실성의 여백', fmt: '닿지 못한 자리',
      rule: '조금 줄이고 조금 돌리는 같은 변환을 수십–수백 번 되풀이한다. 여백은 지운 자리가 아니라 되풀이가 끝내 닿지 못한 자리다.',
      refit: true,
      ctrls(P) {
        const reshape = P => { P.shape = C.UM.roughShape(C.rng('ivg2', 'UM', 'v1.0', 'shape', P.seed), P.K, P.amp, P.smooth, P.tw || 0); };
        const lw = { key: 'lw', label: '선 굵기', type: 'range', min: 0.0003, max: 0.004, step: 0.0001, get: P => P.lw, set: (P, v) => { P.lw = v; } };
        return P.dir === 'orbit' ? [
          { key: 's', label: '한 번에 줄어드는 비 (1 = 돌기만)', type: 'range', min: 0.95, max: 1, step: 0.001, get: P => P.s, set: (P, v) => { P.s = v; } },
          { key: 'th', label: '한 번에 도는 각', type: 'range', min: -8, max: 8, step: 0.05, get: P => P.th / D2R, set: (P, v) => { P.th = v * D2R; } },
          { key: 'N', label: '되풀이 수', type: 'range', min: 10, max: 600, step: 1, get: P => P.N, set: (P, v) => { P.N = v; } },
          { key: 'mv', label: '한 번에 옮기는 거리 (꼴 반지름 대비)', type: 'range', min: 0, max: 0.12, step: 0.001, get: P => P.mv, set: (P, v) => { P.mv = v; } },
          { key: 'amp', label: '거칠기', type: 'range', min: 0, max: 0.45, step: 0.001, get: P => P.amp, set: (P, v) => { P.amp = v; reshape(P); } },
          { key: 'smooth', label: '부드러운 거칠기', type: 'check', get: P => !!P.smooth, set: (P, v) => { P.smooth = !!v; reshape(P); } },
          { key: 'tw', label: '비틀기', type: 'range', min: -0.6, max: 0.6, step: 0.01, get: P => P.tw || 0, set: (P, v) => { P.tw = v; reshape(P); } },
          lw,
        ] : [
          { key: 's1', label: '사슬이 줄어드는 비', type: 'range', min: 0.8, max: 0.97, step: 0.001, get: P => P.s1, set: (P, v) => { P.s1 = v; } },
          { key: 'q', label: '빈 원의 크기 (사슬 길이 대비)', type: 'range', min: 0, max: 0.7, step: 0.01, get: P => P.q, set: (P, v) => { P.q = v; } },
          { key: 'psi', label: '사슬이 감기는 각', type: 'range', min: -10, max: 10, step: 0.1, get: P => P.psi / D2R, set: (P, v) => { P.psi = v * D2R; } },
          { key: 'kap', label: '이웃 사슬 간격 (1 = 맞닿음)', type: 'range', min: 0.4, max: 2.5, step: 0.01, get: P => P.kap, set: (P, v) => { P.kap = v; } },
          { key: 'arc', label: '돌림 전체 각 (360 = 한 바퀴)', type: 'range', min: 60, max: 360, step: 1, get: P => P.arc / D2R, set: (P, v) => { P.arc = v * D2R; } },
          { key: 'gam', label: '이웃 꼴 간격 (1 = 맞닿음)', type: 'range', min: 0.5, max: 1.2, step: 0.01, get: P => P.gam, set: (P, v) => { P.gam = v; } },
          { key: 'k', label: '꼭짓점 수', type: 'range', min: 3, max: 10, step: 1, get: P => P.k, set: (P, v) => { P.k = v; } },
          { key: 'rho', label: '안쪽 비', type: 'range', min: 0.2, max: 0.9, step: 0.01, get: P => P.rho, set: (P, v) => { P.rho = v; } },
        ];
      },
    },
    IT: {
      lib: () => C.IT, dirs: ['smooth', 'derham'], name: 'Iteration & Transformation', ko: '반복과 변형', fmt: '느려지는 변주',
      rule: '앞의 되풀이에 같은 연산을 한 번 더 해 다음 것을 만든다. 이웃의 차이는 등비로 줄고 0에 닿지 않는다.',
      refit: true,
      ctrls(P) {
        const out = P.dir === 'smooth' ? [
          { key: 'd', label: '차이가 줄어드는 비 d', type: 'range', min: 0.8, max: 0.99, step: 0.001, get: P => P.d, set: (P, v) => { P.d = v; } },
          { key: 'K', label: '되풀이 수', type: 'range', min: 20, max: 220, step: 1, get: P => P.K, set: (P, v) => { const k0 = P.K; if (P.closed) { P.gap = P.gap * k0 / v; P.q = Math.pow(P.q, k0 / v); } else P.gap = P.gap * k0 / v; P.K = v; } },
          { key: 'amp', label: '첫 거칠기 (간격의 배수)', type: 'range', min: 0, max: 3, step: 0.01, get: P => P._amp ?? 1, set: (P, v) => { if (P._amp0 === undefined) P._amp0 = P.ampG; P.ampG = P._amp0 * v; P._amp = v; } },
          { key: 'sig', label: '첫 흔들림', type: 'range', min: 0, max: 0.03, step: 0.0005, get: P => P.sig0, set: (P, v) => { P.sig0 = v; } },
          { key: 'flip', label: '거친 쪽 뒤집기', type: 'check', get: P => !!P.flip, set: (P, v) => { P.flip = !!v; } },
        ] : [
          { key: 'd', label: '차이가 줄어드는 비 d', type: 'range', min: 0.8, max: 0.99, step: 0.001, get: P => P.d, set: (P, v) => { P.d = v; } },
          { key: 'rows', label: '줄 수', type: 'range', min: 10, max: 140, step: 1, get: P => P.rows, set: (P, v) => { P.gap = P.gap * P.rows / v; P.rows = v; } },
          { key: 'segs', label: '한 줄의 조각 수', type: 'range', min: 1, max: 8, step: 1, get: P => P.segs, set: (P, v) => { P.segs = v; } },
          { key: 'a0x', label: '시작 a 실수부', type: 'range', min: 0.15, max: 0.85, step: 0.005, get: P => P.a0[0], set: (P, v) => { P.a0 = [v, P.a0[1]]; } },
          { key: 'a0y', label: '시작 a 허수부', type: 'range', min: -0.7, max: 0.7, step: 0.005, get: P => P.a0[1], set: (P, v) => { P.a0 = [P.a0[0], v]; } },
          { key: 'aix', label: '끝 a 실수부', type: 'range', min: 0.15, max: 0.85, step: 0.005, get: P => P.ainf[0], set: (P, v) => { P.ainf = [v, P.ainf[1]]; } },
          { key: 'aiy', label: '끝 a 허수부', type: 'range', min: -0.7, max: 0.7, step: 0.005, get: P => P.ainf[1], set: (P, v) => { P.ainf = [P.ainf[0], v]; } },
          { key: 'conj', label: '단계마다 뒤집기', type: 'check', get: P => !!P.conj, set: (P, v) => { P.conj = !!v; } },
        ];
        return out;
      },
    },
  };
  function rb(P) { let R = 0.1; for (const m of P.maps) { const s = Math.hypot(m.A[0], m.A[1]); R = Math.max(R, Math.hypot(m.B[0], m.B[1]) * (1 + Math.abs(P.bend)) / (1 - s)); } P.Rb = R; }
  // v 0.2.5 (SS 1.7.0): 원(disk)이면 p · q가 바뀔 때 맞닿는 격자를 다시 푼다. 풀이가 없으면 두 줄로 돌아간다.
  function doyle(P) {
    if (P.fam === 'disk') { const s = C.SS.doyleSolve(P.p, P.q, P.mode || 0) || C.SS.doyleSolve(P.p, P.q, 1 - (P.mode || 0));
      if (s) { P.u = [s.x, s.y]; P.kr = s.k; P.g = Math.min(P.g || 1, 0.55 / s.k); } else P.fam = 'uv'; }
    const lu = P.u[0], tu = P.u[1]; P.v = [-P.p * lu / P.q, (Math.PI * 2 - P.p * tu) / P.q]; const n = w => Math.hypot(w[0], w[1]); P.d = Math.min(n(P.u), n(P.v), n([P.u[0] - P.v[0], P.u[1] - P.v[1]]), n([P.u[0] + P.v[0], P.u[1] + P.v[1]])); }

  // P를 만들고 덮어쓰기(ov)를 건다. 바꾼 값이 있으면 캐시를 지워 맞춤이 다시 돈다.
  function make(g, dir, seed, F, ov) {
    const S = GRAM[g], L = S.lib(), P = L.params(seed, dir, F), cs = S.ctrls(P);
    let changed = false;
    for (const c of cs) if (ov && ov[c.key] !== undefined && ov[c.key] !== null) { c.set(P, ov[c.key], F); changed = true; }
    if (changed && S.refit) { delete P._geo; delete P.fit; }
    const ctrls = S.ctrls(P).map(c => ({ key: c.key, label: c.label, type: c.type, min: c.min, max: c.max, step: c.step, options: c.options, value: c.get(P) }));
    return { P, L, ctrls };
  }
  G.IVG2LIB = { GRAM, make, VERSION: '0.3.0' };
})(typeof window !== 'undefined' ? window : globalThis);
