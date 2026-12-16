/* Effect Library 그리기 일꾼 — 문법 파일을 그대로 불러 OffscreenCanvas에 그린다. */
importScripts('lib/ivg2-core.js', 'lib/ivg2-ed3.js', 'lib/ivg2-dm.js', 'lib/ivg2-ss.js', 'lib/ivg2-it.js', 'lib/ivg2-um.js', 'tune.js');
const C = self.IVG2, T = self.IVG2LIB;
self.onmessage = async e => {
  const m = e.data;
  try {
    const F = C.FRAMES[m.frame], S = T.GRAM[m.g];
    // 방향을 고르지 않으면 문법 파일의 'mix' 규칙을 그대로 쓴다(시트 · 기록의 시드와 같은 그림). ED는 남은 방향이 하나다.
    const want = m.g === 'ED' ? 'mirror' : (m.dir || 'mix');
    const { P, L, ctrls } = T.make(m.g, want, m.seed, F, m.ov), dir = P.dir;
    let w = m.w, h = m.h;
    if (m.export) { w = F.export[0]; h = F.export[1]; }
    const cv = new OffscreenCanvas(w, h), st = L.render(cv.getContext('2d'), P, F, w, h);
    const out = { job: m.job, ok: true, g: m.g, dir, seed: m.seed, frame: m.frame, id: L.id(m.seed), version: L.VERSION, desc: L.describe(P), dirKo: L.KO[dir], fit: P.fit || null, ctrls, ms: st.ms, w, h, ov: m.ov || {} };
    if (m.export) { out.blob = await cv.convertToBlob({ type: 'image/png' }); self.postMessage(out); }
    else { out.bitmap = cv.transferToImageBitmap(); self.postMessage(out, [out.bitmap]); }
  } catch (err) { self.postMessage({ job: m.job, ok: false, error: String(err && err.stack || err) }); }
};
