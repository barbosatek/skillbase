# Proposal D — Native Workbench + On-Demand SkillBase Studio (Hybrid A + C): Review Log

**Proposal:** Native VS Code Sidebar TreeViews + Single Reusable On-Demand `SkillBase Studio` WebviewPanel  
**Location:** `docs/ux-mocks/proposal-d-hybrid-studio/index.html`

---

## Review #1 (Audit of Mock v1 → Plan for v2)

### Scope of Audit
Audited Mock v1 for daily native sidebar simplicity, two-way sync between Sidebar and Studio, strict VS Code Extension API fidelity, and complete SkillBase domain coverage (conflicts, shadowing, symlinks, filtered-vs-all delete, stale/missing explanations).

### Concrete Findings & Fixes

1. **VS Code API Fidelity — Non-Native Visual Elements in Sidebar & Activity Bar**
   - **Finding:** v1 rendered custom HTML circle dots (`.partial-dot` inside `TreeItem.description`, `.status-dot` on `SKILL SETS` member rows), placed `!` inside a conflict row's native checkbox square, and added a custom `Open Studio` icon to the bottom Activity Bar slot (which VS Code reserves for Accounts and Settings).
   - **Fix (v2):** Remove the bottom Activity Bar icon. Keep conflict row checkboxes as authentic unchecked 2-state `TreeItemCheckboxState` boxes (`manageCheckboxStateManually: true` intercepts clicks and opens Health & Conflicts). Replace custom HTML dots in `SKILL SETS` with authentic tinted Codicons (`ThemeIcon`: `$(layers)` amber when partial, `$(check)` / `$(circle-outline)` / `$(warning)` for member rows) and plain-text `TreeItem.description` (`2/4 partial`).

2. **Duplicate `data-row-id` in `SKILLS` When Grouped by Skill Set**
   - **Finding:** In `Group by Skill Set` mode, a skill belonging to multiple sets rendered with the same `data-row-id="skill:<key>"`, breaking keyboard selection and scroll targeting.
   - **Fix (v2):** Scope skill row IDs by parent group (`skill:<groupId>:<key>`) so every visible tree item has a unique row ID.

3. **Broken Scroll-and-Highlight for Non-Guided Namespaces (`unassigned`, Custom Namespaces)**
   - **Finding:** Clicking `$(book)` on `unassigned` or a custom namespace switched to `Workflows & Guides` but failed to scroll or highlight because only `.guide-card[data-namespace="..."]` was queried, while non-guided namespaces shared a single outer card keyed to `matchingOthers[0]`.
   - **Fix (v2):** Render each non-guided namespace block with a dedicated `[data-guide-target="<namespace>"]` attribute and target `[data-guide-target]` during scroll-and-highlight navigation.

4. **Stale Catalog Tab Count While Typing in Studio Search**
   - **Finding:** Typing in `#studio-search` re-rendered `#studio-main-pane` without updating the `Catalog` tab badge (`visible/total`), leaving counts out of date until another click occurred.
   - **Fix (v2):** Update `#studio-catalog-pill` live on every search keystroke without re-rendering the Studio top bar or losing input focus.

5. **Conflict Resolution Lacked Side-by-Side Comparison Context**
   - **Finding:** Conflict cards showed only the Active and Disabled paths without timestamp, file summary, or a direct link to inspect `SKILL.md` before moving the other copy to OS Trash.
   - **Fix (v2):** Add clear side-by-side metadata (disk status, relative path, and modified time comparison) plus a direct `Open Raw SKILL.md` button in Conflict Resolver cards.

6. **End-to-End Verification Gap for Clearing Stale/Missing Explanations**
   - **Finding:** Resolving `git-guardrails` cleared the conflict, but reviewers could not test clearing stale explanations (`wayfinder`, `git-guardrails`) to verify that Activity Bar badges hide completely and the Health & Conflicts badge switches to green `OK`.
   - **Fix (v2):** Keep the copyable `/skillbase-explain <name>` command primary and add an explicit `Simulate /skillbase-explain` action in Health & Conflicts and Inspector banners so reviewers can verify the full zero-issue state live.

