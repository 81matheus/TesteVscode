/* ==========================================================================
   03 · CARDS — manchete de jornal que aparece em cada parada
   imagem · título · subtítulo · referência · foto inserida · busca com sugestões
   (parte do TEMPLATE FIXO; o CONTEÚDO vem de chapters.json)
   ========================================================================== */
const CARD_W = 900, CARD_H = 1275;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Helvetica Neue", Arial, sans-serif';

function wrapLines(g, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (g.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function fitWrap(g, text, maxW, maxLines, startSize, minSize, weight, family, italic) {
  let size = startSize, lines;
  for (; size >= minSize; size -= 2) {
    g.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
    lines = wrapLines(g, text, maxW);
    if (lines.length <= maxLines) break;
  }
  return { size, lines };
}
function coverDraw(g, img, x, y, w, h, zoom = 1, ox = 0, oy = 0) {
  if (!img || !img.naturalWidth) { g.fillStyle = '#2b2b2b'; g.fillRect(x, y, w, h); return; }
  const ir = img.naturalWidth / img.naturalHeight, r = w / h;
  let sw, sh;
  if (ir > r) { sh = img.naturalHeight; sw = sh * r; } else { sw = img.naturalWidth; sh = sw / r; }
  sw /= zoom; sh /= zoom;
  const sx = (img.naturalWidth - sw) / 2 + ox * (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2 + oy * (img.naturalHeight - sh) / 2;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h); g.restore();
}
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function magnifier(g, x, y, s, color) {
  g.save(); g.strokeStyle = color; g.lineWidth = s * 0.14; g.lineCap = 'round';
  g.beginPath(); g.arc(x - s * 0.1, y - s * 0.1, s * 0.32, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(x + s * 0.14, y + s * 0.14); g.lineTo(x + s * 0.42, y + s * 0.42); g.stroke(); g.restore();
}

/* tempos (em segundos locais desde o início da parada) */
function cardSchedule(ch) {
  const head = (ch.headline || '').length, q = (ch.search && ch.search.query || '').length;
  const nSug = ch.search && ch.search.suggestions ? ch.search.suggestions.length : 0;
  const sc = {};
  sc.photo = 0.15; sc.headStart = 0.45; sc.headEnd = sc.headStart + head / 42;
  sc.subStart = sc.headEnd + 0.1; sc.inset = sc.subStart + 0.5; sc.ref = sc.inset + 0.6;
  sc.qStart = sc.ref + 0.5; sc.qEnd = sc.qStart + q / 15;
  sc.sugStart = sc.qEnd + 0.25; sc.sugStep = 0.28; sc.end = sc.sugStart + nSug * sc.sugStep + 0.4;
  const avail = Math.max(2, (ch.end_time - ch.start_time) - 0.9);
  sc.scale = Math.min(1, avail / sc.end);        // acelera se a parada for curta
  return sc;
}

function drawCard(g, ch, ep, local) {
  const pal = (ep.scene && ep.scene.palette) || {};
  const paper = pal.paper || '#efe6d2', ink = pal.ink || '#16130f', accent = pal.accent || '#c8321e';
  const sc = ch._sched || (ch._sched = cardSchedule(ch));
  const L = local / sc.scale;
  const W = CARD_W, H = CARD_H;
  // papel
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, paper); bg.addColorStop(1, '#ddd2b8');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(18, 18, W - 36, H - 36);
  g.lineWidth = 2; g.strokeRect(28, 28, W - 56, H - 56);

  // cabeçalho (masthead)
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const series = (ep.meta.series || 'NOTÍCIAS').split('·');
  g.font = `bold 56px ${SERIF}`; g.fillText((series[0] || '').trim(), W / 2, 92);
  g.font = `600 20px ${SERIF}`; g.fillText(((series[1] || '') + ' · EDIÇÃO ESPECIAL').trim(), W / 2, 122);
  g.fillRect(44, 100 + 32, W - 88, 3); g.fillRect(44, 100 + 38, W - 88, 1);
  g.font = `600 17px ${SANS}`; g.textAlign = 'left'; g.fillText('Nº ' + String(ch.number || 1).padStart(2, '0'), 48, 134);
  g.textAlign = 'right'; g.fillText(fmtTime(ch.start_time).replace(/^/, '▶ '), W - 48, 134);
  g.textAlign = 'left';

  // kicker
  g.fillStyle = accent; const kk = String(ch.kicker || '').toUpperCase();
  g.font = `800 26px ${SANS}`; const kw = g.measureText(kk).width + 36;
  g.fillRect(48, 160, kw, 40);
  g.fillStyle = '#fff'; g.fillText(kk, 66, 189);

  // manchete (digitada)
  const hf = fitWrap(g, ch.headline || '', W - 100, 4, 64, 40, 'bold', SERIF);
  g.font = `bold ${hf.size}px ${SERIF}`;
  const nChars = Math.floor(clamp((L - sc.headStart) / (sc.headEnd - sc.headStart)) * (ch.headline || '').length);
  let used = 0, y = 252;
  g.fillStyle = ink;
  for (const ln of hf.lines) {
    const n = clamp(nChars - used, 0, ln.length); used += ln.length + 1;
    if (n > 0) g.fillText(ln.slice(0, n), 48, y);
    y += hf.size * 1.1;
  }
  y = 252 + hf.lines.length * hf.size * 1.1 - hf.size * 0.55;

  // subtítulo
  const sa = smooth((L - sc.subStart) / 0.6);
  if (sa > 0) {
    const sf = fitWrap(g, ch.subtitle || '', W - 100, 3, 28, 20, '400', SERIF, true);
    g.globalAlpha = sa; g.fillStyle = '#3b342a';
    g.font = `italic 400 ${sf.size}px ${SERIF}`;
    let yy = y + 14 + sf.size;
    for (const ln of sf.lines) { g.fillText(ln, 48, yy); yy += sf.size * 1.28; }
    g.globalAlpha = 1; y = yy - sf.size * 0.3;
  } else { const sf = fitWrap(g, ch.subtitle || '', W - 100, 3, 28, 20, '400', SERIF, true); y += 14 + sf.size + (sf.lines.length - 1) * sf.size * 1.28 + sf.size * 0.7; }
  y = Math.max(y, 560);

  // foto principal + foto inserida
  const ROW = 40, BH = 58;
  const nSugAll = ch.search && ch.search.suggestions ? ch.search.suggestions.length : 0;
  const fullH = ch.search ? BH + nSugAll * ROW + 12 : 0;
  const refTop = CARD_H - 66 - 38;
  const py = y + 8;
  const ph = clamp(refTop - fullH - 64 - py, 150, 290);
  const imgA = S.images[ch.image];
  const pa = smooth((L - sc.photo) / 0.8);
  g.fillStyle = '#111'; g.fillRect(48, py, 560, ph);
  if (pa > 0) {
    g.globalAlpha = pa;
    const kb = 1.0 + 0.1 * (1 - smooth(L / 6));
    coverDraw(g, imgA, 48, py, 560, ph, kb, ch.imageFocusX || 0, ch.imageFocusY || 0);
    g.globalAlpha = 1;
  }
  g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(48, py, 560, ph);
  g.fillStyle = '#4a4236'; g.font = `italic 400 17px ${SERIF}`;
  const capA = fitWrap(g, ch.imageCaption || '', 560, 2, 17, 13, '400', SERIF, true);
  g.font = `italic 400 ${capA.size}px ${SERIF}`;
  capA.lines.forEach((ln, i) => g.fillText(ln, 48, py + ph + 22 + i * (capA.size + 3)));
  const ia = smooth((L - sc.inset) / 0.6);
  if (ch.inset && ia > 0) {
    g.globalAlpha = ia;
    const ix = 632, iw = W - 48 - ix, ih = 190;
    g.fillStyle = '#111'; g.fillRect(ix, py, iw, ih);
    coverDraw(g, S.images[ch.inset.image], ix, py, iw, ih, 1.02 + 0.05 * (1 - ia));
    g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(ix, py, iw, ih);
    g.fillStyle = '#4a4236';
    const ci = fitWrap(g, ch.inset.caption || '', iw, 5, 17, 13, '400', SERIF, true);
    g.font = `italic 400 ${ci.size}px ${SERIF}`;
    ci.lines.forEach((ln, i) => g.fillText(ln, ix, py + ih + 22 + i * (ci.size + 3)));
    g.globalAlpha = 1;
  }

  // referência
  const ra = smooth((L - sc.ref) / 0.5);
  const refY = CARD_H - 66;
  if (ra > 0 && ch.reference) {
    g.globalAlpha = ra; g.fillStyle = accent; g.fillRect(48, refY - 24, 6, 28);
    g.fillStyle = ink; g.font = `600 18px ${SANS}`;
    const rf = fitWrap(g, 'REFERÊNCIA · ' + ch.reference, W - 130, 1, 18, 12, '600', SANS);
    g.font = `600 ${rf.size}px ${SANS}`; g.fillText(rf.lines[0], 66, refY - 3);
    g.globalAlpha = 1;
  }

  // busca estilo Google + completamentos
  if (ch.search) {
    const top = py + ph + 62;           // abaixo das legendas
    const bx = 48, bw = W - 96, bh = BH;
    const q = ch.search.query || '';
    const typed = q.slice(0, Math.floor(clamp((L - sc.qStart) / Math.max(0.01, sc.qEnd - sc.qStart)) * q.length));
    const boxA = smooth((L - (sc.qStart - 0.3)) / 0.35);
    if (boxA > 0) {
      g.globalAlpha = boxA;
      const sugs = ch.search.suggestions || [];
      const nShown = clamp(Math.floor((L - sc.sugStart) / sc.sugStep) + 1, 0, sugs.length);
      const listH = nShown > 0 ? nShown * ROW + 10 : 0;
      g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 16; g.shadowOffsetY = 4;
      g.fillStyle = '#fff'; rrect(g, bx, top, bw, bh + listH, 31); g.fill(); g.restore();
      g.strokeStyle = '#dadce0'; g.lineWidth = 2; rrect(g, bx, top, bw, bh + listH, 31); g.stroke();
      magnifier(g, bx + 36, top + bh / 2, 34, '#5f6368');
      g.fillStyle = '#202124'; g.font = `400 30px ${SANS}`; g.textBaseline = 'middle';
      g.fillText(typed, bx + 70, top + bh / 2 + 1);
      if (L < sc.sugStart + 0.2 && Math.floor(L * 2.5) % 2 === 0) { const cx = bx + 70 + g.measureText(typed).width + 3; g.fillRect(cx, top + 16, 2, bh - 32); }
      if (nShown > 0) {
        g.strokeStyle = '#e8eaed'; g.beginPath(); g.moveTo(bx + 24, top + bh); g.lineTo(bx + bw - 24, top + bh); g.stroke();
        for (let i = 0; i < nShown; i++) {
          const sy = top + bh + 8 + i * ROW + ROW / 2;
          const fadeS = smooth((L - (sc.sugStart + i * sc.sugStep)) / 0.2);
          g.globalAlpha = boxA * fadeS;
          if (i === 0) { g.fillStyle = '#f1f3f4'; g.fillRect(bx + 12, sy - ROW / 2 + 2, bw - 24, ROW - 4); }
          magnifier(g, bx + 36, sy, 26, '#9aa0a6');
          const s = sugs[i]; const pre = s.toLowerCase().startsWith(q.toLowerCase().slice(0, 4)) ? q.length : 0;
          const a = s.slice(0, Math.min(pre, s.length)), b = s.slice(a.length);
          g.fillStyle = '#202124'; g.font = `400 24px ${SANS}`; g.fillText(a, bx + 70, sy + 1);
          const aw = g.measureText(a).width; g.font = `700 24px ${SANS}`; g.fillText(b, bx + 70 + aw, sy + 1);
        }
      }
      g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
    }
  }
  // rodapé de crédito
  g.fillStyle = 'rgba(22,19,15,.6)'; g.font = `400 13px ${SANS}`; g.textAlign = 'center';
  const credit = [ch.image, ch.inset && ch.inset.image].filter(Boolean).map(id => ep.images[id] && ep.images[id].credit).filter(Boolean).join('  |  ');
  g.fillText('FOTOS: ' + credit, W / 2, CARD_H - 34, W - 90);
  g.textAlign = 'left';
}

function createCard(ch, ep) {
  const c = makeCanvas(CARD_W, CARD_H), g = c.getContext('2d');
  const tex = canvasTex(c); tex.anisotropy = 8;
  const sc = ch._sched || (ch._sched = cardSchedule(ch));
  const doneAt = sc.end * sc.scale + 0.5;
  let key = null;
  return {
    tex, canvas: c,
    update(t) {
      const local = t - ch.start_time;
      let k;
      if (local <= 0) k = 'pre'; else if (local > doneAt) k = 'done'; else k = 'f' + Math.round(local * 30);
      // recarrega quando imagens terminarem de carregar
      const loadedKey = Object.keys(S.images).length + ':' + (S._imgVersion || 0);
      const full = k + '|' + loadedKey;
      if (full === key) return; key = full;
      drawCard(g, ch, ep, k === 'pre' ? 0 : k === 'done' ? 999 : local);
      tex.needsUpdate = true;
    },
  };
}

function createMiniPoster(ch, ep) {
  const c = makeCanvas(380, 520), g = c.getContext('2d');
  const pal = (ep.scene && ep.scene.palette) || {};
  g.fillStyle = pal.paper || '#efe6d2'; g.fillRect(0, 0, 380, 520);
  coverDraw(g, S.images[ch.image], 14, 14, 352, 330);
  g.fillStyle = pal.accent || '#c8321e'; g.fillRect(14, 358, 12 + g.measureText('').width + 150, 28);
  g.fillStyle = '#fff'; g.font = `800 17px ${SANS}`; g.textBaseline = 'middle'; g.fillText(String(ch.kicker || '').toUpperCase().slice(0, 18), 24, 373);
  g.fillStyle = pal.ink || '#16130f'; g.textBaseline = 'alphabetic';
  const f = fitWrap(g, ch.headline || '', 350, 4, 28, 18, 'bold', SERIF);
  g.font = `bold ${f.size}px ${SERIF}`; f.lines.forEach((ln, i) => g.fillText(ln, 16, 418 + i * f.size * 1.1));
  g.strokeStyle = pal.ink || '#16130f'; g.lineWidth = 4; g.strokeRect(4, 4, 372, 512);
  const tex = canvasTex(c);
  tex._redraw = () => { /* redesenhado quando as imagens carregam */ };
  return tex;
}
