// Gera o ARQUIVO ÚNICO index.html (template + dados do episódio + imagens + bibliotecas).
//   node tools/build.mjs
// Para um novo episódio, troque apenas:
//   tools/data/chapters.json   (meta, paradas/capítulos, manchetes, buscas, imagens)
//   tools/data/transcript.json (legendas com minutagem)
//   tools/assets/news/*        (imagens das manchetes)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const esc = (s) => s.replace(/<\/(script)/gi, '<\\/$1');

const chapters = JSON.parse(rd('tools/data/chapters.json'));
const transcript = JSON.parse(rd('tools/data/transcript.json'));
const config = { ...chapters, transcript };

// imagens → base64
const assets = {};
const dir = path.join(root, 'tools/assets/news');
for (const f of fs.readdirSync(dir)) {
  const ext = path.extname(f).slice(1).toLowerCase();
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  assets[f] = `data:${mime};base64,` + fs.readFileSync(path.join(dir, f)).toString('base64');
}

const engine = ['01-core', '02-world', '03-cards', '04-output', '05-ui']
  .map((n) => rd(`tools/src/${n}.js`)).join('\n\n');

let html = rd('tools/src/template.html');
const put = (tag, s) => { html = html.replace(`<!--@${tag}-->`, () => s); };
put('EPISODE_CONFIG',
  '<!-- ============ DADOS DO EPISÓDIO (único trecho a editar a cada vídeo) ============ -->\n' +
  '<script type="application/json" id="episode-config">\n' + esc(JSON.stringify(config, null, 1)) + '\n</script>');
put('VENDOR_THREE', '<!-- three.js r160 (embutido) -->\n<script>' + esc(rd('tools/vendor/three.min.js')) + '</script>');
put('VENDOR_MP4', '<!-- mp4-muxer (embutido) -->\n<script>' + esc(rd('tools/vendor/mp4-muxer.js')) + '</script>');
put('ENGINE', '<!-- ============ MOTOR FIXO: beco 3D + personagem + câmera + gravação ============ -->\n<script>\n(function(){\n"use strict";\n' + esc(engine) + '\n})();\n</script>');
put('ASSETS', '<!-- imagens das manchetes (base64) -->\n<script type="application/json" id="episode-assets">' + esc(JSON.stringify(assets)) + '</script>');

fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('index.html gerado:', (html.length / 1048576).toFixed(2), 'MB');
