# Tithi (SIP Date Planner)

A static web app that answers "what is the best day of the month to do a SIP for fund X?"
with one concrete date, and grades its own confidence honestly.

**The product changed on 2026-09-21.** The date is now simply the SIP day with the greatest
full-history XIRR, chosen from all 28. The salary window, the buffer, and selection by
rolling-window rank are gone — removed deliberately, not lost. `PLAN.md` predates that
change and carries an amendment at its head saying which of its sections no longer hold;
read both before starting any phase.

**The look changed on 2026-10-22.** The app was redesigned into Organic — the design system of
the `Tithi Prototype.dc.html` mockup — with the user's explicit approval for the palette and
the fonts, which this file had until then fixed. Organic is a fifth palette in the theme
system below, and the default one: cream and terracotta in light, a warm charcoal in dark. The
four earlier palettes are still one click away, Marigold among them. Cabinet Grotesk and
Satoshi became Caprasimo and Figtree. The fund page was relaid out at the same time around a
single answer card. What did not change: the engine, the thresholds, the one-screen dashboard
rule, the performance budgets, and every rule under "Non-negotiable" below.

**The interface was cut back on 2026-12-29**, at the user's request, after an audit of every
screen. What it settled, so it doesn't creep back:

- **Each fact is on the page once.** The answer card holds the date, one chip, one sentence and
  three figures; the calendar holds the comparison with today or with the reader's own date; the
  sections hold the working. The glance strip, the today line, the rupee sentence and the numbered
  reason tiles said the same things again and are gone.
- **One word for each thing.** The pick is the "best date", never the "named day". The chip and the
  sentence under it are both written from `readingOf` in `src/lib/copy.ts`, and its labels are
  "Date barely matters", "Thin edge", "Date made a difference" and "Too early to tell". The
  artifact still says `verdict: "noise"`, and the thresholds behind it didn't move.
- **Terms are explained where they first appear**: XIRR and pp in the answer card's first figure.
- The theme and palette controls are in the footer. They are set once, and the header is for search.

Two halves that never mix:

- `/pipeline` — Node 22 + TypeScript, runs nightly, does all analysis, writes
  `/public/data/`.
- `/src` — Vite 6 + React 19 SPA. It fetches one precomputed fund JSON and renders it.

## Non-negotiable

- No backend, no database, no runtime XIRR for the headline answer
- Bisection for XIRR, never Newton-Raphson
- SIP dates 1–28 only
- The answer is the highest full-history XIRR of the 28, ties going to the earliest date
- `verdict: "noise"` is a correct result — never tune thresholds to avoid it
- Animate transform and opacity only
- Funds are ranked in exactly one place: the trending list (see below)

## What those mean in practice

- The runtime app never parses a NAV history. If a UI feature needs a number, the pipeline
  precomputes it into the fund JSON.
- Verdict thresholds are fixed: `spreadPp > 0.25` and `stability > 0.60`. Changing them, or
  the metrics feeding them, needs explicit user approval.
- Analysis code in `/pipeline/analysis/` is pure: no I/O, no `Date.now()`, no randomness.
  Write the test before the function. Kotak Mid Cap (119775) is the golden fixture and
  acceptance criterion 3 is the oracle: if the engine disagrees, the engine is wrong.
- Date math is UTC-only. Never construct a local-time `Date` in analysis code.
- Published NAV histories are cleaned before analysis (`PLAN.md` D21): single bad prints are
  dropped, and the series is cut at a re-denomination or a hole longer than 60 days. A fund
  whose history was cut carries `trimmedFrom` and is always reduced confidence, because the
  page must never present a truncated series as the fund's whole life.
- "Transform and opacity only" covers CSS too: no `transition-colors`, `transition-all`,
  shadow/height transitions or keyframes. Colour fills and rings are pre-painted overlays
  whose opacity animates. State changes that aren't animated are fine — which is exactly how
  the theme switch is allowed to exist at all.
