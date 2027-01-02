# Workspace Doc References, Pre-Release Schema Cleanup, and Editorial Learn UX

## Problem Statement

Developers learning an unfamiliar **Namespace** need to see which user-visible workspace Markdown files each **Skill** reads as inputs and writes as outputs—and why—before running it. Today, `produces` and `externalWrites` in the **Explanation Store** mix arbitrary prose and external tools, miss read dependencies completely, and repeat information across surfaces.

At the same time, the VS Code **Learn** and **Skill Inspector** views carry unnecessary visual and behavioral friction:

- The **Learn** Coach pane duplicates **Runtime Helpers**, **Markdown Docs**, and details already visible on the canvas or 1 click away, while its `← Prev` / `Next →` buttons shift vertically as step lengths change and its `Play` timer advances faster than developers read.
- Clicking the active step card on the **Learn** canvas jumps directly into a new **Skill Inspector** tab without warning, while clicking outside an open **Runtime Helper** popover fails to dismiss it.
- On multi-step journeys, `Fit` zooms out to frame every revealed step, shrinking the active step and hiding overflow `.md` docs behind `+N` with no way to focus the active step or inspect hidden docs.
- The **Skill Inspector** wraps sections in heavy borders, displays unlabeled tag pills (`workspace`, `disabled`, `user-only`) instead of clear `Key: Value` labels, and shows redundant `Produces` and `External Writes` cards.
- Because SkillBase is pre-release and has not been published yet, legacy compatibility branches (`skillbase-explain`/`skillbase-graph` cleanup and optional `v1.0` **Learning Journey** fallbacks) add dead code and test overhead with no external consumers.

## Solution

1. **Workspace Doc References (`docsRead` and `docsWritten`):** Replace `produces` and `externalWrites` in **Skill Explanations** with structured **Workspace Doc References** (`{ path, purpose }[]`) covering user-visible workspace Markdown files and globs only. `/skillbase-setup` extracts them per skill (cached by `contentHash`), while `@skillbase/core` deterministically resolves live workspace file presence on disk (zero tokens).
2. **Pre-Release Schema & Companion Cleanup:** Remove legacy `skillbase-explain`/`skillbase-graph` cleanup logic and make **Learning Journey** prompt fields (`category`, `userPrompt`, `tagline`, `steps[].prompt`) strictly required across `@skillbase/core`, CLI, and VS Code.
3. **Interactive Markdown Docs & Static Canvas HUD in Learn:** Add clickable mini `.md` doc nodes on the **Learn** canvas (with a clickable `N docs` Docs Popover in `Fit` mode, a **`[ ◎ Focus | ⊡ Fit ]` + `[ − | + ]`** camera HUD, an anchored bottom-center **`[ ← Prev | Next → ]`** stepper with `Play` removed, a top-left contextual legend, and a bottom-right **`Docs On / Off`** toggle) inside a static `100vh` flex viewport. Unify active-step and helper clicks around calm peek popovers that dismiss on outside click or `Esc`.
4. **Boxless Editorial Coach & Skill Inspector:** Remove heavy card borders in **Learn Coach** and **Skill Inspector**. Streamline **Learn Coach** into a pure narrative column (`← All skills & workflows`, `/skill` + **`Inspect ↗`**, borderless **Example Prompt**, **Why this step runs now**, tree-branch **Alternative Paths**, and always-open **How It Works** / **When to Use**). Present **Skill Inspector** with a labeled key–value strip (`Namespace`, `Scope`, `State`, `Trigger`, `Group`, `Sets`), inline `<code>` formatting for backticks, and a 2-column **`↓ Reads` / `✎ Writes`** list showing clickable workspace `.md` pills alongside each entry's `purpose`.

## User Stories

### Workspace Doc References & Companion Skill

