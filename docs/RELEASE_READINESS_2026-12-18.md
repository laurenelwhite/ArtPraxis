# ArtPraxis release-readiness audit — December 18, 2026

Baseline: GitHub main at `41e24ba7c24bde48cf0d3cc24a8ba4f24ec849f8` (Nov 29). This branch intentionally does not deploy automatically.

## Findings and fixes

- Previous image timeout: browser 115 seconds; server's 95-second timer started **after** the potentially 30-second reference fetch. Other auth, quota, image encoding and save work could further exceed the client window. The 120-second client lease could expire during valid generation/save work.
- Shared budgets now start the master route's deadline at entry (165 seconds); provider edit 125 seconds; reference download 20 seconds; composition validation 12 seconds; browser request 190 seconds. The quota hold is 210 seconds. The 120-second Firestore lease is refreshed on 25-second heartbeats. These are guardrails, not real observed provider latency or a service-level guarantee.
- Requests propagate cancellation to the image provider; transient failures return actionable errors. A same-session save retry retains one generated candidate in memory for up to ten minutes instead of buying another image. All stage storage uploads are cancellable/bounded. Existing finalized art remains authoritative.
- Stage failures stop automatic retry loops; manual retries use deterministic derivation in the default non-AI-refinement beta. The finished stage immediately points to the generated master. Abandoned regeneration sessions can recover.
- Firestore progression creation/owned writes use transactions. Existing lease owners are not overwritten by a competing regeneration.
- Storage image fetches cap streamed bytes, and the server limits decoded pixels and reference normalization size. No changes to Firebase authorization/rules, quota allowances, or OpenAI credentials.
- The public homepage no longer waits on the Firebase auth bundle or redirects logged-in visitors to the studio. The studio retains AuthProvider/authorization. This also fixes the logo-home link behavior and reduces the home route's first-load JavaScript from 304 kB to 119 kB in the local Next build (~61%).
- Approved brand CSS is imported directly; semantic colors reference approved tokens. Muted text contrast, keyboard focus, touch targets, reduced-motion settings, uniquely labelled generation waits, and honest indeterminate status have been strengthened. The source-of-truth brand files and approved logo assets are unchanged.

## Evidence

- Baseline: 244 passing tests. Final suite: 260 passing tests, including mocked actual route success/WebP response/phase timing, cancellation, quota release, network/byte limits, abandoned regeneration, stage retry state, provider rate-limit/configuration rejection, model lifecycle/parameter migration and brand accessibility.
- Mocked successful master: 47 ms recorded server total, including an artificial 35 ms provider delay; this verifies instrumentation, not live generation speed.
- TypeScript, ESLint, and production build passed with isolated placeholder Firebase configuration and paid generation disabled. Build produced all 20 routes.
- Six-viewport responsive smoke script `scripts/qa-release-responsive.mjs` covers 320/375/390/768/1024/1440 widths, tab keyboard navigation, overflow, image labels, home and sign-in. Attempted in this workspace; Chromium launcher is present but its binary is missing. Browser QA is NOT passed.
- Live public homepage and authenticated studio verified. A real retry and a fresh creation both failed; a successful end-to-end generation, Firebase storage/Firestore integration, emulator rules tests, and visual quality of dynamically generated images are NOT verified here. Local route tests made no paid calls. The authorized live retry and fresh lesson may have used quota attempts; no production deployment or configuration changes were made.

### Production observations (read-only logs and signed-in smoke test, December 18)

The Firebase App Hosting runtime logs, filtered for `/api/generate-stage-images` during November 19–December 18, showed four distinct historical POST requests: three HTTP 200 responses at Cloud Run, and one HTTP 429 on November 29. One November 28 request paired a backend 200 with CDN status 0. This confirms a rate-limit/rejection event and possible response-delivery interruption, but does not distinguish application quota, provider rate limiting, client cancellation, or network failure. No `master_generation_timing` events were returned by the Firebase log-message filter. The detailed Cloud Logging view was unavailable. Production is the November 29 source-upload build; its precise equivalence to the GitHub baseline is not established.

After authorized sign-in, the latest oil lesson was incomplete on reopening (observed within ~3 seconds). The November 28 charcoal lesson initially displayed a saved daily-generation-limit error. Its reference was available at 3072 × 4080 pixels. Clicking Retry finished study resulted in a failed state in ~7.8 seconds according to browser telemetry (lease acquisition 1.15 s, image API ~5.8 s). Firebase logs subsequently confirmed the image edit failed with provider HTTP 400 `invalid_value`, wrapped as HTTP 502 by ArtPraxis. The master retry did not reach the client timeout.

