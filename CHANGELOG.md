# Changelog

## Unreleased

- Let each model adopt visual words across DSH conversations. An explicit `remember: "voice"` on a finished mood saves a short name, an optional sense and a resolved visual design. `remember: true` stays local to the chat. A model can revise an edition or retire an older word when adopting another.
- Give the author a compact description of each layer. With `layerEdits`, it can change one stroke in a recalled or inherited design and choose whether to keep the variation.
- Keep 24 active words per provider and model. Apply changes at turn boundaries, preserve historical editions on replay and reject competing updates based on an older version. The read-only vocabulary highlights the current word, its colour, rhythm and edition.

- Each provider and model can design its own visual signature with a vocabulary, line motif, accent, angle, density, period and default continuity. Reuse it across chats without sending transcript excerpts in the signature request. Keep existing vocabulary for matching older installations.
- Provide a compact visual history to the author. Add `carry`, `trace`, `keepLayers`, `recall` and `remember`. An assistant can give a layered design a name, use it again with a different intensity and revisit a prior moment. Keep temporary words and feelings within the conversation. Replay the original author’s vocabulary as it stood at that turn.
- Keep moving layers in phase across consecutive scenes, including when the model changes their speed. Render different pulse rhythms and apply intensity to layered designs. Share the v3 planner, sampling and layer styles across DSH and the portable renderer. Honour compact directions, offsets, line thickness and the chosen haze colour.
- Exercise the linked DSH loader and verify model switching, signature upgrades, concurrent initialization and memory isolation in CI.

- Make Dream read-only. The assistant authors the scene. Viewers can inspect the vocabulary and replay past turns. The plugin ignores existing calibration files and browser preferences and leaves them on disk.
- Give the model a complete fenced example and describe optional layered moods. Parse only assistant canvas blocks. Keep configuration, definitions and replay within the current session.
- Preserve an explicit replay selection when several turns share the viewport. Show an empty state before the first expression. Restore direction, gloss, afterglow, relation parameters and simultaneous scene and layer keyframes in the DSH renderer.
- Draw retry paths outside the flowchart and retain the hierarchy when the graph contains cycles.
- Treat a same-turn copy of a user-supplied canvas as quoted code. Wait for the complete expression in that case to prevent a partial copy from flashing onscreen.
- Show the preview hint during continuous streaming. Refresh still scenes when reduced motion is enabled.

## 3.0.10 — 2026-11-20

- Christmas-tree expression redesigned to be more ornate: three glowing green `band` tiers (layered tree silhouette), a gold `ring` star with two `band` light rays (star crown), gold `lines` light threads, gold sparkle `particles`, all with breathing keyframes and screen blending.
- Renderer polish found during the redesign: `mask` gradients now use `circle closest-side` (no rectangular mask edges), `haze` is an ellipse that fades before the layer bounds, and the `lines` primitive now honours its `paletteSlot` (previously always `tone`, so gold threads rendered green). Client and MCP renderer kept in sync.

## 3.0.9 — 2026-11-20

- Rendering fixes found while composing a Christmas-tree expression from the existing primitives:
  - partial `transform` objects (e.g. only `scale`, no `rotate`) produced `rotate(NaNdeg)` and silently dropped the whole CSS transform — both the client and the MCP renderer now fall back to `scale 1 / rotate 0 / skew 0`; layers finally honour their scale/translate.
  - radial layer gradients now use `circle closest-side` (corner clipping no longer leaves rectangular edges) and `haze` became a soft radial ellipse instead of a hard-edged vertical band.
- Added `examples/v3/christmas.json`: a festive tree composed entirely from the open vocabulary (stacked green `blob` tiers, gold `ring` star, red `particles` ornaments, brown trunk, snow `particles`, expression + star keyframes), validated as the 8th cross-style fixture.
- Known issue (documented): `gloss` highlights on heavily transparent, blurred layers can show a faint rectangular halo under software rasterization (the tree example therefore omits gloss); the field remains supported for GPU rendering and future overlay rework.

## 3.0.8 — 2026-11-20

- Added `examples/v3/alive.json`: a "living" v3 example combining `grain` texture, `gloss` highlights and **both expression-level and per-layer `keyframes`** across four layers (blob/ring/particles/band) to produce breathing and clustering motion. The MCP iframe renderer now samples keyframes too (expression + layer, 6 s cycle), so the same scene can be captured at different times: probe `{tier:"L3", layers:4, primitives:["blob","ring","particles","band"], animated:true, degradations:0}` and two screenshots at t=0.9/3.3 differ as expected.
- Protocol check now requires 7 fixtures and asserts that `alive.json` uses grain, gloss, expression-level keyframes and per-layer keyframes.

