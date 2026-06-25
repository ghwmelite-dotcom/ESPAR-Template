// POST /api/rewrite — Workers AI helper (Qwen3-30B). Two modes:
//   mode:"target"     → rewrite a draft target into 2-3 SMART options (default)
//   mode:"competency" → 2 practical actions to strengthen a competency
// Guards: POST-only, input length cap, shared per-IP daily cap via KV.
// AI is additive; the page keeps offline tools as a fallback.

const MODEL = "@cf/qwen/qwen3-30b-a3b-fp8";
const MAX_INPUT = 400; // characters
const DAILY_CAP = 40;  // AI calls per IP per day (shared across both modes)

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "Invalid request." }, 400); }

    const mode = (body && body.mode === "competency") ? "competency" : "target";
    const draft = (body && typeof body.draft === "string") ? body.draft.trim() : "";
    const focusArea = (body && typeof body.focusArea === "string") ? body.focusArea.trim().slice(0, 120) : "";
    const competency = (body && typeof body.competency === "string") ? body.competency.trim().slice(0, 80) : "";
    const rating = parseInt(body && body.rating, 10);

    // Per-mode input validation
    if (mode === "target") {
      if (!draft) return json({ error: "Please enter a draft target first." }, 400);
      if (draft.length > MAX_INPUT) return json({ error: "That target is too long — keep it under " + MAX_INPUT + " characters." }, 400);
    } else {
      if (!competency) return json({ error: "Pick a competency first." }, 400);
    }

    // Per-IP daily cap (shared across both AI features; skips silently if KV is unavailable)
    if (env.RL) {
      const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
      const day = new Date().toISOString().slice(0, 10);
      const key = "rl:" + ip + ":" + day;
      const used = parseInt((await env.RL.get(key)) || "0", 10) || 0;
      if (used >= DAILY_CAP) {
        return json({ error: "Daily AI limit reached (" + DAILY_CAP + "). The offline tools still work — please try again tomorrow." }, 429);
      }
      // expire ~26h after first write so the per-day key clears itself
      await env.RL.put(key, String(used + 1), { expirationTtl: 60 * 60 * 26 });
    }

    if (!env.AI) return json({ error: "AI is not configured." }, 503);

    let sys, user;
    if (mode === "competency") {
      const rl = rating === 1 ? "Developing" : rating === 2 ? "Solid" : rating === 3 ? "Strong" : "not yet rated";
      sys = [
        "You are a Ghana Civil Service appraisal coach for the OASL e-SPAR system (officers do stool-land revenue collection, disbursement, records and stakeholder work).",
        "An officer has self-rated on one of the seven core competencies.",
        "Give 2 concrete, practical actions the officer can take in their day-to-day stool-land work to strengthen this competency.",
        "Make the actions realistic for a public officer; if the rating is low, keep them simple and foundational.",
        "Each action ONE short sentence of plain professional English, under 28 words, starting with a verb.",
        "Return ONLY valid JSON in the form {\"options\":[\"...\",\"...\"]} with exactly 2 actions. Output the JSON object directly — never nest it inside a string, and add no text, markdown or reasoning before or after."
      ].join(" ");
      user = "Competency: " + competency + "\nOfficer's self-rating: " + rl;
    } else {
      sys = [
        "You are a Ghana Civil Service appraisal coach for the OASL e-SPAR system.",
        "Rewrite a vague or rough performance TARGET into clear SMART targets.",
        "SMART = Specific, Measurable, Achievable, Realistic, Time-framed.",
        "Each rewrite MUST contain: a clear action; a number or quantity; who it is reported to (e.g. the Supervisor or Director); and a deadline (a month, quarter or date).",
        "Keep each rewrite to ONE sentence of plain professional English, under 40 words.",
        "Use the 2026 appraisal cycle for any dates you add (months fall in 2026; a trailing January is January 2027).",
        "Return ONLY valid JSON in the form {\"options\":[\"...\",\"...\",\"...\"]} with 2 or 3 options. Output the JSON object directly — never nest it inside a string, and add no text, markdown or reasoning before or after."
      ].join(" ");
      user = (focusArea ? ("Focus area: " + focusArea + "\n") : "") + "Draft target: " + draft;
    }

    let ai;
    try {
      ai = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: sys + " /no_think" },
          { role: "user", content: user }
        ],
        max_tokens: 1024,
        temperature: 0.3
      });
    } catch (e) {
      return json({ error: "The AI is busy right now — please use the offline checker." }, 502);
    }

    const resp = ai ? (ai.response != null ? ai.response : ai.result) : null;
    const options = normalizeOptions(resp);
    if (!options.length) return json({ error: "Could not produce a clean rewrite — please use the offline checker." }, 502);
    return json({ options: options });
  } catch (e) {
    return json({ error: "Something went wrong." }, 500);
  }
}

