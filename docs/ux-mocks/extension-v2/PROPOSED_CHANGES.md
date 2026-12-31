# Proposed Changes: Native Progressive Learning Flow in VS Code Extension

Interactive full-extension mock: [index.html](./index.html)

## Goal

Replace the two-tab Namespace Guide (`Skill Graph` / `Guide & Table`) with a single, Apple-clean, VS Code-native `[ Learn | Graph | Skills ]` segmented header that introduces a **progressive skill-step walkthrough** (`Learn`) focused on user-invoked skills first and internal helper calls (`invokes`) second—without adding standalone marketing chrome, extra sidebar buttons, or new VS Code APIs.

---

## Summary of Planned Changes

### 1. Core Schema & Companion Skills (`packages/core`)
- **Modify `skillbase-graph` (`1.0.0` → `1.1.0`) — no separate `skillbase-learn` skill needed:**
  - `skillbase-graph` already owns `skillbase-graphs.json`, `nodes[].role`, typed `edges[]`, and `journeys[]`.
  - Add 4 optional, backwards-compatible journey fields (`schemaVersion: 1`):
    - `SkillGraphJourney`: `category?: string`, `userPrompt?: string`, `tagline?: string`.
    - `SkillGraphJourneyStep`: `prompt?: string`.
  - Update `SkillGraphStore` normalization and serialization to preserve these optional fields deterministically while staying 100% compatible with existing v1.0 `skillbase-graphs.json` files.
  - Update `renderGraphCompanionSkillMarkdown()` in `packages/core/src/explanations/CompanionSkill.ts` so `/skillbase-graph` populates these fields automatically.
  - `skillbase-explain` (`1.1.0`) needs **no changes** — it already supplies `summary`, `whenToUse`, `howItWorks`, `produces`, `taskGroup`, `externalWrites`, and `examples`.
- **Encapsulate SkillBase setup into a single consolidated Companion Skill (`skillbase-setup`):**
  - Consolidate `skillbase-explain` and `skillbase-graph` into one bundled **`/skillbase-setup`** Companion Skill (`skillbase-companion-version: 1.0.0`) supporting optional targeted runs (`<namespace>`, `<skill>`, `explanations only`, `graphs only`, `--force`).
  - Keep `skillbase-explanations.json` and `skillbase-graphs.json` as separate sidecar stores and keep `skillbase explain` / `skillbase graph` CLI subcommands as the deterministic status and validation primitives.
  - On install or VS Code activation (`installAllCompanionSkills()`), safely remove legacy `skillbase-explain` and `skillbase-graph` folders (active or disabled) **only** when their `SKILL.md` contains SkillBase's `skillbase-companion-version:` header.
  - Update all VS Code banners, Copy Command buttons, and CLI hints to reference `/skillbase-setup`.

### 2. VS Code Extension Namespace Guide (`packages/vscode`)
- **Unified single-bar Namespace Guide header (`InspectorWebviewRenderer.ts`):**
  - Replace the stacked header + tab bar with one flat ~46px VS Code-native toolbar: `Author · active/total` | **`[ Learn | Graph | Skills ]`** | `Enable All · Disable All`.
  - Smart default segment:
    - Opens on **`Learn`** when `graph.journeys.length > 0`.
    - Falls back to **`Graph`** when a graph exists with zero journeys.
    - Falls back to **`Skills`** (with copyable `/skillbase-graph <namespace>` banner) when no graph exists.
- **Unified Apple-clean visual language across all Webview views (`Learn`, `Graph`, `Skills`, `Skill Inspector`):**
  - Shared calm Light & Dark design tokens (`--lw-*`), ambient radial canvas washes with 24px dot grid, elevated rounded cards (`rx="12"`/`rx="14"`) with `feDropShadow`, soft blue selection halos, and frosted-glass floating HUD controls.
- **New `Learn` progressive step-animation view (`LearnFlowWebviewRenderer.ts` or extended `SkillGraphWebviewRenderer.ts`):**
  - **Compact Task Picker first:** 2-column rounded workflow cards showing `category` pill, workflow title, italic `"userPrompt"`, `tagline`, and `Start flow →` CTA.
  - **Split Animated Step View:**
    - **Left Narrative Coach:** `STEP N OF M` eyebrow + 4px segmented progress track, `/skill-id` + human role subtitle, recessed `Example prompt` (no Copy button), `Why this step runs now`, neutral `Produces` icon callout, warm amber `Calls internally` pills (`● /helper`), soft violet `What if?` detour/alternative pills, rounded `Details about /...` accordion, and 3-column `← Prev · ▶ Play · Next →` (`Replay ↺`) transport bar with animated play sweep and `← All workflows` link.
    - **Right Progressive SVG Canvas:** Strictly progressive step-by-step along a 2-tier S-curve with solid warm amber helper drop curves, elevated helper cards (amber dot + edge label + `/skill` + role), floating edge-label pills, sleek open chevron markers, traveling glow pulses, smooth auto-fit camera, and frosted-glass helper popover.