## 3.0.7 — 2026-11-20

- v3 action primitives get their visual semantics:
  - `direction` (with `angle`): `lean` shifts ~3% and rotates `angle×0.06`, `reach` shifts ~6%/scales 1.06/rotates `angle×0.12`, `contract` pulls in 2%/scales 0.92 — implemented in core (`directionTransformV3`), the DSH client and the MCP renderer; unknown direction names degrade to no bias and record `unknown-direction`.
  - `gloss` adds a top-left white highlight layer (`0.1 + 0.32×gloss`); `afterglow` now makes the leaving scene linger `hold` seconds and fade out with `decay`-stretched duration in the client cross-fade.
- Added `examples/v3/gestural.json` (sixth cross-style fixture: lean + reach + contract + gloss + afterglow) and extended the protocol check to require those styles; core tests cover the direction math, bounds, degradation and afterglow planning. MCP renderer verified: `{tier:"L2", layers:3, primitives:["blob","band","ring"], animated:true, degradations:0}`.

## 3.0.6 — 2026-11-20

- npm package is live: `npm i dsh-ai-dream` installs 3.0.5+ (registry latest). This release is the first automatic CI publish through the token-based `publish.yml` path: push a `vX.Y.Z` tag → workflow verifies tag/version → runs all checks → publishes with provenance. (npm no longer allows new TOTP/Authenticator-App 2FA, so until a WebAuthn security key is configured, CI keeps using the repository `NPM_TOKEN` secret; npm plans to restrict direct bypass-token publishing from 2027-01, at which point the workflow will move to staged publishing / trusted publishing.)

## 3.0.5 — 2026-11-20

- First npm release of `dsh-ai-dream` (published via `.github/workflows/publish.yml` with a short-lived granular token; the workflow will move to npm Trusted Publishing so no token is needed afterwards). README install tables now point at `npm i dsh-ai-dream` / the `dsh-ai-dream` package name instead of "once published".

## 3.0.4 — 2026-11-20

- npm publishing readiness (no runtime behaviour change): README demo/screenshot images now use absolute `raw.githubusercontent.com` URLs so they render on npm too; added privacy + DSH-preview compatibility notes; `package.json` gains `main`, `publishConfig.access`, a `check` script aggregating all nine contract checks and `prepublishOnly` running it before every publish; new `scripts/check-index.mjs` validates the host entry.
- `npm pack --dry-run` verified: 33 files, ~121 KB tarball; `npm publish --dry-run` is gated by `prepublishOnly` (docs checks must pass first). The npm name `dsh-ai-dream` is available; publishing needs an npm login.

## 3.0.3 — 2026-11-19

- Added a local-only verification hook (`window.__AI_DREAM_SET_V3(spec)` + `data-ai-dream-test-v3`) so the GUI self-test can swap the forced v3 expression at runtime and assert the cross-fade deterministically. Verified in the real authenticated GUI: `data-ai-dream-v3-fading="1"` with both layer groups present (3 → 2 layers) during the transition, then `fading="0"` and the previous group removed. No user-visible behaviour change; the hook is inert in normal sessions.

## 3.0.2 — 2026-11-19

- Fixed the missing transition when the canvas switches expressions: `V3Scene` used to replace its layers instantly (scroll-replay and new expressions snapped). It now keeps a snapshot of the previous plan and **cross-fades** old → new over `tauFor(transition.speed, transition.style)` (`data-ai-dream-v3-fading`/`-group` expose the state), and fades in on first mount. New plan transitions use only opacity (no layout), keep the existing per-layer rAF motion, and still respect `prefers-reduced-motion` (instant swap).

## 3.0.1 — 2026-11-19

- Completed the last v3 evidence item: the authenticated DSH GUI self-test now passes with the fresh token — the canvas renders a forced v3 expression (`data-ai-dream-v3-layers="3"`, primitives `blob/ring/lines`, tier L2) and the screenshot is committed as `docs/screenshot-v3-dsh.png`. Full suite also passed (onboarding, calibration notes, sync panel, signature panel, keyboard/Home/End/Esc, dots/jump/back, empty state, weather forms, streaming hint) with only `[deepseek-account]` console noise from the headless profile (unrelated to the plugin).
- Docs: protocol v3 completion checklist marks the DSH GUI evidence and v3 release as done.

## 3.0.0 — 2026-11-18

