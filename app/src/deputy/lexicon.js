// Words into intents, without a model.
//
// Most of what anybody says to an assistant is one of thirty sentences. Those
// are understood here, by pattern, in Arabic (including how it is spoken in
// Baghdad) and English: instantly, for nothing, and on a machine with no model
// at all. Whatever is not recognised goes to a model when there is one.
//
// A pattern has to match from the start of the sentence. "Add a task to stop
// the campaign" is about a task, and a parser that saw "stop" first would be
// dangerous in exactly the way this one must not be.

/** Arabic as it is typed, folded to one spelling; digits to Latin. */
export function norm(s) {
  return String(s || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/گ/g, 'ك').replace(/چ/g, 'ج')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[؟?!،,.؛;:"“”«»]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
    // Baghdad says "wakkif" and writes it with a kaf; and "kulshi" is one word.
    .replace(/(^|\s)(ا?)وكف(?=\s|$)/g, '$1$2وقف').replace(/(^|\s)كلشي(?=\s|$)/g, '$1كل شي');
}
export const isArabic = (s) => /[\u0600-\u06FF]/.test(String(s || ''));

const YES = /^(نعم|اي|ايه|اي نعم|ايوه|ايوا|اكيد|اكد|موافق|وافق|تمام|نفذ|نفذها|سويها|سويه|يلا|توكل|توكل علي الله|امضي|ok|okay|yes|yep|yeah|sure|confirm|confirmed|do it|go ahead|proceed|approve)( نفذ| نفذها| سويها| do it| please)?$/;
const NO = /^(لا|كلا|لا لا|الغ|الغي|الغيها|الغها|بطل|وقف|توقف|لا تنفذ|لا تسويها|عوفها|no|nope|cancel|cancel it|stop|don't|do not|never mind|nevermind)$/;
export const isYes = (s) => YES.test(norm(s));
export const isNo = (s) => NO.test(norm(s));

const PLEASE = '(?:(?:لو سمحت|من فضلك|رجاء|اريدك|اريد منك|اريد|ممكن|ابي|ابغي|عفيه|please|can you|could you|i want you to|i want to|i want|i need)(?: ان| to)? )*';
const re = (body) => new RegExp(`^${PLEASE}(?:${body})`, 'i');

// Order matters where one phrase contains another; the first match wins.
export const INTENTS = [
  { id: 'hello', re: /^(السلام عليكم|سلام|مرحبا|هلو|هلا|اهلا|صباح الخير|مساء الخير|شلونك|كيف حالك|hello|hi|hey|good (morning|evening|afternoon)|how are you)( .{0,25})?$/ },
  { id: 'thanks', re: /^(شكرا|مشكور|يسلمو|عاشت ايدك|احسنت|thanks|thank you|well done|good job)( .{0,25})?$/ },
  { id: 'who', re: /^(منو انت|من انت|شنو اسمك|ما اسمك|عرف نفسك|انت انسان|هل انت انسان|هل انت بشر|انت روبوت|who are you|what are you|are you (human|real|a person|an ai|a robot)|what is your name|introduce yourself)/ },
  { id: 'help', re: /^(شنو تكدر تسوي|شتكدر تسوي|شنو تعرف|ماذا تستطيع|ماذا يمكنك|ساعدني|مساعده|اوامر|الاوامر|help|what can you do|commands)(?=\s|$)/ },
  { id: 'undo', re: /^(تراجع|ارجع|رجعها|الغ اخر شي|تراجع عن اخر (?:شي|امر|عمل)|undo|undo that|take that back)$/ },
  { id: 'dial', re: re('(?:شغل|فعل|اوقف|وقف|عطل|حول|turn|switch|set|stop|start|enable|disable)(?: علي| on| off| the| full| fully| complete)*(?: وضع)? ?(?:ال)?(?:اتمته|تشغيل الالي|الوضع الالي|طيار الالي|autopilot|automation|automatic mode)(?<rest>.*)$'), slot: true },
  { id: 'dial', re: re('(?:اوقف|وقف|عطل) (?:كل شي|كل الالات|الالات|الوكلاء|كل الوكلاء)$|(?:stop|halt|pause) (?:everything|(?:all )?(?:the )?(?:machines|agents))$') },
  { id: 'check', re: re('(?:افحص|دقق|شيك|راجع)(?: لي)? (?:النظام|الاخطاء|كل شي|كل شيء|الشركه|الموسسه|السجلات)|(?:check|audit|inspect|scan) (?:the )?(?:system|everything|company|records|for (?:errors|mistakes))|(?:هل )?(?:اكو|يوجد|هناك) (?:اخطاء|خطا|مشاكل)|(?:any|are there) (?:any )?(?:errors|mistakes|problems)') },
  { id: 'report', re: re('(?:سوي|سولي|اعطني|انطيني|اعمل|اصدر|جهز|اكتب|طلع|هات|حضر|give me|make|write|prepare|issue|generate|produce|create)?(?: لي| me)?(?: ال| an?| the)? ?(?:تقرير|تقريرا|report)(?: (?:عن|حول|ل|on|about|for|of))?(?<what>.*)$|(?:(?:give me|make|write|prepare|issue|generate|produce|create)(?: me)?(?: an?| the)? (?<what2>[a-z ]{3,30})|(?:the )?(?<what3>company|people|work|projects?|money|risks?)) report$'), slot: true },
  { id: 'approveAll', re: re('(?:وافق|اعتمد|صادق)(?: لي)? (?:علي )?(?:الكل|كلها|كلهم|جميعها|جميع الطلبات|كل الطلبات|كل شي)|approve (?:all|everything|them all)') },
  { id: 'approve', re: re('(?:وافق|اعتمد|صادق)(?: علي)?(?: ال)?(?: ?رقم| طلب| الطلب| البند)? ?(?<n>\\d+|اول|ثاني|ثالث|رابع|خامس)(?=\\s|$)|approve (?:number |item |the )?(?<n2>\\d+|first|second|third|fourth|fifth)') },
  { id: 'reject', re: re('(?:ارفض|رفض)(?: ال)?(?: ?رقم| طلب| الطلب| البند)? ?(?<n>\\d+|اول|ثاني|ثالث|رابع|خامس)|reject (?:number |item |the )?(?<n2>\\d+|first|second|third|fourth|fifth)') },
  { id: 'waiting', re: re('(?:شنو|ما|ماذا|ايش|شكو|وين)? ?(?:الذي |اللي )?(?:ينتظرني|ينتظر موافقتي|ينتظر قراري|يحتاج موافقتي|يحتاج موافقه|بانتظاري|الموافقات|الموافقات المعلقه)|(?:what(?:\'s| is)? )?(?:waiting (?:on|for) me|pending approvals?|needs my approval|my approvals)') },
  { id: 'late', re: re('(?:منو|من|مين|شنو|ما|هل)? ?(?:هو |هم |الموظفين |الموظفون )?(?:متاخر|المتاخر|متاخرين|المتاخرين|المتاخرون|متلكي|المتلكيين)|(?:who|what)(?:\'s| is| are)? (?:late|overdue|behind|slipping)') },
  { id: 'free', re: re('(?:منو|من|مين) ?(?:هو )?(?:فارغ|متفرغ|فاضي|ما عنده شغل)|who(?:\'s| is) (?:free|available|idle)') },
  { id: 'absent', re: re('(?:منو|من|مين)? ?(?:هو |هم )?(?:غايب|الغايب|الغايبين|غايبين|حاضر|الحضور|الغياب|مجاز)|(?:who(?:\'s| is) )?(?:absent|attendance|on leave|away)(?: today)?') },
  { id: 'team', re: re('(?:شلون|كيف|شنو|وضع|حاله|راقب|اعرض)(?: وضع| حال| حاله| شغل| عمل)? (?:الموظفين|الفريق|الكادر|الموظفون)|(?:how is|show|watch|monitor)(?: me)? (?:the )?(?:team|staff|employees|people)') },
  { id: 'cash', re: re('(?:كم|شكد|شنو|ما)?(?: هو)? ?(?:عدنا |عندنا )?(?:رصيدنا|الرصيد|رصيد البنك|فلوس|الفلوس|النقد|السيوله|الوضع المالي|وضع الماليه)|(?:what(?:\'s| is) (?:our|the) )?(?:cash|cash position|bank balance|balance)(?: today)?|how much (?:money|cash)') },
  { id: 'projects', re: re('(?:شلون|كيف|شنو|وضع|حاله|اعرض)(?: وضع| حال| حاله)? (?:المشاريع|المشروع)|(?:how are|show)(?: me)? (?:the )?projects|projects? status') },
  { id: 'status', re: re('(?:شنو|ما|كيف|شلون|شكو|اعطني|انطيني|لخص|ملخص|موجز)(?: هو| لي)? ?(?:الوضع|وضع الشركه|وضع الموسسه|حال الشركه|حاله الشركه|الاخبار|ملخص اليوم|ملخص|موجز اليوم|موجز|اليوم|الشغل)|ملخص اليوم|موجز اليوم|الوضع|شكو ماكو|(?:what(?:\'s| is) (?:the )?(?:status|situation|happening|going on|up))|status|brief(?: me)?|summary|daily brief|how (?:are we doing|is the company)') },
  { id: 'assign', re: re('(?:كلف|وكل|اسند(?: ل| الي)?|اعطي|انطي|assign|delegate to|give)(?: الموظف| الموظفه| السيد| السيده| الي| to| the task to)? (?<who>.+?) (?:ب|بمهمه |بانجاز |بان |مهمه |المهمه |ان |to |with |the task(?: of)? |task )(?<what>.+)$'), slot: true },
  { id: 'plan', re: re('(?:خطط|وزع|نظم|قسم)(?: لي)?(?: العمل| الشغل| المهام)?(?: علي| ل)? ?(?:الفريق|الموظفين|الكادر|لفريق|لموظفين|العمل|الشغل)(?: (?:ل|من اجل|حتي|علي) )?(?<what>.*)$|(?:plan|organi[sz]e|distribute)(?: the)?(?: work| tasks)?(?: for| of| to)?(?: the)? (?:team|staff|employees|work)(?: to| for)?(?<what2>.*)$'), slot: true },
  { id: 'broadcast', re: re('(?:بلغ|خبر|ابلغ|اعلن|عمم|بث)(?: ل| علي)? ?(?:الجميع|الكل|كل الموظفين|الموظفين|لكل الموظفين|تعميم|اعلان)(?: (?:ان|بان|ب))?(?<what>.+)$|(?:tell|inform|notify|announce to) (?:everyone|everybody|all(?: staff| employees)?|the (?:company|team|staff))(?: that)?(?<what2>.+)$'), slot: true },
  { id: 'risk', re: re('(?:سجل|اضف|ضيف|دون)(?: لي)? (?:خطر|مخاطره|خطوره)(?: (?:جديد|جديده))?(?<what>.+)$|(?:register|add|log|record) (?:a )?(?:new )?risk(?<what2>.+)$'), slot: true },
  { id: 'project', re: re('(?:انشي|انشا|اضف|ضيف|سوي|افتح|ابدا)(?: لي)? (?:مشروع|مشروعا)(?: (?:جديد|جديدا|باسم|اسمه))*(?<what>.+)$|(?:create|start|open|add) (?:a )?(?:new )?project(?: called| named)?(?<what2>.+)$'), slot: true },
  { id: 'task', re: re('(?:انشي|انشا|اضف|ضيف|سوي|سجل|ذكرني)(?: لي)? ?(?:مهمه|المهمه|تاسك|ب|ان|بان)(?: (?:جديده|باسم))*(?<what>.+)$|(?:(?:create|add|new|make)(?: an?| the)?(?: new)? ?(?:task|todo)(?: to| called| for)?|remind me to) (?<what2>.+)$'), slot: true },
  { id: 'recall', re: re('(?:شنو|ماذا|ما)(?: الذي)? (?:تتذكر|تعرف عني|تذكر)|what do you (?:remember|know about me)') },
  { id: 'forget', re: re('(?:انس|انسي)(?: ان)? (?<what>.+)$|forget(?: that)? (?<what2>.+)$'), slot: true },
  { id: 'remember', re: re('(?:تذكر|احفظ|خلي ببالك|لا تنس|لا تنسي)(?: ان| انه| بان)? (?<what>.+)$|remember(?: that)? (?<what2>.+)$'), slot: true },
  { id: 'request', re: re('(?:اطلب من|كلم) (?:قسم|الاقسام|دايره|القسم)(?<what>.+)$|(?:ask|request from) (?:the )?(?:departments?|company) (?:to|for)(?<what2>.+)$'), slot: true },
  { id: 'open', re: re('(?:افتح|روح|اذهب|وديني|انتقل|اعرض|خذني|طلع|open|go to|show me|show|take me to)(?: لي)?(?: علي| الي| ل)?(?: صفحه| قسم| page| the)? (?!an? )(?<what>.+)$'), slot: true },
];

// A second command in the same sentence, joined with "and". Found word by word
// on the folded text, so "وأضف" and "واضف" are the same seam.
const VERBS = /^(كلف|اسند|اضف|ضيف|انشي|انشا|سجل|بلغ|ابلغ|خبر|اعلن|افتح|اصدر|سوي|سولي|جهز|خطط|افحص|دقق|تذكر|وافق|شغل|اوقف|اعطني|انطيني|ارفض|assign|delegate|add|create|tell|inform|notify|open|prepare|issue|give|plan|check|remember|approve|reject|turn|register|show)$/;
const THEN = /^(ثم|وبعدين|بعدين|and|then|&)$/;

/** One sentence into its commands: "add a task … and tell everyone …" is two. */
export function split(text) {
  const parts = [[]];
  const words = String(text || '').trim().split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const w = norm(words[i]);
    const next = norm(words[i + 1] || '');
    if (parts.at(-1).length && THEN.test(w) && (VERBS.test(next) || (next === 'then' && VERBS.test(norm(words[i + 2] || ''))))) { parts.push([]); if (next === 'then') i++; continue; }
    if (parts.at(-1).length && w.startsWith('و') && VERBS.test(w.slice(1))) { parts.push([words[i].replace(/^و[\u064B-\u065F]*/, '')]); continue; }
    parts.at(-1).push(words[i]);
  }
  return parts.map((p) => p.join(' ').replace(/[،,\s]+$/, '')).filter(Boolean).slice(0, 6);
}

/** The intent of one command, with what it was about in the person's own spelling. */
export function parse(text) {
  const folded = norm(text);
  for (const it of INTENTS) {
    const m = folded.match(it.re);
    if (!m) continue;
    const g = m.groups || {};
    const slots = { who: g.who, what: (g.what ?? g.what2 ?? g.what3)?.trim(), n: g.n ?? g.n2, rest: g.rest?.trim() };
    // Folding is for matching. What gets written down keeps the hamzas and
    // capitals the person used, so the slot is cut from the original by word.
    if (it.slot) for (const k of ['who', 'what']) if (slots[k]) slots[k] = unfold(text, slots[k]);
    return { id: it.id, ...slots };
  }
  return null;
}

function unfold(original, folded) {
  const words = String(original).split(/\s+/).filter((w) => norm(w));
  const want = folded.split(' ').filter(Boolean);
  for (let i = 0; i + want.length <= words.length; i++) {
    let ok = true;
    for (let j = 0; j < want.length; j++) {
      const w = norm(words[i + j]);
      // The first word may carry a joined particle: "بإعداد" matched as "ب" + "اعداد".
      if (j === 0 ? !w.endsWith(want[0]) : w !== want[j]) { ok = false; break; }
    }
    if (!ok) continue;
    const out = words.slice(i, i + want.length);
    const cut = norm(out[0]).length - want[0].length;
    if (cut > 0) out[0] = out[0].slice(cut);
    return out.join(' ').replace(/[؟?!،,.؛;:]+$/, '');
  }
  return folded;
}

const ORD = { اول: 1, ثاني: 2, ثالث: 3, رابع: 4, خامس: 5, first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
export const ordinal = (s) => ORD[s] || Number(s) || null;

const DAYS = [['الاحد', 'sunday'], ['الاثنين', 'monday'], ['الثلاثاء', 'tuesday'], ['الاربعاء', 'wednesday'], ['الخميس', 'thursday'], ['الجمعه', 'friday'], ['السبت', 'saturday']];
const iso = (d) => d.toISOString().slice(0, 10);

/** A date said in words, and the sentence without it. `now` is the company's clock. */
export function dueIn(text, now = new Date()) {
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const plus = (n) => iso(new Date(base.getTime() + n * 86400_000));
  const words = String(text || '').split(/\s+/);
  const folded = words.map(norm);
  const f = folded.join(' ');
  const lead = '(?:(?:قبل|بحلول|حتي|يوم|الي|لغايه|في|by|before|on|due|until)\\s)*';
  const tries = [
    [new RegExp(`${lead}(\\d{4}-\\d{2}-\\d{2})`), (m) => m[1]],
    [new RegExp(`${lead}(?:بعد غد|بعد باجر|بعد بكره|the day after tomorrow|day after tomorrow)(?=\\s|$)`), () => plus(2)],
    [new RegExp(`${lead}(?:غدا|غد|باجر|بكره|بكرا|tomorrow)(?=\\s|$)`), () => plus(1)],
    [new RegExp(`${lead}(?:اليوم|today)(?=\\s|$)`), () => plus(0)],
    [/(?:خلال|بعد|in|within)\s(\d+)\s(?:يوم|ايام|days?)(?=\s|$)/, (m) => plus(Math.min(3650, Number(m[1])))],
    [/(?:خلال|بعد|in|within)\s(?:(\d+)\s)?(?:اسبوع|اسابيع|weeks?|a week)(?=\s|$)/, (m) => plus(7 * Math.min(520, Number(m[1] || 1)))],
    ...DAYS.map((names, i) => [new RegExp(`${lead}(?:${names.join('|')})(?:\\s(?:القادم|القادمه|الجاي|next))?(?=\\s|$)`), () => plus(((i - base.getUTCDay() + 7) % 7) || 7)]),
  ];
  for (const [r, fn] of tries) {
    const m = f.match(new RegExp(`(?:^|\\s)${r.source}`));
    if (!m) continue;
    const due = fn(m);
    if (Number.isNaN(Date.parse(due))) continue;
    // Take the same words out of the original, by position.
    const before = f.slice(0, m.index).split(' ').filter(Boolean).length;
    const count = m[0].trim().split(' ').length;
    // Punctuation-only words folded to nothing would shift the count.
    const keep = words.filter((_, i) => folded[i]);
    keep.splice(before, count);
    return { due, rest: keep.join(' ').replace(/[،,.\s]+$/, '').trim() };
  }
  return { due: null, rest: String(text || '').trim() };
}

/** Arabic words for the English the operations are named in, so a search finds them. */
const GLOSS = {
  مهمه: 'task', مهام: 'tasks', موظف: 'employee', موظفين: 'employees crew', الموظفين: 'employees crew', فريق: 'crew', مشروع: 'project', مشاريع: 'projects',
  فاتوره: 'invoice ar bills', فواتير: 'invoices ar bills', دفع: 'pay', ادفع: 'pay', راتب: 'salary payroll', رواتب: 'payroll', اجازه: 'leave', اجازات: 'leave',
  عقد: 'contract', عقود: 'contracts', زبون: 'customer', عميل: 'customer', زباين: 'customers', عملاء: 'customers', مورد: 'vendor', موردين: 'vendors',
  صفقه: 'deal', صفقات: 'deals', حمله: 'campaign', تسويق: 'campaign mkt', منشور: 'post', محتوي: 'content', تصميم: 'design', موقع: 'site', خادم: 'server', سيرفر: 'server',
  نشر: 'deploy publish', حادث: 'incident', حادثه: 'incident', تذكره: 'ticket', شكوي: 'ticket grievance', دعم: 'ticket helpdesk', خطر: 'risk', مخاطر: 'risks',
  سياسه: 'policies', اجراء: 'procruns policies', قرار: 'decision', اجتماع: 'meeting minutes', محضر: 'minutes', ميزانيه: 'budget', مخزون: 'stock', مخزن: 'warehouse stock',
  شراء: 'procurement', اشتري: 'procurement', تحويل: 'transfer', بنك: 'bank', قيد: 'journal', ضريبه: 'tax', توظيف: 'vacancies recruiting', وظيفه: 'vacancies position', تدريب: 'course academy',
  دوره: 'course', تقييم: 'review', حضور: 'time checkin', دوام: 'shift time', ورديه: 'shift', اعلان: 'broadcast', تعميم: 'broadcast letter', رساله: 'message', ايميل: 'mail comms', كتاب: 'letter',
  وثيقه: 'docs', مستند: 'docs', هدف: 'objectives', اهداف: 'objectives', تحليل: 'insights', بحث: 'hunt', ابحث: 'hunt', سوق: 'markets', ذهب: 'gold', تداول: 'trading', سهم: 'equity portfolio',
  ملف: 'papers', ملفات: 'papers', اكسل: 'papers', جدول: 'papers', صوره: 'papers', صور: 'papers', شرايح: 'papers', شعار: 'papers', بوستر: 'papers', داشبورد: 'papers', موعد: 'agenda', مواعيد: 'agenda', تقويم: 'agenda', اتصل: 'calls', اتصال: 'calls', بريد: 'mail',
  نسخه: 'backup', احتياطيه: 'backup', صيانه: 'workorder', سياره: 'vehicle', قاعه: 'room booking', حجز: 'booking', قضيه: 'legalcases', رخصه: 'license', ترخيص: 'license', التزام: 'obligation',
  لجنه: 'committee', عهده: 'custody', تامين: 'insurance', تطبيق: 'appbuilder forge', برنامج: 'forge appbuilder', كود: 'forge reviews', مراجعه: 'reviews', ذاكره: 'memory', معرفه: 'knowledge', وكيل: 'agents', وكلاء: 'agents', اداء: 'reviews workload', عمل: 'crew', اسبوع: 'sprint', سيناريو: 'whatif', صحه: 'healthindex',
};
export function terms(text) {
  const out = new Set();
  for (let w of norm(text).split(' ')) {
    if (w.length < 2) continue;
    const forms = [w, w.replace(/^(?:وال|بال|لل|ال|و|ب|ل)/, ''), w.replace(/^(?:وال|بال|لل|ال|و|ب|ل)/, '').replace(/(?:ات|ين|ون|ها|ه)$/, '')];
    for (const f of forms) if (GLOSS[f]) GLOSS[f].split(' ').forEach((x) => out.add(x));
    if (/^[a-z0-9]+$/.test(w)) { w = w.replace(/(?<=..)ies$/, 'y').replace(/(?<=..)s$/, ''); if (w.length > 2) out.add(w); }
  }
  return [...out];
}
