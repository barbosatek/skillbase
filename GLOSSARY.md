# Glossary

<!--
Canonical domain vocabulary for this repository.
Keep definitions to 1–2 sentences so agents and humans use consistent naming
across code, tests, docs, and specs.

For large multi-domain repos, replace this with a root GLOSSARY-MAP.md that
links to domain-specific GLOSSARY.md files (e.g., src/billing/GLOSSARY.md).
-->

## Canonical Terms

| Term | Definition |
| --- | --- |
| **Skill** | A directory containing a `SKILL.md` file (and optional supporting assets) that extends an AI agent harness. |
| **Harness** | An AI coding tool or runtime that discovers and loads skills from disk (for example, Agent Skills standard `.agents/skills`, Claude Code, Cursor, Codex, Antigravity). |
| **Harness Adapter** | A pluggable strategy/adapter in `packages/core` that defines a harness's directory layout, lockfile format, discovery rules, and toggle paths. |
| **Scope** | A location level where skills live: **Global** (`~/.agents/skills`), **Workspace** (each workspace root), **Nested** (monorepo subdirectories), or **Custom** (user-configured directories). |
| **Namespace** | The single author or source identifier assigned to a skill (for example, `mattpocock` or `poteto`), auto-detected from lockfiles/`SKILL.md` frontmatter or overridden in the manifest. |
| **Skill Set** | A user-defined named group of skills (many-to-many, for example, `react` or `writing`) that can be enabled or disabled together imperatively. |
| **Manifest** | The deterministic, sorted `skillbase.json` file stored alongside a scope's skills directory to persist namespace overrides, skill sets, and SkillBase metadata. |
| **Disabled Directory** | The sibling folder (`<skills-dir>-disabled`, for example, `.agents/skills-disabled/`) where disabled skills are moved at the same directory depth as active skills. |
| **Shadowed Skill** | A skill whose name also exists in a higher-precedence scope (for example, a workspace or nested skill shadowing a global skill). |
| **Conflict** | A state where the same skill name exists simultaneously in both the active skills directory and the disabled directory. |
| **Invocation Mode** | How a skill can be triggered, derived from `SKILL.md` frontmatter booleans (`user-invocable` and `disable-model-invocation`): `both`, `user-only` (manual slash command), `model-only` (hidden from user), or `none`. |
| **Invocation Filter** | A view or batch-action filter over **Invocation Mode**: `all`, `user-only`, `user-invocable`, or `model-invocable`. |

## Terms to Avoid

| Avoid | Use Instead | Why |
| --- | --- | --- |
| `Pack` / `Bundle` | `Skill Set` | Prevents confusion with npm packages or external skill installers. |
| `Author` (as a storage key) | `Namespace` | Provenance can come from a GitHub org, repo, or custom label, not only an individual person. |
| `Plugin` | `Harness Adapter` or `Skill` | Avoids ambiguity with VS Code extensions and harness plugin systems. |
| `Delete` / `Uninstall` | `Disable` | SkillBase is a manager-only tool that moves skills to the disabled directory without deleting them. |