- Protocol v3 milestone: AI Dream now speaks an **open-vocabulary, layered expression protocol** end to end.
  - **Expressions**: L0 palette+intensity → L1 form+motion → L2 `layers` (free-form primitive names, transform/mask/blend/grain/gloss/direction, inter-layer relations, rhythm primitives) → L3 `macros` + `keyframes`; generative `seed`/`variation`/`afterglow`; v2 expressions untouched.
  - **Safety**: no raw CSS/SVG/external resources; 8 layers / 800 particles / 1200 animated elements / flicker ≤ 3 Hz / transform+opacity only / reduced-motion freezes; anything unknown or malformed degrades through `fallback` → name-similarity → `blob`, and the planner never throws (worst case a visible L0 glow).
  - **Verification**: planner + animation samplers unit-tested against cross-style fixtures (minimal/lyrical/geometric/symbolic/wild); MCP tool contract and server return `tier/layers/degradations`; MCP iframe renderer renders v3 layers (headless-Chrome probe: tier L3, 3 layers, unknown primitive degraded, animated) with screenshot in `docs/screenshot-v3-layers.png`; DSH client renders v3 scenes with a single rAF loop.
  - **Still pending** (documented, non-blocking): the DSH canvas GUI screenshot needs a fresh `dsh web` token; the GitHub push for v1.25.0–v3.0.0 was blocked by this network and is retried in the background.

## 1.28.0 — 2026-11-18

- Protocol v3 documentation wrap-up: `docs/protocol-v3.md` gains a completion checklist (spec, schema+fixtures, planner, animation samplers, client renderer, MCP contract, MCP renderer, cross-style CI) with the only open item being the DSH canvas GUI screenshot (blocked on a fresh `dsh web` token); READMEs now describe the v3 custom shape/motion capability and the "never crash, never blank" degradation promise.

## 1.27.0 — 2026-11-18

- MCP iframe renderer supports protocol v3: `resources/ai-dream.html` plans expressions with `planExpressionV3` (open vocabulary, layer fallback chain) and renders layers with per-layer background/blur/blend/mask/transform, `applyRelationsV3` sampling, keyframes and seed variation; v2 expressions keep using the original glow path. The probe now reports `{protocol:3, tier, layers, primitives, animated, degradations}` while v2 probes stay unchanged.
- `scripts/check-mcp-renderer.mjs` validates either probe shape; locally verified with headless Chrome: tier L3, 3 layers (`blob` + fallback `ring` + `lines`), animation enabled, 2 degradations — screenshot committed as `docs/screenshot-v3-layers.png`.
- Docs: `docs/mcp-app.md` / `docs/protocol-v3.md` reflect that contract + renderer both support v3.

## 1.26.0 — 2026-11-18

- MCP contract synchronized to protocol v3: `mcp/app-manifest.json` now declares `protocol: 3` with the open-vocabulary surface (free-form `form`/`primitive`, `layers`, `macros`, `seed`/`variation`, `keyframes`, `afterglow`, layer `relations`, `requires`) while keeping the v2 fields; the manifest check was rewritten to assert the v3 surface (layer/relations/keyframe shapes, no enums on vocabulary).
- `mcp/server.mjs` plans every `express_emotion` call with `planExpressionV3` and returns `{protocol:3, tier, layers, degradations}` so MCP hosts/renderers see the same tier and degradation notes as the DSH client. Server tests cover an L2 layer expression and an unknown primitive (`liquid-glass`) that degrades with a recorded note.
- Docs: `docs/mcp-app.md` and `docs/protocol-v3.md` document the synced v3 contract; the iframe renderer HTML still covers v2 forms only (v3 layer rendering there is a remaining task).
- GitHub push is still failing from this network; commits/tags are local and retried in the background.

## 1.25.0 — 2026-11-18

- v3 animation engine: pure samplers in `renderer/core.mjs` — `sampleMotionV3` (breath/drift/rotate/wobble/flicker/uneven/hold, bounded and deterministic, reduced-motion identity), `sampleKeyframesV3` (eased interpolation incl. `steps(n)`), `variationOffset`/`hashUnit` (seeded per-layer sampling), `applyRelationsV3` (follow/converge/split/echo with delay and strength). Unit-tested: determinism, bounds, hold freeze, flicker clamp, easing, relations offsets, reduced motion.
- Client integration: `V3Scene` now drives one rAF loop that applies the mirrored samplers to layer `transform`/`opacity` only (paused while the tab is hidden, honours `prefers-reduced-motion`), carries `data-ai-dream-v3-animated`, and mixes per-layer keyframes and seed variation.
- GUI verification for this round is still pending a fresh `dsh web` token (the previous one was rotated; page answers 401).

## 1.24.0 — 2026-11-18