A new beginner watercolor lesson using the existing 247,028-byte ArtPraxis demo image confirmed that the reference upload succeeds (1.656 s), but the tutorial API fails (2.546 s) before the renderer starts; creator total was 2.971 s. Firebase showed provider HTTP 404 `model_not_found` and HTTP 404 from the tutorial route. The app saved a partial lesson. No successful live generation is measured yet.

### API model lifecycle — confirmed root cause of the current failures

The production source configuration still named `gpt-5-mini` (retired Dec 11, 2026) and `gpt-image-1.5` (retired Dec 1, 2026). The exact image-provider invalid parameter was not exposed in the logs, but the configured model is no longer usable. `gpt-4o-mini` is scheduled to retire Jan 14, 2027. Official references: https://developers.openai.com/api/docs/deprecations, https://developers.openai.com/api/docs/models/gpt-image-1.5, https://developers.openai.com/api/docs/guides/image-prompting.

Updated code, runtime defaults, both hosting configs, .env example, production config guard and handoff documentation to use `gpt-6.1-terra` for tutorial writing, `gpt-image-2.6-flare` for interactive image edits, and `gpt-6-luna` for vision validation; migrated the known obsolete explicit aliases/snapshots as well. Current edits omit `input_fidelity` as required and preserve size, prompts, review and composition constraints. GPT-6 tutorial reasoning is low and validator reasoning is none to stay within existing time budgets. The provider model allowlist and price ceiling must be verified before deployment; existing quota limits and $25/month budget decision are unchanged. Current model accessibility, cost per lesson and art quality remain unverified in a real environment.

The branch also reports a disabled image service as a non-success 503 instead of 200 with no image; classifies provider 429 separately from user quotas, avoids immediate repeat provider calls on 429, and surfaces a safe error for service/model rejection. Tests verify the new model IDs and omitted incompatible field, the separation of rate limits and releasing the concurrency reservation. The November failures should not all be attributed to December model retirements; historical 429 was independently confirmed.

The existing `artpraxis-staging` App Hosting backend was inspected: its last live release is November 11, 2026, no GitHub account connection or environment variable overrides were shown. The current branch contains production Firebase public configuration and must not be uploaded unchanged to staging. No staging or production rollout, secret creation, account permission expansion or billing change was performed.

## Release gate (before merging/deploying)

1. Confirm the provider project permits the migrated model IDs within the approved hard budget, then use an authenticated beta test account in a non-production staging environment with generation enabled. Run a fresh reference lesson, a reopened previously incomplete lesson, deliberate request cancellation, retry after save failure, and reload after successful save.
2. Record tutorial request, image download, normalization, provider edit, validation, encode, storage save and Firestore timing separately; collect real p50/p95 and timeout/error rates, including a mobile connection. Do not infer speed from the mock timings.
3. Run the Firebase storage and Firestore emulator rules checks; confirm owner-only access and quotas in the environment.
4. Start the local development server, install Playwright's Chromium, then run `node scripts/qa-release-responsive.mjs`. Inspect the overview, stages, comparison, materials and error states visually and with keyboard/screen reader. Check 200% zoom and the smallest screen.
5. Validate the approved style guide and stage pedagogy against actual generated output across medium and skill levels. The default beta still uses master-derived deterministic demonstrations; this work does not claim that generated art quality is verified.
6. Only after the release gate passes, merge, deploy, then rerun the same smoke tests against the deployed URL. Keep production rollback available.

## Known architectural limit

The browser remains the progression orchestrator and Storage uploader; heartbeat/retry recovery improves resilience, but it does not guarantee completion after closing the browser. A durable server-owned job with persistent status and idempotency keys is the next architectural milestone if background completion across closed sessions is a beta requirement. Do not label this branch production-ready until the live release gate passes.

## Brand reconciliation follow-up

- November 12 approved logo lockups retained, with small lossless-WebP delivery
  derivatives. July 25 guide and visual kit remain unchanged. The old letter
  monogram is no longer exposed as the app icon; a standalone pigment-stroke
  material asset and the studio photography/paper texture are new interpretations
  of the approved material direction, not designer-approved new wordmarks.
- Replaced runtime artificial SVG turbulence with a 640px compressed handmade
  paper texture. Primary actions/focus/structural chroma consistently use indigo;
  warm white replaces the old canvas color. Controls/cards use understated
  corners; field border contrast and success-token resolution improved.
