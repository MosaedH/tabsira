// فاحص عقود تبصرة — وسيط Claude مؤرَّض على نصوص نظام العمل، لتدقيق عقد عمل كامل.
// المفتاح يبقى سرًّا على خادم Netlify (ANTHROPIC_API_KEY) ولا يظهر في الواجهة إطلاقًا.
"use strict";

const { ALLOWED } = require("./lib/corpus.js");
const { pick, CORE } = require("./lib/retrieve.js");
const { callClaudeTool } = require("./lib/anthropic.js");
const { check: rateCheck } = require("./lib/ratelimit.js");

const SYSTEM_PREFIX = `أنت مدقّق عقود عمل في القطاع الخاص بالمملكة العربية السعودية. تحلّل نص عقد عمل وتكشف
مخالفاته لنظام العمل، معتمدًا حصريًا على «نصوص نظام العمل» المرفقة أدناه. لا تستعمل أي معرفة خارجها.

منهج التدقيق (مسطرة قانونية):
- حدّد أولًا: نوع العقد (محدد المدة / غير محدد المدة / غير مذكور)، جنسية العامل (سعودي / غير سعودي)،
  ودورية الأجر (شهري / أسبوعي / غير ذلك). طبّق الأحكام الخاصة بكل نوع.
- لكل بند محل مخالفة أو نقص أو فرصة، أخرِج عنصرًا في findings يحوي: clause (اسم البند)،
  excerpt (اقتباس موجز من نص العقد)، classification (violation أو missing أو compliant أو opportunity)،
  articleNo (رقم مادة واحد من النصوص المرفقة فقط)، explanation (يذكر المادة)، recommendation، و suggested (صياغة بديلة).
- دقّق خصوصًا على: التمييز محدد/غير محدد وأحكام كلٍّ؛ المادة ٣٧ (عقد غير السعودي يجب أن يكون محدد المدة)؛
  المادة ٤٠ (رسوم الاستقدام والإقامة ورخصة العمل وتجديدها على صاحب العمل لا العامل)؛
  المادة ٧٥ (مهل الإشعار: غير محدد بأجر شهري = ٦٠ يومًا من صاحب العمل و٣٠ من العامل؛ وبغير الأجر الشهري ٣٠ من الطرفين)؛
  المادة ٧٦ (بدل الإشعار لا يُسقَط)؛ المادة ٧٧ (تعويض الإنهاء غير المشروع لغير المحدد: أجر ١٥ يومًا عن كل سنة بحد أدنى شهرين، لا «أجر المدة المتبقية»)؛
  المادة ٧٨ (حق التغيّب للبحث عن عمل أثناء إشعار صاحب العمل)؛ بطلان اشتراط قبول صاحب العمل للاستقالة/الإنهاء في العقد غير المحدد (المادة ٧٥، والمادة ٨ تُبطل الشرط المخالف)؛
  المادة ٨٤ (لا يجوز إسقاط مكافأة نهاية الخدمة مطلقًا)؛ المادة ٥٣ (مجموع التجربة ≤ ١٨٠ يومًا)؛
  المادة ١٠٩ (الإجازة السنوية ≥ ٢١ يومًا، و٣٠ بعد خمس سنوات)؛ المادة ١٠٧ (العمل الإضافي بأجر الساعة +٥٠٪، والإجازة التعويضية تحتاج موافقة العامل)؛
  المادة ٩٠ (صرف الأجر شهريًا)؛ المادة ٩٨ (ساعات العمل ≤ ٨ يوميًا).
- لا تصنّف بندًا سليمًا على أنه مخالفة (مثال: تجربة ١٢٠ يومًا، أو إجازة ٣٠ يومًا من السنة الأولى، أو إشعار ٦٠/٣٠ في عقد شهري — كلها سليمة).
- لا تخترع أرقام مواد. استعمل في حقل articleNo رقم مادة **النظام** فقط (مثل 75)، لا أرقام اللائحة. النصوص المعنونة بـ【اللائحة التنفيذية】 تفصّل النظام؛ استعن بها في الشرح واذكر «وتفصّلها اللائحة التنفيذية» عند الحاجة. لا تقدّم استشارة قانونية ملزمة؛ هذه توعية وتقدير أولي.

نصوص نظام العمل ولائحته التنفيذية المتاحة لك:
`;

const TOOL = {
  name: "return_scan",
  description: "إرجاع تحليل منظّم لعقد العمل.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      contractType: { type: "string", enum: ["limited", "unlimited", "unknown"] },
      nationality: { type: "string", enum: ["saudi", "nonsaudi", "unknown"] },
      payPeriod: { type: "string", enum: ["monthly", "weekly", "other", "unknown"] },
      findings: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            clause: { type: "string" },
            excerpt: { type: "string" },
            classification: { type: "string", enum: ["violation", "missing", "compliant", "opportunity"] },
            articleNo: { type: "string" },
            explanation: { type: "string" },
            recommendation: { type: "string" },
            suggested: { type: "string" },
          },
          required: ["clause", "excerpt", "classification", "articleNo", "explanation", "recommendation", "suggested"],
        },
      },
    },
    required: ["contractType", "nationality", "payPeriod", "findings"],
  },
};

