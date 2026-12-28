# Spec: SkillBase v1 — Cross-Harness Skill Manager CLI & VS Code Extension

- **Status:** Implemented
- **Related ADRs:** ADR-0001, ADR-0002, ADR-0003, ADR-0004, ADR-0005

## Problem Statement

Developers install AI agent skills from multiple authors and repositories (for example, `mattpocock/skills` or `poteto`) using tools such as `npx skills` or manual Git clones. Those tools place skills into flat directories with no author namespace, so developers cannot tell which author or source provided a skill. Developers also have no safe, uniform way to disable and re-enable individual skills, author namespaces, or custom workflow groups across global, workspace, monorepo, and custom directories without manually moving or deleting files.

## Solution

SkillBase is a cross-harness, manager-only skill manager delivered as both a modern interactive CLI (`skillbase` / `skb`) and a native VS Code extension. SkillBase discovers already-installed skills across Global, Workspace (including multi-root), Nested monorepo, and Custom scopes, automatically resolves each skill's **Namespace** from lockfiles and `SKILL.md` frontmatter (with manual overrides), lets developers organize skills into reusable **Skill Sets**, and safely toggles skills on or off in place by moving them between the active skills directory and a sibling **Disabled Directory**.

## User Stories

### Discovery & Scopes
1. As a developer, I want SkillBase to discover all active and disabled skills in my Global scope (`~/.agents/skills`), so that I can manage machine-wide skills from anywhere.
2. As a developer, I want SkillBase to discover skills in my current Workspace scope (`<repo>/.agents/skills`), so that I can manage project-specific skills alongside global ones.
3. As a developer working in a multi-root VS Code workspace, I want SkillBase to discover skills for every open workspace root separately, so that each repository maintains its own scope.
4. As a developer working in a monorepo, I want SkillBase to auto-discover Nested scopes in subdirectories while skipping `node_modules`, `.git`, and ignored build directories, so that package-level skills are visible without slow scans.
5. As a developer with shared personal or team skill folders, I want to register Custom scopes in a user-level config file, so that SkillBase manages skills outside standard workspace and global paths.
6. As a developer, I want to see a clear **Shadowed Skill** indicator when the same skill name exists in multiple scopes (for example, both Global and Workspace), so that I know which copy takes precedence.
7. As a developer, I want toggling a skill in one scope to affect only that scope, so that disabling a workspace skill never mutates my global skills and vice versa.

### Provenance & Namespaces
8. As a developer, I want SkillBase to auto-detect each skill's **Namespace** from `skills-lock.json` and `.skill-lock.json` (using the lockfile's `source` field), so that skills installed via `npx skills` immediately show their author or repository.
9. As a developer, I want SkillBase to fall back to `SKILL.md` YAML frontmatter metadata when a skill has no lockfile entry, so that manually cloned skills with author metadata still get a namespace.
10. As a developer, I want skills with neither lockfile nor frontmatter provenance to appear as unassigned, so that I can easily spot and organize them.
11. As a developer, I want to manually assign or override a skill's **Namespace** and persist that choice in the scope's `skillbase.json` **Manifest**, so that I can organize locally authored or renamed skills cleanly.
12. As a developer, I want to enable or disable all skills belonging to a **Namespace** in one action (for example, `skillbase disable mattpocock/*`), so that I can quickly toggle an entire author's skills on or off.

### Custom Skill Sets
13. As a developer, I want to create named **Skill Sets** (for example, `react`, `writing`, `work`) and assign any skill to zero or more sets, so that I can group skills by workflow regardless of author.
14. As a developer, I want to remove skills from a **Skill Set** or delete a **Skill Set** without affecting the skill files on disk, so that reorganizing groups is risk-free.
15. As a developer, I want enabling a **Skill Set** to enable every skill currently in that set, so that switching workflows takes one command or click.
16. As a developer, I want disabling a **Skill Set** to disable every skill currently in that set imperatively, so that toggling behavior is predictable even when a skill belongs to multiple sets.
17. As a developer, I want to see each **Skill Set**'s derived status (all enabled, partially enabled, or all disabled), so that I know at a glance whether a set is active.

### Safe In-Place Toggling, Conflicts & Git Workflow
18. As a developer, I want disabling a skill to move it from `<skills-dir>/<name>` to the sibling `<skills-dir>-disabled/<name>` directory without modifying or deleting its files, so that recursive harness scanners never load disabled skills and relative symlinks stay valid.
19. As a developer, I want enabling a disabled skill to move it back from `<skills-dir>-disabled/<name>` to `<skills-dir>/<name>`, so that my harness immediately recognizes it again.
20. As a developer, I want SkillBase to detect a **Conflict** when the same skill name exists in both the active directory and the **Disabled Directory** (for example, after reinstalling a disabled skill via `npx skills`), so that SkillBase never silently overwrites my files.
21. As a developer, I want explicit conflict resolution actions (keep active copy, keep disabled copy, or inspect both) when a **Conflict** is flagged, so that I stay in full control of my files.
22. As a developer, I want `skillbase.json` written with deterministic sorted keys, so that teams can commit workspace metadata to Git with clean, minimal diffs.
23. As a developer, I want an optional helper command to add `<skills-dir>-disabled/` to `.gitignore` or `.git/info/exclude`, so that I can keep disabled workspace skills local-only without dirtying Git status.

