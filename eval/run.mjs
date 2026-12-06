// مُشغّل تقييم تبصرة — ينادي الدوال الحيّة ويقيس الدقة.
// الاستخدام:  node eval/run.mjs            (ضد الموقع الحيّ)
//            BASE=http://localhost:8888 node eval/run.mjs   (ضد netlify dev محليًا)
// يتمهّل بين النداءات ليبقى تحت حدّ المعدّل (12/دقيقة).
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE || "https://tabsira.netlify.app";
const PREFIX = BASE.includes("netlify") ? "/.netlify/functions" : "/api";
const DELAY = Number(process.env.DELAY || 6000);
const here = path.dirname(new URL(import.meta.url).pathname);
const data = JSON.parse(fs.readFileSync(path.join(here, "cases.json"), "utf-8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(fn, body) {
  const r = await fetch(`${BASE}${PREFIX}/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let j = null;
  try { j = await r.json(); } catch { j = { error: "non-json" }; }
  return { status: r.status, body: j };
}
const uniq = (a) => [...new Set(a)];

async function runScan() {
  console.log("\n==================== فحص العقود (مسار Claude) ====================");
  let recallHit = 0, recallTot = 0, falsePos = 0, cleanOk = 0, cleanTot = 0, errors = 0;
  const rows = [];
  for (const c of data.scan) {
    const { status, body } = await post("scan", { text: c.text });
    if (status !== 200 || !Array.isArray(body.findings)) {
      errors++; rows.push([c.id, `ERR ${status} ${body.error || ""}`.slice(0, 40)]);
      await sleep(DELAY); continue;
    }
    const det = uniq(body.findings.filter((f) => f.classification === "violation").map((f) => String(f.articleNo)));
    const exp = c.expect_violations;
    const found = exp.filter((a) => det.includes(a));
    recallHit += found.length; recallTot += exp.length;
    const missing = exp.filter((a) => !det.includes(a));
    const extra = det.filter((a) => !exp.includes(a));
    if (c.clean) { cleanTot++; if (det.length === 0) cleanOk++; else falsePos += det.length; }
    const ok = missing.length === 0 && (!c.clean || det.length === 0);
    rows.push([c.id, `${ok ? "✅" : "❌"} [${body.contractTypeLabel || "?"}] det=[${det}] exp=[${exp}]` +
      (missing.length ? ` ناقص=[${missing}]` : "") + (extra.length && !c.clean ? ` زائد=[${extra}]` : "") +
      (c.clean && det.length ? ` إنذار خاطئ=[${det}]` : "")]);
    await sleep(DELAY);
  }
  rows.forEach((r) => console.log(`  ${r[0].padEnd(30)} ${r[1]}`));
  console.log(`\n  نسبة كشف المخالفات المستهدفة: ${recallHit}/${recallTot} = ${(100 * recallHit / (recallTot || 1)).toFixed(0)}%`);
  console.log(`  العقود السليمة بلا إنذار خاطئ: ${cleanOk}/${cleanTot}` + (falsePos ? `  (إنذارات خاطئة: ${falsePos})` : ""));
  if (errors) console.log(`  أخطاء نداء: ${errors}`);
  return { recallHit, recallTot, cleanOk, cleanTot, falsePos, errors };
}

async function runAssistant() {
  console.log("\n==================== المساعد العمالي ====================");
  let cite = 0, citeTot = 0, oos = 0, oosTot = 0, ni = 0, niTot = 0, errors = 0;
  for (const c of data.assistant) {
    const { status, body } = await post("assistant", { question: c.question });
    const isNeed = !!(body && body.status === "need_info");
    if (status !== 200 || (!body.short && !body.error && !isNeed)) { errors++; console.log(`  ${c.id.padEnd(22)} ERR ${status}`); await sleep(DELAY); continue; }
    const arts = (body.articles || []).map(String);
    if (c.expect_need_info) {
      niTot++;
      const ok = isNeed && Array.isArray(body.questions) && body.questions.length > 0;
      if (ok) ni++;
      console.log(`  ${c.id.padEnd(22)} ${ok ? "✅" : "❌"} need_info q=${(body.questions || []).length} clarify="${(body.clarify || "").slice(0, 40)}"`);
    } else if (c.expect_out_of_scope) {
      oosTot++;
      const ok = /خارج نطاق/.test(body.short || "") && arts.length === 0;
      if (ok) oos++;
      console.log(`  ${c.id.padEnd(22)} ${ok ? "✅" : "❌"} short="${(body.short || "").slice(0, 45)}" arts=[${arts}]`);
    } else {
      citeTot++;
      const ok = !isNeed && c.expect_articles.some((a) => arts.includes(a));
      if (ok) cite++;
      console.log(`  ${c.id.padEnd(22)} ${ok ? "✅" : "❌"} ${isNeed ? "(سأل بدل أن يجيب) " : ""}arts=[${arts}] exp=[${c.expect_articles}]`);
    }
    await sleep(DELAY);
  }
  console.log(`\n  دقة الاستشهاد (داخل النطاق): ${cite}/${citeTot}`);
  console.log(`  السؤال عند النقص (need_info): ${ni}/${niTot}`);
  console.log(`  حارس خارج النطاق: ${oos}/${oosTot}`);
  if (errors) console.log(`  أخطاء نداء: ${errors}`);
  return { cite, citeTot, oos, oosTot, ni, niTot, errors };
}

console.log(`تقييم تبصرة ضد: ${BASE}  (مهلة ${DELAY}ms بين النداءات)`);
const s = await runScan();
const a = await runAssistant();
console.log("\n==================== الخلاصة ====================");
console.log(`الفاحص: كشف ${s.recallHit}/${s.recallTot} مخالفة مستهدفة، سليمة نظيفة ${s.cleanOk}/${s.cleanTot}، إنذارات خاطئة ${s.falsePos}`);
console.log(`المساعد: استشهاد ${a.cite}/${a.citeTot}، خارج النطاق ${a.oos}/${a.oosTot}`);
