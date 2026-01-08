import { GoogleGenerativeAI } from "@google/generative-ai";

function setCors(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
}

export default async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

    const { context } = req.body || {};
    const msgs = Array.isArray(context) ? context : [];

    const genAI = new GoogleGenerativeAI(apiKey);

    // ✅ 모델은 필요시 바꿔도 됨
    // - "gemini-2.0-flash" / "gemini-2.0-flash-lite" / "gemini-1.5-flash" 등
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    // Gemini SDK의 chat 히스토리 형태로 변환
    const history = msgs.slice(0, -1).map(m => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text || "") }],
    }));

    const last = msgs[msgs.length - 1];
    const lastText = last?.text ? String(last.text) : "";

    const chat = model.startChat({
      history,
      generationConfig: {
        temperature: 0.8,
        topP: 0.95,
        maxOutputTokens: 800,
      },
    });

    const result = await chat.sendMessage(lastText);
    const text = result.response.text();

    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({
      error: "Gemini error",
      message: String(e?.message || e),
    });
  }
}
