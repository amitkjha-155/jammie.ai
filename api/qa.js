// Vercel Serverless Function (POST /api/qa)
// Requires environment variable: GEMINI_API_KEY
import { CORS_HEADERS, handleQaPayload } from "../lib/qa-core.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  const { status, data } = await handleQaPayload(body, process.env.GEMINI_API_KEY);
  return res.status(status).json(data);
}
