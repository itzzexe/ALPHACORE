// What the platform can do, described from the routes themselves.
//
// The deputy may call any operation, so it has to know them, and a list kept
// by hand of nine hundred would be wrong by Friday. The method and path come
// from the table the server dispatches on; the fields come from reading the
// handler: `need(body, 'x')` is required, `body.x` is optional, and `...body`
// is followed into the function it is handed to, whose parameters say the rest.
//
// What cannot be read this way is what a field should look like. The platform
// answers that itself — a wrong value is refused with a sentence, and the
// sentence goes back to whoever is asking.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { riskOf } from './risk.js';
import { terms, norm } from './lexicon.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function template(re) {
  const used = new Set();
  const segs = re.source.replace(/^\^/, '').replace(/\$$/, '').replace(/\\\//g, '/').split('/');
  return segs.map((seg, i) => {
    if (!seg.includes('(')) return seg;
    const prev = segs.slice(0, i).reverse().find((s) => s && !s.includes('(')) || 'item';
    const alts = /^\(([\w-]+(?:\|[\w-]+)+)\)$/.exec(seg);
    if (alts) return `{${alts[1]}}`;
    let name = `${prev.replace(/s$/, '')}Id`;
    for (let n = 2; used.has(name); n++) name = `${name}${n}`;
    used.add(name);
    return `{${name}}`;
  }).join('/');
}

let files = null;
/** api.js's imports: which file a function called in a handler lives in. */
function importsOf() {
  if (files) return files;
  files = { ns: new Map(), names: new Map(), text: new Map() };
  const api = fs.readFileSync(path.join(SRC, 'api.js'), 'utf8');
  for (const m of api.matchAll(/^import \* as (\w+) from '(\.[^']+)'/gm)) files.ns.set(m[1], m[2]);
  for (const m of api.matchAll(/^import \{([^}]+)\} from '(\.[^']+)'/gms)) {
    for (const part of m[1].split(',')) {
      const [name, alias] = part.trim().split(/\s+as\s+/);
      if (name) files.names.set(alias || name, { name, file: m[2] });
    }
  }
  return files;
}
function parametersOf(call) {
  const f = importsOf();
  const [a, b] = call.split('.');
  const hit = b ? (f.ns.has(a) ? { name: b, file: f.ns.get(a) } : null) : f.names.get(a);
  if (!hit) return [];
  if (!f.text.has(hit.file)) { try { f.text.set(hit.file, fs.readFileSync(path.join(SRC, hit.file), 'utf8')); } catch { f.text.set(hit.file, ''); } }
  const m = f.text.get(hit.file).match(new RegExp(`export (?:async )?function ${hit.name}\\((?:\\w+,\\s*)?\\{([^)]*?)\\}`));
  return m ? m[1].split(',').map((p) => p.trim()).filter((p) => /^\w+/.test(p)).map((p) => ({ name: p.match(/^\w+/)[0], required: !p.includes('=') })) : [];
}

const NOT_FIELDS = new Set(['actor', 'id', 'asManager', 'selfEmployeeId']);
function fieldsOf(handler) {
  const src = handler.toString();
  const out = new Map();
  for (const m of src.matchAll(/need\(body, '(\w+)'\)/g)) out.set(m[1], true);
  for (const m of src.matchAll(/\bbody\??\.(\w+)/g)) if (!out.has(m[1])) out.set(m[1], false);
  for (const m of src.matchAll(/([\w.]+)\((?:[^()]*,\s*)?\{[^{}]*\.\.\.body/g)) for (const p of parametersOf(m[1])) if (!out.has(p.name)) out.set(p.name, p.required);
  // Handed over whole: `Module.fn(body, …)`.
  for (const m of src.matchAll(/([\w.]+)\(body[,)]/g)) if (m[1] !== 'need') for (const p of parametersOf(m[1])) if (!out.has(p.name)) out.set(p.name, p.required);
  return [...out].filter(([k]) => !NOT_FIELDS.has(k)).map(([name, required]) => ({ name, required }));
}

/** Lazily, once: reading a few hundred handlers is not something to do at boot. */
export function buildCatalogue({ operations, permFor }) {
  let list = null;
  return () => {
    if (list) return list;
    list = operations().map((o) => {
      const p = template(o.pattern);
      const concrete = p.replace(/\{([^}|]+)[^}]*\}/g, (_, k) => (k.endsWith('Id') || /Id\d*$/.test(k) ? '1' : k));
      let perm = null;
      try { perm = permFor(o.method, concrete); } catch { perm = null; }
      const fields = o.method === 'GET' ? [] : fieldsOf(o.handler);
      const words = new Set(norm(p.replace(/[/{}|_-]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')).split(' ').concat(fields.map((f) => f.name.toLowerCase())));
      return { method: o.method, path: p, pattern: o.pattern, perm, risk: riskOf(o.method, concrete, perm), fields, words };
    }).filter((o) => o.risk !== 'hands');
    return list;
  };
}

export const describe = (o) => `${o.method} ${o.path}${o.fields.length ? ` {${o.fields.map((f) => f.name + (f.required ? '' : '?')).join(', ')}}` : ''}${['weighty', 'grave'].includes(o.risk) ? ` [${o.risk}]` : ''}`;

const stem = (w) => w.replace(/(ies|es|s)$/, '');
/** The operations whose names answer to these words, best first. */
export function search(list, text, { limit = 14, allowed = () => true } = {}) {
  const want = terms(text).map(stem);
  if (!want.length) return [];
  const scored = [];
  for (const o of list) {
    if (!allowed(o)) continue;
    let s = 0;
    const segs = o.path.toLowerCase().split(/[/-]/).map(stem);
    for (const w of want) {
      if (segs.includes(w)) s += 5;
      else if (segs.some((x) => x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x)))) s += 3;
      else if (o.words.has(w)) s += 1;
    }
    // Shorter paths are the ordinary form of a thing; break ties toward them.
    if (s) scored.push([s - o.path.split('/').length * 0.2, o]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, o]) => o);
}
