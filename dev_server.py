#!/usr/bin/env python3
"""Local dev server for Unsorted: serves static files + handles POST /api/qa using .env.local/.env."""

import http.server
import json
import os
import socketserver
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
GEMINI_MODEL = "gemini-3.5-flash-lite"
SYSTEM_RULES = (
    "You are jammie, an AI brand brain for D2C founders and creators. "
    "Always write in crisp lowercase (except proper brand names or AI). "
    "Never act as a brief generator or multi-step planner. "
    "Keep replies to 1-2 short, punchy sentences grounded in the user's 3 slayed brand problems and 2 sorted strengths."
)


def load_api_key():
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    for fname in (".env.local", ".env"):
        path = os.path.join(ROOT, fname)
        if not os.path.exists(path):
            continue
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line.startswith("GEMINI_API_KEY="):
                    return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


class UnsortedHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_json(self, status, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        if self.path.startswith("/api/qa"):
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api/qa":
            self.send_json(404, {"error": "Not found"})
            return

        api_key = load_api_key()
        if not api_key:
            self.send_json(503, {"error": "GEMINI_API_KEY is not configured"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
            body = json.loads(raw_body)
            mode = body.get("mode", "ask")
            question = str(body.get("question", ""))[:280]
            topic = str(body.get("topic", ""))
            tone = str(body.get("tone", "sharp"))
            kind = str(body.get("kind", "hurts"))
            topics = body.get("topics") or []
            history = body.get("history") or []
            brand_name = str(body.get("brandName", ""))
            slayed = body.get("slayed") or []
            sorted_topics = body.get("sorted") or []

            if mode == "next_question":
                q1 = (
                    f'Q1 ({history[0].get("topic", "")}): "{history[0].get("text", "")}" -> '
                    f'player answered "{history[0].get("answer", "")}".'
                    if history
                    else ""
                )
                rest = " ".join(
                    f'Q{h.get("step", "")} ({h.get("topic", "")}): "{h.get("text", "")}" -> "{h.get("answer", "")}"'
                    for h in history[1:]
                )
                style_hint = (
                    "Make it mild and relatable so a founder might say 'nah, sorted'."
                    if tone == "mild"
                    else "Make it sharp and stinging so a founder might say 'that’s me'."
                )
                user_prompt = (
                    f'{q1} {rest} Based on their Q1 answer, write 1 short lowercase brand statement '
                    f'(<15 words, second-person "you"/"your", no quotes) for topic "{topic}". '
                    f'{style_hint} Return JSON: {{"text": "..."}}'
                )
            elif mode == "next_pick":
                q1 = (
                    f'Q1 ({history[0].get("topic", "")}): "{history[0].get("text", "")}" -> '
                    f'player answered "{history[0].get("answer", "")}".'
                    if history
                    else ""
                )
                kind_hint = (
                    "Write two sharp brand pain statements (<13 words each, lowercase) so the player picks which hurts more."
                    if kind == "hurts"
                    else "Write two positive brand strength statements (<13 words each, lowercase) so the player picks which they have nailed."
                )
                t0 = topics[0] if len(topics) > 0 else ""
                t1 = topics[1] if len(topics) > 1 else ""
                user_prompt = (
                    f'{q1} Based on their Q1 answer, for topics "{t0}" and "{t1}", {kind_hint} '
                    'Return JSON: {"options": ["option for first topic", "option for second topic"]}'
                )
            elif mode == "card_insight":
                hist_text = " ".join(
                    f'Q{h.get("step", "")} ({h.get("topic", "")}): "{h.get("text", "")}" -> "{h.get("answer", "")}"'
                    for h in history
                )
                user_prompt = (
                    f'Brand: "{brand_name or "this founder"}". Answers: {hist_text}. '
                    f'Unsorted problems: {", ".join(slayed)}. Sorted strengths: {", ".join(sorted_topics)}. '
                    'Write 1 sharp, personal insight (11-16 words, lowercase, second-person "you"/"your", no quotes) '
                    'summarizing the real pattern in their brand. Return JSON: {"insight": "..."}'
                )
            elif mode == "diagnose":
                user_prompt = (
                    f'Brand: "{brand_name or "unnamed brand"}". Unsorted problems: {", ".join(slayed)}. '
                    f'Sorted: {", ".join(sorted_topics)}. For each unsorted problem, write a 1-line fix (<14 words) '
                    'showing what jammie solves. Return JSON: {"fixes": {"TopicName": "..."}}'
                )
            else:
                user_prompt = (
                    f'Brand: "{brand_name or "this founder"}". Problems (slayed monsters): {", ".join(slayed)}. '
                    f'Strengths (sorted): {", ".join(sorted_topics)}. Founder asks: "{question}". '
                    'Return JSON: {"answer": "..."}'
                )

            endpoint = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
                f"?key={urllib.parse.quote(api_key, safe='')}"
            )
            payload = {
                "systemInstruction": {"parts": [{"text": SYSTEM_RULES}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {
                    "temperature": 0.6,
                    "maxOutputTokens": 220,
                    "responseMimeType": "application/json",
                },
            }
            req = urllib.request.Request(
                endpoint,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                raw_text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "{}")
                )
                parsed = json.loads(raw_text)
                self.send_json(200, parsed)
        except urllib.error.HTTPError as e:
            self.send_json(502, {"error": "Upstream AI error", "detail": e.read().decode("utf-8")[:200]})
        except Exception as e:
            self.send_json(500, {"error": "Failed to process AI Q&A", "detail": str(e)})


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8765"))
    with ReusableTCPServer(("127.0.0.1", port), UnsortedHandler) as httpd:
        print(f"Serving Unsorted + /api/qa on http://localhost:{port}")
        httpd.serve_forever()