### Hybrid CLI (`skillbase` / `skb`)
24. As a developer, I want to invoke the CLI as either `skillbase` or `skb`, so that I have a memorable full command and a fast alias that does not collide with Storybook's `sb`.
25. As a developer, I want running `skillbase` with no arguments to launch a fast, keyboard-driven interactive TUI (Claude Code–style), so that I can browse, fuzzy-search, switch views (Namespace / Skill Set / Scope), and toggle skills with the spacebar.
26. As a developer, I want scriptable subcommands (`list`, `enable`, `disable`, `set`, `namespace`, `resolve`, `gitignore`) with `--scope`, `--set`, `--namespace`, and `--json` flags, so that I can automate skill management in shell scripts and CI.
27. As a developer, I want clear non-zero exit codes and actionable domain error messages when a target skill, namespace, or set is not found or has a **Conflict**, so that CLI errors are never silent or ambiguous.
28. As a developer, I want the CLI to run fast (~20–50ms startup) and handle path separators and symlinks identically on both macOS and Windows, so that my workflow is seamless across platforms.

### Native VS Code Extension
29. As a VS Code user, I want a dedicated SkillBase Activity Bar icon with a native Sidebar Tree View, so that I can manage skills without leaving my editor or paying Webview memory overhead.
30. As a VS Code user, I want to switch the Tree View grouping between **Namespace**, **Skill Set**, and **Scope**, so that I can view my skills however fits my current task.
31. As a VS Code user, I want inline enable/disable toggle icons on individual skills, namespaces, and skill sets in the Tree View, so that toggling takes a single click.
32. As a VS Code user, I want clicking a skill in the Tree View to open and preview its `SKILL.md` file, so that I can inspect what a skill does before enabling or disabling it.
33. As a VS Code user, I want a VS Code Status Bar item showing the active skill count (and warning state if any **Conflict** exists), so that I always know my active skill footprint.
34. As a VS Code user, I want Command Palette commands for toggling skills/sets/namespaces, assigning namespaces, managing skill sets, and resolving conflicts, so that I can drive everything from the keyboard.
35. As a VS Code user, I want the extension to watch active directories, disabled directories, lockfiles, and `skillbase.json` via `FileSystemWatcher`, so that changes made in the CLI or `npx skills` appear live without manual refresh.

### Harness Extensibility
36. As a maintainer, I want all harness-specific paths, lockfile readers, and discovery rules behind a `HarnessAdapter` interface in `packages/core`, so that adding Claude Code, Cursor, Codex, Antigravity, or Copilot adapters requires no changes to core toggle logic, CLI, or VS Code UI.

## Implementation Decisions

- **Monorepo & Runtime (ADR-0005):** `pnpm` TypeScript monorepo targeting Node.js 20+ on macOS and Windows, with three packages: `packages/core`, `packages/cli` (bundled with `tsup`/`esbuild`, Ink/React for the interactive TUI), and `packages/vscode` (importing `packages/core` directly in-process).
- **Harness Adapter Registry (ADR-0003):** Define a `HarnessAdapter` strategy interface that supplies harness ID, display name, relative active and disabled directory names, lockfile discovery/parsing, and scope resolution. Ship the Agent Skills open standard adapter (`.agents/skills` + `.agents/skills-disabled` + `skills-lock.json` / `.skill-lock.json`) in v1.
- **Scope Discovery Engine (ADR-0003):** Discover Global (`~/.agents/skills`), Workspace (each root), Nested (recursive subdirectory scan excluding `.git`, `node_modules`, `dist`, and `.gitignore` entries), and Custom (directories listed in `~/.skillbase/config.json`) scopes. Compute **Shadowed Skill** metadata across discovered scopes without mutating lower-precedence scopes.
- **Provenance Resolution Pipeline (ADR-0001):** Resolve each skill's **Namespace** in strict precedence order: (1) explicit override in the scope's `skillbase.json`, (2) `source` field in `skills-lock.json` or `.skill-lock.json` (normalized to owner/repo or owner), (3) `author` / `metadata.author` / `source` field in `SKILL.md` YAML frontmatter, (4) unassigned (`null`).
- **Manifest & User Config Schema (ADR-0002, ADR-0004):**
  - Per-scope `skillbase.json` (stored next to `<skills-dir>`) stores `schemaVersion`, `namespaces` (map of skill name → namespace override), and `sets` (map of set name → sorted array of skill names). Serialize all object keys and arrays in deterministic alphabetical order.
  - User-level `~/.skillbase/config.json` stores `schemaVersion`, `customScopes` (array of `{ name, path }`), and optional CLI/UI preferences.
