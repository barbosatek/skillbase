# SkillBase for VS Code

Manage already-installed AI agent skills across harnesses and scopes directly inside VS Code:

- Native Activity Bar **Skills** Tree View with 1-click native checkboxes (`TreeItemCheckboxState`), `FileDecorationProvider` color badges (`!` conflict, `~` stale, `S` shadowed), Activity Bar attention badge, and trusted Markdown hover tooltips
- Secondary **Skill Sets** Tree View with 1-click set checkboxes, `+` set creation, and drag-and-drop from **Skills** onto any set (including empty sets)
- **Invocation Filter** (`All`, `User-only`, `User-invocable`, `Model-invocable`), persisted per workspace via `workspaceState`, plus single **Group By...** (`Namespace`, `Skill Set`, `Scope`) and **Attention Items** triage QuickPicks
- Interactive **Skill Inspector** `WebviewPanel` (auto-defaulting to `Raw SKILL.md` when no explanation exists) with Toggle, side-by-side Conflict Resolution, bidirectional Shadowing notices, multi-select **Manage Sets**, **Assign Namespace**, copyable examples, and Delete to OS Trash
- Interactive **Namespace Guide** `WebviewPanel` with an animated **Skill Graph** tab (Focus Reflow + fade-away unrelated skills, auto-fit camera, playable walkthrough journeys, and one-click pivot to Skill Inspector) alongside **Guide & Table** (clickable workflow steps, Task Group filters, and filter-aware Enable/Disable All)
- Confirmed **Delete** to OS Trash (`useTrash: true`, symlink-safe, cleaning `skillbase.json`, `skills-lock.json`, `skillbase-explanations.json`, and `skillbase-graphs.json`), with explicit filtered-vs-all disambiguation
- Automatically installs and updates the bundled `skillbase-explain` and `skillbase-graph` **Companion Skills** globally on activation (`skillbase.autoInstallCompanionSkill`, default `true`)
- Status Bar total active skill count with conflict warnings and live `FileSystemWatcher` sync