1. As a developer running `/skillbase-setup`, I want Phase 1 to extract `docsRead` and `docsWritten` as structured `{ path, purpose }` entries for user-visible workspace `.md` files only (excluding OS temp files, non-Markdown files, and internal `SKILL.md` plumbing), so that my **Explanation Store** captures clear Markdown dependencies and outputs.
2. As a developer running `/skillbase-setup` a second time, I want Phase 1 to skip every skill whose `contentHash` is `fresh` and Phase 2 to skip every namespace whose `sourceHash` is `fresh`, so that unchanged skills and namespaces spend zero tokens.
3. As a developer editing a single skill in a namespace, I want `/skillbase-setup` Phase 1 to re-extract only that stale skill and Phase 2 to rebuild that stale namespace's **Skill Graph** at the namespace level, so that cross-skill relationships remain accurate without re-extracting unchanged skill explanations.
4. As a developer validating metadata via `skillbase explain --validate`, I want the **Explanation Store** to require `docsRead` and `docsWritten` arrays of valid `{ path, purpose }` entries, reject legacy `produces` or `externalWrites` fields, and sort keys deterministically.
5. As a developer inspecting a skill in the CLI (`skillbase explain <skill>`) or Ink TUI, I want to see the skill's `Reads` and `Writes` **Workspace Doc References** (path and purpose) instead of `Produces` and `External Writes`, so that CLI, TUI, and VS Code share one consistent model.
6. As a developer opening a globally installed skill while working inside a repository, I want `@skillbase/core` to resolve `docsRead` and `docsWritten` paths and globs against the active workspace root(s), so that I see live presence for the repository I am actually working in.
7. As a developer working in a large monorepo, I want workspace `.md` glob resolution to skip `node_modules`, `.git`, `dist`, `coverage`, and `.agents` and return deterministically sorted relative paths, so that doc presence checks are fast and never leak vendor or internal files.
8. As a developer with no workspace folder open in VS Code, I want every **Workspace Doc Reference** to display calmly as `not in repo` (non-clickable), so that global browsing never throws errors.

### Pre-Release Cleanup

9. As a maintainer, I want `LEGACY_COMPANION_SKILL_NAMES` (`skillbase-explain`, `skillbase-graph`) cleanup logic and `removedLegacySkills` reporting removed from core, CLI, and VS Code, so that the codebase carries zero dead migration code pre-release.
10. As a maintainer validating `skillbase-graphs.json`, I want `category`, `userPrompt`, `tagline`, and `steps[].prompt` to be strictly required on every **Learning Journey**, so that incomplete journeys fail validation immediately.
11. As a maintainer regenerating workspace metadata after the schema change, I want workspace `.agents/skillbase-explanations.json` and `.agents/skillbase-graphs.json` refreshed and validated (`[valid]`), and the throwaway prototype removed with the 1:1 baseline mock regenerated from the shipped extension.

### Learn Canvas — Markdown Doc Nodes, Focus/Fit Camera, & Static HUD