- v3 renderer (step 1, static layers): `client.js` gains `planV3Client` and `V3Scene` — v3 expressions with `layers` now render as absolutely positioned CSS layers with per-layer palette slot, opacity, blend mode, blur from `softness`, `transform` (scale/translate/rotate/skew), `mask` (radial/linear), grain overlay, and resolved primitives (blob/ring/band/spiral/lines/haze/particles). Unknown vocabulary is resolved client-side by the same fallback chain as the core planner.
- New test hook `window.__AI_DREAM_FORCE_V3` and a GUI self-test phase (exit code 20) that renders a three-layer expression and asserts layer count/primitives/tier; the wrapper now uses a random CDP port per attempt and kills the whole Chrome tree.
- The GUI run for this round is pending: the previously supplied `dsh web` token has been rotated (page now answers 401), and the script now detects that explicitly (exit code 21, no blind retry) instead of looping. Core/CI checks and unit tests are green.

## 1.23.0 — 2026-11-18

- Protocol v3 planner implemented in `renderer/core.mjs`: `planExpressionV3` resolves capabilities, maps unknown vocabulary through `fallback` → name-similarity → `blob`, applies the fallback chain for macros, clamps every parameter, enforces the safety envelope (layers/particles/animated budget, flicker ≤ 3 Hz), normalizes keyframes/motion/relations and records every degradation. It never throws: junk input degrades to a visible L0 glow.
- Helpers `resolveCapabilities`, `resolvePrimitive`, `normalizeMotionV3`, `normalizeKeyframesV3`, `normalizeLayerV3`, `expressionTier`, `degradeToL0` exported and covered by unit tests; the five cross-style fixtures (`examples/v3/*.json`) are planned against defaults and against a deliberately weak renderer, proving graceful degradation (e.g. unknown macro → fallback → blob, variation/afterglow removed when unsupported).

## 1.22.0 — 2026-11-18

- Protocol v3 foundation (docs + machine contract, renderer comes in later rounds): layered expression L0–L3 with an **open vocabulary** — `primitive`/`form`/`motion` names are free strings, unknown names degrade to `fallback` → name-similarity → `blob`; `macros` let an AI define its own composite primitives; `keyframes`, `transform`, `mask`, `relations` (follow/converge/split/echo), `grain`/`gloss`, `direction`, `seed`/`variation`, `afterglow`, `uneven`/`hold` are all part of the expression.
- The only hard boundaries are program-safety and accessibility: no raw CSS/SVG/external resources, layers ≤ 8 / particles ≤ 800 / animated elements ≤ 1200 / opacity+transform only / flicker ≤ 3 Hz / reduced-motion freezes motion / every failure degrades to a visible L0 glow instead of throwing.
- New machine contract `docs/protocol-v3.schema.json`, downgrade matrix in `docs/protocol-v3.md`, and five cross-style fixtures in `examples/v3/` (minimal / lyrical / geometric / symbolic / wild-with-unknown-primitive) validated by the new CI check `scripts/check-protocol-v3.mjs`.

## 1.21.2 — 2026-11-18

- Autonomous-loop wrap-up: `docs/iterations.md` now carries a twelve-round summary (v1.12.0 → v1.21.1, ten releases), the three-layer verification method, and the remaining backlog. Final full GUI self-test passed all 15 checks with zero console errors.

## 1.21.1 — 2026-11-18

- Release-chain verification + package trim: GitHub Pages market index serves 1.21.0 and the demo page answers 200; the npm `files` list now ships only markdown docs, `docs/index.json`, `demo.html` and the runtime/MCP assets, dropping the 2.5MB demo GIF and ~1.3MB screenshots from the plugin tarball (4.15MB → about 0.3MB).
- Documented the verification in `docs/iterations.md`.

## 1.21.0 — 2026-11-18

- Streaming part 2 (GUI-verified): while a partial expression is on the canvas, the reserved bottom row shows 「画布生成中…（预览）」 with `role="status"`/`aria-live` (matching the fence wording). It only appears after 250ms of streaming, disappears when the complete block lands, and an interrupted stream hides it after 8s so the hint cannot stay pinned forever.
- Partial previews keep the default glide instead of switching to `fast`: accelerating amplified the field jumps of an unfinished JSON (e.g. intensity clamped before its digits arrive). Field-stability work can speed this up later.
- Test hook `window.__AI_DREAM_FORCE_PARTIAL` injects a partial model; the GUI self-test asserts `data-ai-dream-partial="1"`, the hint text and a screenshot (exit code 19 on failure).

## 1.20.1 — 2026-11-18

- Documented the local GUI self-test workflow in `docs/iterations.md`: the `run-ui-selftest.ps1` wrapper (Chrome lifecycle + one automatic retry), the exit-code map, and why the driver/screenshots stay out of the open-source repository.

## 1.20.0 — 2026-11-18

