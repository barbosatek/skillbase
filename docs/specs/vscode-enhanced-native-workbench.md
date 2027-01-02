# Feature Spec: VS Code Enhanced Native Workbench (Proposal A)

## Problem Statement

SkillBase's current VS Code extension uses a single basic `TreeView` with inline icon toggles, plain text tooltips, three separate grouping buttons in the view toolbar, and static read-only Markdown previews. When managing dozens or hundreds of installed skills across multiple scopes and authors, users face unnecessary friction:

- Toggling skills requires hovering to find a tiny inline icon instead of clicking a direct checkbox.
- Conflict, stale-explanation, and shadowed states compete for space inside one crowded description string with no visual color distinction.
- Assigning skills to **Skill Sets** requires repetitive multi-step QuickPick + InputBox dialogs instead of direct drag-and-drop or multi-select checkboxes.
- Clicking a skill opens a static Markdown preview with no interactive actions (cannot toggle, resolve conflicts, edit sets/namespaces, copy `/skillbase-explain` commands, switch to raw `SKILL.md`, or jump along a **Namespace Guide** workflow).
- Triaging conflicts and stale explanations requires hunting manually through collapsed tree groups.

## Solution

Upgrade the VS Code extension to **Proposal A — Enhanced Native Workbench**, combining 100% native VS Code Sidebar APIs for effortless daily management with interactive Editor `WebviewPanel` tabs for deep inspection and author workflows:

1. **Native `SKILLS` `TreeView`:** Adds native binary checkboxes (`TreeItemCheckboxState` with manual management so conflicts never overwrite), `FileDecorationProvider` single-character color badges (`!` conflict, `~` stale, `S` shadowed), Activity Bar `TreeView.badge` attention counter, compact ≤4-icon toolbar (`Group By` QuickPick, `Filter by Invocation`, `Attention Items`, `Refresh`), trusted `MarkdownString` tooltips with clickable `command:` actions, and `viewsWelcome` empty states.
2. **Native `SKILL SETS` Secondary `TreeView`:** Collapsible native view directly beneath `SKILLS` with 1-click set checkboxes, `+` set creation, and `TreeDragAndDropController` drag-and-drop so users drag any skill onto any Skill Set (including empty sets).
3. **Interactive Editor `WebviewPanel` Tabs (`Skill Inspector` & `Namespace Guide`):** Clicking a skill opens a theme-aware **Skill Inspector** with instant Toggle, side-by-side Conflict Resolution, bidirectional Shadowing precedence notices, stale/missing explanation banners with copyable `/skillbase-explain`, inline **Manage Sets** (multi-select QuickPick) and **Assign Namespace** triggers, Delete to Trash, and a sub-tab toggle between **Explanation** and **Raw `SKILL.md`** (auto-defaulting to Raw `SKILL.md` when no explanation exists). Clicking a Namespace's book icon or badge opens the interactive **Namespace Guide** with clickable **Suggested Workflow** steps, Task Group filters, and filter-aware Enable/Disable All.
4. **Live Synchronization:** Open `WebviewPanel` tabs, `FileDecorationProvider` badges, both native `TreeView`s, `TreeView.badge`, and the Status Bar stay synchronized in real time via `WorkspaceWatcher` and extension commands.

## User Stories

