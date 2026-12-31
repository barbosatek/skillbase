# ADR-0009: Unified `skillbase-setup` Companion Skill and `[ Learn | Graph | Skills ]` Namespace Guide

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Shipping two separate **Companion Skills** (`skillbase-explain` in ADR-0007 and `skillbase-graph` in ADR-0008) forces users to remember and run two commands whenever they install or update skills. At the same time, learners opening a **Namespace Guide** want a calm, step-by-step **Learning Journey** showing which skills they invoke first and which helper skills run under the hood, rather than facing a dense 37–60 node graph or a prose-heavy table immediately.

## Decision

1. **Single Consolidated Companion Skill (`skillbase-setup`):**
   - Consolidate `skillbase-explain` and `skillbase-graph` into one bundled **Companion Skill** (`skillbase-setup`, `disable-model-invocation: true`, `skillbase-companion-version: 1.0.0`) installed globally at `~/.agents/skills/skillbase-setup/SKILL.md`.
   - `/skillbase-setup` runs both extraction phases in order: checks status via `skillbase explain --status --json` and `skillbase graph --status --json`, updates `skillbase-explanations.json` and validates with `skillbase explain --validate`, then updates `skillbase-graphs.json` (reusing the fresh explanations) and validates with `skillbase graph --validate`.
   - Supports targeted partial runs via optional prompt arguments (for example, `<namespace>`, `<skill>`, `explanations only`, `graphs only`, `--force`).
   - On installation or VS Code activation (`installAllCompanionSkills()`), safely remove legacy `skillbase-explain` and `skillbase-graph` directories (from active or disabled global directories) **only** when their `SKILL.md` contains SkillBase's `skillbase-companion-version:` frontmatter header. Never delete user-authored skills.
   - Keep `skillbase-explanations.json` and `skillbase-graphs.json` as separate deterministic sidecar stores, and keep `skillbase explain` and `skillbase graph` CLI subcommands as the validation and status primitives.
   - Point all user-facing VS Code banners, Copy Command actions, and CLI hints to `/skillbase-setup`.

2. **Backwards-Compatible Learning Journey Schema (`skillbase-graphs.json` `schemaVersion: 1`):**
   - Extend `SkillGraphJourney` with optional `category?: string`, `userPrompt?: string`, and `tagline?: string`, and extend `SkillGraphJourneyStep` with optional `prompt?: string`.
   - Existing `v1.0` `skillbase-graphs.json` files remain 100% valid with clean fallback display text.

3. **Unified `[ Learn | Graph | Skills ]` Namespace Guide & Live State Sync (`packages/vscode`):**
   - Replace the stacked header + two-tab **Namespace Guide** with one flat bar (`Author · active/total` | `[ Learn | Graph | Skills ]` | `Enable All · Disable All`).
   - Smart default segment: `Learn` (when `journeys.length > 0`) → `Graph` (when a graph exists without journeys) → `Skills` (when no graph exists).
   - **Learn** opens on a compact Task Picker, then transitions to a split Narrative Coach (no Copy command box; direct `Replay ↺` on the last step; popover-first helper peek; stacks vertically below `760px`) paired with a strictly progressive 2-tier S-curve SVG constellation.
   - **Graph**, **Skills** (scannable grouped cards + instant search + invocation filter + collapsible workflow; `Conflict` pill opens **Skill Inspector**), and **Skill Inspector** share unified VS Code theme variables (`--vscode-*` + light/dark/high-contrast detection) with Apple-clean card geometry and semantic flow accents.
   - Persist UI state via `vscode.setState()` / `vscode.getState()` and push incremental skill enable/disable status updates via `postMessage` so live sidebar toggles never flash or reset SVG camera state; perform full HTML re-render only when `skillbase-graphs.json` or `skillbase-explanations.json` changes on disk.

## Considered Options

- **Keep 3 separate Companion Skills (`skillbase-setup`, `skillbase-explain`, `skillbase-graph`):** Rejected to avoid slash-command clutter in `~/.agents/skills/` while still allowing targeted runs through `/skillbase-setup` arguments.
- **Create a third sidecar store (`skillbase-learn.json`):** Rejected because `skillbase-graphs.json` already holds `journeys[]`, node roles, and typed edges (`invokes`, `detour`, `alternative-to`).
- **Hard-code standalone light/dark hex colors in VS Code webviews:** Rejected because users run diverse VS Code themes (Catppuccin, Dracula, Solarized, High Contrast); base surfaces and text must inherit `--vscode-*` tokens.

## Consequences

### Positive
- Users learn and run one global command (`/skillbase-setup`) for explanations, graphs, and Learning Journeys.
- Separate sidecar stores keep diffs modular and keep `skillbase explain` and `skillbase graph` CLI contracts unbroken.
- Incremental `postMessage` status updates preserve SVG camera zoom and walkthrough position across live toggles.

### Negative / Trade-offs
- Existing users upgrading will see `skillbase-explain` and `skillbase-graph` replaced by `skillbase-setup` in `~/.agents/skills/`.
- Legacy `docs/ux-mocks/skill-graph/` becomes superseded and will be removed once implementation ships.
