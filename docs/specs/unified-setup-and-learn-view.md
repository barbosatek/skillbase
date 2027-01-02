# Spec: Unified `skillbase-setup` Companion Skill & `[ Learn | Graph | Skills ]` VS Code Experience

> **Superseded in part by [ADR-0010](../adr/0010-workspace-doc-references-and-editorial-learn-ux.md):** See [Workspace Doc References, Pre-Release Schema Cleanup, and Editorial Learn UX](workspace-doc-references-and-editorial-learn-ux.md) for `/skillbase-setup` `v2.0.0` (legacy companion cleanup removed), required **Learning Journey** fields, clickable canvas `.md` doc nodes, `[ ◎ Focus | ⊡ Fit ]` camera HUD, anchored bottom-center stepper (`Play` removed), peek popovers, and the boxless editorial Coach and **Skill Inspector** UX.

## Problem Statement

Developers who install multi-skill collections (such as 26–60 skills from a single author) face two major friction points in SkillBase today:

1. **Fragmented metadata setup:** Users must know, remember, and run two separate global **Companion Skills** (`/skillbase-explain` and `/skillbase-graph`) whenever they install or update skills, cluttering `~/.agents/skills/` and leaving one sidecar store stale when the other is refreshed.
2. **High cognitive load when learning a Namespace:** Opening a **Namespace Guide** immediately confronts the learner with either a dense 37–60 node graph or a stacked wall of `Suggested Workflow` prose above a cramped 4-column table. Learners cannot start from a realistic task prompt and watch the exact sequence of user-invoked skills—and the internal helper skills they call under the hood—unfold one step at a time. In addition, toggling a skill in the sidebar forces a full webview re-render that resets pan/zoom and interrupts walkthrough progress.

## Solution

1. **One consolidated Companion Skill (`/skillbase-setup`):** Consolidate `skillbase-explain` and `skillbase-graph` into a single global `/skillbase-setup` **Companion Skill** that populates and validates both deterministic sidecar stores (`skillbase-explanations.json` and `skillbase-graphs.json`) in one run, supports targeted partial runs (`<namespace>`, `<skill>`, `explanations only`, `graphs only`, `--force`), and safely cleans up unmodified legacy SkillBase-managed `skillbase-explain` and `skillbase-graph` folders on upgrade.
2. **Backwards-compatible Learning Journey fields (`skillbase-graphs.json` `schemaVersion: 1`):** Extend **Skill Graph** journeys with four optional fields (`category`, `userPrompt`, `tagline`, and per-step `prompt`) so the **Learn** view displays authentic task prompts without requiring a third sidecar store.
3. **Unified `[ Learn | Graph | Skills ]` Namespace Guide & cohesive VS Code webviews:** Replace the stacked header and two-tab layout with one flat toolbar (`Author · active/total` | `[ Learn | Graph | Skills ]` | `Enable All · Disable All`), smart defaults (`Learn` → `Graph` → `Skills`), a progressive step-by-step **Learn** experience (compact Task Picker → split Narrative Coach + animated 2-tier S-curve constellation), a restyled Focus Reflow **Graph**, a scannable grouped-card **Skills** directory with instant search and inline toggles, and a matching **Skill Inspector**—all bound to VS Code `--vscode-*` theme tokens and kept live via `vscode.setState()` plus incremental `postMessage` status updates.

## User Stories