- **Themes are static CSS, chosen by two attributes.** Light and dark × five palettes (four, until Organic joined as the default on 2026-10-22), added
  2026-09-27 at the user's request (PLAN.md's amendment at its head). `<html>` carries
  `data-theme` and `data-palette`; `src/styles/index.css` holds all ten blocks, generated from
  the table in `src/lib/theme.ts` by `pnpm theme:css`. Nothing paints the page's colours from
  JavaScript, and the switch is never animated. Two values do leave the table at runtime, both
  because CSS can't carry them: the palette swatches, which have to preview palettes that aren't
  active, and the `theme-color` meta, which the browser's toolbar reads as a literal. The inline script in `index.html`'s head sets both attributes
  before the first paint — a dark page that starts white is the failure this design exists to
  prevent — and `theme-stylesheet.test.ts` fails if that script, the stylesheet and the table
  drift apart. The token names are unchanged, so components still say `bg-raised` and
  `text-mute-text`; two were added, `--up` and `--down`, for the calendar's fills, because a dark
  theme needs a deep fill under near-white numerals while `--teal` and `--loss` have to stay
  readable as text. A chart that reads the tokens into a canvas takes `useThemeKey()` in its
  effect's dependencies, or it keeps the colours of the theme it was drawn in.
- **Marigold light is the palette that shipped, to the digit, and D15's ratios are its floor** —
  still, though Organic is now the default. `theme.test.ts` holds every pair in all ten combinations to AA where Marigold light reaches
  AA, and to Marigold light's own figure where it doesn't. Changing a Marigold light value is
  changing an approved D-item and needs the user. Adding a palette means adding a column that
  passes, and running `pnpm theme:css`.
