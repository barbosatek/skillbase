# Proposal A — Enhanced Native Workbench: Iterative Review Log

## Review #1 (Auditing Mock v1 against VS Code API Constraints & SkillBase Workflows)

### Findings & Concrete Defects

1. **Fragile inline `onclick` string interpolation (`index.html`):**
   - `copyText('${escapeHtml(ex)}')` and similar inline handlers do not escape single quotes (`'`). Real skill examples or descriptions containing apostrophes will throw syntax errors.
   - **Fix:** Replace inline `onclick` copy strings with `data-copy` attributes handled via clean event delegation, and add a dedicated JS-safe attribute/key encoder where needed.

2. **Missing explanation default tab friction (`retro`, `internal-telemetry-guard`):**
   - Opening a skill with `explanation === null` defaults to the empty **Explanation** sub-tab, forcing an extra click to view `Raw SKILL.md`. Real `SkillBaseExtension.ts` opens `SKILL.md` directly when no explanation exists.
   - **Fix:** Auto-select the `Raw SKILL.md` sub-tab when `skill.explanation === null`, while keeping the amber **No SkillBase Explanation Yet** banner with copyable `/skillbase-explain <name>` visible above it.

3. **Empty Namespace Guide state (`skillbase` & custom assigned namespaces):**
   - Opening the Namespace Guide for a namespace without an entry in `skillbase-explanations.json` (e.g., `skillbase` or a newly assigned custom namespace) renders no guidance on how to generate a Namespace Guide.
   - **Fix:** Show an informative banner with copyable `/skillbase-explain <namespace>` when no Namespace Guide metadata exists yet.

4. **Dynamic `Group By` toolbar icon & `Collapse/Expand All` completeness:**
   - The `Group By` button always shows the `organization` icon even when grouped by `set` or `scope`. Additionally, once collapsed, users have no one-click **Expand All Groups** action.
   - **Fix:** Dynamically reflect the active group mode icon (`organization` / `layers` / `folder-library`) on the `Group By` button, and add **Expand All Groups** in the `...` overflow menu (plus toggle behavior when all groups are collapsed).

5. **Dynamic Shadowing reconciliation on Delete:**
   - `tdd` (`global`) is shadowed by `tdd` (`workspace`). Deleting `workspace::tdd` left `global::tdd` displaying a stale `S` badge and shadowed banner.
   - **Fix:** Recompute `shadowedBy` state dynamically whenever skills are deleted so multi-scope shadowing stays truthful.

6. **Filtered Delete consistency in `SKILL SETS` view:**
   - Deleting a set with member skills while an Invocation Filter is active did not distinguish filtered vs. all member skills.
   - **Fix:** Offer explicit filtered vs. all options (matching `SkillBaseExtension.ts` `deleteGroup` rules) when an Invocation Filter hides set members, while always preserving the safe **Delete Set Only (Keep Files)** option.

7. **Native Tree Find (`Cmd/Ctrl+F`) navigation gaps:**
   - In Highlight mode (`findFilterMode = false`), collapsed groups hiding matches were not expanded, and there were no Prev/Next match navigation buttons or `Enter`-to-select support.
   - **Fix:** Auto-expand groups with matches during active find, add Prev/Next match cycling (`↑`/`↓` buttons + `Enter` in find input), and ensure accurate match count across all fields.

8. **Modal Dialog `Enter` submission & `Copy` visual confirmation:**
   - Pressing `Enter` inside InputBox modals (`Create Skill Set`, `Assign Namespace`) did not submit the form. Copy buttons only fired a toast without brief inline feedback.
   - **Fix:** Bind `Enter` to submit input modals and show brief inline `Copied` state on copy buttons.

9. **Drag-and-Drop auto-expand on collapsed `SKILL SETS` pane:**
   - If the `SKILL SETS` secondary view is collapsed when dragging a skill, the user has no visible drop targets.
   - **Fix:** Auto-expand `SKILL SETS` on dragover of its header (or drag start hint) and clearly display each scope's disk path in Scope-grouped tree descriptions/tooltips.

10. **Missing explanation scan cue in TreeView `description`:**
    - While `FileDecorationProvider` rightly reserves badges for `!` (conflict), `~` (stale), and `S` (shadowed), skills with `explanationStatus === 'missing'` had no subtle indicator in `TreeItem.description`.
    - **Fix:** Append `no explanation` to `TreeItem.description` for missing explanations so users can scan coverage without polluting `FileDecorationProvider` badges.

---

## Review #2 (Workflow Speed, Click-Count Friction, Keyboard Navigation, Visual Hierarchy & Multi-Scope Clarity)

### Findings & Improvements