1. As a developer installing a new author's skill collection, I want to run one global `/skillbase-setup` **Companion Skill** in my harness, so that both **Skill Explanations** and **Skill Graphs** (with **Learning Journeys**) are generated and validated in a single step.
2. As a developer updating one skill or one **Namespace**, I want to pass a scope target or partial-run instruction (such as `/skillbase-setup mattpocock/skills`, `explanations only`, `graphs only`, or `--force`) to `/skillbase-setup`, so that I avoid regenerating unchanged metadata.
3. As an existing SkillBase user upgrading the CLI or VS Code extension, I want unmodified legacy `skillbase-explain` and `skillbase-graph` folders in `~/.agents/skills/` (or `~/.agents/skills-disabled/`) to be cleaned up automatically when `skillbase-setup` installs, so that my slash-command list stays clutter-free.
4. As a developer who authored a custom skill named `skillbase-explain` or `skillbase-graph` without SkillBase's version header, I want SkillBase's upgrade cleanup to skip my custom folder, so that my own files are never deleted.
5. As a developer who deliberately disabled `skillbase-setup`, I want automatic updates on VS Code activation or `skillbase setup-skill` to update the disabled copy in place, so that SkillBase never creates an active/disabled **Conflict**.
6. As a CLI user running `skillbase setup-skill`, I want clear output showing `skillbase-setup` installation/update status and any cleaned-up legacy **Companion Skill** folders, so that I can verify my global setup immediately.
7. As a developer running `skillbase explain --status|--validate` or `skillbase graph --status|--validate`, I want those deterministic CLI subcommands to continue working identically, so that `/skillbase-setup` and existing scripts remain reliable.
8. As a developer inspecting missing or stale metadata banners in VS Code or CLI help, I want every prompt hint and Copy Command action to reference `/skillbase-setup`, so that I am never told to invoke deprecated skill names.
9. As a team committing `.agents/skillbase-graphs.json` (`v1.0`) in Git, I want existing graph files without the new optional **Learning Journey** fields to load and render cleanly with sensible fallbacks, so that upgrades never break existing workspaces.
10. As a developer running `/skillbase-setup` on a **Namespace**, I want each **Learning Journey** to store a `category`, realistic `userPrompt`, concise `tagline`, and concrete per-step `prompt`, so that the **Learn** view feels immediately actionable.
11. As a developer deleting a skill via SkillBase, I want deleted skills to be pruned from `skillbase-graphs.json` (nodes, edges, journeys, router, setup) while preserving valid optional journey fields on remaining steps, so that graphs never develop dangling references.
12. As a developer opening a **Namespace Guide** in VS Code, I want a single flat header bar with **`[ Learn | Graph | Skills ]`** and batch `Enable All` / `Disable All` actions, so that navigation never wastes vertical space on nested tabs.
13. As a developer opening a **Namespace Guide** that has **Learning Journeys**, I want it to open on **Learn** by default, so that I start with the calmest onboarding experience.
14. As a developer opening a **Namespace Guide** that has a **Skill Graph** without journeys, I want it to default to **Graph**, so that I land directly on the interactive mental model.
15. As a developer opening a **Namespace Guide** with no stored **Skill Graph**, I want it to default to **Skills** with a clear banner and copyable `/skillbase-setup <namespace>` command, so that I know how to unlock **Learn** and **Graph**.
16. As a developer on the **Learn** Task Picker, I want compact 2-column workflow cards displaying category, title, quoted user prompt, tagline, and step count, so that I can pick a realistic task without reading technical documentation first.
17. As a developer unsure which workflow fits my problem, I want the Task Picker to mention the **Namespace**'s `routerSkill` when present, so that I know the fallback slash command to start with.
18. As a learner stepping through a **Learning Journey**, I want a split Narrative Coach showing a segmented progress track, `/skill-id`, human role, clean recessed example prompt (without a noisy Copy box), why this step runs now, and what it produces, so that I grasp what to type and why in seconds.
19. As a learner on a step that calls helper skills internally (`invokes`), I want user-invoked skills to remain the primary spine while internal helpers appear clearly as secondary warm-amber pills and subordinate cards beneath the active step, so that I distinguish what I type from what runs automatically.
20. As a learner curious about an internal helper skill, I want clicking its pill or canvas card to open a compact floating popover (role, summary, `Open in Skill Inspector ↗`) rather than immediately switching editor tabs, so that I stay anchored in the walkthrough.
21. As a learner exploring edge cases mid-flow, I want interactive `What if?` pills (`Detour` / `Alt`) that animate a branch card above the active step with a single-line `← Return to flow` button, so that I can explore alternatives safely.
22. As a learner who wants deeper reference details on the current step, I want a collapsed `Details about /<skill>` accordion (`How It Works`, `When to Use`, `External Writes`, `Open in Skill Inspector ↗`), so that secondary metadata stays hidden until requested.
23. As a learner advancing through a journey, I want `← Prev`, `▶ Play / ❚❚ Pause` (with animated progress sweep), `Next →` (switching to `Replay ↺` on the final step), and keyboard shortcuts (`ArrowLeft`, `ArrowRight`, `Space`, `Esc`), so that I can control pacing effortlessly.
24. As a learner watching the Progressive Constellation canvas, I want steps to reveal incrementally along a zero-overlap 2-tier S-curve with smooth `stroke-dashoffset` line drawing, traveling glow pulses, edge-label pills, and automatic camera framing, so that I am never overwhelmed by 40+ nodes at once.
25. As a developer clicking any previously revealed step card on the **Learn** canvas, I want to jump directly back to that step (or open its **Skill Inspector** if clicking the active step), so that navigation between canvas and coach feels immediate.
26. As a developer working in a narrow VS Code split editor (`< 760px`), I want the **Learn** Narrative Coach to stack cleanly above the Progressive SVG Canvas and the header count to collapse before truncating the **Namespace** title, so that both panes remain legible.
27. As a developer switching to the **Graph** segment, I want the full 5-band semantic **Focus Reflow** map (`Focus Reflow | Keep Map`, `1-Hop | Full Chain`, search, edge filters, Pivot Drawer, `Copy Mermaid`) styled with the same elevated cards, open chevrons, unified edge palette, and frosted-glass HUD as **Learn**, so that switching views feels seamless.
28. As a developer switching to the **Skills** segment, I want an instant search bar, `[ All | You invoke | Internal ]` segmented filter, Task Group pills with counts, an `Open Learn walkthrough →` link when journeys exist (falling back to `Suggested Workflow` when no journeys exist), and grouped scannable skill cards, so that browsing 37–60 skills is fast and readable.
29. As a developer browsing the **Skills** card grid, I want clicking a skill card's `Enabled` or `Disabled` pill to toggle that skill in place without leaving the directory, while clicking anywhere else on the card opens the **Skill Inspector**.
30. As a developer seeing a red `Conflict` pill on a **Skills** card, I want clicking it to open the **Skill Inspector** conflict resolver (`Keep Active` / `Keep Disabled`), so that SkillBase never silently overwrites a conflicted skill.
31. As a developer opening the **Skill Inspector**, I want it to share the same segmented `[ Explanation | Raw SKILL.md ]` bar, rounded summary and fact cards, human role subtitle, and syntax-colored example prompts, so that every SkillBase webview feels like one cohesive tool.
32. As a developer using any VS Code color theme (Dark+, Light+, Catppuccin, Solarized, High Contrast), I want all webviews to inherit base surfaces, text, and borders from VS Code `--vscode-*` CSS variables while preserving crisp card elevation and semantic flow accents, so that the extension blends natively into my editor.
33. As a developer toggling a skill in the sidebar (or from a **Skills** card) while **Learn**, **Graph**, or **Skills** is open, I want SkillBase to push an incremental `postMessage` status update and preserve my current segment, journey step, active detour, search query, and camera zoom via `vscode.setState()`, so that live refreshes never flash or kick me back to the Task Picker.
34. As a developer who runs `/skillbase-setup` while a **Namespace Guide** tab is open, I want `WorkspaceWatcher` detecting changes to `skillbase-graphs.json` or `skillbase-explanations.json` to trigger a full live re-render while restoring compatible `vscode.setState()` position, so that new journeys and explanations appear immediately.

