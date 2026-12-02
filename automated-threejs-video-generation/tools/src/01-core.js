/* ==========================================================================
   01 · CORE — utilitários, linha do tempo (paradas) e estado global
   (parte do TEMPLATE FIXO: não precisa mexer para trocar de episódio)
   ========================================================================== */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const $ = (id) => document.getElementById(id);
const fmtTime = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); };

/* ---- estado global ---- */
const S = {
  ep: null,            // configuração do episódio (JSON)
  assets: {},          // arquivo -> dataURI / objectURL
  images: {},          // id -> HTMLImageElement
  tl: null,            // linha do tempo calculada
  audio: { buffer: null, el: null, url: null, offset: 0, name: '' },
  world: null,
  t: 0, playing: false, recording: false, cancel: false,
  size: { w: 540, h: 960 },
};

/* ---- trapézio de velocidade: acelera, cruza, desacelera (posição normalizada) ---- */
function trapezoid(u, ta = 0.16, td = 0.22) {
  u = clamp(u);
  const vmax = 1 / (1 - (ta + td) / 2);
  if (u < ta) return vmax * u * u / (2 * ta);
  if (u < 1 - td) return vmax * (ta / 2 + (u - ta));
  return 1 - vmax * (1 - u) * (1 - u) / (2 * td);
}

/* ---- Linha do tempo: converte capítulos (paradas) em posição do personagem ---- */
function buildTimeline(ep) {
  const sc = ep.scene || {};
  const sp = sc.walkSpeed || 1.7;
  const minDist = sc.minStopSpacing || 5.0;
  const dur = ep.meta.duration;
  const chapters = ep.chapters.slice().sort((a, b) => a.start_time - b.start_time);
  const segs = [];
  let D = 0, prevT = 0;
  chapters.forEach((c, i) => {
    const wd = Math.max(0.6, c.start_time - prevT);
    const dist = Math.max(minDist, wd * sp);
    segs.push({ t0: prevT, t1: c.start_time, d0: D, d1: D + dist, walk: true });
    D += dist;
    c._D = D; c._z = -D; c._index = i;
    c._side = c.side === 'left' ? -1 : 1;
    segs.push({ t0: c.start_time, t1: c.end_time, d0: D, d1: D, walk: false });
    prevT = c.end_time;
  });
  let total = D;
  if (prevT < dur + 20) {
    const wd = dur + 20 - prevT;
    segs.push({ t0: prevT, t1: dur + 20, d0: D, d1: D + wd * sp * 0.9, walk: true, tail: true });
    total = D + wd * sp * 0.9;
  }
  const distAt = (t) => {
    if (t <= 0) return 0;
    for (const s of segs) {
      if (t >= s.t0 && t < s.t1) {
        const u = (t - s.t0) / (s.t1 - s.t0);
        if (!s.walk) return s.d0;
        return s.d0 + (s.d1 - s.d0) * (s.tail ? clamp(u) : trapezoid(u));
      }
    }
    return total;
  };
  const speedAt = (t) => { const h = 1 / 60; return Math.max(0, (distAt(t + h) - distAt(t - h)) / (2 * h)); };
  // peso (0..1) de cada parada: câmera vira para o muro / personagem para
  const LEAD = (sc.cameraLead || 1.25), TAIL = (sc.cameraTail || 1.0);
  const weightOf = (c, t) => {
    const s = c.start_time, e = c.end_time;
    if (t < s - LEAD || t > e + TAIL) return 0;
    if (t < s) return smoother((t - (s - LEAD)) / LEAD);
    if (t <= e) return 1;
    return 1 - smoother((t - e) / TAIL);
  };
  const active = (t) => {
    let best = null, bw = 0;
    for (const c of chapters) { const w = weightOf(c, t); if (w > bw) { bw = w; best = c; } }
    return { ch: best, w: bw };
  };
  return { chapters, segs, distAt, speedAt, weightOf, active, totalDist: total };
}
