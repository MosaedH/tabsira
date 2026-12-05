// مساعد تبصرة العمالي — وسيط Claude مؤرَّض على نصوص نظام العمل السعودي.
// المفتاح يبقى سرًّا على خادم Netlify (ANTHROPIC_API_KEY) ولا يظهر في الواجهة إطلاقًا.
"use strict";

const { ALLOWED, BY_NO } = require("./lib/corpus.js");
const { pick } = require("./lib/retrieve.js");

// تطبيع للتحقق من أن الاقتباس نصٌّ فعلي من المادة (يتجاهل الحركات والمسافات وعلامات الترقيم)
const normQ = (s) =>
  (s || "")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^ء-ي0-9a-zA-Z]/g, "");
const { callClaudeTool } = require("./lib/anthropic.js");
const { check: rateCheck } = require("./lib/ratelimit.js");

const SYSTEM_PREFIX = `أنت «مساعد تبصرة»، مساعد توعية بحقوق العمل في المملكة العربية السعودية للقطاع الخاص.
تُجيب بالعربية الفصحى المبسطة، باعتماد حصري على «نصوص نظام العمل» المرفقة أدناه، ولا تستعمل أي معرفة خارجها.

قواعد صارمة:
- لا تذكر حكمًا إلا وله سند في النصوص المرفقة، واذكر رقم المادة الذي استندت إليه في حقل articles.
- إن كان السؤال خارج نطاق النصوص المرفقة، أو لا يمكن الإجابة عنه منها، فاجعل short = "هذا السؤال خارج نطاق النصوص المتاحة لي"، واترك articles فارغة، واشرح في explain أنك تلتزم بنصوص نظام العمل فقط، واقترح إعادة صياغة السؤال.
- لا تخترع أرقام مواد ولا تخلط بأنظمة دول أخرى. لا تقدّم استشارة قانونية ملزمة؛ هذه توعية وتقدير أولي.
- ميّز بين العقد محدد المدة وغير محدد المدة عند الحاجة، وطبّق الأحكام الخاصة بكل نوع.
- النصوص المعنونة بـ【اللائحة التنفيذية】 تفصّل مواد النظام؛ استعن بها في الشرح، لكن ضع في حقل articles رقم مادة **النظام** فقط (لا أرقام اللائحة)، ويمكنك ذكر «وتفصّلها اللائحة التنفيذية» في الشرح.
- في حقل quotes: انسخ حرفيًا الجملة أو الفقرة التي استندت إليها من نص **مادة النظام** المذكورة (كما وردت تمامًا دون إعادة صياغة)، وحدّد رقم مادتها. اقتبس فقط ما ورد نصًّا في المواد المعطاة.

نصوص نظام العمل ولائحته التنفيذية المتاحة لك:
`;

const TOOL = {
  name: "return_answer",
  description: "إرجاع إجابة منظّمة مؤرَّضة على نصوص نظام العمل.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      short: { type: "string", description: "خلاصة سطر أو سطرين." },
      explain: { type: "string", description: "شرح نظامي موجز يذكر المواد." },
      articles: { type: "array", items: { type: "string" }, description: "أرقام المواد كنصوص، مثل [\"75\",\"76\"]." },
      steps: { type: "array", items: { type: "string" }, description: "خطوات عملية موجزة، من ١ إلى ٤." },
      quotes: {
        type: "array",
        description: "اقتباسات حرفية من نص المواد التي استندت إليها. انسخ الجملة أو الفقرة كما هي من نص المادة المعطى، دون تعديل أو اختصار بالحذف الجزئي.",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            articleNo: { type: "string", description: "رقم مادة النظام التي اقتُبست منها (من articles)." },
            text: { type: "string", description: "النص الحرفي المقتبس من تلك المادة." },
          },
          required: ["articleNo", "text"],
        },
      },
    },
    required: ["short", "explain", "articles", "steps", "quotes"],
  },
};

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

  let question = "";
  try { question = (JSON.parse(event.body || "{}").question || "").toString().slice(0, 1000).trim(); }
  catch { return { statusCode: 400, headers: H, body: JSON.stringify({ error: "bad json" }) }; }
  if (question.length < 3)
    return { statusCode: 400, headers: H, body: JSON.stringify({ error: "السؤال قصير جدًا." }) };

  const { text: corpus } = pick(question, { k: 22 });
  const res = await callClaudeTool({
    apiKey: KEY,
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
    system: SYSTEM_PREFIX + corpus,
    userText: question,
    tool: TOOL,
    maxTokens: 1024,
  });

  if (!res.ok)
    return { statusCode: 502, headers: H, body: JSON.stringify({ error: "تعذّر الوصول إلى خدمة الذكاء الاصطناعي.", detail: res.detail }) };

  const out = res.data;
  const articles = Array.isArray(out.articles) ? out.articles.map(String).filter((a) => ALLOWED.has(a)) : [];

  // تحقّق من الاقتباسات: يبقى فقط ما هو نصٌّ حرفي فعلي من نص المادة المذكورة (منع الاختلاق)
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

  const body = {
    short: (out.short || "").toString(),
    explain: (out.explain || "").toString(),
    articles,
    steps: Array.isArray(out.steps) ? out.steps.map(String).slice(0, 6) : [],
    quotes: quotes.slice(0, 4),
  };
  return { statusCode: 200, headers: H, body: JSON.stringify(body) };
};
