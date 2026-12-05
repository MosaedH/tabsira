// نداء Claude (Anthropic Messages API) بمخرجات منظّمة عبر أداة مُلزَمة. نداء fetch خام بلا SDK.
// المفتاح سرّ على خادم Netlify (ANTHROPIC_API_KEY). لا يظهر في الواجهة إطلاقًا.
"use strict";

const ENDPOINT = "https://api.anthropic.com/v1/messages";

/**
 * يستدعي Claude ويُعيد كائن input الخاص بأداة مُلزَمة (JSON منظّم).
 * @returns {Promise<{ok:boolean, data?:object, status?:number, detail?:string}>}
 */
async function callClaudeTool({ apiKey, model, system, userText, userContent, tool, maxTokens }) {
  const payload = {
    model,
    max_tokens: maxTokens || 1500,
    // نظام ثابت (تعليمات + نصوص المواد) مع تخزين مؤقت لخفض الكلفة والزمن على النداءات المتتابعة
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    // userContent (مصفوفة كتل: مستند PDF + نص) عند وجوده، وإلا نص عادي
    messages: [{ role: "user", content: userContent || userText }],
    tools: [tool],
    tool_choice: { type: "tool", name: tool.name },
    thinking: { type: "disabled" },
    output_config: { effort: "low" },
  };
  let r;
  try {
    r = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return { ok: false, detail: "connect: " + String(e).slice(0, 200) };
  }
  if (!r.ok) {
    const t = await r.text();
    return { ok: false, status: r.status, detail: t.slice(0, 400) };
  }
  const body = await r.json();
  const block = Array.isArray(body.content)
    ? body.content.find((b) => b.type === "tool_use" && b.name === tool.name)
    : null;
  if (!block || !block.input) return { ok: false, detail: "no tool_use in response" };
  return { ok: true, data: block.input };
}

module.exports = { callClaudeTool };