- Under `prefers-reduced-motion: reduce` the reveal sequence doesn't run at all.
- **Ranking funds was allowed on 2026-09-22, by the user, for one feature.** Until then "no
  fund ranking, ever" was a non-negotiable. The one ranked list is the search box's trending
  list: the five funds whose NAV rose most over the past month, computed nightly
  (`pipeline/analysis/momentum.ts`), written to `/data/trending.json`, and shown only when the
  empty field is clicked. It is labelled with what it measures ("biggest NAV gains over the
  past month"), because "trending" can never honestly mean popular: visit analytics (below)
  measure the site, and nothing they record ever reaches the data or the ranking. Everything else stays unranked: typed search matches are ordered by text
  relevance only, and the fund page never compares funds. Copy still never says "best fund",
  "top performing" or "recommended fund" — `scripts/check-rules.ts` still bans those, and
  "best" stays fine of a DAY.
- The theme is a preference, not state: local storage only, never the URL, and never an input to
  the answer. The URL is `/f/{code}` and carries no state beyond which fund is shown.
- **Everything a crawler reads comes from `src/lib/seo.ts`**, which is pure and shared by
  `scripts/prerender.ts` and the running app — a title format that drifts between the two is a
  bug nobody sees until a share preview contradicts the tab. The prerender writes `robots.txt`,
  `sitemap.xml` and `funds.html` alongside the 1002 pages, and `404.html`, which Vercel serves
  with a real 404 at any path it has no file for. Never rewrite `/f/:code` to the home page in
  `vercel.json`: every covered fund has its own file, so such a rule only ever answers made-up
  codes, with a 200 and the home page's canonical (`tests/rules/hosting.test.ts`).
- **Every fund page's title and description state that fund's own answer.** 1001 pages sharing a
  sentence is a duplicate-content signal, not a keyword win, and `tests/rules/seo-corpus.test.ts`
  sweeps all of them for a collision. AMFI publishes a few schemes under a name it shares with
  another scheme code; those pages, and those directory rows, name their scheme code so two URLs
  don't go out under one title. The set is computed from the index at build time, never hard-coded.
- **`/funds` is the directory, and the only reason the fund pages are not orphans.** The search
  box needs JavaScript, so before it a crawler could reach the home page and stop. It is
  alphabetical by category and by name, carries no figures, and is not the one ranked list
  CLAUDE.md allows — that is still the trending five, and nothing else.
- **Structured data describes only what the page shows.** The home page's questions live in
  `src/lib/faq.ts`, are in the prerendered HTML in full, and are marked up from the same list. Each
  is a native `<details>` row (`components/details-row.tsx`), as each category on `/funds` is:
  closed content that a crawler reads and a reader can open is allowed, content nobody can reach is
  not. There is no `FAQPage` on a page without an FAQ, no rating, no review, and no `SearchAction`, because there
  is no URL that takes a query string. Marking up invisible content is how a site loses rich
  results rather than earning them.
- The published data is kept out of the index by `X-Robots-Tag: noindex` in `vercel.json`, never by
  a `Disallow` in robots.txt: a URL Google cannot fetch is one it can still list without content.
- SEO is not a promise about a head term. "Mutual fund", "investment" and "SIP" are won with
  links, brand and time; what these pages can win is the question they answer, which is why the
  titles name the fund and the date rather than repeating a generic phrase 1001 times. No Redux, Zustand,
  React Query or auth. **Analytics were allowed on 2026-10-28, by the user:** Vercel Web Analytics and
  GA4, both started from `src/lib/analytics.ts`, only on the production maxrecursion.dev domain, GA4
  only with `VITE_GA_MEASUREMENT_ID` set, and with analytics storage denied by default in the EEA, the
  UK and Switzerland. No other analytics SDK, and no custom events.
- The compliance footer and visible `navAsOf` appear on every page.
- **The grid and the answer are the same number now, and that is worth protecting.** Cells print
  each date's full-history XIRR and the best date is the greatest of them, so the picture and the
  sentence cannot disagree. They used to: the pick ran on `meanPct` — average rank across rolling
  3-year windows — while the cells showed XIRR, and on Parag Parikh Flexi Cap the page named the
  24th while the 28th showed the higher figure. That confused a reader badly enough to be worth
  recording. `meanPct`, `topQ` and `w` are still published and still discussed in "How confident
  is this?", but nothing may put them back into the selection without changing the headline too.
- The shading is a comparison to today, not a ranking of the month. Today's date in Asia/Kolkata,
  clamped to the 28th, is the baseline and paints neutral; dates above it are sage and below it
  terracotta. Each direction scales to its own extreme, so the deepest terracotta is the month's
  worst date even when they span a hundredth of a point and the sages span a third of one.
- There is no salary window, no buffer and no `?salary=`/`?buffer=`. Old links still resolve —
  the query string is ignored rather than redirected — and nothing in the URL changes the answer.
- **The calendar is clock-dependent, so it renders after mount, never in the prerendered
  HTML**, with its height reserved so nothing shifts. Dates 29–31 appear inert and carry no
  data: SIP dates are 1–28, which is the whole reason the engine stops there. It shows this
  month and no other. The three-months-ahead arrows were dropped on 2026-10-22 at the user's
  request: every figure in a cell is a full-history XIRR, identical in every month, so paging
  only re-dealt the same 28 numbers into different weekday columns.
- Rounding is a claim. `formatPp`'s floor exists so a real difference is never printed as
  "0.00", and a ticker must not sit on a zero inside a sentence — "ended ₹0 apart" was on
  screen for half a second before anyone noticed.
- **On large desktops (2xl, ≥1536px) the fund page is a one-screen dashboard.** Four columns
  (name over the answer card; the calendar; XIRR by date over what a missed instalment costs; how
  confident is this), every section held open, and the root font size scaled by
  `min(100vw / 120, 100vh / 60)` so the columns fill the screen rather than sitting in a
  corner. `e2e/wide.spec.ts` measures `scrollHeight ≤ innerHeight` at 1920×960, 2560×1320 and
  3840×2080 on the longest-copy funds; all 999 were swept at 1920×960 when it shipped, and all
  1036 again on 2026-12-29. It is
  still one fund per page. It uses the same DOM at every width — named grid areas in
  `.fund-grid` rather than the old `contents` wrappers plus `order-*` — so the prerendered page
  never jumps, and anything sized in pixels must scale with `useRootScale()`. A new section or
  longer copy has to be re-measured there.
- **The dashboard fits because the copy is short, not because it is folded.** Until 2026-12-29
  each card hid its paragraphs behind a second, inner toggle that existed only at 2xl. The
  paragraphs were cut to what the charts and the answer card don't already say, and now they are
  simply there at every width. A new sentence has to earn its line at 1920×960.
- **The prerendered stylesheet is inlined, never linked.** `scripts/prerender.ts` reads the
  built CSS and writes it into every page's `<head>` as a `<style>` tag. A linked stylesheet
  measured as 99% of LCP under real throttling — a render-blocking file, however small, costs a
  full round trip before anything paints. Don't reintroduce `<link rel="stylesheet">` for the
  main bundle without re-measuring (PLAN.md D13).
- **Caprasimo and Figtree are `font-display: optional`, not `swap`, and preloaded.** `optional` is
  what gets CLS to exactly 0 — `swap` left a measurable, if tiny, shift from the metric-matched
  fallback not being a pixel-perfect match (PLAN.md D13). The preload is what makes `optional`
  work: a face that isn't here for the first paint is never used on that page. Only Caprasimo was
  preloaded until 2026-12-29, so all body text was the Arial fallback, while Figtree still
  reported `status: "loaded"`, which only says the file arrived. `index.html` now preloads three
  files, and an e2e test asks the browser which font it drew the text with instead of asking for
  the status.
  They are self-hosted from `/fonts/v2/`, two subsets each, for the same reason the Fontshare
  pair was: a Google Fonts `@import` is a render-blocking request to a third origin. **Caprasimo has no ₹ and no
  minus sign (U+2212)**, although its published unicode-range claims both and this file used to say
  it had them: they fell through to whatever the device had. Two `@font-face` rules at the end of
  the family take those two characters from Figtree at weight 800. The fallback overrides were measured against Arial in a real
  browser, not taken from a table; an e2e test asserts all three faces resolve.
- Lighthouse CI runs with `throttlingMethod: "devtools"`, not the default `simulate`. Lantern's
  simulation attributed most of this page's LCP to script-parsing time it estimated from bundle
  size, without knowing the content is prerendered and paints before the deferred module script
  runs at all — a real trace (`total-blocking-time: 0`) contradicts it directly. Don't switch
  back to `simulate` without re-measuring against a real trace first (PLAN.md D13).

## Facts verified in Phase 0 research

Evidence is in `docs/research/phase-0/`. These are observed facts, not design choices.
The design choices built on them are the D-items in `PLAN.md` §0. The user approved all of
them on 2026-09-15, so `PLAN.md` is the source of truth.

- Engine conventions in `PLAN.md` §4 reproduce criterion 3 on NAV data frozen at
  2026-09-11 (`docs/research/phase-0/fixtures/119775.nav.json`). Kotak's stability is
  0.545 under the pinned split rule but ranges ~0.51–0.67 across other month-set and split
  choices. Changing either can flip its verdict.
- XIRR bisection must check that NPV has opposite signs at −0.99 and 3.0. Without that
  check, the loop silently returns a bracket end instead of null.
- Motion 12 (observations from Phase 0; the library was removed in Phase 6, and these are kept
  only in case it is ever reconsidered):
  - `layoutId` needs `domMax`; under `domAnimation` it does nothing.
  - Separate `x`/`y`/`scale` keys run on the main thread; `opacity` and full `transform`
    strings go to WAAPI.
  - Motion doesn't manage `will-change`.
  - `reducedMotion="user"` still animates opacity.
- Hosting is **Vercel only**, at https://tithi.maxrecursion.dev, since 2026-12-29 at the user's
  request. Cloudflare Workers ran the site before and mirrored it after (PLAN.md D20, superseded),
  so don't bring back `wrangler` or a `_headers` file. `vercel.json` is the whole configuration.
  Measured on the live site:
  - `/f/{code}` serves `f/{code}.html`. The `.html` form and a trailing slash both 308 to it.
  - A path with no file gets `404.html` with a real 404, and a missing `/data/**.json` is the same.
    It still takes any header rule it matches, so a missing fund file is a 404 marked immutable.
    The version in its path is what retires it.
  - `scripts/serve.ts` reproduces those rules from `vercel.json` for the e2e suite, Lighthouse and
    `pnpm preview`. `E2E_BASE_URL=https://tithi.maxrecursion.dev pnpm e2e` runs the same specs
    against the real thing, and both must pass.
- Fontshare's licence (ITF FFL 2.0) — applied to Cabinet Grotesk and Satoshi, which the
  2026-10-22 restyle replaced. Kept because it is the reason the fetch-at-build mechanism
  exists, and it applies again the moment a Fontshare face comes back:
  - forbids subsetting or converting the fonts without ITF's written consent
  - forbids redistributing them through a public repository, and this repo is public
  - Cabinet Grotesk has no tabular figures; Satoshi has no ₹ glyph
  - Caprasimo and Figtree are SIL OFL 1.1, which permits all of the above; they are still
    fetched at build and gitignored, because one mechanism for fonts beats two. Caprasimo has
    one weight only — never pair it with `font-bold`, which only synthesises a smear.
- mfapi returns HTTP 200 with empty data for unknown scheme codes.

## Stack is fixed

Vite 6, React 19 + strict TS, shadcn/ui (Radix), Tailwind CSS v4 (`@theme`), uPlot (never
shadcn charts or Recharts), ApexCharts, React Router v7 declarative mode, Vitest, Playwright,
pnpm. Don't add dependencies outside this list without asking.

**ApexCharts is lazy, always.** Added 2026-09-22 at the user's request for the confidence
gauges, the stretches-led columns and the what-matters bars (`src/components/charts/`). The
gauges and the bars have since become plain markup, so only the stretches-led columns still use
it, from `apexcharts/core` plus the `bar` entry. That is still ~160 KB gzipped, which is more than
the rest of the app. It is reached only through the dynamic `import()` in
`charts/apex.tsx`, from chart files that `disclosures.tsx` loads with `lazy()`, inside sections
Radix doesn't render until opened. Never import it statically. `.size-limit.cjs`'s unchanged
115 KB "Initial JavaScript" check is what catches it if someone does, and an e2e test asserts
no Apex request happens before a section opens. Its animations are off, and
`src/styles/index.css` holds its injected transitions to opacity. uPlot still draws
"XIRR by date".

**No animation library.** The reveal is hand-written on WAAPI in `src/components/animated.tsx`,
with springs solved in `src/lib/spring.ts` and compiled to CSS `linear()` easings, and the
schedule and its controller in `src/lib/sequence.ts`. `motion` was removed in Phase 6: measured
at 67 KB gzipped it put total JS at 203 KB against §9's hard 180 KB limit, because `LazyMotion`
pulls the animation engine in whichever entry `m` is imported from, so lazy features don't help.
This follows D10a, which had already rejected `domMax` on the same grounds. The rule is
unchanged and still enforced — animate opacity and full `transform` strings only — only the tool
is different. Don't reintroduce an animation library without re-measuring the total.

## Workflow

- Work in the phase order from `PLAN.md` and stop for user review at every gate.
- Before every commit: `pnpm typecheck && pnpm test && pnpm build`.
- Conventional commits (`feat:`, `fix:`, `test:`, `chore:`, `ci:`, `docs:`, `perf:`).
- Phases 5–7: take Playwright screenshots, look at them, critique before calling the gate.
- Screenshots run against `pnpm preview`, which serves `dist/`. Run `pnpm build` first or you
  will critique the previous build and conclude your change did nothing.
- `pnpm build:ci` builds from `e2e/fixtures/data` instead of the real `public/data` (PLAN.md
  §10). It exists and is proven in its own CI job, but the main CI gate still builds from real
  data — don't assume `pnpm test`'s "real published funds" assertions in `copy.test.ts` and
  `disclosure.test.ts` are drift-proof; they read `public/data` directly.

## Copy rules

Sentence case. No ALL-CAPS eyebrows, no single-word colour accents in headlines, no `→` in
buttons, no middle-dot meta strings, body lines under 80 characters. Fonts are Caprasimo
(numerals, headings) and Figtree (UI) — never Inter or Geist.
