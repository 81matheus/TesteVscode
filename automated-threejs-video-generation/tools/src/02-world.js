/* ==========================================================================
   02 · WORLD — beco 3D, personagem (trench coat + chapéu) e câmera third-person
   (parte do TEMPLATE FIXO)
   ========================================================================== */
const ALLEY_HALF = 2.6;      // metade da largura do beco
const WALL_H = 25;

function canvasTex(c, opts = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

/* ---- fachada de tijolos + janelas (cor + emissivo) ---- */
function facadeTextures(seed) {
  const W = 640, H = 1408;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const e = makeCanvas(W, H), ge = e.getContext('2d');
  const r = rng(seed * 7919 + 13);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  const bases = [[112, 56, 44], [96, 48, 42], [120, 66, 50], [84, 46, 44], [104, 62, 56]];
  const base = bases[seed % bases.length];
  g.fillStyle = '#241210'; g.fillRect(0, 0, W, H);
  const bw = 30, bh = 10;
  for (let row = 0; row * bh < H; row++) {
    const off = (row % 2) * bw / 2;
    for (let x = -bw; x < W + bw; x += bw) {
      const v = (r() - 0.5) * 38;
      g.fillStyle = `rgb(${Math.max(0, base[0] + v) | 0},${Math.max(0, base[1] + v * 0.55) | 0},${Math.max(0, base[2] + v * 0.45) | 0})`;
      g.fillRect(x + off + 1, row * bh + 1, bw - 2, bh - 2);
    }
  }
  // janelas (dois andares) + térreo
  const winW = 150, winH = 230;
  for (const wy of [96, 544]) {
    for (const wx of [90, 400]) {
      g.fillStyle = '#2d1c18'; g.fillRect(wx - 12, wy - 12, winW + 24, winH + 24);
      const lit = r() < 0.3;
      if (lit) {
        const gr = g.createLinearGradient(0, wy, 0, wy + winH);
        gr.addColorStop(0, '#ffd08a'); gr.addColorStop(1, '#ff9a52');
        g.fillStyle = gr; g.fillRect(wx, wy, winW, winH);
        ge.fillStyle = gr; ge.fillRect(wx, wy, winW, winH);
        // cortina
        const cu = 30 + r() * 80;
        g.fillStyle = 'rgba(70,30,20,.55)'; g.fillRect(wx, wy, cu, winH);
        ge.fillStyle = 'rgba(0,0,0,.55)'; ge.fillRect(wx, wy, cu, winH);
      } else {
        const gr = g.createLinearGradient(wx, wy, wx + winW, wy + winH);
        gr.addColorStop(0, '#16222e'); gr.addColorStop(1, '#0a1119');
        g.fillStyle = gr; g.fillRect(wx, wy, winW, winH);
      }
      g.fillStyle = '#20130f'; g.fillRect(wx + winW / 2 - 3, wy, 6, winH); g.fillRect(wx, wy + winH * 0.45, winW, 6);
      g.fillStyle = '#4a3630'; g.fillRect(wx - 18, wy + winH + 12, winW + 36, 12); // peitoril
    }
  }
  // térreo
  const gy = 930;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, gy - 14, W, 14);
  const kind = seed % 3;
  if (kind === 0) { // porta com bandeira iluminada
    g.fillStyle = '#1b100d'; g.fillRect(230, gy + 60, 180, H - gy - 60);
    g.fillStyle = '#ffb870'; g.fillRect(246, gy + 76, 148, 60); ge.fillStyle = '#ffb870'; ge.fillRect(246, gy + 76, 148, 60);
    g.fillStyle = '#4a3630'; g.fillRect(222, gy + 52, 196, 10);
  } else if (kind === 1) { // vitrine escura com faixa neon
    g.fillStyle = '#0b1219'; g.fillRect(60, gy + 70, 520, 300);
    g.fillStyle = '#ff7a45'; g.fillRect(60, gy + 54, 520, 8); ge.fillStyle = '#ff7a45'; ge.fillRect(60, gy + 54, 520, 8);
    g.fillStyle = '#2a1a15'; for (let x = 60; x < 580; x += 130) g.fillRect(x, gy + 70, 8, 300);
  } else { // portão metálico
    g.fillStyle = '#2b3037'; g.fillRect(40, gy + 40, 560, H - gy - 40);
    g.fillStyle = '#1a1e23'; for (let y = gy + 48; y < H; y += 14) g.fillRect(40, y, 560, 3);
  }
  // sujeira / manchas escorridas
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = r() * H * 0.9, w = 2 + r() * 8, h = 40 + r() * 220;
    g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`; g.fillRect(x, y, w, h);
  }
  const grd = g.createLinearGradient(0, H * 0.55, 0, H);
  grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = grd; g.fillRect(0, H * 0.55, W, H * 0.45);
  return { color: c, emissive: e };
}

function cobbleTexture() {
  const c = makeCanvas(512, 512), g = c.getContext('2d'), r = rng(4242);
  g.fillStyle = '#0c1014'; g.fillRect(0, 0, 512, 512);
  const sw = 46, sh = 32;
  for (let row = 0; row * sh < 512 + sh; row++) {
    const off = (row % 2) * sw / 2;
    for (let x = -sw; x < 512 + sw; x += sw) {
      const v = (r() - 0.5) * 38, warm = r() < 0.12 ? 18 : 0;
      g.fillStyle = `rgb(${54 + v + warm | 0},${62 + v | 0},${72 + v - warm * 0.4 | 0})`;
      const rx = x + off + 2 + r() * 2, ry = row * sh + 2 + r() * 2, w = sw - 5 - r() * 3, h = sh - 5 - r() * 3;
      g.beginPath();
      if (g.roundRect) g.roundRect(rx, ry, w, h, 8); else g.rect(rx, ry, w, h);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(rx + 4, ry + 2, w - 12, 3);
    }
  }
  return c;
}
function paverTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d'), r = rng(77);
  g.fillStyle = '#10151a'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) {
    const v = (r() - 0.5) * 16; g.fillStyle = `rgb(${82 + v | 0},${88 + v | 0},${96 + v | 0})`; g.fillRect(x + 2, y + 2, 60, 60);
  }
  return c;
}

/* ---- placa neon perpendicular à parede (blade sign) ---- */
function neonSignCanvas(text, color) {
  const W = 360, H = 560, c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#120a08'; g.fillRect(0, 0, W, H);
  g.strokeStyle = color; g.lineWidth = 14; g.shadowColor = color; g.shadowBlur = 30;
  g.strokeRect(22, 22, W - 44, H - 44);
  g.shadowBlur = 0; g.strokeStyle = '#fff3e6'; g.lineWidth = 4; g.strokeRect(22, 22, W - 44, H - 44);
  const words = text.split(' ');
  const size = words.length > 1 ? 104 : 96;
  g.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const lh = size * 1.02; let y = H / 2 - (words.length - 1) * lh / 2;
  for (const w of words) {
    let fs = size; g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
    while (g.measureText(w).width > W - 90 && fs > 30) { fs -= 4; g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`; }
    g.shadowColor = color; g.shadowBlur = 36; g.fillStyle = color; g.fillText(w, W / 2, y);
    g.shadowBlur = 8; g.fillStyle = '#ffe9d6'; g.fillText(w, W / 2, y);
    y += lh;
  }
  return c;
}

