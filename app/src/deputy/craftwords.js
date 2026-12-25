// Sentences about files: "سوي جدول بالأعمدة…", "sort by salary", "رتب الصور".
//
// The other patterns fold a sentence before they read it, and folding throws
// away the full stops, equals signs and commas these sentences are made of. So
// here the folding keeps every letter in its place: a pattern matches on the
// folded text and the answer is cut, at the same positions, out of what the
// person really wrote.

const SAME = { أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ى: 'ي', ة: 'ه', ؤ: 'و', ئ: 'ي', گ: 'ك', چ: 'ج', '؟': '?' };
/** The person's text without its vowel marks and with Latin digits: what everything here is cut from. */
export const plain = (s) => String(s || '').normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\u200e\u200f]/g, '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0).replace(/\r\n?/g, '\n').trim();
/** One letter for one letter, so positions in it are positions in `plain`. */
const fold = (s) => [...s].map((c) => { const l = SAME[c] || c.toLowerCase(); return l.length === c.length ? l : c; }).join('');

const PLEASE = '^(?:(?:لو سمحت|من فضلك|رجاء|اريدك|اريد منك|اريد|ممكن|ابي|ابغي|عفيه|please|can you|could you|i want you to|i want|i need)(?: ان| to)?[،, ]+)*';
const MAKE = '(?:سويلي|سوي|سولي|سوو|اعملي|اعمل|انشي|انشا|جهز|حضر|اكتبلي|اكتب|ابني|ولد|طلع|make|create|build|prepare|write|generate|give me|start)(?: (?:لي|me))?(?: (?:a|an|the|new))* ';
const ADD = '(?:اضف|ضيف|ضيفي|زيد|ادخل|سجل|add|append|insert)(?: (?:لي|الي|a|an|the|new))* ';
const FILE = '(?:هذا |هاي |هذه |this |the |my )?(?:ال)?(?:ملف|جدول|اكسل|شيت|مستند|وثيقه|عرض|شرايح|تصميم|صوره|صور|لوحه|file|sheet|table|document|presentation|slides|design|picture|photo|dashboard)(?: هذا| هذه)?';
const CELL = '[a-z]{1,2}[1-9]\\d{0,4}';
const re = (body, flags = 'dsu') => new RegExp(PLEASE + body, flags);

const DESIGNS = [['invitation', 'بطاقه دعوه|كارت دعوه|دعوه|invitation'], ['card', 'بطاقه عمل|بطاقه تعريف|كارت شخصي|كارت عمل|بزنس كارد|business card|name card'], ['logo', 'شعار|لوغو|لوكو|لوجو|logo'], ['certificate', 'شهاده(?: تقدير| شكر| مشاركه)?|certificate(?: of \\w+)?'], ['poster', 'بوستر|ملصق|فلاير|اعلان|poster|flyer|advert'], ['banner', 'بانر|لافته|غلاف|banner|cover'], ['post', 'منشور|بوست|تصميم|post|design|graphic']];
const DESIGN = new RegExp(`${PLEASE}(?<verb>صمم|صمملي|ارسم|سويلي|سوي|سولي|اعمل|جهز|design|make|create|draw)(?: (?:لي|me))?(?: (?:a|an|the|new))* (?:تصميم )?(?:${DESIGNS.map(([k, w]) => `(?<${k}>${w})`).join('|')})(?=[\\s:،,.]|$)(?<rest>.*)$`, 'dsu');
const SHEET = '(?:(?:ملف|جدول|ورقه|كشف) )?(?:اكسل|excel(?: sheet| file)?|شيت|spreadsheet|sheet|جدول|كشف|قايمه|table)';
const DOC = '(?:(?:ملف|file) )?(?:وورد|ورد|word(?: document| file)?|مستند|وثيقه|خطاب|كتاب رسمي|رساله رسميه|محضر(?: اجتماع)?|عرض سعر|document|memo|letter|minutes|quotation)';
const DECK = '(?:عرض(?: تقديمي| بوربوينت| باوربوينت)?|بوربوينت|باور ?بوينت|شرايح|سلايدات|presentation|power ?point(?: presentation)?|slide deck|deck|slides)';
const DASH = '(?:داشبورد|داش بورد|لوحه (?:بيانات|موشرات|معلومات|قياس|متابعه)|باور بي اي|power ?bi|dashboard)';
const TEMPLATES = [['budget', /ميزاني|موازن|budget/], ['expenses', /مصاريف|مصروفات|نفقات|expenses?/], ['invoice', /فاتور|invoice/], ['attendance', /حضور|دوام|attendance/], ['stock', /مخزن|مخزون|جرد|stock|inventory/], ['salaries', /رواتب|راتب|salar|payroll/], ['tasks', /مهام|tasks?/], ['customers', /عملاء|زباين|customers?/]];
export const SOURCES = [['sales', /مبيعات|صفقات|sales|deals/], ['tasks', /مهام|tasks/], ['customers', /عملاء|زباين|customers/], ['support', /دعم|تذاكر|شكاوي|support|tickets/], ['models', /(?:انفاق|صرف|كلفه|تكلفه).{0,12}(?:ذكاء|نماذج)|ai spending|model costs?/], ['runs', /عمل الوكلاء|شغل الوكلاء|ai work|runs/], ['staff', /موظف|كادر|staff|employees/], ['invoices', /فواتير|ذمم|مستحقات|invoices|receivables/]];
export const sourceIn = (s) => { const f = fold(plain(s)); return SOURCES.find(([, r]) => r.test(f))?.[0] || null; };
const COLOURS = [['#0a6a93', /ازرق|زرقاء|\bblue\b/], ['#bd2639', /احمر|حمراء|\bred\b/], ['#1f7a4d', /اخضر|خضراء|\bgreen\b/], ['#e0762b', /برتقالي|orange/], ['#c9982f', /ذهبي|gold/], ['#6a4bb0', /بنفسجي|purple/], ['#e58aa5', /وردي|pink/]];

