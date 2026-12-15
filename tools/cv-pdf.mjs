// Genera public/cv.pdf a partir de la pàgina /cv-pdf de la web.
// Ús: npm run cv:pdf (primer fa "ng build", després això).
// Serveix dist/ en local (127.0.0.1), obre la pàgina amb Chrome o Edge sense finestra
// i la desa com a PDF A4. No fa servir cap dependència nova.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';

const root = resolve('dist/portfoli/browser');
const out = resolve('public/cv.pdf');
const port = 4317;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };

if (!existsSync(root)) {
  console.error(`No hi ha ${root}. Fes primer "ng build".`);
  process.exit(1);
}

// Servidor de la web construïda: el que no és un fitxer torna index.html (rutes d'Angular).
const server = createServer((req, res) => {
  let file = join(root, decodeURIComponent((req.url ?? '/').split('?')[0]));
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});

const browsers = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const browser = browsers.find((b) => existsSync(b));
if (!browser) {
  console.error('No he trobat Chrome ni Edge. Posa la ruta a CHROME_PATH.');
  process.exit(1);
}

server.listen(port, '127.0.0.1', () => {
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-pdf-header-footer',
    '--virtual-time-budget=8000',
    `--print-to-pdf=${out}`,
    `http://127.0.0.1:${port}/cv-pdf`,
  ];
  const chrome = spawn(browser, args, { stdio: 'ignore' });
  chrome.on('exit', (code) => {
    server.close();
    if (code === 0 && existsSync(out)) console.log(`Fet: ${out}`);
    else console.error(`Chrome ha acabat amb el codi ${code}.`);
    process.exit(code ?? 1);
  });
});
