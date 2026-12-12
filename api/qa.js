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
      tone = "sharp",
      kind = "hurts",
      topics = [],
      history = [],
      brandName = "",
      slayed = [],
      sorted = []
    } = body;

    let userPrompt = "";
    if (mode === "next_question") {
      const q1 = history[0] ? `Q1 (${history[0].topic}): "${history[0].text}" -> player answered "${history[0].answer}".` : "";
      const rest = history
        .slice(1)
        .map((h) => `Q${h.step} (${h.topic}): "${h.text}" -> "${h.answer}"`)
        .join(" ");
      const styleHint =
        tone === "mild"
          ? "Make it mild and relatable so a founder might say 'nah, sorted'."
          : "Make it sharp and stinging so a founder might say 'that’s me'.";
      userPrompt = `${q1} ${rest} Based on their Q1 answer, write 1 short lowercase brand statement (<15 words, second-person 'you'/'your', no quotes) for topic "${topic}". ${styleHint} Return JSON: {"text": "..."}`;
    } else if (mode === "next_pick") {
      const q1 = history[0] ? `Q1 (${history[0].topic}): "${history[0].text}" -> player answered "${history[0].answer}".` : "";
      const kindHint =
        kind === "hurts"
          ? "Write two sharp brand pain statements (<13 words each, lowercase) so the player picks which hurts more."
          : "Write two positive brand strength statements (<13 words each, lowercase) so the player picks which they have nailed.";
      userPrompt = `${q1} Based on their Q1 answer, for topics "${topics[0] || ""}" and "${topics[1] || ""}", ${kindHint} Return JSON: {"options": ["option for first topic", "option for second topic"]}`;
    } else if (mode === "card_insight") {
      const histText = history
        .map((h) => `Q${h.step} (${h.topic}): "${h.text}" -> "${h.answer}"`)
        .join(" ");
      userPrompt = `Brand: "${brandName || "this founder"}". Answers: ${histText}. Unsorted problems: ${slayed.join(", ")}. Sorted strengths: ${sorted.join(", ")}. Write 1 sharp, personal insight (11-16 words, lowercase, second-person 'you'/'your', no quotes) summarizing the real pattern in their brand. Return JSON: {"insight": "..."}`;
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
          maxOutputTokens: 350,
          responseMimeType: "application/json"
        }
      })
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(502).json({ error: "Upstream AI error", detail: errText.slice(0, 200) });
    }

    const data = await upstream.json();
    const raw = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(raw);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: "Failed to process AI Q&A", detail: String(err?.message || err) });
  }
}