/** A list said in one breath: by line, by semicolon, by comma; and a comma inside a number is not one. */
const parts = (s) => String(s || '').split(/\s*(?:[،;؛|\t\n]|,(?!\d{3}(?!\d)))\s*/).map((x) => x.trim().replace(/[.。]$/, '')).filter(Boolean);
const names = (s) => { const p = parts(s); return p.length > 1 ? p : String(s || '').split(/\s+(?=و\S{2,})|\s+(?:and|&)\s+/).map((x, i) => (i ? x.replace(/^و/, '') : x).trim()).filter(Boolean); };
const rowsIn = (s) => String(s || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const p = l.includes('\t') || l.includes('|') ? l.replace(/^\||\|$/g, '').split(/[\t|]/).map((x) => x.trim()) : parts(l); const pairs = p.map((x) => /^([^:=]{1,40})\s*[:=]\s*(.+)$/.exec(x)); return p.length && pairs.every(Boolean) ? Object.fromEntries(pairs.map((m) => [m[1].trim(), m[2].trim()])) : p; }).filter((r) => !Array.isArray(r) || !r.every((x) => /^:?-+:?$/.test(x)));
const bareTitle = (s) => String(s || '').trim().replace(/^(?:عن|حول|بخصوص|بعنوان|باسم|اسمه|اسمها|on|about|for|titled|called|named)\s+/i, '').replace(/^["«“]|["»”.،,:]$/g, '').trim();
const QUOTED = /["«“]([^"»”]+)["»”]/;

const words = (r) => new RegExp(r, 'u');
const PHOTO = [
  ['cutout', words('(?:شيل|ازل|احذف|امسح|قص|remove|delete|cut out|erase).{0,14}(?:خلفي|background)')],
  ['grey', words('ابيض و ?اسود|اسود و ?ابيض|رمادي|black and white|gr[ae]yscale|\\bgr[ae]y\\b')], ['sepia', words('قديمه|عتيق|sepia|vintage|old photo')], ['sharpen', words('حده|وضوح|وضح|sharp')], ['blur', words('ضبب|غبش|شوش|\\bblur')], ['invert', words('نيجاتيف|سالب|negative|invert')],
  ['light', words('(?:زيد|ارفع|زود|فتح|افتح|increase|raise).{0,12}(?:اضاءه|الاضاءه|سطوع|السطوع|لون|الوان|brightness|light)|brighten|lighter'), { light: 22, contrast: 6 }], ['light', words('غمق|عتم|قلل.{0,12}(?:اضاءه|سطوع)|darken|darker'), { light: -20 }], ['warmth', words('دفي|ادفا|warmer|warm up'), { warm: 28 }], ['vignette', words('vignette|حواف (?:داكنه|غامقه)'), {}],
  ['auto', words('حسن|زين|عدل|صلح|رتب الوان|improve|enhance|fix|better|retouch')],
];

/**
 * What one sentence asks to have done to a file, or null. `kind` is the kind of
 * the file in front of the person: "black and white" alone means the picture.
 */
export function parseCraft(text, { kind = null } = {}) {
  const raw = plain(text); const f = fold(raw); let m;
  const hit = (r) => { m = r.exec(f); return Boolean(m); }; const g = (n) => { const at = m.indices.groups?.[n]; return at ? raw.slice(at[0], at[1]).trim() : undefined; };
  const out = (what, o = {}) => ({ id: 'craft', what, ...o });

  // --- figures and cells ---
  if (hit(re(`(?:(?:اكتب|حط|خلي|ضع|سوي|put|write|set|type|make)(?: (?:في|ب|in|cell))? ?)?(?:الخليه |خليه |cell )?(?<c>${CELL}) ?(?:=|:|يساوي|تساوي|equals|to(?= )|is(?= )) ?(?<v>.+)$`))) {
    const cells = {}; for (const p of `${g('c')}=${g('v')}`.split(/\s*[،,;\n]\s*(?=[A-Za-z]{1,2}\d{1,5}\s*[=:])/)) { const q = /^([A-Za-z]{1,2}\d{1,5})\s*[=:]\s*([\s\S]+)$/.exec(p.trim()); if (q) cells[q[1].toUpperCase()] = formulaOr(q[2].trim()); } return out('cells', { cells });
  }
  if (hit(re(`(?:اكتب|حط|ضع|خلي|سجل|put|write|set|type) (?:كلمه |القيمه |the value )?(?<v>.+?) (?:في|بال|ب|in|into|at) ?(?:الخليه |خليه |cell )?(?<c>${CELL})$`))) return out('cells', { cells: { [g('c').toUpperCase()]: formulaOr(g('v').replace(/^["«“]|["»”]$/g, '')) } });
  if (hit(re(`(?:اكتب|حط|ضع|خلي) (?:في|ب) ?(?:الخليه |خليه )?(?<c>${CELL}) (?:كلمه |القيمه )?(?<v>.+)$`))) return out('cells', { cells: { [g('c').toUpperCase()]: formulaOr(g('v').replace(/^["«“]|["»”]$/g, '')) } });
  if (hit(re(`(?:${ADD}(?:ال)?(?:صفوف|صف|سطور|سطر|اسطر|بيانات|rows?|lines?|data)(?: (?:جديد|جديده|الي الجدول|بالجدول|to the table))*|(?:املا|عبي|عبيلي|امل|كمل|fill)(?: in)?(?: لي)? (?:${FILE})(?: ب| بهذه البيانات| بهاي البيانات| with)?) ?[:\\n]? ?(?<v>.+)$`))) { const rows = rowsIn(g('v')); if (rows.length) return out('rows', { rows }); }
  if (hit(re(`${ADD}(?:ال)?(?:عمود|column) (?:جديد )?(?:باسم |اسمه |called |named )?(?<n>.+?)(?: ?(?:=|يساوي| هو | equals ) ?(?<v>.+))?$`))) return out('column', { name: g('n').replace(/^["«“]|["»”]$/g, ''), formula: g('v') || null });
  if (hit(re(`(?:(?:اجمع|احسب مجموع|احسب المجموع|sum|total)(?: (?:الاعمده|الارقام|الجدول|كل الاعمده|the columns?|the table|it|up))*|${ADD}(?:صف )?(?:ال)?(?:مجموع|مجاميع|totals?)(?: row)?|سوي (?:ال)?مجموع)$`))) return out('totals');
  if (hit(re('(?:احذف|امسح|شيل|delete|remove)(?: the)? (?:ال)?(?<k>عمود|صف|سطر|column|row|line)(?: (?:رقم|number|no))? (?<n>.+)$'))) return out('drop', { column: /عمود|column/.test(fold(g('k'))), name: g('n').replace(/^["«“]|["»”]$/g, '') });
  if (hit(re('(?:رتب|صنف|افرز|sort|order)(?: لي)?(?: (?:ال)?(?:جدول|ملف|بيانات|شيت|اكسل|اسماء|صفوف)| it| (?:the )?(?:table|sheet|data|rows))? ?(?:حسب|علي حسب|by) (?<by>.+?)(?<dir> (?:تنازليا?|تصاعديا?|من الاكبر.*|من الاعلي.*|من الاصغر.*|من الاقل.*|desc(?:ending)?|asc(?:ending)?|(?:high|larg|big)\\S* .*|(?:low|small)\\S* .*))?$'))) return out('sort', { by: g('by'), down: /تنازلي|الاكبر|الاعلي|desc|high|larg|big/.test(fold(g('dir') || '')) });
  if (hit(re('(?:سويلي|سوي|ارسم|اضف|ضيف|اعمل|make|draw|add|insert|create)(?: (?:لي|me|a|an))* (?:رسم بياني|مخطط بياني|مخطط|شارت|chart|graph|(?<t>bar|line|pie) chart)(?: (?:لل|ل(?=\\S{3})|عن |من |of |for )?(?<y>.+))?$'))) { const s = fold(m[0]); return out('chart', { type: /pie|دايري|دايره|نسب/.test(s) ? 'donut' : /line|خطي|خط /.test(s) ? 'line' : 'bar', y: bareTitle(g('y') || '').replace(/^(?:ال)?(?:جدول|ملف|table|sheet|it|this)$/i, '') || null }); }
  if (hit(re('(?:حللي|حلل|حلللي|analy[sz]e|study)(?: لي)?(?: (?<w>.+))?$')) || (kind === 'sheet' || kind === 'dash') && hit(re('(?:شنو تكول|شنو تقول|ماذا تقول|شنو نستنتج|ماذا نستنتج|what do)(?<w> .+)?$'))) return out('analyse', { of: g('w') || '' });
  if (hit(re(`(?:${MAKE}|صمم(?: لي)? |design )${DASH}(?: ?(?:من|عن|ل|لل|for|from|of|on|about) ?(?<w>.+))?$`))) return out('dash', { of: g('w') || '' });

  // "Change Ahmed's salary to 900": which words are the column and which the row is known only to the sheet.
  if (kind === 'sheet' && hit(re('(?:غير|عدل|حدث|خلي|change|update|set|make) (?!(?:ال)?(?:اسم|لون) (?:ال)?(?:ملف|جدول))(?<w>.+?) (?:الي|يصير|=|to) ?(?<v>.+)$'))) return out('update', { words: g('w'), value: g('v') });

  // --- pictures ---
  if (hit(re('(?:رتبلي|رتب|نظم|اجمع|ادمج|ركب|سويلي|سوي|سولي|اعمل|arrange|combine|merge|put|lay out|make)(?: (?:لي|me|my|a|the))* ?(?:كولاج|البوم|collage|album|photo album|(?:هذه |هاي |هذي |these )?(?:ال)?صور(?:ي|تي)?(?=\\s|$)|(?:the |these )?(?:pictures|photos|images))(?<r>.*)$'))) { const s = f; return out('arrange', { layout: /البوم|album|عرض|شرايح|slides/.test(s) ? 'album' : /جنب بعض|بصف|صف واحد|in a row|side by side/.test(s) ? 'row' : /تحت بعض|عمود|column|stack/.test(s) ? 'column' : /كبيره|رييسيه|feature|big one/.test(s) ? 'feature' : 'grid', title: titled(raw) }); }
  const picture = /صور[هة]|صورت|\bصور\b|خلفي|(?:^|\s)(?:ال)?صور(?:\s|$)|picture|photo|image|background/.test(f) || kind === 'image';
  if (picture && !/^(?:افتح|open|شنو|what|احذف (?:ال)?صور|delete)/.test(f)) {
    if (hit(re('(?:اكتب|ضع|حط|ضيف|اضف|write|put|add)(?: (?:كلمه|نص|عباره|text))? ?(?:علي|ع|on)(?: the)? ?(?:هذه |هاي )?(?:ال)?(?:صوره|صور|picture|photo|image)s? ?:? ?(?<v>.+)$')) || hit(re('(?:اكتب|ضع|حط|write|put|add)(?: (?:كلمه|نص|عباره|text))? ?(?<v>.+?) (?:علي|ع|on)(?: the)? ?(?:هذه |هاي )?(?:ال)?(?:صوره|صور|picture|photo|image)s?(?<w> .*)?$'))) return out('photo', { ops: [{ op: 'text', text: g('v').replace(/^["«“]|["»”]$/g, ''), place: /فوق|اعلي|top/.test(f) ? 'top' : /وسط|نص الصوره|middle|centre|center/.test(f) ? 'middle' : 'bottom' }] });
    const ops = []; if (/(?:^|\s)(?:دور|لف|rotate|turn)(?:\s|$)/.test(f)) ops.push({ op: 'rotate', turn: /يسار|عكس|left|counter/.test(f) ? 270 : /180|نص دوره|upside/.test(f) ? 180 : 90 }); if (/(?:اقلب|اعكس|flip|mirror)/.test(f)) ops.push({ op: 'flip', way: /عمودي|vertical|down/.test(f) ? 'down' : 'across' });
    if (/(?:قص|اقتص|crop|خلي|make)/.test(f) && /مربع|square|ستوري|story|عريض|wide|16 ?: ?9|4 ?: ?5|\ba4\b/.test(f) && !/خلفي|background/.test(f)) ops.push({ op: 'crop', shape: /مربع|square/.test(f) ? 'square' : /ستوري|story/.test(f) ? 'story' : /4 ?: ?5/.test(f) ? '4:5' : /\ba4\b/.test(f) ? 'a4' : 'wide' });
    const n = /(\d{2,4})(?: ?(?:x|×|في|by) ?(\d{2,4}))?/.exec(f.replace(/16 ?: ?9|4 ?: ?5/g, '')); if (/(?:صغر|كبر|غير حجم|حجم|resize|shrink|enlarge|scale)/.test(f)) ops.push(/%|بالمي|بالميه|percent/.test(f) && n ? { op: 'resize', scale: Number(n[1]) / 100 } : n ? { op: 'resize', w: Number(n[1]), ...(n[2] ? { h: Number(n[2]) } : {}) } : { op: 'resize', scale: /كبر|enlarge/.test(f) ? 1.5 : 0.5 });
    if (/(?:اطار|برواز|frame|border)/.test(f)) ops.push({ op: 'frame' }); for (const [op, r, values] of PHOTO) if (r.test(f) && !(op === 'auto' && ops.length)) { ops.push({ op, ...(values || {}) }); if (op === 'cutout') { const c = COLOURS.find((x) => x[1].test(f)); if (/خليها|بدلها|بخلفيه|with a|and make/.test(f) && c) ops.at(-1).bg = c[0]; else if (/بيضاء|white/.test(f)) ops.at(-1).bg = '#ffffff'; } }
    if (ops.length) return out('photo', { ops });
  }

  // --- making things ---
  if ((m = DESIGN.exec(f))) { const [design] = DESIGNS.find(([k]) => m.groups[k]); const drawn = /صمم|ارسم|design|draw/.test(m.groups.verb); if (drawn || !['post', 'poster', 'banner'].includes(design) || /بوستر|ملصق|بانر|تصميم|poster|banner|flyer|design/.test(f)) return out('design', { design, ...designWords(design, g('rest') || '', f) }); }
  if (hit(re(`${MAKE}(?:ال)?(?<d>${DOC})(?=[\\s:،,.]|$)(?<r>.*)$`))) { const d = fold(m.groups.d); const all = g('r') || ''; const [head, ...more] = all.split('\n'); const colon = /^(.*?)\s*:\s*(\S[\s\S]*)$/.exec(head); const body = more.join('\n').trim() || (colon ? colon[2] : ''); return out('doc', { template: /محضر|minutes/.test(d) ? 'minutes' : /عرض سعر|quotation/.test(d) ? 'offer' : /خطاب|كتاب|رساله|letter|memo/.test(d) ? 'letter' : 'report', title: bareTitle(more.length || !colon ? head : colon[1]), text: body || null }); }
  if (hit(re(`${MAKE}(?:ال)?${DECK}(?=[\\s:،,.]|$)(?<r>.*)$`)) && !/^\s*(?:سعر|اسعار)/.test(fold(g('r') || ''))) { const [head, ...more] = (g('r') || '').split('\n'); const colon = !more.length && /^(.*?)\s*:\s*(\S.*)$/.exec(head); const lines = more.length ? more : colon ? parts(colon[2]) : []; return out('deck', { title: bareTitle(colon ? colon[1] : head), slides: slidesIn(lines) }); }
  if (hit(re(`${MAKE}(?<r>[a-z][a-z ]{2,28}?) (?:excel )?(?:sheet|spreadsheet|table)$`))) { const t = TEMPLATES.find(([, r]) => r.test(fold(g('r')))); return out('sheet', t ? { template: t[0], title: g('r') } : { title: g('r'), bare: true }); }
  if (hit(re(`${MAKE}(?:ال)?(?<k>${SHEET})(?=[\\s:،,.]|$)(?<r>.*)$`)) && !/^\s*(?:اعمال|زمني|الاعمال)/.test(fold(g('r') || ''))) {
    const rest = g('r') || ''; const [head, ...more] = rest.split('\n'); const hf = fold(head); const cm = /(?:(?:^|\s)(?:ب|بيه |فيه |فيها |with |و)?(?:ال)?(?:اعمده|عناوين|حقول|خانات|columns?|headers?|fields)(?: التاليه)?)\s*:?\s*/d.exec(hf); const colon = !cm && /^(.*?)\s*:\s*(\S.*)$/.exec(head);
    const columns = cm ? names(head.slice(cm.indices[0][1])) : colon && parts(colon[2]).length > 1 ? parts(colon[2]) : []; const title = bareTitle(cm ? head.slice(0, cm.indices[0][0]) : colon ? colon[1] : head); const rows = rowsIn(more.join('\n')); const from = /(?:^|\s)(?:من|from)\s+(.+)/.exec(hf); const source = from && !columns.length ? SOURCES.find(([, r]) => r.test(from[1]))?.[0] : null;
    if (columns.length || rows.length) return out('sheet', { title, columns: columns.length ? columns : null, rows }); if (source) return out('sheet', { source, title: '' }); const t = TEMPLATES.find(([, r]) => r.test(hf)); if (t) return out('sheet', { template: t[0], title }); return out('sheet', { title, bare: true });
  }
  if (hit(re(`${ADD}(?:شريحه|سلايد|slide)(?: (?:جديده|باسم|بعنوان|called|titled))* ?:? ?(?<v>.+)$`))) { const v = g('v'); const colon = /^(.*?)\s*[:\n]\s*([\s\S]+)$/.exec(v); return out('slide', { title: bareTitle(colon ? colon[1] : v), points: colon ? parts(colon[2]) : [] }); }
  if (hit(re(`${ADD}(?:فقره|نص|كلام|paragraph|text|section)(?: (?:الي المستند|للمستند|to the document))? ?:? ?(?<v>.+)$`))) return out('append', { text: g('v') });
  if (hit(re('(?:استبدل|بدل|replace)(?: كلمه| the word)? (?<a>.+?) (?:بكلمه |ب|الي |with |by )(?<b>.+)$'))) return out('replace', { find: g('a').replace(/^["«“]|["»”]$/g, ''), put: g('b').replace(/^["«“]|["»”]$/g, '') });

  // --- the files themselves ---
  if (hit(re(`(?:(?:غير|بدل|خلي) (?:ال)?اسم (?:${FILE}) (?:الي |ل |ل|خليه |يصير )|(?:سمي|سميه) (?:${FILE} )?|rename (?:${FILE}|it) to )(?<v>.+)$`))) return out('rename', { title: g('v').replace(/^["«“]|["»”]$/g, '') });
  if (hit(re('(?:احذف|امسح|delete|remove|bin) (?:هذا |the )?(?:ال)?(?:ملف|file)(?: (?<w>.+))?$'))) return out('bin', { name: g('w') || '' });
  if (hit(re('(?:افتح|اعرض|open|show)(?: لي| me)? (?:هذا |the |my )?(?:ال)?(?:ملف|file) (?<w>.+)$'))) return out('file', { name: g('w') });
  if (hit(re(`(?:شارك|دز|ارسل|ابعث|share|send) (?<f>${FILE}|it|this)(?: (?<n>["«“].+?["»”]))? (?:وي ا?|ويا |مع |الي |ل|with |to )(?<w>.+)$`))) return out('share', { name: (g('n') || '').replace(/["«»“”]/g, ''), who: g('w') });

  // --- people and the day ---
  if (hit(re('(?:دز|ارسل|ابعث|اكتب|send|write)(?: (?:لي|a|an))* (?:ايميل|بريد|رساله(?: بريد)?|email|e-mail|mail|message|letter) (?:الي |ل|to )(?<w>[^:\\n]+?)(?: ?[:\\n] ?| (?:يكول|تكول|يقول|تقول|مفادها|نصها|نصه|saying|that says|عن|بخصوص|about) )(?<v>.+)$')) || hit(re('(?:email|mail|راسل) (?<w>[^:\\n]+?) ?: ?(?<v>.+)$'))) return out('mail', { who: g('w'), text: g('v') });
  if (hit(re('(?:اتصل|خابر|call|ring|video call)(?: لي)?(?: (?:فيديو|with))? ?(?:ب|علي |ل|ويا |to )?(?<w>.+)$')) && !/اجتماع|meeting/.test(f)) return out('call', { who: g('w').replace(/^(?:ال)?(?:موظف|موظفه|سيد|سيده)\s+/, ''), video: /فيديو|video/.test(f) });
  if (hit(re('(?:حدد|اضف|ضيف|سجل|رتب|سوي|سويلي|حجز|احجز|schedule|add|set up|book|arrange|create)(?: (?:لي|me|a|an))* (?<k>موعدا?|اجتماعا?|لقاء|appointment|meeting|event|call) (?<v>.+)$'))) return out('event', { text: g('v'), kind: fold(g('k')), video: /فيديو|اونلاين|اون لاين|عن بعد|online|video/.test(f) });
  if (hit(re('(?:ابحث|دورلي|دور|فتش|search|look up|google)(?: لي)? ?(?:(?:في |ب|علي |on |in )?(?:ال)?(?:نت|انترنت|ويب|كوكل|كوكول|جوجل|غوغل|the web|web|the internet|internet|online|google)) ?(?:عن |for )?(?<q>.+)$')) || hit(re('(?:google|افتح موقع|open (?:the )?(?:site|website)) (?<q>.+)$')) || hit(re('(?:افتح|روح ل?|open|go to|browse) ?(?<q>(?:https?://)?[\\w-]+(?:\\.[\\w-]+)+(?:/\\S*)?)$'))) return out('browse', { q: g('q') });
  if (hit(re('(?:احسبلي|احسب|كم يساوي|كم ناتج|شكد يساوي|شكد|calculate|compute|work out|what is|what\'s|how much is) ?:? ?(?<e>[-(]?\\d.*)$'))) { const e = sum(g('e')); if (e) return out('sum', { e }); }
  if (hit(re('(?:افتح|شغل|العب|نلعب|اريد العب|open|start|play|launch)(?: لي| me)? (?:لعبه |the |a )?(?:ال)?(?<t>.+)$'))) { const t = fold(m.groups.t); const w = TOOLS.find(([, r]) => r.test(t)); if (w) return out('tool', { route: w[0] }); }
  return null;
}
const TOOLS = [['tools?t=calc', /^حاسبه$|^calculator$/], ['tools?t=convert', /^(?:محول(?: الوحدات| القياسات)?|(?:unit )?converter)$/], ['tools?t=timer', /^(?:موقت|ساعه توقيت|timer|stopwatch)$/], ['tools?t=clocks', /^(?:ساعات العالم|ساعه عالميه|world clocks?)$/], ['tools?t=board', /^(?:سبوره|وايت بورد|white ?board)$/], ['tools?t=record', /^(?:مسجل(?: الصوت)?|تسجيل(?: صوتي| الشاشه)?|(?:voice |screen )?recorder)$/], ['tools?t=camera', /^(?:كاميرا|كامره|camera)$/], ['tools?t=qr', /^(?:qr(?: code)?|كيو ار|باركود)$/], ['tools?t=pdf', /^(?:pdf(?: reader)?|قاري pdf|بي دي اف)$/], ['tools?t=player', /^(?:مشغل(?: الموسيقي| الفيديو)?|(?:music |video )?player)$/], ['tools?t=words', /^(?:مترجم|ترجمه|translator)$/], ['play?g=chess', /^(?:شطرنج|chess)$/], ['play?g=twenty48', /^2048$/], ['play?g=snake', /^(?:حيه|افعي|snake)$/], ['play?g=blocks', /^(?:تترس|تتريس|مكعبات|tetris|blocks)$/], ['play?g=mines', /^(?:الغام|كاسحه الالغام|mines(?:weeper)?)$/], ['play?g=memory', /^(?:ذاكره|لعبه الذاكره|memory(?: game)?)$/]];

const formulaOr = (v) => (/^=/.test(v) ? v : v.trim());
const titled = (raw) => { const q = QUOTED.exec(raw); if (q) return q[1].trim(); const m = /(?:بعنوان|titled|called)\s+(.+)$/i.exec(raw); return m ? m[1].trim() : ''; };
/** "Title: a, b" on each line; or # and - as in the Writer; or only titles. */
function slidesIn(lines) {
  const out = []; for (const l of lines.map((x) => x.trim()).filter(Boolean)) { const h = /^#+\s*(.+)/.exec(l); const p = /^[-*•]\s*(.+)/.exec(l); const c = /^([^:]{1,90}):\s*(.+)$/.exec(l); if (p && out.length) out.at(-1).points.push(p[1]); else if (h) out.push({ title: h[1], points: [] }); else if (c) out.push({ title: c[1].replace(/^\d+[.)]\s*/, '').trim(), points: parts(c[2]) }); else out.push({ title: l.replace(/^\d+[.)]\s*/, ''), points: [] }); } return out;
}
const MONTH = /\d{1,4}[/-]\d{1,2}|كانون|شباط|[اآ]ذار|نيسان|[اأ]يار|حزيران|تموز|[اآ]ب\b|[اأ]يلول|تشرين|يناير|فبراير|مارس|[اأ]بريل|مايو|يونيو|يوليو|[اأ]غسطس|سبتمبر|[اأ]كتوبر|نوفمبر|ديسمبر|الساعة|يوم |\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\bat \d|\d ?(?:am|pm)\b|الخميس|الجمعة|السبت|الأحد|الاثنين|الثلاثاء|الأربعاء/i;
function designWords(design, rest, folded) {
  const o = {}; const c = COLOURS.find((x) => x[1].test(folded) && /لون|الوان|\bin\b|colou?r/.test(folded)); let s = rest.replace(/^[\s:،,-]+/, ''); if (c) { o.colours = [c[0]]; s = s.replace(/\s*(?:باللون|بلون|بألوان|بالوان|لونها|لونه|in)\s+(?:ال)?\S+(?:\s+colou?rs?)?/i, ''); }
  s = s.replace(/^(?:عن|حول|بعنوان|بمناسبة|بمناسبه|باسم|لحفل|مكتوب عليه|مكتوب عليها|تقول|for|about|titled|saying|named|called|of)\s+/i, (m) => (/لحفل/.test(m) ? 'حفل ' : '')).replace(/^ل(?=\S{3})/, (['card', 'logo', 'certificate'].includes(design) ? '' : 'ل'));
  const free = []; for (const p of parts(s)) { const y = p.replace(/^(?:التاريخ|المكان|الهاتف|الايميل|date|place|phone|email)\s*:\s*/i, ''); if (/\S+@\S+\.\S+/.test(y)) o.email = y; else if (/^[+\d][\d\s()-]{6,}$/.test(y)) o.phone = y; else if (free.length && !o.date && MONTH.test(y)) o.date = y; else free.push(y); }
  // Said in one breath, without commas: "a graduation party on the 12th in the Rashid hall", "Sara Hassan for her work".
  if (free.length === 1 && design === 'certificate') { const m = /^(.{2,60}?)\s+(ل(?:جهود|تفوق|تميز|مشارك|اجتياز|[اإ]نجاز|حصول|دور|[اإ]تمام).*|for .+)$/i.exec(free[0]); if (m) free.splice(0, 1, m[1], m[2]); }
  if (free.length === 1 && ['poster', 'invitation', 'post', 'banner'].includes(design)) {
    const m = /^(.{3,}?)\s+((?:يوم|بتاريخ|الساعة)\s.+?|on (?:\w+day|\d).*?)(?:\s+(?:في|in|at)\s+((?:قاعة|قاعه|فندق|مقر|مبنى|the )?.{3,}))?$/i.exec(free[0]); const up = /^(.{3,}?)\s+(حتى .+|up to .+)$/i.exec(free[0]);
    if (m) { o.date ||= m[2]; free.splice(0, 1, m[1]); if (m[3]) o.place = m[3]; } else if (up) free.splice(0, 1, up[1], up[2]);
  }
  if (design === 'card' || design === 'logo') { [o.name, o.role, o.company, o.place] = free; if (design === 'logo') { o.subtitle = o.role; delete o.role; } } else if (design === 'certificate') { [o.name, o.text] = [free[0], free.slice(1).join('، ')]; } else { const at = o.place; [o.title, o.subtitle, o.place] = free; o.place ||= at; }
  for (const k of Object.keys(o)) if (o[k] == null || o[k] === '') delete o[k]; return { words: o };
}
/** Arithmetic said or written: "15% من 3000", "12 ضرب 7". Null when it is anything else. */
function sum(s) {
  const e = fold(s).replace(/[?=]+$/, '').replace(/(\d),(?=\d{3})/g, '$1').replace(/بالمي[هة]?|percent/g, '%').replace(/%\s*(?:من|of)/g, '%*').replace(/ضرب|×|\bx\b|\btimes\b|(?<=\d)\s*في\s*(?=\d)/g, '*').replace(/تقسيم|مقسوم علي|÷|divided by|\bover\b|(?<=\d)\s*علي\s*(?=\d)/g, '/').replace(/زايد|\bplus\b/g, '+').replace(/ناقص|\bminus\b/g, '-').replace(/\s+و\s*(?=\d)/g, '+').trim();
  return /^[\d\s.()+\-*/^%]+$/.test(e) && /[+\-*/^%]/.test(e.slice(1)) ? e.replace(/\s+/g, '') : null;
}
/** "Sort it by price and draw a chart": cut at an "and" only where both sides are something understood here. */
export function seams(text, o = {}) {
  const raw = plain(text); const parts = raw.split(/\s*[،,]?\s+(?:ثم |وبعدين |and then |then |and |و(?=[\u0600-\u06ff]))(?=(?:حلل|رتب|اجمع|ارسم|صمم|اكتب|حط|شيل|دور|قص|صغر|كبر|سوي|سو[يّ]|اضف|أضف|sort|analy|draw|design|crop|resize|rotate|write|put|add|make|remove|flip))/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 6) return [text]; let kind = o.kind; for (const p of parts) { const it = parseCraft(p, { kind }); if (!it) return [text]; kind = KIND_OF[it.what] || kind; } return parts;
}
/** What kind of file each of these leaves in front of the person. */
export const KIND_OF = { sheet: 'sheet', doc: 'doc', deck: 'deck', design: 'vector', dash: 'dash', arrange: 'image', photo: 'image' };
export { fold };