## Implementation Decisions

- **Authoritative visual reference & ADR:** Follow [ADR-0009](../adr/0009-unified-setup-companion-skill-and-learn-view.md) and the approved full-extension prototype (`docs/ux-mocks/extension-v2/`). Retain `docs/ux-mocks/extension-v2/` as the active visual reference and remove the superseded `docs/ux-mocks/skill-graph/` mock once implementation ships.
- **Core Companion Skill consolidation (`@skillbase/core`):**
  - Replace the two bundled Companion Skill entries (`skillbase-explain`, `skillbase-graph`) with one bundled **`skillbase-setup`** definition (`disable-model-invocation: true`, `skillbase-companion-version: 1.0.0`).
  - Keep `installAllCompanionSkills()` (and `installCompanionSkill()`) as the public installation seam: install/update `skillbase-setup` globally (updating in place inside `<skills-dir>-disabled` if disabled so no conflict is created) and safely remove legacy `skillbase-explain` / `skillbase-graph` folders from active or disabled global directories **only** when their `SKILL.md` parses a non-null `skillbase-companion-version:` frontmatter value. Report legacy cleanup outcomes in the install result.
  - Keep `ExplanationStore` (`skillbase-explanations.json`) and `SkillGraphStore` (`skillbase-graphs.json`) as separate deterministic sidecar stores.
