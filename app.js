/* Effect Library v 0.2.0 (가안) — 첫 화면(살아 있는 그림) / 문법 띠 / 결과 모음 / 조절.
 * 근거: INBOX H-006(261216) "목록 화면, 파라미터 조절 화면, 결과 그리드" + 사용자(261216) "너무 정적이고 재미없어 보인다".
 * 그림은 문법 파일(lib/)이 그대로 그린다. 움직임은 모두 "문법의 손잡이 하나를 시간에 따라 움직인 것"이거나 "시드를 넘긴 것"이다(꾸밈용 가짜 움직임 없음).
 * v0.1.0은 ../library_v0.1.0/ 에 그대로 있다.
 */
(function () {
  'use strict';
  const C = window.IVG2, T = window.IVG2LIB, $ = (s, r = document) => r.querySelector(s), V = $('#view');
  const LIBV = '0.2.6', ORDER = ['ED', 'DM', 'SS', 'IT'];
  const GV = { ED: '3.5.0', DM: '1.6.1', SS: '1.7.0', IT: '1.2.1' };
  // 목록 띠의 첫 시드: 기록에서 상세로 본 것(_기록/261210_*). 그다음은 1부터 차례로.
  const SHOW = { ED: [10, 33, 42, 22], DM: [6, 2, 21, 13], SS: [37, 19, 29, 4], IT: [20, 1, 12, 17] };
  // 첫 화면 순서: 대표 9장 가안(_기록/261216_라이브러리_v0.1.0_화면먼저.md 2절)
  const HERO = [['ED', 17], ['DM', 20], ['SS', 4], ['IT', 20], ['ED', 22], ['DM', 22], ['SS', 20], ['IT', 12], ['IT', 19]];
  // 방향마다 시간에 따라 움직일 손잡이와 폭(A). 폭은 손잡이 범위 안에서 잘린다.
  // 빛(광원)은 그림의 꾸밈이라 움직이지 않는다. 움직이는 것은 문법의 손잡이뿐이다(사용자 261216).
  const SWEEP = { affine: ['th', 3], flow: ['om', 0.07], ifs: ['bend', 0.2], doyle: ['q', 3], smooth: ['amp', 0.7], derham: ['a0y', 0.1] };
  const LIGHT = new Set(['lx', 'ly', 'lg', 'lr']);
  // ED는 패턴에 따라: 빗금이면 빗금 각도(되비친 조각이 함께 돈다), 거울 변이면 빛.
  // ED는 패턴에 따라: 빗금이면 빗금 각도, 고리면 고리 수, 거울 변 · 점이면 패턴 자체를 바꾼다(같은 거울이 무엇이든 되비친다).
  const POSTER = (g, i) => `img/poster_${g}0${i}.jpg`;
  // 방향은 한글 이름 없이 수학 이름만 쓴다(사용자 261216 "네이밍은 없어도 된다").
  const DIRLAB = { mirror: 'mirror', affine: 'affine', flow: 'flow', ifs: 'IFS', doyle: 'Doyle', smooth: 'smooth', derham: 'de Rham' };
  // 문법 파일의 설명(describe)에 든 한글 방향 이름은 화면에서 뺀다.
  const NAMES = new Set(['거울 되비침', '한 변환의 궤도', '흐름의 궤도', '가지', '두 겹 나선 격자', '매끈해지는 되풀이', '잦아드는 갈라짐', '단계가 오르는 곡선', '가라앉는 무질서']);
  const cleanDesc = t => String(t).split(' · ').filter(x => !NAMES.has(x.trim())).join(' · ');
  // v0.2.4: 원 배치를 목록에서 가리던 규칙은 없앴다. 문법 쪽(ED v3.5.0, 맞닿은 원)에서 고쳤다(사용자 261216 "ED 문법 고치기").
  // 남은 걸러내기: 화면 대부분이 비어 빛 띠만 남은 ED는 뺀다. 256px로 그려 16px 칸 256개 가운데 밝기 차(최대-최소)가 40을 넘는 칸이
  // 55% 미만이면 뺀다(v3.5.0 측정, 시드 1–96: 3 · 52 · 86만 40~52%, 나머지는 75% 이상).
  const COVER_MIN = 0.55, probeCache = new Map();
  function cover(bm) {
    const N = 256, x = new OffscreenCanvas(N, N).getContext('2d'); x.drawImage(bm, 0, 0, N, N); const p = x.getImageData(0, 0, N, N).data; let k = 0;
    for (let by = 0; by < N; by += 16) for (let bx = 0; bx < N; bx += 16) { let mn = 255, mx = 0; for (let y = by; y < by + 16; y++) for (let xx = bx; xx < bx + 16; xx++) { const v = p[(y * N + xx) * 4]; if (v < mn) mn = v; if (v > mx) mx = v; } if (mx - mn > 40) k++; }
    return k / 256;
  }
  function listed(g, seed, frame = 'square') {
    if (g !== 'ED') return Promise.resolve(true);
    const key = seed + '|' + frame; if (!probeCache.has(key)) probeCache.set(key, run({ g, seed, frame, w: 256, h: 256 }, null, true).then(d => cover(d.bitmap) >= COVER_MIN, () => { probeCache.delete(key); return true; }));
    return probeCache.get(key);
  }
  async function stepSeed(g, s, d, frame) { do { s += d; } while (s > 1 && !(await listed(g, s, frame))); return Math.max(1, s); }
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(6, '0');

  // ---------- 일꾼 모음 ----------
  const NW = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 1));
  const idle = [], queue = [], wait = new Map(); let jobN = 0;
  for (let i = 0; i < NW; i++) { const w = new Worker('worker.js'); w.onmessage = e => done(w, e.data); idle.push(w); }
  function done(w, d) { const p = wait.get(d.job); wait.delete(d.job); idle.push(w); pump(); if (p) d.ok ? p.res(d) : p.rej(new Error(d.error)); }
  function pump() { while (idle.length && queue.length) { const q = queue.shift(), w = idle.pop(); wait.set(q.msg.job, q); w.postMessage(q.msg); } }
  // front: 앞줄(먼저 그릴 것)끼리는 들어온 순서를 지킨다.
  function run(msg, lane, front) {
    return new Promise((res, rej) => {
      if (lane) for (let i = queue.length - 1; i >= 0; i--) if (queue[i].lane === lane) queue.splice(i, 1)[0].rej(new Error('superseded'));
      const q = { msg: Object.assign({ job: ++jobN }, msg), lane, front: !!front, res, rej };
      if (front) { const i = queue.findIndex(x => !x.front); i < 0 ? queue.push(q) : queue.splice(i, 0, q); } else queue.push(q);
      pump();
    });
  }
  function clearQueue() { while (queue.length) queue.shift().rej(new Error('superseded')); }
  // 보이는 크기보다 크게 그려 줄여 보인다(가는 선이 또렷하게, 사용자 261216 "화질이 낮다"). 기기 배율이 2를 넘으면 그 배율로, 최대 3.
  const Q = Math.min(3, Math.max(2, devicePixelRatio || 1));
  const fitWH = (F, long) => (F.W >= F.H ? [long, Math.round(long * F.H / F.W)] : [Math.round(long * F.W / F.H), long]);
  function paint(cv, d) { cv.width = d.w; cv.height = d.h; const x = cv.getContext('bitmaprenderer'); x ? x.transferFromImageBitmap(d.bitmap) : cv.getContext('2d').drawImage(d.bitmap, 0, 0); }
  const fmtV = (c, v) => c.type === 'range' ? (Math.abs(c.step) >= 1 ? String(Math.round(v)) : (+v).toFixed(c.step < 0.001 ? 4 : c.step < 0.01 ? 3 : 2)) : String(v);
  // 가운데를 범위 안으로 당겨 한쪽 끝에 붙어 멈추지 않게 한다.
  const sweepVal = (c, A, v0, ph) => { const m = c.max - c.min > 2 * A ? Math.min(c.max - A, Math.max(c.min + A, v0)) : v0; return Math.min(c.max, Math.max(c.min, m + A * Math.sin(ph))); };
  // 움직임 하나: { key, c, step(값이 띄엄띄엄인가), at(위상, 시작값) }. key를 주지 않으면 방향의 기본 손잡이.
  function motion(d, key) {
    const get = k => d.ctrls.find(c => c.key === k); let dk, A;
    if (d.dir === 'mirror') { const m = (get('motif') || {}).value; [dk, A] = m === 'hatch' ? ['gam', 40] : m === 'ring' ? ['rings', 3] : ['motif', 0]; } else [dk, A] = SWEEP[d.dir] || [];
    if (!key) key = dk; else if (key !== dk) A = undefined;
    const c = get(key); if (!c || LIGHT.has(key)) return null;
    if (c.type === 'select') { const vs = c.options.map(o => o[0]); return { key, c, step: true, at: (ph, v0 = c.value) => { const i0 = Math.max(0, vs.findIndex(v => String(v) === String(v0))); return vs[(i0 + Math.floor(ph / (2 * Math.PI) * vs.length)) % vs.length]; } }; }
    if (c.type !== 'range') return null;
    if (A === undefined) A = (c.max - c.min) * 0.2;
    const step = Math.abs(c.step) >= 1;
    return { key, c, step, at: (ph, v0 = c.value) => { const v = sweepVal(c, A, v0, ph); return step ? Math.round(v) : v; } };
  }
  const showV = (c, v) => c.type === 'select' ? String((c.options.find(o => String(o[0]) === String(v)) || [0, v])[1]) : fmtV(c, v);
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // 칸에 마우스를 올리면 손잡이가 움직이던 것: 사용자 261216 "호버링 시 자동 전환 애니메이션은 일단 제외"로 부르지 않는다(함수만 남김).
  function hoverMorph(t, cv, msgF) {
    let on = false, ph = 0;
    t.addEventListener('mouseenter', async () => {
      const d0 = t._d; if (!d0 || REDUCE) return; const M = motion(d0); if (!M) return;
      on = true; let prev = M.c.value;
      while (on) {
        ph += 0.22; const v = M.at(ph); if (M.step && String(v) === String(prev)) { await sleep(90); continue; } prev = v;
        try { const d = await run(Object.assign({}, msgF(), { ov: { [M.key]: v } }), 'hov', true); if (on) paint(cv, d); } catch (e) { break; }
      }
    });
    t.addEventListener('mouseleave', () => { on = false; if (ph) { ph = 0; run(msgF(), null, true).then(d => { if (!on) paint(cv, d); }, () => {}); } });
  }

  // ---------- 길(해시) ----------
  function parse() {
    const h = location.hash.replace(/^#/, '') || '/', [path, qs] = h.split('?'), q = Object.fromEntries(new URLSearchParams(qs || ''));
    return { seg: path.split('/').filter(Boolean), q };
  }
  const go = (h, replace) => { if (replace) history.replaceState(null, '', h); else location.hash = h; };
  // 누른 그림을 다음 화면으로 넘긴다(View Transition의 공유 요소). 지원하지 않는 브라우저는 그냥 넘어간다.
  let pick = null;
  const open = (h, cv) => { if (cv && cv.width > 1 && document.startViewTransition && !REDUCE) { pick = cv; cv.style.viewTransitionName = 'pick'; } go(h); };
  // 글자를 한 자씩 올라오게
  const letters = (el, txt) => { el.innerHTML = [...txt].map((ch, i) => `<span style="animation-delay:${i * 70}ms">${esc(ch)}</span>`).join(''); };
  window.addEventListener('hashchange', route);
  let cleanups = [];
  const onLeave = f => cleanups.push(f);
  function swap() {
    cleanups.forEach(f => f()); cleanups = []; clearQueue();
    const { seg, q } = parse(), r = seg[0] || 'list';
    for (const a of document.querySelectorAll('#top nav a')) a.classList.toggle('on', a.dataset.r === r);
    document.body.classList.toggle('solid', r !== 'list');
    if (r === 'grid') gridView(seg[1] || 'ALL', q); else if (r === 'studio') studioView(seg[1] || 'IT', +seg[2] || 1, q); else listView();
    window.scrollTo(0, 0); pick = null;
  }
  function route() {
    if (!document.startViewTransition || REDUCE) return swap();
    // 창이 숨어 있으면 전환이 취소된다(swap은 그대로 실행됨) → 취소를 오류로 남기지 않는다
    const vt = document.startViewTransition(swap); vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});
    vt.finished.catch(() => {}).finally(() => { for (const el of document.querySelectorAll('canvas')) el.style.viewTransitionName = ''; });
  }
  // 화면에 보일 때만 돌린다
  function whenVisible(el, cb) { const io = new IntersectionObserver(es => cb(es[0].isIntersecting)); io.observe(el); onLeave(() => io.disconnect()); }

  // ---------- 목록: 첫 화면 + 문법 띠 ----------
  function listView() {
    V.innerHTML = `<section class="hero" id="hero"><canvas></canvas><canvas></canvas>
      <div class="title"><b>Infinite Visual<br>Grammar Manual</b><i>Effect Library — Designing Infinity Within Finite Frames</i></div>
      <div class="spec"><div class="gcode" id="hg">&nbsp;</div><div class="gname" id="hn">&nbsp;</div><dl id="hd"></dl>
        <div class="acts"><button class="solid" id="hgo">이 그림 조절하기 <span class="ar">→</span></button><button data-h="#/grid/ALL">결과 모음 <span class="ar">→</span></button></div><div class="meter"><i id="hm"></i></div></div>
      <div class="cue">문법 네 개 · 시드마다 다른 그림 ↓</div></section><div id="grams"></div>
      <footer><div><b>Infinite Visual Grammar Manual</b>Effect Library v ${LIBV} (가안) · ED ${GV.ED} · DM ${GV.DM} · SS ${GV.SS} · IT ${GV.IT}</div></footer>`;
    for (const b of V.querySelectorAll('[data-h]')) b.onclick = () => go(b.dataset.h);
    hero($('#hero', V));
    const hz = $('#hero', V), onSc = () => { document.body.classList.toggle('solid', scrollY > innerHeight - 80); if (scrollY < innerHeight * 1.2) hz.style.setProperty('--sy', Math.round(scrollY)); }; addEventListener('scroll', onSc, { passive: true }); onLeave(() => removeEventListener('scroll', onSc));
    const box = $('#grams', V);
    for (const g of ORDER) {
      const S = T.GRAM[g], sec = document.createElement('section'); sec.className = 'gram';
      sec.innerHTML = `<div class="about"><div class="code">${[...g].map((ch, i) => `<span style="animation-delay:${i * 90}ms">${ch}</span>`).join('')}</div><div class="en">${esc(S.name)}</div><div class="ko">${esc(S.ko)}</div>
        <div class="rule">${esc(S.rule)}</div><div class="count"></div>
        <div class="go"><button class="solid" data-h="#/studio/${g}/${SHOW[g][0]}">조절 <span class="ar">→</span></button><button data-h="#/grid/${g}">결과 모음 <span class="ar">→</span></button></div></div><div class="ribbon"><div class="track"></div></div>`;
      box.appendChild(sec);
      for (const b of sec.querySelectorAll('[data-h]')) b.onclick = () => go(b.dataset.h);
      ribbon($('.ribbon', sec), g, $('.count', sec));
    }
    const um = document.createElement('section'); um.className = 'gram um';
    um.innerHTML = `<div class="about"><div class="code"><span>U</span><span style="animation-delay:90ms">M</span></div><div class="en">Uncertainty Margin</div><div class="ko">불확실성의 여백</div>
      <div class="rule">2판 코드 준비 중. 지금은 1판 포스터만 보인다.</div></div><div class="ribbon still"><div class="track">${[1, 2, 3].map(i => `<div class="t on"><img src="${POSTER('UM', i)}" alt="1판 UM0${i}"><div class="lb">1판 UM0${i}</div></div>`).join('')}</div></div>`;
    box.appendChild(um);
    const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } }, { threshold: 0.2 });
    for (const sct of box.children) seen.observe(sct); onLeave(() => seen.disconnect());
  }

  // 첫 화면: 대표 그림을 하나씩, 손잡이 하나를 시간에 따라 움직이며 그린다. 약 8초마다 다음 그림으로 넘어간다.
  // 첫 화면 (v0.2.5, 사용자 261216 "화질이 낮다", "그래픽이 뚝 끊기고 다음껄로 넘어가는 건 보기 안 좋다"):
  // - 화면 해상도(긴 변 × 기기 배율, 최대 2560)로 그린 열쇠 장면을 이어 붙인다. 두 캔버스를 겹쳐 앞 장면에서 다음 장면으로 서서히 넘긴다.
  //   그리는 속도가 느린 문법(ED)은 열쇠 장면을 적게, 빠른 문법은 많이 둔다. 장면이 늦으면 멈춘 채 기다리고, 건너뛰지 않는다.
  // - 한 그림의 움직임은 멈춘 상태에서 출발해 멈춘 상태로 끝난다(쉬운 곡선 u − sin 2πu / 2π, 양 끝 속도 0).
  //   다음 그림으로는 둘 다 멈춘 자리에서 겹쳐 넘어간다(1.4초).
  function hero(el) {
    const [A, B] = el.querySelectorAll('canvas'), xa = A.getContext('2d'), xb = B.getContext('2d');
    let k = 0, alive = true, vis = true, now = { g: 'IT', seed: 20, dir: '', frame: 'wide' };
    onLeave(() => { alive = false; });
    whenVisible(el, v => { vis = v; });
    const onVis = () => { if (document.hidden) vis = false; }; document.addEventListener('visibilitychange', onVis); onLeave(() => document.removeEventListener('visibilitychange', onVis));
    $('#hgo', el).onclick = () => open(`#/studio/${now.g}/${now.seed}?frame=${now.frame}${now.dir ? '&dir=' + now.dir : ''}`, A);
    const SLOT = REDUCE ? 0 : 9000, FADE = REDUCE ? 600 : 1400, ease = u => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);
    const put = (cv, x, bm) => { if (cv.width !== bm.width || cv.height !== bm.height) { cv.width = bm.width; cv.height = bm.height; } x.drawImage(bm, 0, 0); };
    const frameWait = () => new Promise(r => requestAnimationFrame(r));
    // B에 새 장면을 올리고 dur 동안 불투명도를 올린다. 끝나면 A에 옮겨 그리고 B를 비운다.
    async function fadeTo(bm, dur, smooth) {
      put(B, xb, bm); B.style.opacity = 0; let t = 0, last = performance.now();
      while (alive && t < 1) { const n = await frameWait(), dt = n - last; last = n; if (vis) t = Math.min(1, t + dt / Math.max(1, dur)); B.style.opacity = smooth ? t * t * (3 - 2 * t) : t; }
      put(A, xa, bm); B.style.opacity = 0; bm.close && bm.close();
    }
    // 한 그림 준비: 기본값으로 작게 한 번(손잡이 찾기) → 첫 장면을 화면 크기로 → 걸린 시간으로 열쇠 장면 수를 정한다.
    async function prepare() {
      for (;;) {
        const [g, seed] = HERO[k++ % HERO.length];
        const frame = innerWidth >= innerHeight ? 'wide' : 'a3', F = C.FRAMES[frame];
        const [w, h] = fitWH(F, Math.min(2560, Math.round(Math.max(innerWidth, innerHeight) * Math.max(1, devicePixelRatio || 1))));
        try {
          const base = await run({ g, seed, frame, w: 96, h: 96 }, null, true), M = REDUCE ? null : motion(base);
          const t0 = performance.now(), d0 = await run({ g, seed, frame, w, h }, null, true), one = performance.now() - t0;
          const per = Math.max(110, one / NW * 1.3), NK = M ? Math.max(10, Math.min(48, Math.round(SLOT / per))) : 1;
          const val = i => M.at(2 * Math.PI * ease(i / NK));
          return { g, seed, frame, F, w, h, M, d0, NK, val, dt: M ? Math.max(per, SLOT / NK) : 0 };
        } catch (e) { if (!alive) return null; await sleep(500); }
      }
    }
    const dl = (P, d, i) => `<dt>번호</dt><dd>${esc(d.id)}</dd>${P.M ? `<dt>움직이는 값</dt><dd>${esc(P.M.c.label)} = ${esc(showV(P.M.c, i ? P.val(i) : P.M.c.value))}</dd>` : ''}<dt>판형</dt><dd>${esc(P.F.label)} · ${d.w}×${d.h}</dd><dt>한 장 그리는 데</dt><dd>${d.ms} ms</dd>`;
    (async () => {
      let next = prepare(), first = true;
      while (alive) {
        const P = await next; if (!P || !alive) return;
        const S = T.GRAM[P.g]; now = { g: P.g, seed: P.seed, dir: P.d0.dir, frame: P.frame };
        letters($('#hg', el), P.g); $('#hn', el).textContent = `${S.name} · ${S.ko}`; $('#hd', el).innerHTML = dl(P, P.d0, 0); $('#hm', el).style.width = '0%';
        // 열쇠 장면을 미리 부른다(같은 값이 이어지면 다시 그리지 않고 그대로 둔다)
        const got = []; let prev = P.M ? P.M.c.value : null;
        for (let i = 1; i < P.NK; i++) { const v = P.val(i); if (P.M.step && String(v) === String(prev)) { got[i] = null; continue; } prev = v; got[i] = run({ g: P.g, seed: P.seed, frame: P.frame, w: P.w, h: P.h, ov: { [P.M.key]: v } }, null, true).catch(() => null); }
        next = prepare();   // 다음 그림은 이 그림의 장면 뒤에 줄 선다
        await fadeTo(P.d0.bitmap, first ? 900 : FADE, true); first = false;
        for (let i = 1; i < P.NK && alive; i++) {
          if (!got[i]) { await sleep(P.dt); continue; }
          const d = await got[i]; if (!d || !alive) continue;
          await fadeTo(d.bitmap, P.dt, false);
          $('#hd', el).innerHTML = dl(P, d, i); $('#hm', el).style.width = (100 * (i + 1) / P.NK) + '%';
        }
        $('#hm', el).style.width = '100%';
        if (REDUCE) await sleep(6000);
      }
    })();
  }

  // 문법 띠: 시드가 끝없이 이어지는 줄. 왼쪽으로 흐르고, 밀려난 칸은 다음 시드로 다시 그려 오른쪽 끝에 붙는다. 마우스를 올리면 멈춘다.
  function ribbon(box, g, countEl) {
    const track = $('.track', box), first = SHOW[g].slice(); let n = 0, made = 0, nextSeed = 1;
    let chain = Promise.resolve();
    const seedAt = () => (chain = chain.then(async () => { if (n < first.length) return first[n++]; n++; for (;;) { if (!first.includes(nextSeed)) { for (let j = 1; j <= 6; j++) listed(g, nextSeed + j); if (await listed(g, nextSeed)) break; } nextSeed++; } return nextSeed++; }));
    let alive = true, vis = false, hover = false, x = 0, v = 0, last = 0, raf = 0;
    onLeave(() => { alive = false; cancelAnimationFrame(raf); });
    const H = () => box.clientHeight, gap = 10;
    async function fillTile(t) {
      t.classList.remove('on'); t.dataset.seed = ''; const tok = (t._tok = (t._tok || 0) + 1);
      const seed = await seedAt(); if (!alive || t._tok !== tok) return;
      const cv = $('canvas', t), sz = Math.min(1000, Math.round(H() * Q));
      t.dataset.seed = seed; $('.lb', t).textContent = `${g} ${pad(seed)}`;
      t.onclick = () => open(`#/studio/${g}/${seed}`, t.classList.contains('on') && cv);
      const msg = { g, seed, frame: 'square', w: sz, h: sz }; t._msg = msg; t._d = null;
      run(msg).then(d => { if (!alive || +t.dataset.seed !== seed) return; paint(cv, d); t._d = d; t.classList.add('on'); $('.lb', t).textContent = d.id; made++; countEl.textContent = `이 띠에서 ${made}장째 · 방금 시드 ${pad(seed)}`; }, () => {});
    }
    const need = Math.ceil(box.clientWidth / (H() + gap)) + 2;
    for (let i = 0; i < need; i++) {
      const t = document.createElement('div'); t.className = 't'; t.tabIndex = 0; t.innerHTML = '<canvas></canvas><div class="lb"></div>';
      t.onkeydown = e => { if (e.key === 'Enter' && t.onclick) t.onclick(); };
      track.appendChild(t); fillTile(t);
    }
    box.onmouseenter = () => { hover = true; }; box.onmouseleave = () => { hover = false; };
    whenVisible(box, s => { vis = s; if (s && !raf && alive) { last = 0; raf = requestAnimationFrame(step); } });
    function step(t) {
      raf = 0; if (!alive || !vis) return;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      const target = REDUCE || hover ? 0 : 26; v += (target - v) * Math.min(1, dt * 3); x -= v * dt;
      const w = H() + gap;
      if (-x >= w) { x += w; const t0 = track.firstElementChild; track.appendChild(t0); fillTile(t0); }
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      raf = requestAnimationFrame(step);
    }
  }

  // ---------- 결과 모음(그리드): 내려가면 계속 그린다 ----------
  function gridView(g, q) {
    const frame = q.frame || 'square', start = Math.max(1, +q.start || 1), F = C.FRAMES[frame], per = 24;
    V.innerHTML = `<div class="gbar"><div class="tabs">${['ALL', ...ORDER].map(k => `<button data-g="${k}" class="${k === g ? 'on' : ''}">${k === 'ALL' ? '전체' : k}</button>`).join('')}</div>
      <label>판형 <select id="gf">${Object.entries(C.FRAMES).map(([k, f]) => `<option value="${k}" ${k === frame ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</select></label>
      <label>시드부터 <input id="gs" type="number" min="1" value="${start}"></label><span class="n" id="gc"></span></div><div class="grid"></div><div class="sentinel"></div>`;
    const G = $('.grid', V); G.style.setProperty('--tile', frame === 'wide' ? '360px' : frame === 'a3' ? '220px' : '260px');
    const set = o => go(`#/grid/${o.g || g}?frame=${o.frame || frame}&start=${o.start || start}`);
    for (const b of V.querySelectorAll('[data-g]')) b.onclick = () => set({ g: b.dataset.g });
    $('#gf', V).onchange = e => set({ frame: e.target.value }); $('#gs', V).onchange = e => set({ start: Math.max(1, +e.target.value || 1) });
    let n = 0, made = 0, alive = true; onLeave(() => { alive = false; });
    const next = {}, chains = {};
    const take = gg => (chains[gg] = (chains[gg] || Promise.resolve()).then(async () => { let s = next[gg] ?? start; for (;;) { for (let j = 1; j <= 6; j++) listed(gg, s + j, frame); if (await listed(gg, s, frame)) break; s++; } next[gg] = s + 1; return s; }));
    let long = 0;   // 첫 칸의 실제 폭으로 정한다
    const add = () => {
      for (let k = 0; k < per; k++, n++) {
        const gg = g === 'ALL' ? ORDER[n % 4] : g;
        const t = document.createElement('div'); t.className = 'tile'; t.tabIndex = 0; t.style.aspectRatio = `${F.W}/${F.H}`;
        t.innerHTML = `<canvas></canvas><div class="cap"><b>${gg}</b></div>`; G.appendChild(t);
        if (!long) { const tw = t.clientWidth || 360; long = Math.min(1400, Math.round((F.W >= F.H ? tw : tw * F.H / F.W) * Q)); }
        take(gg).then(seed => { if (!alive) return;
        t.onclick = () => open(`#/studio/${gg}/${seed}?frame=${frame}`, t.classList.contains('on') && $('canvas', t)); t.onkeydown = e => { if (e.key === 'Enter' && t.onclick) t.onclick(); };
        const [w, h] = fitWH(F, long), msg = { g: gg, seed, frame, w, h };
        run(msg).then(d => {
          if (!alive) return; paint($('canvas', t), d); t._d = d; t.classList.add('on'); made++;
          $('.cap', t).innerHTML = `<b>${esc(d.id)}</b>${esc(T.GRAM[gg].ko)}`; t.title = cleanDesc(d.desc); $('#gc', V).textContent = `${made}장 그림 · 내려가면 계속`;
        }, () => {});
        });
      }
    };
    add();
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting && queue.length < per) add(); }, { rootMargin: '900px' });
    io.observe($('.sentinel', V)); onLeave(() => io.disconnect());
  }

  // ---------- 조절 ----------
  function studioView(g, seed, q) {
    if (!T.GRAM[g]) g = 'IT';
    const S = T.GRAM[g]; let frame = q.frame || 'square', dir = q.dir || '', ov = {};
    try { if (q.ov) ov = JSON.parse(decodeURIComponent(escape(atob(q.ov)))); } catch (e) { ov = {}; }
    V.innerHTML = `<div class="studio"><div class="stage"><div class="frame"><canvas id="big"></canvas><canvas id="ghost" class="ghost" aria-hidden="true"></canvas><div class="busy" id="busy"></div></div><div class="hist" id="hist"></div></div><aside class="side">
      <div class="gcode">${g}</div><div class="gname">${esc(S.name)} · ${esc(S.ko)}</div><div class="rule">${esc(S.rule)}</div>
      <h3>시드</h3><div class="seed"><button id="sp" aria-label="이전 시드">←</button><input id="sn" type="number" min="1" value="${seed}" aria-label="시드"><button id="sx" aria-label="다음 시드">→</button><button id="sr">무작위</button></div>
      <div class="sel"><label for="sd">방향</label><select id="sd"><option value="">시드대로</option>${S.dirs.map(d => `<option value="${d}" ${d === dir ? 'selected' : ''}>${DIRLAB[d]}</option>`).join('')}</select>
      <label for="sf">판형</label><select id="sf">${Object.entries(C.FRAMES).map(([k, f]) => `<option value="${k}" ${k === frame ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</select></div>
      <h3>움직이기</h3><div class="play"><select id="pk" aria-label="움직일 값"></select><button id="pb">▶ 재생</button></div>
      <h3>조절</h3><div id="ctls"></div>
      <div class="btns"><button class="solid" id="bp">PNG 내보내기</button><button id="b0">처음 값으로</button><button id="bj">기록 JSON</button></div>
      <div class="desc" id="desc"></div>
      <h3>1판 포스터</h3><div class="posters">${[1, 2, 3].map(i => `<div><img src="${POSTER(g, i)}" alt="1판 ${g}0${i}"><div>${g}0${i}</div></div>`).join('')}</div>
    </aside></div>`;
    const big = $('#big', V), busy = $('#busy', V), stage = $('.frame', V); let last = null, built = '', ctrls = [], alive = true;
    const url = () => { const o = Object.keys(ov).length ? '&ov=' + btoa(unescape(encodeURIComponent(JSON.stringify(ov)))) : ''; go(`#/studio/${g}/${seed}?frame=${frame}${dir ? '&dir=' + dir : ''}${o}`, true); };
    const box = () => { const F = C.FRAMES[frame], W = stage.clientWidth - 48, H = stage.clientHeight - 48, s = Math.min(W / F.W, H / F.H); return [F.W * s, F.H * s]; };
    const size = k => { const [w, h] = box(), m = k * Q; return [Math.max(64, Math.round(w * m)), Math.max(64, Math.round(h * m))]; };
    const fitCss = () => { const [w, h] = box(); big.style.width = Math.round(w) + 'px'; big.style.height = Math.round(h) + 'px'; };
    [...$('.side', V).children].forEach((el, i) => el.style.setProperty('--i', i));
    // 앞 화면에서 누른 그림을 자리 잡아 두면 그 그림이 커지며 넘어온다.
    if (pick) {
      fitCss(); const [w, h] = size(1), src = pick, x = big.getContext('2d'); big.width = w; big.height = h;
      let sw = src.width, sh = src.height; if (sw / sh > w / h) sw = sh * w / h; else sh = sw * h / w;
      try { x.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h); big.style.viewTransitionName = 'pick'; } catch (e) { }
    }
    const ghost = $('#ghost', V);
    function snap() { if (REDUCE || !big.width) return; ghost.width = big.width; ghost.height = big.height; ghost.style.width = big.style.width; ghost.style.height = big.style.height; ghost.getContext('2d').drawImage(big, 0, 0); ghost.className = 'ghost show'; }
    const fade = () => { if (ghost.classList.contains('show')) requestAnimationFrame(() => ghost.classList.add('go')); };
    // k: 해상도 배율(움직이는 동안은 낮춘다). commit: 다 그린 뒤 기록 줄에 남긴다.
    function draw(k = 1, commit = false, trans = false) {
      const [w, h] = size(k); busy.textContent = '그리는 중…'; fitCss(); if (trans) snap();
      return run({ g, seed, dir, frame, w, h, ov }, 'studio', true).then(d => {
        if (!alive) return; last = d; ctrls = d.ctrls; paint(big, d); fitCss(); if (trans) fade(); busy.textContent = `${d.w}×${d.h} · ${d.ms} ms`;
        $('#desc', V).innerHTML = `<b>${esc(d.id)}</b> · ${esc(DIRLAB[d.dir] || d.dir)} · ${esc(C.FRAMES[frame].label)}<br>${esc(cleanDesc(d.desc))}<br>문법 파일 v ${esc(d.version)} · 라이브러리 v ${LIBV}`;
        const sig = g + d.dir + d.ctrls.map(c => c.key).join(); if (sig !== built) { build(d.ctrls); built = sig; } else sync(d.ctrls);
        if (commit) remember();
        return d;
      }, e => { if (e.message !== 'superseded' && alive) busy.textContent = '오류: ' + e.message.split('\n')[0]; });
    }
    function build(cs) {
      const bx = $('#ctls', V); bx.innerHTML = '';
      for (const c of cs) {
        const el = document.createElement('div'); el.className = 'ctl' + (ov[c.key] !== undefined ? ' mod' : ''); el.dataset.key = c.key; const id = 'c_' + c.key;
        if (c.type === 'range') el.innerHTML = `<div class="lab"><label for="${id}">${esc(c.label)}</label><span>${fmtV(c, c.value)}</span></div><input id="${id}" type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}">`;
        else if (c.type === 'select') el.innerHTML = `<div class="lab"><label for="${id}">${esc(c.label)}</label><span></span></div><select id="${id}">${c.options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(c.value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
        else el.innerHTML = `<div class="lab"><label><input id="${id}" type="checkbox" ${c.value ? 'checked' : ''}> ${esc(c.label)}</label><span></span></div>`;
        const inp = $('input,select', el), val = () => c.type === 'range' ? +inp.value : c.type === 'check' ? inp.checked : inp.value;
        inp.addEventListener('input', () => { stop(); ov[c.key] = val(); el.classList.add('mod'); if (c.type === 'range') $('.lab span:last-child', el).textContent = fmtV(c, val()); draw(c.type === 'range' ? 0.5 : 1); });
        inp.addEventListener('change', () => { ov[c.key] = val(); url(); draw(1, true); });
        bx.appendChild(el);
      }
      const pk = $('#pk', V), keep = pk.value;
      pk.innerHTML = `<option value="seed">시드 넘기기</option>` + cs.filter(c => (c.type === 'range' || c.type === 'select') && !LIGHT.has(c.key)).map(c => `<option value="${c.key}">${esc(c.label)}</option>`).join('');
      const m = last && motion(last); pk.value = [...pk.options].some(o => o.value === keep) ? keep : m ? m.key : 'seed';
    }
    function sync(cs) { for (const c of cs) { const el = $(`.ctl[data-key="${c.key}"]`, V); if (!el || (ov[c.key] !== undefined && !el.classList.contains('live'))) continue; const inp = $('input,select', el); if (c.type === 'range') { inp.value = c.value; $('.lab span:last-child', el).textContent = fmtV(c, c.value); } else if (c.type === 'check') inp.checked = !!c.value; else inp.value = c.value; } }

    // 움직이기: 고른 손잡이를 사인 곡선으로 오가게 하거나, 시드를 하나씩 넘긴다.
    let playing = false;
    function stop() {
      if (!playing) return; playing = false; $('#pb', V).textContent = '▶ 재생'; $('#pb', V).classList.remove('on');
      for (const el of V.querySelectorAll('.ctl.live')) el.classList.remove('live');
      url(); draw(1, true);
    }
    async function play() {
      const key = $('#pk', V).value; playing = true; $('#pb', V).textContent = '■ 멈춤'; $('#pb', V).classList.add('on');
      if (key === 'seed') { while (playing && alive) { seed = await stepSeed(g, seed, 1, frame); $('#sn', V).value = seed; ov = {}; built = ''; await draw(0.75, false, true); await new Promise(r => setTimeout(r, 900)); } return; }
      const c = ctrls.find(x => x.key === key); if (!c) { stop(); return; }
      const M = last && motion(last, key); if (!M) { stop(); return; }
      const el = $(`.ctl[data-key="${key}"]`, V), inp = $('input,select', el), v0 = ov[key] ?? c.value; let ph = 0, prev = v0;
      el.classList.add('live', 'mod');
      while (playing && alive) {
        ph += 0.11; const v = M.at(ph, v0); if (M.step && String(v) === String(prev)) { await sleep(120); continue; } prev = v;
        ov[key] = v; inp.value = v; if (c.type === 'range') $('.lab span:last-child', el).textContent = fmtV(c, v);
        await draw(0.6);
      }
    }
    $('#pb', V).onclick = () => playing ? stop() : play();
    $('#pk', V).onchange = () => { if (playing) { stop(); } };

    // 기록 줄: 다 그린 상태를 작은 그림으로 남긴다. 누르면 그 상태로 돌아간다.
    const hist = $('#hist', V), states = [];
    function remember() {
      const st = { seed, dir, frame, ov: JSON.parse(JSON.stringify(ov)) }, sig = JSON.stringify(st);
      if (states.length && states[states.length - 1].sig === sig) return;
      const th = document.createElement('canvas'), r = big.width / big.height; th.height = 120; th.width = Math.round(120 * r);
      th.getContext('2d').drawImage(big, 0, 0, th.width, th.height); th.title = `${last.id} · ${Object.keys(ov).length ? '조절함' : '처음 값'}`;
      states.push({ sig, st }); hist.appendChild(th); if (states.length > 30) { states.shift(); hist.firstElementChild.remove(); }
      for (const x of hist.children) x.classList.remove('cur'); th.classList.add('cur'); th.scrollIntoView({ block: 'nearest', inline: 'end' });
      th.onclick = () => { const s = states.find(x => x.sig === sig); if (!s) return; stop(); ({ seed, dir, frame } = s.st); ov = JSON.parse(JSON.stringify(s.st.ov)); $('#sn', V).value = seed; $('#sd', V).value = dir; $('#sf', V).value = frame; built = ''; url(); draw(1, false, true).then(() => { for (const x of hist.children) x.classList.toggle('cur', x === th); }); };
    }

    const reseed = s => { stop(); seed = Math.max(1, s); $('#sn', V).value = seed; ov = {}; built = ''; url(); draw(1, true, true); };
    const hop = (s, d) => stepSeed(g, s, d, frame).then(reseed);
    $('#sp', V).onclick = () => hop(seed, -1); $('#sx', V).onclick = () => hop(seed, 1); $('#sr', V).onclick = () => hop(Math.floor(Math.random() * 9999), 1);
    $('#sn', V).onchange = e => reseed(+e.target.value || 1);
    $('#sd', V).onchange = e => { stop(); dir = e.target.value; ov = {}; built = ''; url(); draw(1, true, true); };
    $('#sf', V).onchange = e => { stop(); frame = e.target.value; ov = {}; built = ''; url(); draw(1, true, true); };
    $('#b0', V).onclick = () => { stop(); ov = {}; built = ''; url(); draw(1, true, true); };
    const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
    const base = () => `IVG_${last ? last.id : g + seed}_${last ? last.dir : dir}_${frame}${Object.keys(ov).length ? '_조절' : ''}`;
    $('#bp', V).onclick = () => { stop(); const F = C.FRAMES[frame]; busy.textContent = `${F.export[0]}×${F.export[1]} 내보내는 중…`; run({ g, seed, dir, frame, ov, export: true }).then(d => { dl(d.blob, base() + `_${d.w}x${d.h}.png`); busy.textContent = `내보냄 ${d.w}×${d.h} · ${d.ms} ms`; }, e => { busy.textContent = '오류: ' + e.message.split('\n')[0]; }); };
    $('#bj', V).onclick = () => { if (!last) return; dl(new Blob([JSON.stringify(record(last), null, 1)], { type: 'application/json' }), base() + '.json'); };
    function record(d) { return { library: 'Infinite Visual Grammar Manual · Effect Library', libraryVersion: LIBV, grammar: g, id: d.id, seed, dir: d.dir, dirKo: d.dirKo, frame, export: C.FRAMES[frame].export, grammarVersion: d.version, overrides: ov, controls: Object.fromEntries(d.ctrls.map(c => [c.key, c.value])), fit: d.fit, describe: d.desc, time: new Date().toISOString() }; }
    const onKey = e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; if (e.key === 'ArrowLeft') hop(seed, -1); if (e.key === 'ArrowRight') hop(seed, 1); if (e.key === ' ') { e.preventDefault(); playing ? stop() : play(); } };
    const onRs = () => fitCss();
    window.addEventListener('keydown', onKey); window.addEventListener('resize', onRs);
    onLeave(() => { alive = false; playing = false; window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onRs); });
    draw(1, true);
  }
  window.IVGLIB = { run, go, VERSION: LIBV };   // 녹화 · 점검용
  route();
})();
