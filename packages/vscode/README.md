# SkillBase for VS Code

Manage already-installed AI agent skills across harnesses and scopes directly inside VS Code:

- Native Activity Bar **Skills** Tree View with 1-click checkboxes (`TreeItemCheckboxState`), `FileDecorationProvider` color badges (`!` conflict, `~` stale, `S` shadowed), Activity Bar attention badge, and trusted Markdown hover tooltips
- Secondary **Skill Sets** Tree View with 1-click set checkboxes, `+` set creation, and drag-and-drop from **Skills** onto any set (including empty sets)
- **Invocation Filter** (`All`, `User-only`, `User-invocable`, `Model-invocable`) persisted per workspace via `workspaceState`, plus **Group By...** (`Namespace`, `Skill Set`, `Scope`) and **Attention Items** QuickPicks
- Boxless editorial **Skill Inspector** `WebviewPanel` with a segmented `[ Explanation | Raw SKILL.md ]` bar (auto-defaulting to `Raw SKILL.md` when missing), VS Code `--vscode-*` theme tokens, labeled metadata strip (`Namespace`, `Scope`, `State`, `Trigger`, `Group`, `Sets`), inline code formatting, 2-column **Markdown Docs** (`↓ Reads` / `✎ Writes` with live workspace presence pills and 1-click file or QuickPick opening), Toggle, side-by-side Conflict Resolution, bidirectional Shadowing notices, **Manage Sets**, **Assign Namespace**, copyable examples, and Delete to OS Trash
- Tabless **Learn Namespace Guide** `WebviewPanel` with a boxless Swiss Editorial Hub (inline `Enable All` / `Disable All`, flush search, `All | You invoke | Internal` tabs, 2-column Guided Workflows strip, and grouped Skills Directory with clickable status dots).
- Progressive **Learning Journeys** with a boxless Narrative Coach, locked `100vh` 2-tier S-curve SVG constellation, continuous vertex flow pulses, clickable `.md` doc nodes, `[ ◎ Focus | ⊡ Fit ]` + `[ − | + ]` HUD, anchored stepper, `Docs On / Off` toggle, and dismissible peek popovers.
- Interactive **Single-Skill Focus Graphs** launched from any Hub skill row or popover `Skill graph →` button. Shows forward execution (`REQUIRES`, runtime helpers, `NEXT STEP`, `.md` docs, on-demand `Alternative Paths`), lists helper callers under Coach `Used By`, and supports neighbor pivoting, breadcrumbs, and live `postMessage` sync.
- Confirmed **Delete** to OS Trash (`useTrash: true`, symlink-safe, pruning `skillbase.json`, `skills-lock.json`, `skillbase-explanations.json`, and `skillbase-graphs.json`) with explicit filtered-vs-all disambiguation
- Automatically installs and updates the bundled `/skillbase-setup` (`v2.0.0`) **Companion Skill** globally on activation (`skillbase.autoInstallCompanionSkill`, default `true`)
- Status Bar active skill count with conflict warnings and live `FileSystemWatcher` sync

See [ADR-0010](../../docs/adr/0010-workspace-doc-references-and-editorial-learn-ux.md), [ADR-0013](../../docs/adr/0013-unified-learn-hub-and-single-skill-focus-graph.md), and the [Workspace Doc References & Editorial Learn UX Spec](../../docs/specs/workspace-doc-references-and-editorial-learn-ux.md) for current architecture and design details.
