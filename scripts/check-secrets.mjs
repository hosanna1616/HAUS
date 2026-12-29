// Fails if a secret value or a secret-looking string is present in source files or the browser bundle.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', '.git', '.data', 'media', 'tests']);
const NAMES = ['NEXTAUTH_SECRET', 'GOOGLE_CLIENT_SECRET', 'PAYPAL_CLIENT_SECRET', 'CHAPA_SECRET_KEY', 'CHAPA_WEBHOOK_SECRET'];
const PATTERNS = [/CHASECK(_TEST)?-[A-Za-z0-9]{12,}/, /GOCSPX-[A-Za-z0-9_-]{10,}/, /\bE[A-Za-z0-9_-]{78}\b/];

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) yield* walk(p); }
    else if (/\.(m?js|jsx|ts|tsx|json|css|html|md|example|map|rsc|txt)$/.test(e.name) && e.name !== 'package-lock.json') yield p;
  }
}

const values = NAMES.map(n => [n, process.env[n]]).filter(([, v]) => v && v.length > 8);
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^(\w+)=["']?(.+?)["']?$/);
    if (m && NAMES.includes(m[1]) && m[2].length > 8) values.push([m[1], m[2]]);
  }
}

const problems = [];
const scan = (dir, withPatterns) => {
  for (const file of walk(dir)) {
    if (/^\.env($|\.(?!example))/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const [name, v] of values) if (text.includes(v)) problems.push(`${file}: contains the value of ${name}`);
    if (!withPatterns) continue;
    for (const re of PATTERNS) if (re.test(text)) problems.push(`${file}: looks like a hard-coded key (${re})`);
    if (dir.startsWith('.next')) for (const n of NAMES) if (text.includes(n)) problems.push(`${file}: browser bundle mentions ${n}`);
  }
};
for (const d of ['app', 'components', 'lib', 'scripts']) scan(d, d !== 'scripts');
for (const f of ['next.config.mjs', '.env.example']) for (const re of PATTERNS) if (re.test(readFileSync(f, 'utf8'))) problems.push(`${f}: looks like a key`);
if (existsSync('.next/static')) scan(join('.next', 'static'), true);
else console.log('note: no build found, browser bundle not scanned (run npm run build first)');

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('No secrets found in source or browser bundle.');