12. As a learner stepping through a **Learning Journey**, I want compact clickable Markdown doc nodes drawn directly underneath each step card (showing a folded-page icon, direction glyph `↓` / `✎` / `⇄`, and filename), so that I can watch documents flow from step to step.
13. As a learner on an active step that invokes **Runtime Helpers** below it, I want that active step's Markdown doc nodes to float cleanly above the step card, so that doc stems never cross amber helper curves.
14. As a learner in **`Fit`** mode on a step that touches more than 2 Markdown files, I want the canvas to display at most 2 doc pills plus a clickable **`N docs`** pill showing total doc count, so that neighboring step cards never overlap horizontally.
15. As a learner clicking an **`N docs`** pill on any step (active or completed), I want a frosted-glass **Docs Popover** to open listing every `Reads` and `Writes` `.md` file for that step with live presence dots, glob match counts, 1-click open for present files, and dimmed disabled styling for missing files.
16. As a learner hovering over any mini `.md` doc node on the canvas, I want the tooltip to show the direction (`Reads`, `Writes`, or `Reads & writes`), path, `purpose`, and workspace presence status.
17. As a learner clicking a present exact `.md` doc node (for example, `GLOSSARY.md`) on the canvas or in a popover, I want VS Code to open that file directly in the editor without panning the canvas or changing steps.
18. As a learner clicking a present glob `.md` doc node (for example, `docs/adr/*.md`) that matches multiple workspace files, I want VS Code to show a QuickPick of the sorted matching `.md` files and open the one I select.
19. As a learner clicking a missing (`not in repo`) dashed `.md` pill, I want a calm informational notification explaining that the file does not exist in the workspace yet.
20. As a learner viewing Step 4–6 of a multi-step journey, I want a top-right segmented **`[ ◎ Focus | ⊡ Fit ]`** camera control paired with a separate **`[ − | + ]`** zoom stepper, so that I can switch effortlessly between full-workflow overview and active-step zoom.
21. As a learner clicking **`Focus`**, I want the camera to smoothly zoom onto the active step, its helpers, and **all** of its `.md` doc pills (expanded into centered rows with no `+N` truncation), while dimming non-active steps and edges cleanly.
22. As a learner stepping `Next →` or `← Prev` while in **`Focus`** mode, I want the camera to glide automatically onto each new active step.
23. As a learner clicking **`Fit`**, I want the camera to smoothly frame the entire revealed workflow and return to compact 2-pill + `+N` doc chips.
24. As a learner on the **Learn** canvas, I want a discreet top-left contextual legend showing only the indicators currently visible on screen (`Active step`, `Invoked helper`, `Detour branch`, `↓ Reads`, `✎ Writes`, `⇄ Reads & writes`, `◌ Not in repo`), so that colors and icons are immediately clear without clutter.
25. As a learner who wants a pure skill-only view, I want a discreet bottom-right **`Docs On / Off`** toggle pill that hides or shows all canvas `.md` nodes (and hides doc keys from the legend when off) without resetting camera pan or zoom.
26. As a learner advancing across steps of different lengths, I want the **Learn** viewport locked to a static `100vh` flex layout with an anchored bottom-center **`[ ← Prev | Next → ]`** stepper pill (switching to **`Replay ↺`** on the last step, with **`Play`** and duplicate step counter removed), so that navigation buttons never shift under my cursor and resizing the window adjusts the canvas cleanly.
27. As a learner switching tabs or reopening a **Namespace Guide**, I want `cameraMode` (`'fit' | 'focus'`) and `showCanvasDocs` (`boolean`) persisted in `vscode.setState()`, so that my canvas preferences survive tab switches.

### Consistent Peek Popovers & Boxless Editorial Learn Coach

28. As a learner clicking the **active step card** on the **Learn** canvas, I want a frosted-glass **Active Step** peek popover (summary, clickable Markdown docs, and an explicit **`Open in Skill Inspector ↗`** button) instead of an unexpected tab jump, while clicking any non-active step card still jumps straight to that step.
29. As a learner with an **Active Step**, **Runtime Helper**, or **`+N` Docs** popover open, I want clicking anywhere outside the popover on the canvas or pressing `Esc` to close it cleanly—and opening one popover to close any other open popover.
30. As a learner reading the **Learn** Coach pane, I want a boxless editorial layout containing `← All skills & workflows` at the top, `/skill` paired with a compact **`Inspect ↗`** button on the same row, a borderless **Example Prompt** with a left accent bar, **Why this step runs now**, a boxless tree-branch **Alternative Paths** list (`DETOUR` / `ALT` connectors replacing purple pill buttons), and always-open **How It Works** and **When to Use** sections beneath a hairline divider (with `Produces`, `Calls Internally`, `External Writes`, and the collapsible accordion box removed).
31. As a learner scrolling a long **Learn** Coach step, I want only the Coach body to scroll internally without clipping its bottom content or moving the canvas HUD.
32. As a learner reading prose containing inline code backticks (for example, `` `GLOSSARY.md` `` or `` `grilling` ``) in **Learn Coach** or **Skill Inspector**, I want backtick spans rendered as clean inline `<code>` pills instead of literal backtick characters.

### Boxless Editorial Skill Inspector

