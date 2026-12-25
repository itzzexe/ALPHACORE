// What an organisation of each kind is made of on its first day.
//
// [code, English, Arabic, parent, positions]. These are ordinary structures,
// written to be edited: nobody's organisation is the template, but starting
// from one is an afternoon's work instead of a month's. Nothing here states a
// law, a fee or a deadline — those differ by country and change, so they are
// first tasks ("enter the licence and its date"), not facts.
const p = (en, ar, count = 1) => ({ en, ar, count });
const u = (code, en, ar, parent, positions = []) => ({ code, en, ar, parent, positions });
const t = (en, ar, days, priority = 'normal') => ({ en, ar, days, priority });
const d = (kind, en, ar, bodyEn, bodyAr) => ({ kind, title: { en, ar }, body: { en: bodyEn, ar: bodyAr } });

const SUPPORT = (parent) => [
  u('HR', 'Human Resources', 'الموارد البشرية', parent, [p('HR Manager', 'مدير الموارد البشرية'), p('HR Officer', 'مسؤول موارد بشرية')]),
  u('FIN', 'Finance and Accounts', 'المالية والحسابات', parent, [p('Finance Manager', 'مدير مالي'), p('Accountant', 'محاسب', 2)]),
  u('IT', 'Information Technology', 'تقنية المعلومات', parent, [p('IT Manager', 'مدير تقنية المعلومات'), p('Systems Officer', 'مسؤول أنظمة')]),
  u('LEG', 'Legal', 'الشؤون القانونية', parent, [p('Legal Counsel', 'مستشار قانوني')]),
  u('AUD', 'Internal Audit', 'التدقيق الداخلي', parent, [p('Internal Auditor', 'مدقق داخلي')]),
];

export const COMMON = {
  policies: [
    d('policy', 'Delegation of authority', 'تفويض الصلاحيات',
      '# Delegation of authority\n\n1. Every decision has one named owner. A decision with two owners has none.\n2. Whoever prepares a payment does not approve it.\n3. An approver who is away names a delegate, in writing, with an end date.\n4. Limits for each level are set in the annex and approved by the head of the organisation: [TO CONFIRM].\n5. A decision outside somebody\'s limit goes up one level the same day.',
      '# تفويض الصلاحيات\n\n1. لكل قرار صاحب واحد معروف بالاسم. القرار الذي له صاحبان لا صاحب له.\n2. من يُعدّ الدفعة لا يعتمدها.\n3. من يغيب ممن يملك الموافقة يسمّي بديلاً كتابةً ولمدة محددة.\n4. حدود كل مستوى تُذكر في الملحق ويعتمدها رئيس المؤسسة: [يُستكمل].\n5. القرار الذي يتجاوز حد صاحبه يُرفع إلى المستوى الأعلى في اليوم نفسه.'),
    d('policy', 'Attendance and leave', 'الدوام والإجازات',
      '# Attendance and leave\n\n1. Everybody checks in and out in the system; corrections are requested there, not by message.\n2. Leave is requested before it starts and answered within three working days.\n3. Work due during a leave is handed over before the leave begins.\n4. Working hours and rest days: [TO CONFIRM].',
      '# الدوام والإجازات\n\n1. يسجّل الجميع الحضور والانصراف في النظام، وتُطلب التصحيحات فيه لا بالرسائل.\n2. تُطلب الإجازة قبل بدئها ويُجاب عنها خلال ثلاثة أيام عمل.\n3. الأعمال التي يحل موعدها أثناء الإجازة تُسلَّم قبل أن تبدأ.\n4. ساعات العمل وأيام الراحة: [يُستكمل].'),
    d('policy', 'Information security', 'أمن المعلومات',
      '# Information security\n\n1. An account belongs to one person and is never shared.\n2. Access is granted for the work somebody does now, and removed the day it ends.\n3. Personal and financial data stay in the system; they are not sent through private messages.\n4. A lost device or a suspected breach is reported within the hour.',
      '# أمن المعلومات\n\n1. الحساب لشخص واحد ولا يُشارَك مع أحد.\n2. تُمنح الصلاحية للعمل الحالي وتُسحب يوم انتهائه.\n3. البيانات الشخصية والمالية تبقى داخل النظام ولا تُرسل بالرسائل الخاصة.\n4. يُبلَّغ عن الجهاز المفقود أو الاختراق المشتبه به خلال ساعة.'),
  ],
  leave: [
    { type: 'annual', en: 'Annual leave', ar: 'إجازة سنوية', days: 21, doc: false },
    { type: 'sick', en: 'Sick leave', ar: 'إجازة مرضية', days: 30, doc: true },
    { type: 'unpaid', en: 'Unpaid leave', ar: 'إجازة بدون راتب', days: 0, doc: false },
    { type: 'bereavement', en: 'Bereavement leave', ar: 'إجازة وفاة', days: 3, doc: false },
  ],
  tasks: [
    t('Add the employees and give each one a manager', 'إضافة الموظفين وتحديد مدير لكل منهم', 3, 'high'),
    t('Check the leave days against the law that applies to you', 'مطابقة أيام الإجازات مع القانون الساري لديكم', 5, 'high'),
    t('Enter every licence with its expiry date', 'إدخال كل الرخص مع تواريخ انتهائها', 5, 'high'),
    t('Enter the filings and reports owed to authorities, with their dates', 'إدخال الالتزامات تجاه الجهات الرسمية مع مواعيدها', 7),
    t('Register the bank accounts and opening balances', 'تسجيل الحسابات البنكية وأرصدتها الافتتاحية', 7),
    t('Read the draft policies, complete what is marked, and publish them', 'قراءة مسودات السياسات واستكمال ما فيها ونشرها', 10),
  ],
};

