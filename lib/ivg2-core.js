/* infinite visual grammar manual · 2판 코어 v 1.2.0 (가안) — 1.1.0: 흐름선·모티프 라이브러리 추가 · 1.1.1: ED 단순형 자르기(그림 변화 없음) · 1.2.0: 1판 무드(바탕 빛 · 연한 겹침 · 간격의 숨)
 * 근거: PP2_261210_정리본_무한시각문법2판_설계.md 4-0 공통 구조
 *   그림 = 요소 × 배열 × 다가가는 값(문법) × 걸음 법칙 × 끝 처리 × 빛
 * 이 파일: 시드 난수, 잡음, 판형, 격자 장, 등위선(marching squares + 이어 붙이기), 빛 더하기 렌더, 기록.
 * v 0.x(코드화/)와 섞지 않는다. v 0.x 코드는 고치지 않았다.
 */
(function (G) {
  'use strict';
  const VERSION = '1.3.0';

  // ---------- 시드 난수 ----------
  function hash32(s) {
    let h = 2166136261 >>> 0; s = String(s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function rng(...keys) {
    const f = mulberry32(hash32(keys.join('|')));
    return {
      f,
      range: (a, b) => a + (b - a) * f(),
      int: (a, b) => Math.floor(a + (b - a + 1) * f()),
      pick: arr => arr[Math.floor(f() * arr.length)],
      wpick(pairs) { let s = 0; for (const p of pairs) s += p[1]; let x = f() * s; for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; } return pairs[pairs.length - 1][0]; },
      chance: p => f() < p,
      normal() { let u = 0; while (!u) u = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * f()); },
    };
  }

  // ---------- 잡음 (2D 그레이디언트 잡음) ----------
  function makeNoise(...keys) {
    const R = rng(...keys, 'noise'), g = new Float32Array(512), p = [];
    for (let i = 0; i < 256; i++) { const a = R.f() * Math.PI * 2; g[2 * i] = Math.cos(a); g[2 * i + 1] = Math.sin(a); p.push(i); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(R.f() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    const perm = new Uint16Array(512); for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const gd = (ix, iy, dx, dy) => { const h = perm[ix + perm[iy]] & 255; return g[2 * h] * dx + g[2 * h + 1] * dy; };
      const n00 = gd(X, Y, xf, yf), n10 = gd(X + 1, Y, xf - 1, yf), n01 = gd(X, Y + 1, xf, yf - 1), n11 = gd(X + 1, Y + 1, xf - 1, yf - 1);
      const u = fade(xf), v = fade(yf), a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
      return a + (b - a) * v; // 대략 −0.7…0.7
    };
  }

  // ---------- 판형 ----------
  // 단위: 짧은 변 = 1. W·H는 비율. export는 내보낼 픽셀 크기(가안).
  const FRAMES = {
    square: { label: '정사각', W: 1, H: 1, export: [3000, 3000] },
    wide: { label: '16:9 (포트폴리오 PDF)', W: 16 / 9, H: 1, export: [3840, 2160] },
    a3: { label: 'A3 세로 (1판 297×420mm)', W: 1, H: 420 / 297, export: [3508, 4961] },
  };

  // ---------- 격자 장 ----------
  // 장 φ를 화면 위 격자(마디)에서 잰다. 한 칸 = cs(짧은 변 단위). 화면 밖으로 1칸씩 더 잰다.
  function sampleField(fn, F, cells) {
    const cs = 1 / cells, nx = Math.ceil(F.W / cs) + 3, ny = Math.ceil(F.H / cs) + 3, x0 = -cs, y0 = -cs;
    const v = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) { const y = y0 + j * cs; for (let i = 0; i < nx; i++) v[j * nx + i] = fn(x0 + i * cs, y); }
    return { v, nx, ny, x0, y0, cs };
  }

  // ---------- 부호 있는 거리장 (fast sweeping, Zhao 2005) ----------
  // 격자 장 f의 0 등위선까지의 거리로 바꾼다. 0 둘레 마디는 f / |∇f| (그 자리에서는 정확), 나머지는 쓸기로 채운다.
  // f / |∇f|를 그대로 쓰면 잡음 봉우리(기울기 → 0) 둘레에서 거리가 튀어 가짜 경계(검은 얼룩)가 생겼다(캡처 v100_02 2ED-000035·43).
  function signedDistance(Fd) {
    const { v, nx, ny, cs } = Fd, N = nx * ny, d = new Float32Array(N), fix = new Uint8Array(N);
    d.fill(1e9);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, a = v[k];
      let edge = false;
      if (i > 0 && (v[k - 1] >= 0) !== (a >= 0)) edge = true; else if (i < nx - 1 && (v[k + 1] >= 0) !== (a >= 0)) edge = true;
      else if (j > 0 && (v[k - nx] >= 0) !== (a >= 0)) edge = true; else if (j < ny - 1 && (v[k + nx] >= 0) !== (a >= 0)) edge = true;
      if (!edge) continue;
      const gx = i === 0 ? (v[k + 1] - a) / cs : i === nx - 1 ? (a - v[k - 1]) / cs : (v[k + 1] - v[k - 1]) / (2 * cs);
      const gy = j === 0 ? (v[k + nx] - a) / cs : j === ny - 1 ? (a - v[k - nx]) / cs : (v[k + nx] - v[k - nx]) / (2 * cs);
      const g = Math.hypot(gx, gy);
      d[k] = Math.min(cs, Math.abs(a) / Math.max(g, 1e-9)); fix[k] = 1;
    }
    const h = cs, upd = k => {
      if (fix[k]) return;
      const i = k % nx, j = (k / nx) | 0;
      const a = Math.min(i > 0 ? d[k - 1] : 1e9, i < nx - 1 ? d[k + 1] : 1e9), b = Math.min(j > 0 ? d[k - nx] : 1e9, j < ny - 1 ? d[k + nx] : 1e9);
      let x; if (Math.abs(a - b) >= h) x = Math.min(a, b) + h; else x = (a + b + Math.sqrt(2 * h * h - (a - b) * (a - b))) / 2;
      if (x < d[k]) d[k] = x;
    };
    for (let round = 0; round < 2; round++) {
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) upd(j * nx + i);
      for (let j = 0; j < ny; j++) for (let i = nx - 1; i >= 0; i--) upd(j * nx + i);
      for (let j = ny - 1; j >= 0; j--) for (let i = 0; i < nx; i++) upd(j * nx + i);
      for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) upd(j * nx + i);
    }
    for (let k = 0; k < N; k++) v[k] = (v[k] >= 0 ? 1 : -1) * d[k];
    return Fd;
  }

  // ---------- 기울기 장 · 흐름선 (v 1.1.0) ----------
  // 흐름선 = 등위선에 수직인 길. 경계 위 고른 간격의 씨앗에서 출발하면, 경계 둘레에서 늘 같은 간격을 지킨다(격자·그물 배열).
  function gradGrid(Fd) {
    const { v, nx, ny, cs } = Fd, gx = new Float32Array(nx * ny), gy = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      gx[k] = i === 0 ? (v[k + 1] - v[k]) / cs : i === nx - 1 ? (v[k] - v[k - 1]) / cs : (v[k + 1] - v[k - 1]) / (2 * cs);
      gy[k] = j === 0 ? (v[k + nx] - v[k]) / cs : j === ny - 1 ? (v[k] - v[k - nx]) / cs : (v[k + nx] - v[k - nx]) / (2 * cs);
    }
    Fd.gx = gx; Fd.gy = gy; return Fd;
  }
  function bilerp(Fd, a, x, y) {
    const fx = (x - Fd.x0) / Fd.cs, fy = (y - Fd.y0) / Fd.cs, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= Fd.nx - 1 || j >= Fd.ny - 1) return NaN;
    const tx = fx - i, ty = fy - j, k = j * Fd.nx + i;
    return a[k] * (1 - tx) * (1 - ty) + a[k + 1] * tx * (1 - ty) + a[k + Fd.nx] * (1 - tx) * ty + a[k + Fd.nx + 1] * tx * ty;
  }
  // (x, y)에서 |φ|가 커지는 쪽(dir = φ의 부호)으로 따라간다. 결과: [x, y, φ, …]. |φ| > phiMax, 화면 밖, 능선(더 멀어지지 않음)에서 멈춤.
  function trace(Fd, x, y, dir, h, phiMax) {
    if (!Fd.gx) gradGrid(Fd);
    const out = [x, y, bilerp(Fd, Fd.v, x, y)];
    let prev = Math.abs(out[2]), n = 0;
    const maxN = Math.ceil(4 * phiMax / h) + 10;
    while (n++ < maxN) {
      let gx = bilerp(Fd, Fd.gx, x, y), gy = bilerp(Fd, Fd.gy, x, y), g = Math.hypot(gx, gy);
      if (!(g > 1e-6)) break;
      const mx = x + dir * gx / g * h / 2, my = y + dir * gy / g * h / 2;
      gx = bilerp(Fd, Fd.gx, mx, my); gy = bilerp(Fd, Fd.gy, mx, my); g = Math.hypot(gx, gy);
      if (!(g > 1e-6)) break;
      x += dir * gx / g * h; y += dir * gy / g * h;
      const p = bilerp(Fd, Fd.v, x, y); if (!(p === p)) break;
      const ap = Math.abs(p);
      if (n > 2 && ap <= prev) break;
      out.push(x, y, p); prev = ap;
      if (ap > phiMax) break;
    }
    return out;
  }

  // ---------- 모티프 라이브러리 (요소, 설계 4-0 "작은 도형 … 여럿이 모일 때만") ----------
  // 반지름 1 안의 선 묶음. lines: 평평한 [x, y, …] 배열들, closed: 닫힘 여부.
  const MOTIFS = ['poly', 'star', 'cross', 'lens', 'bundle', 'branch', 'koch', 'ring', 'dash', 'tick'];
  function motif(kind, R) {
    const L = [], cl = [], circle = (n, r = 1, a0 = 0) => { const p = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; p.push(Math.cos(a) * r, Math.sin(a) * r); } return p; };
    const M = { kind, lines: L, closed: cl, info: {} };
    switch (kind) {
      case 'poly': { const n = R.int(3, 8); M.info.n = n; L.push(circle(n, 1, R.range(0, Math.PI))); cl.push(true); break; }
      case 'star': { const n = R.int(4, 12), q = R.range(0.25, 0.6), p = []; M.info = { n, q: +q.toFixed(2) };
        for (let i = 0; i < 2 * n; i++) { const a = i / (2 * n) * Math.PI * 2, r = i % 2 ? q : 1; p.push(Math.cos(a) * r, Math.sin(a) * r); } L.push(p); cl.push(true); break; }
      case 'cross': { const k = R.int(2, 4); M.info.arms = k; for (let i = 0; i < k; i++) { const a = i / k * Math.PI; L.push([-Math.cos(a), -Math.sin(a), Math.cos(a), Math.sin(a)]); cl.push(false); } break; }
      case 'lens': { const al = R.range(0.5, 1.2), rho = 1 / Math.sin(al), c = rho * Math.cos(al), up = [], dn = []; M.info.angle = +al.toFixed(2);
        for (let i = 0; i <= 12; i++) { const a = -al + 2 * al * i / 12; up.push(rho * Math.sin(a), rho * Math.cos(a) - c); dn.push(-rho * Math.sin(a), -(rho * Math.cos(a) - c)); }
        L.push(up.concat(dn)); cl.push(true); break; }
      case 'bundle': { const k = R.int(3, 6); M.info.k = k; for (let i = 0; i < k; i++) { const y = -0.6 + 1.2 * i / (k - 1); L.push([-1, y, 1, y]); cl.push(false); } break; }
      case 'branch': { const d = R.int(2, 3), be = R.range(0.35, 0.8); M.info = { depth: d, angle: +be.toFixed(2) };
        const rec = (x, y, a, len, k) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; L.push([x, y, x2, y2]); cl.push(false); if (k > 0) { rec(x2, y2, a - be, len * 0.62, k - 1); rec(x2, y2, a + be, len * 0.62, k - 1); } };
        rec(-1, 0, 0, 0.9, d); break; }
      case 'koch': { const ord = R.int(2, 3); M.info.order = ord; let p = [[-1, 0], [1, 0]];
        for (let o = 0; o < ord; o++) { const q = [p[0]]; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], dx = (bx - ax) / 3, dy = (by - ay) / 3, c = Math.cos(-Math.PI / 3), s = Math.sin(-Math.PI / 3);
          const p1 = [ax + dx, ay + dy], p2 = [ax + 2 * dx, ay + 2 * dy], pk = [p1[0] + dx * c - dy * s, p1[1] + dx * s + dy * c]; q.push(p1, pk, p2, [bx, by]); } p = q; }
        L.push([].concat(...p)); cl.push(false); break; }
      case 'ring': L.push(circle(28)); cl.push(true); break;
      case 'dash': L.push([-1, 0, 1, 0]); cl.push(false); break;
      case 'tick': L.push([0, -1, 0, 1]); cl.push(false); break;
    }
    return M;
  }
  function addMotif(ctx, M, x, y, ang, s) {
    const c = Math.cos(ang) * s, n = Math.sin(ang) * s;
    for (let li = 0; li < M.lines.length; li++) {
      const p = M.lines[li];
      ctx.moveTo(x + p[0] * c - p[1] * n, y + p[0] * n + p[1] * c);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(x + p[i] * c - p[i + 1] * n, y + p[i] * n + p[i + 1] * c);
      if (M.closed[li]) ctx.closePath();
    }
  }

  // ---------- 등위선: marching squares + 이어 붙이기 ----------
  // levels: 오름차순 배열. 결과: levels마다 폴리라인 배열(점은 [x, y, ...] 평평한 배열, 짧은 변 단위).
  function contours(Fd, levels) {
    const { v, nx, ny, x0, y0, cs } = Fd, nl = levels.length, segs = Array.from({ length: nl }, () => []);
    const lo = (a, L) => { let l = 0, h = nl; while (l < h) { const m = (l + h) >> 1; if (levels[m] < a) l = m + 1; else h = m; } return l; };
    // 모서리 키: 가로(i,j)-(i+1,j) = 2*(j*nx+i), 세로(i,j)-(i,j+1) = 2*(j*nx+i)+1
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const ia = j * nx + i, a = v[ia], b = v[ia + 1], c = v[ia + nx + 1], d = v[ia + nx];
      let mn = a, mx = a; if (b < mn) mn = b; if (b > mx) mx = b; if (c < mn) mn = c; if (c > mx) mx = c; if (d < mn) mn = d; if (d > mx) mx = d;
      if (!(mx > mn)) continue;
      const k0 = lo(mn, 0); // 첫 level ≥ mn
      for (let k = k0; k < nl && levels[k] < mx; k++) {
        const L = levels[k];
        const idx = (a >= L ? 1 : 0) | (b >= L ? 2 : 0) | (c >= L ? 4 : 0) | (d >= L ? 8 : 0);
        if (idx === 0 || idx === 15) continue;
        const T = 2 * ia, R = 2 * (ia + 1) + 1, B = 2 * (ia + nx), Lf = 2 * ia + 1, S = segs[k];
        switch (idx) {
          case 1: case 14: S.push(Lf, T); break;
          case 2: case 13: S.push(T, R); break;
          case 3: case 12: S.push(Lf, R); break;
          case 4: case 11: S.push(R, B); break;
          case 6: case 9: S.push(T, B); break;
          case 7: case 8: S.push(Lf, B); break;
          case 5: { const ctr = (a + b + c + d) / 4 >= L; if (ctr) S.push(T, R, B, Lf); else S.push(Lf, T, R, B); break; }
          case 10: { const ctr = (a + b + c + d) / 4 >= L; if (ctr) S.push(Lf, T, R, B); else S.push(T, R, B, Lf); break; }
        }
      }
    }
    const pt = (key, L, out) => {
      const n = key >> 1, i = n % nx, j = (n / nx) | 0;
      if (key & 1) { const a = v[n], b = v[n + nx], t = (L - a) / (b - a); out.push(x0 + i * cs, y0 + (j + t) * cs); }
      else { const a = v[n], b = v[n + 1], t = (L - a) / (b - a); out.push(x0 + (i + t) * cs, y0 + j * cs); }
    };
    const res = [];
    for (let k = 0; k < nl; k++) {
      const S = segs[k], ns = S.length >> 1, L = levels[k], adj = new Map(), used = new Uint8Array(ns), lines = [];
      for (let s = 0; s < ns; s++) for (const e of [S[2 * s], S[2 * s + 1]]) { const l = adj.get(e); if (l) l.push(s); else adj.set(e, [s]); }
      const other = (s, e) => (S[2 * s] === e ? S[2 * s + 1] : S[2 * s]);
      const next = (e, s) => { const l = adj.get(e); if (!l) return -1; for (const t of l) if (t !== s && !used[t]) return t; return -1; };
      for (let s0 = 0; s0 < ns; s0++) {
        if (used[s0]) continue; used[s0] = 1;
        const fwd = [S[2 * s0], S[2 * s0 + 1]];
        let s = s0, e = S[2 * s0 + 1];
        for (;;) { const t = next(e, s); if (t < 0) break; used[t] = 1; e = other(t, e); fwd.push(e); s = t; }
        s = s0; e = S[2 * s0]; const back = [];
        for (;;) { const t = next(e, s); if (t < 0) break; used[t] = 1; e = other(t, e); back.push(e); s = t; }
        const keys = back.reverse().concat(fwd), out = [];
        for (const key of keys) pt(key, L, out);
        lines.push(out);
      }
      res.push(lines);
    }
    return res;
  }

  // ---------- 렌더 ----------
  // ctx 하나에 짧은 변 단위 → 픽셀 배율 px. 검은 바탕 + 빛 더하기(겹치면 밝아짐, 공리 A5).
  function begin(ctx, F, pxW, pxH) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, pxW, pxH);
    ctx.restore();
    const px = Math.min(pxW / F.W, pxH / F.H);
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    return px;
  }
  // 빛: 한쪽에서 비치는 명암(1판 포스터 관찰 1). 곱하기로 어둡게만 한다.
  function light(ctx, F, Lp) {
    if (!Lp) return;
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    const r = Math.hypot(F.W, F.H) * Lp.reach, g = ctx.createRadialGradient(Lp.x * F.W, Lp.y * F.H, 0, Lp.x * F.W, Lp.y * F.H, r);
    g.addColorStop(0, '#fff'); g.addColorStop(1, `rgb(${Lp.floor},${Lp.floor},${Lp.floor})`);
    ctx.fillStyle = g; ctx.fillRect(-1, -1, F.W + 2, F.H + 2); ctx.restore();
  }

  // 바탕 빛 (v 1.2.0): 1판 포스터 15장은 모두 검정 위에 크고 부드러운 회색 빛이 깔려 있다.
  // 실측(본문_*.jpg, 1/8 칸 평균): 가장 밝은 칸 81–171, 순수 검정(≤20) 22–42%, 중앙값 24–60 (IT03만 105).
  // 요소를 그린 뒤 빛 더하기로 깐다(곱하기 빛보다 뒤 → 바탕은 한 번만 어두워진다). 값 v(s) = g·(1 − s²)², s = 거리 / 반경.
  function glow(ctx, F, Lp) {
    if (!Lp) return;
    if (Lp.glow) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const r = Math.hypot(F.W, F.H) * Lp.reach, x = Lp.x * F.W, y = Lp.y * F.H, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      for (let i = 0; i <= 8; i++) { const t = i / 8, v = Math.round(Lp.glow * Math.pow(1 - t * t, 2)); g.addColorStop(t, `rgb(${v},${v},${v})`); }
      ctx.fillStyle = g; ctx.fillRect(-1, -1, F.W + 2, F.H + 2); ctx.restore();
    }
    grain(ctx, hash32([Lp.x, Lp.y, Lp.reach, Lp.floor, Lp.glow].join('|')));
  }

  // 결 (v 1.3.0, 사용자 261216 "배경이 단순 그래디언트가 아닌, 약간의 grain이 포함된 텍스쳐 그래디언트"):
  // 1판 포스터는 빛 바탕에 고운 입자가 있다. 실측(본문_*.jpg 1136×1600, 4px 흐림을 뺀 나머지의 MAD, 24px 칸 하위 20%):
  // 밝기 15–35에서 σ≈1.5, 35–60 ≈1.5–3, 60–100 ≈3–4.4, 100–160 ≈3–6 (0–255 단위). → σ(v) = max(1.2, 0.045·v).
  // 입자 한 알 = 긴 변 / 1600 (실측한 이미지의 긴 변). 같은 그림이면 같은 결(시드로 정해짐).
  function grain(ctx, seed) {
    const cv = ctx.canvas, W = cv.width, H = cv.height; if (!W || !H) return;
    const cell = Math.max(1, Math.max(W, H) / 1600), img = ctx.getImageData(0, 0, W, H), d = img.data;
    const nx = Math.ceil(W / cell) + 1, row = new Float32Array(nx);
    let lastY = -1;
    for (let y = 0; y < H; y++) {
      const gy = Math.floor(y / cell);
      if (gy !== lastY) { lastY = gy;
        for (let gx = 0; gx < nx; gx++) { let h = Math.imul(gx * 73856093 ^ gy * 19349663 ^ seed, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA77); h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE3D); h ^= h >>> 16;
          const a = (h & 1023) / 1023, b = ((h >>> 10) & 1023) / 1023, c = ((h >>> 20) & 1023) / 1023; row[gx] = (a + b + c - 1.5) * 2; } }   // 세 고른 수의 합: 평균 0, σ 1
      for (let x = 0, o = y * W * 4; x < W; x++, o += 4) {
        const n = row[Math.floor(x / cell)], v = d[o], s = Math.max(1.2, 0.045 * v), q = Math.max(0, Math.min(255, Math.round(v + n * s)));
        d[o] = d[o + 1] = d[o + 2] = q;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function polyLen(p) { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return s; }
  // 폴리라인을 따라 간격 ds마다 점과 접선 방향을 낸다. phase로 시작을 민다.
  function walk(p, ds, phase, cb) {
    let carry = ((phase % ds) + ds) % ds;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1], L = Math.hypot(bx - ax, by - ay);
      if (L <= 0) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L;
      let t = carry;
      while (t <= L) { cb(ax + ux * t, ay + uy * t, ux, uy); t += ds; }
      carry = t - L;
    }
  }

  G.IVG2 = { VERSION, hash32, rng, makeNoise, FRAMES, sampleField, signedDistance, gradGrid, bilerp, trace, MOTIFS, motif, addMotif, contours, begin, light, glow, grain, polyLen, walk };
})(typeof window !== 'undefined' ? window : globalThis);