33. As a developer opening a **Skill Inspector**, I want a boxless editorial layout using hairline dividers instead of heavy bordered cards, with a labeled key–value metadata strip (`Namespace`, `Scope`, `State`, `Trigger`, `Group`, `Sets`) replacing unlabeled tag pills.
34. As a developer reading the **Skill Inspector**, I want a clean **`Markdown Docs`** section (omitted when empty) with uniform muted uppercase **`↓ Reads`** and **`✎ Writes`** subheadings and a 2-column list pairing each clickable `.md` pill (with live green dot or dashed `not in repo` state and glob match count) with its 1-line `purpose` description—and no redundant `Produces` or `External Writes` boxes.
35. As a developer using both Dark, Light, and High Contrast VS Code themes, I want every new Learn canvas control, tree-branch row, inline code pill, metadata strip, and Markdown Docs row to maintain sharp WCAG contrast across all themes.

## Implementation Decisions

### 1. Schema & Core Domain (`packages/core`, governed by ADR-0010)

- **Workspace Doc Reference shape (from prototype):**
  ```ts
  export interface WorkspaceDocReference {
    readonly path: string;
    readonly purpose: string;
  }

  export interface WorkspaceDocPresence {
    readonly exists: boolean;
    readonly matches: readonly string[];
  }
  ```
- **SkillExplanation v1 cleanup:** Replace `produces: string` and `externalWrites: readonly string[]` with required `docsRead: readonly WorkspaceDocReference[]` and `docsWritten: readonly WorkspaceDocReference[]` (each entry requires non-empty trimmed `path` and `purpose`; arrays sorted deterministically by `path`; empty `[]` allowed when a skill touches no user-visible workspace `.md` files). Reject unexpected legacy `produces` or `externalWrites` fields during strict validation.
- **SkillGraphJourney v1 cleanup:** Make `category`, `userPrompt`, `tagline`, and `steps[].prompt` strictly required non-empty strings in `SkillGraphStore` validation and serialization.
- **Companion Skill cleanup:** Remove `LEGACY_COMPANION_SKILL_NAMES`, legacy directory scanning/deletion, and `removedLegacySkills` from companion skill installation and service/CLI/VS Code results. Bump bundled `skillbase-setup` companion version to `2.0.0`, update Phase 1 instructions/examples to extract `docsRead` and `docsWritten` (`{ path, purpose }`, strictly user-visible workspace `.md` files only), and keep Phase 1 strictly skill-level (`contentHash` cache) and Phase 2 strictly namespace-level (`sourceHash` cache; rebuild stale namespaces from member skills).
- **Deterministic Workspace Doc Presence Resolver:** Add a core helper (exposed through `SkillBaseService`) that resolves a set of `.md` paths/globs against active workspace root(s) using `FileSystem` abstractions (no shelling out, works identically on in-memory `FakeFileSystem` and real disk). Exclude `node_modules`, `.git`, `dist`, `coverage`, and `.agents`. Support exact relative paths, single-segment `*`, and recursive `**/` globs. Deduplicate and sort matched paths deterministically. When no workspace roots exist, return `{ exists: false, matches: [] }` for every pattern.
- **CLI & Ink TUI alignment:** Update `ExplanationFormatter`, `runCli`, and Ink TUI `DetailPane` to render `Reads` / `Writes` (`path — purpose`) and remove `Produces` / `External Writes` and `removedLegacySkills` output.

### 2. VS Code Extension & Webviews (`packages/vscode`)

- **Extension Host (`SkillBaseExtension`):**
  - Compute `workspaceDocPresence` for the skills rendered in **Namespace Guide** and **Skill Inspector** on panel open, skill toggle, and refresh (reusing the existing watcher and refresh lifecycle; no recursive `**/*.md` watcher).
  - Handle `openWorkspaceDoc` webview messages: if `matches.length === 1`, open that workspace file directly via the VS Code host (`openFile`); if `matches.length > 1`, present a VS Code QuickPick of sorted relative paths and open the selected file; if `matches.length === 0`, show a calm informational message (`"<pattern> is not in this workspace yet."`).
