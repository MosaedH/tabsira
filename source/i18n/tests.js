/* تبصرة — مجموعة اختبارات الانحدار لتدقيق نتيجة الفحص.
 *
 * كل حالة: نص عقد + نتيجة محلل مفترضة (كما تصل من الخادم) + ما يجب أن تؤول إليه.
 * تُشغَّل في selftest.html عند كل تعديل على checks.js أو data.json.
 * الحالة التي تفشل تعني أن تعديلًا أعاد خطأً سبق إصلاحه.
 */
window.TABSIRA_TESTS = [
  {
    name: "عقد إنجليزي ناقص صاحب العمل والمسمى الوظيفي",
    text: "EMPLOYMENT CONTRACT\n" +
      "Employee: John Smith, Nationality: British, Iqama TEST-12, address: Riyadh.\n" +
      "1. Place of work: Riyadh.\n" +
      "2. Start date: 1 December 2026.\n" +
      "3. Salary: SAR 9,000 per month.\n" +
      "4. The Employee shall perform his duties.",
    ai: [],
    expect: {
      clauses: ["اسم صاحب العمل", "المسمى الوظيفي"],
      absent: ["اسم العامل", "الأجر", "مكان العمل", "تاريخ الالتحاق بالعمل"],
      counts: { violation: 0, missing: 2, compliant: 0, opportunity: 0 }
    }
  },
  {
    name: "عقد إنجليزي كامل البيانات: لا ملاحظات نقص",
    text: "EMPLOYMENT CONTRACT\n" +
      "First Party (Employer): Horizon Systems Co., Riyadh, CR TEST-11.\n" +
      "Second Party (Employee): John Smith, Nationality: British, Iqama TEST-11, residing in Riyadh.\n" +
      "1. Position: Project Coordinator at the company's Riyadh office.\n" +
      "2. Term: open-ended, starting 1 December 2026.\n" +
      "3. Wage: SAR 9,000 basic + SAR 2,000 housing allowance per month.\n" +
      "4. The Employee shall perform his duties and keep work information confidential.",
    ai: [],
    expect: { clauses: [], counts: { violation: 0, missing: 0, compliant: 0, opportunity: 0 } }
  },
  {
    name: "عقد كامل البيانات: لا ملاحظات نقص",
    text: "عقد عمل غير محدد المدة\n" +
      "الطرف الأول: شركة أفق النظم (منشأة افتراضية)، مقرها الرياض، سجل تجاري تجريبي رقم TEST-05.\n" +
      "الطرف الثاني: عبدالله سالم، الجنسية: سعودي، هوية تجريبية رقم EMP-05، عنوان الإقامة: الرياض.\n" +
      "البند ١ | الوظيفة ومكان العمل: يعمل الطرف الثاني بوظيفة منسق إداري في مقر المنشأة بمدينة الرياض.\n" +
      "البند ٢ | مدة العقد: عقد غير محدد المدة، يبدأ العمل بتاريخ ١ ديسمبر ٢٠٢٦م.\n" +
      "البند ٣ | الأجر: ٦٠٠٠ ريال أساسي + ١٥٠٠ ريال بدل سكن.\n" +
      "البند ١١ | التزامات الطرفين: يلتزم العامل بأداء مهامه والمحافظة على أسرار العمل.",
    ai: [],
    expect: { clauses: [], counts: { violation: 0, missing: 0, compliant: 0, opportunity: 0 } }
  },
  {
    name: "نقص اسم صاحب العمل والمسمى الوظيفي (الملاحظة الثانية)",
    text: "عقد عمل\nاتفق الطرفان على ما يلي:\n" +
      "البند 1: يخضع العامل لفترة تجربة مدتها 90 يوماً.\n" +
      "البند 2: ساعات العمل 8 ساعات يومياً.\n" +
      "البند 3: الأجر 5000 ريال شهرياً.\n" +
      "البند 4: يلتزم العامل بالمحافظة على أسرار العمل.",
    ai: [],
    expect: {
      clauses: ["اسم صاحب العمل", "المسمى الوظيفي"],
      absent: ["الأجر", "حقوق والتزامات الطرفين"],
      counts: { violation: 0, missing: 7, compliant: 0, opportunity: 0 }
    }
  },
  {
    name: "إحالة إلى مواد موجودة: تُحذف الملاحظة (الملاحظة الأولى)",
    text: "عقد عمل\nالطرف الأول: شركة أ\nالطرف الثاني: ب\nيعمل بوظيفة محاسب\n" +
      "الجنسية: سعودي، رقم الهوية 123\nعنوان الإقامة: الرياض\nالأجر 5000 ريال\n" +
      "مكان العمل: الرياض\nيبدأ العمل بتاريخ 2026/01/01\nيلتزم العامل بالعمل\n" +
      "وإجازات المناسبات وفق المادة (113) والإجازات المرضية وفق المادة (117) والغرامات وفق المادتين (66) و(71).",
    ai: [{
      clause: "الإشارة إلى مواد غير موجودة في نظام العمل المرفق (113، 117، 66، 71)",
      excerpt: "وفق المادة (113) و(117)",
      classification: "opportunity",
      explanation: "الإشارة إلى مواد غير متاحة ضمن النصوص المرجعية هنا تستدعي التحقق.",
      articleNo: "52", recommendation: "تحقق من الترقيم."
    }],
    expect: { clauses: [], counts: { violation: 0, missing: 0, compliant: 0, opportunity: 0 } }
  },
  {
    name: "إحالة إلى مادة غير موجودة فعلًا: تبقى وتُعاد تصنيفها ناقصة",
    text: "عقد عمل\nالطرف الأول: شركة أ\nالطرف الثاني: ب\nيعمل بوظيفة محاسب\n" +
      "الجنسية: سعودي، رقم الهوية 123\nعنوان الإقامة: الرياض\nالأجر 5000 ريال\n" +
      "مكان العمل: الرياض\nيبدأ العمل بتاريخ 2026/01/01\nيلتزم العامل بالعمل\n" +
      "ويستند إلى المادة (250).",
    ai: [{
      clause: "الإشارة إلى مواد غير موجودة في نظام العمل المرفق (250)",
      excerpt: "المادة (250)", classification: "opportunity",
      explanation: "مواد غير متاحة ضمن النصوص المرجعية.", articleNo: "52", recommendation: "x"
    }],
    expect: {
      clauses: ["الإشارة إلى مواد غير موجودة في نظام العمل المرفق (250)"],
      classification: { "الإشارة إلى مواد غير موجودة في نظام العمل المرفق (250)": "missing" },
      counts: { violation: 0, missing: 1, compliant: 0, opportunity: 0 }
    }
  },
  {
    name: "صاحب عمل فرد: لا يُعد ناقصًا",
    text: "عقد عمل\nصاحب العمل: محمد بن علي السالم\nالعامل: أحمد بن سعد\n" +
      "يعمل بوظيفة سائق\nالجنسية: سعودي، رقم الهوية 1234567890\nعنوان الإقامة: جدة\n" +
      "الأجر 4000 ريال\nمكان العمل: جدة\nيبدأ العمل بتاريخ 2026/02/01\nيلتزم العامل بالعمل.",
    ai: [],
    expect: { clauses: [], counts: { violation: 0, missing: 0, compliant: 0, opportunity: 0 } }
  },
  {
    name: "تاريخ هجري وأجر بالأرقام العربية: لا يُعدان ناقصين",
    text: "عقد عمل\nالطرف الأول: مؤسسة النخبة\nالطرف الثاني: سعد، الجنسية: سعودي، رقم الهوية ١٢٣٤\n" +
      "عنوان الإقامة: الرياض\nيعمل بوظيفة أمين مستودع\nالأجر ٤٥٠٠ ريال\nمكان العمل: الرياض\n" +
      "يبدأ العمل في ١٤٤٧/٠٧/٠١هـ\nيلتزم العامل بالعمل.",
    ai: [],
    expect: { clauses: [], counts: { violation: 0, missing: 0, compliant: 0, opportunity: 0 } }
  },
  {
    name: "عقد بلا أجور ولا مكان عمل",
    text: "عقد عمل\nالطرف الأول: شركة أ\nالطرف الثاني: ب، الجنسية: سعودي، رقم الهوية 123\n" +
      "عنوان الإقامة: الرياض\nيعمل بوظيفة محاسب\nيبدأ العمل بتاريخ 2026/01/01\nيلتزم العامل بالعمل.",
    ai: [],
    expect: {
      clauses: ["الأجر", "مكان العمل"],
      absent: ["اسم صاحب العمل", "المسمى الوظيفي"],
      counts: { violation: 0, missing: 2, compliant: 0, opportunity: 0 }
    }
  },
  {
    name: "ملاحظة «مواد غير متاحة» بلا أرقام: تُحذف",
    text: "عقد عمل\nالطرف الأول: شركة أ\nالطرف الثاني: ب\nيعمل بوظيفة محاسب\n" +
      "الجنسية: سعودي، رقم الهوية 123\nعنوان الإقامة: الرياض\nالأجر 5000 ريال\n" +
      "مكان العمل: الرياض\nيبدأ العمل بتاريخ 2026/01/01\nيلتزم العامل بالعمل.",
    ai: [{
      clause: "الإشارة إلى مواد غير متاحة", excerpt: "", classification: "opportunity",
      explanation: "مواد غير متاحة ضمن النصوص المرجعية.", articleNo: "52", recommendation: "x"
    }],
    expect: { clauses: [], counts: { violation: 0, missing: 0, compliant: 0, opportunity: 0 } }
  },
  {
    name: "لا تكرار: المحلل ذكر البند والفحص أضافه",
    text: "عقد عمل\nالطرف الأول: شركة أ\nالطرف الثاني: ب\nيعمل بوظيفة محاسب\n" +
      "الجنسية: سعودي، رقم الهوية 123\nعنوان الإقامة: الرياض\nالأجر 5000 ريال\n" +
      "مكان العمل: الرياض\nيبدأ العمل بتاريخ 2026/01/01\nيلتزم العامل بالعمل.",
    ai: [{
      clause: "اسم صاحب العمل", excerpt: "الطرف الأول: شركة أ", classification: "compliant",
      explanation: "الاسم مذكور.", articleNo: "52", recommendation: "لا حاجة"
    }],
    expect: {
      clauses: ["اسم صاحب العمل"],
      counts: { violation: 0, missing: 0, compliant: 1, opportunity: 0 }
    }
  },
  {
    name: "إعادة احتساب المؤشر بعد الحذف والإضافة",
    text: "عقد عمل\nاتفق الطرفان:\nالبند 1: الأجر 5000 ريال.\nالبند 2: يلتزم العامل بالعمل.",
    ai: [
      { clause: "ساعات العمل", excerpt: "8 ساعات", classification: "violation", explanation: "x", articleNo: "98", recommendation: "y" },
      { clause: "الإشارة إلى مواد غير موجودة (113)", excerpt: "", classification: "opportunity", explanation: "مواد غير متاحة.", articleNo: "52", recommendation: "z" }
    ],
    expect: {
      clauses: ["ساعات العمل", "اسم صاحب العمل", "اسم العامل", "المسمى الوظيفي"],
      absent: ["الإشارة إلى مواد غير موجودة (113)"],
      counts: { violation: 1, missing: 7, compliant: 0, opportunity: 0 }
    }
  }
];