- "Sync to AI" export (first step toward two-way calibration): the calibration row gains a compact 「同步给 AI」 button that opens an anchored panel with the current bias (e.g. 画布偏强 0.40), a read-only copy-ready JSON snippet (`{"tone":"画布偏好更亮/更强","intensity":1}`), a 全选 button (Range selection, no clipboard permission needed), and explicit warnings: it overwrites the whole file, affects every session and the AI's replies, needs a plugin reload to take effect, invalid JSON is ignored, and it shows both the Windows and macOS/Linux paths.
- `calibrationSnippet` in `renderer/core.mjs` derives the snippet (bias clamped/rounded, intensity = 0.6+bias capped to 0.2–1, no JSON when the bias is 0) with unit tests and client parity assertions. Accessibility: `aria-expanded`/`role="dialog"`, focus enters the panel, ✕ and Esc close it, click-outside closes it.
- GUI-verified end-to-end (exit 0): panel content, JSON, warnings, selection and close behaviour, with all previous checks still green.

## 1.19.0 — 2026-11-18

- README now shows real screenshots of the running panel (live expression, waiting state, weather form 「rain」, replay of a turn), captured by the automated GUI self-test and downscaled into `docs/screenshot-*.png`; both language READMEs get a Screenshots section.

## 1.18.0 — 2026-11-18

- Weather forms (protocol v2.1, additive): `form` gains `rain` (fine diagonal light threads over a soft core) and `fog` (a wide, vertically fading haze with a much larger blur). Old renderers fall back to the default form, so v2 expressions stay compatible.
- The emotion vocabulary panel now labels each emotion's form in Chinese (形态 · 云/环/带/旋/雨/雾) — enum ids stay protocol-internal. `formLabel` plus `FORM_LABELS` live in `renderer/core.mjs` with unit tests and client parity assertions.
- MCP manifest `form` enum and its CI check now include both new forms; the protocol doc documents the cloud/fog boundary (centred symmetric vs horizontal full-bleed) and forbids rain-drop icons/numbers.
- GUI-verified: `window.__AI_DREAM_FORCE_FORM` renders `rain`/`fog` in the real panel (`data-ai-dream-form`), screenshots captured, no console errors.

## 1.17.0 — 2026-11-18

- Keyboard accessibility (GUI-verified): the dot row is now `role="toolbar"` with `aria-orientation` and roving tabindex (one Tab stop); ArrowLeft/ArrowRight/Home/End move focus inside the group without jumping; Enter/Space still jump. Focus rings use a two-tone outline (white 2px + dark halo) so they stay visible over bright glow cores.
- Esc now returns from replay to live (scoped: ignored while typing/composing or with the signature panel open); the replay capsule advertises `aria-keyshortcuts="Escape"`, and a polite live region announces 「回看 · 第 N 轮」 for screen readers.
- Layout/a11y polish: the reserved hint row is 24px (`TIMELINE_LAYOUT.hintReservedHeight`, unit-tested) and the replay capsule has a 24px minimum height.
- Replay robustness: "回到最新" only finishes after the bottom has held for 1.5s, so lazy-load gaps can no longer bring the replay hint back.

## 1.16.0 — 2026-11-18

