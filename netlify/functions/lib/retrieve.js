// استرجاع المواد الأكثر صلة بالسؤال/العقد، لإبقاء سياق النموذج صغيرًا وسريعًا ودقيقًا
// رغم اتساع القاعدة إلى كامل النظام. تقييم بتطابق الكلمات بعد التطبيع العربي.
"use strict";

const { ARTICLES, REG } = require("./corpus.js");
const { AMENDED, beforeText, EFFECTIVE, EFFECTIVE_LABEL } = require("./versions.js");

// مرادفات لزيادة تغطية الاسترجاع (تُضاف لكلمات الاستعلام بعد التطبيع)
const SYN = {
  "راتب": ["اجر"], "راتبي": ["اجر"], "اجري": ["اجر"], "مرتب": ["اجر"],
  "فصل": ["انهاء", "فسخ"], "فصلني": ["انهاء"], "طردني": ["انهاء"], "طرد": ["انهاء"],
  "استقاله": ["ترك العمل", "انهاء"], "استقلت": ["استقاله"],
  "منعني": ["منع", "حضر"], "منعه": ["منع"], "عطلني": ["منع"], "اوقفني": ["منع"],
  "حضرت": ["حضر"], "مستعد": ["حضر"],
  "اجازه": ["اجازه سنويه"], "تجربه": ["فتره تجربه"], "اضافي": ["ساعات اضافيه"],
  "مكافاه": ["مكافاه نهايه الخدمه"], "اصابه": ["اصابه عمل"], "وضع": ["ولاده", "امومه"],
};

// تعزيز «المادة الأخص على العامة»: إن حوى الاستعلام مفاهيم مميِّزة لحكمٍ خاص، تُرفَع مادته فوق
// المادة العامة التي قد تغلبها بوزن العنوان. صريح وقابل للتدقيق (على غرار تعزيز رقم المادة).
// match: تُطبَّق القاعدة إن وُجد أيٌّ من any وكلُّ and في نص الاستعلام المطبَّع.
const BOOST = [
  // المقابل/البدل النقدي عن الإجازة غير المستعملة عند ترك العمل → م111 (لا م109 العامة «مدة الإجازة»)
  { no: "111", any: ["نقدي", "نقديا", "مقابل", "مقابلا", "بدل", "رصيد", "لم استخدم", "لم استعمل", "غير مستخدمه", "غير مستعمله", "ترك العمل قبل"], and: ["اجاز"], w: 22 },
];

function norm(s) {
  return (s || "")
    .replace(/[ً-ٰٟـ]/g, "") // حركات + تطويل
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^ء-يa-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(
  "في من على الي الى عن مع هذا هذه هذا التي الذي الذين ان انه او ما لا يا كل عند بين وفق وهو وهي النظام المادة العامل العمل صاحب الطرف الاول الثاني يجب يجوز"
    .split(/\s+/)
    .map(norm)
);

const LAW_IDX = ARTICLES.map((a) => ({ a, txt: " " + norm(a.title + " " + a.text) + " ", title: norm(a.title), reg: false }));
const REG_IDX = (REG || []).map((a) => ({ a, txt: " " + norm(a.title + " " + a.text) + " ", title: norm(a.title), reg: true }));
const IDX = LAW_IDX.concat(REG_IDX);
const label = (a, isReg) => (isReg ? `【اللائحة التنفيذية — المادة (${a.no.replace("ل-", "")})】` : `【المادة ${a.no} — ${a.title}】`);

// كتلة نص المادة. عند temporal=true وكون المادة معدَّلة بـم/44، تُعرض النسختان (قبل/بعد) ليطبّق
// النموذج النسخة السارية وقت الواقعة.
function blockFor(a, reg, temporal) {
  if (!reg && temporal && AMENDED.has(a.no)) {
    const before = beforeText(a.no);
    const beforeLine = before
      ? `◀ النص الساري قبل ${EFFECTIVE}:\n${before}`
      : `◀ النص قبل ${EFFECTIVE}: (غير متوفر هنا — إن كانت الواقعة قبل هذا التاريخ فنبّه المستخدم أن حكم هذه المادة تغيّر، ولا تفترض النص الجديد على واقعة سابقة.)`;
    return `${label(a, reg)} — عُدّلت بموجب م/44 النافذ ${EFFECTIVE_LABEL}:\n${beforeLine}\n▶ النص النافذ من ${EFFECTIVE}:\n${a.text}`;
  }
  return `${label(a, reg)}\n${a.text}`;
}

/**
 * @param {string} query
 * @param {{k?:number, must?:string[], temporal?:boolean}} opts  must = أرقام مواد تُدرَج دائمًا
 * @returns {{text:string, nos:string[]}}
 */
function pick(query, { k = 24, must = [], temporal = false } = {}) {
  const qn = norm(query);
  let qtok = [...new Set(qn.split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w)))];
  for (const w of [...qtok]) if (SYN[w]) for (const s of SYN[w]) qtok.push(...norm(s).split(/\s+/));
  qtok = [...new Set(qtok)];
  const nums = query.match(/\d{1,3}/g) || [];
  const boostFor = (no) => {
    let b = 0;
    for (const r of BOOST) {
      if (String(r.no) !== String(no)) continue;
      const okAny = r.any.some((t) => qn.includes(norm(t)));
      const okAnd = !r.and || r.and.every((t) => qn.includes(norm(t)));
      if (okAny && okAnd) b += r.w;
    }
    return b;
  };
  const scored = IDX.map(({ a, txt, title, reg }) => {
    let s = 0;
    for (const w of qtok) if (txt.includes(" " + w) || txt.includes(w)) s += title.includes(w) ? 3 : 1;
    if (!reg && nums.includes(String(a.no).replace(/\D/g, ""))) s += 25;
    if (!reg) s += boostFor(a.no); // تعزيز المادة الأخص
    if (reg) s = s * 0.85; // ترجيح طفيف للنظام على اللائحة عند التساوي
    return { a, s, reg };
  });
  scored.sort((x, y) => y.s - x.s);

  const chosen = new Map();
  for (const no of must) {
    const f = ARTICLES.find((a) => a.no === no);
    if (f) chosen.set(no, { a: f, reg: false });
  }
  for (const { a, s, reg } of scored) {
    if (chosen.size >= k) break;
    if (s > 0) chosen.set(a.no, { a, reg });
  }
  const arr = [...chosen.values()];
  const text = arr.map(({ a, reg }) => blockFor(a, reg, temporal)).join("\n\n");
  return { text, nos: arr.map(({ a }) => a.no) };
}

// مجموعة أساسية لأحكام علاقة العمل، تُدرج دائمًا في فحص العقود
const CORE = [
  "37", "40", "50", "51", "52", "53", "54", "55", "58", "61", "74", "75", "76", "77", "78",
  "79", "79 مكرر", "80", "81", "83", "84", "85", "86", "87", "88", "90", "92", "93", "94",
  "98", "99", "100", "101", "104", "107", "108", "109", "110", "111",
];

module.exports = { pick, CORE };
