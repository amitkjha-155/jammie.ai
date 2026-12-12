// Zero-dependency serverless handler for Vercel / Node (POST /api/qa)
// Requires environment variable: GEMINI_API_KEY
const GEMINI_MODEL = "gemini-3.5-flash-lite";

const SYSTEM_RULES = [
  "You are jammie, an AI brand brain for D2C founders and creators.",
  "Always write in crisp lowercase (except proper brand names or AI).",
  "Never act as a brief generator or multi-step planner.",
  "Keep replies to 1-2 short, punchy sentences grounded in the user's 3 slayed brand problems and 2 sorted strengths."
].join(" ");

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const {
      mode = "ask",
      question = "",
      topic = "",
      brandName = "",
      slayed = [],
      sorted = []
    } = body;

    let userPrompt = "";
    if (mode === "next_question") {
      userPrompt = `Write 1 sharp diagnostic statement (<14 words) in lowercase for the brand topic "${topic}". Return JSON: {"text": "..."}`;
    } else if (mode === "diagnose") {
      userPrompt = `Brand: "${brandName || "unnamed brand"}". Unsorted problems: ${slayed.join(", ")}. Sorted: ${sorted.join(", ")}. For each unsorted problem, write a 1-line fix (<14 words) showing what jammie solves. Return JSON: {"fixes": {"TopicName": "..."}}`;
    } else {
      const cleanQ = String(question || "").slice(0, 280);
      userPrompt = `Brand: "${brandName || "this founder"}". Problems (slayed monsters): ${slayed.join(", ")}. Strengths (sorted): ${sorted.join(", ")}. Founder asks: "${cleanQ}". Return JSON: {"answer": "..."}`;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_RULES }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 220,
          responseMimeType: "application/json"
        }
      })
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(502).json({ error: "Upstream AI error", detail: errText.slice(0, 200) });
    }

    const data = await upstream.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(raw);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: "Failed to process AI Q&A", detail: String(err?.message || err) });
  }
}