- Streaming expressions (part 1): while the assistant is still writing a ```canvas fence, the canvas now folds the unterminated block as a partial mood and glides towards it, so the glow starts moving before the JSON finishes. The completed fence replaces the preview seamlessly.
- Pure helpers in `renderer/core.mjs`: `PARTIAL_MARK`, `extractPartialCanvas` (finds a trailing open fence, rejects closed ones), `parsePartialMood` (best-effort name/intensity/form/palette extraction from truncated JSON), with unit tests and client-copy parity assertions.
- GUI regression stays green (signature viewer, calibration notes, waiting state, dots/jump/back); a live generation preview is covered by the pure tests because it needs real streaming output.

## 1.15.0 — 2026-11-18

- Emotion signature viewer (GUI-verified): a low-contrast pill in the canvas top-right — 「情绪词表 · N」 — opens an anchored popover listing the emotions the AI defined for this session (colour dot + name, up to 12), with the panel title 「情绪签名」and the line 「AI 自己定义的情绪词表」. It also shows in the waiting state when a signature exists.
- Accessibility: `aria-expanded` / `aria-controls` / `role="dialog"` / `aria-label`, focus moves into the panel and returns to the pill, Esc and ✕ close it, clicking outside closes it, `:focus-visible` outlines, 24px targets.
- `signatureChips` (de-dupe, invalid-colour fallback, 12-chip limit) lives in `renderer/core.mjs` with unit tests and a client-copy parity assertion; the GUI self-test asserts the pill label, chip names, focus, Esc and ✕ behaviour.
- "回到最新" keeps pinning up to 12s (60ms cadence) for very long sessions so the replay hint no longer reappears mid-scroll.

## 1.14.0 — 2026-11-18

- Waiting state (GUI-verified): when the session has no expression yet the canvas no longer shows a default "neutral" glow with calibration buttons. It now renders a dimmer, slower "sleeping" version of the same glow, a faint dashed breathing ring, and the copy 「还没有感受可以成形状」/「发送消息后画布会亮起」, with the dots and calibration controls hidden. `EMPTY_STATE` and `isEmptyState` live in `renderer/core.mjs` with unit tests.
- Fixed a real bug the review found: the waiting state used to consume the one-time onboarding hint (it marked it as seen even though it was never rendered), so first-time users could permanently miss the hint. The hint is now only consumed after it actually rendered, and the waiting state leaves it for the first real expression.
- Test hook `window.__AI_DREAM_FORCE_EMPTY` (CDP preload) forces the waiting state; the GUI self-test gains a waiting-state phase that asserts the copy, ring, hidden controls and that the onboarding flag stays unset.

## 1.13.0 — 2026-11-18

- Calibration feedback (GUI-verified): every 不像 / 再强一点 / 再淡一点 click now shows a short note in the reserved hint row — 「更亮了 · 只影响画面」 / 「更淡了 · 只影响画面」, and 「已到上限 · 只影响画面」 when the ±0.4 bias bound is reached — then fades after 1.6s. Pure logic lives in `renderer/core.mjs` (`CALIBRATION`, `nextCalibrationBias`, `calibrationNoteFor`) with unit tests and client-copy parity assertions.
- "回到最新" pins only until the bottom is stable for two consecutive checks, so lazy-loaded history can no longer leave the replay hint visible afterwards.

## 1.12.0 — 2026-11-18

- Discoverability (GUI-verified): first time the canvas opens, a one-time hint explains the dots and calibration buttons — "圆点＝最近几轮情绪，点它回看；按钮只调光，不改回复" — with a 知道了 dismiss, 5s auto-hide + fade, remembered in `localStorage['ai-dream:onboarded:v1']`; it only shows in live mode, never while replaying.
- Accessibility: calibration buttons gain `title` + `aria-label` and a 24px minimum height; dots become an ARIA group ("最近几轮情绪，点击回看") with 11px visuals at 0.7 opacity when inactive.
- Replay robustness: "回到最新" now suppresses the replay hint while it keeps pinning the transcript to the bottom (long sessions lazy-load pages), and the pin loop runs up to 8s.
- Test hooks: `data-ai-dream-*` attributes and `?ai-dream-onboard=1` / `window.__AI_DREAM_FORCE_ONBOARD` for deterministic GUI checks (no effect for real users).

## 1.11.3 — 2026-11-18

- Fix CI: `TIMELINE_LAYOUT.nearBottomThreshold` now matches the client (48px) and the parity assertion checks the shipped value, so the layout invariant and the zero-build copy cannot drift again.

## 1.11.2 — 2026-11-18

- Real-GUI verified fixes for the mini emotion timeline (driven through the authenticated GUI with Chrome DevTools Protocol, screenshots captured):
  - dot jumps now settle the anchor while lazy-loaded history keeps shifting it (turn 116 lands on turn 116 instead of drifting to an older turn);
  - "回到最新" keeps pinning to the bottom until the transcript stops growing, so the hint reliably disappears in long sessions;
  - the near-bottom threshold is 48px, and the hint pill uses near-white text on a dark backdrop for readability over the glow;
  - UI gains stable `data-ai-dream-*` hooks used by the self-test (canvas, stack, dot, hint, sentinel already existed).

## 1.11.1 — 2026-11-17

- UI-testability hardening: the bottom-stack layout invariants (24px dot hit targets, non-overlapping rows, reserved hint height, near-bottom threshold) are encoded in `renderer/core.mjs` as `TIMELINE_LAYOUT` + `timelineRowRects()` and asserted in CI, so the overlap / tiny-hit-target bug class is caught without a browser. The client copy gains parity assertions for the same constants.

## 1.11.0 — 2026-11-17

- Fixed the mini emotion timeline: the hint, dots and calibration rows are now one bottom flex stack (no absolute overlap), dots have 24×24 hit targets with a 9px visual dot, jumps anchor `center` and honour `prefers-reduced-motion`, the replay hint reserves its height (no layout shift), near-bottom scrolling returns to live mode, and clicking a dot flashes it for feedback.
- Testability: `renderer/core.mjs` gained `buildTimelineDots` / `inReplayMode` / `sentinelSelector` with unit tests, plus a client-copy parity assertion so the inline implementation cannot silently drift.
- UX review: one subagent UI/UX review was run before delivery (per `references/verification.md`); visual verification in a live GUI remains unavailable in this environment and is reported as such.

## 1.10.1 — 2026-11-17

- Added `docs/iterations.md`: the ten-round autonomous iteration record (per-round increment, self-test evidence, engineering lessons, remaining backlog).
- README and docs index link the iteration record; docs status reflects the wrap-up.

## 1.10.0 — 2026-11-17

- Model-side calibration: `~/.dsh/storages/dsh-ai-dream/calibration.json` (`tone` / `note` / `intensity`) is read by the host at load, sanitized and injected as a `## Calibration` section of the system prompt, so calibration shapes the model's own expression rather than only the visuals.
- New `readCalibration` / `calibrationFilePath` helpers with unit tests (control-character stripping, length caps, clamping, invalid JSON fallback).
- Verified end-to-end: a probe calibration file appeared verbatim in the next turn's injected prompt section.

