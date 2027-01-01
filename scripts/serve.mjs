// Local server for tests only: serves dist/ under the basePath of site.config.json, just like GitHub Pages
// will. Listens only on 127.0.0.1.
//   npm run serve            -> http://localhost:8103/curriculo-pronto/
//   PORT=9000 npm run serve
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const defaultDist = path.join(root, 'dist');
const defaultBase = String(cfg.basePath || '').replace(/\/$/, '');

const TYPES = {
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

export function createSiteServer({ dist = defaultDist, base = defaultBase } = {}) {
  return createServer(async (req, res) => {
    const send = (code, body, type = 'text/plain; charset=utf-8') => {
      res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(body);
    };
    try {
      const address = new URL(req.url, 'http://localhost');
      let urlPath = decodeURIComponent(address.pathname);
      if (base && urlPath === '/') {
        res.writeHead(302, { Location: `${base}/` });
        res.end();
        return;
      }
      if (base) {
        if (!urlPath.startsWith(`${base}/`) && urlPath !== base) return send(404, 'Outside the basePath');
        urlPath = urlPath.slice(base.length) || '/';
      }
      let file = path.normalize(path.join(dist, urlPath));
      if (!`${file}${path.sep}`.startsWith(`${dist}${path.sep}`)) return send(403, 'Forbidden');
      let info = await stat(file).catch(() => null);
      if (info && info.isDirectory()) {
        if (!urlPath.endsWith('/')) {
          res.writeHead(301, { Location: `${base}${urlPath}/${address.search}` });
          res.end();
          return;
        }
        file = path.join(file, 'index.html');
        info = await stat(file).catch(() => null);
      }
      if (!info) return send(404, await readFile(path.join(dist, '404.html')), TYPES['.html']);
      send(200, await readFile(file), TYPES[path.extname(file)] || 'application/octet-stream');
    } catch {
      send(500, 'Error');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8103);
  createSiteServer().listen(port, '127.0.0.1', () => {
    console.log(`Serving dist/ at http://localhost:${port}${defaultBase}/ (Ctrl+C to stop, PID ${process.pid})`);
  });
}