1. As a VS Code user, I want native checkboxes on every skill row in the **Skills** tree, so that I can enable or disable any skill with one click.
2. As a VS Code user, I want checking a conflicted skill's checkbox to intercept safely and open conflict resolution instead of silently overwriting files, so that I never lose local edits.
3. As a VS Code user, I want single-character color badges (`!` red for conflict, `~` amber for stale explanation, `S` muted for shadowed) on tree items via `FileDecorationProvider`, so that I can scan skill health at a glance.
4. As a VS Code user, I want an Activity Bar badge showing the count of items needing attention (conflicts and stale explanations), so that issues are visible even when the sidebar is collapsed.
5. As a VS Code user, I want missing-explanation status communicated in the skill's hover tooltip and Skill Inspector rather than crowding the Sidebar row description, so that skill names remain readable at default sidebar widths.
6. As a VS Code user, I want rich Markdown hover tooltips on skills with their ASD-STE100 summary and clickable command links (Toggle, Open Raw `SKILL.md`, Resolve Conflict), so that I can inspect and act without opening a tab.
7. As a VS Code user, I want a single **Group By** toolbar button (switching between Namespace, Skill Set, and Scope via QuickPick) so that the sidebar toolbar stays uncluttered with at most four icons.
8. As a VS Code user, I want a helpful empty state (`viewsWelcome`) when no skills match an active Invocation Filter, with a one-click action to reset the filter, so that I never stare at a blank tree.
9. As a VS Code user, I want a collapsible **Skill Sets** tree view directly below **Skills** with native checkboxes on each set, so that I can toggle an entire Skill Set in one click.
10. As a VS Code user, I want to drag a skill from **Skills** and drop it onto any **Skill Set** (including an empty set), so that organizing sets feels effortless.
11. As a VS Code user, I want a `+` Create Skill Set button in the **Skill Sets** header, so that I can create new sets directly from the sidebar.
12. As a VS Code user, I want **Manage Skill Sets** on a skill to open a native multi-select QuickPick (`canPickMany: true`) with checkboxes and a `+ Create New Set...` option, so that I can assign or remove multiple sets in one step.
13. As a VS Code user, I want an **Attention Items** QuickPick (accessible from the Command Palette, toolbar overflow, and Status Bar when conflicts exist) listing every conflict and stale explanation, so that I can triage issues rapidly.
14. As a VS Code user, I want clicking a skill to open an interactive **Skill Inspector** `WebviewPanel` styled with VS Code's active Dark+ or Light+ theme variables, so that I can read explanations and act in one place.
15. As a VS Code user, I want the **Skill Inspector** to auto-select the **Raw `SKILL.md`** sub-tab when a skill has no stored explanation yet while displaying a banner with a copyable `/skillbase-explain <name>` command, so that I immediately see useful content without an extra click.
16. As a VS Code user, I want the **Skill Inspector** to display a side-by-side **Conflict Banner** (`Keep Active` / `Keep Disabled`) with both disk paths when a skill is in conflict, so that I can resolve conflicts confidently.
17. As a VS Code user, I want bidirectional shadowing notices in the **Skill Inspector** (`Shadowed by <scope>` on lower-precedence copies and `Shadows <scope> copy` on higher-precedence copies, with jump links), so that multi-scope precedence is unmistakable.
18. As a VS Code user, I want external writes in the **Skill Inspector** clearly distinguished between `Read-only` and active write targets, alongside Platform Limits, Differences from Similar Skills, and one-click copyable Examples, so that I can evaluate a skill safely before invoking it.
19. As a VS Code user, I want to toggle status, manage sets, assign namespace, open raw `SKILL.md`, or delete to OS Trash directly from the **Skill Inspector** header, so that I do not have to jump back to the sidebar.
20. As a VS Code user, I want clicking a Namespace group's book icon or a skill's namespace badge to open an interactive **Namespace Guide** `WebviewPanel`, so that I can learn an author's skill collection as a cohesive system.
21. As a VS Code user, I want clickable **Suggested Workflow** steps in the **Namespace Guide** with live status dots (enabled, disabled, conflict, not installed) that open the corresponding skill's Inspector and reveal it in the sidebar, so that I can follow an author's workflow effortlessly.
22. As a VS Code user, I want Task Group filter pills and filter-aware **Enable All** / **Disable All** buttons in the **Namespace Guide**, so that I can explore and toggle skills by task category.
23. As a VS Code user, I want an informative empty-guide banner with a copyable `/skillbase-explain <namespace>` when a namespace has no stored guide metadata yet, so that I know how to generate one.
24. As a VS Code user, I want all destructive deletions (single skill, symlink-safe delete, conflict dual-copy delete, filtered-vs-all group delete, set-only vs set-skills delete) to continue using native VS Code modal confirmations (`showWarningMessage({ modal: true })`) and OS Trash (`useTrash: true`), so that accidental data loss is impossible.
25. As a VS Code user, I want open **Skill Inspector** and **Namespace Guide** panels to refresh automatically whenever I toggle skills in the sidebar, resolve conflicts, or update files on disk, so that UI state never goes stale.

## Implementation Decisions

- **Single Host Abstraction Seam:** Extend the existing `VsCodeHost` boundary to cover `TreeItemCheckboxState` (`manageCheckboxStateManually: true` + `onDidChangeCheckboxState`), `TreeView.badge`, `TreeView.reveal`, `TreeDragAndDropController`, `FileDecorationProvider`, `showMultiQuickPick`, `openWebviewPanel` (with `postMessage`, `update`, `reveal`, `onDidDispose`), and `writeClipboard`. Keep all business logic inside `SkillBaseService` and extension controllers with zero direct `vscode` imports outside the thin runtime adapter.
- **FileDecorationProvider Priority Rule:** Because VS Code's `FileDecorationProvider` allows only one short badge (≤2 characters) and one color per `resourceUri`, prioritize strictly: `conflict` (`!` error) > `stale` (`~` warning) > `shadowed` (`S` muted). Communicate `missing` explanations via hover tooltips and the Skill Inspector banner rather than consuming a decoration badge or crowding `TreeItem.description`.
- **Native Binary Checkbox Rule:** `TreeItemCheckboxState` supports only `Checked` and `Unchecked` (no tri-state). Use `manageCheckboxStateManually: true` on both `SKILLS` and `SKILL SETS`:
  - On `SKILLS`: enabled = `Checked`; disabled = `Unchecked`; conflict = `Unchecked` (checking intercepts and triggers Conflict Resolution).
  - On `SKILL SETS`: fully enabled non-empty set = `Checked`; empty, disabled, or partially enabled set = `Unchecked` (with `x/y partial` in `description`). Checking toggles all visible skills in the set.
