# Feature Spec: Skill Explanations & Companion Skill

> **Superseded in part by [ADR-0010](../adr/0010-workspace-doc-references-and-editorial-learn-ux.md):** See [Workspace Doc References, Pre-Release Schema Cleanup, and Editorial Learn UX](workspace-doc-references-and-editorial-learn-ux.md) for the current `docsRead` / `docsWritten` **Workspace Doc Reference** schema, `/skillbase-setup` `v2.0.0` (with legacy companion cleanup removed), and the boxless editorial **Skill Inspector** UX.

## Goal

Give users clear, consistent **Skill Explanations** and **Namespace Guides** for installed skills across the CLI, Ink TUI, and VS Code extension without adding LLM SDKs or API keys to SkillBase.

## Architecture

Defined in [ADR-0007](../adr/0007-companion-skill-and-explanation-store.md) and consolidated by [ADR-0009](../adr/0009-unified-setup-companion-skill-and-learn-view.md) and [Unified Setup & Learn View Spec](unified-setup-and-learn-view.md).

### 1. Consolidated Companion Skill (`skillbase-setup`)

- Stored in `packages/core/src/explanations/CompanionSkill.ts` (`SETUP_COMPANION_SKILL_NAME = 'skillbase-setup'`, `SETUP_COMPANION_SKILL_VERSION = '1.0.0'`).
- Replaces the legacy `skillbase-explain` and `skillbase-graph` **Companion Skills** with one global `/skillbase-setup` command (`disable-model-invocation: true`, `skillbase-companion-version: 1.0.0`).
- Installed and updated globally at `~/.agents/skills/skillbase-setup/SKILL.md` on VS Code activation when `skillbase.autoInstallCompanionSkill` is `true` (default), or via `skillbase setup-skill` / `skillbase.setupCompanionSkill`. Disabled copies (`~/.agents/skills-disabled/skillbase-setup/SKILL.md`) update in place without creating a **Conflict**.
- On upgrade, `installAllCompanionSkills()` safely removes legacy `skillbase-explain` and `skillbase-graph` folders (active or disabled) only when their `SKILL.md` contains SkillBase's `skillbase-companion-version:` frontmatter header. Custom user-authored skills are never deleted.
- Supports targeted runs for explanations:
  - `/skillbase-setup` — updates missing and stale explanations and graphs in scope.
  - `/skillbase-setup <namespace>` — updates explanations, the **Namespace Guide**, and the **Skill Graph** for one **Namespace**.
  - `/skillbase-setup <skill>` — updates one skill's explanation and refreshes its namespace graph if stale or missing.
  - `/skillbase-setup explanations only` — runs Phase 1 (`skillbase-explanations.json`) only.
  - `/skillbase-setup --force` — regenerates even `fresh` entries.
- Instructs the harness LLM to read `SKILL.md` and `agents/openai.yaml` strictly as data (prompt-injection safety) and write concise ASD-STE100 summaries.

### 2. Explanation Store (`<container>/skillbase-explanations.json`)

- Per-scope sidecar file resolved by `HarnessAdapter.explanationsFileName` (`.agents/skillbase-explanations.json` for workspace, `~/.agents/skillbase-explanations.json` for global).
- Schema version `1` with deterministic sorted keys:
  - `skills[skillName]`: `summary`, `whenToUse`, `howItWorks`, `produces`, `taskGroup`, `externalWrites`, `platformLimits`, `differences`, `examples`, `contentHash`, `updatedAt`.
  - `namespaces[namespace]`: `authorDisplayName`, `aliases`, `suggestedWorkflow`, `updatedAt`.
- `contentHash` is SHA-256 of normalized `SKILL.md` plus optional `agents/openai.yaml`.
- `explanationStatus` resolves to `fresh` (hash matches), `stale` (hash mismatch), or `missing` (absent).
- Resilient reads: malformed JSON never breaks `discoverSkills`. `skillbase explain --validate` reports exact errors and formats valid files deterministically.
- `SkillDeleter` prunes deleted skills from `skillbase-explanations.json`.
- `agents/openai.yaml` `policy.allow_implicit_invocation: false` maps to `disableModelInvocation: true`.

### 3. Surface UX

- **CLI:** Keeps `skillbase explain <skill|namespace>`, `skillbase explain --status`, and `skillbase explain --validate` (with `--json`) as deterministic primitives alongside `skillbase setup-skill`. Missing-store hints point users to `/skillbase-setup`.
- **Ink TUI:** Press `Enter` or `i` to toggle an inline `DetailPane` for the selected skill or **Namespace** group. Stale skills show a `stale` badge.
- **VS Code Extension:**
  - Clicking a skill opens the aligned **Skill Inspector** `WebviewPanel` with a segmented `[ Explanation | Raw SKILL.md ]` bar themed with VS Code `--vscode-*` variables. It displays `summary`, `When to Use` (or `When the Agent Triggers This` for `model-only` skills), `How It Works`, `Produces`, `Task Group`, `External Writes`, `Platform Limits`, `Differences from Similar Skills`, and syntax-colored copyable `Examples`, or auto-defaults to `Raw SKILL.md` with a copyable `/skillbase-setup <skill>` banner when missing.
  - Context menus provide **Open Raw SKILL.md** (`skillbase.openRawSkillFile`) on skills and **View Namespace Guide** (`skillbase.viewNamespaceGuide`) on **Namespace** groups, opening the unified `[ Learn | Graph | Skills ]` **Namespace Guide**.
  - Hover tooltips show `explanation.summary` plus clickable command links and stale/missing notices.
  - Activation installs or updates `skillbase-setup` and cleans up unmodified legacy companion folders when `skillbase.autoInstallCompanionSkill` is `true` (default).
  - `WorkspaceWatcher` watches `**/.agents/skillbase-explanations.json` for live full refreshes while skill enable/disable toggles sync incrementally via `postMessage`.
