/* ==========================================================================
   04 · OUTPUT — renderização determinística (t → quadro) + legendas/HUD
   + gravação FRAME A FRAME a 30 fps (WebCodecs + mp4-muxer → MP4 H.264/AAC)
   Cada quadro é calculado a partir de t = i / 30: independe da velocidade da máquina.
   (parte do TEMPLATE FIXO)
   ========================================================================== */
const R = { renderer: null, scene: null, glc: null, out: null, octx: null, bloom: null, bctx: null, vig: null, noise: null, grain: null };

function initRenderer() {
  R.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.renderer.setPixelRatio(1);
  R.renderer.outputColorSpace = THREE.SRGBColorSpace;
  R.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  R.renderer.toneMappingExposure = 1.0;
  R.glc = R.renderer.domElement;
  R.scene = new THREE.Scene();
  R.out = $('out'); R.octx = R.out.getContext('2d');
  R.bloom = makeCanvas(8, 8); R.bctx = R.bloom.getContext('2d');
  R.noise = makeCanvas(256, 256);
  const ng = R.noise.getContext('2d'), id = ng.createImageData(256, 256), r = rng(5);
  for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  ng.putImageData(id, 0, 0);
  R.grain = R.octx.createPattern(R.noise, 'repeat');
}

function setSize(w, h) {
  S.size = { w, h };
  R.renderer.setSize(w, h, false);
  R.out.width = w; R.out.height = h;
  R.bloom.width = Math.round(w / 4); R.bloom.height = Math.round(h / 4);
  R.vig = makeCanvas(w, h);
  const g = R.vig.getContext('2d');
  const gr = g.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.25, w / 2, h * 0.5, h * 0.72);
  gr.addColorStop(0, 'rgba(0,8,16,0)'); gr.addColorStop(1, 'rgba(0,6,14,0.62)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (S.world) { S.world.cam.aspect = w / h; S.world.cam.updateProjectionMatrix(); }
}

function mountWorld() {
  if (S.world) { R.scene.remove(S.world.root); S.world.dispose(); }
  S.tl = buildTimeline(S.ep);
  S.ep.chapters.forEach(c => { delete c._sched; });
  S.world = buildWorld(S.ep, S.tl);
  R.scene.add(S.world.root);
  R.scene.fog = new THREE.FogExp2(S.world.fogColor, 0.052);
  R.scene.background = S.world.fogColor;
  S.world.cam.aspect = S.size.w / S.size.h; S.world.cam.updateProjectionMatrix();
}

