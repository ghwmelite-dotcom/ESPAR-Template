// POST /api/rewrite — Workers AI helper (Qwen3.8-27B). Two modes:
//   mode:"target"     → rewrite a draft target into 2-3 SMART options (default)
//   mode:"competency" → 2 practical actions to strengthen a competency
// Guards: POST-only, input length cap, shared per-IP daily cap via KV.
// AI is additive; the page keeps offline tools as a fallback.

const MODEL = "@cf/qwen/qwen3.8-27b";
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
        "You are an appraisal coach for Department of Feeder Roads staff in the Ghana Civil Service, using the e-SPAR Staff Performance Appraisal system. Staff work in feeder road planning, maintenance supervision, project monitoring, administration, finance, HR, records and community engagement.",
        "An officer has self-rated on one of the seven core competencies.",
        "Give 2 concrete, practical actions the officer can take in their day-to-day directorate work to strengthen this competency.",
        "Make the actions realistic for a public officer; if the rating is low, keep them simple and foundational.",
        "Each action ONE short sentence of plain professional English, under 28 words, starting with a verb.",
        "Return ONLY valid JSON in the form {\"options\":[\"...\",\"...\"]} with exactly 2 actions. Output the JSON object directly — never nest it inside a string, and add no text, markdown or reasoning before or after."
      ].join(" ");
      user = "Competency: " + competency + "\nOfficer's self-rating: " + rl;
    } else {
      sys = [
        "You are an appraisal coach for Department of Feeder Roads staff in the Ghana Civil Service, using the e-SPAR Staff Performance Appraisal system. Ground suggestions in the officer's draft and role: feeder road planning, maintenance supervision, project monitoring, administration, finance, HR, records or community engagement. Do not assign engineering duties to support staff. Quantities are illustrative and must be agreed with the supervisor.",
        "Rewrite a vague or rough performance TARGET into SMART targets that read exactly like a real DFR officer's appraisal plan — concrete and grounded, never generic AI phrasing.",
        "SMART = Specific, Measurable, Achievable, Realistic, Time-framed.",
        "STYLE RULES — follow every one:",
        "(1) Start with a concrete action verb and a specific deliverable (e.g. 'Prepare the directorate's quarterly report', 'Digitise active files', 'Hold sensitisation sessions') — not a vague aim.",
        "(2) Include a real quantity tied to that deliverable: a count of records, files, sessions, visits or reports, or a percentage shown WITH its figures (e.g. 'at least 4 sessions', '3,000 records', '45 of the 50 activities (90%)'). Choose a realistic number the officer can adjust.",
        "(3) Name who it is reported to — the Supervisor or the Director.",
        "(4) Give SPECIFIC calendar dates. Preserve any explicit year and deadline supplied in the draft; otherwise use dates in the 2026 worked-example cycle. NEVER write 'each month', 'every month', 'the 15th of each month' or any rolling deadline.",
        "(5) BANNED words — never use any of: accurate, timely, effective, effectively, efficient, efficiently, properly, regularly, on time, as and when, appropriately, ongoing, or hollow claims like '100% accuracy'.",
        "(6) Plain professional English, ONE sentence, under 40 words. Keep each rewrite on the SAME topic as the draft.",
        "Give 2 or 3 DISTINCT rewrites of the same draft, each with a different deliverable, figure and deadline.",
        "Return ONLY valid JSON in the form {\"options\":[\"...\",\"...\",\"...\"]} with 2 or 3 options. Output the JSON object directly — never nest it inside a string, and add no text, markdown or reasoning before or after."
      ].join(" ");
      user = (focusArea ? ("Focus area: " + focusArea + "\n") : "") + "Draft target: " + draft;
    }

    // Few-shot examples steer the model to the worked-example house style
    // (concrete deliverable + real figure + named recipient + specific 2026 date).
    const messages = [{ role: "system", content: sys }];
    if (mode === "target") {
      messages.push(
        { role: "user", content: "Draft target: improve reporting and submit on time" },
        { role: "assistant", content: '{"options":["Prepare the DFR regional office\'s quarterly project-status reports and submit them to the Supervisor by 15 April 2026, 15 July 2026, 15 October 2026 and 15 January 2027.","Compile the DFR regional office\'s annual implementation report and submit it to the Director by 31 January 2027.","Submit 4 quarterly service-delivery reports for the DFR regional units to the Supervisor in April, July, October and December 2026."]}' },
        { role: "user", content: "Draft target: engage stakeholders regularly" },
        { role: "assistant", content: '{"options":["Hold at least 4 sensitisation sessions with staff and stakeholders on the DFR maintenance schedules and complaint channels, and report to the Supervisor in March, June, September and December 2026.","Organise one annual stakeholder forum on the DFR regional office\'s maintenance programme and submit a report to the Director by December 2026.","Collaborate with at least 2 district works offices on maintenance reporting and report outcomes to the Supervisor by December 2026."]}' },
        { role: "user", content: "Draft target: submit monthly returns on time" },
        { role: "assistant", content: '{"options":["Submit the DFR regional office\'s expenditure returns to the Supervisor by 5 April 2026, 5 May 2026, 5 June 2026 and 5 July 2026.","Prepare quarterly consolidated budget-monitoring returns for the DFR regional office and submit them to the Supervisor by 15 April 2026, 15 July 2026, 15 October 2026 and 15 January 2027.","Compile the half-year and annual activity budget-monitoring returns for the DFR regional office and submit them to the Director by 31 July 2026 and 31 January 2027."]}' }
      );
    }
    messages.push({ role: "user", content: user });

    let ai;
    try {
      ai = await env.AI.run(MODEL, {
        messages: messages,
        max_completion_tokens: 2048,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        temperature: 0.3
      });
    } catch (e) {
      return json({ error: "The AI is busy right now — please use the offline checker." }, 502);
    }

    const choice = ai && Array.isArray(ai.choices) ? ai.choices[0] : null;
    const resp = choice && choice.message && choice.message.content != null
      ? choice.message.content
      : ai ? (ai.response != null ? ai.response : ai.result) : null;
    let options = normalizeOptions(resp);
    if (mode === "target") options = preferHouseStyle(options);
    if (!options.length) return json({ error: "Could not produce a clean rewrite — please use the offline checker." }, 502);
    return json({ options: options });
  } catch (e) {
    return json({ error: "Something went wrong." }, 500);
  }
}

// Reject options that still carry AI tells: rolling deadlines ("each month",
// "the 15th of each month") or banned filler ("accurate", "timely", "on time"…).
const HOUSE_REJECT = /\b(?:each|every)\s+(?:month|week|quarter|fortnight|day)\b|\bthe\s+\d{1,2}(?:st|nd|rd|th)?\s+of\s+(?:each|every)\b|\b(?:accurate|timely|effective(?:ly)?|efficient(?:ly)?|properly|regularly|appropriately|ongoing)\b|\bon\s+time\b|\bas\s+and\s+when\b|100%\s*accuracy/i;

// Keep only clean options; if every option is flagged, keep the original set
// rather than fail (the page already tells users to check the wording).
export function preferHouseStyle(options) {
  const clean = (options || []).filter(function (o) { return typeof o === "string" && !HOUSE_REJECT.test(o); });
  return clean.length ? clean : (options || []);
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
