// The deputy at the desk: what each sentence about a file does.
//
// Nothing here writes a file. Each reflex works out which file is meant, turns
// the sentence into the short orders craft.js understands, and sends them
// through the deputy's one door (`act`), so the same permission is checked and
// the same line is written as when a person's own hand did it.
import { q } from '../db.js';
import * as Papers from '../papers.js';
import { Calc, show } from '../../public/lib/formula.js';
import { counted } from '../../public/lib/insight.js';
import { dueIn, norm } from './lexicon.js';
import { sourceIn } from './craftwords.js';

const PAGE = { doc: 'writer', sheet: 'sheets', deck: 'slides', image: 'photo', vector: 'draw', dash: 'bi' };
export const pageOf = (f) => `#/${PAGE[f.kind]}?id=${f.id}`;
const KIND_AR = { doc: 'مستند', sheet: 'جدول', deck: 'عرض', vector: 'تصميم', image: 'صورة', dash: 'لوحة بيانات' };
const KIND_EN = { doc: 'document', sheet: 'sheet', deck: 'presentation', vector: 'design', image: 'picture', dash: 'dashboard' };
const DESIGN_AR = { card: 'بطاقة عمل', logo: 'شعار', poster: 'بوستر', invitation: 'بطاقة دعوة', certificate: 'شهادة', post: 'منشور', banner: 'بانر' };
const card = (p) => ({ id: p.id, kind: p.kind, title: p.title });

/** The files a person can mean without naming them: sent now, open now, or the last one talked about. */
export function atHand({ user, files = [], at = null }) {
  const see = (id) => { try { const p = Papers.read({ user, id }); return p.trashed ? null : card(p); } catch { return null; } };
  const sent = [...new Set((Array.isArray(files) ? files : []).map(Number))].filter((x) => x > 0).slice(0, 12).map(see).filter(Boolean); const open = Number(at) ? see(at) : null; const before = [];
  if (!sent.length) for (const m of q('SELECT data FROM dep_messages WHERE username = ? AND data IS NOT NULL ORDER BY id DESC LIMIT 12', user.username)) for (const f of (JSON.parse(m.data).files || []).slice().reverse()) if (before.length < 12 && !before.some((x) => x.id === f.id)) { const p = see(f.id); if (p) before.push(p); }
  return { sent, open, before };
}

const looks = (s) => norm(s).replace(/(^|\s)ال/g, '$1');
function named(user, name, kinds) {
  const w = looks(name); if (w.length < 2) return null; const all = Papers.list({ user }).papers.filter((p) => !kinds || kinds.includes(p.kind)); return all.find((p) => looks(p.title) === w) || all.find((p) => looks(p.title).includes(w)) || null;
}
const SAID_KIND = [['dash', /dashboard|لوح[ةه]/i], ['sheet', /sheet|table|جدول|شيت/i], ['doc', /document|مستند/i], ['deck', /slides|presentation|عرض/i], ['vector', /design|تصميم/i], ['image', /picture|صور[ةه]/i]];
/** A file of theirs called exactly this, with or without the kind said first: "the sheet Budget", "لوحة المبيعات". */
export function ownFile(user, words) {
  const bare = String(words || '').replace(/^(?:(?:the|my|file|sheet|table|dashboard|document|slides|presentation|design|picture)\s+|(?:ال)?(?:ملف|جدول|شيت|لوحة|لوحه|مستند|عرض|تصميم|صورة|صوره)\s+(?:بيانات\s+)?)+/i, '');
  const said = SAID_KIND.find(([, re]) => re.test(String(words || '').slice(0, String(words || '').length - bare.length)))?.[0]; const all = Papers.list({ user }).papers.sort((x, y) => Number(y.kind === said) - Number(x.kind === said));
  const p = [words, bare].map((w) => all.find((x) => looks(x.title) === looks(w))).find(Boolean);
  return p ? card(p) : null;
}
const generic = /^(?:هذا |هاي |هذه |this |the |my |it$)?(?:ال)?(?:ملف|جدول|اكسل|شيت|بيانات|ارقام|مستند|عرض|تصميم|صوره|لوحه|file|sheet|table|data|numbers|figures|document|it|this)?$/;

