// غلاف Vercel يعيد استخدام منطق دالة Netlify نفسه (مصدر واحد للحقيقة).
const { handler } = require("../netlify/functions/assistant.js");
module.exports = async (req, res) => {
  const event = {
    httpMethod: req.method,
    body: typeof req.body === "string" ? req.body : JSON.stringify(req.body || {}),
    headers: req.headers || {},
  };
  const r = await handler(event);
  res.status(r.statusCode || 200);
  for (const [k, v] of Object.entries(r.headers || {})) res.setHeader(k, v);
  res.send(r.body);
};
