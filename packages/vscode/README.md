# SkillBase for VS Code

Manage already-installed AI agent skills across harnesses and scopes directly inside VS Code:

- Native Activity Bar **Skills** Tree View grouped by **Namespace**, **Skill Set**, or **Scope**
- **Invocation Filter** toolbar button (`All`, `User-only`, `User-invocable`, `Model-invocable`), persisted per workspace via `workspaceState`, with inline badges (`user-only`, `model-only`, `none`) in item descriptions and tooltips
- One-click inline enable/disable toggling for individual skills and groups (safe sibling `<skills-dir>-disabled/` moves; group actions respect the active invocation filter)
- Confirmed **Delete** to OS Trash (`useTrash: true`, removing only the link for symlinks, cleaning `skillbase.json` and `skills-lock.json`), with explicit filtered-vs-all confirmation when filtered and separate **Delete Skill Set (Keep Files)** vs **Delete All Skills in Group** actions for sets
- Click any explained skill to open a formatted **Skill Explanation** preview (automatically falling back to raw `SKILL.md` when no explanation exists), or use **Open Raw SKILL.md** in the context menu
- Click the book icon on any **Namespace** group to open its formatted **Namespace Guide** and suggested workflow
- Automatically installs and updates the bundled `skillbase-explain` **Companion Skill** globally on activation (`skillbase.autoInstallCompanionSkill`, default `true`), or on demand via `SkillBase: Install / Update Companion Skill`
- Status Bar total active skill count with conflict warnings
- Live `FileSystemWatcher` sync with `skillbase` CLI, `npx skills`, and `skillbase-explanations.json`
