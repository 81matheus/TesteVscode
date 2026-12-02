/* ==========================================================================
   05 · UI — pré-visualização, carregamento de novo episódio, exportação
   (parte do TEMPLATE FIXO)
   ========================================================================== */
function logLine(msg, cls) {
  const el = $('log'); const d = document.createElement('div'); if (cls) d.className = cls;
  d.textContent = '› ' + msg; el.appendChild(d); el.scrollTop = el.scrollHeight;
}

function loadImageEl(url) {
  return new Promise((res) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => res(im); im.onerror = () => res(null); im.src = url;
  });
}
function placeholderImage(label) {
  const c = makeCanvas(640, 400), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 640, 400); gr.addColorStop(0, '#26384a'); gr.addColorStop(1, '#0e1620');
  g.fillStyle = gr; g.fillRect(0, 0, 640, 400);
  g.fillStyle = '#7fa0c0'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.fillText(label, 320, 210);
  const im = new Image(); im.src = c.toDataURL(); return im;
}
async function loadImages() {
  S.images = {};
  const defs = S.ep.images || {};
  await Promise.all(Object.keys(defs).map(async (id) => {
    const file = defs[id].file;
    const url = S.assets[file] || S.assets[id] || defs[id].url;
    let im = url ? await loadImageEl(url) : null;
    if (!im) { im = placeholderImage('imagem: ' + file); await new Promise(r => { if (im.complete) r(); else im.onload = r; }); logLine('Imagem não encontrada: ' + file, 'warn'); }
    S.images[id] = im;
  }));
  S._imgVersion = (S._imgVersion || 0) + 1;
}

