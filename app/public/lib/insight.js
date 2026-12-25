// What a table says about itself, by arithmetic alone: no model, no page, no
// network. The sentences at the bottom are built from the same figures, so a
// number that is read out is a number that was worked out.
import { bucket, kindOf } from './pivot.js';

const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : null) : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v.replace(/,/g, ''))) ? Number(v.replace(/,/g, '')) : null);
const blank = (v) => v == null || v === '';
const tidy = (v) => Number(v.toPrecision(12));
const at = (sorted, p) => { const i = p * (sorted.length - 1); const a = sorted[Math.floor(i)]; return a + ((sorted[Math.ceil(i)] ?? a) - a) * (i % 1); };

/** A number that names a thing is not a quantity: adding up phone numbers gives nobody anything. */
function names(col, values) {
  if (/(^|[\s_-])(id|no|nr|number|code|phone|mobile|zip|year)$|^#$|رقم|رمز|كود|هاتف|موبايل|جوال|^ت$|تسلسل|^السنة$|^سنة$/i.test(col)) return true;
  return values.length > 4 && values.every((v, i) => Number.isInteger(v) && (i === 0 || v === values[i - 1] + 1));
}

/** Arabic counts one, two, a few and many in four different words; "2 rows" said in one of them is a mistake in every other. */
export const counted = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${n % 100 >= 11 ? many : one}`);

/** The column a table is usually about, when nobody says which. */
export const MAIN = /total|amount|value|sales|revenue|مجموع|اجمالي|إجمالي|مبلغ|قيمة|مبيعات|ايراد|إيراد/i;

/** A price or a percentage is a quantity, but the sum of prices is not. */
export const RATE = /price|rate|percent|ratio|share|\bage\b|score|سعر|نسبة|معدل|بالمئة|عمر|درجة|%/i;

function profile(table, col) {
  const i = table.columns.indexOf(col); const all = table.rows.map((r) => r[i]); const kind = kindOf(table, col); const full = all.filter((v) => !blank(v));
  const count = new Map(); for (const v of full) count.set(String(v), (count.get(String(v)) || 0) + 1);
  const out = { name: col, kind, filled: full.length, missing: all.length - full.length, distinct: count.size };
  if (kind === 'number') {
    const list = all.map((v, row) => ({ v: num(v), row })).filter((x) => x.v !== null); const s = list.map((x) => x.v).sort((a, b) => a - b); const sum = s.reduce((a, b) => a + b, 0); const avg = sum / s.length;
    const [q1, q3] = [at(s, 0.25), at(s, 0.75)]; const reach = 3 * (q3 - q1);
    out.names = names(col, list.map((x) => x.v)); out.rate = !out.names && RATE.test(col);
    Object.assign(out, { sum: tidy(sum), avg: tidy(avg), min: s[0], max: s.at(-1), median: tidy(at(s, 0.5)), sd: s.length > 1 ? tidy(Math.sqrt(s.reduce((a, b) => a + (b - avg) ** 2, 0) / (s.length - 1))) : 0, wrong: full.length - list.length });
    // Three quartile ranges out, not one and a half: an oddity worth a person's time, not a tenth of the rows.
    out.odd = out.names || s.length < 8 || !reach ? [] : list.filter((x) => x.v < q1 - reach || x.v > q3 + reach).sort((a, b) => Math.abs(b.v - avg) - Math.abs(a.v - avg)).slice(0, 5).map((x) => ({ row: x.row, value: x.v }));
  } else if (kind === 'date') { const s = full.map(String).sort(); out.from = s[0]; out.to = s.at(-1); } else out.top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([value, n]) => ({ value, n }));
  return out;
}

/** Everything worth saying about { columns, rows }. */
export function study(table) {
  const columns = table.columns.map((c) => profile(table, c)); const rows = table.rows.length;
  const sums = columns.filter((c) => c.kind === 'number' && !c.names); const col = (c) => table.columns.indexOf(c.name);
  const seen = new Map(); let doubles = 0; for (const r of table.rows) { const k = JSON.stringify(r); if (seen.has(k)) doubles++; else seen.set(k, 1); }
  // The groups a person would ask about: a handful of names, each used more than once.
  const groupers = columns.filter((c) => c.kind === 'text' && c.distinct > 1 && (c.distinct <= 30 || c.distinct <= rows / 3) && c.distinct < rows).sort((a, b) => a.distinct - b.distinct).slice(0, 3);
  // One row for each name is a list to be ranked rather than groups to be added up; the same sums do both.
  const ranked = groupers.length ? groupers : columns.filter((c) => c.kind === 'text' && c.distinct === rows && rows > 1).slice(0, 1);
  const main = sums.slice().sort((a, b) => Number(a.rate) - Number(b.rate) || Number(MAIN.test(b.name)) - Number(MAIN.test(a.name)))[0] || null;
  const groups = main && !main.rate ? ranked.map((g) => {
    const m = new Map(); for (const r of table.rows) { const k = blank(r[col(g)]) ? '—' : String(r[col(g)]); m.set(k, (m.get(k) || 0) + (num(r[col(main)]) || 0)); }
    const all = [...m].sort((a, b) => b[1] - a[1]); return { by: g.name, of: main.name, count: all.length, rows: all.slice(0, 6).map(([label, sum]) => ({ label, sum: tidy(sum), share: main.sum > 0 && all.every((x) => x[1] >= 0) ? sum / main.sum : null })), last: ((x) => ({ label: x[0], sum: tidy(x[1]) }))(all.findLast((x) => x[0] !== '—') || all.at(-1)) };
  }) : [];
  let trend = null; const day = columns.find((c) => c.kind === 'date' && c.distinct > 1);
  if (day && main && !main.rate) {
    const long = (Date.parse(day.to) - Date.parse(day.from)) / 86400e3; const by = long > 1100 ? 'year' : long > 62 || String(day.from).length < 10 ? 'month' : 'day'; const m = new Map();
    for (const r of table.rows) { if (blank(r[col(day)])) continue; const k = bucket(r[col(day)], by); m.set(k, (m.get(k) || 0) + (num(r[col(main)]) || 0)); }
    const p = [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([label, v]) => ({ label, v: tidy(v) }));
    if (p.length > 1) { const hi = p.reduce((a, b) => (b.v > a.v ? b : a)); const lo = p.reduce((a, b) => (b.v < a.v ? b : a)); trend = { date: day.name, of: main.name, by, points: p.slice(-60), first: p[0], last: p.at(-1), high: hi, low: lo, change: p[0].v > 0 ? p.at(-1).v / p[0].v - 1 : null }; }
  }
  const pairs = []; for (let i = 0; i < sums.length && i < 8; i++) for (let j = i + 1; j < sums.length && j < 8; j++) {
    const xy = table.rows.map((r) => [num(r[col(sums[i])]), num(r[col(sums[j])])]).filter((p) => p[0] !== null && p[1] !== null); if (xy.length < 8) continue;
    const mx = xy.reduce((a, p) => a + p[0], 0) / xy.length; const my = xy.reduce((a, p) => a + p[1], 0) / xy.length; let a = 0; let b = 0; let c = 0; for (const [x, y] of xy) { a += (x - mx) * (y - my); b += (x - mx) ** 2; c += (y - my) ** 2; }
    const r = b && c ? a / Math.sqrt(b * c) : 0; if (Math.abs(r) >= 0.7) pairs.push({ a: sums[i].name, b: sums[j].name, r: Math.round(r * 100) / 100 });
  }
  return { rows, columns, doubles, main: main?.name || null, groups, trend, pairs: pairs.sort((x, y) => Math.abs(y.r) - Math.abs(x.r)).slice(0, 3) };
}

const fig = (v) => Number(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
const pct = (v) => `${Math.round(v * 100)}%`;
/** The findings as sentences, most useful first. `line` is where the first row of data sits, so a person can go to it. */
export function words(s, ar = false, { line = 2, most = 9 } = {}) {
  const L = (a, e) => (ar ? a : e); const out = [L(`الصفوف: ${fig(s.rows)}، والأعمدة: ${s.columns.length}.`, `${fig(s.rows)} rows, ${s.columns.length} columns.`)]; const main = s.columns.find((c) => c.name === s.main);
  if (main?.rate) out.push(L(`معدل «${main.name}» ${fig(main.avg)}، من ${fig(main.min)} إلى ${fig(main.max)}.`, `“${main.name}” averages ${fig(main.avg)}, from ${fig(main.min)} to ${fig(main.max)}.`));
  else if (main) out.push(L(`مجموع «${main.name}» ${fig(main.sum)}، والمعدل ${fig(main.avg)}، من ${fig(main.min)} إلى ${fig(main.max)}.`, `“${main.name}” adds up to ${fig(main.sum)}; the average is ${fig(main.avg)}, from ${fig(main.min)} to ${fig(main.max)}.`));
  for (const g of s.groups.slice(0, 2)) { const a = g.rows[0]; out.push(L(`الأعلى حسب «${g.by}»: ${a.label} بمقدار ${fig(a.sum)}${a.share !== null ? ` (${pct(a.share)} من الكل)` : ''}، والأدنى ${g.last.label} بمقدار ${fig(g.last.sum)}.`, `Highest by “${g.by}”: ${a.label} with ${fig(a.sum)}${a.share !== null ? ` (${pct(a.share)} of it all)` : ''}; lowest ${g.last.label} with ${fig(g.last.sum)}.`)); }
  if (s.trend) { const t = s.trend; out.push(L(`مع الزمن: من ${fig(t.first.v)} في ${t.first.label} إلى ${fig(t.last.v)} في ${t.last.label}${t.change !== null ? ` (${t.change >= 0 ? 'ارتفاع' : 'انخفاض'} ${pct(Math.abs(t.change))})` : ''}؛ الذروة في ${t.high.label}.`, `Over time: from ${fig(t.first.v)} in ${t.first.label} to ${fig(t.last.v)} in ${t.last.label}${t.change !== null ? ` (${t.change >= 0 ? 'up' : 'down'} ${pct(Math.abs(t.change))})` : ''}; the peak was ${t.high.label}.`)); }
  for (const c of s.columns.filter((x) => x.odd?.length).slice(0, 2)) out.push(L(`قيم غريبة في «${c.name}»: ${c.odd.slice(0, 3).map((o) => `${fig(o.value)} (الصف ${o.row + line})`).join('، ')}.`, `Out of line in “${c.name}”: ${c.odd.slice(0, 3).map((o) => `${fig(o.value)} (row ${o.row + line})`).join(', ')}.`));
  const holes = s.columns.filter((c) => c.missing); if (holes.length) out.push(L(`خانات فارغة: ${holes.slice(0, 4).map((c) => `«${c.name}» ${c.missing}`).join('، ')}.`, `Empty cells: ${holes.slice(0, 4).map((c) => `“${c.name}” ${c.missing}`).join(', ')}.`));
  const wrong = s.columns.filter((c) => c.wrong); if (wrong.length) out.push(L(`كلام في مكان أرقام: ${wrong.map((c) => `«${c.name}» ${c.wrong}`).join('، ')}؛ هذه لم تدخل في الحساب.`, `Words where numbers belong: ${wrong.map((c) => `“${c.name}” ${c.wrong}`).join(', ')}; those are not in the sums.`));
  if (s.doubles) out.push(L(`صفوف مكررة بالكامل: ${s.doubles}.`, `${s.doubles} rows repeat another exactly.`));
  for (const p of s.pairs.slice(0, 1)) out.push(L(`«${p.a}» و«${p.b}» يتحركان ${p.r > 0 ? 'معاً' : 'بعكس بعض'} (ارتباط ${p.r}).`, `“${p.a}” and “${p.b}” move ${p.r > 0 ? 'together' : 'against each other'} (correlation ${p.r}).`));
  if (!main) for (const c of s.columns.filter((x) => x.top && x.distinct < s.rows).slice(0, 2)) out.push(L(`الأكثر في «${c.name}»: ${c.top.slice(0, 3).map((t) => `${t.value} (${t.n})`).join('، ')}.`, `Most common in “${c.name}”: ${c.top.slice(0, 3).map((t) => `${t.value} (${t.n})`).join(', ')}.`));
  return out.slice(0, most);
}
