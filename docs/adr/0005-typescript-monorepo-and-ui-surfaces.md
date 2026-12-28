# ADR-0005: TypeScript pnpm Monorepo with Hybrid Ink CLI and Native VS Code Tree View

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

SkillBase ships both a modern cross-platform CLI (macOS and Windows) and a VS Code extension. Both surfaces need fast filesystem operations, shared domain logic, and live synchronization when skills change on disk.

## Decision

We will build SkillBase as a **`pnpm` TypeScript monorepo** targeting **Node.js 20+** with three packages:
- `packages/core` — Shared domain logic, adapters, discovery, manifest I/O, and toggle engine.
- `packages/cli` — Bundled with `tsup`/`esbuild` and exposed as `skillbase` and `skb` (avoiding collision with Storybook's `sb`). Running with no arguments launches a Claude Code–style interactive **Ink (React)** TUI; explicit subcommands (`list`, `enable`, `disable`, `set`, `namespace`, `--json`) support scripting and automation.
- `packages/vscode` — Imports `packages/core` directly in-process and provides a **native VS Code Sidebar Tree View** (group-by switcher for Namespace / Skill Set / Scope, inline toggle icons, `SKILL.md` preview), Status Bar active counter, Command Palette commands, and a live `FileSystemWatcher`.

## Consequences

### Positive
- Single language and shared `packages/core` eliminate IPC overhead, process spawning, and platform-specific binary bundling in the VS Code extension.
- Native VS Code Tree View starts instantly with zero Webview memory overhead and matches VS Code themes and keybindings.
- Ink (React) delivers a rich, keyboard-driven TUI while bundled JS starts quickly (~20–50ms) on both macOS and Windows.
- `FileSystemWatcher` keeps the VS Code UI synchronized immediately when users run `skillbase` CLI commands or `npx skills`.

### Negative / Trade-offs
- CLI cold start (~20–50ms on Node 20+) is slightly slower than a compiled Rust or Go binary (~5–10ms) and requires Node.js 20+ on the user's machine.
- Native VS Code Tree View offers less layout freedom than a custom React Webview (for example, no drag-and-drop cards or inline filter inputs without QuickPick).

## Alternatives Considered

- **Rust or Go CLI + thin TypeScript VS Code extension:** Rejected because maintaining two languages and bundling macOS/Windows binaries inside the VS Code extension adds build complexity and process-spawn overhead on Windows for an I/O-bound filesystem tool.
- **Custom React Webview for VS Code sidebar:** Rejected for v1 to keep extension startup fast and avoid Webview bundling, state serialization, and theming maintenance.
- **Short CLI alias `sb`:** Rejected because it collides with Storybook's global `sb` CLI.