- **Learn View (`LearnFlowWebviewRenderer` & `InspectorWebviewRenderer`):**
  - Lock Namespace Guide outer layout (`body.ns-guide-body` → `main.ns-stage` → `#learn-root.learn-wrap`) to `height: 100vh` flexbox with `min-height: 0` on `.coach-pane` / `.coach-body` and `flex-shrink: 0` on `.coach-body > *` so the canvas height never shifts across steps, only `.coach-body` scrolls when tall, and window resizes refit cleanly via `ResizeObserver`.
  - Remove all `Play` / auto-advance timer code, UI buttons, keyboard `Space` play binding, and `playing` state.
  - Anchor the bottom-center `[ ← Prev | Next → ]` (`Replay ↺` on final step) capsule on `#learn-canvas-wrap` (step counter lives in the Coach header).
  - Move the contextual `.canvas-legend` to top-left (showing only active/visible keys, capped width so it never collides with top-right camera controls), render `[ ◎ Focus | ⊡ Fit ]` + `[ − | + ]` in top-right, and render `Docs On / Off` in bottom-right.
  - Persist `mode` (`'hub' | 'journey' | 'skill'`), `focusSkillId`, `search`, `invFilter`, `cameraMode` (`'fit' | 'focus'`, default `'fit'`), and `showCanvasDocs` (`boolean`, default `true`) in `NamespaceGuideWebviewState` (`vscode.setState()`).
  - Render mini `.md` SVG doc nodes deterministically (underneath card by default; above active step card when helpers occupy below; capped at 2 + clickable `+N` Docs Popover in `Fit` mode; expanded into centered rows of up to 3 in `Focus` mode with non-active steps dimmed and camera smoothly focused onto the active step + helpers + expanded docs).
  - Clicking the active step card opens an **Active Step** peek popover (with explicit `Open in Skill Inspector ↗`); clicking outside any popover on the canvas or pressing `Esc` closes Active Step, Runtime Helper, and `+N` Docs popovers, and opening one closes any other open popover.
  - Render **Learn Coach** in boxless editorial style: `← All skills & workflows` at top, `/skill` + **`Inspect ↗`** heading row, borderless **Example Prompt** with left accent bar, **Why this step runs now**, tree-branch **Alternative Paths** (`DETOUR` / `ALT` hairline tree connectors), and always-open **How It Works** and **When to Use** beneath a hairline divider (no `Produces`, `Calls Internally`, `External Writes`, or collapsible accordion box).
- **Skill Inspector (`InspectorWebviewRenderer` & `WebviewHtmlUtils`):**
  - Render boxless editorial layout with hairline dividers and a labeled key–value strip (`Namespace`, `Scope`, `State`, `Trigger`, `Group`, `Sets`).
  - Render **`Markdown Docs`** (`↓ Reads` and `✎ Writes` with identical muted uppercase subheadings, clickable presence pills, and 1-line `purpose` descriptions) and remove `Produces` and `External Writes` cards.
  - Add a safe shared inline backtick formatter in `WebviewHtmlUtils` (HTML-escapes first, then wraps `` `...` `` in `<code class="md-inline-code">`) used across Learn Coach and Skill Inspector prose.
- **Post-implementation mock & data refresh:**
  - Re-run `/skillbase-setup --force` (or refresh workspace `.agents/skillbase-explanations.json` and `.agents/skillbase-graphs.json`) so all 123 workspace skills pass `skillbase explain --validate` and `skillbase graph --validate`.
  - Delete throwaway `docs/ux-mocks/md-docs-flow/`, regenerate the 1:1 baseline mock via `node scripts/generate-ux-baseline.mjs` (fixing the `<body class="...">` merge in the baseline shell as well), and package + verify `/tmp/skillbase-vscode.vsix`.

## Testing Decisions

- **Testing philosophy:** Follow `TESTING_STANDARDS.md` — test external behavior at the highest public seam, never private helpers or CSS trivia; Arrange/Act/Assert for unit tests (`UnitOfWork_StateUnderTest_ExpectedBehavior`), Given-When-Then for integration and E2E tests; keep unit line coverage well above the `>= 90%` build gate.
- **Seam 1 — Core Service & Store Seam (`SkillBaseService`, `ExplanationStore`, `SkillGraphStore`, `CompanionSkill`):**
  - Unit tests covering `docsRead`/`docsWritten` `{ path, purpose }` validation, deterministic sorting, rejection of `produces`/`externalWrites`, required `Learning Journey` fields, removal of legacy companion cleanup, and workspace `.md` glob/path presence resolution (exact paths, `*` and `**/` globs, multi-root workspaces, ignored directories, no-workspace fallback).
  - Real-FS integration tests verifying live `.md` presence resolution, `validateExplanations`, `validateGraphs`, and `installAllCompanionSkills`.
  - Prior art: existing `tests/unit/core/SkillExplanations.test.ts`, `tests/unit/core/SkillGraphs.test.ts`, `tests/integration/core/ExplanationsIntegration.test.ts`, `tests/integration/core/GraphsIntegration.test.ts`.