- **Core Graph schema extension (`@skillbase/core`, `schemaVersion: 1`, derived from prototype):**
  - Extend `SkillGraphJourney` and `SkillGraphJourneyStep` with optional fields preserved deterministically during normalization, serialization, validation, and skill-deletion pruning:
    ```ts
    interface SkillGraphJourneyStep {
      readonly node: string;
      readonly invokes: readonly string[];
      readonly note: string;
      readonly prompt?: string;
    }

    interface SkillGraphJourney {
      readonly id: string;
      readonly title: string;
      readonly category?: string;
      readonly userPrompt?: string;
      readonly tagline?: string;
      readonly steps: readonly SkillGraphJourneyStep[];
    }
    ```
  - Existing `v1.0` files omitting these fields remain 100% valid; trim empty optional strings to omitted keys so JSON stays deterministic.
- **CLI surface (`@skillbase/cli`):**
  - Update `skillbase setup-skill` output and help text to install `skillbase-setup` and report any removed legacy skills.
  - Update user-facing hints in `explain` / `graph` missing-store messages to suggest `/skillbase-setup`, while preserving `skillbase explain --status|--validate` and `skillbase graph --status|--validate|<namespace> [--mermaid]` contracts verbatim.
- **VS Code Extension webview architecture (`@skillbase/vscode`):**
  - Unify the **Namespace Guide** `WebviewPanel` around one flat ~48px bar: `Author · active/total` (count hides via container query before truncating title) | `[ Learn | Graph | Skills ]` | `Enable All · Disable All`.
  - Compute default segment deterministically: `learn` when `graph.journeys.length > 0`, `graph` when a graph exists with zero journeys, `skills` when no graph exists.
  - Split rendering cleanly into dedicated pure renderer modules for **Learn** (Task Picker + Narrative Coach + deterministic 2-tier S-curve progressive constellation layout), **Graph** (Focus Reflow 5-band semantic layout), **Skills** (grouped card directory + collapsible workflow + search/invocation/group filters), and **Skill Inspector** (`Explanation | Raw SKILL.md` segmented bar).
  - **Progressive constellation layout contract (derived from prototype):** Single row for `<= 4` steps; compact 2-tier S-curve (`3` columns per row, right-side turnaround arc) for `>= 5` steps; active step's `invokes` helpers fan symmetrically underneath; active detour branches above (shifted inward on right-flank steps so it never collides with the turnaround arc). Zero external CDNs, zero inline event handlers, strict CSP nonce.
  - **Theme integration:** Bind base canvas, surfaces, text, and borders to VS Code CSS variables (`--vscode-editor-background`, `--vscode-sideBar-background`, `--vscode-editorWidget-background`, `--vscode-editor-foreground`, `--vscode-descriptionForeground`, `--vscode-widget-border`, `--vscode-focusBorder`) with `body.vscode-light`, `body.vscode-dark`, and `body.vscode-high-contrast` overrides, while preserving rounded card geometry, `feDropShadow`, soft halos, frosted HUD, and semantic flow accents (blue `flows-into`, amber `invokes`, violet `detour`).
  - **Live refresh & webview state contract (derived from prototype):**
    ```ts
    interface NamespaceGuideWebviewState {
      segment: 'learn' | 'graph' | 'skills';
      journeyId: string | null;
      stepIndex: number;
      maxRevealed: number;
      activeDetour: { target: string; label: string; kind: string } | null;
      activeHelper: string | null;
      detailsOpen: boolean;
      fgSelectedId: string | null;
      fgLens: 'reflow' | 'inplace';
      fgDepth: '1hop' | 'full';
      fgSearch: string;
      skillsSearch: string;
      skillsMode: 'all' | 'user' | 'internal';
      taskGroup: string;
      workflowOpen: boolean;
    }
    ```
    - Persist state in the webview with `vscode.setState()` / `vscode.getState()`.
    - Distinguish **skill-status refreshes** (enable/disable/set changes) from **metadata refreshes** (`skillbase-graphs.json`, `skillbase-explanations.json`, or skill additions/deletions): push lightweight `postMessage({ type: 'skillsStatusUpdated', ... })` updates for status-only changes (updating active counts, card status pills, and node status indicators in place without rebuilding HTML or resetting SVG camera), and perform full HTML re-render only when metadata or membership changes.
    - Clicking a **Skills** card's `Enabled`/`Disabled` pill sends `toggleSkill`; clicking a `Conflict` pill sends `openSkillInspector`.
