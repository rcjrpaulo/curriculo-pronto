// Servidor local só para testes: entrega dist/ debaixo do basePath do site.config.json,
// do mesmo jeito que o GitHub Pages fará. Escuta apenas em 127.0.0.1.
//   npm run servir            -> http://localhost:8103/curriculo-pronto/
//   PORTA=9000 npm run servir
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(raiz, 'site.config.json'), 'utf8'));
const distPadrao = path.join(raiz, 'dist');
const basePadrao = String(cfg.basePath || '').replace(/\/$/, '');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

export function criarServidor({ dist = distPadrao, base = basePadrao } = {}) {
  return createServer(async (req, res) => {
    const enviar = (codigo, corpo, tipo = 'text/plain; charset=utf-8') => {
      res.writeHead(codigo, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(corpo);
    };
    try {
      const endereco = new URL(req.url, 'http://localhost');
      let caminho = decodeURIComponent(endereco.pathname);
      if (base && caminho === '/') {
        res.writeHead(302, { Location: `${base}/` });
        res.end();
        return;
      }
      if (base) {
        if (!caminho.startsWith(`${base}/`) && caminho !== base) return enviar(404, 'Fora do basePath');
        caminho = caminho.slice(base.length) || '/';
      }
      let arquivo = path.normalize(path.join(dist, caminho));
      if (!`${arquivo}${path.sep}`.startsWith(`${dist}${path.sep}`)) return enviar(403, 'Proibido');
      let info = await stat(arquivo).catch(() => null);
      if (info && info.isDirectory()) {
        if (!caminho.endsWith('/')) {
          res.writeHead(301, { Location: `${base}${caminho}/${endereco.search}` });
          res.end();
          return;
        }
        arquivo = path.join(arquivo, 'index.html');
        info = await stat(arquivo).catch(() => null);
      }
      if (!info) return enviar(404, await readFile(path.join(dist, '404.html')), TIPOS['.html']);
      enviar(200, await readFile(arquivo), TIPOS[path.extname(arquivo)] || 'application/octet-stream');
    } catch {
      enviar(500, 'Erro');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const porta = Number(process.env.PORTA || 8103);
  criarServidor().listen(porta, '127.0.0.1', () => {
    console.log(`Servindo dist/ em http://localhost:${porta}${basePadrao}/ (Ctrl+C para parar, PID ${process.pid})`);
  });
}
