// A handler that waits on something must say so.
//
// Every write runs inside one transaction unless its handler is declared
// `async`. A plain arrow that returns somebody else's promise is neither: the
// call goes out, the transaction is rolled back under it, and the person is
// told 500 — after the request has already left the building. Nothing about
// the line looks wrong, which is why this reads all of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.ALPHACORE_MOCK = 'true';
process.env.ALPHACORE_DB = 'data/test-async-routes.db';
process.env.ALPHACORE_MASTER_KEY = Buffer.alloc(48, 35).toString('base64');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const s of ['', '-wal', '-shm']) { try { fs.rmSync(path.join(root, 'data', `test-async-routes.db${s}`)); } catch { /* first run */ } }

const api = await import('../src/api.js');
const src = fs.readFileSync(path.join(root, 'src/api.js'), 'utf8');

/** What each name in api.js really is: `Radar.readNow` or a bare `readNow`. */
async function names() {
  const known = new Map();
  for (const [, what, from] of src.matchAll(/^import\s+([\s\S]*?)\s+from\s+'(\.[^']+)';/gm)) {
    const mod = await import(pathToFileURL(path.join(root, 'src', from)).href);
    const star = what.match(/^\*\s+as\s+(\w+)$/);
    if (star) { for (const [k, v] of Object.entries(mod)) known.set(`${star[1]}.${k}`, v); continue; }
    for (const part of what.replace(/[{}]/g, '').split(',')) {
      const [name, as] = part.trim().split(/\s+as\s+/);
      if (name) known.set(as || name, mod[name]);
    }
  }
  return known;
}

test('no write returns a promise from inside a transaction', async () => {
  const known = await names();
  const waits = (fn) => typeof fn === 'function' && fn.constructor.name === 'AsyncFunction';
  const wrong = [];
  for (const [method, re, handler] of api.routes) {
    if (method === 'GET' || waits(handler)) continue;
    const body = String(handler);
    const called = [...body.matchAll(/(?<![\w.])([A-Za-z_]\w*(?:\.\w+)?)\s*\(/g)].map((m) => m[1]);
    const slow = called.filter((c) => waits(known.get(c)));
    if (slow.length) wrong.push(`${method} ${re.source} → ${slow.join(', ')}`);
  }
  assert.deepEqual(wrong, [], 'declare these handlers async');
});
