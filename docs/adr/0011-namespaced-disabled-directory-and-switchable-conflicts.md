# ADR-0011: Namespaced Disabled Directory, Qualified Skill Identity, and Switchable Conflicts

- **Status:** Accepted
- **Date:** 2027-01-01
- **Amends:** [ADR-0002](0002-in-place-sibling-disabled-directory.md)

## Context

Multiple third-party skill collections routinely ship distinct skills with the same folder name (for example, `tdd` and `teach` in both `mattpocock/skills` and `backnotprop/pstack`, or `reflect` in both `poteto/brainmaxxing` and `backnotprop/pstack`). Because AI agent harnesses load active skills from a flat directory (`<skills-dir>/<skill-name>/SKILL.md`) and external installers (`npx skills`) overwrite the single flat key `skills[name]` in `.skill-lock.json`, SkillBase's original flat `<skills-dir>-disabled/<skill-name>` layout and single-record `Conflict` model caused three problems:

1. **Lost disabled provenance:** Installing a second collection with the same skill name overwrote `.skill-lock.json`, erasing the disabled copy's original namespace.
2. **Hidden rival copies:** Scanning merged active and disabled folders into one `Skill` record per `(scope, name)`, so the disabled namespace lost the skill from its tree and graphs instead of showing both competing copies with conflict warnings.
3. **No mutual-exclusion swapping or dual-disable:** A flat disabled directory could hold at most one disabled copy per name, blocking users from disabling both namespaces simultaneously or switching cleanly between competing copies.

Because SkillBase is pre-release and unpublished, we can replace the flat `v1` layout with a clean namespace-aware `v2` contract without carrying legacy migration layers.

## Decision

1. **Nested Namespaced Disabled Directory (Amending ADR-0002):**
   - Store disabled skills at `<skills-dir>-disabled/<namespace>/<skill-name>/` (for example, `.agents/skills-disabled/mattpocock/skills/tdd/` or `.agents/skills-disabled/unassigned/my-skill/`).
   - Scan `<skills-dir>-disabled/` recursively for leaf directories containing the harness's skill file (`SKILL.md`); derive each disabled copy's namespace directly from its relative parent path under `<skills-dir>-disabled/`.
   - When `namespace set` changes a disabled skill's namespace, move it from `<skills-dir>-disabled/<old-ns>/<name>` to `<skills-dir>-disabled/<new-ns>/<name>`.
   - Because nested folders inside `skills-disabled/` change directory depth relative to `<skills-dir>/<skill-name>`, SkillBase rewrites relative symlink targets across depths on move (`disable`, `enable`, `namespace set/clear`) so disabled relative symlinks remain discoverable and valid at both depths, restoring their exact original relative target on enable.

2. **Hash-Guarded Active Provenance in `skillbase.json` (`schemaVersion: 2`):**
   - Keep `.skill-lock.json` untouched on toggle/swap (`ADR-0001` manager-only boundary).
   - Record active-copy provenance (`{ namespace, contentHash }`) in `skillbase.json` whenever SkillBase enables or swaps a skill into `<skills-dir>/<name>`.
   - On scan, trust the manifest's active provenance as long as `<skills-dir>/<name>`'s SHA-256 `contentHash` matches; if an external installer overwrites the active directory (changing `contentHash`), fall back to `.skill-lock.json` automatically.

3. **Per-Copy Conflict Discovery & Qualified Skill Identity (`schemaVersion: 2`):**
   - Emit one `Skill` record per physical copy on disk (active copy under its namespace + each disabled copy under its namespace), each uniquely identified within a scope by `<namespace>/<skill-name>`.
   - Mark **every** copy of a skill name with `status: 'conflict'` (preserving whether that specific copy is active or disabled) whenever `≥2` copies share the same `<skill-name>` in the same scope—even if all copies are currently disabled—and clear the warning automatically once only 1 copy remains.
   - Standardize on qualified keys `<namespace>/<skill-name>` in `skillbase-explanations.json` (`schemaVersion: 2`) and `skillbase.json` `sets` (`schemaVersion: 2`) so competing copies keep independent **Skill Explanations**, **Skill Graphs**, and **Skill Set** membership.

