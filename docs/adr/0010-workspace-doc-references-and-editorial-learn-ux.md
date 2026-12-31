# ADR-0010: Workspace Doc References, Pre-Release Schema Cleanup, and Editorial Learn UX

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

Many installed skills read or write user-visible workspace Markdown files (`AGENTS.md`, `GLOSSARY.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `docs/adr/*.md`, `docs/specs/*.md`), yet the prior **Skill Explanation** schema (`produces` and `externalWrites`) blurred repo Markdown files with external tools and never captured read dependencies. Meanwhile, the **Learn** Coach pane duplicated visual elements already drawn on the canvas, shifted its `Next →` / `← Prev` buttons as step heights changed, and jumped unexpectedly into a new tab when clicking the active step card. Because SkillBase is still pre-release and runs locally only, we can replace legacy compatibility layers with one clean v1 contract.

## Decision

1. **Hybrid Workspace Doc References (`docsRead` and `docsWritten`):**
   - Replace `produces` and `externalWrites` on `SkillExplanation` (`skillbase-explanations.json`) with required `docsRead` and `docsWritten` arrays of **Workspace Doc References** (`{ path: string, purpose: string }[]`, empty `[]` when a skill touches no user-visible workspace `.md` files).
   - Restrict extracted entries strictly to user-visible workspace `.md` paths or globs (excluding OS temp files, non-Markdown files, and internal `SKILL.md` plumbing).
   - Extract `{ path, purpose }` via `/skillbase-setup` Phase 1 (cached per skill by SHA-256 `contentHash` so unchanged skills spend zero tokens).
   - Resolve live workspace presence deterministically in `@skillbase/core` against active workspace root(s) — even for globally installed skills — excluding `node_modules`, `.git`, `dist`, `coverage`, and `.agents`, sorted deterministically. Recompute presence on panel open, skill toggle, and refresh (no recursive `**/*.md` filesystem watcher).

2. **Pre-Release Legacy Cleanup:**
   - Remove `LEGACY_COMPANION_SKILL_NAMES` (`skillbase-explain`, `skillbase-graph`) cleanup logic and `removedLegacySkills` plumbing from `@skillbase/core`, CLI, and VS Code (superseding that clause of ADR-0009).
   - Make `category`, `userPrompt`, `tagline`, and `steps[].prompt` required on **Learning Journey** in `SkillGraphStore.ts` (dropping `v1.0` optional fallbacks).
   - Keep Phase 1 (`/skillbase-setup`) strictly skill-level (cached per skill `contentHash`) and Phase 2 strictly namespace-level (cached per namespace `sourceHash`; rebuild a stale namespace graph from its member skills to preserve full cross-skill accuracy).

3. **Editorial Learn & Skill Inspector UX (`packages/vscode`):**
   - **Learn Canvas:** Render compact clickable `.md` doc nodes beneath each step card (or above the active step when helpers occupy below), capped at 2 + clickable `+N` Docs Popover in `Fit` mode and expanded cleanly in `Focus` mode. Anchor a static `100vh` flex viewport with four calm HUD zones: top-left contextual legend, top-right `[ ◎ Focus | ⊡ Fit ]` + `[ − | + ]` camera capsules, bottom-center `[ ← Prev | X / Y | Next → ]` (`Replay ↺` on last step; `Play` removed), and bottom-right `Docs On / Off` toggle. Persist `cameraMode` (`'fit' | 'focus'`) and `showCanvasDocs` (`boolean`) via `vscode.setState()`.
   - **Consistent Peek Popovers:** Clicking the active step card opens an **Active Step** peek popover (with explicit `Open in Skill Inspector ↗`) rather than switching tabs directly; clicking outside on the canvas or pressing `Esc` closes Active Step, Runtime Helper, and `+N` Docs popovers.
   - **Boxless Editorial Coach & Skill Inspector:** Remove outer boxes in **Learn Coach** and **Skill Inspector**. Keep **Learn Coach** strictly narrative (`← All workflows`, `/skill` + `Inspect ↗`, borderless `Example Prompt`, `Why this step runs now`, tree-branch `Alternative Paths`, hairline divider → always-open `How It Works` and `When to Use`). Render **Skill Inspector** with a labeled key–value strip (`Namespace`, `Scope`, `State`, `Trigger`, `Group`, `Sets`), inline `<code>` formatting for backticks, and a 2-column `Markdown Docs` (`↓ Reads` / `✎ Writes`) list showing clickable workspace pills alongside each entry's `purpose`.

## Considered Options

- **Pure static regex extraction of `.md` paths:** Rejected because regex cannot reliably distinguish read vs. write, negations (*"never edit `AGENTS.md`"*), sample paths, or per-file `purpose`.
- **Incremental single-skill patching of `skillbase-graphs.json`:** Rejected because editing one skill can alter cross-skill relationships across the namespace; rebuilding stale namespaces at the namespace level is safer while `sourceHash` still skips unchanged namespaces completely.
- **Recursive `**/*.md` file watcher for live presence:** Rejected to avoid file-descriptor and CPU overhead in large monorepos; refreshing presence on panel open, toggle, and manual refresh is fast and sufficient.

## Consequences

### Positive
- Developers immediately see which workspace `.md` files each skill reads and writes, why, whether those files exist right now, and can open them in one click.
- Removing pre-release compatibility branches, `Play` timers, and duplicated `Produces` / `External Writes` sections simplifies `@skillbase/core`, CLI, and VS Code webviews.
- Anchoring the Learn viewport at `100vh` with a static bottom-center stepper eliminates button drift across steps.

### Negative / Trade-offs
- Existing local `skillbase-explanations.json` files must be regenerated once via `/skillbase-setup --force` to populate `docsRead` and `docsWritten`.
- Throwaway prototype `docs/ux-mocks/md-docs-flow/` will be deleted after implementation ships and `docs/ux-mocks/` baseline regenerated.
