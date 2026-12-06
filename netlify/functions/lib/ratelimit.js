// حدّ معدّل بسيط داخل الذاكرة لحماية رصيد الـAPI من الإساءة/الحلقات.
// ملاحظة: الحدّ لكل نسخة دالة (instance)؛ يوقف الإساءة الشائعة من عميل واحد، لكنه ليس
// حدًّا صارمًا موزّعًا. للحدّ الصلب العابر للنسخ يُستخدم Netlify Blobs لاحقًا (مقترح).
"use strict";

const WINDOW_MS = 60 * 1000;
const PER_IP_MAX = 30;   // أقصى طلبات لكل IP في الدقيقة (رُفِع من 12: جلسات التحكيم/الاختبار قد تشترك في IP واحد خلف NAT)
const DAILY_MAX = 1500;  // سقف يومي تقريبي لكل نسخة دالة

const ipHits = new Map(); // ip -> [timestamps]
let day = new Date().toISOString().slice(0, 10);
let dayCount = 0;

function clientIp(event) {
  const h = event.headers || {};
  return (
    h["x-nf-client-connection-ip"] ||
    (h["x-forwarded-for"] || "").split(",")[0] ||
    "unknown"
  ).trim();
}

/** @returns {{ok:true}|{ok:false,status:number,reason:string,retryAfter?:number}} */
function check(event) {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCount = 0; }
  if (dayCount >= DAILY_MAX)
    return { ok: false, status: 429, reason: "تم بلوغ الحد اليومي للطلبات على الخدمة. جرّب لاحقًا." };

  const ip = clientIp(event);
  const arr = (ipHits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= PER_IP_MAX)
    return { ok: false, status: 429, reason: "طلبات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.", retryAfter: 60 };

  arr.push(now);
  ipHits.set(ip, arr);
  if (ipHits.size > 5000) ipHits.clear(); // تنظيف وقائي
  dayCount++;
  return { ok: true };
}

module.exports = { check };