function buildChapterList() {
  const ul = $('chapterList'); ul.innerHTML = '';
  S.tl.chapters.forEach((c) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${String(c.number || c._index + 1).padStart(2, '0')}</b><span><em>${(c.kicker || '').replace(/</g, '&lt;')}</em>${(c.headline || '').replace(/</g, '&lt;')}</span><time>${fmtTime(c.start_time)}–${fmtTime(c.end_time)}</time>`;
    li.onclick = () => seek(c.start_time + 3.2);
    ul.appendChild(li);
  });
  $('epTitle').textContent = S.ep.meta.title;
  $('epSub').textContent = (S.ep.meta.sourceTitle || '') + ' · ' + S.ep.meta.duration + 's @ ' + (S.ep.meta.fps || 30) + 'fps';
  const sc = $('scrub'); sc.max = Math.round(S.ep.meta.duration * (S.ep.meta.fps || 30)) - 1;
}

async function setEpisode(ep) {
  S.ep = ep; ep.transcript = (ep.transcript || []).slice().sort((a, b) => a.start - b.start);
  await loadImages();
  mountWorld();
  setSize(S.size.w, S.size.h);
  buildChapterList();
  seek(0);
}

/* ---- preview ---- */
function seek(t) {
  const dur = S.ep.meta.duration;
  S.t = clamp(t, 0, dur - 1 / 60);
  if (S.playing) { S.playStart = performance.now() - S.t * 1000; syncAudio(true); }
  renderAt(Math.round(S.t * 30) / 30, Math.round(S.t * 30)); updateScrub();
}
function updateScrub() { $('scrub').value = Math.round(S.t * 30); $('timeLabel').textContent = fmtTime(S.t) + ' / ' + fmtTime(S.ep.meta.duration) + '  ·  quadro ' + Math.round(S.t * 30); }
function syncAudio(start) {
  const a = S.audio.el; if (!a) return;
  try {
    a.currentTime = Math.max(0, (S.audio.offset || 0) + S.t);
    if (start && S.playing) a.play().catch(() => { }); else a.pause();
  } catch (e) { /* ignore */ }
}
function setPlaying(p) {
  S.playing = p; $('btnPlay').textContent = p ? '❚❚ Pausar' : '▶ Reproduzir';
  if (p) { if (S.t >= S.ep.meta.duration - 0.1) S.t = 0; S.playStart = performance.now() - S.t * 1000; syncAudio(true); }
  else if (S.audio.el) S.audio.el.pause();
}
function loop(now) {
  requestAnimationFrame(loop);
  if (S.recording || !S.ep || !S.world) return;
  if (S.playing) {
    S.t = (now - S.playStart) / 1000;
    if (S.t >= S.ep.meta.duration) { S.t = S.ep.meta.duration - 1 / 30; setPlaying(false); }
    renderAt(S.t, Math.round(S.t * 30)); updateScrub();
  }
}

/* ---- legendas: converte json3 / srt / vtt para cues {start,end,text} ---- */
function parseTimecode(s) { const m = s.trim().replace(',', '.').split(':').map(Number); return m.length === 3 ? m[0] * 3600 + m[1] * 60 + m[2] : m[0] * 60 + m[1]; }
function parseSubs(name, text) {
  if (/\.(srt|vtt)$/i.test(name)) {
    const cues = []; const blocks = text.replace(/\r/g, '').split(/\n\n+/);
    for (const b of blocks) {
      const lines = b.split('\n'); const i = lines.findIndex(l => l.includes('-->')); if (i < 0) continue;
      const [a, c] = lines[i].split('-->'); const tx = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (tx) cues.push({ start: parseTimecode(a), end: parseTimecode(c.split(' ')[0]), text: tx });
    }
    return cues;
  }
  const j = JSON.parse(text);
  if (Array.isArray(j)) return j;
  if (j.events) { // formato json3 do YouTube
    const ev = j.events.filter(e => e.segs); const cues = [];
    ev.forEach((e, i) => {
      const t = e.tStartMs / 1000; const tx = e.segs.map(s => s.utf8).join('').replace(/\n/g, ' ').replace(/>>\s*/g, '').trim(); if (!tx) return;
      const nx = ev[i + 1] ? ev[i + 1].tStartMs / 1000 : t + 2;
      cues.push({ start: t, end: Math.min(t + (e.dDurationMs || 2000) / 1000, nx > t + 0.3 ? nx : t + 2), text: tx });
    });
    return cues;
  }
  return null;
}

async function handleFiles(files) {
  let cfg = null, subs = null; const imgs = [];
  for (const f of files) {
    const n = f.name;
    if (/\.(png|jpe?g|webp|gif)$/i.test(n)) { S.assets[n] = URL.createObjectURL(f); imgs.push(n); }
    else if (/\.(mp3|wav|m4a|aac|ogg|webm|mp4)$/i.test(n) || f.type.startsWith('audio/')) { await loadAudioFile(f); }
    else if (/\.(srt|vtt)$/i.test(n)) { subs = parseSubs(n, await f.text()); }
    else if (/\.json3?$/i.test(n)) {
      const txt = await f.text(); const j = JSON.parse(txt);
      if (j.chapters) cfg = j; else subs = parseSubs(n, txt);
    }
  }
  if (cfg) { if (!cfg.transcript) cfg.transcript = subs || S.ep.transcript; await setEpisode(cfg); logLine('Episódio carregado: ' + cfg.meta.title); }
  else if (subs) { S.ep.transcript = subs.sort((a, b) => a.start - b.start); logLine('Transcrição substituída (' + subs.length + ' trechos).'); seek(S.t); }
  else if (imgs.length) { await loadImages(); mountWorld(); setSize(S.size.w, S.size.h); logLine(imgs.length + ' imagem(ns) atualizada(s).'); seek(S.t); }
}
async function loadAudioFile(f) {
  logLine('Decodificando áudio: ' + f.name + '…');
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ac.decodeAudioData(await f.arrayBuffer());
  S.audio.buffer = buf; S.audio.name = f.name;
  if (S.audio.url) URL.revokeObjectURL(S.audio.url);
  S.audio.url = URL.createObjectURL(f);
  if (!S.audio.el) { S.audio.el = new Audio(); S.audio.el.preload = 'auto'; }
  S.audio.el.src = S.audio.url;
  $('audioName').textContent = f.name + ' (' + fmtTime(buf.duration) + ')';
  logLine('Áudio pronto: ' + buf.duration.toFixed(1) + ' s · será mixado no MP4.');
  ac.close();
}

function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

async function startRecording() {
  if (S.recording) return;
  setPlaying(false);
  const [w, h] = $('selRes').value.split('x').map(Number);
  S.recording = true; S.cancel = false;
  $('btnRec').disabled = true; $('btnCancel').disabled = false; $('result').innerHTML = '';
  const bar = $('recBar'), txt = $('recText');
  logLine(`Iniciando gravação frame a frame: ${Math.round(S.ep.meta.duration * 30)} quadros @ 30 fps…`);
  document.body.classList.add('recording');
  try {
    const blob = await exportMP4({ w, h }, (p) => {
      bar.style.width = (p.i / p.total * 100).toFixed(1) + '%';
      txt.textContent = p.phase === 'audio' ? 'Finalizando áudio e arquivo MP4…' : `Quadro ${p.i}/${p.total} · t=${p.t.toFixed(2)}s · restam ~${Math.ceil(p.eta)}s`;
    }, logLine);
    const name = `${S.ep.meta.id || 'episodio'}_${w}x${h}_30fps.mp4`;
    const url = URL.createObjectURL(blob);
    $('result').innerHTML = `<video controls playsinline src="${url}"></video><a class="btn primary" download="${name}" href="${url}">⬇ Baixar ${name} (${(blob.size / 1048576).toFixed(1)} MB)</a>`;
    txt.textContent = 'Pronto! MP4 gerado com sucesso.';
    logLine('MP4 pronto: ' + (blob.size / 1048576).toFixed(1) + ' MB', 'ok');
    window.__lastMp4 = blob;
    downloadBlob(blob, name);
  } catch (e) {
    console.error(e); txt.textContent = 'Erro: ' + e.message; logLine('Erro: ' + e.message, 'warn');
  } finally {
    S.recording = false; S.cancel = false; document.body.classList.remove('recording');
    $('btnRec').disabled = false; $('btnCancel').disabled = true;
  }
}

async function init() {
  const ep = JSON.parse($('episode-config').textContent);
  const aj = $('episode-assets'); S.assets = aj ? JSON.parse(aj.textContent) : {};
  initRenderer();
  S.size = { w: 540, h: 960 };
  await setEpisode(ep);

  $('btnPlay').onclick = () => setPlaying(!S.playing);
  $('scrub').oninput = (e) => seek(Number(e.target.value) / 30);
  $('btnRec').onclick = startRecording;
  $('btnCancel').onclick = () => { S.cancel = true; };
  $('selPrev').onchange = (e) => { const [w, h] = e.target.value.split('x').map(Number); setSize(w, h); seek(S.t); };
  $('audioOffset').onchange = (e) => { S.audio.offset = Number(e.target.value) || 0; syncAudio(false); };
  $('fileLoad').onchange = async (e) => { try { await handleFiles(Array.from(e.target.files)); } catch (er) { logLine('Erro ao carregar: ' + er.message, 'warn'); } e.target.value = ''; };
  $('btnCfg').onclick = () => {
    const cfg = JSON.parse(JSON.stringify(S.ep, (k, v) => (k.startsWith('_') ? undefined : v)));
    downloadBlob(new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' }), (S.ep.meta.id || 'episodio') + '.config.json');
  };
  document.addEventListener('keydown', (e) => {
    if (S.recording || /INPUT|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!S.playing); }
    if (e.code === 'ArrowRight') seek(S.t + 1 / 30);
    if (e.code === 'ArrowLeft') seek(S.t - 1 / 30);
  });
  const wc = ('VideoEncoder' in window) && window.Mp4Muxer;
  $('support').textContent = wc ? 'WebCodecs disponível ✓ — gravação MP4 (H.264) pronta.' : 'WebCodecs indisponível neste navegador — use Chrome/Edge para gravar o MP4.';
  $('support').className = wc ? 'ok' : 'warn';
  requestAnimationFrame(loop);
  window.__api = { S, renderAt, setSize, seek, exportMP4, setEpisode, startRecording };
  document.body.classList.add('ready');
}
window.addEventListener('DOMContentLoaded', () => { init().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', '<pre style="color:#f88;padding:20px">Erro: ' + e.message + '</pre>'); }); });
