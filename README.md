# Public source snapshot

This repository preserves an earlier DigiPrime website implementation for engineering review. It is not the complete current production source or an instruction to redeploy the live site. Current publication uses the private, gated publishing workflow.

See the [systems portfolio](https://github.com/ericbagnes/ai-systems-portfolio) for readable build explanations and current scope labels. Install the local secret guards with `python3 tools/secret_guard.py install`; see [SECURITY.md](SECURITY.md). Historical implementation notes follow.

# digiprime-landing

The real `digiprime.ai` site for the AI-automation consultancy brand (Eric Bagnes, personal
brand — see `context/ai-automation-offer.md` / `ai-automation-icp.md`). Deployed as a Cloudflare
**Worker with static assets** — not classic "Cloudflare Pages." Wrangler 4.x actively steers new
deployments toward this path (a `wrangler pages deploy` attempt on 2026-07-26 failed and told us
to use `wrangler deploy` with a `wrangler.jsonc` instead — see the "Why Workers, not Pages" note
below).

## Rebuilt 2026-07-27 — now the "DigiPrime" concept site, multi-page, real URLs per case study

Eric asked to replace the original single-page offer copy with the design/content from an
exploratory Claude Artifact he'd separately had built
(`https://claude.ai/code/artifact/57e659bc-c47a-457a-9f0a-8bb294535f08` — "DigiPrime — AI
Automation, Engineered Like Infrastructure": an animated Trigger→Workflow→Agent→Tool→Human-Gate→
Output canvas diagram, an "Approach/Proof/Fit/Engage" structure, and 5 case-study write-ups) and
make sure the nav actually works. Two real problems were found and fixed while doing this, not
just a copy-paste:

1. **The artifact was a single-file hash-routed SPA** (`#case-study-kpi-reporting` etc. toggling
   hidden `<div>`s via JS). Google can't index hash fragments as separate URLs, so the 5 case
   studies would never have shown up in search individually — same SEO gap flagged in the
   audit that started this. **Rebuilt as 7 real static pages** instead: `/`,
   `/case-studies/`, and one real directory per case study
   (`/case-studies/<slug>/index.html`), each with its own `<title>`, meta description, canonical
   tag, OG/Twitter tags, and a `CreativeWork` JSON-LD block. `sitemap.xml` lists all 7 URLs.
2. **The mobile nav was genuinely broken** — `.nav-mobile-links { display: none }` under
   `max-width: 760px` with no hamburger/toggle anywhere in the markup, so on any phone-width
   screen the 5 nav links (and the "Start a conversation" CTA, on the sub-760px cutoff) just
   disappeared with no way to reach them. Added a real hamburger button (`assets/nav.js` +
   CSS dropdown panel in `assets/style.css`) — verified working with an actual click-through
   screenshot via the Chrome DevTools Protocol (not just "the code looks right"; see the
   debugging note below on why plain `--screenshot` flags were misleading here).

**Site structure now:**
```
public/
  index.html                                  ← home (hero, approach, proof, fit, engage, contact)
  case-studies/index.html                     ← case studies index
  case-studies/agentic-ops-os/index.html
  case-studies/n8n-lead-intake/index.html
  case-studies/self-healing-monitoring/index.html
  case-studies/email-automation/index.html
  case-studies/kpi-reporting/index.html
  assets/style.css                            ← shared CSS (extracted from the artifact's inline <style>)
  assets/fonts/jb-mono.woff2, public-sans.woff2  ← extracted from base64 data URIs to real files
  assets/nav.js                                ← mobile hamburger toggle
  assets/pipeline.js                           ← canvas animation (home page only)
  assets/og-image.png, icon-512.png, favicon-*.png, apple-touch-icon.png  ← generated to match
    the site's actual ink/paper/accent palette and real JB Mono / Public Sans fonts (Pillow +
    the extracted font files, not a generic system font)
  sitemap.xml, robots.txt
```

Content/copy itself is reused verbatim from the artifact (no invented claims) — only the
delivery mechanism (real pages vs. hash routes) and the mobile nav changed. Nothing here re-adds
the old single-page offer copy; that version is superseded, not preserved elsewhere in this repo.

**Debugging note — headless Chrome screenshot viewport quirk:** `chrome --headless --window-size=
390,844 --screenshot=...` silently lays the page out at a **500px** viewport regardless of
`--window-size`, then crops the output PNG to the requested dimensions — this looked exactly like
a real mobile overflow bug (text cut off at the right edge) until checked with a proper viewport
override. Real mobile verification needs the DevTools Protocol directly
(`Emulation.setDeviceMetricsOverride` over the debugger websocket, `chrome --remote-debugging-port
--remote-allow-origins=*`), not the `--screenshot` CLI flag. Confirmed `document.documentElement.
scrollWidth === clientWidth` at a real 390px override — no actual overflow existed. Worth
remembering next time a `--screenshot`-based mobile check looks broken: rule out the tool before
the site.

## Lead capture backend (added 2026-07-27)

Every "Start a conversation" CTA (nav, a mid-page nudge after "Proof of work", and the final CTA
on all 7 pages) now opens a popup (`assets/popup.js` + CSS in `assets/style.css`) instead of a
`mailto:` link — the site is no longer 100% static. `wrangler.jsonc` now sets both `main: worker.js`
and `assets.binding: ASSETS`; `worker.js` intercepts `POST /api/lead` (creates/updates a HubSpot
contact — `lead_source=website`, `sequence_step=0` on first submit, name-only update on repeat
submits so an in-progress sequence never resets) and falls through to `env.ASSETS.fetch(request)`
for every other request, so the static site's behavior is otherwise unchanged. The HubSpot private
app token is a **Cloudflare Worker secret** (`wrangler secret put HUBSPOT_ACCESS_TOKEN`), not
committed anywhere — redeploying doesn't touch it, but a fresh `wrangler deploy` on a machine that
never ran `secret put` won't have it set.

What happens after submission is the actual email sequence — see `workflows/lead_nurture.md` and
the `lead-nurture` skill. Full pipeline (popup → Worker → HubSpot contact → `tools/lead_nurture.py`
→ Gmail send) verified live end-to-end 2026-07-27 with a `test.lead.nurture@example.com` test
contact (still sitting in HubSpot as of this writing, clearly labeled — safe to delete once
confirmed, same as `hubspot_client.py --create-test-client`'s TEST records).

The footer's `eric.bagnes@gmail.com` mailto link was left as-is (a low-key direct-contact option,
not a primary conversion CTA) — only the prominent `.cta-btn` buttons that showed the raw email
were converted to popup triggers.

**Real incident, fixed same day (2026-07-27):** real submissions from Eric's own browser were
silently dropped — the form showed its normal "Got it" success message, but no HubSpot contact
was ever created. Root cause: the honeypot field (`.lead-hp`, named `company_website` at the
time) was hidden with `position: absolute; left: -9999px` rather than `display: none`. That
technique keeps the field in a non-zero-size bounding box, which some browser autofill engines
(matching the field name against known "company"/"website" categories) will still silently fill —
and `worker.js` treats *any* value in that field as a bot, returning a fake `{ok:true}` with zero
HubSpot write, by design (so real bots can't tell they were caught). Real users got the same fake
success. Fixed two ways, not just one: `.lead-hp` now uses `display: none` (which autofill
engines reliably skip), and the field itself was renamed to `hp_verify_x1` — a name with no
autofill-category match — since position alone wasn't the only vector. If a "form worked but no
lead shows up" report ever comes back, check the honeypot before anything else in the pipeline.

## Live status (as of 2026-07-27)

- **Live at https://digiprime.ai**, all 7 pages + the popup + `/api/lead` verified working
  post-deploy against the real site (curl and a real form submission, not just a clean deploy log).
  Cloudflare's edge briefly served stale 404s on some paths right after each deploy this session
  (seen with `sitemap.xml` earlier, and again with `/api/lead` right after the Worker script was
  added) — resolved within ~10 seconds on its own each time; treat a 404 in the first moments after
  a deploy as propagation lag, not a real bug, before debugging further.
- HubSpot Meetings booking link still isn't wired in anywhere — CTAs open the lead-capture popup
  now (see above) rather than linking to a booking page. Fine as-is: the popup email sequence ends
  with an explicit ask to reply and schedule a call.
- Retargeting pixels from the old single-page version were **not carried over** — this content
  didn't have them. Re-add per `context/ai-automation-funnel.md` section 2 if/when real Meta/
  LinkedIn IDs exist.

## Why Workers, not Pages

`wrangler pages deploy` on this Cloudflare account (wrangler 4.114.0, 2026-07-26) delegated to the
newer unified Workers deploy path and failed outright ("Missing entry-point to Worker script or to
assets directory"); re-running with `--force` to force the legacy Pages path then failed too
("The Pages project does not exist... Workers are the recommended way to deploy all new
projects."). Cloudflare's own CLI is actively pushing new static sites toward Workers + static
assets instead of Pages, so that's what this project uses — same free tier, same custom-domain
support, just a different config shape (`wrangler.jsonc` with an `assets` block instead of a Pages
project).

## Redeploying after an edit

```bash
cd "apps/digiprime-landing"
# Historical command removed: use the current gated publication workflow.
```

No separate build step for the static content — plain HTML/CSS/JS, `wrangler.jsonc` points
`assets.directory` at `public/` and `main` at `worker.js` for the `/api/lead` backend. There is no
source-of-truth build script for the page HTML checked into this repo (the multi-page split was
done with a one-off Python script in a session-scoped scratchpad, per the pattern noted in
`project_digiprime_case_studies_site` memory) — edit the files under `public/` directly for small
changes; for a structural rebuild, regenerate from the artifact URL above. `worker.js` itself is a
normal checked-in file, safe to edit directly.

If deploying from a machine that's never set the secret: `wrangler secret put HUBSPOT_ACCESS_TOKEN`
(paste the value from `.env/hubspot.env` in this repo) before `/api/lead` will work — `wrangler
deploy` does not manage secrets.

## Local preview without deploying

`cd public && python3 -m http.server 8080`, then open `http://localhost:8080/` — double-clicking
`index.html` directly won't work correctly anymore since pages now reference root-relative paths
(`/assets/...`, `/case-studies/...`) that need an actual server to resolve.

## Related

`context/ai-automation-funnel.md` · `context/ai-automation-offer.md` · `context/ai-automation-icp.md` ·
`context/ai-automation-case-studies.md` (source material for the 5 case-study pages) ·
`workflows/hubspot_crm_setup.md`
