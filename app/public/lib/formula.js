// The arithmetic of a spreadsheet: read a formula, work it out, and move it.
// No eval anywhere: a sheet arrives from other people.
export const colName = (n) => { let s = ''; for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
export const colNum = (s) => [...s.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const key = (r, c) => `${colName(c)}${r + 1}`;
export const unkey = (k) => { const m = /^([A-Z]+)(\d+)$/i.exec(k); return m ? { c: colNum(m[1]), r: Number(m[2]) - 1 } : null; };
export const ROWS = 100_000; const COLS = 702;

export class Err { constructor(code) { this.code = code; } toString() { return this.code; } }
const E = (c) => { throw new Err(c); };

const TOKEN = /\s*(?:("(?:[^"]|"")*")|((?:'(?:[^']|'')+'|[\p{L}_][\p{L}\p{N}_.]*)!)?(\$?[A-Za-z]{1,3}\$?\d{1,6}(?::\$?[A-Za-z]{1,3}\$?\d{1,6})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3})(?![\p{L}\p{N}_(.])|(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|([\p{L}_][\p{L}\p{N}_.]*)|(<>|<=|>=|[-+*/^&=<>(),;%])|(#[A-Z/0!?]+)|(.))/yu;
function tokens(src) {
  const out = []; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    if (!src.slice(TOKEN.lastIndex).trim()) break;
    const m = TOKEN.exec(src); if (!m || m[8]) E('#ERROR!');
    if (m[1] !== undefined) out.push({ k: 'str', v: m[1].slice(1, -1).replace(/""/g, '"') });
    else if (m[3]) out.push({ k: 'ref', sheet: m[2] ? m[2].slice(0, -1).replace(/^'|'$/g, '').replace(/''/g, "'") : null, v: m[3].replace(/\$/g, '').toUpperCase() });
    else if (m[4]) out.push({ k: 'num', v: Number(m[4]) }); else if (m[5]) out.push({ k: 'name', v: m[5].toUpperCase() });
    else if (m[6]) out.push({ k: m[6] === ';' ? ',' : m[6] }); else E(m[7]);
  }
  return out;
}
function parse(src) {
  const t = tokens(src); let i = 0; let deep = 0;
  const eat = (k) => (t[i]?.k === k ? t[i++] : E('#ERROR!'));
  const left = (next, ops) => () => { let a = next(); while (ops.includes(t[i]?.k)) { const op = t[i++].k; a = { op, a, b: next() }; } return a; };
  function atom() {
    if (++deep > 4000) E('#ERROR!');
    const x = t[i++]; if (!x) E('#ERROR!');
    if (x.k === 'num' || x.k === 'str') return { v: x.v };
    if (x.k === 'ref') return { ref: x.v, sheet: x.sheet };
    if (x.k === '(') { const e = compare(); eat(')'); return e; }
    if (x.k === '-' || x.k === '+') { const e = percent(); return x.k === '-' ? { op: 'neg', a: e } : e; }
    if (x.k === 'name') {
      if (t[i]?.k !== '(') { if (x.v === 'TRUE' || x.v === 'FALSE') return { v: x.v === 'TRUE' }; E('#NAME?'); }
      i++; const args = [];
      if (t[i]?.k === ')') { i++; return { fn: x.v, args }; }
      for (;;) { args.push([',', ')'].includes(t[i]?.k) ? { v: null } : compare()); if (t[i]?.k === ',') { i++; continue; } eat(')'); return { fn: x.v, args }; }
    }
    return E('#ERROR!');
  }
  const percent = () => { let a = atom(); while (t[i]?.k === '%') { i++; a = { op: 'pct', a }; } return a; };
  const power = left(percent, ['^']); const times = left(power, ['*', '/']); const plus = left(times, ['+', '-']); const join = left(plus, ['&']); const compare = left(join, ['=', '<>', '<', '>', '<=', '>=']);
  const out = compare(); if (i < t.length) E('#ERROR!');
  return out;
}

const DAY = 86400e3; const EPOCH = Date.UTC(1899, 11, 30);
/** Excel's own way of counting days, so a date written there means the same here. */
export const toSerial = (y, m, d) => (Date.UTC(y, m - 1, d) - EPOCH) / DAY;
export const fromSerial = (n) => new Date(EPOCH + n * DAY);
const isRange = (x) => x instanceof Grid;
class Grid { constructor(rows) { this.rows = rows; } flat() { return this.rows.flat(); } }

const num = (v) => { if (v instanceof Err) throw v; if (v == null || v === '') return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0; if (isRange(v)) return num(v.rows[0]?.[0]); const p = parseInput(String(v)); return typeof p === 'number' ? p : E('#VALUE!'); };
const str = (v) => { if (v instanceof Err) throw v; if (isRange(v)) return str(v.rows[0]?.[0]); return v == null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v); };
const yes = (v) => { if (isRange(v)) v = v.rows[0]?.[0]; if (v instanceof Err) throw v; return typeof v === 'string' ? v.toUpperCase() === 'TRUE' : Boolean(v); };
const nums = (args) => args.flatMap((a) => { if (a instanceof Err) throw a; return isRange(a) ? a.flat().filter((v) => { if (v instanceof Err) throw v; return typeof v === 'number'; }) : a == null ? [] : [num(a)]; });
const sum = (l) => l.reduce((a, b) => a + b, 0); const mean = (l) => (l.length ? sum(l) / l.length : E('#DIV/0!'));
const vari = (l, d) => { if (l.length <= d) E('#DIV/0!'); const m = mean(l); return sum(l.map((x) => (x - m) ** 2)) / (l.length - d); };
const round = (x, d, f = Math.round) => { const p = 10 ** d; const v = Math.abs(x) * p; return (Math.sign(x) * f(Number(v.toPrecision(15)))) / p; };
const same = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : (a ?? (typeof b === 'string' ? '' : 0)) === (b ?? (typeof a === 'string' ? '' : 0)));
const less = (a, b) => { const o = (x) => (typeof x === 'number' || x == null ? 0 : typeof x === 'string' ? 1 : 2); return o(a) !== o(b) ? o(a) < o(b) : typeof a === 'string' ? a.toLowerCase() < b.toLowerCase() : (a ?? 0) < (b ?? 0); };
/** ">=10", "sara*", 5 — what SUMIF and its family compare with. */
function test(c) {
  if (isRange(c)) c = c.rows[0]?.[0];
  if (typeof c !== 'string') return (v) => v != null && same(v, c);
  const [, op, rest] = /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(c); const p = parseInput(rest);
  if (op && !['=', '<>'].includes(op)) return (v) => typeof v === typeof p && { '<': less(v, p), '>': less(p, v), '<=': !less(p, v), '>=': !less(v, p) }[op];
  const re = typeof p === 'string' && /[*?]/.test(p) ? new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '[\\s\\S]*').replace(/\?/g, '[\\s\\S]')}$`, 'i') : null;
  const hit = re ? (v) => typeof v === 'string' && v.length < 5000 && re.test(v) : (v) => (p === '' ? v == null || v === '' : same(v, p) && v != null);
  return op === '<>' ? (v) => !hit(v) : hit;
}
const where = (pairs) => { const n = pairs[0]?.flat().length || 0; const t = []; for (let i = 0; i < pairs.length; i += 2) t.push([pairs[i].flat(), test(pairs[i + 1])]); return Array.from({ length: n }, (_x, i) => t.every(([l, f]) => f(l[i]))); };
const numeric = (v) => typeof v === 'number';
const date = (v) => fromSerial(num(v));
const now = () => { const d = new Date(); return EPOCH + 0 * DAY + (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - EPOCH); };
const pmt = (r, n, pv, fv = 0, type = 0) => (r === 0 ? -(pv + fv) / n : (-r * (pv * (1 + r) ** n + fv)) / ((1 + r * type) * ((1 + r) ** n - 1)));
const seek = (what, list, mode) => { if (mode === 0) { const f = test(typeof what === 'string' ? what.replace(/^([<>=])/, '=$1') : what); return list.findIndex(f); } let at = -1; for (let i = 0; i < list.length; i++) { if (list[i] == null) continue; if (mode > 0 ? !less(what, list[i]) : !less(list[i], what)) at = i; else break; } return at; };

export const FN = {
  SUM: (...a) => sum(nums(a)), AVERAGE: (...a) => mean(nums(a)), MIN: (...a) => { const l = nums(a); return l.length ? l.reduce((x, y) => Math.min(x, y)) : 0; }, MAX: (...a) => { const l = nums(a); return l.length ? l.reduce((x, y) => Math.max(x, y)) : 0; },
  COUNT: (...a) => a.flatMap((x) => (isRange(x) ? x.flat() : [x])).filter(numeric).length, COUNTA: (...a) => a.flatMap((x) => (isRange(x) ? x.flat() : [x])).filter((v) => v != null && v !== '').length, COUNTBLANK: (a) => a.flat().filter((v) => v == null || v === '').length,
  PRODUCT: (...a) => nums(a).reduce((x, y) => x * y, 1), MEDIAN: (...a) => { const l = nums(a).sort((x, y) => x - y); return l.length ? (l[(l.length - 1) >> 1] + l[l.length >> 1]) / 2 : E('#NUM!'); },
  MODE: (...a) => { const m = new Map(); for (const x of nums(a)) m.set(x, (m.get(x) || 0) + 1); const b = [...m].sort((x, y) => y[1] - x[1])[0]; return b?.[1] > 1 ? b[0] : E('#N/A'); },
  STDEV: (...a) => Math.sqrt(vari(nums(a), 1)), STDEVP: (...a) => Math.sqrt(vari(nums(a), 0)), VAR: (...a) => vari(nums(a), 1), VARP: (...a) => vari(nums(a), 0),
  LARGE: (a, k) => nums([a]).sort((x, y) => y - x)[num(k) - 1] ?? E('#NUM!'), SMALL: (a, k) => nums([a]).sort((x, y) => x - y)[num(k) - 1] ?? E('#NUM!'),
  RANK: (x, a, up) => 1 + nums([a]).filter((v) => (num(up) ? v < num(x) : v > num(x))).length,
  PERCENTILE: (a, p) => { const l = nums([a]).sort((x, y) => x - y); const i = num(p) * (l.length - 1); return l.length ? l[Math.floor(i)] + (l[Math.ceil(i)] - l[Math.floor(i)]) * (i % 1) : E('#NUM!'); }, QUARTILE: (a, k) => FN.PERCENTILE(a, num(k) / 4),
  CORREL: (a, b) => { const x = nums([a]); const y = nums([b]); if (x.length !== y.length) E('#N/A'); const mx = mean(x); const my = mean(y); return sum(x.map((v, i) => (v - mx) * (y[i] - my))) / Math.sqrt(sum(x.map((v) => (v - mx) ** 2)) * sum(y.map((v) => (v - my) ** 2))); },
  SUMIF: (r, c, s) => { const v = (s || r).flat(); return sum(where([r, c]).map((ok, i) => (ok && numeric(v[i]) ? v[i] : 0))); }, COUNTIF: (r, c) => where([r, c]).filter(Boolean).length,
  AVERAGEIF: (r, c, s) => { const v = (s || r).flat(); return mean(where([r, c]).flatMap((ok, i) => (ok && numeric(v[i]) ? [v[i]] : []))); },
  SUMIFS: (s, ...p) => { const v = s.flat(); return sum(where(p).map((ok, i) => (ok && numeric(v[i]) ? v[i] : 0))); }, COUNTIFS: (...p) => where(p).filter(Boolean).length, AVERAGEIFS: (s, ...p) => { const v = s.flat(); return mean(where(p).flatMap((ok, i) => (ok && numeric(v[i]) ? [v[i]] : []))); },
  MAXIFS: (s, ...p) => { const v = s.flat(); return Math.max(0, ...where(p).flatMap((ok, i) => (ok && numeric(v[i]) ? [v[i]] : [])).slice(0, 60000)); }, MINIFS: (s, ...p) => { const v = s.flat(); const l = where(p).flatMap((ok, i) => (ok && numeric(v[i]) ? [v[i]] : [])).slice(0, 60000); return l.length ? Math.min(...l) : 0; },
  SUMPRODUCT: (...a) => sum(a[0].flat().map((_v, i) => a.reduce((p, r) => p * (numeric(r.flat()[i]) ? r.flat()[i] : 0), 1))),
  ROUND: (x, d) => round(num(x), num(d)), ROUNDUP: (x, d) => round(num(x), num(d), Math.ceil), ROUNDDOWN: (x, d) => round(num(x), num(d), Math.floor), INT: (x) => Math.floor(num(x)), TRUNC: (x, d) => round(num(x), num(d), Math.floor),
  ABS: (x) => Math.abs(num(x)), SIGN: (x) => Math.sign(num(x)), SQRT: (x) => (num(x) < 0 ? E('#NUM!') : Math.sqrt(num(x))), POWER: (x, y) => num(x) ** num(y), EXP: (x) => Math.exp(num(x)), LN: (x) => (num(x) > 0 ? Math.log(num(x)) : E('#NUM!')), LOG10: (x) => (num(x) > 0 ? Math.log10(num(x)) : E('#NUM!')), LOG: (x, b) => (num(x) > 0 ? Math.log(num(x)) / Math.log(b == null ? 10 : num(b)) : E('#NUM!')),
  MOD: (x, y) => (num(y) === 0 ? E('#DIV/0!') : num(x) - num(y) * Math.floor(num(x) / num(y))), CEILING: (x, s) => { const k = s == null ? 1 : num(s); return k ? Math.ceil(num(x) / k) * k : 0; }, FLOOR: (x, s) => { const k = s == null ? 1 : num(s); return k ? Math.floor(num(x) / k) * k : 0; },
  PI: () => Math.PI, SIN: (x) => Math.sin(num(x)), COS: (x) => Math.cos(num(x)), TAN: (x) => Math.tan(num(x)), ASIN: (x) => Math.asin(num(x)), ACOS: (x) => Math.acos(num(x)), ATAN: (x) => Math.atan(num(x)), RADIANS: (x) => (num(x) * Math.PI) / 180, DEGREES: (x) => (num(x) * 180) / Math.PI,
  RAND: () => Math.random(), RANDBETWEEN: (a, b) => Math.floor(num(a) + Math.random() * (num(b) - num(a) + 1)), FACT: (x) => { let r = 1; for (let i = 2; i <= Math.min(170, num(x)); i++) r *= i; return r; }, GCD: (...a) => nums(a).reduce((x, y) => { while (y) [x, y] = [y, x % y]; return x; }), EVEN: (x) => Math.ceil(num(x) / 2) * 2, ODD: (x) => Math.ceil((num(x) - 1) / 2) * 2 + 1,
  AND: (...a) => a.flatMap((x) => (isRange(x) ? x.flat().filter((v) => v != null) : [x])).every(yes), OR: (...a) => a.flatMap((x) => (isRange(x) ? x.flat() : [x])).some(yes), NOT: (x) => !yes(x), XOR: (...a) => a.filter(yes).length % 2 === 1, TRUE: () => true, FALSE: () => false,
  ISBLANK: (x) => x == null, ISNUMBER: numeric, ISTEXT: (x) => typeof x === 'string', NA: () => E('#N/A'),
  LEN: (x) => str(x).length, UPPER: (x) => str(x).toUpperCase(), LOWER: (x) => str(x).toLowerCase(), PROPER: (x) => str(x).toLowerCase().replace(/(^|[^\p{L}])\p{L}/gu, (m) => m.toUpperCase()), TRIM: (x) => str(x).trim().replace(/ +/g, ' '),
  LEFT: (x, n) => str(x).slice(0, n == null ? 1 : num(n)), RIGHT: (x, n) => { const k = n == null ? 1 : num(n); return k ? str(x).slice(-k) : ''; }, MID: (x, s, n) => str(x).substr(num(s) - 1, num(n)), CONCAT: (...a) => a.flatMap((x) => (isRange(x) ? x.flat() : [x])).map(str).join(''), TEXTJOIN: (d, skip, ...a) => a.flatMap((x) => (isRange(x) ? x.flat() : [x])).map(str).filter((s) => !yes(skip) || s).join(str(d)),
  FIND: (w, x, s) => { const i = str(x).indexOf(str(w), num(s ?? 1) - 1); return i < 0 ? E('#VALUE!') : i + 1; }, SEARCH: (w, x, s) => { const i = str(x).toLowerCase().indexOf(str(w).toLowerCase(), num(s ?? 1) - 1); return i < 0 ? E('#VALUE!') : i + 1; },
  SUBSTITUTE: (x, a, b) => (str(a) ? str(x).split(str(a)).join(str(b)) : str(x)), REPLACE: (x, s, n, b) => str(x).slice(0, num(s) - 1) + str(b) + str(x).slice(num(s) - 1 + num(n)), REPT: (x, n) => (str(x).length * num(n) > 32000 ? E('#VALUE!') : str(x).repeat(Math.max(0, num(n)))), VALUE: (x) => num(x), TEXT: (x, f) => show(isRange(x) ? x.rows[0]?.[0] : x, str(f)), EXACT: (a, b) => str(a) === str(b), CHAR: (x) => String.fromCodePoint(num(x)), CODE: (x) => str(x).codePointAt(0) ?? E('#VALUE!'),
  TODAY: () => Math.floor((now() - EPOCH) / DAY), NOW: () => (now() - EPOCH) / DAY, DATE: (y, m, d) => toSerial(num(y), num(m), num(d)), YEAR: (x) => date(x).getUTCFullYear(), MONTH: (x) => date(x).getUTCMonth() + 1, DAY: (x) => date(x).getUTCDate(), HOUR: (x) => date(num(x) + 1e-9).getUTCHours(), MINUTE: (x) => date(num(x) + 1e-9).getUTCMinutes(),
  WEEKDAY: (x, t) => { const d = date(x).getUTCDay(); return num(t) === 2 ? ((d + 6) % 7) + 1 : d + 1; }, DAYS: (a, b) => num(a) - num(b), EDATE: (x, n) => { const d = date(x); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + num(n) + 1, 0)).getUTCDate(); return toSerial(d.getUTCFullYear(), d.getUTCMonth() + 1 + num(n), Math.min(d.getUTCDate(), last)); }, EOMONTH: (x, n) => { const d = date(x); return toSerial(d.getUTCFullYear(), d.getUTCMonth() + 2 + num(n), 0); },
  DATEDIF: (a, b, u) => { const x = date(a); const y = date(b); const m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth() - (y.getUTCDate() < x.getUTCDate() ? 1 : 0); return { D: Math.floor(num(b)) - Math.floor(num(a)), M: m, Y: Math.floor(m / 12) }[str(u).toUpperCase()] ?? E('#NUM!'); },
  NETWORKDAYS: (a, b, h) => { const off = new Set(h ? nums([h]) : []); let n = 0; for (let d = Math.floor(num(a)); d <= Math.min(num(b), num(a) + 40000); d++) { const w = date(d).getUTCDay(); if (w !== 0 && w !== 6 && !off.has(d)) n++; } return n; },
  VLOOKUP: (x, t, c, near) => { const i = seek(isRange(x) ? x.rows[0][0] : x, t.rows.map((r) => r[0]), near == null || yes(near) ? 1 : 0); return i < 0 ? E('#N/A') : t.rows[i][num(c) - 1] === undefined ? E('#REF!') : t.rows[i][num(c) - 1]; },
  HLOOKUP: (x, t, r, near) => { const i = seek(x, t.rows[0], near == null || yes(near) ? 1 : 0); return i < 0 ? E('#N/A') : t.rows[num(r) - 1]?.[i] ?? E('#REF!'); },
  XLOOKUP: (x, a, b, none) => { const i = seek(isRange(x) ? x.rows[0][0] : x, a.flat(), 0); return i < 0 ? none ?? E('#N/A') : b.flat()[i]; },
  MATCH: (x, a, m) => { const i = seek(isRange(x) ? x.rows[0][0] : x, a.flat(), m == null ? 1 : num(m)); return i < 0 ? E('#N/A') : i + 1; }, INDEX: (a, r, c) => { const one = a.rows.length === 1 && c == null; const v = one ? a.rows[0][num(r) - 1] : a.rows[(num(r) || 1) - 1]?.[(c == null ? 1 : num(c)) - 1]; return v === undefined ? E('#REF!') : v; },
  ROWS: (a) => a.rows.length, COLUMNS: (a) => a.rows[0].length, CHOOSE: (i, ...a) => a[num(i) - 1] ?? E('#VALUE!'), UNIQUECOUNT: (a) => new Set(a.flat().filter((v) => v != null && v !== '').map((v) => (typeof v === 'string' ? v.toLowerCase() : v))).size,
  PMT: (r, n, pv, fv, t) => pmt(num(r), num(n), num(pv), num(fv), num(t)), FV: (r, n, p, pv, t) => { r = num(r); n = num(n); return r === 0 ? -(num(pv) + num(p) * n) : -(num(pv) * (1 + r) ** n + (num(p) * (1 + r * num(t)) * ((1 + r) ** n - 1)) / r); }, PV: (r, n, p, fv, t) => { r = num(r); n = num(n); return r === 0 ? -(num(fv) + num(p) * n) : -(num(fv) + (num(p) * (1 + r * num(t)) * ((1 + r) ** n - 1)) / r) / (1 + r) ** n; },
  NPV: (r, ...a) => sum(nums(a).map((v, i) => v / (1 + num(r)) ** (i + 1))), IRR: (a, g) => { const l = nums([a]); let r = g == null ? 0.1 : num(g); for (let i = 0; i < 200; i++) { const f = sum(l.map((v, k) => v / (1 + r) ** k)); const d = sum(l.map((v, k) => (-k * v) / (1 + r) ** (k + 1))); const n = r - f / d; if (!Number.isFinite(n)) break; if (Math.abs(n - r) < 1e-10) return n; r = n; } return E('#NUM!'); },
};
Object.assign(FN, { CONCATENATE: FN.CONCAT, 'STDEV.S': FN.STDEV, 'STDEV.P': FN.STDEVP, 'VAR.S': FN.VAR, 'VAR.P': FN.VARP, AVG: FN.AVERAGE, 'RANK.EQ': FN.RANK });
/** These look before they work the rest out, so an error in the branch not taken is not an error. */
const LAZY = {
  IF: (a, ev) => (yes(ev(a[0])) ? (a[1] ? ev(a[1]) : true) : a[2] ? ev(a[2]) : false),
  IFS: (a, ev) => { for (let i = 0; i + 1 < a.length; i += 2) if (yes(ev(a[i]))) return ev(a[i + 1]); return E('#N/A'); },
  IFERROR: (a, ev) => { try { const v = ev(a[0]); if (!(v instanceof Err)) return v; } catch (e) { if (!(e instanceof Err)) throw e; } return ev(a[1]); },
  IFNA: (a, ev) => { try { const v = ev(a[0]); if (v?.code !== '#N/A') return v; } catch (e) { if (e?.code !== '#N/A') throw e; } return ev(a[1]); },
  ISERROR: (a, ev) => { try { return ev(a[0]) instanceof Err; } catch (e) { if (e instanceof Err) return true; throw e; } },
  SWITCH: (a, ev) => { const x = ev(a[0]); let i = 1; for (; i + 1 < a.length; i += 2) if (same(x, ev(a[i]))) return ev(a[i + 1]); return i < a.length ? ev(a[i]) : E('#N/A'); },
};
export const NAMES = [...Object.keys(FN), ...Object.keys(LAZY)].filter((n) => !n.includes('.')).sort();

/** What was typed, as what it means: a number, a percentage, a date, true, or words. */
export function parseInput(s) {
  const t = String(s).trim().replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660);
  if (t === '') return '';
  if (/^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][-+]?\d+)?$/.test(t) && /\d/.test(t)) return Number(t.replace(/,/g, ''));
  if (/^[-+]?\d+(\.\d+)?%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?$/.exec(t); if (m && m[2] <= 12 && m[3] <= 31) return toSerial(+m[1], +m[2], +m[3]) + ((+m[4] || 0) * 60 + (+m[5] || 0)) / 1440;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t); if (m && m[2] <= 12 && m[1] <= 31) return toSerial(+m[3], +m[2], +m[1]);
  if (/^(true|false)$/i.test(t)) return t.toLowerCase() === 'true';
  return String(s);
}
/** The format a value brings with it when it is typed. */
export const formatOf = (s) => { const t = String(s).trim(); return /%$/.test(t) ? '0.##%' : /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})$/.test(t) ? 'yyyy-mm-dd' : /^\d{4}-\d{1,2}-\d{1,2}[T ]\d/.test(t) ? 'yyyy-mm-dd hh:mm' : null; };

const plain = (n) => { if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n); const a = Math.abs(n); return a >= 1e15 || (a < 1e-6 && a > 0) ? n.toExponential(5).replace(/\.?0+e/, 'e') : String(Number(n.toPrecision(11))); };
/** A value as it is shown. Formats are Excel's own words, the common ones. */
export function show(v, f = '') {
  if (v == null) return ''; if (v instanceof Err) return v.code; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (typeof v !== 'number') return String(v);
  if (!Number.isFinite(v)) return '#NUM!'; if (!f || f === 'General' || f === '@') return plain(v);
  const bare = f.split(';')[v < 0 && f.includes(';') ? 1 : 0].replace(/\[[^\]]*\]/g, '').replace(/\\(.)/g, '$1');
  if (/[ymdhs]/i.test(bare.replace(/"[^"]*"/g, '')) && !/[#0]/.test(bare)) {
    const d = fromSerial(Math.round(v * 86400) / 86400); const p = (n) => String(n).padStart(2, '0'); const pm = /am\/pm/i.test(bare); let hour = false;
    return bare.replace(/"([^"]*)"|am\/pm|y+|m+|d+|h+|s+/gi, (t, q) => {
      if (q !== undefined) return q; const l = t.toLowerCase(); const c = l[0];
      if (l === 'am/pm') return d.getUTCHours() < 12 ? 'AM' : 'PM'; if (c === 'y') return l.length > 2 ? d.getUTCFullYear() : p(d.getUTCFullYear() % 100);
      if (c === 'h') { hour = true; const h = pm ? d.getUTCHours() % 12 || 12 : d.getUTCHours(); return l.length > 1 ? p(h) : h; } if (c === 's') return p(d.getUTCSeconds());
      if (c === 'd') return l.length > 2 ? new Intl.DateTimeFormat('en', { weekday: l.length > 3 ? 'long' : 'short', timeZone: 'UTC' }).format(d) : l.length > 1 ? p(d.getUTCDate()) : d.getUTCDate();
      if (hour) { hour = false; return p(d.getUTCMinutes()); } return l.length > 2 ? new Intl.DateTimeFormat('en', { month: l.length > 3 ? 'long' : 'short', timeZone: 'UTC' }).format(d) : l.length > 1 ? p(d.getUTCMonth() + 1) : d.getUTCMonth() + 1;
    });
  }
  const m = /[#0][#0,.]*(E\+0+)?/.exec(bare.replace(/"[^"]*"/g, (q) => '\u0001'.repeat(q.length))); if (!m) return bare.replace(/"/g, '') || plain(v);
  const pct = bare.includes('%'); let x = Math.abs(pct ? v * 100 : v); const spec = m[0]; const [whole, frac = ''] = spec.replace(/E.*/, '').split('.'); let out;
  if (m[1]) out = x.toExponential(frac.length).replace(/e([-+])(\d)$/, 'E$10$2');
  else { const min = (frac.match(/0/g) || []).length; x = Number(round(x, frac.length).toFixed(frac.length)); out = x.toFixed(frac.length); if (min < frac.length) out = out.replace(new RegExp(`0{1,${frac.length - min}}$`), '').replace(/\.$/, ''); let [a, b] = out.split('.'); a = a.padStart((whole.match(/0/g) || []).length, '0'); if (whole.includes(',')) a = a.replace(/\B(?=(\d{3})+(?!\d))/g, ','); out = b ? `${a}.${b}` : a; }
  return `${v < 0 && !f.includes(';') && Number(out.replace(/,/g, '')) !== 0 ? '-' : ''}${bare.slice(0, m.index)}${out}${bare.slice(m.index + spec.length)}`.replace(/"/g, '');
}

/** The same formula, one place over: $ holds still, the rest moves. */
export function shift(src, dr, dc) {
  return src.replace(/("(?:[^"]|"")*")|(\$?)([A-Za-z]{1,3})(\$?)(\d{1,6})(?![\p{L}\p{N}_(])/gu, (m, q, ca, c, ra, r, at) => {
    if (q || /[\p{L}\p{N}_.]/u.test(src[at - 1] || '')) return m;
    const nc = ca ? colNum(c) : colNum(c) + dc; const nr = ra ? Number(r) : Number(r) + dr;
    return nc < 0 || nr < 1 ? '#REF!' : `${ca}${colName(nc)}${ra}${nr}`;
  });
}
/** The same formula after `n` rows (or columns) came or went at `at` — on its own sheet, or on the sheet called `name` that it reads from. */
export function reflow(src, axis, at, n, { own = true, name = '' } = {}) {
  const mv = (i) => (n < 0 && i >= at && i < at - n ? null : i >= at ? i + n : i);
  return src.replace(/("(?:[^"]|"")*")|((?:'[^']+'|[\p{L}_][\p{L}\p{N}_]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d{1,6})(?::(\$?)([A-Za-z]{1,3})(\$?)(\d{1,6}))?(?![\p{L}\p{N}_(])/gu, (m, q, sheet, a1, c1, b1, r1, a2, c2, b2, r2, off) => {
    const far = sheet && sheet.slice(0, -1).replace(/^'|'$/g, '').toLowerCase() === name.toLowerCase(); if (q || (sheet ? !far : !own) || /[\p{L}\p{N}_.]/u.test(src[off - 1] || '')) return m;
    const pre = sheet || ''; const row = axis === 'row'; let p = row ? Number(r1) - 1 : colNum(c1); const put = (i, a, c, b, r) => (row ? `${a}${c}${b}${i + 1}` : `${a}${colName(i)}${b}${r}`);
    if (c2 === undefined) { p = mv(p); return p == null ? '#REF!' : pre + put(p, a1, c1, b1, r1); }
    let z = row ? Number(r2) - 1 : colNum(c2); let s = mv(p); let e = mv(z);
    if (s == null && e == null) return '#REF!'; if (s == null) s = at; if (e == null) e = at - 1;
    return `${pre}${put(s, a1, c1, b1, r1)}:${put(e, a2, c2, b2, r2)}`;
  });
}

/** A workbook that can be asked for any value. Works each cell out once, and says so when one waits for itself. */
export class Calc {
  constructor(book) { this.book = book; this.trees = new Map(); this.reset(); }
  reset() { this.memo = new Map(); this.sizes = new Map(); this.busy = new Set(); this.depth = 0; }
  sheet(name) { return this.book.sheets.findIndex((s) => s.name.toLowerCase() === name.toLowerCase()); }
  extent(si) { let e = this.sizes.get(si); if (!e) { e = { r: 0, c: 0 }; for (const k in this.book.sheets[si].cells) { const p = unkey(k); if (p) { e.r = Math.max(e.r, p.r); e.c = Math.max(e.c, p.c); } } this.sizes.set(si, e); } return e; }
  value(si, k) {
    const cell = this.book.sheets[si]?.cells[k]; if (!cell) return null; if (!cell.f) return cell.v ?? null;
    const id = `${si}!${k}`; if (this.memo.has(id)) return this.memo.get(id);
    if (this.busy.has(id)) return new Err('#CYCLE!'); if (this.depth > 1200) return new Err('#DEPTH!');
    this.busy.add(id); this.depth++; let v;
    try { let t = this.trees.get(cell.f); if (!t) { t = parse(cell.f.replace(/^=/, '')); if (this.trees.size > 50000) this.trees.clear(); this.trees.set(cell.f, t); } v = this.ev(t, si); if (isRange(v)) v = v.rows[0]?.[0] ?? null; if (typeof v === 'number' && !Number.isFinite(v)) v = new Err('#NUM!'); if (v == null) v = 0; } catch (e) { v = e instanceof Err ? e : new Err(e instanceof RangeError ? '#DEPTH!' : '#VALUE!'); }
    this.busy.delete(id); this.depth--; this.memo.set(id, v); return v;
  }
  range(ref, si) {
    let [a, b] = ref.split(':'); let r1; let r2; let c1; let c2;
    if (/\d/.test(a)) { const x = unkey(a); const y = b ? unkey(b) : x; r1 = Math.min(x.r, y.r); r2 = Math.max(x.r, y.r); c1 = Math.min(x.c, y.c); c2 = Math.max(x.c, y.c); } else { r1 = 0; r2 = this.extent(si).r; c1 = Math.min(colNum(a), colNum(b)); c2 = Math.max(colNum(a), colNum(b)); }
    const e = this.extent(si); const h = Math.min(r2, Math.max(e.r, r1)); const w = Math.min(c2, Math.max(e.c, c1), COLS);
    return new Grid(Array.from({ length: h - r1 + 1 }, (_x, i) => Array.from({ length: w - c1 + 1 }, (_y, j) => this.value(si, key(r1 + i, c1 + j)))));
  }
  ev(n, si) {
    if ('v' in n) return n.v;
    if (n.ref) { const s = n.sheet ? this.sheet(n.sheet) : si; if (s < 0) E('#REF!'); return n.ref.includes(':') ? this.range(n.ref, s) : this.value(s, n.ref); }
    if (n.fn) { if (Object.hasOwn(LAZY, n.fn)) return LAZY[n.fn](n.args, (x) => this.ev(x, si)); if (!Object.hasOwn(FN, n.fn)) E('#NAME?'); const args = n.args.map((x) => this.ev(x, si)); for (const a of args) if (a instanceof Err) throw a; return FN[n.fn](...args); }
    if (n.op === 'neg') return -num(this.ev(n.a, si)); if (n.op === 'pct') return num(this.ev(n.a, si)) / 100;
    let a = this.ev(n.a, si); let b = this.ev(n.b, si); if (isRange(a)) a = a.rows[0]?.[0]; if (isRange(b)) b = b.rows[0]?.[0]; if (a instanceof Err) throw a; if (b instanceof Err) throw b;
    switch (n.op) {
      case '+': return num(a) + num(b); case '-': return num(a) - num(b); case '*': return num(a) * num(b); case '/': return num(b) === 0 ? E('#DIV/0!') : num(a) / num(b); case '^': return num(a) ** num(b); case '&': return str(a) + str(b);
      case '=': return same(a, b); case '<>': return !same(a, b); case '<': return less(a, b); case '>': return less(b, a); case '<=': return !less(b, a); default: return !less(a, b);
    }
  }
}

/** Comma, semicolon or tab — whichever the first line uses. */
export function parseCsv(text) {
  const s = text.replace(/^\ufeff/, ''); const head = s.slice(0, s.search(/\n|$/)); const sep = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = [[]]; let cur = ''; let q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"' && !cur) q = true; else if (c === sep) { rows.at(-1).push(cur); cur = ''; } else if (c === '\n') { rows.at(-1).push(cur.replace(/\r$/, '')); cur = ''; rows.push([]); } else cur += c; }
  rows.at(-1).push(cur); if (rows.at(-1).length === 1 && !rows.at(-1)[0]) rows.pop();
  return rows;
}
/** Text that another program would run as a formula goes out with a mark in front of it. */
export const toCsv = (rows) => `\ufeff${rows.map((r) => r.map((v) => { const s = v == null ? '' : String(v); const safe = typeof v === 'string' && /^[=+\-@\t]/.test(s) && !/^[-+]?[\d.,]+%?$/.test(s) ? `'${s}` : s; return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; }).join(',')).join('\r\n')}`;
