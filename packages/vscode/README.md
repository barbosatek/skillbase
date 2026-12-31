# SkillBase for VS Code

Manage already-installed AI agent skills across harnesses and scopes directly inside VS Code:

- Native Activity Bar **Skills** Tree View with 1-click checkboxes (`TreeItemCheckboxState`), `FileDecorationProvider` color badges (`!` conflict, `~` stale, `S` shadowed), Activity Bar attention badge, and trusted Markdown hover tooltips
- Secondary **Skill Sets** Tree View with 1-click set checkboxes, `+` set creation, and drag-and-drop from **Skills** onto any set (including empty sets)
- **Invocation Filter** (`All`, `User-only`, `User-invocable`, `Model-invocable`) persisted per workspace via `workspaceState`, plus **Group By...** (`Namespace`, `Skill Set`, `Scope`) and **Attention Items** QuickPicks
- Aligned **Skill Inspector** `WebviewPanel` with a segmented `[ Explanation | Raw SKILL.md ]` bar (auto-defaulting to `Raw SKILL.md` when missing), VS Code `--vscode-*` theme tokens, Toggle, side-by-side Conflict Resolution, bidirectional Shadowing notices, **Manage Sets**, **Assign Namespace**, copyable examples, and Delete to OS Trash
- Unified **`[ Learn | Graph | Skills ]` Namespace Guide** `WebviewPanel` with smart defaults (`Learn` → `Graph` → `Skills`), progressive **Learning Journeys** (Task Picker, Narrative Coach, 2-tier S-curve SVG constellation, helper popovers, and detours), Focus Reflow **Graph**, scannable grouped-card **Skills** directory with inline toggles, and live incremental `postMessage` status sync (preserving state via `vscode.setState()`)
- Confirmed **Delete** to OS Trash (`useTrash: true`, symlink-safe, pruning `skillbase.json`, `skills-lock.json`, `skillbase-explanations.json`, and `skillbase-graphs.json`) with explicit filtered-vs-all disambiguation
- Automatically installs and updates the consolidated `/skillbase-setup` **Companion Skill** globally on activation (`skillbase.autoInstallCompanionSkill`, default `true`) and safely removes unmodified legacy `skillbase-explain` and `skillbase-graph` folders
- Status Bar active skill count with conflict warnings and live `FileSystemWatcher` sync

See [ADR-0009](../../docs/adr/0009-unified-setup-companion-skill-and-learn-view.md) and the [Unified Setup & Learn View Spec](../../docs/specs/unified-setup-and-learn-view.md) for architecture and design details.
