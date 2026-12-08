# E-SPAR Interactive Training — Configurable Institution Platform

## Current training: Department of Feeder Roads

The page is configured for **Department of Feeder Roads (DFR) staff**, attending
**virtual training on Tuesday, 8 December and Wednesday, 9 December 2026**.
The welcome includes a suggested two-day route and virtual participation guidance.
Session times and the meeting link are supplied separately by the organisers.

The worked example follows a fictional DFR Schedule Officer supporting a regional
office in the 2026 appraisal year. Separate technical and support-role examples
show how to draft targets for the next planning cycle. All quantities and scores
are illustrative. The printable certificate records Knowledge Check completion;
practice is self-reported and virtual-session attendance is confirmed separately.

The learning aids include four draft-and-review exercises, an eleven-step
full-cycle practical checklist, a five-question starting diagnostic, a final quiz
with guaranteed core-topic coverage, troubleshooting, a printable quick reference
and a downloadable worksheet. The appraiser leads end-year assessment and awards
official scores; appraisees supply required inputs and respond to the assessment.

See [the adaptation brief](docs/dfr-training-2026-12-08.md) for scope and sources.

A static interactive training platform on the **Staff
Performance Appraisal System** and **e-SPAR** for officers of the Ghana Civil
Service.

This is a finished, ready-to-deploy platform. The appraisal mechanics (the 7
competencies, scoring, the appraisal cycle, quizzes, and the AI SMART-target
rewrite) are identical across the whole Civil Service and are fixed. Only the
institution **identity**, **mandate**, the **welcome line**, and the **worked
example** are configured per institution — and almost all of that is driven by a
single `CONFIG` block.

The core lessons are in `public/index.html`. DFR learning aids use
`public/training-tools.js` and `public/training-tools.css`. There is no build step.

---

## Configuring the platform for an institution

The core institution content is configured in two places:

1. The **`CONFIG` block** — for identity, mandate, framework line and welcome.
2. The **WORKED EXAMPLE zone** — for the deep, persona-driven appraisal example.

For another training, also review the session plan, exercises in
`public/training-tools.js`, and the two DFR take-away resources listed below.

### 1 · The `CONFIG` block

Near the top of `public/index.html`, inside `<head>`, there is a clearly-marked
block:

```js
/* ▼▼▼  INSTITUTION CONFIG — EDIT THIS BLOCK TO RE-BRAND  ▼▼▼ */
const CONFIG = { ... };
/* ▲▲▲  END INSTITUTION CONFIG  ▲▲▲ */
```

On page load, `applyConfig()` reads `CONFIG`, sets the document title and meta
description, then walks every element marked `data-cfg="<key>"` and replaces its
text (or its HTML, if the element also has `data-cfg-html`). This preserves the
DOM and all event listeners — nothing else needs to change.

| Field | What it controls |
|---|---|
| `abbr` | The short institution abbreviation in the brand header (e.g. `GCS`). |
| `title` | The browser tab title (`<title>`) and the document title. |
| `metaDesc` | The `<meta name="description">` used by search engines and link previews. |
| `brandSubtitle` | The full institution name shown under the brand in the header. |
| `heroSub` | The audience phrase in the hero subtitle ("A guided course for **…**"). |
| `purposeLink` | The possessive used in "links your daily job to **…** national mandate". |
| `serviceObjective` | The institution's mandate paragraph in the Objectives section (HTML allowed). |
| `frameworkLine` | The line describing how the cross-service framework applies to your institution. |
| `institutionTier` | The institutional level in the planning-tier diagram (Directorate / Division / Unit Action Plans). |
| `welcome` | The hero date/welcome banner line (HTML allowed). |
| `footer` | The site footer line (HTML allowed). |

To configure, edit the values in `CONFIG`. Fields whose markup uses
`data-cfg-html` (`serviceObjective`, `welcome`, `footer`) may contain inline
HTML such as `<b>` or `<span>`; the rest are plain text.

### 2 · The WORKED EXAMPLE zone

The training contains one continuous, hand-built worked example following a single
officer through Planning → Mid-year → Self-assessment → End-year. Because the same
targets are re-worded differently in each phase and must stay internally
consistent, this is **not** driven by `CONFIG` — it is plain HTML you edit
directly.

Find it in `public/index.html` between the comments:

```html
<!-- ▼ WORKED EXAMPLE — edit freely for your institution -->
...
<!-- ▲ END WORKED EXAMPLE -->
```

The platform ships with a **Schedule Officer in a directorate** persona built
around five focus areas:

1. **Core Mandate Delivery**
2. **Human Resource Management & Staff Development**
3. **Information, Records & Data Management**
4. **Stakeholder Engagement & Public Education**
5. **Corporate Performance, Reporting & Budget**

Replace the target wording, status notes, scores and comments with an example that
fits your institution. Keep each target's wording consistent wherever it reappears
across the four phases. The AI-rewrite sample drafts and the competency behaviour
examples live in the `<script>` section further down and can be edited the same
way.

---

## Local preview

It is a static file — open `public/index.html` in a browser, or serve the folder:

```bash
npm ci
npm run dev
```

The AI SMART-target rewrite (`functions/api/rewrite.js`) requires the Workers AI
binding and KV namespace defined in `wrangler.toml`; the rest of the training
works offline.

---

## Deploy (Cloudflare Pages)

The platform deploys to the Cloudflare Pages project
**`espar-training-template`** via direct upload:

```bash
npm run deploy
```

> The Pages config does not support `account_id`. Set
> `CLOUDFLARE_ACCOUNT_ID` in your environment to the target account before
> running wrangler (see the note in `wrangler.toml`).

After configuring `CONFIG` and the WORKED EXAMPLE zone, re-run the deploy command
to publish your institution's version.

### Custom domain

The live platform is served at **`espar-training.ohcsghana.org`** (with
`www.` redirected to the apex host). The domain is **hardcoded in four places**
because crawlers don't run the `CONFIG` script — if you re-brand or move domains,
update all four:

- the canonical / Open Graph / Twitter meta block in `public/index.html`
  (between the `▼ Canonical domain` and `▲ end canonical/preview meta` comments),
- `public/_redirects` (the `www` → apex redirect),
- `public/robots.txt` (the `Sitemap:` line), and
- `public/sitemap.xml` (the `<loc>`).

---

## Project layout

```
public/index.html        Core lessons (edit CONFIG + WORKED EXAMPLE here)
public/training-tools.js DFR diagnostic, exercises, status and learning aids
public/training-tools.css Styles for the DFR learning aids
public/sidebar.js        Persistent desktop rail and accessible mobile drawer
public/sidebar.css       Sidebar layout, transitions and reduced-motion support
public/dfr-quick-reference.html Printable roles, cycle, evidence and scoring guide
public/dfr-practice-worksheet.txt Downloadable blank full-cycle worksheet
public/favicon.png       Favicon (institution-agnostic)
public/_headers          HTTP headers (institution-agnostic)
public/_redirects        www -> apex canonical redirect (domain-specific)
public/robots.txt        Crawler rules + sitemap pointer (domain-specific)
public/sitemap.xml       Single-page sitemap (domain-specific)
functions/api/rewrite.js Workers AI endpoint for the AI SMART-target rewrite
wrangler.toml            Cloudflare Pages / Workers AI / KV configuration
```
