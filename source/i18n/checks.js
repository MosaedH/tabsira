/* تبصرة — فحوص نتيجة الفحص (منطق خالص، بلا DOM ولا React).
 *
 * يُحمَّل قبل طبقة اللغتين، وتستخدمه هي، وتستخدمه صفحة الاختبار selftest.html.
 * ثلاث وظائف:
 *   particulars(text)      فحص بيانات المادة (٥٢) الإلزامية على نص العقد.
 *   articleCheck(finding)  هل الملاحظة مبنية على إحالة إلى مادة غير موجودة؟
 *   refineScan(data,text)  تدقيق نتيجة الفحص كاملة: حذف الباطل، إضافة الناقص، إعادة الاحتساب.
 *
 * المرجع الوحيد للحقيقة هو قائمة مواد النظام في data.json (articles)، فلا تُقبل
 * ملاحظة تنفي وجود مادة إلا إذا كانت المادة غير موجودة فعلًا.
 */
(function (root) {
  "use strict";
  var ARTICLES = new Set(), DICT = new Map();
  function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function init(cfg) {
    cfg = cfg || {};
    ARTICLES = new Set((cfg.articles || []).map(String));
    DICT = new Map(Object.entries(cfg.dict || {}));
  }

var P = [
  {
    id: "p-employer", clause: "اسم صاحب العمل", articleNo: "52",
    test: /(صاحب العمل|الطرف الأول)\s*[:：]|(شركة|مؤسسة|منشأة|مكتب|مركز|مصنع|مستشفى|مدرسة|جامعة|مطعم|متجر|محل|مجموعة|هيئة|جمعية)\s+\S/,
    testEn: /\b(employer|first party)\b[^\n]{0,15}[:：]|\b(company|co\.|corporation|establishment|est\.|llc|ltd|inc|group|hospital|school|university|restaurant|store|shop|factory|firm)\b\s*\S/i,
    excerpt: "لم يرد في العقد اسم صاحب العمل.",
    explanation: "المادة (٥٢) تعدّ اسم صاحب العمل ومكانه من البيانات الأساسية التي يجب أن يتضمنها العقد. وغياب الاسم يترك تحديد المدين بالالتزامات العمالية موضع نزاع عند التصفية أو الشكوى.",
    recommendation: "أثبت اسم صاحب العمل كاملًا كما في السجل التجاري، ومكانه.",
    suggested: "الطرف الأول (صاحب العمل): (اسم الشركة كما في السجل التجاري)، سجل تجاري رقم (................)، ومقرها (................)."
  },
  {
    id: "p-worker", clause: "اسم العامل", articleNo: "52",
    test: /(العامل|الطرف الثاني)\s*[:：]|الطرف الثاني/,
    testEn: /\b(employee|worker|second party)\b[^\n]{0,15}[:：]|\bsecond party\b/i,
    excerpt: "لم يرد في العقد اسم العامل.",
    explanation: "المادة (٥٢) توجب بيان اسم العامل وجنسيته وما يلزم لإثبات شخصيته. وغياب الاسم يضعف إثبات العلاقة العمالية عند النزاع.",
    recommendation: "أثبت اسم العامل كاملًا مع رقم هويته أو إقامته.",
    suggested: "الطرف الثاني (العامل): (الاسم الرباعي)، الجنسية (................)، رقم الهوية/الإقامة (................)."
  },
  {
    id: "p-job", clause: "المسمى الوظيفي", articleNo: "52",
    test: /(وظيفة|بمسمى|مسمى وظيفي|مهنة|الوظيفة|يعمل ب|يعمل لدى)/,
    testEn: /\b(position|job title|designation|occupation|profession|employed as|works? as|role)\b/i,
    excerpt: "لم يحدد العقد المسمى الوظيفي أو نوع العمل.",
    explanation: "المادة (٥٢) توجب بيان نوع العمل، والمادة (٦٠) تمنع تكليف العامل بعمل يختلف جوهريًا عن العمل المتفق عليه. وغياب المسمى يوسّع ما يجوز تكليف العامل به.",
    recommendation: "حدد المسمى الوظيفي ووصفًا موجزًا للمهام.",
    suggested: "يعمل الطرف الثاني بوظيفة (................)، ويؤدي المهام الآتية: (................)."
  },
  {
    id: "p-id", clause: "الجنسية ورقم الهوية", articleNo: "52",
    test: /(رقم الهوية|الهوية الوطنية|رقم الإقامة|السجل المدني|هوية تجريبية|رمز الهوية)/,
    testEn: /\b(national id|id (no|number)|iqama|identity (no|number|card)|passport|civil registry|resident id)\b/i,
    test2: /(الجنسية\s*[:：]?\s*\S|سعودي|سعودية|مصري|يمني|سوري|لبناني|هندي|باكستاني|فلبيني|سوداني|أردني|فلسطيني|تونسي|مغربي|جزائري|بنغلاديشي|سريلانكي|نيبالي|إثيوبي|أوغندي|تشادي|ميانماري)/,
    test2En: /\b(nationality\s*[:：]?\s*\S|saudi|egyptian|yemeni|syrian|lebanese|indian|pakistani|filipino|sudanese|jordanian|palestinian|tunisian|moroccan|algerian|bangladeshi|sri lankan|nepali|ethiopian|ugandan|chadian|british|american)\b/i,
    excerpt: "لم يرد في العقد بيان جنسية العامل أو رقم هويته.",
    explanation: "المادة (٥٢) توجب بيان الجنسية وما يلزم لإثبات الشخصية، والبيان يحدد أيضًا نوع العقد الواجب لغير السعودي وفق المادة (٣٧).",
    recommendation: "أضف الجنسية ورقم الهوية أو الإقامة.",
    suggested: "الجنسية: (................)، رقم الهوية الوطنية/الإقامة: (................)."
  },
  {
    id: "p-address", clause: "عنوان إقامة العامل", articleNo: "52",
    test: /(عنوان الإقامة|مكان الإقامة|محل الإقامة|العنوان|يسكن)/,
    testEn: /\b(address|residence|residing|resides|lives in)\b/i,
    excerpt: "لم يرد في العقد عنوان إقامة العامل.",
    explanation: "المادة (٥٢) توجب بيان عنوان إقامة العامل، وهو موضع الإشعارات والتبليغات النظامية.",
    recommendation: "أضف عنوان الإقامة الحالي.",
    suggested: "عنوان إقامة العامل: (................)."
  },
  {
    id: "p-wage", clause: "الأجر", articleNo: "52",
    test: /(الأجر|الراتب|أجر|راتب)[^\n]{0,20}[\d٠-٩]|ريال/,
    testEn: /\b(wage|salary|pay|remuneration)\b[^\n]{0,25}\d|\b(sar|riyals?)\b/i,
    excerpt: "لم يرد في العقد بيان الأجر المتفق عليه.",
    explanation: "المادة (٥٢) توجب بيان الأجر المتفق عليه بما في ذلك المزايا والبدلات، والمادة (٩٠) تحدد مواعيد دفعه.",
    recommendation: "أثبت الأجر الأساسي والبدلات وموعد الصرف.",
    suggested: "الأجر الأساسي (................) ريال، وبدل السكن (................)، وبدل النقل (................)، ويُصرف في (................) من كل شهر."
  },
  {
    id: "p-workplace", clause: "مكان العمل", articleNo: "52",
    test: /(مكان العمل|مقر العمل|موقع العمل|مقر المنشأة|مكان أداء العمل|بمدينة|في مقر)/,
    testEn: /\b(place of work|workplace|work location|work site|premises|office in|based in|located in)\b|\b(at|in) (the )?[\w' ]{0,30}\b(office|branch|headquarters|site)\b/i,
    excerpt: "لم يحدد العقد مكان أداء العمل.",
    explanation: "المادة (٥٢) تعدّ مكان العمل من البيانات الأساسية، والمادة (٥٨) تمنع النقل الذي يلحق بالعامل ضررًا جسيمًا بلا سبب مشروع.",
    recommendation: "حدد مكان العمل صراحة، وأضف ضابطًا لأي نقل لاحق.",
    suggested: "يؤدي العامل عمله في (................)، ولا يجوز نقله إلى مكان آخر يلحق به ضررًا جسيمًا بلا سبب مشروع، وفق المادة (٥٨)."
  },
  {
    id: "p-start", clause: "تاريخ الالتحاق بالعمل", articleNo: "52",
    test: /\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|[٠-٩]{4}|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|تاريخ المباشرة|تاريخ الالتحاق/,
    testEn: /\b(january|february|march|april|may|june|july|august|september|october|november|december|start date|starting|commencement|joining date|date of joining)\b/i,
    excerpt: "لم يحدد العقد تاريخ مباشرة العامل.",
    explanation: "المادة (٥٢) توجب بيان تاريخ الالتحاق، وهو أساس حساب مدة الخدمة ومكافأة نهاية الخدمة (المادة ٨٤).",
    recommendation: "أثبت تاريخ المباشرة بالهجري والميلادي.",
    suggested: "يبدأ العمل بتاريخ (..../..../....هـ الموافق ..../..../....م)، وتُحسب منه مدة الخدمة."
  },
  {
    id: "p-obligations", clause: "حقوق والتزامات الطرفين", articleNo: "52",
    test: /(التزامات|واجبات|حقوق|يلتزم|تلتزم)/,
    testEn: /\b(obligations?|duties|rights|undertakes?|shall)\b/i,
    excerpt: "لم يرد في العقد بيان حقوق والتزامات الطرفين.",
    explanation: "المادة (٥٢) توجب بيان حقوق كل طرف والتزاماته الأساسية، وغيابها يترك أداء العقد للعرف والنزاع.",
    recommendation: "أضف بندًا للالتزامات الأساسية لكل طرف.",
    suggested: "يلتزم العامل بأداء العمل والمحافظة على أسرار المنشأة وممتلكاتها، ويلتزم صاحب العمل بسداد الأجر وتوفير بيئة عمل آمنة والتسجيل في التأمينات الاجتماعية."
  }
];

function particulars(text) {
  var out = [];
  for (var i = 0; i < P.length; i++) {
    /* كل بيان يُقبل بصياغته العربية أو الإنجليزية، فالعقد الإنجليزي يُفحص بالمعيار نفسه */
    var p = P[i], ok = p.test.test(text) || (p.testEn ? p.testEn.test(text) : false);
    if (ok && p.test2) ok = p.test2.test(text) || (p.test2En ? p.test2En.test(text) : false);
    if (ok) continue;
    out.push({
      id: p.id, clause: p.clause, excerpt: p.excerpt, classification: "missing",
      explanation: p.explanation, articleNo: p.articleNo,
      recommendation: p.recommendation, suggested: p.suggested
    });
  }
  return out;
}

/* "drop" ملاحظة باطلة، "missing" إحالة إلى مادة غير موجودة فعلًا، "keep" سليمة */
function articleCheck(f) {
  var s = (f.clause || "") + " " + (f.explanation || "");
  if (!/مواد غير موجودة|غير متاحة|غير متوفرة|النصوص المرجعية|غير مدرجة|خارج النصوص|المواد المرفقة|المرجعية المتاحة|مواد غير مذكورة/.test(s)) return "keep";
  var nums = (String(f.clause || "") + " " + String(f.excerpt || "")).match(/\d+/g) || [];
  if (!nums.length) return "drop";
  return nums.every(function (n) { return ARTICLES.has(n); }) ? "drop" : "missing";
}

function refineScan(data, text) {
  if (!data || !Array.isArray(data.findings)) return data;
  var kept = [], seen = {};
  data.findings.forEach(function (f) {
    if (!f || typeof f !== "object") return;
    var verdict = articleCheck(f);
    if (verdict === "drop") return;
    if (verdict === "missing") f.classification = "missing";
    var k = norm(String(f.clause || ""));
    if (seen[k]) return;
    seen[k] = 1;
    kept.push(f);
  });
  if (text) {
    particulars(text).forEach(function (f) {
      var k = norm(f.clause), en = DICT.get(f.clause);
      if (seen[k] || (en && seen[norm(en)])) return;
      seen[k] = 1;
      kept.push(f);
    });
  }
  data.findings = kept;
  var c = { violation: 0, missing: 0, compliant: 0, opportunity: 0 };
  kept.forEach(function (f) { if (c[f.classification] != null) c[f.classification] += 1; });
  data.counts = c;
  data.score = Math.max(0, Math.min(100, 100 - 22 * c.violation - 6 * c.missing));
  return data;
}


  root.TabsiraChecks = {
    init: init,
    particulars: particulars,
    articleCheck: articleCheck,
    refineScan: refineScan
  };
})(window);