- **Seam 2 — CLI & Ink TUI Seam (`runCli`, `DetailPane`, compiled binary E2E):**
  - Unit tests verifying `explain <skill>`, `explain --validate`, `graph --validate`, `setup-skill --json`, and Ink TUI `DetailPane` rendering `Reads` / `Writes` doc references.
  - E2E tests against the compiled CLI binary in an isolated temp workspace verifying end-to-end validation and failure on missing required fields.
  - Prior art: `tests/unit/cli/ExplainAndSetupCommand.test.ts`, `tests/unit/cli/GraphCommand.test.ts`, `tests/unit/cli/InteractiveTui.test.tsx`, `tests/e2e/CliBinaryE2e.test.ts`.
- **Seam 3 — VS Code Extension & Webview Seam (`SkillBaseExtension`, `LearnFlowWebviewRenderer`, `InspectorWebviewRenderer`, `WebviewHtmlUtils`, `vm.Script` DOM harness, bundle E2E):**
  - Unit tests verifying: mini `.md` canvas doc node placement (zero overlap with helpers), `Fit` (`+N` Docs Popover) vs `Focus` (expanded docs + camera focus + dimmed non-active steps), `[ ◎ Focus | ⊡ Fit ]` + `[ − | + ]`, anchored bottom-center stepper (`Replay ↺`, zero `Play`), `Docs On / Off`, persisted `cameraMode`/`showCanvasDocs`, outside-click/`Esc` dismissal for Active Step / Runtime Helper / Docs popovers, boxless Coach (`Alternative Paths` tree, always-open details, `Inspect ↗`), boxless Skill Inspector (labeled Key–Value strip, inline `<code>`, 2-column `↓ Reads` / `✎ Writes` with `purpose`), and `openWorkspaceDoc` routing (1 match → open file; multiple → QuickPick; 0 → calm notice).
  - Real-FS integration tests verifying live `.md` opening from `SkillBaseExtension`, `skillsStatusUpdated` sync, and `VsCodeBundleE2e` bundle verification.
  - Prior art: `tests/unit/vscode/LearnFlowWebview.test.ts`, `tests/unit/vscode/EnhancedNativeWorkbench.test.ts`, `tests/unit/vscode/NamespaceGuideLiveSync.test.ts`, `tests/integration/vscode/VsCodeExtensionIntegration.test.ts`, `tests/e2e/VsCodeBundleE2e.test.ts`.

## Out of Scope

- Tracking non-Markdown workspace files (such as `package.json`, `build-levels.json`, or shell scripts) or OS temp files.
- Adding a recursive `**/*.md` filesystem watcher for live doc presence updates.
- Adding a full multi-band namespace map tab (the **Namespace Guide** is now a single tabless **Learn** experience uniting the Editorial Hub, Guided Workflows, and **Single-Skill Focus Graphs**).
- Backwards-compatibility shims for pre-existing `produces`/`externalWrites`, `v1.0` optional journey fields, or legacy `skillbase-explain`/`skillbase-graph` companion skills.

## Further Notes

- Authoritative visual reference prototype (to be deleted after implementation and replaced by regenerated baseline): `docs/ux-mocks/md-docs-flow/index.html` (verified in Dark and Light themes).
- Binding architecture record: `docs/adr/0010-workspace-doc-references-and-editorial-learn-ux.md`.
- Domain vocabulary: `GLOSSARY.md` (**Workspace Doc Reference**, updated **Skill Explanation**, updated **Learning Journey**).
