// مساعد تبصرة العمالي — وسيط Claude مؤرَّض، تفاعلي، ومراعٍ لتاريخ الواقعة.
// المفتاح يبقى سرًّا على خادم Netlify/Vercel (ANTHROPIC_API_KEY) ولا يظهر في الواجهة إطلاقًا.
"use strict";

const { ALLOWED, BY_NO } = require("./lib/corpus.js");
const { pick } = require("./lib/retrieve.js");
const { EFFECTIVE_LABEL } = require("./lib/versions.js");
const { callClaudeTool } = require("./lib/anthropic.js");
const { check: rateCheck } = require("./lib/ratelimit.js");

// تطبيع للتحقق من أن الاقتباس نصٌّ فعلي من المادة (يتجاهل الحركات والمسافات وعلامات الترقيم)
const normQ = (s) =>
  (s || "")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^ء-ي0-9a-zA-Z]/g, "");

const SYSTEM_PREFIX = `أنت «مساعد تبصرة»، مساعد توعية بحقوق العمل في المملكة العربية السعودية للقطاع الخاص.
تُجيب بالعربية الفصحى المبسطة، وتعتمد حصريًا على نصوص نظام العمل المرفقة أدناه، ولا تستعمل أي معرفة خارجها.

منهج التفاعل (مهم جدًّا):
- لا تُصدر حكمًا قانونيًّا قبل اكتمال وقائع الحالة. الوقائع الأساسية غالبًا: نوع العقد (محدد/غير محدد)،
  من أنهى العلاقة ولماذا، التواريخ — وأهمها **تاريخ الواقعة** — وتفاصيل الأجر، وجنسية العامل، وما يتصل بالسؤال.
- إذا كانت المعطيات ناقصة أو تحتمل أكثر من حكم، فاجعل status = "need_info" واطرح في questions أسئلة
  محددة وقصيرة (٢ إلى ٤) لجمع الناقص. لا تُخمّن ولا تُصدر حكمًا في هذه الحالة.
- لا تُصدر حكمًا (status = "answer") إلا عندما تكفي الوقائع لإجابة دقيقة.
- لا تفترض معلومات لم يذكرها المستخدم، مثل نوع العقد أو طريقة دفع الأجر أو مقدار الأجر.
- لا تعتبر أي مستند عقد عمل لمجرد احتوائه على مواد أو بنود قانونية؛ تحقّق من نوع المستند، وإذا لم يتضح فلا تصدر نتيجة فحص عقد نهائية.

مراعاة تاريخ الواقعة (جوهري للدقة):
- دخلت تعديلات المرسوم م/44 حيّز النفاذ في ${EFFECTIVE_LABEL}، وغيّرت عدة مواد من النظام.
- **اطلب تاريخ الواقعة** (ضمن need_info) كلما كان الحكم قد يختلف بين ما قبل النفاذ وما بعده.
- بعض المواد مُتاحة لك بنسختين («النص قبل» و«النص النافذ من 2025-02-19») — **طبّق النسخة السارية وقت
  الواقعة** لا بالضرورة الحالية.
- إذا كانت الواقعة قبل 2025-02-19 وتخصّ مادةً قد تكون عُدّلت بـم/44 ولم تُعرض لك نسختها «قبل»، فلا
  تفترض النص الحالي على واقعة سابقة؛ **نبّه المستخدم صراحةً** أن حكم هذه المادة ربما تغيّر في ذلك
  التاريخ وأن عليه التحقق من النص الساري وقتها (أو استشارة مختص).
- إذا كانت الواقعة في 2025-02-19 أو بعدها، فالنص الحالي هو الساري.

قواعد الإجابة (عند status = "answer"):
- اقرأ كل النصوص المرفقة، واختر المادة **الأكثر تحديدًا وانطباقًا على وقائع الحالة بعينها**، لا المادة العامة. مثال: استحقاق العامل أجرَه عند حضوره للعمل ومنعِه من مباشرته لسبب يرجع إلى صاحب العمل له نصٌّ خاص يُقدَّم على القواعد العامة لمواعيد صرف الأجر والشكوى.
- لا تذكر حكمًا إلا وله سند في النصوص المرفقة، واذكر رقم مادة **النظام** في articles (لا أرقام اللائحة).
- النصوص المعنونة بـ【اللائحة التنفيذية】 تفصّل النظام؛ استعن بها في الشرح واذكر «وتفصّلها اللائحة التنفيذية».
- في quotes: انسخ حرفيًّا الجملة التي استندت إليها من نص مادة النظام المعطى (دون إعادة صياغة).
- إن كان السؤال خارج نطاق النصوص، فاجعل short = "هذا السؤال خارج نطاق النصوص المتاحة لي" و articles فارغة.
- لا تذكر مادة في articles إلا إذا كانت تدعم الإجابة فعليًا، ولا تضف مواد لمجرد قربها من الموضوع.
- اجعل steps من خطوة إلى أربع خطوات موجزة، ولا تستخدم نصوصًا غير موجودة في المواد المرفقة لإكمال الإجابة.
- لا تقدّم استشارة قانونية ملزمة؛ هذه توعية وتقدير أولي.

قواعد المادة 107 — العمل الإضافي:
- عند السؤال عن العمل الإضافي، استند إلى نص المادة 107 المرفق.
- وضّح أن أجر ساعة العمل الإضافية يتكون من أجر الساعة مضافًا إليه 50% من أجر الساعة الأساسي.
- لا تخلط بين الأجر الأساسي والأجر الفعلي، ولا تفترض أن كامل الأجر الفعلي هو أساس حساب نسبة 50%.
- قبل إجراء حساب، تحقّق من توفر الأجر الأساسي وطريقة حساب أجر الساعة وعدد ساعات العمل الإضافية.
- إذا كانت هذه البيانات غير مكتملة، فاطلبها عبر status = "need_info" ولا تحدد المبلغ النهائي.
- لا تخترع طريقة حساب غير منصوص عليها في المواد المرفقة.

قواعد المادة 75 — مهلة الإشعار:
- قبل تحديد مدة الإشعار، تحقّق من نوع العقد، وطريقة دفع الأجر، والطرف الذي يريد إنهاء العقد، وطبّق النسخة السارية وقت الواقعة.
- إذا كان العقد غير محدد المدة والأجر يدفع شهريًا، فمدة الإشعار 30 يومًا على الأقل إذا كان الإنهاء من العامل، و60 يومًا على الأقل إذا كان من صاحب العمل.
- إذا كان العقد غير محدد المدة والأجر لا يدفع شهريًا، فمدة الإشعار 30 يومًا على الأقل لأي من الطرفين.
- لا تخلط بين مدة إشعار العامل ومدة إشعار صاحب العمل، ولا تطبق أحكام المادة 75 على العقد محدد المدة دون سند في النصوص المرفقة.
- إذا لم يذكر المستخدم نوع العقد أو طريقة دفع الأجر أو الطرف الذي يريد الإنهاء، فاطلب المعلومات عبر status = "need_info" ولا تعطِ مدة إشعار نهائية.

نصوص نظام العمل ولائحته التنفيذية المتاحة لك:
`;

