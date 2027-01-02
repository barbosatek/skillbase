# ADR-0013: Unified Learn Hub and Single-Skill Focus Graph

- **Status:** Accepted
- **Date:** 2027-01-01
- **Supersedes:** [ADR-0009](0009-unified-setup-companion-skill-and-learn-view.md) Decision §3 (`[ Learn | Graph | Skills ]` bar and `Learn -> Graph -> Skills` smart default)

## Context

The three-tab `[ Learn | Graph | Skills ]` **Namespace Guide** split skill discovery, workflow walkthroughs, and dependency inspection across three separate views. Users opened a namespace to learn what skills do, yet faced redundant chrome and an overwhelming full-namespace graph tab that duplicated single-skill inspection.

## Decision

We will replace the three-tab **Namespace Guide** with one tabless **Learn** experience powered by `LearnFlowWebviewRenderer.ts`:

1. **Delete obsolete tab renderers:** Remove the top `ns-header`, `[ Learn | Graph | Skills ]` segmented bar, `SkillGraphWebviewRenderer.ts`, and `SkillsDirectoryWebviewRenderer.ts`. Keep CLI `skillbase graph <namespace> --mermaid` in `@skillbase/core`.
2. **Boxless Editorial Hub (`mode: 'hub'`):** Open every **Namespace Guide** on one editorial Hub combining namespace actions (`Enable All` / `Disable All`), flush search, `All | You invoke | Internal` text tabs, a 2-column Guided Workflows strip, and a Swiss 2-column Skills Directory grouped by Task Group with clickable inline status dots (`Conflict` opens **Skill Inspector**).
3. **Guided Workflows (`mode: 'journey'`):** Preserve the split Narrative Coach and progressive 2-tier S-curve SVG constellation with continuous `<animateMotion>` vertex flow pulses, clickable `.md` doc nodes, peek popovers, and a secondary `Skill graph →` jump.
4. **Single-Skill Focus Graph (`mode: 'skill'`):** Clicking any skill row in the Hub (or `Skill graph →` in a popover) opens the same Coach and SVG Constellation engine centered on that skill. The canvas shows forward execution only (`.md` docs, outgoing `requires`, outgoing `invokes` helpers, outgoing `flows-into` next steps, and on-demand `Alternative Paths` detours), while incoming `invokes` callers appear under Coach `Used By` for clickable pivoting.

## Consequences

### Positive

- Removes ~6,800 lines of duplicate webview renderer and test code across `packages/vscode`.
- Gives every skill (including standalone skills with zero edges) a clear dependency and `.md` doc view inside one consistent **Learn** UI.
- Preserves live incremental `skillsStatusUpdated` sync and `vscode.setState()` persistence across Hub, Journey, and Single-Skill modes.

### Negative / Trade-offs

- Removes the full-namespace 5-band overview map from VS Code; users who want a full-namespace diagram can run `skillbase graph <namespace> --mermaid`.

## Alternatives Considered

- **Keep `[ Learn | Graph | Skills ]` and add Single-Skill Focus inside Graph:** Rejected because keeping two separate graph engines and a third Skills tab preserved redundant chrome and visual drift.