/* ---- personagem: homem de sobretudo (trench coat) e chapéu fedora ---- */
function buildMan() {
  const M = (color, rough = 0.85, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide });
  const coat = M(0x5c3027, 0.9), coatDark = M(0x3f1f19), pants = M(0x15151c, 0.9), skin = M(0xc79b80, 0.7), hatM = M(0x2a2521, 0.8), shoeM = M(0x0b0a0a, 0.5, 0.1), hairM = M(0x17110e, 0.9), beltM = M(0x2a1510, 0.6);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);

  const mkLeg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.1, 0.98, 0); root.add(hip);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 4, 10), pants); th.position.y = -0.22; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.36, 4, 10), pants); sh.position.y = -0.22; knee.add(sh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.29), shoeM); shoe.position.set(0, -0.5, 0.05); knee.add(shoe);
    return { hip, knee };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // saia do sobretudo (balança)
  const skirtPts = [[0.001, 0.38], [0.315, 0.38], [0.30, 0.48], [0.272, 0.65], [0.24, 0.84], [0.212, 0.97], [0.205, 1.03], [0.001, 1.03]].map(p => new THREE.Vector2(p[0], p[1] - 1.03));
  const skirtG = new THREE.LatheGeometry(skirtPts, 32); skirtG.scale(1, 1, 0.74);
  const skirt = new THREE.Mesh(skirtG, coat); skirt.position.y = 1.03; body.add(skirt);
  // tronco
  const torsoPts = [[0.001, 1.0], [0.205, 1.0], [0.218, 1.14], [0.238, 1.3], [0.222, 1.41], [0.16, 1.49], [0.095, 1.53], [0.001, 1.54]].map(p => new THREE.Vector2(p[0], p[1]));
  const torsoG = new THREE.LatheGeometry(torsoPts, 32); torsoG.scale(1, 1, 0.74);
  const torso = new THREE.Mesh(torsoG, coat); body.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.02, 8, 36), beltM); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.74, 1); belt.position.y = 1.04; body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.02), M(0xb89a58, 0.3, 0.8)); buckle.position.set(0, 1.04, 0.16); body.add(buckle);
  for (const y of [1.2, 1.32]) for (const x of [-0.035, 0.035]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), coatDark); b.position.set(x, y, 0.172); body.add(b); }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.04, 8, 24), coatDark); collar.rotation.x = Math.PI / 2; collar.position.y = 1.52; collar.scale.set(1, 0.9, 1.2); body.add(collar);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.03, 8, 24), M(0x2b2f3a)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.55; body.add(scarf);

  // braços
  const mkArm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.235, 1.45, 0); body.add(sh);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), coat); sh.add(ball);
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 4, 10), coat); up.position.y = -0.17; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    const fo = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.2, 4, 10), coat); fo.position.y = -0.16; el.add(fo);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.04, 12), coatDark); cuff.position.y = -0.31; el.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skin); hand.position.y = -0.37; hand.scale.set(0.9, 1.15, 0.8); el.add(hand);
    sh.rotation.z = side * 0.07;
    return { sh, el };
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // cabeça + chapéu
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12), skin); neck.position.y = 1.57; body.add(neck);
  const head = new THREE.Group(); head.position.y = 1.68; body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), skin); skull.scale.set(0.88, 1.1, 1.0); head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.106, 24, 16, Math.PI / 2 + 1.05, TAU - 2.1, 0, 2.2), hairM); hair.scale.set(0.9, 1.08, 1.02); head.add(hair);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), skin); nose.position.set(0, -0.012, 0.1); head.add(nose);
  for (const x of [-0.034, 0.034]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), M(0x120e0c)); eye.position.set(x, 0.018, 0.088); head.add(eye); }
  for (const x of [-0.089, 0.089]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), skin); ear.position.set(x, 0, -0.005); ear.scale.set(0.5, 1, 0.8); head.add(ear); }
  const hat = new THREE.Group(); hat.position.set(0, 0.072, 0); hat.rotation.x = 0.06; head.add(hat);
  const crownPts = [[0.001, 0], [0.112, 0], [0.116, 0.02], [0.113, 0.085], [0.102, 0.118], [0.075, 0.128], [0.04, 0.102], [0.001, 0.098]].map(p => new THREE.Vector2(p[0], p[1]));
  const crown = new THREE.Mesh(new THREE.LatheGeometry(crownPts, 28), hatM); crown.scale.set(0.92, 1, 1.04); hat.add(crown);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.01, 40), hatM); brim.scale.set(1, 1, 0.93); brim.position.y = 0.004; hat.add(brim);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.006, 6, 40), hatM); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 0.93, 1); rim.position.y = 0.008; hat.add(rim);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1165, 0.1185, 0.03, 28, 1, true), M(0x0f0c0b)); band.scale.set(0.92, 1, 1.04); band.position.y = 0.035; hat.add(band);

  // sombra de contato
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: glowTexture('rgba(0,0,0,0.85)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false, opacity: 0.9 }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; root.add(sh);

  const api = {
    group: root,
    pose(dist, speed, t, stopW) {
      const phase = dist * Math.PI / 0.72;
      const amp = clamp(speed / 1.5, 0, 1.2);
      const s = Math.sin(phase), c = Math.cos(phase);
      legL.hip.rotation.x = -s * 0.62 * amp; legR.hip.rotation.x = s * 0.62 * amp;
      legL.knee.rotation.x = amp * (0.12 + 0.85 * Math.max(0, c)); legR.knee.rotation.x = amp * (0.12 + 0.85 * Math.max(0, -c));
      armL.sh.rotation.x = s * 0.52 * amp; armR.sh.rotation.x = -s * 0.52 * amp;
      armL.el.rotation.x = -(0.18 + 0.34 * amp * Math.max(0, -s)); armR.el.rotation.x = -(0.18 + 0.34 * amp * Math.max(0, s));
      body.position.y = Math.abs(c) * 0.04 * amp;
      body.rotation.y = s * 0.07 * amp;
      body.position.x = c * 0.012 * amp;
      body.rotation.z = c * 0.012 * amp;
      skirt.rotation.x = 0.03 + 0.1 * amp * Math.abs(s);
      skirt.rotation.z = s * 0.035 * amp;
      const idle = 1 - clamp(amp * 2);
      const br = Math.sin(t * 2.2) * 0.004 * idle;
      torso.scale.set(1 + br, 1, 1 + br);
      head.rotation.x = -0.14 * stopW + Math.sin(t * 0.9) * 0.01 * idle;
      head.rotation.y = Math.sin(t * 0.6) * 0.05 * idle;
      // ao parar, uma mão sobe levemente (gesto de leitura)
      armR.sh.rotation.x += -0.35 * stopW * idle; armR.el.rotation.x += -0.5 * stopW * idle;
    },
  };
  return api;
}