export const KITS = {
  company: { en: 'Company', ar: 'شركة', what: 'Sales, operations and the functions every business needs.', units: [
    u('EXEC', 'Executive Office', 'الإدارة التنفيذية', null, [p('Chief Executive Officer', 'المدير التنفيذي'), p('Executive Assistant', 'مساعد تنفيذي')]),
    u('SAL', 'Sales', 'المبيعات', 'EXEC', [p('Sales Manager', 'مدير المبيعات'), p('Sales Representative', 'مندوب مبيعات', 3)]),
    u('MKT', 'Marketing', 'التسويق', 'EXEC', [p('Marketing Manager', 'مدير التسويق'), p('Content Specialist', 'اختصاصي محتوى')]),
    u('OPS', 'Operations', 'العمليات', 'EXEC', [p('Operations Manager', 'مدير العمليات'), p('Operations Officer', 'مسؤول عمليات', 2)]),
    u('CS', 'Customer Service', 'خدمة العملاء', 'EXEC', [p('Customer Service Officer', 'موظف خدمة عملاء', 2)]),
    ...SUPPORT('EXEC'),
  ], policies: [d('procedure', 'From order to invoice', 'من الطلب إلى الفاتورة', '# From order to invoice\n\n1. The order is entered the day it arrives.\n2. Price and terms outside the list need the sales manager.\n3. Delivery is confirmed by the customer, in writing.\n4. The invoice goes out the day delivery is confirmed.\n5. Collection starts the day after the due date.', '# من الطلب إلى الفاتورة\n\n1. يُدخل الطلب يوم وصوله.\n2. السعر أو الشروط خارج القائمة تحتاج مدير المبيعات.\n3. يؤكد العميل التسليم كتابةً.\n4. تصدر الفاتورة يوم تأكيد التسليم.\n5. يبدأ التحصيل في اليوم التالي للاستحقاق.')],
  tasks: [t('Enter the products or services and their prices', 'إدخال المنتجات أو الخدمات وأسعارها', 5)] },

  government: { en: 'Government directorate', ar: 'دائرة حكومية', what: 'A minister\'s or director general\'s office, citizen services, and the committees that sign.', units: [
    u('DG', 'Office of the Director General', 'مكتب المدير العام', null, [p('Director General', 'المدير العام'), p('Office Manager', 'مدير المكتب')]),
    u('REG', 'Registry and Archives', 'الوارد والصادر والأرشيف', 'DG', [p('Registry Officer', 'مسؤول الوارد والصادر', 2), p('Archivist', 'أمين الأرشيف')]),
    u('CIT', 'Citizen Services', 'خدمات المواطنين', 'DG', [p('Head of Citizen Services', 'مسؤول شعبة خدمات المواطنين'), p('Service Officer', 'موظف خدمة', 4)]),
    u('PLN', 'Planning and Follow-up', 'التخطيط والمتابعة', 'DG', [p('Head of Planning', 'مدير التخطيط'), p('Follow-up Officer', 'موظف متابعة')]),
    u('PRO', 'Contracts and Tenders', 'العقود والمناقصات', 'DG', [p('Contracts Officer', 'مسؤول العقود', 2)]),
    u('PR', 'Media and Public Relations', 'الإعلام والعلاقات العامة', 'DG', [p('Media Officer', 'مسؤول الإعلام')]),
    ...SUPPORT('DG'),
  ], policies: [
    d('procedure', 'Handling a citizen\'s request', 'معالجة معاملة المواطن', '# Handling a citizen\'s request\n\n1. Every request gets a number and a receipt on arrival.\n2. What is missing is asked for once, in full.\n3. The time promised is written on the receipt: [TO CONFIRM].\n4. A refusal states its reason and how to object.\n5. A request past its promise goes to the head of the unit the same day.', '# معالجة معاملة المواطن\n\n1. تُعطى كل معاملة رقماً وإيصالاً عند وصولها.\n2. تُطلب النواقص مرة واحدة وكاملة.\n3. تُكتب المدة الموعودة على الإيصال: [يُستكمل].\n4. يُذكر سبب الرفض وطريقة الاعتراض عليه.\n5. المعاملة التي تجاوزت مدتها تُرفع إلى مسؤول الشعبة في اليوم نفسه.'),
    d('procedure', 'Incoming and outgoing letters', 'الكتب الواردة والصادرة', '# Incoming and outgoing letters\n\n1. A letter is registered before it is read by anybody else.\n2. The director general\'s note names one responsible unit and a date.\n3. No letter leaves without a number, a date and a signature.\n4. Copies are filed the same day.', '# الكتب الواردة والصادرة\n\n1. يُسجَّل الكتاب قبل أن يُعرض على أحد.\n2. هامش المدير العام يحدد شعبة واحدة مسؤولة وموعداً.\n3. لا يخرج كتاب بلا رقم وتاريخ وتوقيع.\n4. تُحفظ النسخ في اليوم نفسه.')],
  tasks: [t('List the services offered to citizens and the time promised for each', 'حصر الخدمات المقدمة للمواطنين والمدة الموعودة لكل منها', 7, 'high'), t('Form the standing committees and name their members', 'تشكيل اللجان الدائمة وتسمية أعضائها', 10)] },

  municipality: { en: 'Municipality', ar: 'بلدية', what: 'Streets, permits, sanitation and the complaints desk.', units: [
    u('MAY', 'Office of the Mayor', 'مكتب مدير البلدية', null, [p('Mayor', 'مدير البلدية'), p('Office Manager', 'مدير المكتب')]),
    u('WRK', 'Public Works', 'الأشغال والطرق', 'MAY', [p('Works Engineer', 'مهندس أشغال', 2), p('Site Supervisor', 'مشرف موقع', 2)]),
    u('SAN', 'Sanitation', 'النظافة والبيئة', 'MAY', [p('Sanitation Supervisor', 'مشرف نظافة', 3)]),
    u('PER', 'Permits and Planning', 'الرخص والتخطيط العمراني', 'MAY', [p('Permits Officer', 'مسؤول الرخص', 2)]),
    u('CIT', 'Citizen Services', 'خدمات المواطنين', 'MAY', [p('Service Officer', 'موظف خدمة', 3)]),
    u('FLT', 'Vehicles and Equipment', 'الآليات والمعدات', 'MAY', [p('Fleet Supervisor', 'مسؤول الآليات')]),
    ...SUPPORT('MAY'),
  ], policies: [d('procedure', 'Handling a complaint', 'معالجة الشكاوى', '# Handling a complaint\n\n1. A complaint is recorded with its place and a photograph if there is one.\n2. Danger to people is acted on the same day.\n3. The responsible unit writes what it did, not that it was seen.\n4. The person who complained is told the result.', '# معالجة الشكاوى\n\n1. تُسجَّل الشكوى مع موقعها وصورتها إن وُجدت.\n2. ما فيه خطر على الناس يُعالَج في اليوم نفسه.\n3. تكتب الجهة المسؤولة ما فعلته، لا أنها اطلعت.\n4. يُبلَّغ صاحب الشكوى بالنتيجة.')],
  tasks: [t('Register the vehicles and their maintenance dates', 'تسجيل الآليات ومواعيد صيانتها', 7)] },

  hospital: { en: 'Hospital or clinic', ar: 'مستشفى أو عيادة', what: 'Medical, nursing, pharmacy, laboratory and patient administration.', units: [
    u('DIR', 'Hospital Administration', 'إدارة المستشفى', null, [p('Hospital Director', 'مدير المستشفى'), p('Medical Director', 'المدير الطبي')]),
    u('MED', 'Medical Departments', 'الأقسام الطبية', 'DIR', [p('Consultant', 'طبيب استشاري', 4), p('Resident Doctor', 'طبيب مقيم', 8)]),
    u('NUR', 'Nursing', 'التمريض', 'DIR', [p('Head of Nursing', 'رئيس التمريض'), p('Nurse', 'ممرض', 20)]),
    u('ER', 'Emergency', 'الطوارئ', 'DIR', [p('Emergency Doctor', 'طبيب طوارئ', 4)]),
    u('PHA', 'Pharmacy', 'الصيدلية', 'DIR', [p('Pharmacist', 'صيدلي', 3)]),
    u('LAB', 'Laboratory and Imaging', 'المختبر والأشعة', 'DIR', [p('Laboratory Technician', 'فني مختبر', 3), p('Radiographer', 'فني أشعة', 2)]),
    u('PAT', 'Patient Administration', 'شؤون المرضى', 'DIR', [p('Admissions Officer', 'موظف استقبال وتسجيل', 4)]),
    u('QUA', 'Quality and Patient Safety', 'الجودة وسلامة المرضى', 'DIR', [p('Quality Officer', 'مسؤول الجودة')]),
    ...SUPPORT('DIR'),
  ], policies: [
    d('procedure', 'Reporting an incident with a patient', 'الإبلاغ عن حادث يخص مريضاً', '# Reporting an incident with a patient\n\n1. The patient comes first; the report comes within the shift.\n2. The report says what happened, when and who was present, without blame.\n3. The medical director reads every report within a day.\n4. What was learned is told to every shift.\n5. Clinical protocols are written by the medical director: [TO CONFIRM].', '# الإبلاغ عن حادث يخص مريضاً\n\n1. المريض أولاً، والبلاغ قبل نهاية المناوبة.\n2. يذكر البلاغ ما حدث ومتى ومن كان حاضراً دون لوم.\n3. يقرأ المدير الطبي كل بلاغ خلال يوم.\n4. يُبلَّغ كل المناوبات بما استُفيد.\n5. البروتوكولات السريرية يكتبها المدير الطبي: [يُستكمل].')],
  tasks: [t('Enter medicines and supplies with their minimum quantities', 'إدخال الأدوية والمستلزمات مع حدها الأدنى', 5, 'high'), t('Build the shift roster for nursing and emergency', 'إعداد جدول مناوبات التمريض والطوارئ', 5, 'high'), t('Enter the practice licence of every clinician with its expiry', 'إدخال إجازة ممارسة المهنة لكل طبيب وممرض مع تاريخ انتهائها', 7, 'high')] },

  school: { en: 'School or university', ar: 'مدرسة أو جامعة', what: 'Teaching departments, registration, examinations and student affairs.', units: [
    u('PRI', 'Principal\'s Office', 'الإدارة العامة', null, [p('Principal', 'المدير'), p('Deputy Principal', 'معاون المدير')]),
    u('ACA', 'Academic Affairs', 'الشؤون العلمية', 'PRI', [p('Head of Department', 'رئيس قسم', 4), p('Teacher', 'مدرّس', 20)]),
    u('REG', 'Registration', 'التسجيل وشؤون الطلبة', 'PRI', [p('Registrar', 'مسؤول التسجيل', 2)]),
    u('EXM', 'Examinations', 'اللجنة الامتحانية', 'PRI', [p('Examinations Officer', 'مسؤول الامتحانات')]),
    u('LIB', 'Library', 'المكتبة', 'PRI', [p('Librarian', 'أمين مكتبة')]),
    u('SVC', 'Student Services', 'خدمات الطلبة', 'PRI', [p('Student Counsellor', 'مرشد طلابي')]),
    ...SUPPORT('PRI'),
  ], policies: [d('procedure', 'Examinations', 'الامتحانات', '# Examinations\n\n1. Question papers are kept by two people, never one.\n2. Marks are entered by the teacher and checked by somebody else.\n3. A mark changes only on a written request, with the reason kept.\n4. Results are announced once, to everybody, at the same time.', '# الامتحانات\n\n1. تُحفظ الأسئلة بعهدة شخصين لا شخص واحد.\n2. يُدخل المدرّس الدرجات ويدققها شخص آخر.\n3. لا تُغيَّر درجة إلا بطلب مكتوب يُحفظ سببه.\n4. تُعلن النتائج مرة واحدة للجميع وفي وقت واحد.')],
  tasks: [t('Enter the academic calendar', 'إدخال التقويم الدراسي', 5, 'high')] },

  bank: { en: 'Bank or finance company', ar: 'مصرف أو شركة مالية', what: 'Branches, credit, risk and compliance as separate lines.', units: [
    u('GM', 'General Management', 'الإدارة العامة', null, [p('General Manager', 'المدير المفوض'), p('Board Secretary', 'أمين سر مجلس الإدارة')]),
    u('BR', 'Branches', 'الفروع', 'GM', [p('Branch Manager', 'مدير فرع', 3), p('Teller', 'أمين صندوق', 6)]),
    u('CRD', 'Credit', 'الائتمان', 'GM', [p('Credit Manager', 'مدير الائتمان'), p('Credit Analyst', 'محلل ائتمان', 2)]),
    u('TRS', 'Treasury and Remittances', 'الخزينة والحوالات', 'GM', [p('Treasury Manager', 'مدير الخزينة'), p('Remittance Officer', 'مسؤول حوالات', 2)]),
    u('RSK', 'Risk Management', 'إدارة المخاطر', 'GM', [p('Risk Manager', 'مدير المخاطر')]),
    u('CMP', 'Compliance and Anti-Money Laundering', 'الامتثال ومكافحة غسل الأموال', 'GM', [p('Compliance Officer', 'مراقب الامتثال'), p('Reporting Officer', 'مسؤول الإبلاغ عن غسل الأموال')]),
    ...SUPPORT('GM'),
  ], policies: [d('policy', 'Knowing the customer', 'اعرف عميلك', '# Knowing the customer\n\n1. No account opens before identity is checked against an original document.\n2. Names are screened against sanctions lists at opening and whenever the lists change.\n3. Whoever sells the product does not clear the alert.\n4. A suspicion is reported to the reporting officer and to nobody else.\n5. Thresholds required by the regulator: [TO CONFIRM].', '# اعرف عميلك\n\n1. لا يُفتح حساب قبل مطابقة الهوية مع وثيقة أصلية.\n2. تُفحص الأسماء على قوائم العقوبات عند الفتح وكلما تغيّرت القوائم.\n3. من يبيع المنتج لا يُغلق التنبيه.\n4. يُبلَّغ مسؤول الإبلاغ بالاشتباه ولا يُبلَّغ به غيره.\n5. الحدود التي تشترطها الجهة الرقابية: [يُستكمل].')],
  tasks: [t('Load the sanctions lists and screen the existing customers', 'تحميل قوائم العقوبات وفحص العملاء الحاليين', 3, 'high')] },

  ngo: { en: 'Charity or NGO', ar: 'منظمة أو جمعية خيرية', what: 'Programmes, grants, field work and volunteers.', units: [
    u('DIR', 'Executive Office', 'الإدارة التنفيذية', null, [p('Executive Director', 'المدير التنفيذي')]),
    u('PRG', 'Programmes', 'البرامج', 'DIR', [p('Programme Manager', 'مدير برامج'), p('Project Officer', 'مسؤول مشروع', 2)]),
    u('GRT', 'Grants and Donors', 'المنح والمانحون', 'DIR', [p('Grants Officer', 'مسؤول المنح')]),
    u('FLD', 'Field Operations', 'العمل الميداني', 'DIR', [p('Field Coordinator', 'منسق ميداني', 2)]),
    u('VOL', 'Volunteers', 'المتطوعون', 'DIR', [p('Volunteer Coordinator', 'منسق المتطوعين')]),
    u('MEL', 'Monitoring and Evaluation', 'المتابعة والتقييم', 'DIR', [p('Monitoring Officer', 'مسؤول المتابعة والتقييم')]),
    ...SUPPORT('DIR'),
  ], policies: [d('policy', 'Protecting the people we serve', 'حماية المستفيدين', '# Protecting the people we serve\n\n1. Nobody is asked for anything in return for help.\n2. A photograph needs consent, and a refusal costs nothing.\n3. Beneficiary lists are seen only by those who distribute.\n4. A complaint may be made to somebody outside the team that caused it.', '# حماية المستفيدين\n\n1. لا يُطلب من أحد شيء مقابل المساعدة.\n2. التصوير بموافقة صاحبه، ورفضه لا يحرمه شيئاً.\n3. لا يطلع على قوائم المستفيدين إلا من يوزّع.\n4. تُقدَّم الشكوى إلى شخص من خارج الفريق المعني بها.')],
  tasks: [t('Enter each grant with its budget and reporting dates', 'إدخال كل منحة مع موازنتها ومواعيد تقاريرها', 5, 'high')] },

  factory: { en: 'Factory', ar: 'مصنع', what: 'Production, quality, maintenance, safety and stores.', units: [
    u('GM', 'Factory Management', 'إدارة المصنع', null, [p('Factory Manager', 'مدير المصنع')]),
    u('PRD', 'Production', 'الإنتاج', 'GM', [p('Production Manager', 'مدير الإنتاج'), p('Line Supervisor', 'مشرف خط', 3), p('Operator', 'عامل تشغيل', 20)]),
    u('QC', 'Quality Control', 'السيطرة النوعية', 'GM', [p('Quality Inspector', 'فاحص جودة', 2)]),
    u('MNT', 'Maintenance', 'الصيانة', 'GM', [p('Maintenance Engineer', 'مهندس صيانة'), p('Technician', 'فني صيانة', 3)]),
    u('HSE', 'Health, Safety and Environment', 'الصحة والسلامة والبيئة', 'GM', [p('Safety Officer', 'مسؤول السلامة')]),
    u('STR', 'Stores and Purchasing', 'المخازن والمشتريات', 'GM', [p('Storekeeper', 'أمين مخزن', 2), p('Purchasing Officer', 'مسؤول مشتريات')]),
    ...SUPPORT('GM'),
  ], policies: [d('instruction', 'Stopping the line', 'إيقاف خط الإنتاج', '# Stopping the line\n\n1. Anybody who sees danger stops the line, and is thanked for it.\n2. The machine is isolated before a hand goes near it.\n3. The safety officer says when it starts again, not the schedule.\n4. The stop and its cause are written down in the same shift.', '# إيقاف خط الإنتاج\n\n1. من يرى خطراً يوقف الخط، ويُشكر على ذلك.\n2. تُعزل الآلة قبل أن تقترب منها يد.\n3. مسؤول السلامة يقرر الاستئناف لا جدول الإنتاج.\n4. يُكتب التوقف وسببه في المناوبة نفسها.')],
  tasks: [t('Enter raw materials with their minimum quantities', 'إدخال المواد الأولية مع حدها الأدنى', 5, 'high'), t('Enter each machine and its maintenance schedule', 'إدخال كل آلة وجدول صيانتها', 7)] },
};