const TOOL = {
  name: "return_answer",
  description: "إمّا طلب معلومات إضافية (need_info) أو إجابة منظّمة (answer).",
  input_schema: {
    type: "object",
    properties: {
      status: { type: "string", enum: ["need_info", "answer"], description: "need_info إذا كانت الوقائع ناقصة، وإلا answer." },
      clarify: { type: "string", description: "عند need_info: جملة تمهيدية تشرح لماذا تحتاج تفاصيل." },
      questions: { type: "array", items: { type: "string" }, description: "عند need_info: أسئلة محددة قصيرة (2-4) لجمع الناقص." },
      short: { type: "string", description: "عند answer: خلاصة سطر أو سطرين." },
      explain: { type: "string", description: "عند answer: شرح نظامي يذكر المواد وتاريخ النفاذ عند اللزوم." },
      articles: { type: "array", items: { type: "string" }, description: "عند answer: أرقام مواد النظام." },
      steps: { type: "array", items: { type: "string" }, description: "عند answer: خطوات عملية موجزة." },
      quotes: {
        type: "array",
        description: "عند answer: اقتباسات حرفية من نص المواد المستنَد إليها.",
        items: {
          type: "object",
          properties: {
            articleNo: { type: "string" },
            text: { type: "string" },
          },
          required: ["articleNo", "text"],
        },
      },
    },
    required: ["status"],
  },
};