- **Upgraded `Graph` segment:**
  - Preserves the full 5-band semantic Focus Reflow engine (`Focus Reflow | Keep Map`, `1-Hop | Full Chain`, curved Bezier edges, animated flow pulses, edge labels, and Pivot Inspector drawer) restyled with the same ambient canvas, rounded translucent layer bands, elevated shadow cards, unified edge palette (blue `flows-into`, amber `invokes`, violet `detour`), and frosted-glass Focus Pill + zoom HUD.
- **Upgraded `Skills` directory & `Skill Inspector`:**
  - Replaces the cramped 4-column table and top prose wall with an instant search bar, `[ All | You invoke | Internal ]` segmented filter, Task Group pills with counts, a collapsible `Suggested Workflow` disclosure (with clickable `/skill` chips), and grouped responsive `rx="14"` skill cards with inline `Enabled`/`Disabled` toggles.
  - Aligns `Skill Inspector` (`Explanation | Raw SKILL.md`) to the same segmented control, rounded summary/fact cards, and syntax-colored example prompts.
- **State preservation across live refreshes (`SkillBaseExtension.ts` + webview script):**
  - Persist `{ segment, journeyId, stepIndex, maxRevealed, detailsOpen }` via `vscode.setState()` / `vscode.getState()` so toggling a skill in the sidebar or refreshing files on disk never kicks the user back to the Task Picker.

### 3. Unchanged Extension Surfaces
- Native `SKILLS` and `SKILL SETS` Tree Views, native checkboxes, `FileDecorationProvider` badges (`!`, `~`, `S`), drag-and-drop sets, Activity Bar attention badge, Status Bar, Skill Inspector `WebviewPanel`, `WorkspaceWatcher`, and CLI commands stay unchanged.

### 4. Tests & Workspace Data
- Unit tests (`packages/core` schema normalization/backwards compatibility, `packages/vscode` `[ Learn | Graph | Skills ]` smart defaults, zero-CDN/CSP safety, and progressive layout overlap invariants).
- Integration & E2E verification (`pnpm typecheck`, `pnpm lint`, `pnpm build` ≥90% coverage, `pnpm test:e2e`).
- Refresh workspace `.agents/skillbase-graphs.json` with `v1.1.0` prompt journey fields.

---

## Settled Decisions (`/grill-with-docs`)

Recorded in [GLOSSARY.md](../../../GLOSSARY.md) and [ADR-0009](../../adr/0009-unified-setup-companion-skill-and-learn-view.md):

1. **Companion Skill:** Consolidate into one `/skillbase-setup` skill (partial runs supported); keep two sidecar stores and keep `skillbase explain` / `skillbase graph` CLI primitives.
2. **Legacy Upgrade Cleanup:** Auto-remove unmodified SkillBase-managed `skillbase-explain` and `skillbase-graph` folders (verified via `skillbase-companion-version:` frontmatter) on install/activation.
3. **Banners & Hints:** Point all user-facing VS Code banners and CLI hints to `/skillbase-setup`.
4. **Segments & Vocabulary:** Keep `[ Learn | Graph | Skills ]`; canonicalize **Learning Journey** in `GLOSSARY.md`.
5. **Learn Behavior:** Direct `Replay ↺` on the final step; popover-first helper peek (`invokes`); stack Coach above Progressive SVG Canvas below `760px`.
6. **Theme Adaptation:** Bind base surfaces, borders, and text to VS Code `--vscode-*` CSS variables (`body.vscode-light` / `body.vscode-dark` / `body.vscode-high-contrast`) while preserving Apple-clean geometry and semantic flow accents.
7. **Live Refresh:** Combine `vscode.setState()` persistence with incremental `postMessage` status updates; full HTML re-render only when `skillbase-graphs.json` or `skillbase-explanations.json` changes.
8. **Skills Card Conflicts:** Clicking a red `Conflict` pill opens the **Skill Inspector** instead of attempting a toggle.
9. **Mock Cleanup:** Keep `docs/ux-mocks/extension-v2/` as active reference and remove `docs/ux-mocks/skill-graph/` after shipping.