## 1.9.0 — 2026-11-17

- Mini emotion timeline under the canvas: the latest eight expressed turns render as colour dots (each dot uses that turn's light-core colour); clicking a dot scrolls the transcript to that turn. Hidden when `replayEnabled` is off.

## 1.8.0 — 2026-11-17

- MCP server skeleton `mcp/server.mjs`: stdio JSON-RPC with `initialize`, `ping`, `tools/list`, `tools/call`, `resources/list`, `resources/read`; `express_emotion` normalizes through `renderer/core.mjs` and the renderer HTML is served as an `ai-dream://renderer` resource.
- New `scripts/check-mcp-server.mjs` (CI) covers the handler: protocol handshake, tool schema, clamping, error codes, resource reads.
- Package `files` now ships `mcp/`, `renderer/` and `resources/`.

## 1.7.1 — 2026-11-17

- Fix CI: the headless-Chrome MCP renderer check now runs only when `AI_DREAM_BROWSER_CHECK=1` (GitHub runners are environment-dependent); protocol/renderer semantics stay covered by the manifest and renderer-core unit tests. The screenshot remains committed as evidence.

## 1.7.0 — 2026-11-17

- MCP renderer skeleton `resources/ai-dream.html`: renders the expression spec through `renderer/core.mjs`, supports `?t=` deterministic frames, `?spec=` override, and exposes a `#probe` JSON of the computed target.
- New `scripts/check-mcp-renderer.mjs`: serves the repo, drives headless Chrome, validates the probe (protocol/pattern/intensity/palette/tau), optional screenshot; skips when Chrome is unavailable. Verified output committed as `docs/mcp-renderer.png`.

## 1.6.0 — 2026-11-17

- Extracted `renderer/core.mjs`: the host-independent renderer core (protocol normalization, palette resolution, interpolation targets, tau shaping). The DSH client keeps an equivalent copy inside `client.js` for the zero-build constraint.
- New `scripts/check-renderer-core.mjs` unit tests (CI) cover primitives, palette fallbacks, clamping, built-in lookup, tau ordering and render targets.
- `docs/mcp-app.md` step 1 is done; architecture documents the duplication rule.

## 1.5.0 — 2026-11-17

- MCP App port groundwork: `docs/mcp-app.md` documents the host shapes and constraints, and `mcp/app-manifest.json` defines the portable `express_emotion` tool contract.
- New CI check `scripts/check-mcp-manifest.mjs` keeps the manifest fields, enums and ranges in sync with expression protocol v2 (and requires the port doc to exist).

## 1.4.0 — 2026-11-17

- New config flags: `replayEnabled` (turn scroll replay on/off) and `calibrationEnabled` (show/hide the calibration controls). Both are delivered through the existing `aiDreamConfig` projection and applied by the client.

## 1.3.0 — 2026-11-17

- **Cross-session signature reuse**: the emotion signature is persisted to `~/.dsh/storages/dsh-ai-dream/signature.json`; a new session copies it instead of calling the model again (`reuseSignature`, default on). Older sessions seed the file on their next message.
- New `scripts/check-config.mjs` coverage for persistence round-trips and `lastSignatureOf`.
- Config table documents `reuseSignature`; architecture notes the single-file, model-agnostic boundary.

## 1.2.0 — 2026-11-17

- Scroll replay now shows a hint while reviewing: 「回看 · 第 N 轮 · 回到最新」. Clicking it scrolls the transcript back to the bottom and returns to live mode.

## 1.1.1 — 2026-11-17

- Fix scroll replay never activating: `conversation.chat.turnTail` passes a `TurnLocation` object (read `.turn`), and the sentinel is now visible to `IntersectionObserver` (no negative margins, full-viewport observation, topmost visible turn wins).
- Removed the temporary on-canvas debug line.

## 1.1.0 — 2026-11-17

- Scroll replay: a 1px sentinel in the `conversation.chat.turnTail` slot reports which turn sits nearest the viewport top; scrolling above the newest turn renders that turn's emotion (or the nearest earlier expressed turn when it is silent) with a fast transition, and scrolling back to the bottom returns to live mode.

## 1.0.0 — 2026-11-17

- **Session continuity**: the client keeps the recent emotion history and the glow always interpolates from its current state (the renderer was already continuous, so expressions now feel like one evolving mood).
- **Cross-session baseline (client)**: the emotion signature is cached in `localStorage`; a new session resolves signature names before the host init completes, and the fresh signature overwrites the cache.
- **User calibration**: three quiet controls under the canvas — 「不像」/「再强一点」/「再淡一点」 — adjust an intensity bias (-0.4..0.4) that applies immediately and persists in `localStorage`.
- Honest limits: calibration is a client-side visual bias (no prompt write-back), and both the bias and the signature cache are per-browser; model-side learning and host-side signature reuse are 1.0.x work.

## Unreleased

- Tests: `scripts/check-config.mjs` covers configuration clamping and signature parsing (prose/code-fence wrappers, invalid colours, unknown enums, minimum emotion count); CI runs it.

## 0.6.1 — 2026-11-17

- Fix: the config record was dropped by the session publication reentrancy guard; it is now committed on the next tick. Sessions receive iDreamConfig (and the client applies it).


## 0.6.0 — 2026-11-17

- **Plugin configuration**: the host resolves a configuration object from the Cordis row config (`cordis.patch.yml` in the profile) and commits it to the session as `plugin:ai-dream/config`; a second session projection (`aiDreamConfig`) delivers it to the client.
- Fields: `signatureEnabled` (skip the init call), `signatureEmotions` (4–12, default 8), `holdSeconds` (1–60, default 6), `decaySeconds` (0.5–30, default 3), `defaultIntensity` (0.2–1, default 0.6), `allowInlinePalette` (default true).
- Host instructions and the signature prompt now follow the configuration; the client clamps the same values.
- `allowInlinePalette: false` makes the client ignore inline palettes and the prompt forbid them, so expression stays on signature/built-in palettes.

## 0.5.0 — 2026-11-17

- **Emotion signature (Host)**: on the first human message of a session the host asks the model to design this assistant's own emotional vocabulary from the conversation (6–10 emotions with palette/motion/form), validates it, and commits it as the experimental plugin record `plugin:ai-dream/signature`.
- A session projection (`emotionSignature`) plus `wire.view` delivers the signature to the client; `mood.name` resolves against it (signature → inline override → built-in → neutral).
- Client half of the signature: session signature store and `define` blocks that merge new emotion definitions mid-conversation; the canvas fence shows "已定义 N 个情绪".
- The canvas tab folds the **whole loaded timeline** in order (all `canvas` fences), so a `define` from an earlier turn still applies after a refresh.
- Prompt: the model is taught the `define` block.
- CI: examples check (`scripts/check-examples.mjs`).
- Known limits: the signature is stored in the session log (survives refresh and resume), not yet across sessions; init is one auxiliary model call per session.

## 0.4.0 — 2026-11-17

- **Protocol v2**: the model can define its own emotion — `name`, `palette` (base/core/tone/spectrum), `motion` (speed/amplitude/rhythm) and `form`; built-in moods stay as palette fallback.
- Renderer accepts AI-authored colours and motion parameters with hex validation and numeric clamping; invalid input degrades field by field.
- System prompt rewritten around self-defined emotions instead of a fixed list.
- Docs: product requirements, architecture and expression protocol added to `docs/`.

## 0.3.0 — 2026-11-16

First public release.

- **AI Dream** — Artificial Intelligence Driven Real-time Emotional Ambient Medium.
- Continuous emotional glow in the DSH right sidebar, driven by `requestAnimationFrame` interpolation (no frame replacement).
- Mood vocabulary of nine emotions, each with its own palette; `intensity` scales heat, size and breathing.
- AI-chosen transitions: `soft` / `dissolve` / `burst` / `ripple` / `snap` × `slow` / `medium` / `fast`.
- Nebula patterns (`cloud` / `ring` / `streak` / `spiral`) change the light's form with a cross-fade.
- Idle decay: without new input the glow settles back towards a calm baseline.
- Secondary thinking modes: structural `diagram` / `cards` blocks.
- Zero-build, zero-dependency client bundle (single `client.js`, `react` from the host module table).
- Respects `prefers-reduced-motion`; only `canvas` fenced blocks are rendered.
- Repo assets: standalone `docs/demo.html` recreation and the rendered `docs/demo.gif` loop used by the README.

## Renamed earlier in development

- `@local/dsh-ai-canvas` → `dsh-ai-canvas` → **`dsh-ai-dream`**.
