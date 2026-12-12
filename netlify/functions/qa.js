// Netlify Function (mapped from /api/qa via netlify.toml)
// Requires environment variable: GEMINI_API_KEY
import { CORS_HEADERS, handleQaPayload } from "../../lib/qa-core.js";

export default async function handler(req) {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  let body = {};
  try {
    body = await req.json();
  } catch (_) {}

  const apiKey =
    (typeof Netlify !== "undefined" && Netlify.env && Netlify.env.get("GEMINI_API_KEY")) ||
    process.env.GEMINI_API_KEY;
  const { status, data } = await handleQaPayload(body, apiKey);
  return Response.json(data, { status, headers: CORS_HEADERS });
}
