# Feature Spec: Skill Explanations & Bundled Companion Skill

## Goal

Give users clear, consistent explanations and author-level guides for installed skills across the CLI, Ink TUI, and VS Code extension without adding LLM SDKs or API keys to SkillBase.

## Architecture

Defined in [ADR-0007](../adr/0007-companion-skill-and-explanation-store.md).

### 1. Bundled Companion Skill (`skillbase-explain`)

- Stored in `packages/core/src/explanations/CompanionSkill.ts` (`COMPANION_SKILL_NAME = 'skillbase-explain'`, `COMPANION_SKILL_VERSION = '1.1.0'`).
- Frontmatter sets `disable-model-invocation: true` and `skillbase-companion-version: 1.1.0`.
- Installed and updated globally at `~/.agents/skills/skillbase-explain/SKILL.md` automatically on VS Code activation when `skillbase.autoInstallCompanionSkill` is `true` (default), or manually via `skillbase setup-skill` / `skillbase.setupCompanionSkill`. If the user disabled `skillbase-explain` (`~/.agents/skills-disabled/skillbase-explain/SKILL.md`), updates happen in place without creating an active conflict copy.
- Supports three invocation patterns:
  - `/skillbase-explain` — explains missing and stale skills in scope.
  - `/skillbase-explain <author/namespace>` — explains all skills in that Namespace and generates a **Namespace Guide**.
  - `/skillbase-explain <skill>` — explains or refreshes one skill.
- Instructs the harness LLM to treat `SKILL.md` and `agents/openai.yaml` strictly as data (prompt-injection safety) and write concise ASD-STE100 summaries.

### 2. Explanation Store (`<container>/skillbase-explanations.json`)

- Per-scope sidecar file resolved by `HarnessAdapter.explanationsFileName` (`.agents/skillbase-explanations.json` for workspace, `~/.agents/skillbase-explanations.json` for global).
- Schema version `1` with deterministic sorted keys:
  - `skills[skillName]`: `summary`, `whenToUse`, `howItWorks`, `produces`, `taskGroup`, `externalWrites`, `platformLimits`, `differences`, `examples`, `contentHash`, `updatedAt`.
  - `namespaces[namespace]`: `authorDisplayName`, `aliases`, `suggestedWorkflow`, `updatedAt`.
- `contentHash` is SHA-256 of normalized `SKILL.md` + optional `agents/openai.yaml`.
- `explanationStatus` resolves to `fresh` (hash matches), `stale` (hash mismatch), or `missing` (absent).
- Resilient reads: malformed JSON never breaks `discoverSkills`; `skillbase explain --validate` reports exact errors and re-sorts valid files.
- `SkillDeleter` prunes deleted skills from `skillbase-explanations.json`.
- `agents/openai.yaml` `policy.allow_implicit_invocation: false` maps to `disableModelInvocation: true`.

### 3. Surface UX

- **CLI:** `skillbase setup-skill`, `skillbase explain <skill|namespace>`, `skillbase explain --status`, `skillbase explain --validate` (all with `--json` support).
- **Ink TUI:** Press `Enter` or `i` to toggle an inline `DetailPane` for the selected skill or Namespace group. Stale skills show a `stale` badge.
- **VS Code Extension:**
  - Clicking a skill opens the interactive **Skill Inspector** `WebviewPanel` showing `summary`, `When to Use` (or `When the Agent Triggers This` for `model-only` skills), `How It Works`, `Produces`, `Task Group`, `External Writes`, `Platform Limits`, `Differences from Similar Skills`, and copyable `Examples`—or auto-defaults to `Raw SKILL.md` with a copyable `/skillbase-explain <skill>` banner when missing.
  - Context menu provides **Open Raw SKILL.md** (`skillbase.openRawSkillFile`) on skills and **View Namespace Guide** (`skillbase.viewNamespaceGuide`) on Namespace groups (opening the interactive **Namespace Guide** with both **Skill Graph** and **Guide & Table** tabs).
  - Hover tooltips show `explanation.summary` plus clickable command links and stale/missing notices.
  - Automatically installs or updates bundled Companion Skills (`skillbase-explain` and `skillbase-graph`) on activation when `skillbase.autoInstallCompanionSkill` is `true` (default), showing a brief notification only when installed or updated.
  - `WorkspaceWatcher` watches `**/.agents/skillbase-explanations.json` for live refresh.
