// Cloudflare Pages Function (automatically serves POST /api/qa)
// Requires environment variable: GEMINI_API_KEY
import { CORS_HEADERS, handleQaPayload } from "../../lib/qa-core.js";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context) {
  let body = {};
  try {
    body = await context.request.json();
  } catch (_) {}

  const apiKey = context.env && context.env.GEMINI_API_KEY;
  const { status, data } = await handleQaPayload(body, apiKey);
  return Response.json(data, { status, headers: CORS_HEADERS });
}
