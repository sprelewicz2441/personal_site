# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Scott R. Prelewicz's personal site: a static two-page site (`index.html` landing page, `resume.html` full résumé) with no build step, no package manager, and no test suite. Pages render client-side; the only server code is the small Cloudflare Pages Functions backend for the DM widget (see "Chat / inbox backend").

## Running it

There's no dev server or build command. Open `index.html` / `resume.html` directly in a browser, or serve the directory statically, e.g.:

```
python3 -m http.server
```

There is no linter or test command configured for this repo (the `oxlintrc.json` under `styles/` is metadata for the vendored design system, not a project lint config — see below).

## Homepage v2 (2026-12-02)

`index.html` is now **plain static HTML** (no `dc` runtime, no `support.js`); content was generated once from the old `Component` data, so edit the HTML directly. Styles: `styles/home.css` (dark-first tokens, `[data-theme="light"]` variant); behavior: `site.js` (hero flow-field canvas, weight-reactive headline, ⌘K command menu, marquee, counters, theme toggle). Widget styles live in `styles/chat.css` (shared by index, resume, admin). `resume.html` still uses the `dc` runtime + `styles/site.css` (only recolored). The Amazon Music playlist tile and the ⌘K entries link to the public playlist URL. Sections below describing `index.html` as a `dc` page are outdated for the homepage.

## Architecture

### The `dc` component runtime (`support.js`)

`support.js` is a **generated, vendored runtime** — its header says `GENERATED from dc-runtime/src/*.ts — do not edit`. The `dc-runtime` TypeScript source isn't part of this repo, so treat `support.js` as a black box: never hand-edit it.

Both HTML pages follow the same pattern the runtime expects:

- The whole page body is wrapped in `<x-dc>...</x-dc>`.
- A `<helmet>` block (optional; the redesigned pages no longer use one) holds things that belong in `<head>` — the runtime hoists this into the real document head at boot.
- Template expressions use `{{ expr }}` interpolation against a `vals` object returned by the page's component.
- Conditional rendering uses `<sc-if value="{{ cond }}" hint-placeholder-val="{{ staticFallback }}">...</sc-if>`. The `hint-placeholder-val` is the value shown while the page is streaming/hydrating, before real state is available — always keep it in sync with a sensible default.
- List rendering uses `<sc-for list="{{ array }}" as="item" hint-placeholder-count="N">...</sc-for>`.
- Each page ends with `<script type="text/x-dc" data-dc-script data-props="...">` containing `class Component extends DCLogic { ... }`. This is the page's actual logic: `state`, data arrays (e.g. `workCards`, `faqs`), lifecycle methods (`componentDidMount`/`componentWillUnmount`), event handlers, and a `renderVals()` method that returns the `vals` object the template's `{{ }}` expressions read from.
- The `data-props` JSON attribute declares the page's editable props (with `editor` type, `default`, and `section`) — e.g. `defaultTheme`, `showSelectedWork`, `heroPhotoGrayscale`, `resumeUrl` on `index.html`.

To change page content or behavior, edit the `class Component extends DCLogic` block (and its matching template markup) in `index.html` or `resume.html` directly — there's no separate data/config file.

### Styling (`styles/`)

- `styles/site.css` is the active stylesheet for both pages (loaded from the real `<head>`, alongside Geist / Geist Mono from Google Fonts). It holds the design tokens (`:root` for light, `[data-theme="dark"]` for dark) and all component classes (`.hdr`, `.panel`, `.tl-*` career timeline, `.split`, `.ledger`, `.work-item`, `.job`, `.game`, `.svc`, `.faq`, `.contact-panel`, `.r-*` for the résumé page). Edit styles here, not inline.
- Look and feel (redesigned 2026-12): cool paper background, ink-indigo text, cobalt accent used for links/markers; one dark "instrument" panel (the career timeline in the hero) and dark game/contact panels. Black pill buttons. No all-caps eyebrow labels, no numbered markers on non-sequences.
- The hero career timeline is driven by the `timeline` array in `index.html`'s `Component` (decimal start/end years on a 1998-2026 axis, positions computed in `renderVals`). Bars animate once on load; disabled under `prefers-reduced-motion`. Axis tick positions are hard-coded percentages in the markup and must match `_axis` (start 1998, span 28).
- Legacy, **no longer linked**: `styles/styles.css`, `styles/_ds_bundle.js`, `styles/_ds_manifest.json`, `styles/_adherence.oxlintrc.json`, `styles/readme.md` (the old vendored "Modernist" design system). Safe to delete; kept for reference.