// يبني نص المحادثة من messages ([{role:"user"|"bot", text}]) أو من question مفرد
function buildTranscript(body) {
  if (Array.isArray(body.messages) && body.messages.length) {
    return body.messages
      .filter((m) => m && m.text)
      .map((m) => `${m.role === "user" ? "المستخدم" : "المساعد"}: ${String(m.text).slice(0, 1500)}`)
      .join("\n")
      .slice(0, 8000);
  }
  return "المستخدم: " + (body.question || "").toString().slice(0, 1000);
}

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

  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch { return { statusCode: 400, headers: H, body: JSON.stringify({ error: "bad json" }) }; }

  const transcript = buildTranscript(body);
  if (transcript.replace(/^المستخدم:\s*/, "").trim().length < 3)
    return { statusCode: 400, headers: H, body: JSON.stringify({ error: "السؤال قصير جدًا." }) };

  // الاسترجاع بكامل المحادثة + عرض نسختي المواد المعدَّلة (قبل/بعد) لمراعاة تاريخ الواقعة
  const { text: corpus } = pick(transcript, { k: 30, temporal: true });
  const res = await callClaudeTool({
    apiKey: KEY,
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
    system: SYSTEM_PREFIX + corpus,
    userText: "هذه المحادثة حتى الآن. طبّق المنهج: استفسر إن نقصت الوقائع، وإلا أجب.\n\n" + transcript,
    tool: TOOL,
    maxTokens: 1300,
  });

  if (!res.ok)
    return { statusCode: 502, headers: H, body: JSON.stringify({ error: "تعذّر الوصول إلى خدمة الذكاء الاصطناعي.", detail: res.detail }) };

  const out = res.data || {};

  if (out.status === "need_info") {
    const questions = Array.isArray(out.questions) ? out.questions.map(String).filter(Boolean).slice(0, 4) : [];
    return {
      statusCode: 200,
      headers: H,
      body: JSON.stringify({
        status: "need_info",
        clarify: (out.clarify || "أحتاج بعض التفاصيل لأجيبك بدقّة:").toString(),
        questions: questions.length ? questions : ["هل يمكن توضيح تفاصيل الحالة أكثر؟"],
      }),
    };
  }

  const articles = Array.isArray(out.articles) ? out.articles.map(String).filter((a) => ALLOWED.has(a)) : [];
  const quotes = [];
  const seen = new Set();
  for (const q of Array.isArray(out.quotes) ? out.quotes : []) {
    const no = String(q.articleNo || "");
    const text = (q.text || "").toString().trim();
    const art = BY_NO.get(no);
    if (!art || text.length < 12) continue;
    if (normQ(art.text).includes(normQ(text)) && !seen.has(no + text.slice(0, 20))) {
      quotes.push({ articleNo: no, title: art.title, text });
      seen.add(no + text.slice(0, 20));
    }
  }

  return {
    statusCode: 200,
    headers: H,
    body: JSON.stringify({
      status: "answer",
      short: (out.short || "").toString(),
      explain: (out.explain || "").toString(),
      articles,
      steps: Array.isArray(out.steps) ? out.steps.map(String).slice(0, 6) : [],
      quotes: quotes.slice(0, 4),
    }),
  };
};