/** `kit` is the deputy's own: how it acts, how it speaks, and who works here. */
export function craftReflex({ act, tell, L, look, findColleague, local, offset, day, findPage }) {
  /** Which file: the one named, or the one in hand of the right kind. */
  function fileFor(ctx, kinds, name = '') {
    if (name && !generic.test(norm(name))) { const f = named(ctx.user, name.replace(/^(?:ال)?(?:ملف|جدول|file|sheet)\s+/i, ''), kinds); if (f) return card(f); return null; }
    const h = ctx.hand; const all = [...ctx.files.slice().reverse(), ...h.sent, ...(h.open ? [h.open] : []), ...h.before]; return all.find((f) => !kinds || kinds.includes(f.kind)) || null;
  }
  const missing = (ctx, kind, name = '') => ({ text: name && !generic.test(norm(name)) ? L(ctx, `لا أجد ملفاً باسم «${name}» بين ملفاتك.`, `There is no file called “${name}” among yours.`) : L(ctx, `على أي ${KIND_AR[kind] || 'ملف'}؟ افتح الملف أو أرفقه هنا، أو اطلب مني أن أنشئ واحداً.`, `Which ${KIND_EN[kind] || 'file'}? Open it, attach it here, or ask me to make one.`) });
  async function make(ctx, { kind, title = '', spec, say }) {
    const r = await act(ctx, { title: say, path: '/api/papers/make', body: { kind, title, spec, lang: ctx.ar ? 'ar' : 'en' } }); return { r, text: tell(ctx, r) };
  }
  async function change(ctx, f, ops, say) { const r = await act(ctx, { title: `${say} — ${f.title}`, path: `/api/papers/${f.id}/change`, body: { ops } }); return { r, text: tell(ctx, r) }; }
  const sheetNow = async (ctx, f) => { const d = await look(ctx, `/api/papers/${f.id}/look`); const s = (d.sheets || []).find((x) => x.columns) || {}; return { columns: (s.columns || []).map((c) => c.replace(/^[A-Z]+: /, '')), rows: s.rows || [], name: s.name }; };
  const inOf = (words, columns) => { const w = ` ${looks(words)} `; return columns.map((c) => [c, looks(c)]).filter(([, n]) => n && w.includes(` ${n} `)).sort((a, b) => b[1].length - a[1].length)[0]?.[0] || null; };
  /** "الكمية ضرب السعر" → "[الكمية]*[السعر]"; plain words with no sum in them are a value. */
  function formula(src, columns) {
    let s = String(src).trim(); if (/^=/.test(s) && /[A-Z]\d|\{row\}|\[/.test(s)) return { formula: s }; s = s.replace(/^=/, ''); const held = [];
    for (const c of [...columns].sort((a, b) => b.length - a.length)) { const bare = c.replace(/^ال/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); s = s.replace(new RegExp(`(^|[^\\p{L}\\p{N}_])(?:\\[)?(?:ال)?${bare}(?:\\])?(?![\\p{L}\\p{N}_])`, 'giu'), (_m, pre) => { held.push(c); return `${pre}\u0001${held.length - 1}\u0002`; }); }
    s = s.replace(/\s*(?:ضرب|مضروب في|مضروبا في|×|\btimes\b|\bx\b)\s*/gi, '*').replace(/\s*(?:تقسيم|مقسوم على|÷|divided by|\bover\b)\s*/gi, '/').replace(/\s*(?:زائد|زايد|\bplus\b)\s*/gi, '+').replace(/\s*(?:ناقص|\bminus\b)\s*/gi, '-').replace(/\s+في\s+/g, '*').replace(/%\s*(?:من|of)\s*/gi, '%*');
    if (!held.length || !/^[\s\d.()+\-*/^%\u0001\u0002]+$/.test(s)) return { value: src }; return { formula: `=${s.replace(/\u0001(\d+)\u0002/g, (_m, i) => `[${held[i]}]`)}` };
  }
  const many = (ctx, names) => names.join(L(ctx, '، ', ', '));
  async function figures(ctx, path) { const d = await look(ctx, `${path}/analyse?lang=${ctx.ar ? 'ar' : 'en'}`); return d; }

  const DO = {
    async sheet(ctx, it) {
      const spec = it.source ? { source: it.source } : it.template ? { template: it.template } : { ...(it.columns ? { columns: it.columns } : {}), ...(it.rows?.length ? { rows: it.rows } : {}) };
      const name = it.title || ''; const { r, text } = await make(ctx, { kind: 'sheet', title: name, spec, say: L(ctx, `إنشاء جدول${name ? ` «${name}»` : it.source ? ' من سجلات المؤسسة' : ''}`, `Make a sheet${name ? ` “${name}”` : it.source ? ' from the company records' : ''}`) }); if (r.state !== 'done') return { text };
      return { text: text + (it.bare ? L(ctx, ' هو فارغ الآن؛ قل لي أعمدته أو ألصق بياناته هنا.', ' It is empty for now; tell me its columns, or paste the data here.') : it.columns && !it.rows?.length ? L(ctx, ' قل «أضف صف: …» وأملؤه لك.', ' Say “add a row: …” and I will fill it in.') : '') };
    },
    async doc(ctx, it) { const { r, text } = await make(ctx, { kind: 'doc', title: it.title, spec: it.text ? { text: `# ${it.title || L(ctx, 'مستند', 'Document')}\n${it.text}` } : { template: it.template }, say: L(ctx, `كتابة مستند${it.title ? ` «${it.title}»` : ''}`, `Write a document${it.title ? ` “${it.title}”` : ''}`) }); return { text: text + (r.data?.gaps ? L(ctx, ' رتبت هيكله وتركت أماكن الكلام فارغة: كتابة نص من عندي تحتاج نموذج ذكاء مربوطاً.', ' The outline is there with its gaps left open: writing it myself needs a connected model.') : '') }; },
    async deck(ctx, it) { const { r, text } = await make(ctx, { kind: 'deck', title: it.title, spec: it.slides?.length ? { slides: [{ layout: 'title', title: it.title || it.slides[0].title }, ...it.slides] } : {}, say: L(ctx, `إعداد عرض تقديمي${it.title ? ` «${it.title}»` : ''}`, `Prepare a presentation${it.title ? ` “${it.title}”` : ''}`) }); return { text: text + (r.data?.gaps ? L(ctx, ' رتبت شرائحه وتركت النقاط فارغة: كتابتها من عندي تحتاج نموذج ذكاء مربوطاً.', ' The slides are laid out with the points left open: writing them myself needs a connected model.') : '') }; },
    async design(ctx, it) {
      const w = { ...it.words }; if (it.design === 'card' && !w.name) w.name = ctx.user.displayName || ctx.user.username; const name = w.title || w.name || ''; const pic = fileFor(ctx, ['image']); if (pic && ctx.hand.sent.some((f) => f.id === pic.id)) ctx.note = L(ctx, ' الصورة المرفقة لم أضعها في التصميم؛ أدرجها من برنامج الرسم.', ' I have not placed the attached picture in it; insert it in the drawing program.');
      const { text } = await make(ctx, { kind: 'vector', title: name, spec: { template: it.design, ...w }, say: L(ctx, `تصميم ${DESIGN_AR[it.design]}${name ? ` «${name}»` : ''}`, `Design a ${it.design === 'card' ? 'business card' : it.design}${name ? ` “${name}”` : ''}`) }); return { text: text + (ctx.note || '') };
    },
    async dash(ctx, it) {
      const src = sourceIn(it.of || ''); const f = src ? null : fileFor(ctx, ['sheet'], it.of || ''); if (!src && !f) return missing(ctx, 'sheet', it.of); const say = L(ctx, `لوحة بيانات من ${src ? 'سجلات المؤسسة' : `«${f.title}»`}`, `A dashboard from ${src ? 'the company records' : `“${f.title}”`}`);
      const { r, text } = await make(ctx, { kind: 'dash', title: f ? f.title : '', spec: src ? { source: src } : { sheet: f.id }, say }); return { text: text + (r.data?.empty ? L(ctx, ' لا توجد أرقام في هذا السجل بعد، فاللوحة فارغة.', ' There are no figures in that record yet, so it is empty.') : '') };
    },
    async cells(ctx, it) { const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); const cells = Object.fromEntries(Object.entries(it.cells).map(([k, v]) => [k, /^[A-Z]{1,2}\d+\s*[-+*/]|^(?:SUM|AVERAGE|MIN|MAX|COUNT|IF|ROUND)\(/i.test(v) ? `=${v}` : v])); return change(ctx, f, [{ op: 'set', cells }], L(ctx, `تعبئة ${many(ctx, Object.keys(cells))}`, `Fill in ${many(ctx, Object.keys(cells))}`)); },
    async rows(ctx, it) { const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); return change(ctx, f, [{ op: 'rows', rows: it.rows }], L(ctx, `إضافة ${counted(it.rows.length, 'صف', 'صفين', 'صفوف', 'صفاً')}`, `Add ${it.rows.length === 1 ? 'a row' : `${it.rows.length} rows`}`)); },
    async column(ctx, it) {
      const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); let op = { op: 'column', name: it.name }; if (it.formula) op = { ...op, ...formula(it.formula, (await sheetNow(ctx, f)).columns) }; return change(ctx, f, [op], L(ctx, `عمود «${it.name}»`, `Column “${it.name}”`));
    },
    async update(ctx, it) {
      const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); const s = await sheetNow(ctx, f); const col = inOf(it.words, s.columns); if (!col) return { text: L(ctx, `أي عمود تقصد؟ الأعمدة هي: ${many(ctx, s.columns)}.`, `Which column? There are: ${many(ctx, s.columns)}.`) };
      const rest = looks(it.words).split(' ').filter((w) => !looks(col).split(' ').includes(w)).join(' ').replace(/^(?:ل|of |for |مال )/, '').trim(); const hits = s.rows.filter((r) => rest && r.slice(1).some((v) => looks(v) === rest || (rest.length > 2 && ` ${looks(v)} `.includes(` ${rest} `))));
      if (hits.length !== 1) return { text: hits.length ? L(ctx, `«${rest}» موجود في أكثر من صف (${hits.map((r) => r[0]).slice(0, 8).join('، ')}). أي واحد؟`, `“${rest}” is on ${hits.length} rows (${hits.map((r) => r[0]).slice(0, 8).join(', ')}). Which one?`) : L(ctx, `لا أجد «${rest}» في الجدول، فلم أغيّر شيئاً.`, `“${rest}” is not in the table, so I changed nothing.`) };
      return change(ctx, f, [{ op: 'update', rows: [hits[0][0]], values: { [col]: it.value } }], L(ctx, `${col} في الصف ${hits[0][0]} يصبح ${it.value}`, `${col} on row ${hits[0][0]} becomes ${it.value}`));
    },
    async drop(ctx, it) {
      const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); if (it.column) return change(ctx, f, [{ op: 'drop', column: it.name }], L(ctx, `حذف العمود «${it.name}»`, `Delete the column “${it.name}”`)); let row = /^\d+$/.test(it.name) ? Number(it.name) : null;
      if (!row) { const w = looks(it.name); const hits = (await sheetNow(ctx, f)).rows.filter((r) => r.slice(1).some((v) => looks(v) === w)); if (hits.length !== 1) return { text: hits.length ? L(ctx, `«${it.name}» موجود في ${hits.length} صفوف: ${hits.map((r) => r[0]).join('، ')}. قل رقم الصف.`, `“${it.name}” is on rows ${hits.map((r) => r[0]).join(', ')}. Say the row number.`) : L(ctx, `لا أجد «${it.name}» في الجدول، فلم أحذف شيئاً.`, `“${it.name}” is not in the table, so I deleted nothing.`) }; row = hits[0][0]; }
      return change(ctx, f, [{ op: 'drop', row }], L(ctx, `حذف الصف ${row}`, `Delete row ${row}`));
    },
    async totals(ctx) { const f = fileFor(ctx, ['sheet']); return f ? change(ctx, f, [{ op: 'totals' }], L(ctx, 'صف المجموع', 'A row of totals')) : missing(ctx, 'sheet'); },
    async sort(ctx, it) { const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); const by = inOf(it.by, (await sheetNow(ctx, f)).columns) || it.by; return change(ctx, f, [{ op: 'sort', by, down: it.down }], L(ctx, `ترتيب حسب ${by}${it.down ? ' من الأكبر' : ''}`, `Sort by ${by}${it.down ? ', largest first' : ''}`)); },
    async chart(ctx, it) { const f = fileFor(ctx, ['sheet']); if (!f) return missing(ctx, 'sheet'); const y = it.y ? inOf(it.y, (await sheetNow(ctx, f)).columns) : null; return change(ctx, f, [{ op: 'chart', type: it.type, ...(y ? { y, title: y } : {}) }], L(ctx, 'رسم بياني', 'A chart')); },
    async analyse(ctx, it) {
      const src = /(?:^|\s)(?:هذا|هاي|هذه|this|الملف|الجدول|الصوره)(?:\s|$)/.test(norm(it.of)) ? null : sourceIn(it.of); const own = named(ctx.user, it.of.replace(/^(?:بيانات|ارقام|أرقام|ملف|جدول|the|data|file|sheet)\s+/i, ''), ['sheet', 'dash']); const f = own && !generic.test(norm(it.of)) ? card(own) : src ? null : fileFor(ctx, ['sheet', 'dash'], '');
      if (!f && !src) return missing(ctx, 'sheet', it.of); const d = await figures(ctx, f ? `/api/papers/${f.id}` : `/api/papers/sources/${src}`); if (f) ctx.show.push(f);
      return { text: `${L(ctx, `حللت «${d.name}»، والأرقام محسوبة لا مقدّرة:`, `I went through “${d.name}”; these figures are worked out, not estimated:`)}\n${d.words.map((w) => `• ${w}`).join('\n')}`, data: { suggest: ctx.ar ? ['سوي لوحة بيانات من هذا الملف', 'سوي رسم بياني'] : ['Make a dashboard from this file', 'Draw a chart'] } };
    },
    async arrange(ctx, it) {
      const pics = [...ctx.hand.sent, ...(ctx.hand.sent.length ? [] : ctx.hand.before)].filter((f) => f.kind === 'image'); const ids = [...new Set(pics.map((p) => p.id))].slice(0, 36); if (!ids.length) return { text: L(ctx, 'أرفق الصور هنا بزر المشبك أو اسحبها إلى المحادثة، ثم قل «رتب الصور».', 'Attach the pictures with the paperclip, or drop them on the conversation, then say “arrange the pictures”.') };
      if (it.layout === 'album') return make(ctx, { kind: 'deck', title: it.title || L(ctx, 'ألبوم صور', 'Photo album'), spec: { slides: [{ layout: 'title', title: it.title || L(ctx, 'ألبوم صور', 'Photo album') }, ...ids.map((id) => ({ layout: 'picture', picture: id }))] }, say: L(ctx, `ألبوم من ${ids.length} صور`, `An album of ${ids.length} pictures`) });
      return make(ctx, { kind: 'image', title: it.title || L(ctx, 'صور مرتبة', 'Pictures together'), spec: { pictures: ids, layout: it.layout, title: it.title }, say: L(ctx, `ترتيب ${ids.length} صور في صورة واحدة`, `Arrange ${ids.length} pictures in one`) });
    },
    async photo(ctx, it) {
      const sent = ctx.hand.sent.filter((f) => f.kind === 'image'); const list = sent.length > 1 ? sent : [fileFor(ctx, ['image'])].filter(Boolean); if (!list.length) return missing(ctx, 'image'); const lines = [];
      for (const f of list) lines.push((await change(ctx, f, it.ops, L(ctx, 'تعديل الصورة', 'Edit the picture'))).text); return { text: lines.join('\n') };
    },
    async slide(ctx, it) { const f = fileFor(ctx, ['deck']); return f ? change(ctx, f, [{ op: 'add', slides: [{ title: it.title, points: it.points }] }], L(ctx, `شريحة «${it.title}»`, `Slide “${it.title}”`)) : missing(ctx, 'deck'); },
    async append(ctx, it) { const f = fileFor(ctx, ['doc']); return f ? change(ctx, f, [{ op: 'append', text: it.text }], L(ctx, 'إضافة نص', 'Add text')) : missing(ctx, 'doc'); },
    async replace(ctx, it) { const f = fileFor(ctx, ['doc', 'sheet', 'deck', 'vector']); return f ? change(ctx, f, [{ op: 'replace', find: it.find, with: it.put }], L(ctx, `استبدال «${it.find}» بـ«${it.put}»`, `Replace “${it.find}” with “${it.put}”`)) : missing(ctx, 'doc'); },
    async rename(ctx, it) { const f = fileFor(ctx, null); return f ? change(ctx, f, [{ op: 'rename', title: it.title }], L(ctx, `تسمية الملف «${it.title}»`, `Rename it “${it.title}”`)) : missing(ctx, 'file'); },
    async bin(ctx, it) { const f = fileFor(ctx, null, it.name); if (!f) return missing(ctx, 'file', it.name); const r = await act(ctx, { title: L(ctx, `نقل «${f.title}» إلى السلة`, `Move “${f.title}” to the bin`), path: `/api/papers/${f.id}/bin`, body: {} }); return { text: tell(ctx, r) }; },
    file(ctx, it) { const f = fileFor(ctx, null, it.name); if (!f) { const p = findPage(it.name); return p ? { text: L(ctx, `أفتح ${p.ar}.`, `Opening ${p.label}.`), data: { open: p.href } } : missing(ctx, 'file', it.name); } ctx.show.push(f); return { text: L(ctx, `أفتح «${f.title}».`, `Opening “${f.title}”.`), data: { open: pageOf(f) } }; },
    async share(ctx, it) {
      const f = fileFor(ctx, null, it.name); if (!f) return missing(ctx, 'file', it.name); const who = findColleague(it.who, colleagues(ctx.user.username)); if (!who.hit) return nobody(ctx, it.who, who.near); const r = await act(ctx, { title: L(ctx, `مشاركة «${f.title}» مع ${who.hit.name} للاطلاع`, `Share “${f.title}” with ${who.hit.name}, to read`), path: `/api/papers/${f.id}/share`, body: { username: who.hit.username, access: 'read' } }); return { text: tell(ctx, r) };
    },
    async mail(ctx, it) {
      const address = /\S+@\S+\.\S+/.exec(it.who)?.[0]; const who = address ? { hit: { username: address, name: address } } : findColleague(it.who, colleagues(ctx.user.username)); if (!who.hit) return nobody(ctx, it.who, who.near); const subject = it.text.split('\n')[0].slice(0, 70);
      const r = await act(ctx, { title: L(ctx, `بريد إلى ${who.hit.name}: «${it.text.slice(0, 120)}»`, `Mail to ${who.hit.name}: “${it.text.slice(0, 120)}”`), path: '/api/mail/send', body: { to: who.hit.username, subject, text: it.text } }); return { text: tell(ctx, r) };
    },
    async call(ctx, it) { const who = findColleague(it.who, colleagues(ctx.user.username)); if (!who.hit) return nobody(ctx, it.who, who.near); const r = await act(ctx, { title: L(ctx, `الاتصال بـ${who.hit.name}`, `Call ${who.hit.name}`), path: '/api/calls', body: { to: [who.hit.username], video: it.video } }); return { text: tell(ctx, r), data: r.state === 'done' && r.data?.code ? { open: `#/calls?room=${r.data.code}` } : null }; },
    async event(ctx, it) {
      const { due, rest } = dueIn(it.text, local()); let s = ` ${rest} `; const m = /(?:\s|^)(?:الساعة|الساعه|ساعة|ساعه|at)\s*(\d{1,2})(?::(\d{2}))?\s*(صباحاً|صباحا|ص|مساءً|مساءا|مساء|م|عصراً|عصرا|ظهراً|ظهرا|ليلاً|ليلا|am|pm)?(?=\s|$|[،,.])/i.exec(s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)); if (!due && !m) return { text: L(ctx, 'متى؟ قل اليوم والساعة، مثلاً: حدد موعد مع سارة غداً الساعة 10 صباحاً.', 'When? Say the day and the time, for example: schedule a meeting with Sara tomorrow at 10 am.') };
      let h = m ? Number(m[1]) : 9; const min = m?.[2] ? Number(m[2]) : 0; const half = m?.[3] || ''; if (h > 23 || min > 59) return { text: L(ctx, 'هذه الساعة لا أفهمها.', 'I do not understand that time.') }; if (h < 12 && /^(م|مساء|عصر|ليل|ظهر|pm)/i.test(half)) h += 12; else if (h === 12 && /^(ص|am)/i.test(half)) h = 0; else if (m && !half && h >= 1 && h <= 6) h += 12; if (m) s = s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(m[0], ' ');
      const with_ = /\s(?:مع|ويا|وي|with)\s+(.+?)\s*(?=\s(?:عن|حول|بخصوص|لمناقشة|about|on)\s|$|[،,.])/i.exec(s); const guests = []; if (with_) for (const n of with_[1].split(/\s+و(?=\S{2})|\s*[،,]\s*|\s+and\s+/)) { const who = findColleague(n, colleagues(ctx.user.username)); if (!who.hit) return nobody(ctx, n, who.near); guests.push(who.hit); }
      const about = s.replace(with_?.[0] || '\u0000', ' ').replace(/\s+/g, ' ').replace(/^\s*(?:عن|حول|بخصوص|لمناقشة|about|for|on)\s+/i, '').trim(); const meet = /^(?:اجتماع|لقاء|meeting|call)/.test(it.kind) || guests.length; const title = about || (guests.length ? L(ctx, `اجتماع مع ${guests.map((g) => g.name).join(' و')}`, `Meeting with ${guests.map((g) => g.name).join(', ')}`) : meet ? L(ctx, 'اجتماع', 'Meeting') : L(ctx, 'موعد', 'Appointment'));
      const on = due || local().toISOString().slice(0, 10); const at = Date.parse(`${on}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:00Z`) - offset() * 3600_000; const time = `${h}:${String(min).padStart(2, '0')}`;
      const r = await act(ctx, { title: L(ctx, `«${title}» ${day(ctx, on)} الساعة ${time}`, `“${title}”, ${day(ctx, on)} at ${time}`), path: '/api/agenda', body: { title, starts: new Date(at).toISOString(), ends: new Date(at + 3600_000).toISOString(), guests: guests.map((g) => g.username), call: it.video } }); return { text: tell(ctx, r), data: { href: '#/agenda' } };
    },
    browse: (ctx, it) => ({ text: L(ctx, `أفتح المتصفح على: ${it.q}.`, `Opening the browser on: ${it.q}.`), data: { open: `#/surf?go=${encodeURIComponent(it.q)}` } }),
    tool: (ctx, it) => ({ text: L(ctx, 'تفضّل.', 'Here you are.'), data: { open: `#/${it.route}` } }),
    sum(ctx, it) { const v = new Calc({ sheets: [{ name: 'S', cells: { A1: { f: `=${it.e}` } } }] }).value(0, 'A1'); return { text: typeof v === 'number' ? `${it.e.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ')} = ${show(Math.round(v * 1e8) / 1e8, Number.isInteger(v) ? '#,##0' : '')}` : L(ctx, 'هذه العملية لا نتيجة لها.', 'That has no answer.') }; },
  };
  const nobody = (ctx, name, near = []) => ({ text: near.length ? L(ctx, `من تقصد؟ ${near.map((x) => x.name).join('، ')}. أعد الطلب بالاسم الكامل.`, `Which one? ${near.map((x) => x.name).join(', ')}. Say it again with the full name.`) : L(ctx, `لا يوجد حساب باسم «${name}» في النظام، فلم أفعل شيئاً.`, `Nobody called “${name}” has an account here, so I did nothing.`) });
  return async (ctx, it) => { const { text, data = null } = await DO[it.what](ctx, it); return { text, data }; };
}