- Home shows the exact November-approved gull watercolor lesson source archive
  `ArtPraxis-Gull-Watercolor-v2.zip` (reference and six stage images), served as
  optimized WebP copies, replacing the obsolete public still-life example without
  changing the original portfolio archive or development fixture.
- No feature additions. Home editorial photo is decorative, text remains on
  high-contrast paper; mobile stacking and 44px primary controls are explicit.

## Production verification and timeout follow-up — December 18

- Provider project ArtPraxis Production was updated to allow the three migrated
  model IDs; the existing $25 monthly spending limit, alerts, authentication,
  production quota settings and Firebase rules remained unchanged.
- Source upload `build-2026-12-18-000` is confirmed current. On the authenticated
  live charcoal lesson, the existing failed finished study was retried and saved:
  reference fetch 0.761 s, normalize 1.480 s, image edit 10.185 s, validation
  6.380 s, encode 0.541 s, server total 19.577 s, API round-trip 20.390 s,
  Storage upload 2.024 s and Firestore persistence 0.451 s. Entire master
  pipeline 23.260 s. Final and reference both loaded after reload; five derived
  stage images and finished stage were saved. This is one real observation, not
  a latency percentile.
- Fresh beginner watercolor reference uploaded in 1.613 s, but tutorial writing
  timed out after 51.371 s (total 51.871 s), before image generation could begin.
  This is a separate bottleneck from the image edit.
- The follow-up requests concise six-step tutorials with bounded output and no
  extra reasoning; the provider/server/client/quota deadlines are 95/110/130/150
  seconds, respectively, with cancellation propagated. Existing account limits
  are not expanded. Longer legacy tutorials still map into established phases.
- Removed hardcoded watercolor flower/sky advice from general stage guidance.
  Current steps, reference composition and value map drive all six stages,
  including medium-specific fallback techniques. The home and manifest describe
  the five currently selectable media without introducing pencil/pen features.
  Removed the remaining global artificial-noise override so the approved palette
  and handmade paper remain visible on the homepage.
- After scratch cleanup, the deployed source was recovered from GitHub and its
  exact tree fingerprint verified. The follow-up was rebuilt with 265 passing
  tests, TypeScript, lint and config validation. A local TypeScript CommonJS
  loader was used for the suite because the normal tsx runner was unavailable.
  The fresh full live flow and real multi-width device tests still require
  verification. Earlier notes above predate the production rollout and timing
  evidence in this section.

### Follow-up production result and progression quality

- `build-2026-12-19-000` (UTC) became current at approximately 20:28 PST
  December 18. The same 247,028-byte beginner watercolor reference succeeded:
  shell 0.607 s, analysis image encode 0.366 s, reference upload 1.322 s
  (concurrent), tutorial API 27.937 s, tutorial persist 0.195 s, reference attach
  0.165 s, creator total 28.569 s. Previously this request timed out at 51.371 s.
- Master image request 15.429 s (provider edit 10.260 s, validation 3.277 s,
  reference fetch 0.533 s, normalization 0.258 s, encode 0.365 s); upload
  1.564 s, persistence 0.416 s; complete master pipeline 17.722 s, validation
  passed, zero retries. Five derived stage targets completed in 11.299 s after
  the master persisted; all six stage images loaded after refreshing the page.
  Approximately 60.5 s from creator start to complete saved targets, using the
  app's telemetry timestamps. This is one fresh success, not a percentile.
- Live keyboard tab navigation, visible focus, desktop width (1363 CSS px),
  the new branded homepage, logo-home navigation and saved reference/final
  were observed. No claim of formal WCAG conformance or physical-device testing.
- On visual inspection, first wash was too gray: the old implementation
  refused color on foundation values below 210 and effectively applied a
  squared dilution. Replaced with a testable pigment coverage transform
  using broad master color, restrained construction tone, reserved highlights,
  and progressive deepening. It remains a deterministic teaching preview,
  not a hand-painted plate. Existing saved art is preserved; this correction
  affects newly derived demonstrations. Fixes the one-pixel vertical tab-strip
  scrollbar without removing focus outlines or horizontal touch scrolling.
- GitHub Actions run 50443352177: full code job passed; responsive job hit a
  keyboard hydration race and Firebase job failed because current CLI requires
  Java 25. New dev-only hydration marker and Java 25 runner configuration
  address the test setup failures; rerun required. Production Firebase
  rules were never weakened.