7. **Inspector Re-Anchoring Surprise on Namespace Override**
   - **Finding:** Editing a skill's namespace in the Sticky Inspector while a `Namespace` facet filter was active caused `renderStudio()` to silently jump selection to a different skill.
   - **Fix (v2):** Preserve `selectedSkillKey` during metadata edits and show an inline notice when the inspected skill no longer matches the active Catalog filter (with a 1-click `Clear Filter` action).

8. **Filtered Action Clarity in Native Sidebar Toasts**
   - **Finding:** Enabling or disabling a group while an Invocation Filter was active operated on the visible filtered skills without stating how many skills were skipped by the active filter.
   - **Fix (v2):** Report filtered scope explicitly in batch toggle feedback when an Invocation Filter hides skills in the group.

---

## Review #2 (Audit of Mock v2 → Plan for v3)

### Scope of Audit
Audited Mock v2 for keyboard ergonomics across both Native Sidebar and SkillBase Studio, narrow/split-pane responsiveness, visual calm and scan hierarchy, and click-count efficiency.

### Concrete Findings & Fixes

1. **Incomplete Keyboard Navigation in Sidebar TreeViews & Pane Headers**
   - **Finding:** `ArrowRight` on an expanded group in `#skills-tree` did not move to its first child skill. `#sets-tree` lacked `ArrowLeft`/`ArrowRight` expand/collapse, `scrollIntoView`, and `Space` toggling on member rows. Collapsible pane headers (`#header-skills`, `#header-sets`) lacked `Enter`/`Space` keyboard triggers.
   - **Fix (v3):** Implement full VS Code-standard `↑`/`↓`/`←`/`→`/`Space`/`Enter` navigation across both `#skills-tree` and `#sets-tree` (including `ArrowRight` into first child and `ArrowLeft` back to parent group/set), plus `Enter`/`Space` toggling on pane headers.

2. **Studio Keyboard Ergonomics & Focus Trap in Search Input**
   - **Finding:** Studio Catalog supported `j`/`k` but not `↑`/`↓`, lacked `Enter` (open/focus Inspector or Conflict Resolver) and `c` (copy slash command with graceful notice for `model-only` skills). Pressing `j`/`k` called `renderAll()`, causing unnecessary full-page redraws. Pressing `Esc` in an empty `#studio-search` left focus stuck in the input.
   - **Fix (v3):** Add `↑`/`↓`, `Enter`, and `c` shortcuts in Studio Catalog; update `j`/`k`/`↑`/`↓` via targeted pane + inspector + sidebar sync without rebuilding the Studio topbar; blur `#studio-search` on `Esc` when empty; add `Tab` toggle support in multi-select `QuickPick` even while filtering.

3. **Narrow Sidebar Find Bar & Drawer Inspector Responsiveness**
   - **Finding:** At the 220px minimum sidebar width, `.tree-find-widget` squeezed `#tree-find-input` tightly. Below 860px, the overlay drawer Inspector lacked a click-outside scrim to dismiss it, and `.studio-footer` clipped hints awkwardly.
   - **Fix (v3):** Make `.tree-find-widget` compact and fluid down to 220px; add a responsive drawer scrim (`#inspector-scrim`) below 860px; hide secondary footer text on narrow viewports so keyboard hints remain legible.

4. **Visual Calm & Scan Hierarchy in Catalog Rows and Group Headers**
   - **Finding:** Rendering `user-only` / `model-only` as bordered pills alongside set chips and status pills created visual noise. Disabled rows only dimmed their title rather than the full content block, weakening enabled-vs-disabled scan contrast. Group header `Delete` used a bright red button at hover rest.
   - **Fix (v3):** Render invocation mode as quiet muted inline metadata so high-signal anomalies (`conflict`, `stale`, `missing`, non-default scopes, `symlink`) stand out immediately. Dim `.cat-row.is-disabled .cat-row-main` cleanly. Style group header `Delete` as a calm ghost trash icon that turns red on hover.

