/* infinite visual grammar manual · 2판 UM 불확실성의 여백 v 1.4.0 (가안, 261217 — 배치 규칙 안B 사용자 선택)
 * UM 뜻(1판 p.50): "무한은 모든 것을 채우는 것이 아니라, 남겨진 여백 속에서 더 강하게 느껴진다. 여백은 시각적 '미완성'을 만들고 …"
 *   기법(p.50): 열린 구조, 미완의 공간, 흐릿한 영역, 비대칭적 배치. 보드: "규칙이 있지만 완전히 드러나지 않은 상태".
 *   법칙 5(정적인 무한: 변화는 minimal, "멈출 듯 계속되는" 구조) · 법칙 7(내면 끌림: 중심 방향으로 미세하게 기울어짐) — 원문구조.md 4-2.
 * 1판 캡션(원문구조.md, 포스터 이미지): 세 장 모두 '거의 같은' 닮음 변환을 수십–수백 번 되풀이한다.
 *   UM01 Scale 99% · Move 10/5.5mm · Rotate 3° · Copies 300 · Roughen 0.5mm 50/in Corner
 *   UM02 Scale 90% (사슬) → Rotate 9° · Copies 40
 *   UM03 Rotate 2° · Copies 89 · Roughen 55mm 3/in Smooth · Wrinkle/Twirl 10%
 * 2판 규칙: 여백은 지우거나 가린 자리가 아니다. 되풀이(닮음 변환 T의 거듭)가 닿지 못한 자리다.
 *   - 줄어드는 되풀이는 고정점에 닿기 전에 해상도 아래로 사라진다(법칙 10 "끝은 절대 완전히 그리지 않는다").
 *   - 돌기만 하는 되풀이는 처음 꼴이 감싸지 않은 안쪽을 끝내 지나지 않는다.
 *   여백의 크기와 자리는 고정점 · 처음 꼴 · 배율에서 나오고, 1판 실측(빈 칸 몫 0.38–0.54, 아래)에 맞는 배치를 후보 중에서 고른다.
 * 1판 실측(본문_UM0n.jpg, 제목 · 캡션 칸 뺌, 16×22 칸, 칸 안 잉크(≥60) 2% 미만 = 빈 칸):
 *   UM01 밝음 .004 순백 .000 잉크 .128 빈 칸 .49 · UM02 .007 .000 .116 .54 · UM03 .029 .002 .233 .38
 * 방향 둘:
 *   orbit : 되풀이 궤도 — 거칠게 한 닫힌 꼴 하나를 1판 Transform 그대로(꼴 중심 기준 s배 · θ 돌림 + 이동 m) N번. 고정점 c는 이동에서 나온다. s < 1이면 고정점으로 말려 들어가는 그물(UM01 꼴; 이웃 사본의 지름 방향 간격이 선 굵기 1.2배 아래면 멈춰 고정점 둘레는 비운다),
 *           s = 1이면 고리 띠와 그 안의 빈 원(UM03 꼴). N은 s에서 나온다: s^N이 0.03–0.08이 되는 수(s = 0.99면 약 300, 1판과 같음).
 *   fan   : 두 겹 사슬 — 한 꼴을 수렴점 쪽으로 s₁배씩 줄이며(ψ만큼 감기며) 맞닿게 이은 사슬(첫 변환)을 축 둘레로 φ씩 돌려 겹친다(둘째 변환).
 *           사슬은 화면 가장자리의 큰 꼴에서 시작해 축 둘레 원 위의 수렴점으로 작아지며 사라진다 → 원 안쪽이 빈다(UM02 꼴: 큰 별은 가장자리, 끝은 가늘어지며 가운데가 빔).
 *           돌림이 한 바퀴를 다 돌지 않으면(φ × Copies < 360°) 빈 자리가 화면 가장자리로 열린다. 꼴 사이 검은 다각형은 맞닿음에서 나온다.
 *           (v 1.0.0은 사슬이 축에서 멀어지며 작아지는 반대 방향이었다 — 1판과 크기 순서가 거꾸로, 시드끼리 비슷한 부채꼴만 나옴. v 1.1.0에서 고침.)
 */