- **Safe Toggle & Conflict Engine (ADR-0002, ADR-0004):**
  - Enable/disable moves the directory or symlink entry atomically between `<skills-dir>/<name>` and `<skills-dir>-disabled/<name>` via `rename` (with safe cross-device fallback only if needed, never deleting source before destination is verified).
  - Before moving, check whether the destination already exists; if both active and disabled entries exist, return an explicit `SkillConflictError` domain result rather than throwing an unhandled error or overwriting.
  - Namespace and Skill Set toggles are imperative: resolve the target skill list in the target scope(s) and execute per-skill moves, returning a structured batch result (succeeded, skipped, conflicts).
- **Explicit Domain Errors:** Return typed domain results rather than throwing for expected business failures: `SkillNotFound`, `ScopeNotFound`, `SkillConflict`, `InvalidManifest`, `SetNotFound`, and `NamespaceNotFound`.
- **Single Core Service API:** Expose a deep `SkillBaseService` module in `packages/core` that owns discovery, provenance, manifest updates, toggling, conflict resolution, and gitignore helpers behind a single injected `FileSystem` interface.
- **Build & Coverage Gate:** Wire `pnpm build` to run `pnpm test:unit` (Vitest with ≥90% line coverage threshold and fail-on-zero-tests) followed by `pnpm test:integration` before compiling bundles, per `TESTING_STANDARDS.md`.

## Testing Decisions

- **Testing Philosophy:** Follow `TESTING_STANDARDS.md` (TDD by default, Arrange/Act/Assert structure, `UnitOfWork_StateUnderTest_ExpectedBehavior` naming for small/medium unit tests, Given-When-Then for large unit and integration tests, ≥90% unit line coverage, and mandatory regression tests for every bug fix). Test external behavior through public module boundaries rather than internal implementation details.
- **Primary Seam — `FileSystem` (`packages/core`):**
  - **Unit tests (in-memory):** Inject an in-memory fake `FileSystem` (supporting directories, files, `lstat`, and relative/absolute symlinks) into `SkillBaseService`. Exercise discovery across all 4 scopes, Agent Skills adapter provenance parsing, `skillbase.json` deterministic serialization, imperative set/namespace toggles, shadowing detection, conflict detection/resolution, and `.gitignore` helpers end to end in memory.
  - **Integration tests (real disk):** Run `SkillBaseService` against temporary OS directories (`mkdtemp`) with real files, real relative symlinks, and real `skills-lock.json` fixtures to verify cross-platform filesystem behavior.
- **CLI Seam (`packages/cli`):**
  - **Subcommand tests:** Invoke the CLI command dispatcher against an in-memory `SkillBaseService` (unit) and real temp directories (integration), verifying formatted output, `--json` contracts, error messages, and exit codes.
  - **Interactive TUI tests:** Render the root Ink `<App />` using `ink-testing-library` backed by an in-memory `SkillBaseService` and assert keyboard navigation, fuzzy search filtering, view switching, and spacebar toggling.
- **VS Code Seam (`packages/vscode`):**
  - **Unit tests:** Exercise the `TreeDataProvider`, Status Bar updater, and Command Palette handlers against an in-memory `SkillBaseService` and a thin fake of VS Code workspace folders and watcher events.
  - **Integration tests:** Verify extension activation, Tree View hierarchy, inline toggle commands, `SKILL.md` preview, and live `FileSystemWatcher` updates inside the VS Code test host against a temporary workspace.
- **Prior Art:** Greenfield repository; this spec establishes the initial test suite and fixtures (including real `skills-lock.json` data from `mattpocock/skills`).

## Out of Scope

- Installing, updating, auditing, or uninstalling remote skills (handled by `npx skills` or manual Git clones; see ADR-0001).
- Harness adapters beyond the Agent Skills open standard (`.agents/skills`) in v1 (Claude Code, Cursor, Codex, Antigravity, and Copilot adapters will follow in subsequent specs using the `HarnessAdapter` interface).
- Custom React Webview dashboard for the VS Code extension (native Tree View only for v1; see ADR-0005).
- Cloud sync, remote skill registries, or team server backends.
- Reference-counted / declarative active-set unions (imperative toggles only; see ADR-0004).
- LLM-powered features or eval suites (SkillBase is fully deterministic).

## Further Notes

- The workspace already contains 39 skills from `mattpocock/skills` and a real `skills-lock.json`, providing immediate realistic test data for provenance parsing, namespace grouping, and TUI/Tree View scale.
- Once the monorepo is scaffolded, rerun `$setup-repo` to replace the planned command notes in `AGENTS.md` and `README.md` with verified live commands.