- **Workspace data & docs refresh:**
  - After implementation, run `/skillbase-setup` (or regenerate `.agents/skillbase-graphs.json` cleanly via the updated schema) so all 3 workspace namespaces include `category`, `userPrompt`, `tagline`, and per-step `prompt` fields and pass `skillbase graph --validate`.
  - Update `README.md`, `packages/vscode/README.md`, and `docs/specs/` to document `/skillbase-setup` and `[ Learn | Graph | Skills ]`.

## Testing Decisions

Every test must verify external, observable behavior at public module/package seams—never private helpers, CSS class trivia, or mocked internals. Tests must follow `TESTING_STANDARDS.md` (Arrange/Act/Assert, `UnitOfWork_StateUnderTest_ExpectedBehavior` for unit tests, Given-When-Then for integration/E2E tests) and push line and branch coverage as high as possible well above the `>= 90%` build gate across all three levels:

1. **Unit Tests (`pnpm test:unit`, Vitest v8 coverage gate >= 90%, targeting maximal meaningful coverage across modified modules):**
   - **Core (`SkillBaseService` + `SkillGraphStore` + `CompanionSkill` over `InMemoryFileSystem`):**
     - `installAllCompanionSkills()` creates `skillbase-setup`, updates outdated versions in place (active or disabled without creating conflicts), removes unmodified legacy `skillbase-explain` / `skillbase-graph` folders (active and disabled), and preserves user-authored folders lacking `skillbase-companion-version:`.
     - `SkillGraphStore` normalizes, sorts, validates, and serializes `v1.1.0` optional **Learning Journey** fields (`category`, `userPrompt`, `tagline`, `steps[].prompt`), accepts `v1.0` documents without optional fields, strips blank optional strings, rejects invalid graph structures, and preserves valid optional fields when `SkillDeleter` prunes deleted skills.
   - **CLI (`runCli` over `InMemoryFileSystem`):**
     - `skillbase setup-skill` installs `skillbase-setup`, reports removed legacy skills, and supports `--json`.
     - Missing-store messages and help text reference `/skillbase-setup`, while `explain` and `graph` status/validate/mermaid commands continue passing all existing contracts.
   - **VS Code (`activateSkillBaseExtension` over fake `VsCodeHost` + pure webview renderers):**
     - Activation auto-installs `skillbase-setup` and removes unmodified legacy skills when `autoInstallCompanionSkill` is `true`, and skips when `false`.
     - **Namespace Guide** smart default (`Learn` → `Graph` → `Skills`), single flat bar markup, CSP nonce, zero external CDNs, zero inline handlers, `vm.Script` compilation of all emitted webview scripts, `--vscode-*` theme token usage, and narrow `< 760px` responsive stack rule.
     - Deterministic progressive constellation layout geometry invariants: **zero bounding-box overlaps** across single-row (`<= 4` steps) and 2-tier S-curve (`>= 5` steps) journeys, active `invokes` helpers, and right-flank detours.
     - Webview message handling: toggling from a **Skills** card calls `toggleSkill` and pushes incremental `postMessage` status updates without rewriting `webview.html`; clicking a `Conflict` pill opens **Skill Inspector** instead of toggling; `openSkillInspector`, `enableNamespace`, `disableNamespace`, and `copyCommand` work end-to-end.
     - **Skill Inspector** renders unified segmented `[ Explanation | Raw SKILL.md ]` controls, role subtitle, conflict/stale/shadow banners, and `vm.Script`-valid scripts.
   - *Prior art:* `tests/unit/core/SkillGraphs.test.ts`, `tests/unit/core/SkillExplanations.test.ts`, `tests/unit/cli/ExplainAndSetupCommand.test.ts`, `tests/unit/vscode/SkillGraphWebview.test.ts`, `tests/unit/vscode/EnhancedNativeWorkbench.test.ts`.