// The hands refuse in English, the platform's one language inside; what a
// person is likely to meet is said to them in theirs.
const SAID = [
  [/^there is no column called "(.*)"; the columns are: (.*)$/, 'لا يوجد عمود باسم «$1». الأعمدة هي: $2'], [/^no column here holds numbers to (?:add up|draw)$/, 'لا يوجد هنا عمود فيه أرقام'], [/^there are no rows (?:to add up|in it to work with)$/, 'الجدول بلا صفوف بعد'],
  [/^there is no table to add a column to$/, 'الملف فارغ، فلا جدول أضيف إليه عموداً'], [/^there (?:is nothing to (?:draw yet|sort)|are no columns yet)$/, 'الجدول فارغ'], [/^no row matches that$/, 'لا يوجد صف كهذا'], [/^"(.*)" (?:is not (?:on this sheet|in these slides|in this document in one piece))$/, '«$1» غير موجود في الملف'], [/^the words "(.*)" are not in this drawing in one piece$/, 'عبارة «$1» غير موجودة في التصميم'],
  [/^there is no slide (\d+); there are (\d+)$/, 'لا توجد شريحة رقم $1، عددها $2'], [/^there is no heading "(.*)"; there are: (.*)$/, 'لا يوجد عنوان «$1». العناوين هي: $2'], [/^this was shared with you to read, not to change$/, 'هذا الملف مشارك معك للاطلاع فقط'], [/^only whoever made it can do that$/, 'لا يفعل هذا إلا صاحب الملف'], [/^no such file$/, 'لا يوجد ملف كهذا'],
  [/^the file was changed again since; its earlier versions are under History$/, 'تغيّر الملف بعد ذلك؛ نسخه السابقة محفوظة في «النسخ السابقة»'], [/^permission required: (.*)$/, 'حسابك لا يملك صلاحية $1'], [/^this dashboard has no table yet$/, 'لا جدول في هذه اللوحة بعد'],
];
export const inArabic = (e) => { for (const [re, ar] of SAID) if (re.test(e)) return String(e).replace(re, ar); return e; };

