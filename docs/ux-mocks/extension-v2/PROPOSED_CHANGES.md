# Proposed Changes: Native Progressive Learning Flow in VS Code Extension

Interactive full-extension mock: [index.html](./index.html)

## Goal

Replace the two-tab Namespace Guide (`Skill Graph` / `Guide & Table`) with a single, Apple-clean, VS Code-native `[ Learn | Graph | Skills ]` segmented header that introduces a **progressive skill-step walkthrough** (`Learn`) focused on user-invoked skills first and internal helper calls (`invokes`) second—without adding standalone marketing chrome, extra sidebar buttons, or new VS Code APIs.

---

## Summary of Planned Changes

### 1. Core Schema & Companion Skill (`packages/core`)
- **Backwards-compatible optional journey fields (`schemaVersion: 1`):**
  - `SkillGraphJourney`: add optional `category?: string`, `userPrompt?: string`, and `tagline?: string`.
  - `SkillGraphJourneyStep`: add optional `prompt?: string`.
  - Update `SkillGraphStore` normalization and serialization to preserve these optional fields deterministically while staying 100% compatible with existing v1.0 `skillbase-graphs.json` files.
- **Bump bundled `skillbase-graph` companion skill (`1.0.0` → `1.1.0`):**
  - Update `renderGraphCompanionSkillMarkdown()` in `packages/core/src/explanations/CompanionSkill.ts` so future `/skillbase-graph` runs populate realistic `userPrompt`, `category`, `tagline`, and per-step `prompt` values automatically.
  - Existing VS Code auto-install (`skillbase.autoInstallCompanionSkill`) updates `~/.agents/skills/skillbase-graph/SKILL.md` automatically on activation.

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

## Questions to Grill Before Implementing

1. **Segment labels:** Are `[ Learn | Graph | Skills ]` the clearest labels, or do you prefer `[ Walkthrough | Map | Table ]` / `[ Flows | Graph | Skills ]`?
2. **Journey completion step:** After clicking `Replay ↺` on the final step, should it loop back to Step 1 (current mock) or show a brief completion summary card listing the flow steps?
3. **Helper skills (`invokes`) visibility:** Should clicking a golden `internal call` node always open the compact popover first, or jump straight to the Skill Inspector tab?
4. **Live refresh & state sync:** Should `WorkspaceWatcher` updates keep using `vscode.getState()` on HTML re-render, or push incremental `postMessage` updates without re-creating the SVG?
5. **Narrow VS Code split behavior:** When the editor pane is narrower than ~760px, is stacking the Coach above the SVG canvas acceptable, or should the SVG canvas collapse into a compact horizontal step strip?
6. **Legacy mock cleanup:** Should we delete `docs/ux-mocks/skill-graph/` after shipping, or keep `docs/ux-mocks/extension-v2/` as the single visual reference?