- **Drag-and-Drop Contract:** Register a `TreeDragAndDropController` sharing a SkillBase MIME type so dragging skill nodes from `SKILLS` onto any set node in `SKILL SETS` calls `service.addToSet` and refreshes both views.
- **Interactive `WebviewPanel` Renderer & Security:** Build pure, deterministic HTML renderers for **Skill Inspector** and **Namespace Guide** using VS Code CSS theme variables (`--vscode-*`), strict Content-Security-Policy nonces, HTML escaping, single-pass regex linking for workflow skill mentions, and delegated `data-*` event handlers (no inline JS string interpolation). Never auto-open `WebviewPanel`s on startup.
- **Live Open-Panel Sync:** Track open `WebviewPanel` instances by panel ID (`skill:<scopeId>:<name>` and `namespace:<namespace>`). Reuse an existing panel on repeat clicks (`reveal()`), re-render all open panels during `refresh()`, and dispose all panels cleanly on extension deactivation.
- **Long-Term Alignment:** Proposal A's upgraded native Sidebar (`SKILLS` + `SKILL SETS` + `FileDecorationProvider` + `TreeDragAndDropController`) is designed to serve cleanly as the daily sidebar foundation if **Proposal D (SkillBase Studio)** is added in a future phase.

## Testing Decisions

- **Testing Philosophy:** Test observable behavior through the public extension seam (`activateSkillBaseExtension(host, service)`), never internal helper details or private state. Follow `TESTING_STANDARDS.md` (Arrange/Act/Assert, `UnitOfWork_StateUnderTest_ExpectedBehavior` for focused unit tests, Given-When-Then for workflow/integration tests, ≥90% coverage—targeting maximum meaningful branch coverage across all new modules).
- **Modules Under Test:**
  - `SkillDecorationProvider`: priority ordering (`conflict` > `stale` > `shadowed` > none), URI parsing, and change notification on refresh.
  - `SkillTreeDataProvider`: checkbox states, `resourceUri`, concise scope + warning `description`, trusted Markdown tooltips, and node lookup for `reveal()`.
  - `SkillSetsTreeDataProvider` & Drag-and-Drop: set checkbox states (full, partial, empty), child skill listing, drag payload serialization, and drop assignment onto existing and empty sets.
  - `InspectorWebviewRenderer`: Skill Inspector HTML (fresh, stale, missing auto-defaulting to Raw `SKILL.md`, conflict banner, bidirectional shadowing banners, symlink badge, HTML escaping, CSP nonce) and Namespace Guide HTML (workflow stepper links, status dots, task-group filtering, missing guide banner).
  - `SkillBaseExtension`: checkbox toggle & conflict interception, `TreeView.badge` count updates, multi-select `QuickPick` set management + `+ Create New Set...`, `Attention Items` triage, `Group By` QuickPick, Webview `postMessage` round-trips, live open-panel refresh on state change, and clean disposal.
- **Prior Art:** Follow existing patterns in `tests/unit/vscode/VsCodeExtension.test.ts`, `tests/integration/vscode/VsCodeExtensionIntegration.test.ts` (real `NodeFileSystem` + live `fs.watch`), and `tests/e2e/VsCodeBundleE2e.test.ts` (compiled bundle + `package.json` contribution checks).

## Out of Scope

- Full-page **SkillBase Studio** multi-view dashboard (`Catalog` 5-facet table + bulk selection bar + dedicated `Health & Conflicts` view) — deferred to **Proposal D** as a future design phase.
- Custom Sidebar `WebviewViewProvider` replacing native `TreeView`s (Proposal B).
- Modifying `packages/core` domain semantics or CLI commands (this spec is scoped to `packages/vscode`).

## Further Notes

- Reference interactive prototype: `docs/ux-mocks/proposal-a-native-inspector/index.html` and `docs/ux-mocks/proposal-a-native-inspector/REVIEW_LOG.md`.
- Long-term architectural direction prototype: `docs/ux-mocks/proposal-d-hybrid-studio/index.html`.
