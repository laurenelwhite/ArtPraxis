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

- Baseline: 244 passing tests. Final suite: 257 passing tests, including mocked actual route success/WebP response/phase timing, cancellation, quota release, network/byte limits, abandoned regeneration, stage retry state, provider rate-limit/configuration rejection and brand accessibility.
- Mocked successful master: 47 ms recorded server total, including an artificial 35 ms provider delay; this verifies instrumentation, not live generation speed.
- TypeScript, ESLint, and production build passed with isolated placeholder Firebase configuration and paid generation disabled. Build produced all 20 routes.
- Six-viewport responsive smoke script `scripts/qa-release-responsive.mjs` covers 320/375/390/768/1024/1440 widths, tab keyboard navigation, overflow, image labels, home and sign-in. Attempted in this workspace; Chromium launcher is present but its binary is missing. Browser QA is NOT passed.
- Live public homepage and authenticated studio verified. A real retry failed; a successful end-to-end generation, Firebase storage/Firestore integration, emulator rules tests, and visual quality of dynamically generated images are NOT verified here. Local route tests made no paid calls. The single authorized live retry may have used a generation attempt; no production deployment or configuration changes were made.

### Production observations (read-only logs and signed-in smoke test, December 18)

The Firebase App Hosting runtime logs, filtered for `/api/generate-stage-images` during November 19–December 18, showed four distinct historical POST requests: three HTTP 200 responses at Cloud Run, and one HTTP 429 on November 29. One November 28 request paired a backend 200 with CDN status 0. This confirms a rate-limit/rejection event and possible response-delivery interruption, but does not distinguish application quota, provider rate limiting, client cancellation, or network failure. No `master_generation_timing` events were returned by the Firebase log-message filter. The detailed Cloud Logging view was unavailable. Production is the November 29 source-upload build; its precise equivalence to the GitHub baseline is not established.

After authorized sign-in, the latest oil lesson was incomplete on reopening (observed within ~3 seconds). The November 28 charcoal lesson initially displayed a saved daily-generation-limit error. Its reference was available at 3072 × 4080 pixels. Clicking Retry finished study switched to a pending state at the 6-second check and had failed by the 13-second check, displaying a generic master-preparation error. This particular retry did not reach the 115-second client timeout; exact provider response, root cause, and successful service latency are still unverified. The resumed attempt did not appear in the filtered request logs during observation. No new reference was uploaded.

The branch now reports a disabled image service as a non-success 503 instead of 200 with no image; classifies provider 429 separately from user quotas, avoids immediate repeat provider calls on 429, and surfaces a safe error when the provider rejects configuration or the request. Added two route-level tests to verify the separation and reservation release; all 257 tests passed. This does not claim the upstream failure is repaired.

## Release gate (before merging/deploying)

1. Use an authenticated beta test account in a non-production staging environment with generation enabled and an approved budget. Run a fresh reference lesson, a reopened previously incomplete lesson, deliberate request cancellation, retry after save failure, and reload after successful save.
2. Record tutorial request, image download, normalization, provider edit, validation, encode, storage save and Firestore timing separately; collect real p50/p95 and timeout/error rates, including a mobile connection. Do not infer speed from the mock timings.
3. Run the Firebase storage and Firestore emulator rules checks; confirm owner-only access and quotas in the environment.
4. Start the local development server, install Playwright's Chromium, then run `node scripts/qa-release-responsive.mjs`. Inspect the overview, stages, comparison, materials and error states visually and with keyboard/screen reader. Check 200% zoom and the smallest screen.
5. Validate the approved style guide and stage pedagogy against actual generated output across medium and skill levels. The default beta still uses master-derived deterministic demonstrations; this work does not claim that generated art quality is verified.
6. Only after the release gate passes, merge, deploy, then rerun the same smoke tests against the deployed URL. Keep production rollback available.

## Known architectural limit

The browser remains the progression orchestrator and Storage uploader; heartbeat/retry recovery improves resilience, but it does not guarantee completion after closing the browser. A durable server-owned job with persistent status and idempotency keys is the next architectural milestone if background completion across closed sessions is a beta requirement. Do not label this branch production-ready until the live release gate passes.