(function (G) {
  'use strict';
  const C = G.IVG2;
  const VERSION = '1.4.0';
  const DIRS = ['orbit', 'fan'];
  const LIVE = ['orbit', 'fan'];
  const KO = { orbit: '되풀이 궤도', fan: '두 겹 사슬' };
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const id = s => '2UM-' + String(s).padStart(6, '0');
  const BRIGHT_MAX = 0.12, SOLID = 0.06, STOP_PX = 1.5, GX = 16, GY = 9;

  function mood(seed, dir) {
    const M = C.rng('ivg2', 'UM', 'v1.0', 'mood', seed, dir);
    return { light: { x: M.range(-0.15, 1.15), y: M.range(-0.2, 0.75), reach: M.range(0.5, 0.95), floor: M.int(150, 215), glow: M.int(35, 80) } };
  }

  // 처음 꼴: 반지름 1인 원 위 닻점 K개를 흔든 것(Roughen: 크기 amp = 꼴 반지름 대비 흔들림, 세밀도 K = 한 바퀴 닻점 수).
  //   smooth면 닻점을 지나는 부드러운 닫힌 곡선, 아니면 꺾은선. tw: 비틀기(UM03 Twirl) — 중심에 가까운 점일수록 더 돈다(가안: 1판 Twirl 10%와의 정확한 대응은 확인 못 함).
  function roughShape(R, K, amp, smooth, tw = 0) {
    const A = []; for (let j = 0; j < K; j++) { const t = TAU * j / K; let x = Math.cos(t) + amp * R.normal() * 0.6, y = Math.sin(t) + amp * R.normal() * 0.6;
      if (tw) { const a = tw * Math.max(0, 1.6 - Math.hypot(x, y)), ca = Math.cos(a), sa = Math.sin(a); [x, y] = [ca * x - sa * y, sa * x + ca * y]; }
      A.push([x, y]); }
    const out = [];
    if (!smooth) { for (const a of A) out.push(a[0], a[1]); out.push(A[0][0], A[0][1]); return { pts: out, anchors: A }; }
    const S = Math.max(4, Math.ceil(480 / K));
    for (let j = 0; j < K; j++) {
      const p0 = A[(j - 1 + K) % K], p1 = A[j], p2 = A[(j + 1) % K], p3 = A[(j + 2) % K];
      for (let i = 0; i < S; i++) { const t = i / S, t2 = t * t, t3 = t2 * t;
        out.push(0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)); }
    }
    out.push(out[0], out[1]); return { pts: out, anchors: A };
  }
  // 별 꼴(fan): 꼭짓점 k개, 안쪽 비 ρ. 반지름 1.
  function starShape(k, rho) { const out = []; for (let i = 0; i < 2 * k; i++) { const t = Math.PI * i / k, r = i % 2 ? rho : 1; out.push(Math.cos(t) * r, Math.sin(t) * r); } return out; }

  function params(seed, dir, F) {
    if (dir === 'mix') dir = C.rng('ivg2', 'UM', 'v1.0', 'dir', seed).chance(0.55) ? 'orbit' : 'fan';
    const R = C.rng('ivg2', 'UM', 'v1.0', dir, seed), P = { seed, dir, version: VERSION }, Lg = Math.max(F.W, F.H);
    P.target = R.range(0.38, 0.54);       // 빈 칸 몫 목표(1판 실측 범위)
    if (dir === 'orbit') {
      P.s = R.chance(0.4) ? 1 : R.range(0.985, 0.996);
      P.th = (R.chance(0.5) ? 1 : -1) * R.range(1.5, 4) * D2R;
      P.N = P.s < 1 ? Math.min(520, Math.round(Math.log(R.range(0.03, 0.08)) / Math.log(P.s))) : Math.round(R.range(150, 330) * D2R / Math.abs(P.th));
      // 거칠기(Roughen): 1판 캡션 두 갈래를 꼴 반지름 대비로 옮긴다. 꼴 지름은 캡션에 없어 UM03 Twirl 너비 320mm(반지름 160mm)를 기준으로 삼았다(가안).
      //   크고 부드럽게(UM03 55mm · 3/in Smooth): 크기 55/160 ≈ 0.34 → amp 0.18–0.38. 세밀도는 캡션대로면 한 바퀴 2π·160mm ≈ 39.6in × 3 ≈ 119점이지만,
      //     그렇게 하면 선이 잘게 꼬인 밧줄이 된다(시험 v1.2 UM 26 · 28 · 36). 1판 포스터(최종 결과물)의 선은 크게 휘는 긴 호 → 포스터를 따라 K 8–20.
      //   잘고 모나게(UM01 0.5mm · 50/in Corner): 크기 ≈ 0.003, 50/in는 한 바퀴 2000점 남짓이지만 화면에서 구별되지 않아 K 120–360으로 줄였다.
      //   v 1.1.0까지는 부드러운 쪽이 닻점 4–9개 · 진폭 0.06–0.2라 고리 띠가 좁게 하얗게 뭉쳤다(시트 UM 13 · 25 · 30 · 35).
      // 돌기만 할 때(s = 1)는 늘 크게 흔든 꼴: 거의 둥근 꼴을 제자리에서 돌리면 사본이 모두 겹쳐 원 하나만 남는다(시험 v1.2 UM 5 · 19 · 29). UM03도 이 짝이다.
      P.smooth = P.s === 1 ? true : R.chance(0.35);
      P.K = P.smooth ? R.int(8, 20) : R.int(120, 360); P.amp = P.smooth ? R.range(0.18, 0.38) : R.range(0.002, 0.008);
      P.tw = P.smooth ? (R.chance(0.5) ? 1 : -1) * R.range(0.1, 0.4) : 0;
      P.shape = roughShape(C.rng('ivg2', 'UM', 'v1.0', 'shape', seed), P.K, P.amp, P.smooth, P.tw);
      // 이동(Move): 1판 Transform은 매번 '꼴 중심 기준 s배 · θ 돌림 + 이동 m'이다. 고정점은 따로 정하지 않고 여기서 나온다: c = b + m / (1 − s·e^{iθ}).
      //   UM01(99% · 3° · |m| = 11.4mm): |1 − 0.99e^{i3°}| ≈ 0.053 → 고정점이 꼴 중심에서 약 215mm, 꼴 반지름과 거의 같다 → 고정점이 꼴 둘레 가까이(초승달처럼 한쪽이 겹침).
      //   UM03(2°, 이동 없음): 고정점 = 꼴 중심 → 안쪽 빈 원.
      P.mv = P.s < 1 ? R.range(0, 0.06) : (R.chance(0.3) ? R.range(0.004, 0.02) : 0);
      P.lw = R.range(0.0007, 0.0016);
      P.dots = R.chance(0.45) ? { pd: R.range(0.004, 0.02), dr: R.range(2, 3.5) } : null;
      // 배치 후보: 처음 꼴의 중심 b, 반지름 r0, 이동 방향 α. (v 1.0.0은 고정점과 거리 d를 따로 뽑고 d ≈ 1을 뺐다 — 뭉침은 이제 간격 멈춤이 막는다.)
      //   b는 화면 밖에도 둔다(1판 UM01은 꼴 중심이 화면 오른쪽 끝) — 화면 안에만 두면 큰 꼴이 화면을 다 덮는 시드가 생긴다(시험 v1.2 UM 12, 빈 칸 6%).
      //   v 1.4.0(안B, 사용자 261217 "안B로 바꾸기"): 후보는 처음 꼴의 중심 b가 아니라 고정점 c(되풀이가 끝내 닿지 못하는 점)를 화면 안쪽 10–90%에 둔다. b는 거기서 거꾸로 나온다: b = c − m / (1 − s·e^{iθ}).
      //     1.3.0은 b를 뽑고 c가 따라 나와, 이동이 큰 시드(UM 25 · 32)는 16 후보 거의 모두 c가 화면 밖 → 큰 그물의 바깥 호 몇 줄만 남았다. 1판 UM01 · 02 · 03 모두 이 점이 화면 안.
      P.views = []; for (let i = 0; i < 16; i++) P.views.push({ cv: [R.range(0.1, 0.9) * F.W, R.range(0.1, 0.9) * F.H], r0: R.range(0.15, 0.85) * Lg, al: R.f() * TAU });   // r0 아래 끝 0.15: 고정점이 꼴에서 멀면(이동이 크고 s·θ가 작으면) 궤도가 크게 휩쓸어 화면을 다 덮는다(시험 UM 41)
    } else {
      // 첫 변환(사슬): z ↦ L + s₁·e^{iψ}(z − L). 마디는 수렴점 L로 줄며 다가가고, 이웃 마디와 맞닿는 크기를 가진다(간격 γ) → 끝은 해상도 아래로 사라진다.
      //   L은 축 p에서 q·D₀ 떨어진 점(사슬마다 돌림과 함께 돈다). 그래서 사슬들의 끝이 반지름 q·D₀인 원 둘레에 모이고, 그 안쪽은 끝내 닿지 않는다.
      //   ψ = 0이면 곧은 사슬(UM02), ψ ≠ 0이면 감기는 사슬.
      P.s1 = R.range(0.84, 0.92); P.gam = R.range(0.85, 1.0);   // 사슬 안 별은 맞닿을 듯 따로(1판 UM02: 작은 별까지 하나하나 보인다)
      //   v1.1–1.2.1은 γ 0.5–0.95로 사슬 안에서 겹치게 해 가장자리 격자를 만들었다 → 작은 별이 붙어 톱날 띠가 됐다(정사각 시트 2 · 6 · 9 · 11 · 18 · 23).
      P.psi = R.chance(0.5) ? 0 : (R.chance(0.5) ? 1 : -1) * R.range(1.5, 6) * D2R;
      P.q = R.range(0.2, 0.5);
      // 둘째 변환(돌림): 사슬을 축 p 둘레로 φ씩, 모두 φ × Copies만큼. 1판 9° × 40 = 360°. 한 바퀴를 다 돌지 않으면 열린 구조(기법 p.50)가 된다.
      //   φ는 따로 뽑지 않고 별 크기에서 나온다: 사슬 첫 마디에서 이웃 사슬 사이 = 별 지름 × κ(κ < 1이면 겹침, 시드는 1–2.2: 0.6–1.2는 사슬이 너무 촘촘해 망점 무늬로 읽혔다). 축에서 멀수록 큰 별이 겹쳐 격자(검은 다각형)가 되고,
      //   안쪽으로 갈수록 별이 수렴점 쪽으로 작아져 사슬 사이가 저절로 벌어진다(1판 UM02: 아래 왼쪽은 겹친 격자, 가운데 쪽은 떨어진 사슬).
      P.kap = R.range(1.0, 2.2); P.arc = R.chance(0.45) ? 360 * D2R : R.range(200, 320) * D2R;
      P.k = R.int(4, 8); P.rho = R.range(0.3, 0.55); P.spin = R.chance(0.5) ? 0 : Math.PI / P.k;
      P.fa = R.range(0.55, 0.85);
      // 배치 후보: 축 p(화면 안 · 가장자리 근처), 사슬 첫 마디까지 거리 D₀(대개 화면 밖에서 시작), 돌림 시작 각 a₀
      P.views = []; for (let i = 0; i < 12; i++) P.views.push({ p: [R.range(0.05, 0.95) * F.W, R.range(0.05, 0.95) * F.H], D0: R.range(0.6, 1.5) * Lg, a0: R.f() * TAU });
    }
    P.view = 0; Object.assign(P, P.views[0]);
    P.mood = mood(seed, dir);
    return P;
  }

  // ---------- 기하 ----------
  function buildGeo(P, F, lite) {
    if (P._geo && !lite) return P._geo;
    const ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), stop = STOP_PX / ex, mg = 0.02, lines = [], fills = [], dots = [];
    const offs = (bb, pad) => bb[2] + pad < -mg || bb[0] - pad > F.W + mg || bb[3] + pad < -mg || bb[1] - pad > F.H + mg;
    if (P.dir === 'orbit') {
      { const mx = P.mv * P.r0 * Math.cos(P.al), my = P.mv * P.r0 * Math.sin(P.al), ux = 1 - P.s * Math.cos(P.th), uy = -P.s * Math.sin(P.th), q = ux * ux + uy * uy,
          dx = q > 1e-12 ? (mx * ux + my * uy) / q : 0, dy = q > 1e-12 ? (my * ux - mx * uy) / q : 0;
        // 고정점 c가 먼저: 손잡이(s · θ · 이동)를 바꿔도 눈은 제자리에 있고 처음 꼴이 옮겨 간다.
        P.c = P.cv.slice(); P.b = [P.c[0] - dx, P.c[1] - dy]; }
      const sp = P.shape.pts, A = P.shape.anchors, b = P.b;
      const step = 1, pstep = lite ? 4 : 1,   /* 어림(lite)은 점만 솎는다. 사본을 건너뛰면(v1.2 시험: 3개 중 1개) 큰 그물에서 빈 칸이 크게 어긋났다(0.41 ↔ 실제 0.00, UM 25). */ H = C.rng('ivg2', 'UM', 'dots', P.seed), gapK = 1 - P.s,
        // 고정점에서 ρ 떨어진 점은 변환 한 번에 ρ·|1 − s·e^{iθ}|만큼 옮겨진다 = 그 자리에서 이웃 사본 사이 간격 σ.
        //   σ가 선 굵기에 가까워질수록 선을 옅게 하고(흐릿한 영역, 기법 p.50), 선 굵기 1.2배 아래면 긋지 않는다(법칙 10).
        //   v 1.2.0은 σ < 1.2·굵기에서 뚝 끊어, 검은 원판이 딱딱한 테두리로 뚫리고 바로 바깥은 흰 고리가 됐다 — 오려 낸 마스크처럼 읽혔다(UM 13).
        //   σ는 지름 방향으로 잰다: ρ·(1 − s). 고정점을 감싸는 고리에서는 돌림이 고리를 제 둘레 방향으로 밀 뿐이라 보이는 간격은 지름 방향뿐이다(v1.2 시험 UM 20: 안쪽 띠가 하얗게 꽉 참).
        //   돌기만 할 때(s = 1)는 |1 − e^{iθ}|(둘레 방향 간격).
        gC = P.s < 1 ? 1 - P.s : Math.hypot(1 - Math.cos(P.th), Math.sin(P.th)), cx0 = P.c[0], cy0 = P.c[1], LV = 5,
        fadeAt = (X, Y) => { if (gC < 1e-9) return LV; const sg = Math.hypot(X - cx0, Y - cy0) * gC; return Math.max(0, Math.min(LV, Math.ceil((sg - 1.2 * P.lw) / (2.5 * P.lw) * LV))); };
      for (let k = 0; k < P.N; k += step) {
        const sk = Math.pow(P.s, k), tk = P.th * k, cs = sk * Math.cos(tk), sn = sk * Math.sin(tk), sc = P.r0 * sk;
        if (sc < stop) break;
        // 이웃 사본 사이 지름 방향 간격 ≈ 크기 × (1 − s)가 선 굵기 1.2배 아래면 멈춘다(돌림은 겹친 고리를 지름 방향으로 떼어 놓지 않는다) — 그보다 안쪽은 선이 한 덩어리로 하얗게 뭉쳐(시험 UM 7 · 13 · 17)
        //   '끝'을 칠해 버린다. 법칙 10 "중심점이나 끝은 절대 완전히 그리지 않는다": 되풀이가 구별되지 않는 곳에서 멈춰 고정점 둘레를 비워 둔다.
        if (gapK > 0 && sc * gapK < 1.2 * P.lw) break;
        // 사본 k: z ↦ c + s^k e^{ikθ} (b + r0·w − c)
        const bx = b[0] - P.c[0], by = b[1] - P.c[1], ox = P.c[0] + cs * bx - sn * by, oy = P.c[1] + sn * bx + cs * by;
        const bb = [ox - sc * 1.8, oy - sc * 1.8, ox + sc * 1.8, oy + sc * 1.8]; if (offs(bb, 0)) continue;
        // 옅기 단계(0 = 긋지 않음, LV = 그대로)가 바뀌는 자리에서 선을 나눈다. 나뉜 조각은 앞 점을 이어받아 끊김이 없다.
        const pts = new Float32Array(Math.ceil(sp.length / (2 * pstep)) * 4 + 8); let n = 0, n0 = 0, lv = -1, px = 0, py = 0;
        const cut = () => { if (lv > 0 && n - n0 >= 4) lines.push({ pts: pts.subarray(n0, n), lw: P.lw, bb, a: lv / LV }); n0 = n; };
        const put = i => { const x = sp[i] * P.r0, y = sp[i + 1] * P.r0, X = ox + cs * x - sn * y, Y = oy + sn * x + cs * y, v = fadeAt(X, Y);
          if (v !== lv) { cut(); if (lv > 0 && v > 0) { pts[n++] = px; pts[n++] = py; } lv = v; }
          if (v > 0) { pts[n++] = X; pts[n++] = Y; } px = X; py = Y; };
        for (let i = 0; i < sp.length; i += 2 * pstep) put(i);
        if (pstep > 1) put(0);
        cut();
        if (P.dots && !lite) for (let j = 0; j < A.length; j++) if (H.f() < P.dots.pd) { const x = A[j][0] * P.r0, y = A[j][1] * P.r0, X = ox + cs * x - sn * y, Y = oy + sn * x + cs * y; if (fadeAt(X, Y) === LV) dots.push([X, Y, P.lw * P.dots.dr]); }   // 마디 점도 사본 간격이 넉넉한 자리에만(고정점 눈 안에 흩어지지 않게)
      }
    } else {
      // 맞닿음: 이웃 마디 중심 거리 D·|1 − s₁e^{iψ}| = γ(r_k + r_{k+1}) → r = D·|1 − s₁e^{iψ}| / (γ(1 + s₁)). 크기는 수렴점까지 거리에 비례한다.
      const ratio = Math.hypot(1 - P.s1 * Math.cos(P.psi), P.s1 * Math.sin(P.psi)) / (P.gam * (1 + P.s1));
      // 첫 마디: 축에서 D₀, 반지름 (1 − q)·D₀·ratio → 이웃 사슬 사이 D₀·φ = 2(1 − q)·D₀·ratio·κ
      P.phi = Math.max(0.5 * D2R, 2 * (1 - P.q) * ratio * P.kap);
      const st = starShape(P.k, P.rho), n = Math.max(1, Math.min(400, Math.round(P.arc / P.phi))); P.copies = n;
      for (let j = 0; j < n; j++) {
        const t0 = P.a0 + j * P.phi, Lx = P.p[0] + P.q * P.D0 * Math.cos(t0), Ly = P.p[1] + P.q * P.D0 * Math.sin(t0);
        let D = (1 - P.q) * P.D0, th = t0;
        for (let k = 0; k < 400; k++, D *= P.s1, th += P.psi) {
          const r = D * ratio; if (r < stop) break;
          const cx = Lx + D * Math.cos(th), cy = Ly + D * Math.sin(th), bb = [cx - r, cy - r, cx + r, cy + r];
          if (offs(bb, 0)) continue;
          const pts = new Float32Array(st.length + 2), ca = Math.cos(th + P.spin), sa = Math.sin(th + P.spin);
          for (let i = 0; i < st.length; i += 2) { pts[i] = cx + r * (ca * st[i] - sa * st[i + 1]); pts[i + 1] = cy + r * (sa * st[i] + ca * st[i + 1]); }
          pts[st.length] = pts[0]; pts[st.length + 1] = pts[1]; fills.push({ pts, r, bb });
        }
      }
    }
    const g = { lines, fills, dots };
    return lite ? g : (P._geo = g);
  }

  // 빈 칸 몫: 16×9 칸(판형 비율로 늘림)마다 덮인 넓이를 어림한다(선 = 길이 × 굵기, 꼴 = 넓이를 9점으로 나눠). 2% 미만이면 빈 칸.
  function emptyShare(P, F, geo) {
    const gx = F.W >= F.H ? GX : GY, gy = F.W >= F.H ? GY : GX, cell = new Float64Array(gx * gy), ca = (F.W / gx) * (F.H / gy);
    const add = (x, y, a) => { const i = Math.floor(x / F.W * gx), j = Math.floor(y / F.H * gy); if (i >= 0 && i < gx && j >= 0 && j < gy) cell[j * gx + i] += a / ca; };
    let mx = 0, my = 0, mw = 0;
    for (const L of geo.lines) { const p = L.pts; for (let i = 2; i < p.length; i += 2) { const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), a = len * L.lw * 3 * (L.a == null ? 1 : L.a); add(p[i], p[i + 1], a); mx += p[i] * a; my += p[i + 1] * a; mw += a; } }
    for (const S of geo.fills) { const a = S.r * S.r * 1.2 / 9, cx = (S.bb[0] + S.bb[2]) / 2, cy = (S.bb[1] + S.bb[3]) / 2; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { add(cx + u * S.r * 0.6, cy + v * S.r * 0.6, a); } mx += cx * a * 9; my += cy * a * 9; mw += a * 9; }
    let e = 0; for (const v of cell) if (v < 0.02) e++;
    return { empty: e / cell.length, off: mw ? Math.hypot(mx / mw - F.W / 2, my / mw - F.H / 2) : 0 };
  }

  function drawGeo(ctx, P, geo, alpha, win) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    const out = bb => win && (bb[2] < win[0] || bb[0] > win[2] || bb[3] < win[1] || bb[1] > win[3]);
    // 창(win)이 있으면(밝기 재기의 작은 창) 창에 걸친 선분만 긋는다 — 큰 고리 전체를 창마다 다시 그으면 느리다(시드 20: 손잡이 한 번에 1.2초).
    for (const L of geo.lines) { if (out(L.bb)) continue; ctx.lineWidth = L.lw; ctx.globalAlpha = L.a == null ? 1 : L.a; ctx.beginPath(); const p = L.pts;
      if (!win) { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); }
      else { const x0 = win[0] - L.lw, y0 = win[1] - L.lw, x1 = win[2] + L.lw, y1 = win[3] + L.lw; let pen = false;
        for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1];
          if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) { pen = false; continue; }
          if (!pen) { ctx.moveTo(ax, ay); pen = true; } ctx.lineTo(bx, by); } }
      ctx.stroke(); }
    ctx.globalAlpha = 1;
    // 꼴은 한 경로로 모아 한 번에 칠한다(합집합): 1판 UM02처럼 겹친 자리가 더 밝아지지 않고, 맞닿은 꼴 사이 검은 다각형만 남는다.
    if (geo.fills.length) { ctx.fillStyle = `rgba(255,255,255,${alpha * P.fa})`; ctx.beginPath(); for (const S of geo.fills) { if (out(S.bb)) continue; const p = S.pts; ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); } ctx.fill('nonzero'); }
    if (geo.dots.length) { ctx.fillStyle = `rgba(255,255,255,${alpha})`; for (const d of geo.dots) { ctx.beginPath(); ctx.arc(d[0], d[1], d[2], 0, TAU); ctx.fill(); } }
    return geo.lines.length + geo.fills.length;
  }
  function drawCore(ctx, P, F, pxW, pxH, alpha) { const px = C.begin(ctx, F, pxW, pxH); const n = drawGeo(ctx, P, buildGeo(P, F), alpha); return { px, st: { copies: n } }; }

  // 밝기 재기: SS v 1.6.1과 같은 방법(320px 잉크 분포 → 내보내기 해상도 창 16개). 가는 선이 320px에서는 회색으로 뭉개지기 때문.
  function measureFit(P, F) {
    const n = 320, Wp = Math.round(n * F.W / Math.max(F.W, F.H)), Hp = Math.round(n * F.H / Math.max(F.W, F.H)), WIN = 96, K = 16;
    const mk = (w, h) => { const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return cv.getContext('2d', { willReadFrequently: true }); };
    const ctx = mk(Wp, Hp), wctx = mk(WIN, WIN), ex = Math.min(F.export[0] / F.W, F.export[1] / F.H), pxP = Math.min(Wp / F.W, Hp / F.H), side = WIN / ex;
    const count = d => { let b = 0, w = 0, k = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] >= 191) b++; if (d[i] >= 250) w++; if (d[i] >= 60) k++; } const q = d.length / 4; return [b / q, w / q, k / q]; };
    return alpha => {
      drawCore(ctx, P, F, Wp, Hp, alpha); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const d = ctx.getImageData(0, 0, Wp, Hp).data, N = Wp * Hp, cdf = new Float64Array(N); let V = 0;
      for (let i = 0; i < N; i++) { V += d[i * 4] / 255; cdf[i] = V; }
      if (V <= 0) return { bright: 0, solid: 0, ink: 0 };
      const R = C.rng('ivg2', 'UM', 'measure', P.seed), geo = buildGeo(P, F), hw = Math.max(1, Math.round(side * pxP / 2));
      let sb = 0, sw = 0, si = 0, used = 0;
      for (let k = 0; k < K; k++) {
        const u = R.f() * V; let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
        const pi = lo % Wp, pj = (lo / Wp) | 0, cx = (pi + 0.5) / pxP, cy = (pj + 0.5) / pxP, x0 = cx - side / 2, y0 = cy - side / 2;
        let pv = 0, pc = 0; for (let j = Math.max(0, pj - hw); j <= Math.min(Hp - 1, pj + hw); j++) for (let i = Math.max(0, pi - hw); i <= Math.min(Wp - 1, pi + hw); i++) { pv += d[(j * Wp + i) * 4] / 255; pc++; }
        pv /= Math.max(1, pc); if (pv < 1e-4) continue;
        wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.globalCompositeOperation = 'source-over'; wctx.fillStyle = '#000'; wctx.fillRect(0, 0, WIN, WIN);
        wctx.setTransform(ex, 0, 0, ex, -x0 * ex, -y0 * ex); wctx.globalCompositeOperation = 'lighter';
        drawGeo(wctx, P, geo, alpha, [x0, y0, x0 + side, y0 + side]);
        wctx.setTransform(1, 0, 0, 1, 0, 0); const [b, w, kk] = count(wctx.getImageData(0, 0, WIN, WIN).data);
        sb += b / pv; sw += w / pv; si += kk / pv; used++;
      }
      const Vm = V / N, r = used ? { bright: Math.min(1, Vm * sb / used), solid: Math.min(1, Vm * sw / used), ink: Math.min(1, Vm * si / used) } : { bright: 0, solid: 0, ink: 0 };
      ctx.setTransform(pxP, 0, 0, pxP, 0, 0); C.light(ctx, F, P.mood.light); C.glow(ctx, F, P.mood.light); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const [b2, w2] = count(ctx.getImageData(0, 0, Wp, Hp).data); r.bright = Math.max(r.bright, b2); r.solid = Math.max(r.solid, w2);
      return r;
    };
  }
  const PICK = new Map();
  function pickView(seed, dir, F) {
    const key = seed + '|' + dir + '|' + F.W + 'x' + F.H; if (PICK.has(key)) return PICK.get(key);
    const P = params(seed, dir, F); let best = Infinity, v = 0;
    for (let c = 0; c < P.views.length; c++) {
      Object.assign(P, P.views[c]); P._geo = null;
      const g = buildGeo(P, F, true), e = emptyShare(P, F, g), ink = g.lines.length + g.fills.length;
      // 되풀이가 끝내 닿지 못하는 점(궤도의 고정점 c · 사슬의 축 p)이 화면 안에 보여야 한다 — 밖에 있으면 큰 그물의 바깥 호만 남는다(시험 v1.2 UM 7 · 12 · 25 · 35). 1판 UM01 · 02 · 03 모두 이 점이 화면 안.
      const q = P.dir === 'orbit' ? P.c : P.p, inF = q[0] > 0.05 * F.W && q[0] < 0.95 * F.W && q[1] > 0.05 * F.H && q[1] < 0.95 * F.H;
      const sc = (ink ? 0 : 9) + Math.abs(e.empty - P.target) + (e.off < 0.12 ? 0.15 : 0) + (e.empty > 0.9 ? 1 : 0) + (inF ? 0 : 0.3);
      if (sc < best) { best = sc; v = c; }
    }
    PICK.set(key, v); return v;
  }
  function fit(P, F) {
    if (P.fit) return P.fit;
    // 1) 배치: 후보(궤도 16 · 사슬 12) 중 빈 칸 몫이 목표(1판 0.38–0.54)에 가장 가깝고, 잉크 무게중심이 화면 가운데에서 벗어난 것(비대칭적 배치).
    //    고르기는 시드의 처음 값으로만 한다(손잡이를 움직여도 배치가 튀지 않게).
    P.view = pickView(P.seed, P.dir, F); Object.assign(P, P.views[P.view]); P._geo = null;
    const e2 = emptyShare(P, F, buildGeo(P, F));
    // 2) 밝기: 선은 0.92에서 시작, 화면 상한(밝음 12% · 순백 6%)을 넘으면 불투명도를 낮춘다(SS와 같음).
    const m = measureFit(P, F), cap = t => t.solid <= SOLID && t.bright <= BRIGHT_MAX;
    let alpha = 0.92, r = m(alpha), tries = 1;
    if (!cap(r)) { let lo = 0.08, hi = 0.92; r = m(lo); tries++; for (let i = 0; i < 4; i++) { const mid = (lo + hi) / 2, u = m(mid); tries++; if (cap(u)) { lo = mid; r = u; } else hi = mid; } alpha = lo; }
    P.fit = { alpha: +alpha.toFixed(3), bright: +r.bright.toFixed(3), solid: +r.solid.toFixed(3), ink: +r.ink.toFixed(3), empty: +e2.empty.toFixed(2), off: +e2.off.toFixed(2), view: P.view, tries };
    return P.fit;
  }
  function render(ctx, P, F, pxW, pxH) {
    const t0 = performance.now(), f = fit(P, F), { px, st } = drawCore(ctx, P, F, pxW, pxH, f.alpha);
    ctx.setTransform(px, 0, 0, px, 0, 0); C.light(ctx, F, P.mood.light); C.glow(ctx, F, P.mood.light);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    st.ms = Math.round(performance.now() - t0); return st;
  }
  function describe(P) {
    const f = P.fit ? `선 a${P.fit.alpha} 빈 칸 ${Math.round(P.fit.empty * 100)}%` : '';
    if (P.dir === 'orbit') return `${f} · ${KO.orbit} · ${P.s < 1 ? P.s.toFixed(3) + '×' : '돌기만'}, ${(P.th / D2R).toFixed(1)}°, ${P.N}번 · 거칠기 ${P.smooth ? '크고 부드럽게' : '잘고 모나게'}`;
    return `${f} · ${KO.fan} · 사슬 ${P.s1.toFixed(2)}× 빈 원 ${Math.round(P.q * 100)}%${P.psi ? `, 감김 ${(P.psi / D2R).toFixed(1)}°` : ''} · 돌림 ${(P.phi / D2R).toFixed(1)}° × ${P.copies || '-'} · 별 ${P.k}`;
  }
  G.IVG2.UM = { VERSION, DIRS, LIVE, KO, id, params, render, describe, fit, roughShape };
})(typeof window !== 'undefined' ? window : globalThis);