1. **Incomplete TreeView keyboard navigation (`←` / `→` arrows & secondary tree):**
   - `ArrowLeft` / `ArrowRight` did not collapse/expand groups or navigate between child skills and parent groups in `#skills-tree`. `#sets-tree` lacked keyboard navigation altogether, and QuickPick selection did not call `scrollIntoView`.
   - **Fix:** Implement full VS Code-standard `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Space`/`Enter` navigation in `#skills-tree` (including parent jump on `ArrowLeft` from a child skill) and `ArrowUp`/`ArrowDown`/`Space`/`Enter` in `#sets-tree`, plus `scrollIntoView` in QuickPick.

2. **Multi-set assignment click friction:**
   - Assigning or removing multiple Skill Sets on a skill required reopening the single-select QuickPick once per set.
   - **Fix:** Upgrade **Manage Sets** to an authentic native VS Code multi-select QuickPick (`canPickMany: true`) with checkboxes, instant toggle with `Space`/click, a `+ Create New Set...` action, and a single `Apply` button.

3. **Asymmetric multi-scope shadowing clarity:**
   - `global::tdd` displayed a "Shadowed by workspace" banner, but `workspace::tdd` gave no indication that it actively shadows `global::tdd`. Additionally, every tab label appended `(workspace)`, wasting tab bar width.
   - **Fix:** Add a reciprocal **"Shadows lower-precedence scope"** info banner on shadowing skills (with jump link to the shadowed copy), and show scope suffixes in Editor Tab titles only when a skill is non-workspace (`global`, `packages/core`) or shares a name across multiple scopes.

4. **Visual hierarchy for side-effect safety & workflow status:**
   - `External Writes` and `Platform Limits` in the Skill Inspector rendered as undifferentiated comma/dot strings, making side-effect risk hard to scan quickly. In the Namespace Guide, the colored dots on `/skill` workflow chips lacked a compact legend.
   - **Fix:** Visually differentiate `Read-only (no external writes)` from active external write targets with concise list badges, render `Platform Limits` as scannable items, and add a compact inline legend (`Enabled • Disabled • Conflict • Not installed`) to the Suggested Workflow header.

5. **Responsive Tree Find bar at narrow sidebar widths:**
   - Adding Prev/Next buttons in v2 squeezed `#tree-find-input` when the sidebar sash is dragged to its 220px minimum.
   - **Fix:** Make `.tree-find-widget` fluid (`left: 8px; right: 8px; width: auto; max-width: 320px;`) so the input stays readable at every sidebar width.

6. **Sidebar-to-Editor reveal sync & fast Attention triage:**
   - Jumping to a skill from a Namespace Guide chip or Shadowed banner did not update sidebar selection. And triaging multiple attention items (conflicts + stale explanations) required hunting through collapsed groups.
   - **Fix:** Sync sidebar selection (expanding its parent group if needed) when opening a skill tab, and add a **Show Attention Items (Conflicts & Stale)** QuickPick accessible from the Command Palette and Status Bar.

---

## Review #3 (Final Polish Audit: Edge Cases, Light+/Dark+ Contrast, Tab Management, Live Sync & Safety)

### Findings & Final Polish Fixes

1. **Light+ theme contrast failures (WCAG AA):**
   - Symlink badge and icon used hardcoded `#c586c0` (pale lavender on Light+ white background, ~2.6:1 contrast). API Boundaries accent `#a78bfa` was also low-contrast in Light+, and muted `S` decoration badges faded against the blue focused-selection background.
   - **Fix:** Move symlink color (`--color-symlink`), API accent (`--color-api-accent`), and find highlight (`--bg-find-match`) into Dark+/Light+ theme variables (`#8b3f8f` / `#6d28d9` on Light+), and enforce high-contrast badge colors on focused selected rows.

2. **Single-pass regex in `linkifySkillNames`:**
   - Iterating over `knownNames` with repeated `.replace()` calls could theoretically match text inside previously injected HTML attributes.
   - **Fix:** Compile a single combined alternation regex sorted longest-first so replacements happen in one safe pass over escaped text only.

3. **Toolbar Collapse/Expand icon live sync on manual group toggle:**
   - Manually collapsing every group via row clicks called `renderSkillsTree()` without `renderChromeMeta()`, leaving the toolbar icon showing **Collapse All** instead of **Expand All**.
   - **Fix:** Refresh `renderChromeMeta()` on manual group toggle so toolbar state always stays synchronized.

4. **Native Tab Management & Activity Bar interactions:**
   - Tabs lacked middle-click close and right-click tab context menu (`Close`, `Close Others`, `Close All`). Clicking the Activity Bar SkillBase icon did not toggle sidebar visibility, and clicking the attention badge did not jump directly to attention triage.
   - **Fix:** Add middle-click close and tab context menu, toggle sidebar on Activity Bar icon click, and wire direct click on the Activity Bar badge to **Attention Items** triage.

5. **Drag-and-Drop target discoverability:**
   - While dragging a skill row, the secondary **Skill Sets** view updated its header description, but did not visually cue the drop area until hovered.
   - **Fix:** Add a subtle active drop-zone outline on `#sets-tree` while `body.is-dragging-skill` is active so drag-to-set affordance is unmistakable.