### Theming

Both pages support light/dark mode via a `data-theme` attribute on the root wrapper div, toggled at runtime (`toggleTheme` in the `Component` class) and initialized from the `defaultTheme` prop. Dark-mode values live in the `[data-theme="dark"]` block of `styles/site.css`. Initial theme: saved choice in `localStorage('theme')`, else the OS `prefers-color-scheme`, else the `defaultTheme` prop.

## Deployment & hosting

**Deployed and live**: this repo (`github.com/sprelewicz2441/personal_site`) is a **Cloudflare Pages** project named `personal-site` (Framework preset: None, no build command, build output directory `/` — plain static files, no backend/build step), connected via the Cloudflare Pages GitHub App scoped to just this repo, auto-deploying on every push to `main`. Live at `https://personal-site-999.pages.dev`, confirmed live 2026-08-08. **`git push origin main` is the deploy step** — no separate deploy command or dashboard action needed.

Chose Cloudflare Pages over Render (the pattern used for `kat_trap`/`kpground`) because this site has no backend planned, ever — Render was picked there specifically to keep future Rails/Django game backends on one consistent compute provider, which doesn't apply here. Cloudflare Pages custom domains are free (no per-domain billing like Render's Hobby-plan 2-domain cap), and DNS management would live in the same place as hosting if a custom domain is added later.

Custom domain: `https://scottprelewicz.com` (and `www.`), registered at GoDaddy, set up 2026-12-02. GoDaddy nameservers point to Cloudflare (`cris`/`jean.ns.cloudflare.com`); DNS lives in the Cloudflare zone and the apex/`www` CNAMEs target `personal-site-999.pages.dev`. Contact email `hello@scottprelewicz.com` is a Cloudflare Email Routing forward to Scott's Gmail. The `*.pages.dev` URL still works.

### Head/meta notes

- Title, description, canonical, Open Graph/Twitter tags, favicons, and JSON-LD live in the **real `<head>`** of each page, not in `<helmet>`. The helmet is hoisted by JS, so link-preview scrapers (LinkedIn, Slack, iMessage) never see it. Keep SEO tags in the real head.
- Share image: `assets/og-image.png` (1200x630). `_headers`, `robots.txt`, `sitemap.xml` are served from the repo root.

### Chat / inbox backend

- Widget: `chat.js` (vanilla JS, loaded on both pages). Any element with `data-chat-open` opens it. Visitors give name + email + message; the thread id lives in `localStorage` and the widget polls for replies.
- API: Cloudflare Pages Functions in `functions/` (`api/chat.js` public; `api/admin/*` behind `_middleware.js`, which verifies the Cloudflare Access JWT and **fails closed** if `TEAM_DOMAIN` / `POLICY_AUD` are unset). Storage: KV namespace `CHAT` (binding in `wrangler.toml`). Spam guards: honeypot field, per-IP throttle, length/email validation.
- Inbox: `/admin/` (`admin/index.html`), meant to sit behind a Cloudflare Access application covering `/admin*` and `/api/admin*`. Access app "Site inbox" exists (policy `me`: allow Scott's email only); `TEAM_DOMAIN` / `POLICY_AUD` are set in `wrangler.toml`.
- Alerts: `workers/notify/` is the `chat-notify` Worker (Email Routing `send_email`), bound to Pages as `NOTIFY`; it emails Scott on a new thread. The recipient is passed at deploy time via `NOTIFY_TO` (`workers/notify/deploy.sh`) and is intentionally not committed.
- Local dev: `npx wrangler pages dev .` (uses a local KV).

### Content notes

- `assets/scott-photo.jpg` and `assets/Scott-Prelewicz-Resume.pdf` are referenced directly by path from `index.html`/`resume.html`.
- Structured data (`application/ld+json` for `Person` and `FAQPage`) in `index.html`'s real `<head>` is duplicated content from the FAQ list in the `Component` class — keep both in sync if editing FAQ copy.
