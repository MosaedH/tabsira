// استرجاع المواد الأكثر صلة بالسؤال/العقد، لإبقاء سياق النموذج صغيرًا وسريعًا ودقيقًا
// رغم اتساع القاعدة إلى كامل النظام. تقييم بتطابق الكلمات بعد التطبيع العربي.
"use strict";

const { ARTICLES, REG } = require("./corpus.js");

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

/**
 * @param {string} query
 * @param {{k?:number, must?:string[]}} opts  must = أرقام مواد تُدرَج دائمًا
 * @returns {{text:string, nos:string[]}}
 */
function pick(query, { k = 24, must = [] } = {}) {
  const qn = norm(query);
  const qtok = [...new Set(qn.split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w)))];
  const nums = query.match(/\d{1,3}/g) || [];
  const scored = IDX.map(({ a, txt, title, reg }) => {
    let s = 0;
    for (const w of qtok) if (txt.includes(" " + w) || txt.includes(w)) s += title.includes(w) ? 3 : 1;
    if (!reg && nums.includes(String(a.no).replace(/\D/g, ""))) s += 25;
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
  const text = arr.map(({ a, reg }) => `${label(a, reg)}\n${a.text}`).join("\n\n");
  return { text, nos: arr.map(({ a }) => a.no) };
}

// مجموعة أساسية لأحكام علاقة العمل، تُدرج دائمًا في فحص العقود
const CORE = [
  "37", "40", "50", "51", "52", "53", "54", "55", "58", "61", "74", "75", "76", "77", "78",
  "79", "79 مكرر", "80", "81", "83", "84", "85", "86", "87", "88", "90", "92", "93", "94",
  "98", "99", "100", "101", "104", "107", "108", "109", "110", "111",
];

module.exports = { pick, CORE };