4. **Switchable Mutual-Exclusion Toggles & Batch Conflict Handling:**
   - **Single-skill enable:** Clicking/enabling a specific conflicted copy automatically disables any currently active rival copy (moving it to `<skills-dir>-disabled/<rival-ns>/<name>`) and moves the chosen copy into `<skills-dir>/<name>`.
   - **Batch enable (Namespace or Skill Set):**
     - **Interactive (VS Code, Ink TUI, TTY CLI):** Prompt the user for each conflicted skill name to confirm or choose which namespace copy should be enabled.
     - **Non-interactive CLI (`!isTTY` or `--json`):** Honor the user's explicit target by enabling the targeted namespace's copy, auto-disabling the active rival, and returning a structured warning naming the swapped rival.
     - **`--skip-conflicts` (or intra-batch ties where one Skill Set targets two copies of the same name):** Disable both conflicting copies (`0` active) and return a structured warning so an agent or user can choose explicitly.
   - **Single-skill CLI targeting:** Bare `<skill-name>` works when unambiguous; when conflicted, require `<namespace>/<skill-name>` or `--namespace <ns>`.

5. **Same-Namespace Duplicates & Namespace-Level Version Resolution:**
   - Keep `<skills-dir>-disabled/<namespace>/<skill-name>` strictly 1-to-1 per `(namespace, skill-name)` (no timestamped subfolders).
   - If an external reinstall creates a same-namespace duplicate (both `<skills-dir>/<name>` and `<skills-dir>-disabled/<namespace>/<name>`), display both copies under `<namespace>` with their filesystem modified date (`mtime`) and conflict warning, and block blind overwrites on disable until resolved.
   - Provide namespace-level bulk resolution (`skillbase resolve <namespace>/* --keep newer|older|active|disabled`, plus matching VS Code / TUI namespace actions) so users can clean up multiple same-namespace duplicate conflicts by date (`mtime`) or slot in one action.

## Considered Options

- **Same-depth suffixed folders (`skills-disabled/<namespace-slug>__<name>`):** Preserves directory depth for relative symlinks while disabled, but introduces lossy slug encoding and still requires a separate manifest table to recover original `/` namespace paths.
- **Strictly flat `skills-disabled/<name>` (`ADR-0002` original):** Cannot disable two colliding namespaces simultaneously and caps collisions at 2 copies per name.
- **Timestamped version subfolders (`skills-disabled/<namespace>/<name>@YYYY-MM-DD`):** Turns SkillBase into a version archive for a format (`SKILL.md`) that does not carry package semver.

## Consequences

### Positive

- Users see **both** copies of a colliding skill under their respective namespaces with clear conflict warnings on each.
- Switching between `mattpocock/skills/tdd` and `backnotprop/pstack/tdd` becomes a single click/command with zero file deletion and zero `.skill-lock.json` corruption.
- Both namespaces retain accurate, independent **Skill Explanations**, **Skill Graphs**, and **Skill Set** entries.
- Disabling two colliding namespaces at the same time works cleanly without losing either copy.
- Namespace-level `resolve --keep newer|older` lets users bulk-clean duplicate reinstalls by file date.

### Negative / Trade-offs

- Clean-break `schemaVersion: 2` requires regenerating existing local `skillbase.json` and `skillbase-explanations.json` files and reorganizing existing flat `skills-disabled/` folders once (acceptable because SkillBase is unpublished).
- Relative symlinks moving between `<skills-dir>/<name>` and `<skills-dir>-disabled/<namespace>/<name>` require recreating the link with an adjusted relative target across depths (handled transparently by `moveSkillEntry`).
