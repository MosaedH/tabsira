// لغة الرد: تُحدَّد من رسالة المستخدم نفسها (إن كتب بالإنجليزي يُرد بالإنجليزي)، ولغة الواجهة uiLang للحسم فقط.
"use strict";

function detectLang(text, uiLang) {
  const s = String(text || "");
  const ar = (s.match(/[؀-ۿ]/g) || []).length;
  const en = (s.match(/[A-Za-z]/g) || []).length;
  if (en >= 3 && en > ar * 2) return "en";
  if (ar >= 3) return "ar";
  return uiLang === "en" ? "en" : "ar";
}

// الاسترجاع عربي الكلمات؛ نضيف مرادفات عربية للمصطلحات الإنجليزية الشائعة حتى تُسترجع المواد الصحيحة.
const HINTS = [
  [/overtime|extra hours|additional hours/i, "العمل الإضافي ساعات العمل الإضافية أجر إضافي"],
  [/notice/i, "مهلة الإشعار إشعار كتابي"],
  [/resign|quit/i, "الاستقالة طلب الاستقالة"],
  [/end[- ]of[- ]service|gratuity|eosb|severance/i, "مكافأة نهاية الخدمة"],
  [/probation/i, "فترة التجربة"],
  [/annual leave|vacation|holiday|time off/i, "الإجازة السنوية إجازة"],
  [/sick/i, "الإجازة المرضية"],
  [/maternity|pregnan|birth/i, "إجازة الوضع المرأة العاملة"],
  [/salary|wage|pay\b|paid|payment/i, "الأجر الراتب صرف الأجر"],
  [/deduct|fine|penalt/i, "الحسم من الأجر غرامة جزاء"],
  [/late|delay/i, "تأخر"],
  [/terminat|fired|dismiss|laid off|let go/i, "إنهاء العقد فسخ العقد تعويض"],
  [/compensat/i, "التعويض"],
  [/fixed[- ]term|limited/i, "العقد محدد المدة"],
  [/open[- ]ended|unlimited|indefinite|permanent/i, "العقد غير محدد المدة"],
  [/contract/i, "عقد العمل"],
  [/working hours|hours a day|hours per|work hours|shift/i, "ساعات العمل"],
  [/ramadan/i, "رمضان ساعات العمل"],
  [/weekly rest|day off|friday|weekend/i, "الراحة الأسبوعية يوم الجمعة"],
  [/non[- ]?compet/i, "عدم المنافسة"],
  [/iqama|residency|work permit|recruit|visa|exit/i, "رسوم الإقامة رخصة العمل الاستقدام"],
  [/non[- ]?saudi|expat|foreign/i, "غير السعودي"],
  [/housing|accommodation/i, "السكن بدل السكن"],
  [/transport/i, "المواصلات"],
  [/injur|accident/i, "إصابة العمل"],
  [/hajj/i, "الحج"],
  [/transfer|relocat/i, "نقل العامل"],
  [/minor|juvenile|under 18|child/i, "الأحداث"],
  [/women|female/i, "المرأة العاملة"],
  [/settle|release|waiv/i, "المخالصة الإبراء تصفية الحقوق"],
  [/certificate|experience letter/i, "شهادة خدمة"],
];

function arabicHints(text) {
  const s = String(text || "");
  return HINTS.filter(([re]) => re.test(s)).map(([, ar]) => ar).join(" ");
}

const EN_NOTE_ASSISTANT =
  "Language: the user wrote in English. Write every field (issue, rule, explain, short, clarify, questions, steps) in clear, plain English. " +
  "Keep quotes[].text copied verbatim in Arabic from the article text (do not translate quotes). Refer to articles as \"Article (N)\".\n\n";

const EN_NOTE_SCAN =
  "\nLanguage: the reader uses the English interface. Write clause, explanation, recommendation, documentKind and documentReason in clear English. " +
  "Keep excerpt copied verbatim from the contract, and keep suggested in the contract's own language (Arabic), since it is wording to paste into the contract.";

module.exports = { detectLang, arabicHints, EN_NOTE_ASSISTANT, EN_NOTE_SCAN };