5. **Click-Count Efficiency Across Workflows & Catalog**
   - **Finding:** Jumping from a Namespace card in `Workflows & Guides` to that namespace's filtered `Catalog` list required manually changing the dropdown. Clicking a Skill Set badge on a Catalog row did nothing.
   - **Fix (v3):** Add a 1-click `Filter in Catalog` button on every Namespace card in `Workflows & Guides`, and make Skill Set pills on Catalog rows clickable to filter Catalog by that Skill Set immediately.

---

## Review #3 (Final Polish & Edge-Case Audit of Mock v3 → v4 Final)

### Scope of Audit
Final audit covering empty filter states, conflict resolution propagation across all surfaces, Light+ and Dark+ WCAG AA contrast, drag-and-drop onto empty or collapsed sets, single-pass HTML-safe regexes, DOM ID uniqueness, and JS runtime integrity.

### Concrete Findings & Fixes

1. **Multi-Pass Regex in `highlightTsLine` Risked Nested Span Corruption**
   - **Finding:** `highlightTsLine()` ran three sequential `.replace()` calls (strings, keywords, types) on the same HTML string, allowing keyword patterns to match text inside previously injected string spans.
   - **Fix (v4):** Replace the sequential replacements with a single-pass combined alternation regex so comments, strings, keywords, and types are tokenized in one safe pass.

2. **Tree Find `cycleFindMatch` Failed to Highlight Selected Match Row**
   - **Finding:** After v2 scoped tree row IDs by group (`skill:<groupId>:<key>`), `cycleFindMatch()` still assigned `skill:<key>`, scrolling to the match without highlighting it.
   - **Fix (v4):** Sync `selectedTreeRowId` from the rendered `.skill-row[data-skill-key]` element's `dataset.rowId` (expanding its parent group first) so Prev/Next match cycling highlights matches accurately in every `Group By` mode.

3. **Drag-and-Drop Hover Flicker on Collapsed/Empty Skill Sets**
   - **Finding:** Moving the pointer over child text inside a `.set-row` triggered `dragleave`, causing `.drag-over` flicker and cancelling the auto-expand timer. Dropping onto an empty `SKILL SETS` pane when all sets were deleted had no drop action.
   - **Fix (v4):** Guard `dragleave` with `!row.contains(e.relatedTarget)` and persist `dragOverSetName` across auto-expand re-renders so drop targets stay solid. Allow dropping a skill onto an empty `SKILL SETS` pane to open `Create Skill Set` and auto-assign the dropped skill.

4. **Light+ & Dark+ WCAG AA Contrast Fixes**
   - **Finding:**
     - Focused selected TreeView rows used `.tree-list:focus-within .tree-row.selected` for background blue, but only styled high-contrast `.tree-desc`, `.tree-icon`, and `.deco-badge` under the unused `.focused` class—leaving muted descriptions and badges low-contrast on blue selection rows.
     - Light+ `.ab-badge.warn` and `.nav-pill.warn` placed dark text (`#1e1e1e`) on amber (`#9e6a03`, ~3.4:1 contrast).
     - Light+ `.api-tag.native` and `.api-tag.editor` used dark text on deep blue/green (~3.9–4.2:1).
     - Dark+ `.titlebar-proposal-tag` on `#3c3c3c` was borderline (~4.3:1), and `.is-disabled` opacity (`0.65`) was borderline in Light+.
   - **Fix (v4):** Apply high-contrast foreground rules to `.tree-list:focus-within .tree-row.selected` descendants; add theme-aware `--fg-on-warning`, `--fg-on-api-native`, and `--fg-on-api-editor` tokens (`#ffffff` on Light+); switch `.titlebar-proposal-tag` text to `--pill-active-fg`; raise `.is-disabled` opacity to `0.72` for WCAG AA compliance across both themes.

5. **Eliminate Repeated Template IDs & Unused CSS**
   - **Finding:** Static audit flagged repeated template IDs (`insp-sim-explain` in mutually exclusive banners) and unused `.partial-dot` CSS from v1.
   - **Fix (v4):** Replace `#insp-sim-explain` with `data-sim-explain` event delegation matching Health & Conflicts, and remove unused `.partial-dot` CSS.
