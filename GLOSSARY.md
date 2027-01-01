# Glossary

<!--
Canonical domain vocabulary for this repository.
Keep definitions to 1–2 sentences so agents and humans use consistent naming
across code, tests, docs, and specs.

For large multi-domain repos, replace this with a root GLOSSARY-MAP.md that
links to domain-specific GLOSSARY.md files (e.g., src/billing/GLOSSARY.md).
-->

## Canonical Terms

| Term                        | Definition                                                                                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Skill**                   | A directory containing a `SKILL.md` file (and optional supporting assets) that extends an AI agent harness.                                                                                                                                                                    |
| **Harness**                 | An AI coding tool or runtime that discovers and loads skills from disk (for example, Agent Skills standard `.agents/skills`, Claude Code, Cursor, Codex, Antigravity).                                                                                                         |
| **Harness Adapter**         | A pluggable strategy/adapter in `packages/core` that defines a harness's directory layout, lockfile format, discovery rules, and toggle paths.                                                                                                                                 |
| **Scope**                   | A location level where skills live: **Global** (`~/.agents/skills`), **Workspace** (each workspace root), **Nested** (monorepo subdirectories), or **Custom** (user-configured directories).                                                                                   |
| **Namespace**               | The single author or source identifier assigned to a skill (for example, `mattpocock` or `poteto`), auto-detected from lockfiles/`SKILL.md` frontmatter or overridden in the manifest.                                                                                         |
| **Skill Set**               | A user-defined named group of skills (many-to-many, for example, `react` or `writing`) that can be enabled or disabled together imperatively.                                                                                                                                  |
| **Manifest**                | The deterministic, sorted `skillbase.json` file stored alongside a scope's skills directory to persist namespace overrides, skill sets, and SkillBase metadata.                                                                                                                |
| **Disabled Directory**      | The sibling folder (`<skills-dir>-disabled`, for example, `.agents/skills-disabled/`) where disabled skills are stored under their **Namespace** (`<skills-dir>-disabled/<namespace>/<skill-name>`).                                                                           |
| **Shadowed Skill**          | A skill whose name also exists in a higher-precedence scope (for example, a workspace or nested skill shadowing a global skill).                                                                                                                                               |
| **Conflict**                | A state where two or more copies of the same skill name exist within a scope (typically across different namespaces) and compete for the single active slot.                                                                                                                   |
| **Delete**                  | Explicit, confirmed removal of a skill's disk entry (OS Trash in VS Code; permanent removal in CLI; symlink entry only, never its target), its `skillbase.json` metadata, and its matching lockfile entry. Distinct from **Disable**, which moves files reversibly.            |
| **Move**                    | Relocation of an installed skill, **Namespace**, or **Skill Set** from a source **Scope** to a target **Scope**, preserving physical state, provenance, and sidecar metadata without silently overwriting destination collisions.                                              |
| **Promote**                 | A directional **Move** to a broader **Scope** along the precedence ladder (`nested` → `workspace` → `global`).                                                                                                                                                                 |
| **Demote**                  | A directional **Move** to a narrower **Scope** along the precedence ladder (`global` → `workspace` → `nested`).                                                                                                                                                                |
| **Invocation Mode**         | How a skill can be triggered, derived from `SKILL.md` frontmatter booleans (`user-invocable` and `disable-model-invocation`): `both`, `user-only` (manual slash command), `model-only` (hidden from user), or `none`.                                                          |
| **Invocation Filter**       | A view or batch-action filter over **Invocation Mode**: `all`, `user-only`, `user-invocable`, or `model-invocable`.                                                                                                                                                            |
| **Companion Skill**         | A bundled user-invoked skill (`skillbase-setup`) installed globally at `~/.agents/skills/skillbase-setup/` that directs an agent harness to extract **Skill Explanations**, **Namespace Guides**, **Skill Graphs**, and **Learning Journeys** into SkillBase's sidecar stores. |
| **Explanation Store**       | The deterministic sidecar file (`skillbase-explanations.json`) stored beside a scope's skills directory holding LLM-extracted **Skill Explanations** and **Namespace Guides**.                                                                                                 |
| **Skill Explanation**       | Structured metadata for one skill in the **Explanation Store** (summary, when to use, how it works, task group, **Workspace Doc References** read and written, platform limits, differences, examples, content hash, and timestamp).                                           |
| **Workspace Doc Reference** | A structured `{ path, purpose }` entry in a **Skill Explanation** naming a user-visible workspace Markdown file or glob (for example, `GLOSSARY.md` or `docs/adr/*.md`) that a skill reads or writes, paired with a concise one-line purpose.                                  |
| **Namespace Guide**         | Structured collection-level metadata for a **Namespace** in the **Explanation Store** (author display name, aliases, and suggested workflow).                                                                                                                                  |
| **Stale Explanation**       | A **Skill Explanation** whose recorded `contentHash` no longer matches the current hash of the skill's `SKILL.md` (and `agents/openai.yaml` when present).                                                                                                                     |
| **Skill Graph Store**       | The deterministic sidecar file (`skillbase-graphs.json`) stored beside a scope's skills directory holding LLM-extracted **Skill Graphs** per **Namespace**.                                                                                                                    |
| **Skill Graph**             | A namespace-level mental-model graph defining semantic layout layers, skill nodes, evidence-backed typed edges (`flows-into`, `invokes`, `detour`, `requires`, `alternative-to`), **Learning Journeys**, and a SHA-256 `sourceHash`.                                           |
| **Learning Journey**        | A prompt-led, step-by-step skill walkthrough inside a **Skill Graph** with required `category`, `userPrompt`, `tagline`, and ordered steps showing what to invoke, why each step runs, which helper skills it invokes internally, and optional alternative paths.              |

## Terms to Avoid

| Avoid                       | Use Instead                  | Why                                                                                                             |
| --------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Pack` / `Bundle`           | `Skill Set`                  | Prevents confusion with npm packages or external skill installers.                                              |
| `Author` (as a storage key) | `Namespace`                  | Provenance can come from a GitHub org, repo, or custom label, not only an individual person.                    |
| `Plugin`                    | `Harness Adapter` or `Skill` | Avoids ambiguity with VS Code extensions and harness plugin systems.                                            |
| `Uninstall`                 | `Delete` or `Disable`        | Use **Disable** for reversible moves to `<skills-dir>-disabled` and **Delete** for confirmed removal from disk. |