// A string still carrying JSON structure is NOT a usable option — drop or unwrap it.
function looksLikeJson(s) {
  return typeof s === "string" && (/^\s*[\[{]/.test(s) || /"options"\s*:/.test(s) || /\\"options\\"/.test(s));
}

// Strip the model's reasoning/markdown wrappers from a raw text chunk.
function cleanText(s) {
  return String(s == null ? "" : s)
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

// Salvage complete quoted, sentence-like strings from truncated/escaped JSON text.
// (An option cut off mid-sentence has no closing quote, so it is naturally skipped.)
function harvestStrings(text) {
  const out = [];
  const unescaped = String(text).replace(/\\"/g, '"');
  const re = /"([^"]{15,400})"/g;
  let m;
  while ((m = re.exec(unescaped))) {
    const s = m[1].trim();
    if (s && s.toLowerCase() !== "options") out.push(s);
  }
  return out;
}

// Turn whatever the model returned (object, array, JSON-in-a-string, truncated
// JSON, double-wrapped JSON, or plain text) into a clean list of option strings.
export function normalizeOptions(resp, depth) {
  depth = depth || 0;
  let candidates;
  if (resp && typeof resp === "object") {
    if (Array.isArray(resp)) candidates = resp;
    else if (Array.isArray(resp.options)) candidates = resp.options;
    else candidates = [JSON.stringify(resp)];
  } else {
    candidates = [resp == null ? "" : String(resp)];
  }

  const flat = [];
  for (const c of candidates) {
    if (typeof c !== "string") { if (c != null) flat.push(String(c)); continue; }
    const s = cleanText(c);
    if (looksLikeJson(s)) {
      // The option is itself JSON (double-wrapped or truncated) — recover the real strings.
      let inner = null;
      try { const o = JSON.parse(s); if (o && Array.isArray(o.options)) inner = o.options; } catch (e) {}
      if (!inner) {
        const m = s.match(/\{[\s\S]*\}/);
        if (m) { try { const o2 = JSON.parse(m[0]); if (o2 && Array.isArray(o2.options)) inner = o2.options; } catch (e) {} }
      }
      if (inner && depth < 3) normalizeOptions({ options: inner }, depth + 1).forEach(function (x) { flat.push(x); });
      else harvestStrings(s).forEach(function (x) { flat.push(x); }); // truncated/unparseable → harvest
    } else {
      // plain text — split a numbered/bulleted list into items; otherwise keep whole
      const items = s.split(/\n+/).filter(function (line) { return /^\s*(?:\d+[.)]|[-•*])\s+/.test(line); });
      if (items.length >= 2) items.forEach(function (line) { flat.push(line); });
      else flat.push(s);
    }
  }

  return flat
    .filter(function (s) { return typeof s === "string"; })
    // strip a list marker prefix (1. / 2) / - / •) but NOT a leading figure like "45 of 50…"
    .map(function (s) { return s.trim().replace(/^\s*(?:\d+[.)]|[-•*])\s+/, "").replace(/^["']|["']$/g, "").trim(); })
    .filter(function (s) { return s && !looksLikeJson(s) && s.length >= 15 && s.length <= 400; })
    .slice(0, 3);
}