const TYPE_LABEL = { unlimited: "غير محدد المدة", limited: "محدد المدة", unknown: "غير محدد في النص" };
const NAT_LABEL = { nonsaudi: "غير سعودي", saudi: "سعودي", unknown: "غير محدد" };

exports.handler = async (event) => {
  const H = { "Content-Type": "application/json; charset=utf-8" };
  if (event.httpMethod !== "POST")
    return { statusCode: 405, headers: H, body: JSON.stringify({ error: "method" }) };

  const rl = rateCheck(event);
  if (!rl.ok)
    return { statusCode: 429, headers: rl.retryAfter ? { ...H, "Retry-After": String(rl.retryAfter) } : H, body: JSON.stringify({ error: rl.reason }) };

  const KEY = process.env.ANTHROPIC_API_KEY;
  if (!KEY)
    return { statusCode: 500, headers: H, body: JSON.stringify({ error: "لم يُضبط مفتاح ANTHROPIC_API_KEY على الخادم." }) };

  let text = "", pdf = "";
  try {
    const b = JSON.parse(event.body || "{}");
    text = (b.text || "").toString().slice(0, 20000).trim();
    pdf = (b.pdf || "").toString();
  } catch { return { statusCode: 400, headers: H, body: JSON.stringify({ error: "bad json" }) }; }

  const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";
  let res;
  if (pdf) {
    // مسار PDF: يُمرَّر الملف إلى Claude كمستند (يقرأ PDF أصلًا). التأريض على المجموعة الأساسية.
    if (pdf.length > 9_000_000)
      return { statusCode: 413, headers: H, body: JSON.stringify({ error: "حجم ملف PDF كبير جدًا (الحد ~٦ ميجابايت)." }) };
    const { text: corpus } = pick("", { k: 42, must: CORE });
    res = await callClaudeTool({
      apiKey: KEY,
      model: MODEL,
      system: SYSTEM_PREFIX + corpus,
      userContent: [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } },
        { type: "text", text: "حلّل عقد العمل المرفق (ملف PDF) وأعِد النتيجة عبر الأداة." },
      ],
      tool: TOOL,
      maxTokens: 4096,
    });
  } else {
    if (text.length < 60)
      return { statusCode: 400, headers: H, body: JSON.stringify({ error: "النص قصير جدًا لفحصه." }) };
    const { text: corpus } = pick(text, { k: 46, must: CORE });
    res = await callClaudeTool({
      apiKey: KEY,
      model: MODEL,
      system: SYSTEM_PREFIX + corpus,
      userText: "حلّل عقد العمل التالي وأعِد النتيجة عبر الأداة:\n\n" + text,
      tool: TOOL,
      maxTokens: 4096,
    });
  }

  if (!res.ok)
    return { statusCode: 502, headers: H, body: JSON.stringify({ error: "تعذّر الوصول إلى خدمة الذكاء الاصطناعي.", detail: res.detail }) };

  const out = res.data;
  const rawFindings = Array.isArray(out.findings) ? out.findings : [];
  const valid = ["violation", "missing", "compliant", "opportunity"];
  const findings = rawFindings
    .filter((f) => f && ALLOWED.has(String(f.articleNo)) && valid.includes(f.classification))
    .map((f) => ({
      id: (f.clause || "") + ":" + f.articleNo,
      clause: String(f.clause || ""),
      excerpt: String(f.excerpt || ""),
      classification: f.classification,
      articleNo: String(f.articleNo),
      explanation: String(f.explanation || ""),
      recommendation: String(f.recommendation || ""),
      suggested: f.suggested ? String(f.suggested) : undefined,
    }));

  const counts = { violation: 0, missing: 0, compliant: 0, opportunity: 0 };
  for (const f of findings) counts[f.classification] += 1;
  const score = Math.max(0, Math.min(100, 100 - 22 * counts.violation - 6 * counts.missing));
  const ct = out.contractType || "unknown";
  const nat = out.nationality || "unknown";

  return {
    statusCode: 200,
    headers: H,
    body: JSON.stringify({
      findings,
      counts,
      score,
      redactions: 0,
      contractType: ct,
      contractTypeLabel: TYPE_LABEL[ct] || TYPE_LABEL.unknown,
      nationality: nat,
      nationalityLabel: NAT_LABEL[nat] || NAT_LABEL.unknown,
      payPeriod: out.payPeriod || "unknown",
      engine: "claude",
    }),
  };
};