/* ---- HUD / legendas ---- */
function textStroke(g, txt, x, y, fill, stroke, lw) {
  g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(txt, x, y); g.fillStyle = fill; g.fillText(txt, x, y);
}
function drawCaption(g, W, H, s, t) {
  const tr = S.ep.transcript || [];
  let cue = null;
  for (const c of tr) if (t >= c.start && t < c.end) { cue = c; break; }
  if (!cue) return;
  const fs = Math.round(52 * s);
  g.font = `800 ${fs}px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  const maxW = W * 0.86, words = cue.text.split(' ').filter(Boolean);
  const lines = []; let cur = [];
  for (const w of words) { const test = cur.concat(w).join(' '); if (g.measureText(test).width > maxW && cur.length) { lines.push(cur); cur = [w]; } else cur.push(w); }
  if (cur.length) lines.push(cur);
  const prog = (t - cue.start) / Math.max(0.2, cue.end - cue.start);
  const hi = Math.min(words.length - 1, Math.floor(prog * words.length * 1.08));
  const lh = fs * 1.2, total = lines.length * lh;
  const a = smooth((t - cue.start) / 0.12) * (1 - smooth((t - (cue.end - 0.1)) / 0.1));
  const cy = H * 0.835;
  g.globalAlpha = a * 0.55; g.fillStyle = '#05080c';
  let bw = 0; lines.forEach(l => { bw = Math.max(bw, g.measureText(l.join(' ')).width); });
  rrect(g, W / 2 - bw / 2 - 28 * s, cy - total / 2 - 14 * s, bw + 56 * s, total + 28 * s, 22 * s); g.fill();
  g.globalAlpha = a;
  let idx = 0;
  lines.forEach((l, li) => {
    const lw = g.measureText(l.join(' ')).width, sp = g.measureText(' ').width;
    let x = W / 2 - lw / 2; const y = cy - total / 2 + lh * li + lh / 2;
    l.forEach(w => {
      const fill = idx < hi ? '#ffffff' : idx === hi ? '#ffd36b' : 'rgba(255,255,255,0.6)';
      textStroke(g, w, x, y, fill, 'rgba(0,0,0,.85)', 7 * s);
      x += g.measureText(w).width + sp; idx++;
    });
  });
  g.globalAlpha = 1;
}
function drawHUD(g, W, H, s, t, info) {
  const ep = S.ep, dur = ep.meta.duration;
  // título de abertura
  const iu = (ep.scene && ep.scene.introTitleUntil) || 3.6;
  const ia = smooth(t / 0.7) * (1 - smooth((t - (iu - 0.7)) / 0.7));
  if (ia > 0.01) {
    g.globalAlpha = ia; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const grd = g.createLinearGradient(0, H * 0.08, 0, H * 0.42); grd.addColorStop(0, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H * 0.45);
    g.font = `800 ${34 * s}px ${SANS}`; g.fillStyle = '#ff9c63';
    g.fillText((ep.meta.series || '').split('').join('\u200A'), W / 2, H * 0.13, W * 0.9);
    g.font = `900 ${96 * s}px ${SERIF}`;
    const words = (ep.meta.title || '').split(' '); const lines = []; let cur = '';
    for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (g.measureText(tt).width > W * 0.86 && cur) { lines.push(cur); cur = w; } else cur = tt; }
    if (cur) lines.push(cur);
    lines.forEach((l, i) => textStroke(g, l, W / 2, H * 0.2 + i * 104 * s + (1 - ia) * 20 * s, '#fff', 'rgba(0,0,0,.6)', 8 * s));
    g.font = `500 ${34 * s}px ${SANS}`; g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillText(ep.meta.subtitle || '', W / 2, H * 0.2 + lines.length * 104 * s + 14 * s, W * 0.9);
    g.globalAlpha = 1;
  }
  // chip de capítulo
  if (info && info.ch && info.w > 0.02) {
    const c = info.ch, a = smooth(info.w);
    g.globalAlpha = a; g.textAlign = 'left'; g.textBaseline = 'middle';
    const label = `CAP. ${String(c.number || c._index + 1).padStart(2, '0')}/${String(S.tl.chapters.length).padStart(2, '0')}  ·  ${String(c.kicker || '').toUpperCase()}`;
    g.font = `800 ${28 * s}px ${SANS}`;
    const w = g.measureText(label).width + 44 * s;
    const pal = (ep.scene && ep.scene.palette) || {};
    g.fillStyle = pal.accent || '#c8321e'; rrect(g, 54 * s, 70 * s - (1 - a) * 12 * s, w, 56 * s, 14 * s); g.fill();
    g.fillStyle = '#fff'; g.fillText(label, 76 * s, 98 * s - (1 - a) * 12 * s);
    g.globalAlpha = 1;
  }
  // barra de progresso
  const bx = 54 * s, bw = W - 108 * s, by = H - 78 * s, bh = 8 * s;
  g.fillStyle = 'rgba(255,255,255,.18)'; rrect(g, bx, by, bw, bh, bh / 2); g.fill();
  S.tl.chapters.forEach(c => { g.fillStyle = 'rgba(255,150,90,.55)'; g.fillRect(bx + bw * c.start_time / dur, by, Math.max(2, bw * (c.end_time - c.start_time) / dur), bh); });
  g.fillStyle = '#fff'; rrect(g, bx, by, bw * clamp(t / dur), bh, bh / 2); g.fill();
  g.beginPath(); g.arc(bx + bw * clamp(t / dur), by + bh / 2, 11 * s, 0, TAU); g.fill();
  g.font = `600 ${24 * s}px ${SANS}`; g.fillStyle = 'rgba(255,255,255,.85)'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillText(fmtTime(t), bx, by - 16 * s); g.textAlign = 'right'; g.fillText(fmtTime(dur), bx + bw, by - 16 * s);
  g.textAlign = 'center'; g.font = `500 ${20 * s}px ${SANS}`; g.fillStyle = 'rgba(255,255,255,.55)';
  g.fillText((ep.meta.sourceTitle || ''), W / 2, H - 28 * s, W * 0.9);
}

/* ---- um quadro completo: função pura de (t, índice) ---- */
function renderAt(t, frameIndex = 0) {
  const { w: W, h: H } = S.size, s = W / 1080;
  const info = S.world.update(t);
  R.renderer.render(R.scene, S.world.cam);
  const g = R.octx;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
  g.drawImage(R.glc, 0, 0, W, H);
  // bloom barato
  const bg = R.bctx; bg.clearRect(0, 0, R.bloom.width, R.bloom.height);
  bg.filter = 'brightness(0.62) contrast(3.2) blur(1.5px)'; bg.drawImage(R.glc, 0, 0, R.bloom.width, R.bloom.height); bg.filter = 'none';
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; g.drawImage(R.bloom, 0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.drawImage(R.vig, 0, 0);
  // grão (determinístico por quadro)
  const hx = hash2(frameIndex, 1) % 256, hy = hash2(frameIndex, 2) % 256;
  g.save(); g.globalAlpha = 0.045; g.globalCompositeOperation = 'overlay'; g.translate(-hx, -hy); g.fillStyle = R.grain; g.fillRect(0, 0, W + 256, H + 256); g.restore();
  drawHUD(g, W, H, s, t, info);
  drawCaption(g, W, H, s, t);
  // fade de entrada / saída
  const dur = S.ep.meta.duration;
  const fa = (1 - smooth(t / 0.5)) + smooth((t - (dur - 0.45)) / 0.45);
  if (fa > 0.001) { g.globalAlpha = clamp(fa); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
}

/* ==========================================================================
   GRAVAÇÃO FRAME A FRAME — 30 fps fixos, independente da máquina
   ========================================================================== */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function pickAvc(w, h, fps, bitrate) {
  const cands = ['avc1.640033', 'avc1.64002A', 'avc1.640028', 'avc1.4D0033', 'avc1.4D0028', 'avc1.42003E', 'avc1.42001F'];
  for (const codec of cands) {
    try {
      const cfg = { codec, width: w, height: h, bitrate, framerate: fps, avc: { format: 'avc' } };
      const r = await VideoEncoder.isConfigSupported(cfg);
      if (r.supported) return cfg;
    } catch (e) { /* tenta o próximo */ }
  }
  return null;
}

async function renderAudioTrack(durationSec) {
  const sr = 48000;
  const off = new OfflineAudioContext(2, Math.ceil(durationSec * sr), sr);
  const src = off.createBufferSource(); src.buffer = S.audio.buffer; src.connect(off.destination);
  const o = S.audio.offset || 0;
  if (o >= 0) src.start(0, o, durationSec); else src.start(-o, 0, durationSec + o);
  return await off.startRendering();
}

async function exportMP4(opts, onProgress, log) {
  if (!('VideoEncoder' in window) || !window.Mp4Muxer) throw new Error('Este navegador não suporta WebCodecs. Use Chrome, Edge ou outro navegador baseado em Chromium (versão 94+).');
  const fps = S.ep.meta.fps || 30;            // 30 fps fixos
  const dur = S.ep.meta.duration;
  const total = Math.round(dur * fps);
  const { w, h } = opts;
  const prev = { ...S.size };
  setSize(w, h);
  const bitrate = opts.bitrate || (w * h >= 1920 * 1080 ? 14e6 : w * h >= 1280 * 720 ? 8e6 : 4e6);
  const vcfg = await pickAvc(w, h, fps, bitrate);
  if (!vcfg) { setSize(prev.w, prev.h); throw new Error('Nenhuma configuração H.264 suportada para ' + w + '×' + h + '. Tente uma resolução menor.'); }
  log('Codec de vídeo: ' + vcfg.codec + ' · ' + w + '×' + h + ' · ' + fps + ' fps · ' + (bitrate / 1e6).toFixed(1) + ' Mbps');

  let audioCfg = null;
  if (S.audio.buffer && 'AudioEncoder' in window) {
    const ac = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 };
    try { const r = await AudioEncoder.isConfigSupported(ac); if (r.supported) audioCfg = ac; } catch (e) { /* sem áudio */ }
    if (!audioCfg) log('AAC não suportado neste navegador — o MP4 sairá sem áudio.');
  }
  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width: w, height: h, frameRate: fps },
    audio: audioCfg ? { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } : undefined,
    fastStart: 'in-memory',
  });
  let encErr = null;
  const venc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { encErr = e; } });
  venc.configure(vcfg);

  const t0 = performance.now();
  try {
    for (let i = 0; i < total; i++) {
      if (S.cancel) throw new Error('Gravação cancelada.');
      if (encErr) throw encErr;
      const t = i / fps;                       // tempo exato do quadro
      renderAt(t, i);
      const frame = new VideoFrame(R.out, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      venc.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      while (venc.encodeQueueSize > 6) await sleep(2);
      if (i % 3 === 0) {
        const el = (performance.now() - t0) / 1000, eta = el / (i + 1) * (total - i - 1);
        onProgress({ i: i + 1, total, t, eta, el });
        await sleep(0);
      }
    }
    await venc.flush();
    if (encErr) throw encErr;
    onProgress({ i: total, total, t: dur, eta: 0, el: (performance.now() - t0) / 1000, phase: 'audio' });

    if (audioCfg) {
      log('Codificando áudio…');
      const rendered = await renderAudioTrack(dur);
      const aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { encErr = e; } });
      aenc.configure(audioCfg);
      const L = rendered.getChannelData(0), Rr = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : L;
      const CH = 4800;
      for (let p = 0; p < L.length; p += CH) {
        const n = Math.min(CH, L.length - p);
        const data = new Float32Array(n * 2); data.set(L.subarray(p, p + n), 0); data.set(Rr.subarray(p, p + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(p / 48000 * 1e6), data });
        aenc.encode(ad); ad.close();
        if ((p / CH) % 20 === 0) await sleep(0);
      }
      await aenc.flush(); aenc.close();
    }
    muxer.finalize();
    venc.close();
    const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
    return blob;
  } finally {
    try { if (venc.state !== 'closed') venc.close(); } catch (e) { /* ok */ }
    setSize(prev.w, prev.h);
    renderAt(S.t, 0);
  }
}