/* ---- construir o mundo ---- */
function buildWorld(ep, tl) {
  const root = new THREE.Group();
  const pal = (ep.scene && ep.scene.palette) || {};
  const neon = new THREE.Color(pal.neon || '#ff8a4c');
  const fogColor = new THREE.Color(pal.fog || '#1d2f40');
  const lastD = tl.totalDist;
  const Z0 = 30, Z1 = -(lastD + 90), LEN = Z0 - Z1, ZC = (Z0 + Z1) / 2;
  const disposables = [];

  // chão
  const cob = canvasTex(cobbleTexture(), { repeat: true }); cob.repeat.set(2.6, LEN / 2);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(ALLEY_HALF * 2, LEN), new THREE.MeshStandardMaterial({ map: cob, roughness: 0.42, metalness: 0.2 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, ZC); root.add(ground);
  // calçadas
  const pav = canvasTex(paverTexture(), { repeat: true }); pav.repeat.set(1, LEN / 1);
  for (const side of [-1, 1]) {
    const w = 1.05;
    const wk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, LEN), new THREE.MeshStandardMaterial({ map: pav, roughness: 0.7 }));
    wk.position.set(side * (ALLEY_HALF - w / 2), 0.08, ZC); root.add(wk);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, LEN), new THREE.MeshBasicMaterial({ color: 0x8a96a4 }));
    edge.position.set(side * (ALLEY_HALF - w), 0.17, ZC); root.add(edge);
  }

  // fachadas
  const SEG = 20;
  const variants = [0, 1, 2, 3, 4].map(i => {
    const f = facadeTextures(i + 1);
    const col = canvasTex(f.color, { repeat: true }), em = canvasTex(f.emissive, { repeat: true });
    return { col, em };
  });
  const nSeg = Math.ceil(LEN / SEG);
  for (const side of [-1, 1]) {
    for (let i = 0; i < nSeg; i++) {
      const v = variants[(i * 2 + (side > 0 ? 1 : 0) + (i % 3)) % variants.length];
      const z = Z0 - SEG * (i + 0.5);
      // andar térreo + 2 andares (11 m)
      const c1 = v.col.clone(), e1 = v.em.clone(); c1.needsUpdate = e1.needsUpdate = true;
      c1.repeat.set(SEG / 5, 1); e1.repeat.set(SEG / 5, 1);
      const m1 = new THREE.MeshStandardMaterial({ map: c1, emissiveMap: e1, emissive: new THREE.Color(1, 0.86, 0.7), emissiveIntensity: 1.25, roughness: 0.92 });
      const p1 = new THREE.Mesh(new THREE.PlaneGeometry(SEG, 11), m1);
      p1.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; p1.position.set(side * ALLEY_HALF, 5.5, z); root.add(p1);
      // andares superiores (somente a parte de cima da textura)
      for (let k = 0; k < 2; k++) {
        const c2 = v.col.clone(), e2 = v.em.clone(); c2.needsUpdate = e2.needsUpdate = true;
        c2.repeat.set(SEG / 5, 7 / 11); c2.offset.set((i % 2) * 0.37, 4 / 11);
        e2.repeat.set(SEG / 5, 7 / 11); e2.offset.set((i % 2) * 0.37, 4 / 11);
        const m2 = new THREE.MeshStandardMaterial({ map: c2, emissiveMap: e2, emissive: new THREE.Color(1, 0.86, 0.7), emissiveIntensity: 1.1, roughness: 0.95 });
        const p2 = new THREE.Mesh(new THREE.PlaneGeometry(SEG, 7), m2);
        p2.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; p2.position.set(side * ALLEY_HALF, 11 + 3.5 + k * 7, z); root.add(p2);
      }
    }
    // cornija e telhado escuro
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4, LEN), new THREE.MeshBasicMaterial({ color: 0x0b121a }));
    cap.position.set(side * (ALLEY_HALF + 0.6), WALL_H + 2, ZC); root.add(cap);
  }
  // prédios ao fundo (silhueta)
  const rb = rng(99);
  for (let i = 0; i < 22; i++) {
    const w = 6 + rb() * 10, h = 14 + rb() * 22, d = 8 + rb() * 10;
    const side = i % 2 ? 1 : -1;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x0b141d).lerp(fogColor, 0.2 + rb() * 0.2) }));
    b.position.set(side * (ALLEY_HALF + 4 + rb() * 12), h / 2, Z1 + 20 - rb() * 80 - (i % 5) * 4); root.add(b);
  }
  // fim do beco (parede de névoa/luz)
  const endGlow = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ map: glowTexture('rgba(110,150,185,1)', 'rgba(29,47,64,0)'), transparent: true, opacity: 0.55, depthWrite: false }));
  endGlow.position.set(0, 6, Z1 + 12); root.add(endGlow);

  // postes de luz
  const lamps = [];
  const lampGlow = glowTexture('rgba(255,200,130,1)');
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.6, metalness: 0.5 });
  const globeMat = new THREE.MeshBasicMaterial({ color: 0xffdca8 });
  for (let k = 0, z = 6; z > Z1 + 8; k++, z -= 9) {
    for (const side of [-1, 1]) {
      const zz = z - (side > 0 ? 4.5 : 0);
      if (tl.chapters.some(c => c._side === side && Math.abs(zz - (c._z + 0.6)) < 2.6)) continue;
      const x = side * (ALLEY_HALF - 0.28);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 4.4, 8), poleMat); pole.position.set(x, 2.2, zz); root.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), poleMat); arm.position.set(x - side * 0.3, 4.4, zz); root.add(arm);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), globeMat); globe.position.set(x - side * 0.6, 4.3, zz); root.add(globe);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampGlow, color: 0xffb36b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(3.6, 3.6, 1); sp.position.copy(globe.position); root.add(sp);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshBasicMaterial({ map: lampGlow, color: 0xff9a50, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x - side * 0.6, 0.03, zz); root.add(pool);
      lamps.push({ pos: new THREE.Vector3(x - side * 0.9, 4.0, zz) });
    }
  }

  // placas neon (blade signs) no meio dos intervalos entre paradas
  const signs = (ep.scene && ep.scene.neonSigns) || [];
  const stopZ = [0].concat(tl.chapters.map(c => c._z));
  signs.forEach((txt, i) => {
    if (i >= stopZ.length - 1) return;
    const z = (stopZ[i] + stopZ[i + 1]) / 2 - 0.4;
    const side = i % 2 === 0 ? -1 : 1;
    const color = ['#ff7a45', '#ff4f6a', '#ffa23d', '#ff6a3a', '#ff5d8f'][i % 5];
    const tex = canvasTex(neonSignCanvas(txt, color));
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.55), mat); a.position.z = 0.03; g.add(a);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.55), mat); b.rotation.y = Math.PI; b.position.z = -0.03; g.add(b);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampGlow, color: new THREE.Color(color), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(3.4, 3.8, 1); halo.position.z = 0.2; g.add(halo);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.04), poleMat); bracket.position.set(0, 0.8, 0); g.add(bracket);
    g.position.set(side * (ALLEY_HALF - 0.52), 3.7, z); root.add(g);
  });

  // pôsteres de notícia (parada principal + fotos laterais)
  const posters = [];
  const glowRect = glowTexture('rgba(255,170,100,1)');
  const PW = 1.8, PH = 2.55;
  tl.chapters.forEach((c, i) => {
    const g = new THREE.Group();
    const side = c._side;
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(PW + 0.22, PH + 0.22), new THREE.MeshBasicMaterial({ color: neon.clone().multiplyScalar(1.0), toneMapped: false }));
    frame.position.z = -0.01; g.add(frame);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(PW + 0.08, PH + 0.08), new THREE.MeshBasicMaterial({ color: 0x150c08 }));
    inner.position.z = 0.0; g.add(inner);
    const card = createCard(c, ep);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: card.tex, toneMapped: false, color: 0xd8d4cc }));
    face.position.z = 0.01; g.add(face);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(PW * 2.2, PH * 1.8), new THREE.MeshBasicMaterial({ map: glowRect, color: neon, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.z = -0.02; g.add(halo);
    g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const pz = c._z + 0.6;
    g.position.set(side * (ALLEY_HALF - 0.03), 2.05, pz);
    root.add(g);
    // piso iluminado diante do pôster
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.2), new THREE.MeshBasicMaterial({ map: glowRect, color: neon, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(side * 1.1, 0.035, pz); root.add(floor);
    posters.push({ ch: c, halo, floor, card, pz, side });

    // fotos laterais menores (imagens reais dos capítulos vizinhos)
    [[1.75, tl.chapters[(i + 1) % tl.chapters.length]], [-1.75, tl.chapters[(i + tl.chapters.length - 1) % tl.chapters.length]]].forEach(([dz, other], j) => {
      const mini = createMiniPoster(other, ep);
      const w = 0.95, h = 1.3;
      const gg = new THREE.Group();
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.12, h + 0.12), new THREE.MeshBasicMaterial({ color: neon.clone().multiplyScalar(0.8), toneMapped: false })); fr.position.z = -0.01; gg.add(fr);
      const fc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: mini, toneMapped: false, color: 0xcccccc })); fc.position.z = 0.005; gg.add(fc);
      const hh = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.3, h * 2.1), new THREE.MeshBasicMaterial({ map: glowRect, color: neon, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
      hh.position.z = -0.02; gg.add(hh);
      gg.rotation.y = g.rotation.y; gg.position.set(side * (ALLEY_HALF - 0.03), 1.75 + j * 0.45, pz + dz);
      root.add(gg);
    });
  });

  // partículas de poeira / névoa
  const NP = 420; const pr = rng(31337);
  const base = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { base[i * 3] = (pr() - 0.5) * ALLEY_HALF * 2; base[i * 3 + 1] = pr() * 5.5; base[i * 3 + 2] = pr() * 40; }
  const pg = new THREE.BufferGeometry(); const pPos = new Float32Array(NP * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.05, color: 0xa9c4dd, transparent: true, opacity: 0.45, depthWrite: false, sizeAttenuation: true }));
  dust.frustumCulled = false; root.add(dust);

  // luzes
  const hemi = new THREE.HemisphereLight(0x5f86ad, 0x1d1511, 0.6); root.add(hemi);
  const lampLights = [];
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffb066, 24, 17, 2); root.add(l); lampLights.push(l); }
  const posterLights = [];
  for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(neon, 8, 9, 2); root.add(l); posterLights.push(l); }
  const rim = new THREE.PointLight(0x7fa8ff, 5, 8, 2); root.add(rim);
  const fill = new THREE.PointLight(0xffc89a, 3.2, 8, 2); root.add(fill);

  const man = buildMan(); root.add(man.group);

  const cam = new THREE.PerspectiveCamera(54, S.size.w / S.size.h, 0.05, 140);
  const camPose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

  const CAMCFG = Object.assign({
    follow: { x: -0.75, y: 2.0, z: 5.0, lookX: 0.35, lookY: 1.35, lookZ: -3.5 },
    stop: { x: -2.65, y: 1.7, z: 1.2, lookX: 2.15, lookY: 1.95, lookZ: 0.6, push: 0.5 },
  }, (ep.scene && ep.scene.camera) || {});

  function update(t) {
    const D = tl.distAt(t), v = tl.speedAt(t);
    const { ch, w } = tl.active(t);
    const wCam = smoother(w);
    // personagem
    const z = -D;
    const side = ch ? ch._side : 1;
    const x = 0.45 + (ch ? -side * 0.0 : 0);
    man.group.position.set(x, 0, z);
    const yaw = Math.PI + (side > 0 ? -1 : 1) * (Math.PI / 2) * smoother(clamp((w - 0.15) / 0.85));
    man.group.rotation.y = yaw;
    man.pose(D, v, t, wCam);

    // câmera: follow ↔ parada
    const F = CAMCFG.follow, P = CAMCFG.stop;
    const sway = Math.sin(t * 0.8) * 0.05, bob = Math.sin(t * 1.7) * 0.02;
    const fpos = new THREE.Vector3(x + F.x + sway, F.y + bob, z + F.z);
    const flook = new THREE.Vector3(x + F.lookX, F.lookY, z + F.lookZ);
    let pos = fpos, look = flook;
    if (ch && wCam > 0) {
      const k = clamp((t - ch.start_time) / Math.max(1, ch.end_time - ch.start_time));
      const push = (P.push || 0) * smooth(k);
      const sp = new THREE.Vector3(x + side * P.x, P.y, ch._z + P.z);
      const sl = new THREE.Vector3(x + side * P.lookX, P.lookY, ch._z + P.lookZ);
      const dir = sl.clone().sub(sp).normalize();
      sp.addScaledVector(dir, push);
      sp.x += Math.sin(t * 0.7) * 0.03; sp.y += Math.sin(t * 1.1) * 0.015;
      pos = fpos.clone().lerp(sp, wCam); look = flook.clone().lerp(sl, wCam);
    }
    cam.position.copy(pos); cam.lookAt(look);

    // luzes de poste: 4 mais próximos
    const sorted = lamps.slice().sort((a, b) => Math.abs(a.pos.z - z) - Math.abs(b.pos.z - z));
    lampLights.forEach((l, i) => l.position.copy(sorted[i].pos));
    // luzes de pôster: 3 mais próximos
    const ps = posters.slice().sort((a, b) => Math.abs(a.pz - z) - Math.abs(b.pz - z));
    posterLights.forEach((l, i) => {
      const p = ps[i]; if (!p) { l.intensity = 0; return; }
      const act = tl.weightOf(p.ch, t);
      l.position.set(p.side * (ALLEY_HALF - 0.9), 2.1, p.pz);
      l.intensity = 5 + 20 * act;
    });
    rim.position.set(x + 0.9, 2.4, z - 2.4); fill.position.set(x - 0.4, 1.8, z + 1.5);

    // pôsteres: halo pulsa na parada, cartão atualiza
    for (const p of posters) {
      const act = tl.weightOf(p.ch, t);
      p.halo.material.opacity = 0.28 + 0.4 * act + 0.03 * Math.sin(t * 3 + p.pz);
      p.floor.material.opacity = 0.18 + 0.3 * act;
      p.card.update(t);
    }
    // poeira
    const arr = pg.attributes.position.array;
    for (let i = 0; i < NP; i++) {
      let zz = base[i * 3 + 2] - t * 0.25 + Math.sin(t * 0.5 + i) * 0.2;
      zz = ((zz - (z - 20)) % 40 + 40) % 40 + (z - 20);
      arr[i * 3] = base[i * 3] + Math.sin(t * 0.35 + i * 1.7) * 0.3;
      arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.3 + i) * 0.25;
      arr[i * 3 + 2] = zz;
    }
    pg.attributes.position.needsUpdate = true;
    return { ch, w, D, v };
  }

  return { root, cam, update, fogColor, posters, dispose() {
    root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { for (const k of ['map', 'emissiveMap']) if (m[k]) m[k].dispose(); m.dispose(); }); }
    });
  } };
}
