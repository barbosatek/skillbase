# Publishing SkillBase to the VS Code Marketplace

This guide lists the exact requirements to publish `packages/vscode` (`barbosatek.skillbase-vscode`) to the Visual Studio Code Marketplace and Open VSX Registry.

## Already Ready in `packages/vscode/`

- `packages/vscode/package.json` includes `publisher: "barbosatek"`, `name: "skillbase-vscode"`, `displayName: "SkillBase"`, `version: "1.0.0"`, `license: "MIT"`, `repository`, and `engines.vscode: "^1.90.0"`.
- `tsup` bundles `@skillbase/core` into `packages/vscode/dist/extension.js` with zero external runtime dependencies.
- `packages/vscode/LICENSE`, `packages/vscode/README.md`, and `packages/vscode/.vscodeignore` are in place.

## Checklist Before First Publish

### 1. Create an Azure DevOps Personal Access Token (One-Time)

1. Sign in to [Azure DevOps](https://dev.azure.com) (free with a Microsoft or GitHub account) and create an organization if you do not have one.
2. Open **User Settings → Personal Access Tokens → New Token**.
3. Set **Organization** to **All accessible organizations**.
4. Under **Scopes → Show all scopes**, select **Marketplace → Manage**.
5. Save the generated token securely.

### 2. Register the `barbosatek` Publisher

1. Open [VS Code Marketplace Management](https://marketplace.visualstudio.com/manage).
2. Create a publisher with ID **`barbosatek`** (must match `publisher` in `packages/vscode/package.json`).
3. Authenticate `vsce` locally:

```bash
npx @vscode/vsce login barbosatek
```

### 3. Polish Marketplace Listing Metadata (Recommended)

- [ ] **Extension Icon (`128×128` or `256×256` PNG):** The Marketplace rejects SVG icons. Add `packages/vscode/media/icon.png` and set `"icon": "media/icon.png"` in `packages/vscode/package.json`.
- [ ] **Categories & Keywords:** Add `"AI"` to `"categories"` and up to 5 `"keywords"` (for example, `["ai", "agents", "skills", "claude", "codex"]`) for search discovery.
- [ ] **Gallery Banner:** Add `"galleryBanner": { "color": "#0d1117", "theme": "dark" }` in `packages/vscode/package.json`.
- [ ] **Changelog & README:** Add `packages/vscode/CHANGELOG.md` and update `packages/vscode/README.md` with absolute GitHub raw image URLs (or bundled local assets) so screenshots render on the Marketplace page.

### 4. Build, Verify, and Publish

```bash
# Run required unit + integration test gates and compile all packages
pnpm build

# Inspect packaged files before publishing
cd packages/vscode
npx @vscode/vsce ls --no-dependencies

# Build a local .vsix to smoke-test in VS Code
npx @vscode/vsce package --no-dependencies --out /tmp/skillbase-vscode.vsix
code --install-extension /tmp/skillbase-vscode.vsix --force

# Publish to VS Code Marketplace
npx @vscode/vsce publish --no-dependencies
```

> **Why `--no-dependencies`?** The monorepo uses `"@skillbase/core": "workspace:*"` in `packages/vscode/package.json`, while `tsup` already bundles `@skillbase/core` into `dist/extension.js`.

## Optional: Publish to Open VSX (Cursor, Windsurf, Antigravity, VSCodium)

Publish the same packaged `.vsix` to [Open VSX Registry](https://open-vsx.org) so non-Microsoft VS Code forks can install SkillBase directly:

```bash
npx ovsx publish /tmp/skillbase-vscode.vsix -p <OPEN_VSX_TOKEN>
```