2. **Integration Tests (`pnpm test:integration`, real `NodeFileSystem` + live watchers in isolated temp directories):**
   - **Core + CLI real filesystem:** Installing `skillbase-setup` and migrating real legacy `skillbase-explain`/`skillbase-graph` directories (active, disabled, and custom non-SkillBase files), plus validating real `skillbase-graphs.json` with `v1.1.0` journey fields and skill deletion pruning.
   - **VS Code real watched host (`VsCodeExtensionIntegration.test.ts`):**
     - Activation auto-installs `skillbase-setup` on real disk and cleans up unmodified legacy skills.
     - Opening a **Namespace Guide** defaults to `Learn`, toggling a workspace skill moves files to `<skills-dir>-disabled` and dispatches an incremental `postMessage` update without replacing panel HTML, and modifying `.agents/skillbase-graphs.json` or `.agents/skillbase-explanations.json` on disk triggers a full live HTML refresh.
   - *Prior art:* `tests/integration/core/GraphsIntegration.test.ts`, `tests/integration/vscode/VsCodeExtensionIntegration.test.ts`.

3. **E2E Tests (`pnpm test:e2e`, compiled `packages/cli/dist/bin.js` in isolated temp workspaces):**
   - Run compiled `skillbase setup-skill` in an isolated temp `HOME` containing pre-existing legacy `skillbase-explain` and `skillbase-graph` directories (one SkillBase-managed, one custom), verifying `skillbase-setup/SKILL.md` is created, SkillBase-managed legacy skill is removed, custom skill is preserved, and `skillbase graph --validate` + `skillbase graph <namespace>` succeed on `v1.1.0` **Learning Journeys**.
   - *Prior art:* `tests/e2e/CliE2e.test.ts`.

## Out of Scope

- Running an LLM or calling external AI APIs directly from SkillBase (SkillBase remains 100% deterministic; `/skillbase-setup` runs inside the user's agent harness).
- Standalone "Copy" command buttons inside the **Learn** Narrative Coach pane (explicitly removed to keep focus on understanding the flow).
- Custom free-text prompt topic input or "Enable skills in this flow" batch buttons inside **Learn**.
- Adding a separate `skillbase-learn` **Companion Skill** or third sidecar JSON file (`skillbase-learn.json`).
- Redesigning the native VS Code `SKILLS` / `SKILL SETS` sidebar Tree Views, Activity Bar badge, Status Bar, or Ink CLI TUI layout.
- Multi-workspace **SkillBase Studio** dashboard (Proposal D remains a separate future roadmap item).

## Further Notes

- Full visual reference prototype: `docs/ux-mocks/extension-v2/index.html` (Dark & Light themes, verified across all 3 real workspace namespaces).
- Accepted ADR: `docs/adr/0009-unified-setup-companion-skill-and-learn-view.md`.
- Domain vocabulary updated in `GLOSSARY.md` (`Companion Skill`, `Skill Graph`, `Learning Journey`).
- Required verification before completion: `pnpm typecheck`, `pnpm lint`, `pnpm build` (enforcing unit coverage + integration gates in `build-levels.json`), `pnpm test:e2e`, and packaging/reinstalling the updated `.vsix` to verify live auto-install and legacy cleanup in isolation.