/** Colleagues with an account: the ones who can be written to, rung and shared with. */
export const colleagues = (me) => q("SELECT username, display_name AS name FROM users WHERE status = 'active' AND username != ?", me).map((u) => ({ ...u, name: u.name || u.username }));

/** Shown to the model when the talk is of files: what a paper is made of and what can be done to one. */
export const GUIDE = `Files. You can make and change files yourself; short orders, the platform does the layout and the arithmetic. Never put a computed number where a formula will do.
Make: POST /api/papers/make {"kind","title","spec"}.
- sheet spec {"columns":["Item","Qty","Price"],"rows":[["Pen",3,2.5]],"formulas":{"Total":"=[Qty]*[Price]"},"totals":true,"charts":[{"type":"bar","x":"Item","y":"Total"}]}; or {"sheets":[{"name",...same}]}; or {"source":"sales|tasks|customers|support|models|runs|staff|invoices"}; or {"template":"budget|expenses|invoice|attendance|stock|salaries|tasks|customers"}.
- doc spec {"text":"# Title\\n## Heading\\nwords, **bold**, - points, | a | table |"}.
- deck spec {"look":"Paper|Night|Sand|Forest|Ink|Rose","slides":[{"layout":"title|points|two|section|figure|picture|table|quote","title","subtitle","points":[],"left":[],"right":[],"figure":"42%","caption","table":[["h","h"],["a","b"]],"picture":<file id>,"notes"}]}.
- vector spec {"template":"card|logo|poster|invitation|certificate|post|banner","look":"Night|Sand|Forest|Ink|Rose|Paper","title","subtitle","name","role","company","phone","email","date","place","text","colours":["#0a6a93"]}; or your own drawing {"w":1200,"h":800,"bg":"#ffffff","items":[{"type":"rect|circle|star|line|path|text|image","x","y","w","h","r","fill","text","size","align","color","d","picture"}]}.
- dash spec {"sheet":<file id>} or {"source":"sales"}, optional "tiles":[{"type":"bar|hbar|line|area|donut|kpi|table","x","y","how":"sum|avg|count","top"}].
- image spec {"pictures":[<file ids>],"layout":"grid|row|column|feature","title"} for a collage.
Change: POST /api/papers/<id>/change {"ops":[...]}, all or nothing, undoable. {"op":"rename","title"} works on every kind.
- sheet: set {"cells":{"B2":5,"C2":"=A2*2"}}; rows {"rows":[[...]|{"Column":value}]}; update {"where":{"Name":"Ali"}|"rows":[5],"values":{"Salary":900}}; column {"name","formula":"=[Qty]*[Price]"|"values":[]}; totals; sort {"by","down":true}; style {"column"|"range","format":"money|percent|date","b","fill"}; drop {"column"|"rows"|"where"}; replace {"find","with"}; chart {"type","x","y","title"}; sheet {"name","columns","rows"}. Each takes "sheet":"name".
- doc: append {"text"}; insert {"after":"heading","text"}; section {"heading","text"}; drop {"heading"}; replace {"find","with"}; rewrite {"text"}.
- deck: add {"slides":[...],"at"}; slide {"slide":2,"title","points"}; drop {"slide"}; move {"slide","to"}; look {"look"}; replace.
- vector: add {"items":[...]}; replace {"find","with"}; colour {"from","to"}; look {"look"}.
- dash: add {"tiles":[...]}; tile {"tile":1,"set":{}}; drop {"tile"}; filter {"column","values"}.
- image: auto, grey, sepia, sharpen, blur, light {"light","contrast"}, warmth {"warm"}, cutout {"bg"}, crop {"shape":"square|story|wide|4:5"}, resize {"w"}, rotate {"turn"}, flip, text {"text","place":"top|middle|bottom"}, frame {"color"}, picture {"picture","place"}. You cannot see pictures: never describe what is in one.
Read a file: look at /api/papers/<id>/look (sheets: ?sheet=name&from=40). Figures worked out for you: /api/papers/<id>/analyse or /api/papers/sources/<source>/analyse; quote those, never add up rows in your head. All their files: /api/papers?q=word.`;
