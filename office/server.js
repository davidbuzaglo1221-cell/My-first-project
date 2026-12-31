import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Office } from './lib/office.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.gltf': 'model/gltf+json', '.hdr': 'application/octet-stream' };

export function createServer(office, publicDir = path.join(here, 'public')) {
  const clients = new Set();
  const push = async () => { const d = `data: ${JSON.stringify(await office.snapshot())}\n\n`; for (const c of clients) c.write(d); };
  let clock;
  return http.createServer(async (req, res) => {
    // Only this computer, only by its own name: blocks other sites from reading through DNS tricks.
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return res.writeHead(403).end();
    if (req.method !== 'GET') return res.writeHead(405).end();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      res.flushHeaders();
      clients.add(res);
      if (clients.size === 1) { office.start(push); clock = setInterval(push, 20_000); } // clock only re-judges "working"; it reads no logs
      req.on('close', () => { clients.delete(res); if (!clients.size) { office.stop(); clearInterval(clock); } });
      await office.refresh();
      return void res.write(`data: ${JSON.stringify(await office.snapshot())}\n\n`);
    }
    let name; try { name = decodeURIComponent(url.pathname); } catch { return res.writeHead(400).end(); }
    const lib = name.startsWith('/three/'), base = lib ? path.join(here, 'node_modules') : publicDir;
    const file = path.join(base, name === '/' ? 'index.html' : name);
    if (!file.startsWith(path.join(base, lib ? 'three' : '') + (lib ? path.sep : '')) || !file.startsWith(base + path.sep)) return res.writeHead(403).end();
    try { const body = await readFile(file); res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body); }
    catch { res.writeHead(404).end(); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = JSON.parse(await readFile(process.env.OFFICE_CONFIG ?? path.join(here, 'config.json'), 'utf8'));
  const claude = process.env.CLAUDE_CONFIG_DIR ?? path.join(homedir(), '.claude');
  const office = new Office({ root: path.join(claude, 'projects'), config, limitsFile: path.join(here, '.data', 'limits.json') });
  createServer(office).listen(config.port, '127.0.0.1', () => console.log(`המשרד פתוח: http://localhost:${config.port}`));
}
