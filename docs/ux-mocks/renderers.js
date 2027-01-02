"use strict";
var __SKILLBASE_RENDERERS_BUNDLE__ = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // packages/vscode/src/InspectorWebviewRenderer.ts
  var InspectorWebviewRenderer_exports = {};
  __export(InspectorWebviewRenderer_exports, {
    escapeHtml: () => escapeHtml,
    linkifyWorkflowStep: () => linkifyWorkflowStep,
    renderNamespaceGuideHtml: () => renderNamespaceGuideHtml,
    renderSkillInspectorHtml: () => renderSkillInspectorHtml
  });

  // packages/core/src/domain/types.ts
  var UNASSIGNED_NAMESPACE = "unassigned";
  function formatSkillModifiedDate(mtimeMs) {
    if (!Number.isFinite(mtimeMs) || mtimeMs <= 0) {
      return null;
    }
    return new Date(mtimeMs).toISOString().slice(0, 10);
  }
  var INVOCATION_MODE_LABELS = {
    both: "Manual or agent (auto + /slash)",
    "user-only": "Manual (/slash only)",
    "model-only": "Agent-only (auto)",
    none: "None (not invocable)"
  };
  function formatInvocationLabel(mode) {
    return INVOCATION_MODE_LABELS[mode];
  }

  // packages/core/src/graphs/SkillGraphFormatter.ts
  function sanitizeMermaidId(id) {
    return id.replace(/[^a-zA-Z0-9_]/g, "_");
  }
  function formatSkillGraphMermaid(graph) {
    const lines = ["flowchart LR"];
    for (const layer of graph.layers) {
      const layerNodes = graph.nodes.filter((node) => node.layer === layer.id).sort((a, b) => a.order - b.order);
      if (layerNodes.length === 0) {
        continue;
      }
      const safeLayerId = sanitizeMermaidId(layer.id);
      const safeLabel = layer.label.replace(/"/g, "'");
      lines.push(`  subgraph ${safeLayerId}["${safeLabel}"]`);
      for (const node of layerNodes) {
        lines.push(`    ${sanitizeMermaidId(node.id)}["/${node.id}"]`);
      }
      lines.push("  end");
    }
    for (const edge of graph.edges) {
      const arrow = edge.kind === "invokes" ? "==>" : edge.kind === "flows-into" ? "-->" : "-.->";
      const safeEdgeLabel = edge.label.replace(/"/g, "'");
      lines.push(
        `  ${sanitizeMermaidId(edge.from)} ${arrow}|"${edge.kind}: ${safeEdgeLabel}"| ${sanitizeMermaidId(edge.to)}`
      );
    }
    return `${lines.join("\n")}
`;
  }

  // packages/vscode/src/WebviewHtmlUtils.ts
  function escapeHtml(input) {
    return input.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function serializeSafeInlineJson(value) {
    return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  }
  function formatArrows(input) {
    return input.replace(/\s*->\s*/g, " \u2192 ");
  }
  function formatInlineCode(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
  }
  function indexSkillsByWorkspacePrecedence(skills) {
    const byName = /* @__PURE__ */ new Map();
    for (const skill of skills) {
      if (!byName.has(skill.name) || skill.scopeKind === "workspace") {
        byName.set(skill.name, skill);
      }
    }
    return byName;
  }

  // packages/vscode/src/LearnFlowWebviewRenderer.ts
  var LEARN_LAYOUT_METRICS = {
    MAIN_W: 222,
    MAIN_H: 72,
    STEP_DX: 366,
    ROW_DY: 304,
    COLS_PER_ROW: 3,
    TIER_THRESHOLD: 5,
    WAVE_SINGLE: [-10, 10, -8, 10],
    WAVE_TIER: [-6, 6, -6],
    HELPER_W: 224,
    HELPER_H: 56,
    HELPER_DX: 246,
    HELPER_DY: 136,
    DETOUR_W: 240,
    DETOUR_H: 74,
    DETOUR_DX_RIGHT: 24,
    DETOUR_DX_LEFT: -34,
    DETOUR_DY: -144,
    TURNAROUND_PAD_X: 84,
    DOC_PILL_H: 22,
    DOC_GAP: 6,
    DOC_OFFSET_Y: 16,
    DOC_ROW_PITCH: 28,
    DOC_OVERFLOW_W: 54,
    DOC_FIT_MAX_VISIBLE: 2,
    DOC_FOCUS_MAX_PER_ROW: 3
  };
  function resolveDefaultNamespaceSegment(graphResult) {
    const graph = graphResult?.graph ?? null;
    if (graph === null) {
      return "skills";
    }
    return graph.journeys.length > 0 ? "learn" : "graph";
  }
  function buildLearnFlowPayload(graphResult, workspaceDocPresence = {}) {
    const graph = graphResult.graph;
    if (graph === null) {
      return null;
    }
    const skills = {};
    for (const [name, skill] of indexSkillsByWorkspacePrecedence(graphResult.skills)) {
      skills[name] = {
        scopeId: skill.scopeId,
        status: skill.status,
        invocationMode: skill.invocationMode,
        taskGroup: skill.explanation?.taskGroup ?? null,
        summary: skill.explanation?.summary ?? skill.description ?? "No explanation stored yet.",
        whenToUse: skill.explanation?.whenToUse ?? [],
        howItWorks: skill.explanation?.howItWorks ?? [],
        docsRead: skill.explanation?.docsRead ?? [],
        docsWritten: skill.explanation?.docsWritten ?? [],
        examples: skill.explanation?.examples ?? []
      };
    }
    return {
      namespace: graphResult.namespace,
      authorDisplayName: graph.authorDisplayName ?? graphResult.namespace,
      mentalModel: graph.mentalModel,
      nodes: graph.nodes,
      edges: graph.edges,
      journeys: graph.journeys,
      skills,
      workspaceDocPresence
    };
  }
  var LEARN_FLOW_STYLES = `
:root {
  --lw-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --lw-font-ui: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif);
  --lw-font-mono: var(--vscode-editor-font-family, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace);
  --lw-bg: var(--vscode-editor-background, #101217);
  --lw-surface: var(--vscode-sideBar-background, #171a22);
  --lw-canvas-bg: var(--vscode-editor-background, #12141c);
  --lw-canvas-dot: rgba(255, 255, 255, 0.07);
  --lw-surface-glass: color-mix(in srgb, var(--vscode-editorWidget-background, #1a1e28) 92%, transparent);
  --lw-surface-muted: var(--vscode-editorWidget-background, #1f232e);
  --lw-control-track: var(--vscode-editor-background, #0e1015);
  --lw-control-btn-bg: var(--vscode-editorWidget-background, #262c3a);
  --lw-ink: var(--vscode-editor-foreground, #f5f5f7);
  --lw-ink-secondary: var(--vscode-foreground, #c5c9d6);
  --lw-ink-muted: var(--vscode-descriptionForeground, #9399ab);
  --lw-border: var(--vscode-widget-border, rgba(255, 255, 255, 0.12));
  --lw-border-strong: var(--vscode-panel-border, rgba(255, 255, 255, 0.22));
  --lw-focus-ring: var(--vscode-focusBorder, #52a9ff);
  --lw-accent: #52a9ff;
  --lw-accent-hover: #70b8ff;
  --lw-accent-soft: rgba(82, 169, 255, 0.18);
  --lw-accent-ring: rgba(82, 169, 255, 0.42);
  --lw-helper: #f7be59;
  --lw-helper-stroke: #f0b443;
  --lw-helper-soft: rgba(245, 185, 81, 0.15);
  --lw-helper-border: rgba(245, 185, 81, 0.45);
  --lw-detour: #cbb8ff;
  --lw-detour-solid: #6a44e6;
  --lw-detour-stroke: #a588ff;
  --lw-detour-soft: rgba(165, 136, 255, 0.16);
  --lw-detour-border: rgba(165, 136, 255, 0.44);
  --lw-node-bg: var(--vscode-editorWidget-background, #1e222e);
  --lw-node-completed-bg: var(--vscode-sideBar-background, #181c26);
  --lw-node-border: var(--vscode-widget-border, rgba(255, 255, 255, 0.16));
  --lw-node-active-border: var(--lw-accent);
  --lw-edge-main: #6c758a;
  --lw-edge-active: #52a9ff;
  --lw-edge-pill-bg: var(--vscode-editorWidget-background, #222735);
  --lw-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.34), 0 4px 12px rgba(0, 0, 0, 0.26);
  --lw-shadow-lg: 0 24px 56px rgba(0, 0, 0, 0.56);
}

body.vscode-dark {
  --lw-canvas-dot: rgba(255, 255, 255, 0.07);
  --lw-accent: #52a9ff;
  --lw-accent-hover: #70b8ff;
  --lw-accent-soft: rgba(82, 169, 255, 0.18);
  --lw-accent-ring: rgba(82, 169, 255, 0.42);
  --lw-helper: #f7be59;
  --lw-helper-stroke: #f0b443;
  --lw-helper-soft: rgba(245, 185, 81, 0.15);
  --lw-helper-border: rgba(245, 185, 81, 0.45);
  --lw-detour: #cbb8ff;
  --lw-detour-solid: #6a44e6;
  --lw-detour-stroke: #a588ff;
  --lw-detour-soft: rgba(165, 136, 255, 0.16);
  --lw-detour-border: rgba(165, 136, 255, 0.44);
  --lw-edge-main: #6c758a;
  --lw-edge-active: #52a9ff;
}

body.vscode-light {
  --lw-canvas-dot: rgba(15, 23, 42, 0.065);
  --lw-surface-glass: color-mix(in srgb, var(--vscode-editorWidget-background, #ffffff) 92%, transparent);
  --lw-accent: #0071e3;
  --lw-accent-hover: #0062c4;
  --lw-accent-soft: rgba(0, 113, 227, 0.1);
  --lw-accent-ring: rgba(0, 113, 227, 0.28);
  --lw-helper: #a85f08;
  --lw-helper-stroke: #d98a1b;
  --lw-helper-soft: rgba(217, 138, 27, 0.12);
  --lw-helper-border: rgba(217, 138, 27, 0.4);
  --lw-detour: #5d35c4;
  --lw-detour-solid: #653fd6;
  --lw-detour-stroke: #7c5cff;
  --lw-detour-soft: rgba(124, 92, 255, 0.1);
  --lw-detour-border: rgba(124, 92, 255, 0.36);
  --lw-edge-main: #8b94a5;
  --lw-edge-active: #0071e3;
  --lw-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05), 0 4px 12px rgba(0, 0, 0, 0.05);
  --lw-shadow-lg: 0 18px 48px rgba(0, 0, 0, 0.14), 0 2px 8px rgba(0, 0, 0, 0.06);
}

body.vscode-high-contrast,
body.vscode-high-contrast-light {
  --lw-border: var(--vscode-contrastBorder, #6fc3df);
  --lw-border-strong: var(--vscode-contrastBorder, #6fc3df);
  --lw-node-border: var(--vscode-contrastBorder, #6fc3df);
  --lw-focus-ring: var(--vscode-focusBorder, #f38518);
  --lw-node-active-border: var(--vscode-focusBorder, #f38518);
  --lw-surface-glass: var(--vscode-editorWidget-background, #000000);
}
body.vscode-high-contrast-light {
  --lw-surface-glass: var(--vscode-editorWidget-background, #ffffff);
  --lw-accent: #00529b;
  --lw-accent-hover: #003f7a;
  --lw-edge-active: #00529b;
}
body.vscode-high-contrast-light .lw-fork-tag {
  color: #5b21b6;
}
body.vscode-high-contrast .md-svg-doc-bg,
body.vscode-high-contrast-light .md-svg-doc-bg,
body.vscode-high-contrast .md-doc-pill,
body.vscode-high-contrast-light .md-doc-pill,
body.vscode-high-contrast .md-doc-count,
body.vscode-high-contrast-light .md-doc-count,
body.vscode-high-contrast .md-cam-pill,
body.vscode-high-contrast-light .md-cam-pill,
body.vscode-high-contrast .md-canvas-stepper,
body.vscode-high-contrast-light .md-canvas-stepper,
body.vscode-high-contrast .md-docs-canvas-toggle,
body.vscode-high-contrast-light .md-docs-canvas-toggle,
body.vscode-high-contrast .md-docs-popover,
body.vscode-high-contrast-light .md-docs-popover {
  border-color: var(--lw-border);
  stroke: var(--lw-border);
}
body.vscode-high-contrast .md-doc-pill,
body.vscode-high-contrast-light .md-doc-pill,
body.vscode-high-contrast .md-doc-count,
body.vscode-high-contrast-light .md-doc-count {
  background: transparent;
  color: var(--lw-ink);
}
body.vscode-high-contrast .md-doc-count,
body.vscode-high-contrast-light .md-doc-count {
  border: 1px solid var(--lw-border);
}
body.vscode-high-contrast .md-doc-pill.missing,
body.vscode-high-contrast-light .md-doc-pill.missing,
body.vscode-high-contrast .md-svg-doc-node.is-missing .md-svg-doc-bg,
body.vscode-high-contrast-light .md-svg-doc-node.is-missing .md-svg-doc-bg {
  opacity: 1;
}

html:has(body.ns-guide-body),
body.ns-guide-body {
  margin: 0;
  padding: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--lw-bg);
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
}

body.ns-guide-body > .ns-header {
  flex: 0 0 auto;
}

body.ns-guide-body button:focus-visible,
body.ns-guide-body [tabindex]:focus-visible {
  outline: 2px solid var(--lw-focus-ring);
  outline-offset: 2px;
}

.ns-header {
  height: 48px;
  padding: 0 14px;
  background: var(--lw-surface);
  border-bottom: 1px solid var(--lw-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
  container-type: inline-size;
}
.ns-title-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}
.ns-title {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: var(--lw-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ns-meta {
  font-size: 12px;
  color: var(--lw-ink-muted);
  white-space: nowrap;
  flex-shrink: 0;
}
@container (max-width: 640px) {
  .ns-meta { display: none; }
}

.seg-control {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 9px;
  background: var(--lw-control-track);
  border: 1px solid var(--lw-border);
  flex-shrink: 0;
}
.seg-btn {
  padding: 4px 12px;
  border-radius: 6px;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 550;
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: background 0.16s var(--lw-ease), color 0.16s var(--lw-ease);
}
.seg-btn:hover { color: var(--lw-ink); background: transparent; }
.seg-btn.active {
  background: var(--lw-control-btn-bg);
  color: var(--lw-ink);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
}

.ns-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.ns-actions .btn {
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 550;
  background: var(--lw-control-btn-bg);
  color: var(--lw-ink);
  border: 1px solid var(--lw-border);
  white-space: nowrap;
}
.ns-actions .btn:hover {
  border-color: var(--lw-border-strong);
  background: var(--lw-surface-muted);
}
.ns-actions .btn.primary {
  background: var(--vscode-button-background, #0066b8);
  border-color: transparent;
  color: var(--vscode-button-foreground, #ffffff);
}
.ns-actions .btn.primary:hover {
  background: var(--vscode-button-hoverBackground, #005a9e);
  color: var(--vscode-button-foreground, #ffffff);
}

body.ns-guide-body > main.ns-stage,
.ns-stage {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
body.ns-guide-body > main.ns-stage > .ns-panel:not(.hidden),
.ns-panel:not(.hidden) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
#ns-panel-skills:not(.hidden) {
  overflow-y: auto;
}
body.ns-guide-body > main.ns-stage > .ns-panel.hidden,
.ns-panel.hidden {
  display: none;
}
.ns-panel-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 16px 22px 32px;
}

.learn-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.learn-stale-wrap {
  padding: 10px 18px 0;
  background: var(--lw-bg);
}

/* Compact 2-Column Task Picker */
.task-picker {
  flex: 1;
  overflow-y: auto;
  padding: 28px 28px 40px;
  background: var(--lw-bg);
}
.task-picker-inner { max-width: 820px; margin: 0 auto; }
.tp-head { margin-bottom: 20px; }
.tp-head h2 {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--lw-ink);
}
.tp-head p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--lw-ink-secondary);
  max-width: 660px;
}
.tp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 14px;
}
.tp-card {
  text-align: left;
  padding: 17px 19px;
  border-radius: 16px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  box-shadow: var(--lw-shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 9px;
  color: var(--lw-ink);
  transition: transform 220ms var(--lw-ease), box-shadow 220ms var(--lw-ease), border-color 180ms ease;
}
.tp-card:hover {
  transform: translateY(-2px);
  border-color: var(--lw-accent-ring);
  background: var(--lw-surface);
  box-shadow: var(--lw-shadow-lg);
}
.tp-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--lw-ink-muted);
}
.tp-cat {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
  font-size: 11px;
  font-weight: 600;
}
.tp-title {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: var(--lw-ink);
  line-height: 1.28;
}
.tp-quote {
  font-size: 12.5px;
  line-height: 1.44;
  color: var(--lw-ink-secondary);
  background: var(--lw-surface-muted);
  border-radius: 10px;
  padding: 8px 11px;
  font-style: italic;
}
.tp-tagline {
  font-size: 12.5px;
  color: var(--lw-ink-muted);
  line-height: 1.45;
  margin-top: auto;
}
.tp-foot {
  padding-top: 2px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--lw-accent);
  font-weight: 600;
}
.tp-router-note {
  margin-top: 16px;
  padding: 11px 14px;
  border-radius: 12px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--lw-ink-secondary);
}
.tp-router-note code {
  font-family: var(--lw-font-mono);
  color: var(--lw-accent);
  font-weight: 600;
}

/* Split Editorial Learn View */
.learn-split {
  flex: 1;
  min-height: 0;
  display: flex;
}
.coach-pane {
  width: 368px;
  min-width: 300px;
  max-width: 44%;
  min-height: 0;
  background: var(--lw-surface);
  border-right: 1px solid var(--lw-border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  flex-shrink: 0;
}
.coach-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.coach-body > * {
  flex-shrink: 0;
}

.md-coach-top-back {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  margin-bottom: -2px;
  border: none;
  background: transparent;
  color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
  font-family: var(--lw-font-ui);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}
.md-coach-top-back:hover {
  background: transparent;
  border-color: transparent;
  text-decoration: underline;
}

.lw-step-header-meta { display: flex; flex-direction: column; gap: 8px; }
.lw-step-meta-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.lw-step-indicator {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--lw-accent);
  white-space: nowrap;
}
.lw-step-indicator.is-detour { color: var(--lw-detour); }
.lw-scenario-mini {
  font-size: 12px;
  color: var(--lw-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 215px;
}
.lw-progress-track { display: flex; gap: 4px; height: 4px; }
.lw-progress-seg {
  flex: 1;
  border-radius: 999px;
  background: var(--lw-surface-muted);
  transition: background 220ms ease;
}
.lw-progress-seg.is-done { background: var(--lw-accent-ring); }
.lw-progress-seg.is-active { background: var(--lw-accent); }

.lw-detour-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--lw-detour-soft);
  border: 1px solid var(--lw-detour-border);
}
.lw-detour-banner-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--lw-detour);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lw-return-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--lw-detour-border);
  background: var(--lw-control-btn-bg);
  color: var(--lw-detour);
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
}
.lw-return-btn:hover {
  background: var(--lw-detour-solid);
  color: #ffffff;
  border-color: transparent;
}

.lw-skill-heading { display: flex; flex-direction: column; gap: 3px; }
.md-skill-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.lw-skill-cmd {
  margin: 0;
  font-family: var(--lw-font-mono);
  font-size: 19px;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--lw-ink);
  word-break: break-word;
  line-height: 1.2;
}
.md-inspect-head-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid var(--lw-border);
  background: transparent;
  color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
  font-family: var(--lw-font-ui);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  flex: 0 0 auto;
  transition: background 140ms ease, border-color 140ms ease;
}
.md-inspect-head-btn:hover {
  background: rgba(55, 148, 255, 0.1);
  border-color: rgba(55, 148, 255, 0.45);
}
body.vscode-light .md-inspect-head-btn {
  color: #0066b8;
  border-color: rgba(15, 23, 42, 0.14);
}
body.vscode-light .md-inspect-head-btn:hover {
  background: rgba(0, 102, 184, 0.08);
  border-color: rgba(0, 102, 184, 0.35);
}
.lw-skill-role {
  margin: 0;
  font-size: 13px;
  color: var(--lw-ink-secondary);
  font-weight: 500;
}

/* Borderless Example Prompt with subtle left accent bar */
.lw-example-box {
  border: none;
  border-left: 2.5px solid var(--lw-accent);
  border-radius: 0 6px 6px 0;
  background: rgba(55, 148, 255, 0.06);
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
body.vscode-light .lw-example-box {
  background: rgba(0, 102, 184, 0.05);
}
body.vscode-high-contrast .lw-example-box,
body.vscode-high-contrast-light .lw-example-box {
  background: transparent;
}
.lw-section-label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.lw-example-code {
  margin: 0;
  font-family: var(--lw-font-mono);
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--lw-ink);
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
}
.lw-prompt-slash { color: var(--lw-accent); font-weight: 650; }

.lw-coach-section { display: flex; flex-direction: column; gap: 6px; }
.lw-why-text { margin: 0; font-size: 13.5px; line-height: 1.52; color: var(--lw-ink); }

.md-inline-code {
  font-family: var(--lw-font-mono);
  font-size: 0.9em;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--lw-ink);
}
body.vscode-light .md-inline-code {
  background: rgba(15, 23, 42, 0.06);
  color: #1f2328;
}
body.vscode-high-contrast .md-inline-code,
body.vscode-high-contrast-light .md-inline-code {
  background: transparent;
  border: 1px solid var(--lw-border);
}

/* Boxless Tree-Branch Alternative Paths */
.lw-fork-pills {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 14px;
  position: relative;
}
.lw-fork-pills::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 2px;
  bottom: 14px;
  width: 1px;
  background: var(--lw-border);
}
body.vscode-light .lw-fork-pills::before {
  background: rgba(15, 23, 42, 0.16);
}
.lw-fork-pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  text-align: left;
  padding: 5px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--lw-ink);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.lw-fork-pill::before {
  content: '';
  position: absolute;
  left: -10px;
  top: 50%;
  width: 9px;
  height: 1px;
  background: var(--lw-border);
}
body.vscode-light .lw-fork-pill::before {
  background: rgba(15, 23, 42, 0.16);
}
.lw-fork-pill:hover {
  background: rgba(177, 128, 215, 0.1);
}
.lw-fork-pill.active {
  background: rgba(177, 128, 215, 0.18);
  color: var(--lw-ink);
}
body.vscode-light .lw-fork-pill {
  color: #1f2328;
}
body.vscode-light .lw-fork-pill:hover {
  background: rgba(124, 58, 237, 0.07);
}
body.vscode-light .lw-fork-pill.active {
  background: rgba(124, 58, 237, 0.12);
  color: #1f2328;
}
.lw-fork-tag {
  flex: 0 0 auto;
  min-width: 44px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--vscode-charts-purple, #c586c0);
  background: transparent;
  padding: 0;
}
body.vscode-light .lw-fork-tag {
  color: #7c3aed;
}

/* Always-Open Editorial How It Works / When to Use */
.lw-editorial-details {
  border-top: 1px solid var(--lw-border);
  padding-top: 14px;
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.lw-detail-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.lw-detail-list {
  margin: 0;
  padding-left: 16px;
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--lw-ink-secondary);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
body.vscode-light .lw-detail-list {
  color: #374151;
}

/* Progressive Animated SVG Stage */
.learn-canvas-wrap {
  flex: 1;
  min-width: 0;
  min-height: 0;
  height: 100%;
  position: relative;
  overflow: hidden;
  cursor: grab;
  background-color: var(--lw-canvas-bg);
  background-image:
    radial-gradient(circle at 22% 18%, var(--lw-accent-soft), transparent 46%),
    radial-gradient(circle at 80% 82%, var(--lw-helper-soft), transparent 44%),
    radial-gradient(var(--lw-canvas-dot) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 24px 24px;
}
.learn-canvas-wrap.panning { cursor: grabbing; }
svg.flow-svg { width: 100%; height: 100%; display: block; user-select: none; touch-action: none; }

@keyframes lwDrawStroke { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes lwDrawDetour { from { opacity: 0; stroke-dashoffset: 44; } to { opacity: 1; stroke-dashoffset: 0; } }
@keyframes lwNodeEnter { from { opacity: 0; transform: translateY(10px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes lwPopIn { from { opacity: 0; transform: translateY(6px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }

.lw-svg-node { cursor: pointer; outline: none; }
.lw-svg-node-inner { opacity: 1; transform: none; }
.lw-svg-node.is-entering .lw-svg-node-inner { animation: lwNodeEnter 380ms var(--lw-ease) both; }
.lw-svg-node:hover .lw-card-bg { stroke: var(--lw-accent); }
.lw-svg-node.is-helper:hover .lw-card-bg { stroke: var(--lw-helper-stroke); }
.lw-svg-node.is-detour:hover .lw-card-bg { stroke: var(--lw-detour-stroke); }

.lw-node-halo { fill: none; stroke: var(--lw-accent); stroke-width: 5; opacity: 0.16; pointer-events: none; }
.lw-card-bg { fill: var(--lw-node-bg); stroke: var(--lw-node-border); stroke-width: 1.25; }
.lw-svg-node.is-completed .lw-card-bg { fill: var(--lw-node-completed-bg); }
.lw-svg-node.is-active .lw-card-bg { stroke: var(--lw-node-active-border); stroke-width: 2; }
.lw-svg-node.is-helper .lw-card-bg { fill: var(--lw-node-bg); stroke: var(--lw-helper-border); stroke-width: 1.5; }
.lw-svg-node.is-detour .lw-card-bg { fill: var(--lw-node-bg); stroke: var(--lw-detour-stroke); stroke-width: 1.9; }
.lw-svg-node[data-lw-skill-status="disabled"] .lw-card-bg { opacity: 0.72; }
.lw-svg-node[data-lw-skill-status="conflict"] .lw-card-bg { stroke: var(--vscode-errorForeground, #f14c4c); }

.lw-step-badge { fill: var(--lw-surface-muted); }
.lw-svg-node.is-active .lw-step-badge { fill: var(--lw-accent); }
.lw-svg-node.is-completed .lw-step-badge { fill: var(--lw-accent-soft); }
.lw-badge-text { font-size: 9.5px; font-weight: 700; fill: var(--lw-ink-muted); font-family: var(--lw-font-ui); }
.lw-svg-node.is-active .lw-badge-text { fill: #ffffff; }
.lw-svg-node.is-completed .lw-badge-text { fill: var(--lw-accent); }
.lw-title-text { font-family: var(--lw-font-mono); font-weight: 650; fill: var(--lw-ink); }
.lw-role-text { font-family: var(--lw-font-ui); font-size: 11px; font-weight: 450; fill: var(--lw-ink-muted); }
.lw-helper-kicker { font-family: var(--lw-font-ui); font-size: 10px; font-weight: 650; fill: var(--lw-helper); }
.lw-detour-kicker { font-family: var(--lw-font-ui); font-size: 10px; font-weight: 650; fill: var(--lw-detour); }

.lw-edge-main { fill: none; stroke: var(--lw-edge-main); stroke-width: 2; stroke-linecap: round; }
.lw-edge-main.is-recent { stroke: var(--lw-edge-active); stroke-width: 2.4; }
.lw-edge-helper { fill: none; stroke: var(--lw-helper-stroke); stroke-width: 2.1; stroke-linecap: round; opacity: 0.92; }
.lw-edge-detour { fill: none; stroke: var(--lw-detour-stroke); stroke-width: 2.2; stroke-dasharray: 6 5; stroke-linecap: round; }
.lw-is-drawing { stroke-dasharray: 1; stroke-dashoffset: 0; animation: lwDrawStroke 480ms var(--lw-ease) both; }
.lw-is-drawing-detour { animation: lwDrawDetour 460ms var(--lw-ease) both; }
.lw-edge-label-bg { fill: var(--lw-edge-pill-bg); stroke: var(--lw-border); stroke-width: 1; }
.lw-edge-label-text { font-family: var(--lw-font-ui); font-size: 9.5px; font-weight: 550; fill: var(--lw-ink-secondary); }

/* Mini Clickable .md SVG Doc Nodes */
.md-svg-doc-node { cursor: pointer; }
.md-svg-doc-bg {
  fill: var(--lw-node-bg);
  stroke: var(--lw-border);
  stroke-width: 1.1;
}
body.vscode-light .md-svg-doc-bg {
  fill: #ffffff;
  stroke: rgba(15, 23, 42, 0.16);
}
.md-svg-doc-node.is-write .md-svg-doc-bg {
  fill: rgba(55, 148, 255, 0.11);
  stroke: rgba(55, 148, 255, 0.48);
}
body.vscode-light .md-svg-doc-node.is-write .md-svg-doc-bg {
  fill: rgba(0, 102, 184, 0.06);
  stroke: rgba(0, 102, 184, 0.36);
}
.md-svg-doc-node.is-missing .md-svg-doc-bg {
  stroke-dasharray: 3 2;
  opacity: 0.78;
}
.md-svg-doc-node:hover .md-svg-doc-bg {
  stroke: var(--lw-accent);
  stroke-width: 1.45;
}
.md-svg-doc-stem {
  fill: none;
  stroke: var(--lw-border);
  stroke-width: 1.15;
}
body.vscode-light .md-svg-doc-stem {
  stroke: rgba(15, 23, 42, 0.2);
}
.md-svg-doc-stem.is-write {
  stroke: rgba(55, 148, 255, 0.46);
}
.md-svg-doc-stem.is-muted {
  opacity: 0.55;
}
.md-svg-doc-icon {
  fill: none;
  stroke: var(--lw-ink-muted);
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.md-svg-doc-node.is-write .md-svg-doc-icon {
  stroke: var(--lw-accent);
}
body.vscode-light .md-svg-doc-node.is-write .md-svg-doc-icon {
  stroke: #0066b8;
}
.md-svg-doc-label {
  font-family: var(--lw-font-mono);
  font-size: 9.8px;
  font-weight: 500;
  fill: var(--lw-ink);
}
body.vscode-light .md-svg-doc-label {
  fill: #1f2328;
}
.md-svg-doc-dir {
  font-family: var(--lw-font-ui);
  font-size: 9px;
  font-weight: 700;
  fill: var(--lw-ink-muted);
}
.md-svg-doc-node.is-write .md-svg-doc-dir {
  fill: var(--lw-accent);
}
body.vscode-light .md-svg-doc-node.is-write .md-svg-doc-dir {
  fill: #0066b8;
}
.md-svg-doc-overflow-node { cursor: pointer; }
.md-svg-doc-overflow-bg {
  fill: rgba(255, 255, 255, 0.06);
  stroke: var(--lw-border);
  stroke-width: 1;
}
body.vscode-light .md-svg-doc-overflow-bg {
  fill: rgba(15, 23, 42, 0.05);
  stroke: rgba(15, 23, 42, 0.14);
}
.md-svg-doc-overflow-node:hover .md-svg-doc-overflow-bg {
  stroke: var(--lw-accent);
  fill: rgba(55, 148, 255, 0.14);
}

/* Focus Mode Dimming */
#learn-canvas-wrap.md-focus-mode .lw-svg-node:not(.is-active):not(.is-helper):not(.is-detour) {
  opacity: 0.18;
  transition: opacity 260ms ease;
}
#learn-canvas-wrap.md-focus-mode #lw-edges path:not(.lw-edge-helper):not(.lw-edge-detour) {
  opacity: 0.18;
  transition: opacity 260ms ease;
}
#learn-canvas-wrap.md-focus-mode #lw-edges g {
  opacity: 0.22;
  transition: opacity 260ms ease;
}
#learn-canvas-wrap.md-focus-mode .md-svg-doc-node.is-muted,
#learn-canvas-wrap.md-focus-mode .md-svg-doc-stem.is-muted {
  opacity: 0.12;
  transition: opacity 260ms ease;
}

/* Four Calm HUD Zones */
.lw-hud-top {
  position: absolute;
  top: 14px;
  left: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  pointer-events: none;
  z-index: 6;
}
.lw-cam-controls {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.md-cam-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  gap: 2px;
  border-radius: 999px;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface-glass);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: var(--lw-shadow-sm);
}
body.vscode-light .md-cam-pill {
  background: rgba(255, 255, 255, 0.88);
  border-color: rgba(15, 23, 42, 0.12);
}
.md-cam-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 10px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--lw-ink-muted);
  font-family: var(--lw-font-ui);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease, box-shadow 150ms ease;
}
.md-cam-seg-btn:hover {
  background: transparent;
  color: var(--lw-ink);
}
.md-cam-seg-btn.is-active {
  background: var(--vscode-button-background, #0066b8);
  color: var(--vscode-button-foreground, #ffffff);
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(0, 102, 184, 0.32);
}
.md-cam-seg-btn.is-active:hover {
  background: var(--vscode-button-hoverBackground, #005a9e);
  color: var(--vscode-button-foreground, #ffffff);
}
.md-cam-seg-icon {
  width: 12px;
  height: 12px;
  flex: 0 0 12px;
  stroke: currentColor;
  fill: none;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.md-cam-step-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--lw-ink-muted);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.md-cam-step-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--lw-ink);
}
body.vscode-light .md-cam-step-btn:hover {
  background: rgba(15, 23, 42, 0.07);
  color: #1f2328;
}
.md-cam-step-sep {
  width: 1px;
  height: 12px;
  background: var(--lw-border);
}

/* Top-Left Contextual Legend */
.canvas-legend {
  position: absolute;
  top: 14px;
  left: 16px;
  max-width: calc(100% - 252px);
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--lw-border);
  font-size: 11px;
  color: var(--lw-ink-muted);
  box-shadow: var(--lw-shadow-sm);
  z-index: 6;
}
.leg-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.leg-dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 8px; }
.md-leg-sep {
  width: 1px;
  height: 11px;
  background: var(--lw-border);
  flex: 0 0 1px;
}
.md-leg-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: var(--lw-ink-muted);
  white-space: nowrap;
}
.md-leg-glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
  border: 1px solid var(--lw-border);
  background: var(--lw-node-bg);
  color: var(--lw-ink-muted);
}
body.vscode-light .md-leg-glyph {
  border-color: rgba(15, 23, 42, 0.18);
  background: #ffffff;
  color: #57606a;
}
.md-leg-glyph.is-write {
  border-color: rgba(55, 148, 255, 0.48);
  background: rgba(55, 148, 255, 0.12);
  color: var(--lw-accent);
}
body.vscode-light .md-leg-glyph.is-write {
  border-color: rgba(0, 102, 184, 0.36);
  background: rgba(0, 102, 184, 0.07);
  color: #0066b8;
}
.md-leg-glyph.is-missing {
  border-style: dashed;
  background: transparent;
}

/* Bottom-Center Anchored Stepper Pill */
.md-canvas-stepper {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface-glass);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--lw-shadow-sm);
  z-index: 8;
}
body.vscode-light .md-canvas-stepper {
  background: rgba(255, 255, 255, 0.92);
  border-color: rgba(15, 23, 42, 0.13);
}
.md-stepper-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 13px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
}
.md-stepper-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.08);
}
body.vscode-light .md-stepper-btn:hover:not(:disabled) {
  background: rgba(15, 23, 42, 0.06);
}
.md-stepper-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.md-stepper-btn.primary {
  background: var(--vscode-button-background, #0066b8);
  color: var(--vscode-button-foreground, #ffffff);
  font-weight: 600;
}
.md-stepper-btn.primary:hover:not(:disabled) {
  background: var(--vscode-button-hoverBackground, #005a9e);
  color: var(--vscode-button-foreground, #ffffff);
}
.md-stepper-count {
  padding: 0 8px;
  font-family: var(--lw-font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--lw-ink-muted);
  user-select: none;
}

/* Bottom-Right Docs On/Off Toggle Pill */
.md-docs-canvas-toggle {
  position: absolute;
  right: 16px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  z-index: 6;
  transition: border-color 140ms ease, opacity 140ms ease, background 140ms ease;
}
.md-docs-canvas-toggle[hidden] { display: none; }
body.vscode-light .md-docs-canvas-toggle {
  background: rgba(255, 255, 255, 0.84);
  border-color: rgba(15, 23, 42, 0.14);
  color: #1f2328;
}
.md-docs-canvas-toggle:hover {
  border-color: var(--lw-accent);
}
.md-docs-canvas-toggle.is-off {
  opacity: 0.72;
  color: var(--lw-ink-muted);
}
.md-toggle-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--lw-accent);
}
body.vscode-light .md-toggle-dot {
  background: #0066b8;
}
.md-docs-canvas-toggle.is-off .md-toggle-dot {
  background: transparent;
  border: 1.25px solid var(--lw-ink-muted);
}
.md-toggle-state {
  opacity: 0.68;
}

/* Consistent Frosted-Glass Peek Popovers (Helper, Active Step, +N Docs) */
.helper-popover {
  position: absolute;
  bottom: 58px;
  left: 16px;
  width: 286px;
  padding: 14px 15px;
  border-radius: 14px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid var(--lw-border-strong);
  box-shadow: var(--lw-shadow-lg);
  z-index: 14;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.5px;
  color: var(--lw-ink-secondary);
  animation: lwPopIn 200ms var(--lw-ease);
}
.helper-popover[hidden] { display: none; }

.md-docs-popover {
  position: absolute;
  z-index: 20;
  width: 296px;
  max-width: calc(100% - 32px);
  max-height: calc(100% - 96px);
  overflow-y: auto;
  padding: 13px 14px;
  border-radius: 13px;
  border: 1px solid var(--lw-border-strong);
  background: var(--lw-surface-glass);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--lw-shadow-lg);
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
  display: flex;
  flex-direction: column;
  gap: 9px;
  animation: lwPopIn 200ms var(--lw-ease);
}
.md-docs-popover[hidden] { display: none; }
body.vscode-light .md-docs-popover {
  background: rgba(255, 255, 255, 0.94);
  border-color: rgba(15, 23, 42, 0.14);
  color: #1f2328;
}
.md-docs-pop-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.md-docs-pop-title {
  font-family: var(--lw-font-mono);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--lw-ink);
  word-break: break-word;
}
.md-docs-pop-sub {
  font-size: 11px;
  color: var(--lw-ink-muted);
  margin-top: 2px;
}
.md-docs-pop-close {
  border: none;
  background: transparent;
  color: var(--lw-ink-muted);
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.md-docs-pop-close:hover {
  background: var(--lw-surface-muted);
  color: var(--lw-ink);
}

.lw-pop-kicker {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  color: var(--lw-helper);
  margin-bottom: 2px;
}
.lw-pop-kicker.is-active-step {
  color: var(--lw-accent);
}
.lw-pop-title {
  font-family: var(--lw-font-mono);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--lw-ink);
  margin-top: 2px;
  word-break: break-word;
}
.lw-pop-role { font-size: 12px; color: var(--lw-ink-secondary); font-weight: 500; }
.lw-pop-summary { margin: 0; font-size: 12px; line-height: 1.5; color: var(--lw-ink-secondary); }
.lw-pop-close {
  border: 0;
  background: transparent;
  color: var(--lw-ink-muted);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}
.lw-pop-close:hover { background: var(--lw-surface-muted); color: var(--lw-ink); }
.lw-pop-link {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--lw-accent-ring);
  background: rgba(55, 148, 255, 0.08);
  color: var(--lw-accent);
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;
}
.lw-pop-link:hover { background: var(--lw-accent-soft); border-color: var(--lw-accent); }

/* Clickable Doc Pills inside Peek Popovers */
.md-docs-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.md-docs-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.md-docs-dir {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
  flex: 0 0 auto;
}
.md-docs-row > .md-docs-dir {
  gap: 4px;
  min-width: 58px;
  padding-top: 3px;
  font-size: 10px;
  letter-spacing: 0.05em;
}
.md-docs-dir-glyph { font-size: 11px; line-height: 1; }
.md-docs-dir.writes .md-docs-dir-glyph {
  color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
}
.md-docs-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}
.md-doc-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 6px;
  font-family: var(--lw-font-mono);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.35;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface);
  color: var(--lw-ink);
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, transform 140ms ease;
}
.md-doc-pill:hover {
  border-color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
  background: var(--lw-surface-muted);
  transform: translateY(-0.5px);
}
.md-doc-pill.writes {
  border-color: var(--lw-accent-ring, rgba(82, 169, 255, 0.42));
  background: rgba(55, 148, 255, 0.08);
}
body.vscode-light .md-doc-pill.writes {
  border-color: rgba(0, 102, 184, 0.32);
  background: rgba(0, 102, 184, 0.06);
}
.md-doc-pill.missing {
  border-style: dashed;
  opacity: 0.58;
  background: transparent;
  cursor: default;
}
.md-doc-pill.missing:hover {
  opacity: 0.58;
  transform: none;
}
.md-doc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: 0 0 6px;
}
.md-doc-dot.present {
  background: var(--sk-ok, var(--vscode-testing-iconPassed, #4ec9b0));
}
.md-doc-dot.missing {
  background: transparent;
  border: 1.25px solid var(--lw-ink-muted);
}
.md-doc-count {
  font-family: var(--lw-font-ui);
  font-size: 10px;
  font-weight: 600;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: var(--lw-ink-secondary);
}
body.vscode-light .md-doc-count {
  background: rgba(15, 23, 42, 0.08);
  color: #374151;
}
.md-doc-missing-tag {
  font-family: var(--lw-font-ui);
  font-size: 10px;
  color: var(--lw-ink-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

@media (max-width: 760px) {
  .learn-split { flex-direction: column; overflow: hidden; }
  .coach-pane {
    width: 100%;
    max-width: none;
    min-width: 0;
    max-height: 44%;
    overflow-y: auto;
    border-right: none;
    border-bottom: 1px solid var(--lw-border);
    flex-shrink: 0;
  }
  .learn-canvas-wrap { min-height: 280px; flex: 1 1 auto; }
  .tp-grid { grid-template-columns: 1fr; }
}
`;
  function renderLearnFlowSection(graphResult) {
    const setupCmd = `/skillbase-setup ${graphResult.namespace}`;
    const graph = graphResult.graph;
    if (graph === null || graph.journeys.length === 0) {
      return `<div class="ns-panel-scroll">
      <div class="banner banner-warn">
        <span>No Learning Journeys stored for <strong>${escapeHtml(graphResult.namespace)}</strong> yet. Run <code>${escapeHtml(setupCmd)}</code> in your harness to generate guided walkthroughs and the interactive Skill Graph.</span>
        <button class="primary" data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
      </div>
      <p style="color:var(--lw-ink-muted);font-size:12.5px;margin-top:12px;">Switch to the <strong>${graph !== null ? "Graph" : "Skills"}</strong> segment to explore this Namespace now.</p>
    </div>`;
    }
    const staleBanner = graphResult.status === "stale" ? `<div class="learn-stale-wrap"><div class="banner banner-warn" style="margin-top:0;">
          <span><strong>Stale skill graph:</strong> Skills in <code>${escapeHtml(graphResult.namespace)}</code> changed since this graph was generated.</span>
          <button data-copy="${escapeHtml(setupCmd)}">Copy Refresh Command</button>
        </div></div>` : "";
    const routerSkill = graph.mentalModel.routerSkill;
    const initialTaskPicker = `<div class="task-picker"><div class="task-picker-inner">
    <div class="tp-head">
      <h2>Choose a workflow to walk through</h2>
      <p>${escapeHtml(graph.mentalModel.headline)} \u2014 ${escapeHtml(graph.mentalModel.summary)}</p>
    </div>
    <div class="tp-grid">
      ${graph.journeys.map((j) => {
      const formattedTitle = formatArrows(j.title);
      const stepLabel = `${j.steps.length} ${j.steps.length === 1 ? "step" : "steps"}`;
      return `<button class="tp-card" data-pick-journey="${escapeHtml(j.id)}">
            <div class="tp-card-top"><span class="tp-cat">${escapeHtml(j.category)}</span><span>${escapeHtml(stepLabel)}</span></div>
            <div class="tp-title">${escapeHtml(formattedTitle)}</div>
            <div class="tp-quote">\u201C${escapeHtml(j.userPrompt)}\u201D</div>
            <div class="tp-tagline">${escapeHtml(j.tagline)}</div>
            <div class="tp-foot"><span>Start flow \u2192</span></div>
          </button>`;
    }).join("")}
    </div>
    ${routerSkill !== null ? `<div class="tp-router-note">
            <span>Not sure which workflow fits your task? Start with <code>/${escapeHtml(routerSkill)}</code> in your harness.</span>
          </div>` : ""}
  </div></div>`;
    return `${staleBanner}<div id="learn-root" class="learn-wrap">${initialTaskPicker}</div>`;
  }
  function renderLearnFlowScript(graphResult, nonce, workspaceDocPresence = {}) {
    const payload = buildLearnFlowPayload(graphResult, workspaceDocPresence);
    if (payload === null || payload.journeys.length === 0) {
      return "";
    }
    const jsonLiteral = serializeSafeInlineJson(payload);
    const metricsLiteral = serializeSafeInlineJson(LEARN_LAYOUT_METRICS);
    return `<script nonce="${escapeHtml(nonce)}">
(function () {
  const data = ${jsonLiteral};
  const LW = ${metricsLiteral};
  const root = document.getElementById('learn-root');
  if (!root) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const vscodeApi = globalThis.__skillbaseVsCodeApi || (typeof acquireVsCodeApi === 'function' ? (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi()) : null);

  function readPersisted() {
    if (!vscodeApi || typeof vscodeApi.getState !== 'function') return {};
    const raw = vscodeApi.getState();
    return raw && typeof raw === 'object' ? raw : {};
  }

  function writePersisted(patch) {
    if (!vscodeApi || typeof vscodeApi.setState !== 'function') return;
    const prev = readPersisted();
    vscodeApi.setState(Object.assign({}, prev, { namespace: data.namespace }, patch));
  }

  const saved = readPersisted();
  const sameNs = !saved.namespace || saved.namespace === data.namespace;
  const restoredJourney = sameNs && typeof saved.journeyId === 'string' && data.journeys.some((j) => j.id === saved.journeyId)
    ? saved.journeyId
    : null;
  const activeJourneyObj = restoredJourney ? data.journeys.find((j) => j.id === restoredJourney) : null;
  const maxIdx = activeJourneyObj ? Math.max(0, activeJourneyObj.steps.length - 1) : 0;
  const restoredStep = sameNs && typeof saved.stepIndex === 'number'
    ? Math.max(0, Math.min(saved.stepIndex, maxIdx))
    : 0;
  const restoredMaxRevealed = sameNs && typeof saved.maxRevealed === 'number'
    ? Math.max(restoredStep, Math.min(saved.maxRevealed, maxIdx))
    : restoredStep;
  const restoredStepObj = activeJourneyObj ? (activeJourneyObj.steps[restoredStep] || null) : null;
  const validNodeIds = new Set(data.nodes.map((n) => n.id));
  let restoredDetour = null;
  if (
    sameNs &&
    restoredStepObj &&
    saved.activeDetour &&
    typeof saved.activeDetour === 'object' &&
    typeof saved.activeDetour.target === 'string' &&
    validNodeIds.has(saved.activeDetour.target)
  ) {
    const targetId = saved.activeDetour.target;
    const matchingForkEdge = data.edges.find(
      (e) =>
        (e.from === restoredStepObj.node && e.to === targetId && (e.kind === 'detour' || e.kind === 'alternative-to')) ||
        (e.to === restoredStepObj.node && e.from === targetId && e.kind === 'alternative-to'),
    );
    if (matchingForkEdge) {
      restoredDetour = {
        target: targetId,
        label: String(saved.activeDetour.label || matchingForkEdge.label || ''),
        kind: String(matchingForkEdge.kind || saved.activeDetour.kind || 'detour'),
        summary: typeof saved.activeDetour.summary === 'string' ? saved.activeDetour.summary : undefined,
      };
    }
  }
  const restoredHelper =
    sameNs &&
    restoredStepObj &&
    typeof saved.activeHelper === 'string' &&
    validNodeIds.has(saved.activeHelper) &&
    Array.isArray(restoredStepObj.invokes) &&
    restoredStepObj.invokes.includes(saved.activeHelper)
      ? saved.activeHelper
      : null;

  const restoredCameraMode = sameNs && saved.cameraMode === 'focus' ? 'focus' : 'fit';
  const restoredShowCanvasDocs = sameNs && typeof saved.showCanvasDocs === 'boolean' ? saved.showCanvasDocs : true;

  const state = {
    journeyId: restoredJourney,
    stepIndex: restoredStep,
    maxRevealed: restoredMaxRevealed,
    activeDetour: restoredDetour,
    activeHelper: restoredHelper,
    activeStepPopover: null,
    docsPopoverSkill: null,
    cameraMode: restoredCameraMode,
    showCanvasDocs: restoredShowCanvasDocs,
    learnDir: 'none',
    cam: { scale: 1, tx: 0, ty: 0 },
    camInit: false,
    panning: false,
    panMoved: false,
    panDownX: 0,
    panDownY: 0,
    panStartX: 0,
    panStartY: 0,
  };

  let pulseRafs = [];
  let camRaf = null;
  let frameRaf = null;
  let resizeObserver = null;
  let boundNavWrap = null;
  let navAbortController = null;
  let lastLayout = null;
  let lastBounds = { minX: 0, minY: 0, maxX: 400, maxY: 200 };

  function clearTransientOverlays() {
    state.activeDetour = null;
    state.activeHelper = null;
    state.activeStepPopover = null;
    state.docsPopoverSkill = null;
  }

  function persistLearnState() {
    writePersisted({
      journeyId: state.journeyId,
      stepIndex: state.stepIndex,
      maxRevealed: state.maxRevealed,
      activeDetour: state.activeDetour,
      activeHelper: state.activeHelper,
      cameraMode: state.cameraMode,
      showCanvasDocs: state.showCanvasDocs,
    });
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInlineCode(text) {
    return esc(text).replace(/\`([^\`]+)\`/g, '<code class="md-inline-code">$1</code>');
  }

  function lwFormat(text) {
    return text ? String(text).replace(/\\s*->\\s*/g, ' \u2192 ') : '';
  }

  function lwTrunc(text, maxChars) {
    if (!text) return '';
    const codePoints = Array.from(text);
    return codePoints.length <= maxChars
      ? text
      : codePoints.slice(0, maxChars - 1).join('').trimEnd() + '\u2026';
  }

  function lwTitleSize(len) {
    if (len <= 24) return 12;
    if (len <= 30) return 10.7;
    if (len <= 35) return 9.6;
    return 9;
  }

  function compactDocLabel(pattern) {
    const codePoints = Array.from(pattern);
    if (codePoints.length <= 16) return pattern;
    const parts = pattern.split('/');
    if (parts.length >= 2) {
      const tail = parts.slice(-2).join('/');
      if (Array.from(tail).length <= 18) return tail;
    }
    return codePoints.slice(0, 15).join('') + '\u2026';
  }

  function getDocPresence(pattern) {
    const map = data.workspaceDocPresence || {};
    const entry = map[pattern];
    if (entry && typeof entry === 'object') {
      return {
        exists: Boolean(entry.exists),
        matches: Array.isArray(entry.matches) ? entry.matches : [],
      };
    }
    return { exists: false, matches: [] };
  }

  function collectSkillDocItems(skillId) {
    const sk = data.skills[skillId];
    if (!sk) return [];
    const byPattern = new Map();
    const order = [];
    const written = Array.isArray(sk.docsWritten) ? sk.docsWritten : [];
    const read = Array.isArray(sk.docsRead) ? sk.docsRead : [];

    for (const ref of written) {
      if (!ref || typeof ref.path !== 'string') continue;
      const existing = byPattern.get(ref.path);
      if (!existing) {
        byPattern.set(ref.path, {
          pattern: ref.path,
          reads: false,
          writes: true,
          writePurpose: ref.purpose || '',
          readPurpose: '',
        });
        order.push(ref.path);
      } else {
        existing.writes = true;
        if (ref.purpose) existing.writePurpose = ref.purpose;
      }
    }

    for (const ref of read) {
      if (!ref || typeof ref.path !== 'string') continue;
      const existing = byPattern.get(ref.path);
      if (!existing) {
        byPattern.set(ref.path, {
          pattern: ref.path,
          reads: true,
          writes: false,
          writePurpose: '',
          readPurpose: ref.purpose || '',
        });
        order.push(ref.path);
      } else {
        existing.reads = true;
        if (ref.purpose) existing.readPurpose = ref.purpose;
      }
    }

    return order.map((pattern) => {
      const item = byPattern.get(pattern);
      const info = getDocPresence(pattern);
      const direction = item.reads && item.writes ? 'rw' : item.writes ? 'write' : 'read';
      return {
        pattern,
        direction,
        purpose: item.writePurpose || item.readPurpose || '',
        shortLabel: compactDocLabel(pattern),
        exists: info.exists,
        matchCount: info.matches.length,
      };
    });
  }

  function lwFindRole(skillId) {
    const node = data.nodes.find((n) => n.id === skillId);
    if (node && node.role) return node.role;
    const sk = data.skills[skillId];
    return (sk && sk.taskGroup) || '';
  }

  function lwFindEdge(fromId, toId, preferredKind) {
    if (preferredKind) {
      const exact = data.edges.find((e) => e.from === fromId && e.to === toId && e.kind === preferredKind);
      if (exact) return exact;
    }
    return data.edges.find((e) => e.from === fromId && e.to === toId) || null;
  }

  function lwSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function clearPulses() {
    for (const raf of pulseRafs) {
      globalThis.cancelAnimationFrame(raf);
    }
    pulseRafs = [];
  }

  function cancelCameraAnimations() {
    if (camRaf !== null) {
      globalThis.cancelAnimationFrame(camRaf);
      camRaf = null;
    }
    if (frameRaf !== null) {
      globalThis.cancelAnimationFrame(frameRaf);
      frameRaf = null;
    }
  }

  function disconnectResizeObserver() {
    if (resizeObserver !== null) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  }

  function unbindCanvasNavigation() {
    if (navAbortController !== null) {
      navAbortController.abort();
      navAbortController = null;
    }
    boundNavWrap = null;
  }

  function isLearnPanelVisible() {
    const panel = document.getElementById('ns-panel-learn');
    return Boolean(panel && !panel.classList.contains('hidden'));
  }

  function openInspectorForSkill(skillId) {
    if (!vscodeApi || !skillId) return;
    const meta = data.skills[skillId];
    if (meta && meta.scopeId) {
      vscodeApi.postMessage({
        type: 'openSkillInspector',
        scopeId: meta.scopeId,
        skillName: skillId,
      });
    }
  }

  function postOpenWorkspaceDoc(pattern) {
    if (!vscodeApi || !pattern) return;
    const info = getDocPresence(pattern);
    vscodeApi.postMessage({
      type: 'openWorkspaceDoc',
      pattern,
      exists: info.exists,
      matches: info.matches,
    });
  }

  function buildDocPillHtml(pattern, kind) {
    const info = getDocPresence(pattern);
    const present = info.exists;
    const count = info.matches.length;
    const isGlob = pattern.indexOf('*') !== -1;
    const title = present
      ? (isGlob ? 'Open one of ' + count + ' matching files in workspace' : 'Open ' + pattern + ' in VS Code')
      : pattern + ' is not in this workspace yet';
    return (
      '<button type="button" class="md-doc-pill ' + kind + (present ? '' : ' missing') + '" ' +
        'data-open-md-doc="' + esc(pattern) + '" ' +
        'data-doc-present="' + (present ? 'true' : 'false') + '" ' +
        (!present ? 'disabled aria-disabled="true" ' : '') +
        'title="' + esc(title) + '">' +
        '<span class="md-doc-dot ' + (present ? 'present' : 'missing') + '" aria-hidden="true"></span>' +
        '<span>' + esc(pattern) + '</span>' +
        (present && isGlob && count > 0 ? '<span class="md-doc-count">' + count + '</span>' : '') +
        (!present ? '<span class="md-doc-missing-tag">not in repo</span>' : '') +
      '</button>'
    );
  }

  function buildPopoverDocsCardHtml(skillId) {
    const sk = data.skills[skillId];
    if (!sk) return '';
    const reads = Array.isArray(sk.docsRead) ? sk.docsRead : [];
    const writes = Array.isArray(sk.docsWritten) ? sk.docsWritten : [];
    if (reads.length === 0 && writes.length === 0) return '';

    const rows = [];
    if (reads.length > 0) {
      rows.push(
        '<div class="md-docs-row">' +
          '<span class="md-docs-dir reads"><span class="md-docs-dir-glyph" aria-hidden="true">\u2193</span>Reads</span>' +
          '<div class="md-docs-pills">' +
            reads.map((item) => buildDocPillHtml(item.path, 'reads')).join('') +
          '</div>' +
        '</div>',
      );
    }
    if (writes.length > 0) {
      rows.push(
        '<div class="md-docs-row">' +
          '<span class="md-docs-dir writes"><span class="md-docs-dir-glyph" aria-hidden="true">\u270E</span>Writes</span>' +
          '<div class="md-docs-pills">' +
            writes.map((item) => buildDocPillHtml(item.path, 'writes')).join('') +
          '</div>' +
        '</div>',
      );
    }
    return '<div class="md-docs-card">' + rows.join('') + '</div>';
  }

  function computeProgressiveLayout(journey) {
    const total = journey.steps.length;
    if (total === 0) {
      return {
        mainNodes: [],
        helperNodes: [],
        detourNode: null,
        docNodes: [],
        docStats: { totalDocs: 0, hasRead: false, hasWrite: false, hasRw: false, hasMissing: false },
        useTiers: false,
        bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
    }
    const clampedStep = Math.max(0, Math.min(state.stepIndex, total - 1));
    const visibleCount = Math.min(Math.max(state.maxRevealed, clampedStep) + 1, total);
    const useTiers = total >= LW.TIER_THRESHOLD;
    const colsPerRow = LW.COLS_PER_ROW;
    const totalRows = useTiers ? Math.ceil(total / colsPerRow) : 1;

    const mainNodes = [];
    for (let i = 0; i < visibleCount; i++) {
      const st = journey.steps[i];
      let cx, cy, row = 0, col = i, dir = 1;
      if (!useTiers) {
        cx = i * LW.STEP_DX;
        cy = LW.WAVE_SINGLE[i % LW.WAVE_SINGLE.length];
      } else {
        row = Math.floor(i / colsPerRow);
        const colInRow = i % colsPerRow;
        dir = row % 2 === 0 ? 1 : -1;
        col = dir === 1 ? colInRow : colsPerRow - 1 - colInRow;
        cx = col * LW.STEP_DX;
        const baseRowY = (row - (totalRows - 1) / 2) * LW.ROW_DY;
        cy = baseRowY + LW.WAVE_TIER[colInRow % LW.WAVE_TIER.length];
      }
      mainNodes.push({
        index: i,
        row,
        col,
        dir,
        step: st,
        cx,
        cy,
        w: LW.MAIN_W,
        h: LW.MAIN_H,
        status: i === clampedStep ? 'active' : i < clampedStep ? 'completed' : 'future',
      });
    }

    const activeNode = mainNodes[clampedStep] || mainNodes[0];
    const helperNodes = [];
    const invokes = (activeNode && activeNode.step && activeNode.step.invokes) || [];
    if (activeNode && invokes.length > 0 && !state.activeDetour) {
      const startX = activeNode.cx - ((invokes.length - 1) * LW.HELPER_DX) / 2;
      invokes.forEach((id, idx) => {
        helperNodes.push({
          id,
          parentSkillId: activeNode.step.node,
          cx: startX + idx * LW.HELPER_DX,
          cy: activeNode.cy + LW.HELPER_DY,
          w: LW.HELPER_W,
          h: LW.HELPER_H,
        });
      });
    }

    let detourNode = null;
    if (activeNode && state.activeDetour) {
      const onRightFlank = useTiers && activeNode.dir === -1 && activeNode.col === colsPerRow - 1;
      const detourDx = onRightFlank ? LW.DETOUR_DX_LEFT : LW.DETOUR_DX_RIGHT;
      detourNode = {
        target: state.activeDetour.target,
        label: state.activeDetour.label,
        kind: state.activeDetour.kind,
        cx: activeNode.cx + detourDx,
        cy: activeNode.cy + LW.DETOUR_DY,
        w: LW.DETOUR_W,
        h: LW.DETOUR_H,
      };
    }

    const docNodes = [];
    const docStats = { totalDocs: 0, hasRead: false, hasWrite: false, hasRw: false, hasMissing: false };
    const hasHelpers = helperNodes.length > 0;

    for (const m of mainNodes) {
      const items = collectSkillDocItems(m.step.node);
      if (items.length === 0) continue;
      docStats.totalDocs += items.length;

      const isActiveStep = m.status === 'active';
      const placedAbove = isActiveStep && hasHelpers;
      const expandAll = isActiveStep && state.cameraMode === 'focus';
      const maxVisible = expandAll ? items.length : LW.DOC_FIT_MAX_VISIBLE;
      const shown = items.slice(0, maxVisible);
      const overflowCount = items.length - shown.length;

      for (const it of shown) {
        if (it.direction === 'read') docStats.hasRead = true;
        else if (it.direction === 'write') docStats.hasWrite = true;
        else if (it.direction === 'rw') docStats.hasRw = true;
        if (!it.exists) docStats.hasMissing = true;
      }

      const chips = shown.map((it) => {
        const label = expandAll && it.pattern.length <= 24 ? it.pattern : it.shortLabel;
        const w = Math.max(82, Math.min(expandAll ? 196 : 154, 38 + label.length * 6.4));
        return { kind: 'doc', label, w, item: it };
      });
      if (overflowCount > 0) {
        chips.push({ kind: 'overflow', label: items.length + ' docs', w: LW.DOC_OVERFLOW_W, item: null });
      }

      const chipRows = [];
      if (expandAll && chips.length > LW.DOC_FOCUS_MAX_PER_ROW) {
        const rowCount = Math.ceil(chips.length / LW.DOC_FOCUS_MAX_PER_ROW);
        const perRow = Math.ceil(chips.length / rowCount);
        for (let r = 0; r < chips.length; r += perRow) {
          chipRows.push(chips.slice(r, r + perRow));
        }
      } else {
        chipRows.push(chips);
      }

      chipRows.forEach((rowChips, rowIdx) => {
        const totalW = rowChips.reduce((acc, c) => acc + c.w, 0) + LW.DOC_GAP * (rowChips.length - 1);
        let cursorX = m.cx - totalW / 2;
        const offsetFromCard = LW.DOC_OFFSET_Y + rowIdx * LW.DOC_ROW_PITCH;
        const chipCy = placedAbove
          ? m.cy - m.h / 2 - offsetFromCard - LW.DOC_PILL_H / 2
          : m.cy + m.h / 2 + offsetFromCard + LW.DOC_PILL_H / 2;

        for (const chip of rowChips) {
          const chipCx = cursorX + chip.w / 2;
          docNodes.push({
            kind: chip.kind,
            skillId: m.step.node,
            stepIndex: m.index,
            parentCx: m.cx,
            parentCy: m.cy,
            parentH: m.h,
            isActiveStep,
            placedAbove,
            row: rowIdx,
            label: chip.label,
            totalDocCount: items.length,
            item: chip.item,
            cx: chipCx,
            cy: chipCy,
            w: chip.w,
            h: LW.DOC_PILL_H,
          });
          cursorX += chip.w + LW.DOC_GAP;
        }
      });
    }

    const activeDocBoxes = state.showCanvasDocs ? docNodes : [];
    const all = mainNodes.concat(helperNodes, detourNode ? [detourNode] : [], activeDocBoxes);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of all) {
      minX = Math.min(minX, b.cx - b.w / 2);
      maxX = Math.max(maxX, b.cx + b.w / 2);
      minY = Math.min(minY, b.cy - b.h / 2);
      maxY = Math.max(maxY, b.cy + b.h / 2);
    }
    if (useTiers && mainNodes.length >= 4) maxX += LW.TURNAROUND_PAD_X;
    return { mainNodes, helperNodes, detourNode, docNodes, docStats, useTiers, bounds: { minX, minY, maxX, maxY } };
  }

  function lwMainConnectorSpec(a, b) {
    if (a.row === b.row) {
      const goingRight = b.cx >= a.cx;
      const x1 = goingRight ? a.cx + a.w / 2 : a.cx - a.w / 2;
      const y1 = a.cy;
      const x2 = goingRight ? b.cx - b.w / 2 - 5 : b.cx + b.w / 2 + 5;
      const y2 = b.cy;
      const span = Math.abs(x2 - x1) * 0.45;
      return {
        d: 'M ' + x1 + ' ' + y1 + ' C ' + (goingRight ? x1 + span : x1 - span) + ' ' + y1 + ', ' + (goingRight ? x2 - span : x2 + span) + ' ' + y2 + ', ' + x2 + ' ' + y2,
        labelX: (x1 + x2) / 2,
        labelY: (y1 + y2) / 2 - 17,
      };
    }
    const rightSide = a.dir === 1;
    const xEdge = rightSide ? a.cx + a.w / 2 : a.cx - a.w / 2;
    const xEnd = rightSide ? b.cx + b.w / 2 + 5 : b.cx - b.w / 2 - 5;
    const ctrlX = xEdge + (rightSide ? 72 : -72);
    return {
      d: 'M ' + xEdge + ' ' + a.cy + ' C ' + ctrlX + ' ' + a.cy + ', ' + ctrlX + ' ' + b.cy + ', ' + xEnd + ' ' + b.cy,
      labelX: xEdge + (rightSide ? 56 : -56),
      labelY: (a.cy + b.cy) / 2,
    };
  }

  function launchPulse(pulseLayer, pathEl, durationMs, options) {
    let len = 0;
    try { len = pathEl.getTotalLength(); } catch { return; }
    if (!len || !Number.isFinite(len)) return;
    const opts = options || {};
    const glow = opts.detour ? 'url(#lwDetourGlow)' : opts.helper ? 'url(#lwHelperGlow)' : 'url(#lwPulseGlow)';
    const core = opts.detour ? '#8b6eff' : opts.helper ? '#e59a24' : '#0071e3';
    const grp = lwSvgEl('g', { 'pointer-events': 'none', opacity: '0' });
    grp.append(
      lwSvgEl('circle', { r: opts.helper ? 9.5 : 13, fill: glow }),
      lwSvgEl('circle', { r: opts.helper ? 3 : 4.2, fill: core }),
    );
    pulseLayer.append(grp);
    const delayMs = opts.delay || 0;
    let startTs = null;
    const step = (now) => {
      if (startTs === null) startTs = now + delayMs;
      if (now < startTs) {
        pulseRafs.push(globalThis.requestAnimationFrame(step));
        return;
      }
      const raw = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - raw, 3);
      const pt = pathEl.getPointAtLength(eased * len);
      grp.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ', ' + pt.y.toFixed(1) + ')');
      const fade = raw > 0.78 ? 1 - (raw - 0.78) / 0.22 : 1;
      grp.setAttribute('opacity', fade.toFixed(2));
      if (raw < 1) {
        pulseRafs.push(globalThis.requestAnimationFrame(step));
      } else {
        grp.remove();
      }
    };
    pulseRafs.push(globalThis.requestAnimationFrame(step));
  }

  function applyCamTransform() {
    const vp = document.getElementById('learn-vp');
    if (vp) {
      vp.setAttribute(
        'transform',
        'translate(' + state.cam.tx.toFixed(2) + ', ' + state.cam.ty.toFixed(2) + ') scale(' + state.cam.scale.toFixed(4) + ')',
      );
    }
  }

  function animateCameraTo(target, animate, durationMs) {
    if (camRaf !== null) {
      globalThis.cancelAnimationFrame(camRaf);
      camRaf = null;
    }
    if (!animate || !state.camInit) {
      state.cam = { scale: target.scale, tx: target.tx, ty: target.ty };
      state.camInit = true;
      applyCamTransform();
      return;
    }
    const start = { scale: state.cam.scale, tx: state.cam.tx, ty: state.cam.ty };
    const dur = durationMs || 460;
    let t0 = null;
    const tick = (now) => {
      if (t0 === null) t0 = now;
      const raw = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - raw, 3);
      state.cam.tx = start.tx + (target.tx - start.tx) * eased;
      state.cam.ty = start.ty + (target.ty - start.ty) * eased;
      state.cam.scale = start.scale + (target.scale - start.scale) * eased;
      applyCamTransform();
      if (raw < 1) {
        camRaf = globalThis.requestAnimationFrame(tick);
      } else {
        camRaf = null;
      }
    };
    camRaf = globalThis.requestAnimationFrame(tick);
  }

  function fitLearnCamera(bounds, animate) {
    const wrap = document.getElementById('learn-canvas-wrap');
    const vp = document.getElementById('learn-vp');
    if (!wrap || !vp) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const padX = 52, padTop = 64, padBottom = 64;
    const worldW = Math.max(240, bounds.maxX - bounds.minX);
    const worldH = Math.max(130, bounds.maxY - bounds.minY);
    const usableW = Math.max(180, rect.width - padX * 2);
    const usableH = Math.max(160, rect.height - padTop - padBottom);
    const s = Math.max(0.5, Math.min(1.06, Math.min(usableW / worldW, usableH / worldH)));
    const tx = rect.width / 2 - ((bounds.minX + bounds.maxX) / 2) * s;
    const ty = padTop + usableH / 2 - ((bounds.minY + bounds.maxY) / 2) * s;
    animateCameraTo({ scale: s, tx, ty }, animate, 500);
  }

  function focusActiveStepCamera(layout, animate) {
    const wrap = document.getElementById('learn-canvas-wrap');
    const vp = document.getElementById('learn-vp');
    if (!wrap || !vp || !layout || layout.mainNodes.length === 0) return;
    const activeNode = layout.mainNodes[state.stepIndex] || layout.mainNodes[0];
    if (!activeNode) return;

    const rect = wrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    let minX = activeNode.cx - 170;
    let maxX = activeNode.cx + 170;
    let minY = activeNode.cy - 92;
    let maxY = activeNode.cy + 92;

    for (const h of layout.helperNodes) {
      minX = Math.min(minX, h.cx - h.w / 2 - 14);
      maxX = Math.max(maxX, h.cx + h.w / 2 + 14);
      maxY = Math.max(maxY, h.cy + h.h / 2 + 20);
    }
    if (layout.detourNode) {
      const dn = layout.detourNode;
      minX = Math.min(minX, dn.cx - dn.w / 2 - 14);
      maxX = Math.max(maxX, dn.cx + dn.w / 2 + 14);
      minY = Math.min(minY, dn.cy - dn.h / 2 - 18);
    }
    if (state.showCanvasDocs) {
      for (const d of layout.docNodes) {
        if (!d.isActiveStep) continue;
        minX = Math.min(minX, d.cx - d.w / 2 - 14);
        maxX = Math.max(maxX, d.cx + d.w / 2 + 14);
        minY = Math.min(minY, d.cy - d.h / 2 - 16);
        maxY = Math.max(maxY, d.cy + d.h / 2 + 16);
      }
    }

    const padX = 48, padTop = 64, padBottom = 64;
    const availW = Math.max(120, rect.width - padX * 2);
    const availH = Math.max(120, rect.height - padTop - padBottom);
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const scale = Math.max(0.5, Math.min(1.12, Math.min(availW / bw, availH / bh)));
    const tx = rect.width / 2 - ((minX + maxX) / 2) * scale;
    const ty = padTop + availH / 2 - ((minY + maxY) / 2) * scale;
    animateCameraTo({ scale, tx, ty }, animate, 360);
  }

  function applyCurrentCameraFraming(animate) {
    if (!lastLayout) return;
    if (state.cameraMode === 'focus') {
      focusActiveStepCamera(lastLayout, animate);
    } else {
      fitLearnCamera(lastBounds, animate);
    }
  }

  function positionCanvasPopover(pop, anchorEl) {
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!wrap || !pop) return;
    const wrapRect = wrap.getBoundingClientRect();
    const popW = pop.offsetWidth > 0 ? pop.offsetWidth : 296;
    const measuredH = pop.offsetHeight > 0 ? pop.offsetHeight : 220;
    const maxAllowedH = Math.max(120, wrapRect.height - 96);
    const popH = Math.min(measuredH, maxAllowedH);
    let left = Math.max(16, (wrapRect.width - popW) / 2);
    let top = Math.max(58, wrapRect.height - popH - 64);

    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
      const ar = anchorEl.getBoundingClientRect();
      if (ar.width > 0 && ar.width < wrapRect.width) {
        left = Math.max(16, Math.min(wrapRect.width - popW - 16, ar.left - wrapRect.left + ar.width / 2 - popW / 2));
        const belowY = ar.bottom - wrapRect.top + 12;
        const aboveY = ar.top - wrapRect.top - popH - 12;
        top = belowY + popH < wrapRect.height - 56 ? belowY : Math.max(58, aboveY);
      }
    }
    const maxTop = Math.max(58, wrapRect.height - popH - 56);
    top = Math.max(58, Math.min(top, maxTop));
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function renderHelperPopover() {
    const pop = document.getElementById('helper-popover');
    if (!pop) return;
    if (!state.activeHelper) {
      pop.setAttribute('hidden', '');
      return;
    }
    const sk = data.skills[state.activeHelper];
    const role = lwFindRole(state.activeHelper);
    pop.removeAttribute('hidden');
    pop.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
        '<div>' +
          '<div class="lw-pop-kicker">Runtime helper</div>' +
          '<div class="lw-pop-title">/' + esc(state.activeHelper) + '</div>' +
          (role ? '<div class="lw-pop-role">' + esc(lwFormat(role)) + '</div>' : '') +
        '</div>' +
        '<button type="button" class="lw-pop-close" data-close-helper="1" aria-label="Close popover">\xD7</button>' +
      '</div>' +
      '<p class="lw-pop-summary">' + formatInlineCode((sk && sk.summary) || 'Helper skill invoked under the hood.') + '</p>' +
      '<button type="button" class="lw-pop-link" data-learn-open-skill="' + esc(state.activeHelper) + '">Open in Skill Inspector \u2197</button>';
  }

  function renderCanvasPopover(anchorEl) {
    const pop = document.getElementById('canvas-popover');
    if (!pop) return;

    if (state.activeStepPopover) {
      const skillId = state.activeStepPopover;
      const sk = data.skills[skillId];
      const role = lwFindRole(skillId);
      const docsHtml = buildPopoverDocsCardHtml(skillId);
      pop.removeAttribute('hidden');
      pop.innerHTML =
        '<div class="md-docs-pop-head">' +
          '<div>' +
            '<div class="lw-pop-kicker is-active-step">Active step</div>' +
            '<div class="md-docs-pop-title">/' + esc(skillId) + '</div>' +
            (role ? '<div class="md-docs-pop-sub">' + esc(lwFormat(role)) + '</div>' : '') +
          '</div>' +
          '<button type="button" class="md-docs-pop-close" data-close-canvas-popover="1" aria-label="Close popover">\xD7</button>' +
        '</div>' +
        '<p class="lw-pop-summary">' + formatInlineCode((sk && sk.summary) || 'No explanation stored yet.') + '</p>' +
        docsHtml +
        '<button type="button" class="lw-pop-link" data-learn-open-skill="' + esc(skillId) + '">Open in Skill Inspector \u2197</button>';
      positionCanvasPopover(pop, anchorEl);
      return;
    }

    if (state.docsPopoverSkill) {
      const skillId = state.docsPopoverSkill;
      const docsHtml = buildPopoverDocsCardHtml(skillId);
      if (!docsHtml) {
        state.docsPopoverSkill = null;
        pop.setAttribute('hidden', '');
        return;
      }
      pop.removeAttribute('hidden');
      pop.innerHTML =
        '<div class="md-docs-pop-head">' +
          '<div>' +
            '<div class="md-docs-pop-title">/' + esc(skillId) + '</div>' +
            '<div class="md-docs-pop-sub">All workspace Markdown docs \xB7 click to open</div>' +
          '</div>' +
          '<button type="button" class="md-docs-pop-close" data-close-canvas-popover="1" aria-label="Close popover">\xD7</button>' +
        '</div>' +
        docsHtml;
      positionCanvasPopover(pop, anchorEl);
      return;
    }

    pop.setAttribute('hidden', '');
  }

  function closeAllPopovers(persistIfHelperChanged) {
    const hadHelper = Boolean(state.activeHelper);
    const hadAny = hadHelper || Boolean(state.activeStepPopover) || Boolean(state.docsPopoverSkill);
    state.activeHelper = null;
    state.activeStepPopover = null;
    state.docsPopoverSkill = null;
    if (hadHelper && persistIfHelperChanged) {
      persistLearnState();
    }
    if (hadAny) {
      renderHelperPopover();
      renderCanvasPopover(null);
      root.querySelectorAll('[data-peek-helper]').forEach((el) => {
        el.classList.remove('active');
      });
    }
    return hadAny;
  }

  function renderDocLayer(layout) {
    const docsLayer = document.getElementById('lw-docs');
    if (!docsLayer) return;
    docsLayer.innerHTML = '';
    if (!state.showCanvasDocs || !layout || layout.docNodes.length === 0) return;

    for (const d of layout.docNodes) {
      const chipLeftX = d.cx - d.w / 2;
      const chipTopY = d.cy - d.h / 2;
      const isWrite = d.kind === 'doc' && d.item && (d.item.direction === 'write' || d.item.direction === 'rw');

      if (d.row === 0) {
        const anchorY = d.placedAbove ? d.parentCy - d.parentH / 2 : d.parentCy + d.parentH / 2;
        const stemTargetY = d.placedAbove ? chipTopY + d.h : chipTopY;
        const midY = (anchorY + stemTargetY) / 2;
        const stemD = 'M ' + d.parentCx + ' ' + anchorY + ' C ' + d.parentCx + ' ' + midY + ', ' + d.cx + ' ' + midY + ', ' + d.cx + ' ' + stemTargetY;
        docsLayer.append(
          lwSvgEl('path', {
            class: 'md-svg-doc-stem' + (isWrite ? ' is-write' : '') + (!d.isActiveStep ? ' is-muted' : ''),
            d: stemD,
          }),
        );
      }

      if (d.kind === 'overflow') {
        const og = lwSvgEl('g', {
          class: 'md-svg-doc-node md-svg-doc-overflow-node' + (!d.isActiveStep ? ' is-muted' : ' is-active-doc'),
          transform: 'translate(' + chipLeftX + ', ' + chipTopY + ')',
          'data-open-docs-popover': d.skillId,
          'data-doc-step': d.stepIndex,
          'data-doc-placed': d.placedAbove ? 'above' : 'below',
        });
        const titleEl = lwSvgEl('title');
        titleEl.textContent = 'Click to view all ' + d.totalDocCount + ' Markdown docs for /' + d.skillId;
        og.append(titleEl);
        og.append(lwSvgEl('rect', { class: 'md-svg-doc-overflow-bg', x: 0, y: 0, width: d.w, height: d.h, rx: 6 }));
        const ot = lwSvgEl('text', { class: 'md-svg-doc-dir', x: d.w / 2, y: 14.2, 'text-anchor': 'middle' });
        ot.textContent = d.label;
        og.append(ot);
        docsLayer.append(og);
      } else {
        const it = d.item;
        const dg = lwSvgEl('g', {
          class:
            'md-svg-doc-node' +
            (isWrite ? ' is-write' : '') +
            (!it.exists ? ' is-missing' : '') +
            (!d.isActiveStep ? ' is-muted' : ' is-active-doc'),
          transform: 'translate(' + chipLeftX + ', ' + chipTopY + ')',
          'data-open-md-doc': it.pattern,
          'data-doc-present': it.exists ? 'true' : 'false',
          'data-doc-step': d.stepIndex,
          'data-doc-placed': d.placedAbove ? 'above' : 'below',
        });
        const modeLabel = it.direction === 'rw' ? 'Reads & writes' : it.direction === 'write' ? 'Writes' : 'Reads';
        const dt = lwSvgEl('title');
        dt.textContent =
          modeLabel +
          ' ' +
          it.pattern +
          (it.purpose ? ' \u2014 ' + it.purpose : '') +
          (it.exists ? ' (click to open)' : ' (not in workspace yet)');
        dg.append(dt);
        dg.append(lwSvgEl('rect', { class: 'md-svg-doc-bg', x: 0, y: 0, width: d.w, height: d.h, rx: 6.5 }));

        const iconG = lwSvgEl('g', { transform: 'translate(7, 5.2)' });
        iconG.append(lwSvgEl('path', { class: 'md-svg-doc-icon', d: 'M1.5 0.5 H6.5 L9.5 3.5 V11 H1.5 Z' }));
        iconG.append(lwSvgEl('path', { class: 'md-svg-doc-icon', d: 'M6.5 0.5 V3.5 H9.5' }));
        dg.append(iconG);

        const dirSym = it.direction === 'rw' ? '\u21C4' : it.direction === 'write' ? '\u270E' : '\u2193';
        const dirText = lwSvgEl('text', { class: 'md-svg-doc-dir', x: 20, y: 14.3 });
        dirText.textContent = dirSym;
        dg.append(dirText);

        const lblText = lwSvgEl('text', { class: 'md-svg-doc-label', x: 29.5, y: 14.2 });
        lblText.textContent = d.label;
        dg.append(lblText);

        docsLayer.append(dg);
      }
    }
  }

  function renderLegendAndDocsToggle(layout) {
    const legend = document.getElementById('learn-legend');
    const toggleBtn = document.getElementById('learn-docs-toggle');
    const stats = (layout && layout.docStats) || {
      totalDocs: 0,
      hasRead: false,
      hasWrite: false,
      hasRw: false,
      hasMissing: false,
    };

    if (legend) {
      const hasHelpers = Boolean(layout && layout.helperNodes.length > 0 && !state.activeDetour);
      const parts = [
        '<span class="leg-item"><span class="leg-dot" style="background:var(--lw-accent)"></span>Active step</span>',
      ];
      if (hasHelpers) {
        parts.push('<span class="leg-item"><span class="leg-dot" style="background:var(--lw-helper-stroke)"></span>Invoked helper</span>');
      }
      if (state.activeDetour) {
        parts.push('<span class="leg-item"><span class="leg-dot" style="background:var(--lw-detour-stroke)"></span>Detour branch</span>');
      }
      if (state.showCanvasDocs && stats.totalDocs > 0) {
        parts.push('<span class="md-leg-sep" aria-hidden="true"></span>');
        if (stats.hasRead) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph">\u2193</span>Reads</span>');
        }
        if (stats.hasWrite) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph is-write">\u270E</span>Writes</span>');
        }
        if (stats.hasRw) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph is-write">\u21C4</span>Reads &amp; writes</span>');
        }
        if (stats.hasMissing) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph is-missing">\u25CC</span>Not in repo</span>');
        }
      }
      legend.innerHTML = parts.join('');
    }

    if (toggleBtn) {
      if (stats.totalDocs === 0) {
        toggleBtn.setAttribute('hidden', '');
      } else {
        toggleBtn.removeAttribute('hidden');
        toggleBtn.classList.toggle('is-off', !state.showCanvasDocs);
        toggleBtn.setAttribute('aria-pressed', state.showCanvasDocs ? 'true' : 'false');
        toggleBtn.setAttribute(
          'title',
          state.showCanvasDocs ? 'Hide Markdown doc nodes on canvas' : 'Show Markdown doc nodes on canvas',
        );
        toggleBtn.innerHTML =
          '<span class="md-toggle-dot" aria-hidden="true"></span>' +
          '<span>Docs</span>' +
          '<span class="md-toggle-state">' + (state.showCanvasDocs ? 'On' : 'Off') + '</span>';
      }
    }
  }

  function syncCameraModeButtons() {
    const wrap = document.getElementById('learn-canvas-wrap');
    if (wrap) {
      wrap.classList.toggle('md-focus-mode', state.cameraMode === 'focus');
    }
    const focusBtn = root.querySelector('[data-learn-cam-mode="focus"]');
    const fitBtn = root.querySelector('[data-learn-cam-mode="fit"]');
    if (focusBtn) {
      focusBtn.classList.toggle('is-active', state.cameraMode === 'focus');
      focusBtn.setAttribute('aria-pressed', state.cameraMode === 'focus' ? 'true' : 'false');
    }
    if (fitBtn) {
      fitBtn.classList.toggle('is-active', state.cameraMode === 'fit');
      fitBtn.setAttribute('aria-pressed', state.cameraMode === 'fit' ? 'true' : 'false');
    }
  }

  function bindCanvasNavigation() {
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!wrap) {
      unbindCanvasNavigation();
      disconnectResizeObserver();
      return;
    }
    if (boundNavWrap === wrap) {
      return;
    }
    unbindCanvasNavigation();
    boundNavWrap = wrap;
    const ac = typeof globalThis.AbortController === 'function' ? new globalThis.AbortController() : null;
    navAbortController = ac;
    const wheelOpts = ac ? { passive: false, signal: ac.signal } : { passive: false };
    const mouseOpts = ac ? { signal: ac.signal } : undefined;

    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      cancelCameraAnimations();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const rect = wrap.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const nextScale = Math.max(0.4, Math.min(1.8, state.cam.scale * factor));
      state.cam.tx = mx - (mx - state.cam.tx) * (nextScale / state.cam.scale);
      state.cam.ty = my - (my - state.cam.ty) * (nextScale / state.cam.scale);
      state.cam.scale = nextScale;
      applyCamTransform();
    }, wheelOpts);

    wrap.addEventListener('mousedown', (e) => {
      state.panMoved = false;
      const t = e.target;
      if (
        t &&
        typeof t.closest === 'function' &&
        (t.closest('.lw-svg-node') ||
          t.closest('[data-open-md-doc]') ||
          t.closest('[data-open-docs-popover]') ||
          t.closest('.lw-hud-top') ||
          t.closest('.md-canvas-stepper') ||
          t.closest('.md-docs-canvas-toggle') ||
          t.closest('.helper-popover') ||
          t.closest('.md-docs-popover') ||
          t.closest('.canvas-legend'))
      ) {
        return;
      }
      cancelCameraAnimations();
      state.panning = true;
      state.panDownX = e.clientX;
      state.panDownY = e.clientY;
      state.panStartX = e.clientX - state.cam.tx;
      state.panStartY = e.clientY - state.cam.ty;
      wrap.classList.add('panning');
    }, mouseOpts);

    disconnectResizeObserver();
    if (typeof globalThis.ResizeObserver === 'function') {
      resizeObserver = new globalThis.ResizeObserver(() => {
        if (state.journeyId && isLearnPanelVisible()) {
          applyCurrentCameraFraming(false);
        }
      });
      resizeObserver.observe(wrap);
    }
  }

  function renderConstellation(journey, animateOverride) {
    const svg = document.getElementById('learn-svg');
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!svg || !wrap) return;

    clearPulses();
    cancelCameraAnimations();
    const layout = computeProgressiveLayout(journey);
    lastLayout = layout;
    lastBounds = layout.bounds;
    const dir = state.learnDir || 'none';
    state.learnDir = 'none';

    svg.innerHTML =
      '<defs>' +
        '<filter id="lwCardShadow" x="-16%" y="-20%" width="132%" height="150%">' +
          '<feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#0f172a" flood-opacity="0.09" />' +
        '</filter>' +
        '<filter id="lwActiveShadow" x="-20%" y="-24%" width="140%" height="160%">' +
          '<feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#0071e3" flood-opacity="0.18" />' +
        '</filter>' +
        '<radialGradient id="lwPulseGlow">' +
          '<stop offset="0%" stop-color="#52a9ff" stop-opacity="0.95" />' +
          '<stop offset="50%" stop-color="#0071e3" stop-opacity="0.38" />' +
          '<stop offset="100%" stop-color="#0071e3" stop-opacity="0" />' +
        '</radialGradient>' +
        '<radialGradient id="lwHelperGlow">' +
          '<stop offset="0%" stop-color="#f7be59" stop-opacity="0.95" />' +
          '<stop offset="55%" stop-color="#d98a1b" stop-opacity="0.38" />' +
          '<stop offset="100%" stop-color="#d98a1b" stop-opacity="0" />' +
        '</radialGradient>' +
        '<radialGradient id="lwDetourGlow">' +
          '<stop offset="0%" stop-color="#cbb8ff" stop-opacity="0.95" />' +
          '<stop offset="55%" stop-color="#7c5cff" stop-opacity="0.38" />' +
          '<stop offset="100%" stop-color="#7c5cff" stop-opacity="0" />' +
        '</radialGradient>' +
        '<marker id="lwArrowMain" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">' +
          '<path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="context-stroke" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />' +
        '</marker>' +
      '</defs>' +
      '<g id="learn-vp"><g id="lw-edges"></g><g id="lw-docs" class="md-svg-doc-layer"></g><g id="lw-pulses"></g><g id="lw-nodes"></g></g>';

    const edgesLayer = svg.querySelector('#lw-edges');
    const pulseLayer = svg.querySelector('#lw-pulses');
    const nodesLayer = svg.querySelector('#lw-nodes');

    for (let i = 0; i < layout.mainNodes.length - 1; i++) {
      const a = layout.mainNodes[i];
      const b = layout.mainNodes[i + 1];
      const spec = lwMainConnectorSpec(a, b);
      const isRecent = i === state.stepIndex - 1;
      const animateMain = dir === 'forward' && isRecent;
      const path = lwSvgEl('path', {
        d: spec.d,
        pathLength: '1',
        class: 'lw-edge-main' + (isRecent ? ' is-recent' : '') + (animateMain ? ' lw-is-drawing' : ''),
        'marker-end': 'url(#lwArrowMain)',
      });
      edgesLayer.append(path);

      const edgeInfo = lwFindEdge(a.step.node, b.step.node);
      if (edgeInfo && edgeInfo.label) {
        const labelStr = lwTrunc(lwFormat(edgeInfo.label), 22);
        const pillW = Math.min(126, Math.max(56, labelStr.length * 5.3 + 14));
        const pillG = lwSvgEl('g');
        pillG.append(
          lwSvgEl('rect', {
            class: 'lw-edge-label-bg',
            x: spec.labelX - pillW / 2,
            y: spec.labelY - 9.5,
            width: pillW,
            height: 19,
            rx: 9.5,
          }),
        );
        const txt = lwSvgEl('text', {
          class: 'lw-edge-label-text',
          x: spec.labelX,
          y: spec.labelY + 3.2,
          'text-anchor': 'middle',
        });
        txt.textContent = labelStr;
        pillG.append(txt);
        edgesLayer.append(pillG);
      }
      if (animateMain) launchPulse(pulseLayer, path, 500, {});
    }

    const activeMain = layout.mainNodes[state.stepIndex];
    if (activeMain && layout.helperNodes.length > 0) {
      const animateHelpers = dir !== 'none';
      layout.helperNodes.forEach((h, idx) => {
        const x1 = activeMain.cx;
        const y1 = activeMain.cy + activeMain.h / 2;
        const x2 = h.cx;
        const y2 = h.cy - h.h / 2 - 2;
        const midY = y1 + (y2 - y1) * 0.54;
        const d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
        const path = lwSvgEl('path', {
          d,
          pathLength: '1',
          class: 'lw-edge-helper' + (animateHelpers ? ' lw-is-drawing' : ''),
        });
        if (animateHelpers && idx > 0) path.style.animationDelay = idx * 40 + 'ms';
        edgesLayer.append(path);
        if (animateHelpers) launchPulse(pulseLayer, path, 440, { helper: true, delay: idx * 40 });
      });
    }

    if (activeMain && layout.detourNode) {
      const dn = layout.detourNode;
      const x1 = activeMain.cx;
      const y1 = activeMain.cy - activeMain.h / 2;
      const x2 = dn.cx;
      const y2 = dn.cy + dn.h / 2 + 2;
      const midY = y1 + (y2 - y1) * 0.5;
      const d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
      const path = lwSvgEl('path', {
        d,
        class: 'lw-edge-detour' + (dir === 'detour' ? ' lw-is-drawing-detour' : ''),
      });
      edgesLayer.append(path);
      if (dir === 'detour') launchPulse(pulseLayer, path, 460, { detour: true });
    }

    renderDocLayer(layout);

    for (const m of layout.mainNodes) {
      const entering = (dir === 'forward' && m.index === state.stepIndex) || (dir === 'start' && m.index === 0);
      const g = lwSvgEl('g', {
        class: 'lw-svg-node is-' + m.status + (entering ? ' is-entering' : ''),
        transform: 'translate(' + m.cx + ', ' + m.cy + ')',
        'data-jump-step': m.index,
        'data-step-skill': m.step.node,
        'data-lw-skill-status': (data.skills[m.step.node] && data.skills[m.step.node].status) || 'enabled',
      });
      const inner = lwSvgEl('g', { class: 'lw-svg-node-inner' });
      const x = -m.w / 2;
      const y = -m.h / 2;

      if (m.status === 'active') {
        inner.append(lwSvgEl('rect', { class: 'lw-node-halo', x: x - 3, y: y - 3, width: m.w + 6, height: m.h + 6, rx: 17 }));
      }
      inner.append(
        lwSvgEl('rect', {
          class: 'lw-card-bg',
          x,
          y,
          width: m.w,
          height: m.h,
          rx: 14,
          filter: m.status === 'active' ? 'url(#lwActiveShadow)' : 'url(#lwCardShadow)',
        }),
      );

      const badgeW = m.status === 'completed' ? 58 : 48;
      inner.append(lwSvgEl('rect', { class: 'lw-step-badge', x: x + 12, y: y + 10, width: badgeW, height: 18, rx: 9 }));
      const badgeTxt = lwSvgEl('text', { class: 'lw-badge-text', x: x + 12 + badgeW / 2, y: y + 22.5, 'text-anchor': 'middle' });
      badgeTxt.textContent = m.status === 'completed' ? '\u2713 STEP ' + (m.index + 1) : 'STEP ' + (m.index + 1);
      inner.append(badgeTxt);

      const cmdLabel = '/' + m.step.node;
      const titleEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 12, y: y + 45, 'font-size': lwTitleSize(cmdLabel.length) });
      titleEl.textContent = lwTrunc(cmdLabel, 35);
      inner.append(titleEl);

      const roleEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 12, y: y + 60 });
      roleEl.textContent = lwTrunc(lwFormat(lwFindRole(m.step.node)), 31);
      inner.append(roleEl);

      g.append(inner);
      nodesLayer.append(g);
    }

    if (activeMain) {
      layout.helperNodes.forEach((h, idx) => {
        const edge = lwFindEdge(h.parentSkillId, h.id, 'invokes');
        const kicker = edge && edge.label ? lwFormat(edge.label) : 'runtime helper';
        const entering = dir !== 'none';
        const g = lwSvgEl('g', {
          class: 'lw-svg-node is-helper' + (entering ? ' is-entering' : ''),
          transform: 'translate(' + h.cx + ', ' + h.cy + ')',
          'data-peek-helper': h.id,
          'data-lw-skill-status': (data.skills[h.id] && data.skills[h.id].status) || 'enabled',
        });
        const inner = lwSvgEl('g', { class: 'lw-svg-node-inner' });
        if (entering) inner.style.animationDelay = 40 + idx * 45 + 'ms';
        const x = -h.w / 2;
        const y = -h.h / 2;

        inner.append(lwSvgEl('rect', { class: 'lw-card-bg', x, y, width: h.w, height: h.h, rx: 12, filter: 'url(#lwCardShadow)' }));
        inner.append(lwSvgEl('circle', { cx: x + 15, cy: y + 13.5, r: 3, fill: 'var(--lw-helper-stroke)' }));
        const kickerEl = lwSvgEl('text', { class: 'lw-helper-kicker', x: x + 23, y: y + 17 });
        kickerEl.textContent = lwTrunc(kicker, 30);
        inner.append(kickerEl);

        const cmdLabel = '/' + h.id;
        const titleEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 12, y: y + 34, 'font-size': lwTitleSize(cmdLabel.length) });
        titleEl.textContent = lwTrunc(cmdLabel, 38);
        inner.append(titleEl);

        const roleEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 12, y: y + 48 });
        roleEl.textContent = lwTrunc(lwFormat(lwFindRole(h.id) || 'Runtime helper'), 30);
        inner.append(roleEl);

        g.append(inner);
        nodesLayer.append(g);
      });
    }

    if (layout.detourNode) {
      const dn = layout.detourNode;
      const kindLabel = dn.kind === 'alternative-to' ? 'Alternative' : 'Detour';
      const entering = dir === 'detour';
      const g = lwSvgEl('g', {
        class: 'lw-svg-node is-detour' + (entering ? ' is-entering' : ''),
        transform: 'translate(' + dn.cx + ', ' + dn.cy + ')',
        'data-learn-open-skill': dn.target,
        'data-lw-skill-status': (data.skills[dn.target] && data.skills[dn.target].status) || 'enabled',
      });
      const inner = lwSvgEl('g', { class: 'lw-svg-node-inner' });
      const x = -dn.w / 2;
      const y = -dn.h / 2;

      inner.append(lwSvgEl('rect', { class: 'lw-card-bg', x, y, width: dn.w, height: dn.h, rx: 14, filter: 'url(#lwActiveShadow)' }));
      const kickerEl = lwSvgEl('text', { class: 'lw-detour-kicker', x: x + 13, y: y + 19 });
      kickerEl.textContent = lwTrunc(kindLabel + ' \xB7 ' + lwFormat(dn.label), 33);
      inner.append(kickerEl);

      const cmdLabel = '/' + dn.target;
      const titleEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 13, y: y + 41, 'font-size': lwTitleSize(cmdLabel.length) });
      titleEl.textContent = lwTrunc(cmdLabel, 34);
      inner.append(titleEl);

      const roleEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 13, y: y + 58 });
      roleEl.textContent = lwTrunc(lwFormat(lwFindRole(dn.target) || 'Optional branch'), 32);
      inner.append(roleEl);

      g.append(inner);
      nodesLayer.append(g);
    }

    syncCameraModeButtons();
    renderLegendAndDocsToggle(layout);
    bindCanvasNavigation();

    const shouldAnimate = animateOverride !== undefined ? animateOverride : (state.camInit && dir !== 'start');
    frameRaf = globalThis.requestAnimationFrame(() => {
      frameRaf = null;
      applyCurrentCameraFraming(shouldAnimate);
    });
  }

  function renderTaskPicker() {
    unbindCanvasNavigation();
    disconnectResizeObserver();
    clearPulses();
    cancelCameraAnimations();
    const routerSkill = data.mentalModel.routerSkill;
    root.innerHTML =
      '<div class="task-picker"><div class="task-picker-inner">' +
        '<div class="tp-head">' +
          '<h2>Choose a workflow to walk through</h2>' +
          '<p>' + esc(data.mentalModel.headline) + ' \u2014 ' + esc(data.mentalModel.summary) + '</p>' +
        '</div>' +
        '<div class="tp-grid">' +
          data.journeys.map((j) => {
            const stepLabel = j.steps.length + (j.steps.length === 1 ? ' step' : ' steps');
            return '<button class="tp-card" data-pick-journey="' + esc(j.id) + '">' +
              '<div class="tp-card-top"><span class="tp-cat">' + esc(j.category) + '</span><span>' + esc(stepLabel) + '</span></div>' +
              '<div class="tp-title">' + esc(lwFormat(j.title)) + '</div>' +
              '<div class="tp-quote">\u201C' + esc(j.userPrompt) + '\u201D</div>' +
              '<div class="tp-tagline">' + esc(j.tagline) + '</div>' +
              '<div class="tp-foot"><span>Start flow \u2192</span></div>' +
            '</button>';
          }).join('') +
        '</div>' +
        (routerSkill
          ? '<div class="tp-router-note"><span>Not sure which workflow fits your task? Start with <code>/' + esc(routerSkill) + '</code> in your harness.</span></div>'
          : '') +
      '</div></div>';
  }

  function render() {
    persistLearnState();
    if (!state.journeyId) {
      renderTaskPicker();
      return;
    }

    const journey = data.journeys.find((j) => j.id === state.journeyId) || data.journeys[0];
    const step = journey.steps[state.stepIndex] || journey.steps[0];
    const activeDetour = state.activeDetour;
    const focusSkillId = activeDetour ? activeDetour.target : step.node;
    const sk = data.skills[focusSkillId] || null;
    const focusRole = lwFindRole(focusSkillId) || (activeDetour ? 'Optional branch' : 'Workflow step');
    const forks = data.edges.filter(
      (e) => (e.from === step.node && (e.kind === 'detour' || e.kind === 'alternative-to')) ||
             (e.to === step.node && e.kind === 'alternative-to'),
    );

    const rawPrompt = activeDetour
      ? ((sk && sk.examples && sk.examples[0]) || '/' + focusSkillId)
      : (step.prompt || '/' + step.node);
    const spaceIdx = rawPrompt.indexOf(' ');
    const promptHtml = spaceIdx === -1
      ? '<span class="lw-prompt-slash">' + esc(rawPrompt) + '</span>'
      : '<span class="lw-prompt-slash">' + esc(rawPrompt.slice(0, spaceIdx)) + '</span>' + esc(rawPrompt.slice(spaceIdx));
    const hasExampleArgs = spaceIdx !== -1;

    const detourSummary = activeDetour ? (activeDetour.summary || (sk && sk.summary) || '') : '';
    const detourSentences = detourSummary.match(/[^.!?]+[.!?]+/g);
    const whyCopy = activeDetour
      ? ((detourSentences && detourSentences.slice(0, 2).join(' ')) || detourSummary || 'Optional branch from this step.')
      : step.note;
    const atLast = state.stepIndex >= journey.steps.length - 1;
    const hasHowItWorks = Boolean(sk && sk.howItWorks && sk.howItWorks.length > 0);
    const hasWhenToUse = Boolean(sk && sk.whenToUse && sk.whenToUse.length > 0);

    root.innerHTML =
      '<div class="learn-split">' +
        '<aside class="coach-pane">' +
          '<div class="coach-body">' +
            '<button type="button" class="md-coach-top-back" data-back-tasks="1">\u2190 All workflows</button>' +

            '<div class="lw-step-header-meta">' +
              '<div class="lw-step-meta-row">' +
                '<span class="lw-step-indicator ' + (activeDetour ? 'is-detour' : '') + '">' +
                  esc(activeDetour ? (activeDetour.kind === 'alternative-to' ? 'Alternative' : 'Detour') + ' \xB7 Step ' + (state.stepIndex + 1) : 'Step ' + (state.stepIndex + 1) + ' of ' + journey.steps.length) +
                '</span>' +
                '<span class="lw-scenario-mini" title="' + esc(lwFormat(journey.title)) + '">' + esc(lwFormat(journey.title)) + '</span>' +
              '</div>' +
              '<div class="lw-progress-track" aria-hidden="true">' +
                journey.steps.map((_, idx) =>
                  '<div class="lw-progress-seg ' + (idx < state.stepIndex ? 'is-done' : idx === state.stepIndex ? 'is-active' : '') + '"></div>',
                ).join('') +
              '</div>' +
            '</div>' +

            (activeDetour
              ? '<div class="lw-detour-banner">' +
                  '<span class="lw-detour-banner-label">' + esc(lwFormat(activeDetour.label)) + '</span>' +
                  '<button type="button" class="lw-return-btn" data-clear-detour="1">\u2190 Return to flow</button>' +
                '</div>'
              : '') +

            '<div class="lw-skill-heading">' +
              '<div class="md-skill-head-row">' +
                '<h2 class="lw-skill-cmd">/' + esc(focusSkillId) + '</h2>' +
                '<button type="button" class="md-inspect-head-btn" data-learn-open-skill="' + esc(focusSkillId) + '" title="Open /' + esc(focusSkillId) + ' in Skill Inspector">Inspect \u2197</button>' +
              '</div>' +
              '<p class="lw-skill-role">' + esc(lwFormat(focusRole)) + '</p>' +
            '</div>' +

            (hasExampleArgs
              ? '<div class="lw-example-box">' +
                  '<span class="lw-section-label">Example prompt</span>' +
                  '<p class="lw-example-code">' + promptHtml + '</p>' +
                '</div>'
              : '') +

            '<div class="lw-coach-section">' +
              '<span class="lw-section-label">Why this step runs now</span>' +
              '<p class="lw-why-text">' + formatInlineCode(whyCopy) + '</p>' +
            '</div>' +

            (() => {
              const visibleForks = activeDetour
                ? forks.filter((edge) => {
                    const target = edge.from === step.node ? edge.to : edge.from;
                    return target !== activeDetour.target;
                  })
                : forks;
              return visibleForks.length > 0
                ? '<div class="lw-coach-section">' +
                    '<span class="lw-section-label">Alternative Paths</span>' +
                    '<div class="lw-fork-pills">' +
                      visibleForks.map((edge) => {
                        const target = edge.from === step.node ? edge.to : edge.from;
                        const kindTag = edge.kind === 'alternative-to' ? 'ALT' : 'DETOUR';
                        const cleanLbl = edge.kind === 'detour' ? edge.label.replace(/^detour\\s+to\\s+/i, '') : edge.label;
                        return '<button type="button" class="lw-fork-pill" data-pick-detour="' + esc(target) + '" data-detour-label="' + esc(edge.label) + '" data-detour-kind="' + esc(edge.kind) + '">' +
                          '<span class="lw-fork-tag">' + kindTag + '</span>' +
                          '<span>' + esc(lwFormat(cleanLbl)) + ' \u2192 /' + esc(target) + '</span>' +
                        '</button>';
                      }).join('') +
                    '</div>' +
                  '</div>'
                : '';
            })() +

            (hasHowItWorks || hasWhenToUse
              ? '<div class="lw-editorial-details">' +
                  (hasHowItWorks
                    ? '<div class="lw-detail-group"><span class="lw-section-label">How It Works</span><ol class="lw-detail-list">' + sk.howItWorks.map((h) => '<li>' + formatInlineCode(h) + '</li>').join('') + '</ol></div>'
                    : '') +
                  (hasWhenToUse
                    ? '<div class="lw-detail-group"><span class="lw-section-label">When to Use</span><ul class="lw-detail-list">' + sk.whenToUse.map((w) => '<li>' + formatInlineCode(w) + '</li>').join('') + '</ul></div>'
                    : '') +
                '</div>'
              : '') +
          '</div>' +
        '</aside>' +

        '<div id="learn-canvas-wrap" class="learn-canvas-wrap' + (state.cameraMode === 'focus' ? ' md-focus-mode' : '') + '">' +
          '<div id="learn-legend" class="canvas-legend"></div>' +
          '<div class="lw-hud-top">' +
            '<div class="lw-cam-controls">' +
              '<div class="md-cam-pill" role="group" aria-label="Camera framing">' +
                '<button type="button" class="md-cam-seg-btn' + (state.cameraMode === 'focus' ? ' is-active' : '') + '" data-learn-cam-mode="focus" aria-pressed="' + (state.cameraMode === 'focus' ? 'true' : 'false') + '" title="Zoom into current step and expand all its Markdown docs">' +
                  '<svg class="md-cam-seg-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.5"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/></svg>' +
                  '<span>Focus</span>' +
                '</button>' +
                '<button type="button" class="md-cam-seg-btn' + (state.cameraMode === 'fit' ? ' is-active' : '') + '" data-learn-cam-mode="fit" aria-pressed="' + (state.cameraMode === 'fit' ? 'true' : 'false') + '" title="Fit entire revealed workflow">' +
                  '<svg class="md-cam-seg-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5.5v-3h3M10.5 2.5h3v3M13.5 10.5v3h-3M5.5 13.5h-3v-3"/></svg>' +
                  '<span>Fit</span>' +
                '</button>' +
              '</div>' +
              '<div class="md-cam-pill" role="group" aria-label="Zoom controls">' +
                '<button type="button" class="md-cam-step-btn" data-learn-zoom="out" aria-label="Zoom out" title="Zoom out">' +
                  '<svg class="md-cam-seg-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9"/></svg>' +
                '</button>' +
                '<span class="md-cam-step-sep" aria-hidden="true"></span>' +
                '<button type="button" class="md-cam-step-btn" data-learn-zoom="in" aria-label="Zoom in" title="Zoom in">' +
                  '<svg class="md-cam-seg-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<svg id="learn-svg" class="flow-svg" xmlns="http://www.w3.org/2000/svg"></svg>' +
          '<div class="md-canvas-stepper" role="group" aria-label="Step navigation">' +
            '<button type="button" class="md-stepper-btn" data-step-prev="1"' + (state.stepIndex === 0 && !activeDetour ? ' disabled' : '') + '>\u2190 Prev</button>' +
            '<button type="button" class="md-stepper-btn primary" data-step-next="1">' + (atLast ? 'Replay \u21BA' : 'Next \u2192') + '</button>' +
          '</div>' +
          '<button type="button" id="learn-docs-toggle" class="md-docs-canvas-toggle' + (state.showCanvasDocs ? '' : ' is-off') + '" data-toggle-canvas-docs="1" aria-pressed="' + (state.showCanvasDocs ? 'true' : 'false') + '" hidden></button>' +
          '<div id="helper-popover" class="helper-popover" ' + (state.activeHelper ? '' : 'hidden') + '></div>' +
          '<div id="canvas-popover" class="md-docs-popover" hidden></div>' +
        '</div>' +
      '</div>';

    renderConstellation(journey);
    renderHelperPopover();
    renderCanvasPopover(null);
  }

  root.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;

    const pickJ = target.closest('[data-pick-journey]');
    if (pickJ) {
      state.journeyId = pickJ.getAttribute('data-pick-journey');
      state.stepIndex = 0;
      state.maxRevealed = 0;
      clearTransientOverlays();
      state.camInit = false;
      state.learnDir = 'start';
      render();
      return;
    }

    const backTasks = target.closest('[data-back-tasks]');
    if (backTasks) {
      state.journeyId = null;
      clearTransientOverlays();
      render();
      return;
    }

    const prevBtn = target.closest('[data-step-prev]');
    if (prevBtn) {
      if (state.activeDetour) {
        clearTransientOverlays();
        state.learnDir = 'return';
        render();
      } else if (state.stepIndex > 0) {
        state.stepIndex -= 1;
        clearTransientOverlays();
        state.learnDir = 'jump';
        render();
      }
      return;
    }

    const nextBtn = target.closest('[data-step-next]');
    if (nextBtn) {
      const j = data.journeys.find((x) => x.id === state.journeyId);
      if (j) {
        if (state.stepIndex < j.steps.length - 1) {
          state.stepIndex += 1;
          state.maxRevealed = Math.max(state.maxRevealed, state.stepIndex);
          clearTransientOverlays();
          state.learnDir = 'forward';
        } else {
          state.stepIndex = 0;
          state.maxRevealed = 0;
          clearTransientOverlays();
          state.camInit = false;
          state.learnDir = 'start';
        }
        render();
      }
      return;
    }

    const openDocBtn = target.closest('[data-open-md-doc]');
    if (openDocBtn) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      if (typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
      postOpenWorkspaceDoc(openDocBtn.getAttribute('data-open-md-doc'));
      return;
    }

    const openDocsPopBtn = target.closest('[data-open-docs-popover]');
    if (openDocsPopBtn) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      if (typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
      const skillId = openDocsPopBtn.getAttribute('data-open-docs-popover');
      const togglingOff = state.docsPopoverSkill === skillId;
      closeAllPopovers(true);
      if (!togglingOff && skillId) {
        state.docsPopoverSkill = skillId;
        renderCanvasPopover(openDocsPopBtn);
      }
      return;
    }

    const closeCanvasPop = target.closest('[data-close-canvas-popover]');
    if (closeCanvasPop) {
      state.activeStepPopover = null;
      state.docsPopoverSkill = null;
      renderCanvasPopover(null);
      return;
    }

    const jumpStep = target.closest('[data-jump-step]');
    if (jumpStep) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      const idx = Number(jumpStep.getAttribute('data-jump-step'));
      const skillId = jumpStep.getAttribute('data-step-skill');
      if (idx === state.stepIndex && !state.activeDetour) {
        const togglingOff = state.activeStepPopover === skillId;
        closeAllPopovers(true);
        if (!togglingOff && skillId) {
          state.activeStepPopover = skillId;
          renderCanvasPopover(jumpStep);
        }
        return;
      }
      state.learnDir = idx > state.stepIndex ? 'forward' : 'jump';
      state.stepIndex = idx;
      clearTransientOverlays();
      render();
      return;
    }

    const peekHelper = target.closest('[data-peek-helper]');
    if (peekHelper) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      const id = peekHelper.getAttribute('data-peek-helper');
      const togglingOff = state.activeHelper === id;
      closeAllPopovers(false);
      state.activeHelper = togglingOff ? null : id;
      persistLearnState();
      renderHelperPopover();
      root.querySelectorAll('[data-peek-helper]').forEach((el) => {
        el.classList.toggle('active', el.getAttribute('data-peek-helper') === state.activeHelper);
      });
      return;
    }

    const closeHelper = target.closest('[data-close-helper]');
    if (closeHelper) {
      state.activeHelper = null;
      persistLearnState();
      renderHelperPopover();
      root.querySelectorAll('[data-peek-helper]').forEach((el) => {
        el.classList.remove('active');
      });
      return;
    }

    const pickDetour = target.closest('[data-pick-detour]');
    if (pickDetour) {
      const targetId = pickDetour.getAttribute('data-pick-detour');
      const label = pickDetour.getAttribute('data-detour-label') || '';
      const kind = pickDetour.getAttribute('data-detour-kind') || 'detour';
      const sk = data.skills[targetId];
      const clearing = Boolean(state.activeDetour && state.activeDetour.target === targetId);
      clearTransientOverlays();
      state.activeDetour = clearing
        ? null
        : { target: targetId, label, kind, summary: (sk && sk.summary) || '' };
      state.learnDir = clearing ? 'return' : 'detour';
      render();
      return;
    }

    const clearDetour = target.closest('[data-clear-detour]');
    if (clearDetour) {
      clearTransientOverlays();
      state.learnDir = 'return';
      render();
      return;
    }

    const openSkillBtn = target.closest('[data-learn-open-skill]');
    if (openSkillBtn) {
      const skillId = openSkillBtn.getAttribute('data-learn-open-skill');
      closeAllPopovers(true);
      openInspectorForSkill(skillId);
      return;
    }

    const docsToggleBtn = target.closest('[data-toggle-canvas-docs]');
    if (docsToggleBtn) {
      state.showCanvasDocs = !state.showCanvasDocs;
      if (state.docsPopoverSkill) {
        state.docsPopoverSkill = null;
        renderCanvasPopover(null);
      }
      persistLearnState();
      const j = data.journeys.find((x) => x.id === state.journeyId);
      if (j) {
        const nextLayout = computeProgressiveLayout(j);
        lastLayout = nextLayout;
        lastBounds = nextLayout.bounds;
        renderDocLayer(nextLayout);
        renderLegendAndDocsToggle(nextLayout);
      }
      return;
    }

    const camModeBtn = target.closest('[data-learn-cam-mode]');
    if (camModeBtn) {
      const nextMode = camModeBtn.getAttribute('data-learn-cam-mode') === 'focus' ? 'focus' : 'fit';
      const modeChanged = state.cameraMode !== nextMode;
      state.cameraMode = nextMode;
      closeAllPopovers(true);
      persistLearnState();
      const j = data.journeys.find((x) => x.id === state.journeyId);
      if (j && modeChanged) {
        renderConstellation(j, true);
      } else {
        syncCameraModeButtons();
        applyCurrentCameraFraming(true);
      }
      return;
    }

    const zoomBtn = target.closest('[data-learn-zoom]');
    if (zoomBtn) {
      const mode = zoomBtn.getAttribute('data-learn-zoom');
      cancelCameraAnimations();
      state.cam.scale = Math.max(0.4, Math.min(1.8, state.cam.scale * (mode === 'in' ? 1.18 : 0.85)));
      applyCamTransform();
      return;
    }

    if (state.panMoved) {
      state.panMoved = false;
      return;
    }

    if (!target.closest('#helper-popover') && !target.closest('#canvas-popover')) {
      closeAllPopovers(true);
    }
  });

  globalThis.addEventListener('mousemove', (e) => {
    if (!state.panning) return;
    if (Math.hypot(e.clientX - state.panDownX, e.clientY - state.panDownY) > 3) {
      state.panMoved = true;
    }
    state.cam.tx = e.clientX - state.panStartX;
    state.cam.ty = e.clientY - state.panStartY;
    applyCamTransform();
  });

  globalThis.addEventListener('mouseup', () => {
    if (!state.panning) return;
    state.panning = false;
    const wrap = document.getElementById('learn-canvas-wrap');
    if (wrap) wrap.classList.remove('panning');
  });

  globalThis.addEventListener('keydown', (e) => {
    if (!isLearnPanelVisible()) return;
    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

    if (e.key === 'Escape') {
      if (closeAllPopovers(true)) {
        return;
      }
      if (state.activeDetour) {
        state.activeDetour = null;
        state.learnDir = 'return';
        render();
      }
      return;
    }

    if (!state.journeyId) return;
    const j = data.journeys.find((x) => x.id === state.journeyId);
    if (!j) return;

    if (e.key === 'ArrowRight' && state.stepIndex < j.steps.length - 1) {
      state.stepIndex += 1;
      state.maxRevealed = Math.max(state.maxRevealed, state.stepIndex);
      clearTransientOverlays();
      state.learnDir = 'forward';
      render();
    } else if (e.key === 'ArrowLeft') {
      if (state.activeDetour) {
        clearTransientOverlays();
        state.learnDir = 'return';
        render();
      } else if (state.stepIndex > 0) {
        state.stepIndex -= 1;
        clearTransientOverlays();
        state.learnDir = 'jump';
        render();
      }
    }
  });

  globalThis.addEventListener('skillbase:learn-tab-shown', () => {
    if (state.journeyId) {
      cancelCameraAnimations();
      frameRaf = globalThis.requestAnimationFrame(() => {
        frameRaf = null;
        applyCurrentCameraFraming(false);
      });
    }
  });

  globalThis.addEventListener('pagehide', () => {
    clearPulses();
    cancelCameraAnimations();
    unbindCanvasNavigation();
    disconnectResizeObserver();
  });

  globalThis.addEventListener('message', (event) => {
    const msg = event && event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
    if (msg.namespace && msg.namespace !== data.namespace) return;
    if (!Array.isArray(msg.skills)) return;

    const statusByName = new Map();
    for (const item of msg.skills) {
      if (!item || typeof item.name !== 'string' || typeof item.status !== 'string') continue;
      const meta = data.skills[item.name];
      if (!meta) continue;
      if (item.scopeId && meta.scopeId && meta.scopeId !== item.scopeId) continue;
      meta.status = item.status;
      statusByName.set(item.name, item.status);
    }

    if (statusByName.size === 0) return;
    root.querySelectorAll('.lw-svg-node').forEach((nodeEl) => {
      const skillId =
        nodeEl.getAttribute('data-step-skill') ||
        nodeEl.getAttribute('data-peek-helper') ||
        nodeEl.getAttribute('data-learn-open-skill');
      if (!skillId) return;
      const nextStatus = statusByName.get(skillId);
      if (nextStatus) {
        nodeEl.setAttribute('data-lw-skill-status', nextStatus);
      }
    });
  });

  render();
})();
<\/script>`;
  }

  // packages/vscode/src/SkillGraphWebviewRenderer.ts
  function buildSkillGraphPayload(graphResult) {
    const graph = graphResult.graph;
    if (graph === null) {
      return null;
    }
    const skills = {};
    for (const [name, skill] of indexSkillsByWorkspacePrecedence(graphResult.skills)) {
      skills[name] = {
        scopeId: skill.scopeId,
        status: skill.status,
        invocationMode: skill.invocationMode,
        manualOnly: skill.invocationMode === "user-only",
        taskGroup: skill.explanation?.taskGroup ?? null,
        summary: skill.explanation?.summary ?? skill.description ?? "No explanation stored yet.",
        whenToUse: skill.explanation?.whenToUse ?? [],
        howItWorks: skill.explanation?.howItWorks ?? [],
        examples: skill.explanation?.examples ?? []
      };
    }
    return {
      namespace: graphResult.namespace,
      authorDisplayName: graph.authorDisplayName ?? graphResult.namespace,
      mentalModel: graph.mentalModel,
      layers: graph.layers,
      nodes: graph.nodes,
      edges: graph.edges,
      journeys: graph.journeys,
      mermaid: formatSkillGraphMermaid(graph),
      skills
    };
  }
  var SKILL_GRAPH_STYLES = `
:root {
  --sg-edge-flows: #52a9ff;
  --sg-edge-invokes: #f0b443;
  --sg-edge-detour: #a588ff;
  --sg-edge-requires: #c084fc;
  --sg-edge-alt: #fb7185;
}
body.vscode-dark {
  --sg-edge-flows: #52a9ff;
  --sg-edge-invokes: #f0b443;
  --sg-edge-detour: #a588ff;
  --sg-edge-requires: #c084fc;
  --sg-edge-alt: #fb7185;
}
body.vscode-light {
  --sg-edge-flows: #0071e3;
  --sg-edge-invokes: #d98a1b;
  --sg-edge-detour: #7c5cff;
  --sg-edge-requires: #9333ea;
  --sg-edge-alt: #e11d48;
}

.sg-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--lw-bg);
}
.sg-stale-wrap {
  padding: 10px 16px 0;
  background: var(--lw-bg);
  flex-shrink: 0;
}
.sg-toolbar {
  padding: 8px 14px;
  border-bottom: 1px solid var(--lw-border);
  background: var(--lw-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  flex-shrink: 0;
}
.sg-edge-chips, .sg-toggles {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.sg-edge-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--lw-border);
  background: var(--lw-control-btn-bg);
  color: var(--lw-ink-secondary);
  font-weight: 550;
  cursor: pointer;
  user-select: none;
  transition: opacity 160ms ease, border-color 140ms ease, color 140ms ease;
}
.sg-edge-chip:hover {
  border-color: var(--lw-border-strong);
  color: var(--lw-ink);
}
.sg-edge-chip.off {
  opacity: 0.36;
  text-decoration: line-through;
}
.sg-swatch {
  width: 12px;
  height: 2.5px;
  border-radius: 2px;
  display: inline-block;
}
.sg-swatch.dashed {
  background: repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 7px);
  height: 2px;
}
.sg-swatch-flows { background: var(--sg-edge-flows); }
.sg-swatch-invokes { background: var(--sg-edge-invokes); }
.sg-swatch-detour { color: var(--sg-edge-detour); }
.sg-swatch-requires { color: var(--sg-edge-requires); }
.sg-swatch-alt { color: var(--sg-edge-alt); }
.sg-search {
  background: var(--lw-surface-muted);
  color: var(--lw-ink);
  border: 1px solid var(--lw-border);
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12px;
  width: 156px;
  outline: none;
  transition: border-color 150ms ease;
}
.sg-search::placeholder { color: var(--lw-ink-muted); }
.sg-search:focus { border-color: var(--lw-accent); }
.sg-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: var(--lw-control-track);
  border: 1px solid var(--lw-border);
}
.sg-seg-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: none;
  background: transparent;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;
}
.sg-seg-btn:hover {
  color: var(--lw-ink);
  background: transparent;
}
.sg-seg-btn.active {
  background: var(--lw-control-btn-bg);
  color: var(--lw-ink);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
}
.sg-tool-btn {
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 550;
  background: transparent;
  border: 1px solid var(--lw-border);
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
}
.sg-tool-btn:hover {
  border-color: var(--lw-border-strong);
  color: var(--lw-ink);
  background: var(--lw-surface-muted);
}

.sg-workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  position: relative;
}
.sg-canvas-wrap {
  flex: 1;
  min-width: 0;
  position: relative;
  overflow: hidden;
  cursor: grab;
  background-color: var(--lw-canvas-bg);
  background-image:
    radial-gradient(circle at 22% 18%, var(--lw-accent-soft), transparent 46%),
    radial-gradient(circle at 80% 82%, var(--lw-helper-soft), transparent 44%),
    radial-gradient(var(--lw-canvas-dot) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 24px 24px;
}
.sg-canvas-wrap.panning { cursor: grabbing; }
svg#sg-svg { width: 100%; height: 100%; display: block; user-select: none; touch-action: none; }
@keyframes sgDashFlow { from { stroke-dashoffset: 28; } to { stroke-dashoffset: 0; } }

.sg-band-bg {
  fill: var(--lw-surface);
  fill-opacity: 0.62;
  stroke: var(--lw-border);
  stroke-width: 1;
  rx: 16;
}
.sg-focus-zone-bg {
  fill: var(--lw-surface);
  fill-opacity: 0.54;
  stroke: var(--lw-border-strong);
  stroke-dasharray: 5 5;
  stroke-width: 1;
  rx: 16;
}
.sg-band-header { cursor: pointer; }
.sg-band-title {
  fill: var(--lw-ink);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: -0.01em;
  font-family: var(--lw-font-ui);
}
.sg-band-sub {
  fill: var(--lw-ink-muted);
  font-size: 11px;
  font-weight: 500;
  font-family: var(--lw-font-ui);
}
.sg-edges-layer, #sg-pulses-layer, #sg-labels-layer { transition: opacity 0.22s ease; }
.sg-edges-layer.settling { opacity: 0; transition: none; }
.sg-edge-base { fill: none; stroke-linecap: round; transition: opacity 0.2s ease, stroke-width 0.2s ease; pointer-events: none; }
.sg-edge-base.dimmed { opacity: 0.05; }
.sg-edge-base.subtle { opacity: 0.34; }
.sg-edge-base.active { opacity: 0.9; }
.sg-edge-flow { fill: none; stroke-linecap: round; pointer-events: none; stroke-dasharray: 8 20; animation: sgDashFlow 1.1s linear infinite; }
.sg-edge-label-bg {
  fill: var(--lw-edge-pill-bg);
  stroke: var(--lw-border);
  stroke-width: 1;
  rx: 9.5;
}
.sg-edge-label-txt {
  fill: var(--lw-ink-secondary);
  font-size: 9.5px;
  font-weight: 550;
  text-anchor: middle;
  pointer-events: none;
  font-family: var(--lw-font-ui);
}
.sg-node-g {
  cursor: pointer;
  transition: transform 0.42s var(--lw-ease), opacity 0.24s ease;
}
.sg-node-g.no-anim { transition: none; }
.sg-node-g.dimmed { opacity: 0.16; }
.sg-node-g.faded-away { opacity: 0; pointer-events: none; }
.sg-node-card {
  fill: var(--lw-node-bg);
  stroke: var(--lw-node-border);
  stroke-width: 1.25;
  rx: 12;
  transition: stroke 0.15s, stroke-width 0.15s, opacity 0.15s;
}
.sg-node-g[data-sg-status="disabled"] .sg-node-card { opacity: 0.72; }
.sg-node-g[data-sg-status="conflict"] .sg-node-card { stroke: var(--vscode-errorForeground, #f14c4c); }
.sg-node-g:hover .sg-node-card { stroke: var(--lw-accent); }
.sg-node-g.selected .sg-node-card { stroke: var(--lw-node-active-border); stroke-width: 2; }
.sg-node-aura {
  fill: none;
  stroke: var(--lw-accent);
  stroke-width: 5;
  rx: 15;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease;
}
.sg-node-g.selected .sg-node-aura { opacity: 0.18; }
.sg-node-name {
  fill: var(--lw-ink);
  font-family: var(--lw-font-mono);
  font-weight: 650;
  pointer-events: none;
}
.sg-node-role {
  fill: var(--lw-ink-muted);
  font-size: 10.5px;
  font-weight: 450;
  pointer-events: none;
  font-family: var(--lw-font-ui);
}

.sg-focus-banner {
  position: absolute;
  top: 14px;
  left: 16px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--lw-border-strong);
  border-radius: 999px;
  padding: 5px 12px 5px 6px;
  font-size: 12px;
  color: var(--lw-ink-secondary);
  z-index: 12;
  box-shadow: var(--lw-shadow-sm);
}
.sg-focus-back {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
  border: 1px solid var(--lw-accent-ring);
  cursor: pointer;
}
.sg-focus-back:hover {
  background: var(--lw-accent);
  color: #ffffff;
  border-color: transparent;
}
.sg-focus-name {
  font-family: var(--lw-font-mono);
  color: var(--lw-ink);
}
.sg-focus-stats { color: var(--lw-ink-muted); }
.sg-focus-banner.hidden, .sg-rules-box.hidden, .sg-inspector.hidden { display: none; }

.sg-cam-hud {
  position: absolute;
  top: 14px;
  right: 16px;
  z-index: 10;
}

.sg-rules-box {
  position: absolute;
  top: 56px;
  left: 16px;
  width: min(380px, calc(100% - 32px));
  background: var(--lw-surface-glass);
  backdrop-filter: blur(16px);
  border: 1px solid var(--lw-border-strong);
  border-radius: 14px;
  padding: 13px 15px;
  font-size: 12px;
  color: var(--lw-ink-secondary);
  box-shadow: var(--lw-shadow-lg);
  z-index: 13;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sg-rules-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  color: var(--lw-ink);
}
.sg-rules-box p { margin: 0; line-height: 1.45; }
.sg-rules-box ul { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 4px; }
.sg-rules-pivots { display: flex; flex-wrap: wrap; gap: 6px; }

.sg-inspector {
  width: 356px;
  max-width: 42%;
  background: var(--lw-surface);
  border-left: 1px solid var(--lw-border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 11;
}
.sg-ins-head {
  padding: 14px 18px 12px;
  border-bottom: 1px solid var(--lw-border);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}
.sg-ins-close {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--lw-ink-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  cursor: pointer;
}
.sg-ins-close:hover {
  background: var(--lw-surface-muted);
  color: var(--lw-ink);
}
.sg-ins-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}
.sg-sec-title {
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.055em;
  color: var(--lw-ink-muted);
  font-weight: 700;
  margin: 0 0 6px;
}
.sg-ins-foot {
  padding: 11px 18px;
  border-top: 1px solid var(--lw-border);
  background: var(--lw-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sg-pivot-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.sg-pivot-chip {
  font-family: var(--lw-font-mono);
  font-size: 11.5px;
  font-weight: 550;
  padding: 5px 9px;
  border-radius: 9px;
  background: var(--lw-surface-muted);
  border: 1px solid var(--lw-border);
  color: var(--lw-ink);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  text-align: left;
  max-width: 100%;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}
.sg-pivot-chip:hover {
  border-color: var(--lw-accent-ring);
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
}
.sg-pivot-tag {
  font-family: var(--lw-font-ui);
  font-size: 10.5px;
  font-weight: 500;
  color: var(--lw-ink-muted);
}
.sg-empty-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 24px 28px;
  background: var(--lw-bg);
}
.sg-empty {
  max-width: 720px;
  margin: 0 auto;
  padding: 20px 22px;
  border-radius: 14px;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface);
  box-shadow: var(--lw-shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}
.sg-empty h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--lw-ink); }
.sg-empty p { margin: 0; font-size: 13px; color: var(--lw-ink-secondary); }
`;
  function renderSkillGraphSection(graphResult) {
    const cmd = `/skillbase-setup ${graphResult.namespace}`;
    const graph = graphResult.graph;
    if (graph === null) {
      return `<div class="sg-empty-wrap"><div class="sg-empty">
      <h2>No Mental-Model Skill Graph Yet</h2>
      <p>Generate an interactive, animated Skill Graph showing how skills in <strong>${escapeHtml(graphResult.namespace)}</strong> flow into each other, invoke runtime primitives, and form playable journeys.</p>
      <div class="code-row" style="width:100%;max-width:520px;">
        <span>${escapeHtml(cmd)}</span>
        <button class="primary" data-copy="${escapeHtml(cmd)}">Copy Command</button>
      </div>
    </div></div>`;
    }
    const staleBanner = graphResult.status === "stale" ? `<div class="sg-stale-wrap"><div class="banner banner-warn" style="margin-top:0;">
          <span><strong>Stale skill graph:</strong> Skills in <code>${escapeHtml(graphResult.namespace)}</code> changed since this graph was generated.</span>
          <button data-copy="${escapeHtml(cmd)}">Copy Refresh Command</button>
        </div></div>` : "";
    const routerPill = graph.mentalModel.routerSkill !== null ? `<button class="sg-pivot-chip" data-sg-pivot="${escapeHtml(graph.mentalModel.routerSkill)}">Router: /${escapeHtml(graph.mentalModel.routerSkill)}</button>` : "";
    const setupPill = graph.mentalModel.setupSkill !== null ? `<button class="sg-pivot-chip" data-sg-pivot="${escapeHtml(graph.mentalModel.setupSkill)}">Setup: /${escapeHtml(graph.mentalModel.setupSkill)}</button>` : "";
    return `<div class="sg-shell">
    ${staleBanner}
    <div class="sg-toolbar">
      <div class="sg-edge-chips" id="sg-edge-chips">
        <span class="sg-edge-chip" data-edge="flows-into"><span class="sg-swatch sg-swatch-flows"></span>flows-into</span>
        <span class="sg-edge-chip" data-edge="invokes"><span class="sg-swatch sg-swatch-invokes"></span>invokes</span>
        <span class="sg-edge-chip" data-edge="detour"><span class="sg-swatch dashed sg-swatch-detour"></span>detour</span>
        <span class="sg-edge-chip" data-edge="requires"><span class="sg-swatch dashed sg-swatch-requires"></span>requires</span>
        <span class="sg-edge-chip" data-edge="alternative-to"><span class="sg-swatch dashed sg-swatch-alt"></span>alternative-to</span>
      </div>
      <div class="sg-toggles">
        <input id="sg-search" class="sg-search" type="search" placeholder="Search graph..." />
        <div class="sg-seg" role="group" aria-label="Focus mode">
          <button class="sg-seg-btn active" id="sg-lens-reflow">Focus Reflow</button>
          <button class="sg-seg-btn" id="sg-lens-inplace">Keep Map</button>
        </div>
        <div class="sg-seg" role="group" aria-label="Traversal depth">
          <button class="sg-seg-btn active" id="sg-depth-1">1-Hop</button>
          <button class="sg-seg-btn" id="sg-depth-full">Full Chain</button>
        </div>
        ${graph.mentalModel.principles.length > 0 ? '<button class="sg-tool-btn" id="sg-btn-rules">Rules</button>' : ""}
        <button class="sg-tool-btn" id="sg-btn-mermaid">Copy Mermaid</button>
      </div>
    </div>

    <div class="sg-workspace">
      <div class="sg-canvas-wrap" id="sg-canvas-wrap">
        <svg id="sg-svg" xmlns="http://www.w3.org/2000/svg"></svg>

        <div class="sg-focus-banner hidden" id="sg-focus-banner">
          <button class="sg-focus-back" id="sg-back-full">\u2190 Full Map</button>
          <span>Focused on <strong class="sg-focus-name" id="sg-focus-name"></strong></span>
          <span class="sg-focus-stats" id="sg-focus-stats"></span>
        </div>

        <div class="sg-rules-box hidden" id="sg-rules-box">
          <div class="sg-rules-head">
            <strong>${escapeHtml(graph.mentalModel.headline)}</strong>
            <button class="sg-ins-close" id="sg-close-rules" aria-label="Close rules">\xD7</button>
          </div>
          <p>${escapeHtml(graph.mentalModel.summary)}</p>
          ${routerPill || setupPill ? `<div class="sg-rules-pivots">${routerPill}${setupPill}</div>` : ""}
          ${graph.mentalModel.principles.length > 0 ? `<ul>${graph.mentalModel.principles.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>` : ""}
        </div>

        <div class="lw-cam-controls sg-cam-hud">
          <button class="lw-cam-btn" id="sg-zoom-out" aria-label="Zoom out">\u2212</button>
          <button class="lw-cam-btn" id="sg-zoom-fit" aria-label="Fit graph">Fit</button>
          <button class="lw-cam-btn" id="sg-zoom-in" aria-label="Zoom in">+</button>
        </div>
      </div>

      <aside class="sg-inspector hidden" id="sg-inspector">
        <div class="sg-ins-head">
          <div class="lw-skill-heading">
            <h2 class="lw-skill-cmd" style="font-size:17px;" id="sg-ins-name"></h2>
            <p class="lw-skill-role" id="sg-ins-role"></p>
          </div>
          <button class="sg-ins-close" id="sg-ins-close" aria-label="Close details">\xD7</button>
        </div>
        <div class="sg-ins-body" id="sg-ins-body"></div>
        <div class="sg-ins-foot">
          <button class="lw-pop-link" id="sg-ins-open">Open in Skill Inspector \u2197</button>
        </div>
      </aside>
    </div>
  </div>`;
  }
  function renderSkillGraphScript(graphResult, nonce) {
    const payload = buildSkillGraphPayload(graphResult);
    if (payload === null) {
      return "";
    }
    const jsonLiteral = serializeSafeInlineJson(payload);
    return `<script nonce="${escapeHtml(nonce)}">
(function () {
  const graph = ${jsonLiteral};
  const svg = document.getElementById('sg-svg');
  const canvasWrap = document.getElementById('sg-canvas-wrap');
  if (!svg || !canvasWrap) return;

  const vscodeApi = globalThis.__skillbaseVsCodeApi || (typeof acquireVsCodeApi === 'function' ? (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi()) : null);
  const NODE_W = 212;
  const NODE_H = 54;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ALL_EDGE_KINDS = ['flows-into', 'invokes', 'detour', 'requires', 'alternative-to'];

  function isLightTheme() {
    return document.body.classList.contains('vscode-light') || document.body.classList.contains('vscode-high-contrast-light');
  }

  function getEdgeMeta() {
    const light = isLightTheme();
    return {
      'flows-into': { color: light ? '#0071e3' : '#52a9ff', width: 2.1, dash: '' },
      'invokes': { color: light ? '#d98a1b' : '#f0b443', width: 2.1, dash: '' },
      'detour': { color: light ? '#7c5cff' : '#a588ff', width: 2.0, dash: '6 5' },
      'requires': { color: light ? '#9333ea' : '#c084fc', width: 1.6, dash: '3 4' },
      'alternative-to': { color: light ? '#e11d48' : '#fb7185', width: 1.7, dash: '7 4' },
    };
  }

  function formatArrows(s) {
    return String(s || '').replace(/\\s*->\\s*/g, ' \u2192 ');
  }

  function trunc(s, max) {
    const str = String(s || '');
    return str.length > max ? str.slice(0, max - 1) + '\u2026' : str;
  }

  function titleFontSize(len) {
    if (len <= 16) return 13;
    if (len <= 20) return 12.2;
    if (len <= 25) return 11.4;
    if (len <= 30) return 10.6;
    return 9.8;
  }

  const savedRaw = vscodeApi && typeof vscodeApi.getState === 'function' ? vscodeApi.getState() : null;
  const saved = savedRaw && typeof savedRaw === 'object' && (!savedRaw.namespace || savedRaw.namespace === graph.namespace) ? savedRaw : null;
  const validSelectedId = saved && typeof saved.fgSelectedId === 'string' && graph.nodes.some((n) => n.id === saved.fgSelectedId)
    ? saved.fgSelectedId
    : null;

  const state = {
    selectedId: validSelectedId,
    hoveredId: null,
    search: saved && typeof saved.fgSearch === 'string' ? saved.fgSearch : '',
    focusLens: saved && (saved.fgLens === 'reflow' || saved.fgLens === 'inplace') ? saved.fgLens : 'reflow',
    depthMode: saved && (saved.fgDepth === '1hop' || saved.fgDepth === 'full') ? saved.fgDepth : '1hop',
    enabledEdges: new Set(ALL_EDGE_KINDS),
    collapsedLayers: new Set(graph.layers.filter((l) => l.defaultCollapsed).map((l) => l.id)),
    scale: 0.85,
    tx: 24,
    ty: 24,
    panning: false,
    panMoved: false,
    panStartX: 0,
    panStartY: 0,
    panDownX: 0,
    panDownY: 0,
    cameraAnim: null,
    edgeSettleTimer: null,
    lastLayoutKey: '',
  };

  let activeLayout = { positions: new Map(), boxes: [], focusZones: [], bounds: { minX: 0, minY: 0, maxX: 900, maxY: 500 }, isReflow: false };
  const nodeDomMap = new Map();

  function persistGraphState() {
    if (!vscodeApi || typeof vscodeApi.setState !== 'function') return;
    const prev = (typeof vscodeApi.getState === 'function' && vscodeApi.getState()) || {};
    vscodeApi.setState(
      Object.assign({}, prev, {
        namespace: graph.namespace,
        fgSelectedId: state.selectedId,
        fgLens: state.focusLens,
        fgDepth: state.depthMode,
        fgSearch: state.search,
      }),
    );
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isGraphPanelVisible() {
    const panel = document.getElementById('ns-panel-graph');
    return !panel || !panel.classList.contains('hidden');
  }

  function cancelCameraAnim() {
    if (state.cameraAnim) {
      cancelAnimationFrame(state.cameraAnim);
      state.cameraAnim = null;
    }
  }

  function computeBaseLayout() {
    const GAP_X = 32, GAP_Y = 14, PAD = 18, HEAD_H = 38;
    const positions = new Map();
    const boxes = [];
    const byBand = { top: [], left: [], spine: [], bottom: [], satellite: [] };
    for (const layer of graph.layers) (byBand[layer.band] || byBand.satellite).push(layer);
    const nodesIn = (layerId) => graph.nodes.filter((n) => n.layer === layerId).sort((a, b) => (a.order || 0) - (b.order || 0));

    const leftLayer = byBand.left[0];
    const leftNodes = leftLayer ? nodesIn(leftLayer.id) : [];
    const leftW = leftLayer ? NODE_W + PAD * 2 : 0;
    const leftX = 28;
    const spineStartX = leftLayer ? leftX + leftW + 64 : 28;
    let cursorY = 26;

    const topLayer = byBand.top[0];
    const topNodes = topLayer ? nodesIn(topLayer.id) : [];
    if (topLayer && topNodes.length > 0) {
      const w = PAD * 2 + topNodes.length * NODE_W + Math.max(0, topNodes.length - 1) * GAP_X;
      const h = HEAD_H + NODE_H + PAD;
      boxes.push({ layer: topLayer, x: spineStartX, y: cursorY, w, h, collapsed: false, count: topNodes.length });
      topNodes.forEach((n, i) => {
        positions.set(n.id, { x: spineStartX + PAD + i * (NODE_W + GAP_X), y: cursorY + HEAD_H, w: NODE_W, h: NODE_H, layer: topLayer, node: n });
      });
      cursorY += h + 56;
    }

    const spineLayer = byBand.spine[0];
    const spineNodes = spineLayer ? nodesIn(spineLayer.id) : [];
    const spineY = cursorY;
    let spineW = 600;
    if (spineLayer && spineNodes.length > 0) {
      const cols = Math.min(spineNodes.length, 10);
      const rows = Math.ceil(spineNodes.length / cols);
      spineW = PAD * 2 + cols * NODE_W + Math.max(0, cols - 1) * GAP_X;
      const spineH = HEAD_H + rows * NODE_H + Math.max(0, rows - 1) * (GAP_Y + 18) + PAD;
      boxes.push({ layer: spineLayer, x: spineStartX, y: spineY, w: spineW, h: spineH, collapsed: false, count: spineNodes.length });
      spineNodes.forEach((n, idx) => {
        const c = idx % cols, r = Math.floor(idx / cols);
        positions.set(n.id, { x: spineStartX + PAD + c * (NODE_W + GAP_X), y: spineY + HEAD_H + r * (NODE_H + GAP_Y + 18), w: NODE_W, h: NODE_H, layer: spineLayer, node: n });
      });
      cursorY = spineY + spineH + 74;
    }

    let leftBottomY = 0;
    if (leftLayer && leftNodes.length > 0) {
      const leftH = HEAD_H + leftNodes.length * NODE_H + Math.max(0, leftNodes.length - 1) * GAP_Y + PAD;
      boxes.push({ layer: leftLayer, x: leftX, y: 26, w: leftW, h: leftH, collapsed: false, count: leftNodes.length });
      leftNodes.forEach((n, idx) => {
        positions.set(n.id, { x: leftX + PAD, y: 26 + HEAD_H + idx * (NODE_H + GAP_Y), w: NODE_W, h: NODE_H, layer: leftLayer, node: n });
      });
      leftBottomY = 26 + leftH;
    }

    for (const fLayer of byBand.bottom) {
      const fNodes = nodesIn(fLayer.id);
      const isCollapsed = state.collapsedLayers.has(fLayer.id);
      const maxCols = Math.max(5, Math.floor((spineW - PAD * 2 + GAP_X) / (NODE_W + GAP_X)));
      if (isCollapsed) {
        const h = 46;
        boxes.push({ layer: fLayer, x: spineStartX, y: cursorY, w: spineW, h, collapsed: true, count: fNodes.length });
        fNodes.forEach((n, idx) => {
          positions.set(n.id, { x: spineStartX + PAD + (idx % maxCols) * 32, y: cursorY + 10, w: NODE_W, h: NODE_H, layer: fLayer, node: n, hiddenByCollapse: true });
        });
        cursorY += h + 38;
      } else {
        const cols = Math.min(fNodes.length, maxCols);
        const rows = Math.ceil(fNodes.length / Math.max(1, cols));
        const w = Math.max(spineW, PAD * 2 + cols * NODE_W + Math.max(0, cols - 1) * GAP_X);
        const h = HEAD_H + rows * NODE_H + Math.max(0, rows - 1) * GAP_Y + PAD;
        boxes.push({ layer: fLayer, x: spineStartX, y: cursorY, w, h, collapsed: false, count: fNodes.length });
        fNodes.forEach((n, idx) => {
          const c = idx % cols, r = Math.floor(idx / cols);
          positions.set(n.id, { x: spineStartX + PAD + c * (NODE_W + GAP_X), y: cursorY + HEAD_H + r * (NODE_H + GAP_Y), w: NODE_W, h: NODE_H, layer: fLayer, node: n });
        });
        cursorY += h + 44;
      }
    }

    const satY = Math.max(cursorY, leftBottomY + 34);
    let satX = leftX;
    for (const sLayer of byBand.satellite) {
      const sNodes = nodesIn(sLayer.id);
      if (sNodes.length === 0) continue;
      const cols = sNodes.length <= 4 ? sNodes.length : Math.min(5, Math.ceil(sNodes.length / 3));
      const rows = Math.ceil(sNodes.length / cols);
      const w = PAD * 2 + cols * NODE_W + Math.max(0, cols - 1) * GAP_X;
      const h = HEAD_H + rows * NODE_H + Math.max(0, rows - 1) * GAP_Y + PAD;
      boxes.push({ layer: sLayer, x: satX, y: satY, w, h, collapsed: false, count: sNodes.length });
      sNodes.forEach((n, idx) => {
        const c = idx % cols, r = Math.floor(idx / cols);
        positions.set(n.id, { x: satX + PAD + c * (NODE_W + GAP_X), y: satY + HEAD_H + r * (NODE_H + GAP_Y), w: NODE_W, h: NODE_H, layer: sLayer, node: n });
      });
      satX += w + 36;
    }

    let maxX = 0, maxY = 0;
    for (const b of boxes) { maxX = Math.max(maxX, b.x + b.w + 40); maxY = Math.max(maxY, b.y + b.h + 60); }
    return { positions, boxes, focusZones: [], bounds: { minX: 0, minY: 0, maxX, maxY }, isReflow: false };
  }

  function computeFocusReflowLayout(rootId, highlight, baseLayout) {
    const positions = new Map();
    const layerById = new Map(graph.layers.map((l) => [l.id, l]));
    const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
    const edgeMeta = getEdgeMeta();
    const focusZones = [];
    for (const [id, p] of baseLayout.positions.entries()) positions.set(id, { ...p });

    const activeEdges = graph.edges.filter((e) => state.enabledEdges.has(e.kind));
    const connectedIds = [...highlight.nodes].filter((id) => id !== rootId);
    const GAP_Y = 20, COL_GAP = 112, ROW_GAP = 92, PAD = 18, HEAD_H = 34;
    const leftCols = new Map(), rightCols = new Map(), bottomIds = [], topIds = [];
    const assigned = new Set([rootId]);
    const rootEdgesOut = activeEdges.filter((e) => e.from === rootId);
    const rootEdgesIn = activeEdges.filter((e) => e.to === rootId);

    for (const e of rootEdgesOut) {
      if (e.kind === 'invokes' && highlight.nodes.has(e.to) && !assigned.has(e.to)) {
        bottomIds.push(e.to); assigned.add(e.to);
      }
    }
    for (const e of [...rootEdgesOut, ...rootEdgesIn]) {
      const other = e.from === rootId ? e.to : e.from;
      if ((e.kind === 'alternative-to' || e.kind === 'detour') && highlight.nodes.has(other) && !assigned.has(other)) {
        topIds.push(other); assigned.add(other);
      }
    }
    const addCol = (map, col, id) => {
      const arr = map.get(col) || [];
      arr.push(id); map.set(col, arr); assigned.add(id);
    };
    for (const e of rootEdgesIn) if (highlight.nodes.has(e.from) && !assigned.has(e.from)) addCol(leftCols, -1, e.from);
    for (const e of rootEdgesOut) if (e.kind === 'requires' && highlight.nodes.has(e.to) && !assigned.has(e.to)) addCol(leftCols, -1, e.to);
    for (const e of rootEdgesOut) if (e.kind === 'flows-into' && highlight.nodes.has(e.to) && !assigned.has(e.to)) addCol(rightCols, 1, e.to);

    if (state.depthMode === 'full') {
      let frontierR = rightCols.get(1) ? [...rightCols.get(1)] : [], distR = 2;
      while (frontierR.length > 0 && distR <= 6) {
        const next = [];
        for (const cur of frontierR) {
          for (const e of activeEdges) {
            if (e.from === cur && highlight.nodes.has(e.to) && !assigned.has(e.to)) {
              if (e.kind === 'invokes') { bottomIds.push(e.to); assigned.add(e.to); }
              else { addCol(rightCols, distR, e.to); next.push(e.to); }
            }
          }
        }
        frontierR = next; distR += 1;
      }
      let frontierL = leftCols.get(-1) ? [...leftCols.get(-1)] : [], distL = -2;
      while (frontierL.length > 0 && distL >= -6) {
        const next = [];
        for (const cur of frontierL) {
          for (const e of activeEdges) {
            if (e.to === cur && highlight.nodes.has(e.from) && !assigned.has(e.from)) {
              addCol(leftCols, distL, e.from); next.push(e.from);
            }
          }
        }
        frontierL = next; distL -= 1;
      }
    }
    for (const id of connectedIds) if (!assigned.has(id)) addCol(rightCols, 1, id);

    const centerX = 600, centerY = 340;
    const placeNode = (id, x, y, focusBand) => {
      const n = nodeById.get(id);
      positions.set(id, { x, y, w: NODE_W, h: NODE_H, layer: layerById.get(n.layer), node: n, focusBand, hiddenByCollapse: false });
    };
    placeNode(rootId, centerX - NODE_W / 2, centerY - NODE_H / 2, 'center');

    const packSideCol = (ids) => {
      const subCols = Math.ceil(ids.length / 5);
      const rows = Math.ceil(ids.length / subCols);
      const subGapX = 20;
      return { rows, subGapX, w: subCols * NODE_W + (subCols - 1) * subGapX, h: rows * NODE_H + (rows - 1) * GAP_Y };
    };

    let sideMinY = centerY - NODE_H / 2, sideMaxY = centerY + NODE_H / 2;
    let cursorLeftEdge = centerX - NODE_W / 2 - COL_GAP;
    for (const col of [...leftCols.keys()].sort((a, b) => b - a)) {
      const ids = leftCols.get(col);
      const { rows, subGapX, w, h } = packSideCol(ids);
      const x0 = cursorLeftEdge - w, startY = centerY - h / 2;
      ids.forEach((id, i) => {
        placeNode(id, x0 + Math.floor(i / rows) * (NODE_W + subGapX), startY + (i % rows) * (NODE_H + GAP_Y), 'left');
      });
      sideMinY = Math.min(sideMinY, startY - HEAD_H);
      sideMaxY = Math.max(sideMaxY, startY + h + PAD);
      if (col === -1) {
        const isPrim = rootEdgesIn.some((e) => e.kind === 'invokes');
        focusZones.push({ label: isPrim ? 'Called By / Upstream' : 'Before This & Prerequisites', x: x0 - PAD, y: startY - HEAD_H, w: w + PAD * 2, h: h + HEAD_H + PAD, color: edgeMeta.requires.color });
      }
      cursorLeftEdge = x0 - COL_GAP;
    }

    let cursorRightEdge = centerX + NODE_W / 2 + COL_GAP;
    for (const col of [...rightCols.keys()].sort((a, b) => a - b)) {
      const ids = rightCols.get(col);
      const { rows, subGapX, w, h } = packSideCol(ids);
      const x0 = cursorRightEdge, startY = centerY - h / 2;
      ids.forEach((id, i) => {
        placeNode(id, x0 + Math.floor(i / rows) * (NODE_W + subGapX), startY + (i % rows) * (NODE_H + GAP_Y), 'right');
      });
      sideMinY = Math.min(sideMinY, startY - HEAD_H);
      sideMaxY = Math.max(sideMaxY, startY + h + PAD);
      if (col === 1) {
        focusZones.push({ label: 'Next Steps (Downstream)', x: x0 - PAD, y: startY - HEAD_H, w: w + PAD * 2, h: h + HEAD_H + PAD, color: edgeMeta['flows-into'].color });
      }
      cursorRightEdge = x0 + w + COL_GAP;
    }

    const innerCorridorW = NODE_W + COL_GAP * 2 - PAD * 4;
    if (topIds.length > 0) {
      const gapX = 24, cols = Math.min(topIds.length, 4), rows = Math.ceil(topIds.length / cols);
      const rowW = cols * NODE_W + (cols - 1) * gapX, rowH = rows * NODE_H + (rows - 1) * GAP_Y;
      const startX = centerX - rowW / 2;
      const baseY = centerY - NODE_H / 2 - ROW_GAP - rowH;
      const startY = rowW + PAD * 2 <= innerCorridorW ? baseY : Math.min(baseY, sideMinY - rowH - PAD - 32);
      topIds.forEach((id, idx) => {
        placeNode(id, startX + (idx % cols) * (NODE_W + gapX), startY + Math.floor(idx / cols) * (NODE_H + GAP_Y), 'top');
      });
      focusZones.push({ label: 'Detours & Alternatives', x: startX - PAD, y: startY - HEAD_H, w: rowW + PAD * 2, h: rowH + HEAD_H + PAD, color: edgeMeta.detour.color });
    }
    if (bottomIds.length > 0) {
      const gapX = 24, maxCols = bottomIds.length > 12 ? 6 : 4, cols = Math.min(bottomIds.length, maxCols), rows = Math.ceil(bottomIds.length / cols);
      const rowW = cols * NODE_W + (cols - 1) * gapX, rowH = rows * NODE_H + (rows - 1) * GAP_Y;
      const startX = centerX - rowW / 2;
      const baseY = centerY + NODE_H / 2 + ROW_GAP;
      const startY = rowW + PAD * 2 <= innerCorridorW ? baseY : Math.max(baseY, sideMaxY + HEAD_H + 34);
      bottomIds.forEach((id, idx) => {
        placeNode(id, startX + (idx % cols) * (NODE_W + gapX), startY + Math.floor(idx / cols) * (NODE_H + GAP_Y), 'bottom');
      });
      focusZones.push({ label: 'Calls Under the Hood (Runtime Invokes)', x: startX - PAD, y: startY - HEAD_H, w: rowW + PAD * 2, h: rowH + HEAD_H + PAD, color: edgeMeta.invokes.color });
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const id of highlight.nodes) {
      const p = positions.get(id); if (!p) continue;
      minX = Math.min(minX, p.x - 24); minY = Math.min(minY, p.y - 36);
      maxX = Math.max(maxX, p.x + p.w + 24); maxY = Math.max(maxY, p.y + p.h + 24);
    }
    for (const z of focusZones) {
      minX = Math.min(minX, z.x - 16); minY = Math.min(minY, z.y - 16);
      maxX = Math.max(maxX, z.x + z.w + 16); maxY = Math.max(maxY, z.y + z.h + 16);
    }
    return { positions, boxes: [], focusZones, bounds: { minX, minY, maxX, maxY }, isReflow: true };
  }

  function computeHighlightSet(rootId) {
    const nodes = new Set([rootId]), edgeIndexes = new Set();
    const activeEdges = graph.edges.map((e, idx) => ({ e, idx })).filter(({ e }) => state.enabledEdges.has(e.kind));
    if (state.depthMode === '1hop') {
      for (const { e, idx } of activeEdges) {
        if (e.from === rootId || e.to === rootId) { nodes.add(e.from); nodes.add(e.to); edgeIndexes.add(idx); }
      }
      return { nodes, edgeIndexes };
    }
    const forwardQ = [rootId], visitedF = new Set([rootId]);
    while (forwardQ.length > 0) {
      const cur = forwardQ.shift();
      for (const { e, idx } of activeEdges) {
        if (e.from === cur) {
          nodes.add(e.to); edgeIndexes.add(idx);
          if (e.kind !== 'alternative-to' && !visitedF.has(e.to)) { visitedF.add(e.to); forwardQ.push(e.to); }
        }
      }
    }
    const backQ = [rootId], visitedB = new Set([rootId]);
    while (backQ.length > 0) {
      const cur = backQ.shift();
      for (const { e, idx } of activeEdges) {
        if (e.to === cur) {
          nodes.add(e.from); edgeIndexes.add(idx);
          if (e.kind !== 'alternative-to' && !visitedB.has(e.from)) { visitedB.add(e.from); backQ.push(e.from); }
        }
      }
    }
    return { nodes, edgeIndexes };
  }

  function computeCurve(a, b, edge, isReflow) {
    if (isReflow) {
      if (b.focusBand === 'bottom' && a.focusBand !== 'bottom') {
        const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y;
        const dy = Math.max(36, Math.abs(y2 - y1) * 0.48);
        return { d: 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 + dy) + ', ' + x2 + ' ' + (y2 - dy) + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
      }
      if ((a.focusBand === 'center' && b.focusBand === 'top') || (a.focusBand === 'top' && b.focusBand === 'center')) {
        const x1 = a.x + a.w / 2, y1 = a.focusBand === 'center' ? a.y : a.y + a.h;
        const x2 = b.x + b.w / 2, y2 = b.focusBand === 'top' ? b.y + b.h : b.y;
        const dy = Math.max(30, Math.abs(y2 - y1) * 0.48);
        return { d: 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (a.focusBand === 'center' ? y1 - dy : y1 + dy) + ', ' + x2 + ' ' + (b.focusBand === 'top' ? y2 + dy : y2 - dy) + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
      }
    }
    if (!isReflow && a.layer.band === 'spine' && b.layer.band === 'bottom') {
      const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y;
      const dy = Math.max(36, Math.abs(y2 - y1) * 0.5);
      return { d: 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 + dy) + ', ' + x2 + ' ' + (y2 - dy) + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
    }
    if (!isReflow && ((a.layer.band === 'spine' && b.layer.band === 'top') || (a.layer.band === 'top' && b.layer.band === 'spine'))) {
      const x1 = a.x + a.w / 2, y1 = a.layer.band === 'spine' ? a.y : a.y + a.h;
      const x2 = b.x + b.w / 2, y2 = b.layer.band === 'top' ? b.y + b.h : b.y;
      const dy = Math.max(30, Math.abs(y2 - y1) * 0.5);
      return { d: 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (a.layer.band === 'spine' ? y1 - dy : y1 + dy) + ', ' + x2 + ' ' + (b.layer.band === 'top' ? y2 + dy : y2 - dy) + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
    }
    if (!isReflow && Math.abs(a.y - b.y) < 10) {
      const forward = a.x < b.x, dist = Math.abs(b.x - a.x);
      if (dist <= a.w + 50) {
        const x1 = forward ? a.x + a.w : a.x, x2 = forward ? b.x : b.x + b.w, y = a.y + a.h / 2;
        return { d: 'M ' + x1 + ' ' + y + ' L ' + x2 + ' ' + y, mx: (x1 + x2) / 2, my: y - 9 };
      }
      const x1 = a.x + a.w / 2, x2 = b.x + b.w / 2, archAbove = edge.kind !== 'alternative-to';
      const yBase = archAbove ? a.y : a.y + a.h, lift = Math.min(72, 26 + dist * 0.055), cy = archAbove ? yBase - lift : yBase + lift;
      return { d: 'M ' + x1 + ' ' + yBase + ' C ' + x1 + ' ' + cy + ', ' + x2 + ' ' + cy + ', ' + x2 + ' ' + yBase, mx: (x1 + x2) / 2, my: archAbove ? cy + 8 : cy - 8 };
    }
    const forward = a.x + a.w / 2 <= b.x + b.w / 2;
    const x1 = forward ? a.x + a.w : a.x, x2 = forward ? b.x : b.x + b.w, y1 = a.y + a.h / 2, y2 = b.y + b.h / 2;
    const dx = Math.max(46, Math.abs(x2 - x1) * 0.45);
    return { d: 'M ' + x1 + ' ' + y1 + ' C ' + (forward ? x1 + dx : x1 - dx) + ' ' + y1 + ', ' + (forward ? x2 - dx : x2 + dx) + ' ' + y2 + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
  }

  function buildDefsMarkup() {
    const edgeMeta = getEdgeMeta();
    return [
      '<filter id="sgCardShadow" x="-16%" y="-20%" width="132%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#0f172a" flood-opacity="0.09" /></filter>',
      '<filter id="sgActiveShadow" x="-20%" y="-24%" width="140%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#0071e3" flood-opacity="0.18" /></filter>',
      ...Object.entries(edgeMeta).map(([kind, m]) =>
        '<marker id="sg-mk-' + kind + '" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
        '<path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="' + m.color + '" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />' +
        '</marker>'
      ),
      '<filter id="sg-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
    ].join('');
  }

  function initSvg() {
    nodeDomMap.clear();
    svg.innerHTML =
      '<defs id="sg-defs">' + buildDefsMarkup() + '</defs>' +
      '<g id="sg-viewport" transform="translate(' + state.tx + ', ' + state.ty + ') scale(' + state.scale + ')">' +
      '<g id="sg-bands-layer"></g><g id="sg-edges-layer" class="sg-edges-layer"></g><g id="sg-pulses-layer"></g><g id="sg-nodes-layer"></g><g id="sg-labels-layer"></g>' +
      '</g>';

    const nodesLayer = document.getElementById('sg-nodes-layer');
    const layerMap = new Map(graph.layers.map((l) => [l.id, l]));
    for (const node of graph.nodes) {
      const layer = layerMap.get(node.layer);
      const meta = graph.skills[node.id] || {};
      const cmdLabel = '/' + node.id;
      const roleText = formatArrows(node.role || meta.taskGroup || '');
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'sg-node-g no-anim');
      g.setAttribute('data-sg-node', node.id);
      g.setAttribute('data-sg-status', meta.status || 'enabled');
      g.innerHTML =
        '<rect class="sg-node-aura" x="-3" y="-3" width="' + (NODE_W + 6) + '" height="' + (NODE_H + 6) + '" />' +
        '<rect class="sg-node-card" width="' + NODE_W + '" height="' + NODE_H + '" filter="url(#sgCardShadow)" />' +
        '<circle cx="15" cy="19" r="3.2" fill="' + (layer ? layer.color : '#52a9ff') + '" />' +
        '<text class="sg-node-name" x="25" y="23" font-size="' + titleFontSize(cmdLabel.length) + '">' + esc(trunc(cmdLabel, 26)) + '</text>' +
        '<text class="sg-node-role" x="15" y="41">' + esc(trunc(roleText, 30)) + '</text>';
      nodesLayer.appendChild(g);
      nodeDomMap.set(node.id, g);
    }
  }

  function applyViewportTransform() {
    const vp = document.getElementById('sg-viewport');
    if (vp) vp.setAttribute('transform', 'translate(' + state.tx + ', ' + state.ty + ') scale(' + state.scale + ')');
  }

  function animateCamera(targetScale, targetTx, targetTy, durationMs) {
    cancelCameraAnim();
    const startScale = state.scale, startTx = state.tx, startTy = state.ty, startTime = performance.now();
    const dur = durationMs || 400;
    function step(now) {
      const t = Math.min(1, (now - startTime) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      state.scale = startScale + (targetScale - startScale) * ease;
      state.tx = startTx + (targetTx - startTx) * ease;
      state.ty = startTy + (targetTy - startTy) * ease;
      applyViewportTransform();
      if (t < 1) state.cameraAnim = requestAnimationFrame(step);
      else state.cameraAnim = null;
    }
    state.cameraAnim = requestAnimationFrame(step);
  }

  function fitBoundsToView(bounds, animate, maxZoom) {
    const rect = canvasWrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    const padTop = state.selectedId ? 54 : 24, padBottom = 46, padX = 32;
    const availW = Math.max(200, rect.width - padX * 2), availH = Math.max(160, rect.height - padTop - padBottom);
    const bw = Math.max(220, bounds.maxX - bounds.minX), bh = Math.max(140, bounds.maxY - bounds.minY);
    const s = Math.max(0.32, Math.min(maxZoom || 1.12, Math.min(availW / bw, availH / bh)));
    const tx = rect.width / 2 - ((bounds.minX + bounds.maxX) / 2) * s;
    const ty = padTop + availH / 2 - ((bounds.minY + bounds.maxY) / 2) * s;
    if (animate) animateCamera(s, tx, ty);
    else { state.scale = s; state.tx = tx; state.ty = ty; applyViewportTransform(); }
  }

  function fitNodesToView(nodeSet, animate, maxZoom) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const id of nodeSet) {
      const p = activeLayout.positions.get(id);
      if (!p || p.hiddenByCollapse) continue;
      minX = Math.min(minX, p.x - 24); minY = Math.min(minY, p.y - 36);
      maxX = Math.max(maxX, p.x + p.w + 24); maxY = Math.max(maxY, p.y + p.h + 24);
    }
    for (const z of activeLayout.focusZones) {
      minX = Math.min(minX, z.x - 14); minY = Math.min(minY, z.y - 14);
      maxX = Math.max(maxX, z.x + z.w + 14); maxY = Math.max(maxY, z.y + z.h + 14);
    }
    if (!Number.isFinite(minX)) { fitBoundsToView(activeLayout.bounds, animate, 1.08); return; }
    fitBoundsToView({ minX, minY, maxX, maxY }, animate, maxZoom || 1.15);
  }

  function syncToolbarControls() {
    const reflowBtn = document.getElementById('sg-lens-reflow');
    const inplaceBtn = document.getElementById('sg-lens-inplace');
    if (reflowBtn) reflowBtn.classList.toggle('active', state.focusLens === 'reflow');
    if (inplaceBtn) inplaceBtn.classList.toggle('active', state.focusLens === 'inplace');

    const d1Btn = document.getElementById('sg-depth-1');
    const dFullBtn = document.getElementById('sg-depth-full');
    if (d1Btn) d1Btn.classList.toggle('active', state.depthMode === '1hop');
    if (dFullBtn) dFullBtn.classList.toggle('active', state.depthMode === 'full');

    const searchInput = document.getElementById('sg-search');
    if (searchInput && searchInput.value !== state.search) {
      searchInput.value = state.search;
    }
  }

  function renderGraph(options) {
    const opts = options || {};
    const edgeMeta = getEdgeMeta();
    const defsEl = document.getElementById('sg-defs');
    if (defsEl) defsEl.innerHTML = buildDefsMarkup();

    const baseLayout = computeBaseLayout();
    const selectedHighlight = state.selectedId ? computeHighlightSet(state.selectedId) : null;
    const hoverHighlight = !state.selectedId && state.hoveredId ? computeHighlightSet(state.hoveredId) : null;
    const highlight = selectedHighlight || hoverHighlight;
    const useReflow = Boolean(selectedHighlight && state.focusLens === 'reflow');

    activeLayout = useReflow ? computeFocusReflowLayout(state.selectedId, selectedHighlight, baseLayout) : baseLayout;

    const focusBanner = document.getElementById('sg-focus-banner');
    if (state.selectedId && selectedHighlight) {
      focusBanner.classList.remove('hidden');
      document.getElementById('sg-focus-name').textContent = '/' + state.selectedId;
      const count = selectedHighlight.nodes.size - 1;
      document.getElementById('sg-focus-stats').textContent = count + ' connected \xB7 ' + (useReflow ? 'Focus Reflow' : 'Map');
    } else {
      focusBanner.classList.add('hidden');
    }

    const bandsLayer = document.getElementById('sg-bands-layer');
    if (activeLayout.isReflow) {
      bandsLayer.innerHTML = activeLayout.focusZones.map((z) =>
        '<g><rect class="sg-focus-zone-bg" x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="' + z.h + '" />' +
        '<circle cx="' + (z.x + 16) + '" cy="' + (z.y + 18) + '" r="4" fill="' + z.color + '" />' +
        '<text class="sg-band-title" x="' + (z.x + 26) + '" y="' + (z.y + 22) + '">' + esc(formatArrows(z.label)) + '</text></g>'
      ).join('');
    } else {
      bandsLayer.innerHTML = activeLayout.boxes.map((b) => {
        const collapsible = b.layer.band === 'bottom' && b.count > 8;
        const hint = collapsible ? (b.collapsed ? '\u25B8 Expand ' + b.count + ' skills' : '\u25BE Collapse') : b.count + (b.count === 1 ? ' skill' : ' skills');
        return '<g><rect class="sg-band-bg" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" />' +
          '<g class="' + (collapsible ? 'sg-band-header' : '') + '"' + (collapsible ? ' data-sg-toggle-layer="' + esc(b.layer.id) + '"' : '') + '>' +
          '<circle cx="' + (b.x + 18) + '" cy="' + (b.y + 19) + '" r="4" fill="' + b.layer.color + '" />' +
          '<text class="sg-band-title" x="' + (b.x + 29) + '" y="' + (b.y + 23) + '">' + esc(formatArrows(b.layer.label)) + '</text>' +
          '<text class="sg-band-sub" x="' + (b.x + b.w - 16) + '" y="' + (b.y + 23) + '" text-anchor="end">' + esc(hint) + '</text></g></g>';
      }).join('');
    }

    const q = state.search.trim().toLowerCase();
    for (const node of graph.nodes) {
      const g = nodeDomMap.get(node.id);
      const pos = activeLayout.positions.get(node.id);
      if (!g || !pos) continue;
      const meta = graph.skills[node.id] || {};
      const matches = !q || node.id.toLowerCase().includes(q) || (node.role || '').toLowerCase().includes(q) || (meta.summary || '').toLowerCase().includes(q);
      g.classList.toggle('no-anim', Boolean(opts.instantNodes));
      g.style.transform = 'translate(' + pos.x + 'px, ' + pos.y + 'px)';
      let stateCls = '';
      if (pos.hiddenByCollapse) stateCls = 'faded-away';
      else if (selectedHighlight) {
        if (state.selectedId === node.id) stateCls = 'selected';
        else if (!selectedHighlight.nodes.has(node.id)) stateCls = 'faded-away';
      } else if (hoverHighlight) {
        if (!hoverHighlight.nodes.has(node.id)) stateCls = 'dimmed';
      } else if (!matches) stateCls = 'dimmed';
      g.classList.remove('selected', 'dimmed', 'faded-away');
      if (stateCls) g.classList.add(stateCls);
      const cardRect = g.querySelector('.sg-node-card');
      if (cardRect) {
        cardRect.setAttribute('filter', state.selectedId === node.id ? 'url(#sgActiveShadow)' : 'url(#sgCardShadow)');
      }
    }

    const edgePaths = [], edgePulses = [], edgeLabels = [];
    const focusId = state.selectedId || state.hoveredId;
    graph.edges.forEach((edge, idx) => {
      if (!state.enabledEdges.has(edge.kind)) return;
      const a = activeLayout.positions.get(edge.from), b = activeLayout.positions.get(edge.to);
      if (!a || !b || a.hiddenByCollapse || b.hiddenByCollapse) return;
      if (selectedHighlight && !selectedHighlight.edgeIndexes.has(idx)) return;
      const em = edgeMeta[edge.kind];
      let cls = 'subtle', animate = false, showLabel = false;
      if (highlight) {
        if (highlight.edgeIndexes.has(idx)) { cls = 'active'; animate = true; showLabel = edge.from === focusId || edge.to === focusId; }
        else cls = 'dimmed';
      } else if (q) {
        cls = edge.from.toLowerCase().includes(q) || edge.to.toLowerCase().includes(q) ? 'active' : 'dimmed';
      } else {
        cls = edge.kind === 'flows-into' ? 'active' : 'subtle';
      }
      const c = computeCurve(a, b, edge, activeLayout.isReflow);
      const sw = cls === 'active' ? em.width + 0.3 : em.width;
      const markerAttr = edge.kind === 'invokes' ? '' : ' marker-end="url(#sg-mk-' + edge.kind + ')"';
      edgePaths.push('<path class="sg-edge-base ' + cls + '" d="' + c.d + '" stroke="' + em.color + '" stroke-width="' + sw + '" stroke-dasharray="' + em.dash + '"' + markerAttr + ' />');
      if (animate) {
        edgePaths.push('<path class="sg-edge-flow" d="' + c.d + '" stroke="#ffffff" stroke-width="' + (sw + 0.3) + '" opacity="0.55" />');
        edgePulses.push('<circle r="4" fill="' + em.color + '" filter="url(#sg-glow)"><animateMotion dur="' + (edge.kind === 'invokes' ? '1.35s' : '1.7s') + '" repeatCount="indefinite" path="' + c.d + '" /></circle>');
      }
      if (showLabel && edge.label) {
        const lblStr = trunc(formatArrows(edge.label), 24);
        const lw = Math.min(138, Math.max(56, lblStr.length * 5.4 + 16));
        edgeLabels.push('<g transform="translate(' + c.mx + ', ' + c.my + ')"><rect class="sg-edge-label-bg" x="' + (-lw / 2) + '" y="-9.5" width="' + lw + '" height="19" /><text class="sg-edge-label-txt" y="3.2">' + esc(lblStr) + '</text></g>');
      }
    });

    const layoutKey = (useReflow ? 'reflow|' + state.selectedId : 'base') + '|' + state.depthMode + '|' + [...state.collapsedLayers].sort().join(',');
    const layoutMoved = !opts.instantNodes && state.lastLayoutKey !== '' && state.lastLayoutKey !== layoutKey;
    state.lastLayoutKey = layoutKey;

    const edgesEl = document.getElementById('sg-edges-layer');
    const pulsesEl = document.getElementById('sg-pulses-layer');
    const labelsEl = document.getElementById('sg-labels-layer');
    edgesEl.innerHTML = edgePaths.join('');
    pulsesEl.innerHTML = edgePulses.join('');
    labelsEl.innerHTML = edgeLabels.join('');

    clearTimeout(state.edgeSettleTimer);
    if (layoutMoved) {
      edgesEl.classList.add('settling'); pulsesEl.style.opacity = '0'; labelsEl.style.opacity = '0';
      state.edgeSettleTimer = setTimeout(() => { edgesEl.classList.remove('settling'); pulsesEl.style.opacity = '1'; labelsEl.style.opacity = '1'; }, 190);
    } else {
      edgesEl.classList.remove('settling'); pulsesEl.style.opacity = '1'; labelsEl.style.opacity = '1';
    }

    if (opts.autoFit) {
      if (selectedHighlight) fitNodesToView(selectedHighlight.nodes, true, 1.15);
      else fitBoundsToView(activeLayout.bounds, true, 1.08);
    }
  }

  function renderInspector() {
    const drawer = document.getElementById('sg-inspector');
    if (!state.selectedId) { drawer.classList.add('hidden'); return; }
    const id = state.selectedId;
    const node = graph.nodes.find((n) => n.id === id);
    const meta = graph.skills[id] || {};
    if (!node) return;
    drawer.classList.remove('hidden');
    document.getElementById('sg-ins-name').textContent = '/' + id;
    const roleEl = document.getElementById('sg-ins-role');
    if (roleEl) roleEl.textContent = formatArrows(node.role || meta.taskGroup || '');

    const invokes = graph.edges.filter((e) => e.from === id && e.kind === 'invokes');
    const calledBy = graph.edges.filter((e) => e.to === id && e.kind === 'invokes');
    const upstream = graph.edges.filter((e) => e.to === id && e.kind === 'flows-into');
    const downstream = graph.edges.filter((e) => e.from === id && e.kind === 'flows-into');
    const detours = graph.edges.filter((e) => (e.from === id || e.to === id) && e.kind === 'detour');
    const requires = graph.edges.filter((e) => e.from === id && e.kind === 'requires');
    const alts = graph.edges.filter((e) => (e.from === id || e.to === id) && e.kind === 'alternative-to');
    const chips = (list, targetFn) => '<div class="sg-pivot-chips">' + list.map((e) => {
      const t = targetFn(e);
      return '<button class="sg-pivot-chip" data-sg-pivot="' + esc(t) + '">/' + esc(t) + ' <span class="sg-pivot-tag">' + esc(formatArrows(e.label)) + '</span></button>';
    }).join('') + '</div>';

    document.getElementById('sg-ins-body').innerHTML =
      '<p class="lw-why-text">' + esc(meta.summary || 'No summary stored.') + '</p>' +
      (invokes.length ? '<div><div class="sg-sec-title">Calls Internally</div>' + chips(invokes, (e) => e.to) + '</div>' : '') +
      (calledBy.length ? '<div><div class="sg-sec-title">Invoked By (' + calledBy.length + ')</div>' + chips(calledBy, (e) => e.from) + '</div>' : '') +
      (upstream.length ? '<div><div class="sg-sec-title">Before This</div>' + chips(upstream, (e) => e.from) + '</div>' : '') +
      (downstream.length ? '<div><div class="sg-sec-title">Next Steps</div>' + chips(downstream, (e) => e.to) + '</div>' : '') +
      (detours.length ? '<div><div class="sg-sec-title">Detours</div>' + chips(detours, (e) => (e.from === id ? e.to : e.from)) + '</div>' : '') +
      (requires.length ? '<div><div class="sg-sec-title">Prerequisite</div>' + chips(requires, (e) => e.to) + '</div>' : '') +
      (alts.length ? '<div><div class="sg-sec-title">Alternatives</div>' + chips(alts, (e) => (e.from === id ? e.to : e.from)) + '</div>' : '') +
      (meta.whenToUse && meta.whenToUse.length ? '<div><div class="sg-sec-title">When to Use</div><ul class="lw-detail-list">' + meta.whenToUse.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul></div>' : '') +
      (meta.howItWorks && meta.howItWorks.length ? '<div><div class="sg-sec-title">How It Works</div><ol class="lw-detail-list">' + meta.howItWorks.map((h) => '<li>' + esc(h) + '</li>').join('') + '</ol></div>' : '');

    const openBtn = document.getElementById('sg-ins-open');
    if (openBtn) openBtn.disabled = !meta.scopeId;
  }

  function exitFocus(animate) {
    state.selectedId = null;
    state.hoveredId = null;
    persistGraphState();
    renderInspector();
    requestAnimationFrame(() => {
      renderGraph({ autoFit: animate });
      if (!animate) fitBoundsToView(activeLayout.bounds, false, 1.08);
    });
  }

  function focusSkill(nodeId) {
    const node = graph.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    state.hoveredId = null;
    state.selectedId = nodeId;
    if (state.focusLens === 'inplace') state.collapsedLayers.delete(node.layer);
    persistGraphState();
    renderInspector();
    requestAnimationFrame(() => {
      renderGraph({ autoFit: true });
    });
  }

  document.addEventListener('click', (e) => {
    const pivot = e.target.closest('[data-sg-pivot]');
    if (pivot) {
      const rulesBox = document.getElementById('sg-rules-box');
      if (rulesBox) rulesBox.classList.add('hidden');
      focusSkill(pivot.getAttribute('data-sg-pivot'));
    }
  });

  svg.addEventListener('click', (e) => {
    const tl = e.target.closest('[data-sg-toggle-layer]');
    if (tl) {
      const lid = tl.getAttribute('data-sg-toggle-layer');
      if (state.collapsedLayers.has(lid)) state.collapsedLayers.delete(lid); else state.collapsedLayers.add(lid);
      renderGraph({ autoFit: true });
      return;
    }
    const nodeEl = e.target.closest('.sg-node-g');
    if (nodeEl) {
      const id = nodeEl.getAttribute('data-sg-node');
      if (state.selectedId === id) exitFocus(true); else focusSkill(id);
    } else if (state.panMoved) {
      state.panMoved = false;
    } else if (state.selectedId) {
      exitFocus(true);
    }
  });

  svg.addEventListener('mouseover', (e) => {
    if (state.selectedId) return;
    const nodeEl = e.target.closest('.sg-node-g');
    const next = nodeEl ? nodeEl.getAttribute('data-sg-node') : null;
    if (next !== state.hoveredId) { state.hoveredId = next; renderGraph(); }
  });

  document.getElementById('sg-edge-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.sg-edge-chip');
    if (!chip) return;
    const kind = chip.getAttribute('data-edge');
    if (state.enabledEdges.has(kind)) { state.enabledEdges.delete(kind); chip.classList.add('off'); }
    else { state.enabledEdges.add(kind); chip.classList.remove('off'); }
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });

  document.getElementById('sg-lens-reflow').addEventListener('click', () => {
    state.focusLens = 'reflow';
    syncToolbarControls();
    persistGraphState();
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-lens-inplace').addEventListener('click', () => {
    state.focusLens = 'inplace';
    if (state.selectedId) {
      const n = graph.nodes.find((x) => x.id === state.selectedId);
      if (n) state.collapsedLayers.delete(n.layer);
    }
    syncToolbarControls();
    persistGraphState();
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-depth-1').addEventListener('click', () => {
    state.depthMode = '1hop';
    syncToolbarControls();
    persistGraphState();
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-depth-full').addEventListener('click', () => {
    state.depthMode = 'full';
    syncToolbarControls();
    persistGraphState();
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-search').addEventListener('input', (e) => {
    state.search = e.target.value;
    persistGraphState();
    renderGraph();
  });

  const rulesBtn = document.getElementById('sg-btn-rules');
  if (rulesBtn) {
    rulesBtn.addEventListener('click', () => {
      const box = document.getElementById('sg-rules-box');
      if (box) box.classList.toggle('hidden');
    });
  }
  const closeRulesBtn = document.getElementById('sg-close-rules');
  if (closeRulesBtn) {
    closeRulesBtn.addEventListener('click', () => {
      const box = document.getElementById('sg-rules-box');
      if (box) box.classList.add('hidden');
    });
  }
  document.getElementById('sg-btn-mermaid').addEventListener('click', () => {
    if (vscodeApi) vscodeApi.postMessage({ type: 'copyText', text: graph.mermaid });
  });
  document.getElementById('sg-back-full').addEventListener('click', () => {
    exitFocus(true);
  });
  document.getElementById('sg-ins-close').addEventListener('click', () => {
    exitFocus(true);
  });
  document.getElementById('sg-ins-open').addEventListener('click', () => {
    if (!state.selectedId || !vscodeApi) return;
    const meta = graph.skills[state.selectedId];
    if (meta && meta.scopeId) {
      vscodeApi.postMessage({ type: 'openSkillInspector', scopeId: meta.scopeId, skillName: state.selectedId });
    }
  });

  canvasWrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    cancelCameraAnim();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const rect = canvasWrap.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const nextScale = Math.max(0.28, Math.min(2.2, state.scale * factor));
    state.tx = mx - (mx - state.tx) * (nextScale / state.scale);
    state.ty = my - (my - state.ty) * (nextScale / state.scale);
    state.scale = nextScale;
    applyViewportTransform();
  }, { passive: false });

  canvasWrap.addEventListener('mousedown', (e) => {
    if (e.target.closest('.sg-node-g') || e.target.closest('.sg-cam-hud') || e.target.closest('.sg-focus-banner') || e.target.closest('.sg-rules-box') || e.target.closest('[data-sg-toggle-layer]')) return;
    cancelCameraAnim();
    state.panning = true; state.panMoved = false;
    state.panDownX = e.clientX; state.panDownY = e.clientY;
    state.panStartX = e.clientX - state.tx; state.panStartY = e.clientY - state.ty;
    canvasWrap.classList.add('panning');
  });
  window.addEventListener('mousemove', (e) => {
    if (!state.panning) return;
    if (Math.hypot(e.clientX - state.panDownX, e.clientY - state.panDownY) > 4) state.panMoved = true;
    state.tx = e.clientX - state.panStartX; state.ty = e.clientY - state.panStartY;
    applyViewportTransform();
  });
  window.addEventListener('mouseup', () => { state.panning = false; canvasWrap.classList.remove('panning'); });

  document.getElementById('sg-zoom-in').addEventListener('click', () => {
    animateCamera(Math.min(2.2, state.scale * 1.2), state.tx, state.ty, 180);
  });
  document.getElementById('sg-zoom-out').addEventListener('click', () => {
    animateCamera(Math.max(0.28, state.scale * 0.82), state.tx, state.ty, 180);
  });
  document.getElementById('sg-zoom-fit').addEventListener('click', () => {
    if (state.selectedId) fitNodesToView(computeHighlightSet(state.selectedId).nodes, true, 1.15);
    else fitBoundsToView(activeLayout.bounds, true, 1.08);
  });

  window.addEventListener('keydown', (e) => {
    if (!isGraphPanelVisible()) return;
    if (e.key === 'Escape') {
      const rulesBox = document.getElementById('sg-rules-box');
      if (rulesBox && !rulesBox.classList.contains('hidden')) {
        rulesBox.classList.add('hidden');
        return;
      }
      if (state.selectedId) exitFocus(true);
    }
  });
  window.addEventListener('skillbase:graph-tab-shown', () => {
    requestAnimationFrame(() => {
      if (state.selectedId) fitNodesToView(computeHighlightSet(state.selectedId).nodes, false, 1.15);
      else fitBoundsToView(activeLayout.bounds, false, 1.08);
    });
  });

  globalThis.addEventListener('message', (event) => {
    const msg = event && event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
    if (msg.namespace && msg.namespace !== graph.namespace) return;
    if (!Array.isArray(msg.skills)) return;

    for (const item of msg.skills) {
      if (!item || typeof item.name !== 'string' || typeof item.status !== 'string') continue;
      const meta = graph.skills[item.name];
      if (!meta) continue;
      if (item.scopeId && meta.scopeId && meta.scopeId !== item.scopeId) continue;
      meta.status = item.status;
      const nodeEl = nodeDomMap.get(item.name);
      if (nodeEl) {
        nodeEl.setAttribute('data-sg-status', item.status);
      }
    }
  });

  if (typeof MutationObserver === 'function') {
    const themeObserver = new MutationObserver(() => {
      renderGraph({ instantNodes: true, autoFit: false });
    });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  initSvg();
  syncToolbarControls();
  renderInspector();
  renderGraph({ instantNodes: true, autoFit: false });
  requestAnimationFrame(() => {
    if (state.selectedId) fitNodesToView(computeHighlightSet(state.selectedId).nodes, false, 1.15);
    else fitBoundsToView(activeLayout.bounds, false, 1.08);
  });
})();
<\/script>`;
  }

  // packages/vscode/src/SkillsDirectoryWebviewRenderer.ts
  function sortTaskGroups(groups) {
    return [...groups].sort((a, b) => {
      if (a === "Uncategorized") return 1;
      if (b === "Uncategorized") return -1;
      return a.localeCompare(b);
    });
  }
  function buildSkillsDirectoryPayload(guideResult, graphResult) {
    const graph = graphResult?.graph ?? null;
    const hasJourneys = Boolean(graph && graph.journeys.length > 0);
    const roleBySkill = /* @__PURE__ */ new Map();
    const invokedSet = /* @__PURE__ */ new Set();
    if (graph !== null) {
      for (const node of graph.nodes) {
        if (node.role.trim().length > 0) {
          roleBySkill.set(node.id, node.role);
        }
      }
      for (const edge of graph.edges) {
        if (edge.kind === "invokes") {
          invokedSet.add(edge.to);
        }
      }
    }
    const dedupedSkills = /* @__PURE__ */ new Map();
    for (const skill of guideResult.skills) {
      const key = `${skill.scopeId}\0${skill.name}`;
      const existing = dedupedSkills.get(key);
      if (existing === void 0 || skill.physicalState === "active") {
        dedupedSkills.set(key, skill);
      }
    }
    const items = [...dedupedSkills.values()].map((skill) => ({
      name: skill.name,
      scopeId: skill.scopeId,
      status: skill.status,
      invocationMode: skill.invocationMode,
      taskGroup: skill.explanation?.taskGroup ?? "Uncategorized",
      role: roleBySkill.get(skill.name) ?? null,
      isInternal: skill.invocationMode === "model-only" || invokedSet.has(skill.name),
      summary: skill.explanation?.summary ?? skill.description ?? "No explanation yet."
    }));
    return {
      namespace: guideResult.namespace,
      defaultWorkflowOpen: !hasJourneys,
      skills: items
    };
  }
  function renderSkillCardHtml(item, showTaskGroup = false) {
    const statusCls = item.status === "conflict" ? "conflict" : item.status === "enabled" ? "enabled" : "";
    const statusTxt = item.status === "conflict" ? "Conflict" : item.status === "enabled" ? "Enabled" : "Disabled";
    const statusAction = item.status === "conflict" ? "openSkillInspector" : "toggleSkill";
    const statusTitle = item.status === "conflict" ? "Resolve active/disabled conflict in Skill Inspector" : "Click to toggle enabled/disabled";
    const roleLabel = formatArrows(item.role ?? item.taskGroup);
    return `<div class="sk-card ${item.status === "disabled" ? "is-disabled" : ""}" data-open-skill-card="1" data-scope-id="${escapeHtml(item.scopeId)}" data-skill-name="${escapeHtml(item.name)}" role="button" tabindex="0">
    <div class="sk-card-top">
      <span class="sk-card-name">/${escapeHtml(item.name)}</span>
      <button class="sk-status-pill ${statusCls}" data-action="${statusAction}" data-scope-id="${escapeHtml(item.scopeId)}" data-skill-name="${escapeHtml(item.name)}" title="${escapeHtml(statusTitle)}">
        <span class="status-dot ${item.status}"></span>${statusTxt}
      </button>
    </div>
    <div class="sk-card-sub">
      <span>${escapeHtml(roleLabel)}</span>
      ${item.isInternal ? '<span class="sk-inv-tag">Internal helper</span>' : ""}
    </div>
    <p class="sk-card-summary">${escapeHtml(item.summary)}</p>
    <div class="sk-card-foot">
      ${showTaskGroup ? `<span class="sk-card-produces" title="${escapeHtml(item.taskGroup)}">${escapeHtml(item.taskGroup)}</span>` : ""}
      <span class="sk-card-cta">Inspect \u2192</span>
    </div>
  </div>`;
  }
  var SKILLS_DIRECTORY_STYLES = `
:root {
  --sk-ok: #4ec9b0;
  --sk-ok-tint: rgba(78, 201, 176, 0.14);
  --sk-ok-border: rgba(78, 201, 176, 0.34);
  --sk-err: var(--vscode-errorForeground, #f14c4c);
  --sk-err-tint: rgba(241, 76, 76, 0.14);
  --sk-err-border: rgba(241, 76, 76, 0.42);
}
body.vscode-light {
  --sk-ok: #0d9488;
  --sk-ok-tint: rgba(13, 148, 136, 0.11);
  --sk-ok-border: rgba(13, 148, 136, 0.34);
  --sk-err: var(--vscode-errorForeground, #d1242f);
  --sk-err-tint: rgba(209, 36, 47, 0.09);
  --sk-err-border: rgba(209, 36, 47, 0.38);
}

.sk-scroll-pane {
  flex: 1;
  overflow-y: auto;
  padding: 22px 26px 44px;
  background: var(--lw-bg);
}
.sk-container {
  max-width: 1040px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sk-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.sk-search-wrap {
  position: relative;
  flex: 1 1 240px;
  max-width: 380px;
}
.sk-search-icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  color: var(--lw-ink-muted);
  pointer-events: none;
}
.sk-search {
  width: 100%;
  background: var(--lw-surface);
  color: var(--lw-ink);
  border: 1px solid var(--lw-border);
  border-radius: 10px;
  padding: 7px 12px 7px 32px;
  font-size: 12.5px;
  outline: none;
  box-shadow: var(--lw-shadow-sm);
  transition: border-color 150ms ease;
}
.sk-search::placeholder { color: var(--lw-ink-muted); }
.sk-search:focus { border-color: var(--lw-accent); }

.sk-group-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sk-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 550;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}
.sk-pill-btn:hover {
  border-color: var(--lw-border-strong);
  color: var(--lw-ink);
  background: var(--lw-surface);
}
.sk-pill-btn.active {
  background: var(--lw-accent);
  border-color: transparent;
  color: #ffffff;
}
.sk-pill-cnt {
  font-size: 11px;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}

.sk-learn-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--lw-border);
  background: var(--lw-card-bg);
  font-size: 12.5px;
  color: var(--lw-ink-secondary);
}
.sk-learn-link {
  background: transparent;
  border: none;
  padding: 0;
  color: var(--lw-accent);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.sk-learn-link:hover {
  text-decoration: underline;
}
.sk-wf-card {
  border-radius: 14px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  overflow: hidden;
  box-shadow: var(--lw-shadow-sm);
}
.sk-wf-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 15px;
  border: none;
  border-radius: 0;
  background: transparent;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--lw-ink);
  cursor: pointer;
}
.sk-wf-toggle:hover { background: var(--lw-surface-muted); }
.sk-wf-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.sk-wf-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
}
.sk-wf-chevron {
  width: 14px;
  height: 14px;
  transition: transform 200ms var(--lw-ease);
  flex: none;
}
.sk-wf-card.is-open .sk-wf-chevron { transform: rotate(180deg); }
.sk-wf-list {
  border-top: 1px solid var(--lw-border);
  padding: 12px 15px 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.sk-wf-list[hidden] { display: none; }
.sk-wf-step {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--lw-ink-secondary);
}
.sk-wf-num {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  margin-top: 1px;
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.sk-wf-step .workflow-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  margin: 0 2px;
  border-radius: 6px;
  border: 1px solid var(--lw-accent-ring);
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
  font-family: var(--lw-font-mono);
  font-size: 11.5px;
  font-weight: 600;
  vertical-align: baseline;
}
.sk-wf-step .workflow-chip:hover {
  background: var(--lw-accent);
  color: #ffffff;
  border-color: transparent;
}

.sk-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sk-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--lw-border);
}
.sk-section-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
}
.sk-section-cnt {
  font-size: 11.5px;
  color: var(--lw-ink-muted);
}
.sk-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(296px, 1fr));
  gap: 12px;
}
.sk-card {
  text-align: left;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  box-shadow: var(--lw-shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 7px;
  cursor: pointer;
  transition: transform 180ms var(--lw-ease), border-color 150ms ease, box-shadow 180ms var(--lw-ease);
}
.sk-card:hover {
  transform: translateY(-1px);
  border-color: var(--lw-accent-ring);
  box-shadow: var(--lw-shadow-lg);
}
.sk-card.is-disabled { opacity: 0.72; }
.sk-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.sk-card-name {
  font-family: var(--lw-font-mono);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--lw-ink);
  word-break: break-word;
  line-height: 1.3;
}
.sk-status-pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface-muted);
  color: var(--lw-ink-muted);
  cursor: pointer;
}
.sk-status-pill:hover {
  border-color: var(--lw-border-strong);
  color: var(--lw-ink);
  background: var(--lw-control-btn-bg);
}
.sk-status-pill.enabled {
  background: var(--sk-ok-tint);
  border-color: var(--sk-ok-border);
  color: var(--sk-ok);
}
.sk-status-pill.enabled:hover {
  background: var(--sk-ok-tint);
  border-color: var(--sk-ok);
  color: var(--sk-ok);
}
.sk-status-pill.conflict {
  background: var(--sk-err-tint);
  border-color: var(--sk-err-border);
  color: var(--sk-err);
}
.sk-status-pill.conflict:hover {
  background: var(--sk-err-tint);
  border-color: var(--sk-err);
  color: var(--sk-err);
}
.status-dot.enabled { background: var(--sk-ok); }
.status-dot.disabled { background: var(--lw-ink-muted); }
.status-dot.conflict { background: var(--sk-err); }
.sk-card-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--lw-accent);
  font-weight: 550;
}
.sk-inv-tag {
  font-size: 10px;
  font-weight: 650;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--lw-helper-soft);
  color: var(--lw-helper);
  border: 1px solid var(--lw-helper-border);
}
.sk-card-summary {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--lw-ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.sk-card-foot {
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px solid var(--lw-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.sk-card-produces {
  color: var(--lw-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.sk-card-cta {
  margin-left: auto;
  flex: none;
  color: var(--lw-accent);
  font-weight: 600;
  opacity: 0.78;
  transition: opacity 140ms ease;
}
.sk-card:hover .sk-card-cta {
  margin-left: auto; opacity: 1; }
.sk-empty {
  padding: 28px 20px;
  border-radius: 14px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  text-align: center;
  color: var(--lw-ink-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
`;
  function renderSkillsDirectorySection(input) {
    const { guideResult, graphResult, allSkills, linkifyStep } = input;
    const { namespace, guide, skills } = guideResult;
    const setupCmd = `/skillbase-setup ${namespace}`;
    const hasGraph = graphResult?.graph !== null && graphResult?.graph !== void 0;
    const payload = buildSkillsDirectoryPayload(guideResult, graphResult);
    const skillsByName = indexSkillsByWorkspacePrecedence(allSkills);
    const missingCount = skills.filter((s) => s.explanationStatus === "missing").length;
    const staleCount = skills.filter((s) => s.explanationStatus === "stale").length;
    const noGraphBanner = !hasGraph ? `<div class="banner banner-warn" style="margin-top:0;">
        <span>No Skill Graph stored for <code>${escapeHtml(namespace)}</code> yet. Run <code>${escapeHtml(setupCmd)}</code> in your harness to unlock <strong>Learn</strong> walkthroughs and the interactive <strong>Graph</strong>.</span>
        <button class="primary" data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
      </div>` : "";
    const guideBanner = hasGraph && (guide === null || missingCount > 0 || staleCount > 0) ? `<div class="banner banner-warn" style="margin-top:0;">
          <span>${guide === null ? "No Namespace Guide metadata stored yet." : `${missingCount} missing, ${staleCount} stale explanations.`} Run <code>${escapeHtml(setupCmd)}</code> to update.</span>
          <button data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
        </div>` : "";
    const groupCounts = /* @__PURE__ */ new Map();
    const byGroup = /* @__PURE__ */ new Map();
    for (const item of payload.skills) {
      groupCounts.set(item.taskGroup, (groupCounts.get(item.taskGroup) ?? 0) + 1);
      const list = byGroup.get(item.taskGroup) ?? [];
      list.push(item);
      byGroup.set(item.taskGroup, list);
    }
    const sortedGroups = sortTaskGroups([...groupCounts.keys()]);
    const wfSteps = guide?.suggestedWorkflow ?? [];
    const wfOpen = payload.defaultWorkflowOpen;
    const hasJourneys = (graphResult?.graph?.journeys.length ?? 0) > 0;
    const workflowDisclosure = hasJourneys ? `<div class="sk-learn-cta" id="sk-learn-cta">
        <span>Step-by-step walkthroughs are available in the Learn tab.</span>
        <button type="button" class="sk-learn-link" data-switch-seg="learn">Open Learn walkthrough \u2192</button>
      </div>` : wfSteps.length > 0 ? `<div class="sk-wf-card ${wfOpen ? "is-open" : ""}" id="sk-wf-card">
          <button class="sk-wf-toggle" data-toggle-wf="1" aria-expanded="${wfOpen ? "true" : "false"}">
            <span class="sk-wf-left"><span>Suggested Workflow</span><span class="sk-wf-badge">${wfSteps.length} ${wfSteps.length === 1 ? "step" : "steps"}</span></span>
            <svg class="sk-wf-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div id="sk-wf-list" class="sk-wf-list"${wfOpen ? "" : " hidden"}>
            ${wfSteps.map(
      (step, index) => `<div class="sk-wf-step"><span class="sk-wf-num">${index + 1}</span><span>${linkifyStep(step, skillsByName)}</span></div>`
    ).join("")}
          </div>
        </div>` : "";
    const initialGridHtml = payload.skills.length === 0 ? `<div class="sk-empty"><span>No skills found in this namespace.</span></div>` : sortedGroups.map((group) => {
      const list = [...byGroup.get(group) ?? []].sort(
        (a, b) => a.name.localeCompare(b.name)
      );
      return `<section class="sk-section">
              <div class="sk-section-head">
                <span class="sk-section-title">${escapeHtml(group)}</span>
                <span class="sk-section-cnt">${list.length} ${list.length === 1 ? "skill" : "skills"}</span>
              </div>
              <div class="sk-grid">${list.map((item) => renderSkillCardHtml(item, false)).join("")}</div>
            </section>`;
    }).join("");
    return `<div class="sk-scroll-pane"><div class="sk-container" id="skills-dir-root">
    ${noGraphBanner}
    ${guideBanner}

    <div class="sk-filter-bar">
      <div class="sk-search-wrap">
        <svg class="sk-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="sk-search" class="sk-search" type="search" placeholder="Filter ${payload.skills.length} skills by name, role, or summary..." />
      </div>
      <div class="sg-seg" role="group" aria-label="Invocation filter">
        <button class="sg-seg-btn active" data-sk-mode="all">All</button>
        <button class="sg-seg-btn" data-sk-mode="user">You invoke</button>
        <button class="sg-seg-btn" data-sk-mode="internal">Internal</button>
      </div>
    </div>

    <div class="sk-group-pills" id="sk-group-pills">
      <button class="sk-pill-btn active" data-tg="ALL">All <span class="sk-pill-cnt">${payload.skills.length}</span></button>
      ${sortedGroups.map(
      (g) => `<button class="sk-pill-btn" data-tg="${escapeHtml(g)}">${escapeHtml(g)} <span class="sk-pill-cnt">${groupCounts.get(g) ?? 0}</span></button>`
    ).join("")}
    </div>

    ${workflowDisclosure}

    <div id="skills-grid-body">${initialGridHtml}</div>
  </div></div>`;
  }
  function renderSkillsDirectoryScript(guideResult, graphResult, nonce) {
    const payload = buildSkillsDirectoryPayload(guideResult, graphResult);
    const jsonLiteral = serializeSafeInlineJson(payload);
    return `<script nonce="${escapeHtml(nonce)}">
(function () {
  const data = ${jsonLiteral};
  const root = document.getElementById('skills-dir-root');
  const gridBody = document.getElementById('skills-grid-body');
  if (!root || !gridBody) return;

  const vscodeApi = globalThis.__skillbaseVsCodeApi || (typeof acquireVsCodeApi === 'function' ? (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi()) : null);
  const savedRaw = vscodeApi && typeof vscodeApi.getState === 'function' ? vscodeApi.getState() : null;
  const saved = savedRaw && typeof savedRaw === 'object' && (!savedRaw.namespace || savedRaw.namespace === data.namespace) ? savedRaw : null;

  const state = {
    skillsSearch: saved && typeof saved.skillsSearch === 'string' ? saved.skillsSearch : '',
    skillsMode: saved && (saved.skillsMode === 'all' || saved.skillsMode === 'user' || saved.skillsMode === 'internal') ? saved.skillsMode : 'all',
    taskGroup: saved && typeof saved.taskGroup === 'string' ? saved.taskGroup : 'ALL',
    workflowOpen: saved && typeof saved.workflowOpen === 'boolean' ? saved.workflowOpen : data.defaultWorkflowOpen,
  };

  const validGroups = new Set(['ALL', ...data.skills.map((s) => s.taskGroup)]);
  if (!validGroups.has(state.taskGroup)) state.taskGroup = 'ALL';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatArrows(s) {
    return String(s || '').replace(/\\s*->\\s*/g, ' \u2192 ');
  }

  function persistSkillsState() {
    if (!vscodeApi || typeof vscodeApi.setState !== 'function') return;
    const prev = (typeof vscodeApi.getState === 'function' && vscodeApi.getState()) || {};
    vscodeApi.setState(
      Object.assign({}, prev, {
        namespace: data.namespace,
        skillsSearch: state.skillsSearch,
        skillsMode: state.skillsMode,
        taskGroup: state.taskGroup,
        workflowOpen: state.workflowOpen,
      }),
    );
  }

  function renderCard(item, showTaskGroup) {
    const statusCls = item.status === 'conflict' ? 'conflict' : item.status === 'enabled' ? 'enabled' : '';
    const statusTxt = item.status === 'conflict' ? 'Conflict' : item.status === 'enabled' ? 'Enabled' : 'Disabled';
    const statusAction = item.status === 'conflict' ? 'openSkillInspector' : 'toggleSkill';
    const statusTitle = item.status === 'conflict' ? 'Resolve active/disabled conflict in Skill Inspector' : 'Click to toggle enabled/disabled';
    const roleLabel = formatArrows(item.role || item.taskGroup);
    return (
      '<div class="sk-card ' + (item.status === 'disabled' ? 'is-disabled' : '') + '" data-open-skill-card="1" data-scope-id="' + esc(item.scopeId) + '" data-skill-name="' + esc(item.name) + '" role="button" tabindex="0">' +
        '<div class="sk-card-top">' +
          '<span class="sk-card-name">/' + esc(item.name) + '</span>' +
          '<button class="sk-status-pill ' + statusCls + '" data-action="' + statusAction + '" data-scope-id="' + esc(item.scopeId) + '" data-skill-name="' + esc(item.name) + '" title="' + esc(statusTitle) + '">' +
            '<span class="status-dot ' + item.status + '"></span>' + statusTxt +
          '</button>' +
        '</div>' +
        '<div class="sk-card-sub">' +
          '<span>' + esc(roleLabel) + '</span>' +
          (item.isInternal ? '<span class="sk-inv-tag">Internal helper</span>' : '') +
        '</div>' +
        '<p class="sk-card-summary">' + esc(item.summary) + '</p>' +
        '<div class="sk-card-foot">' +
          (showTaskGroup ? '<span class="sk-card-produces" title="' + esc(item.taskGroup) + '">' + esc(item.taskGroup) + '</span>' : '') +
          '<span class="sk-card-cta">Inspect \u2192</span>' +
        '</div>' +
      '</div>'
    );
  }

  function syncControls() {
    const searchEl = document.getElementById('sk-search');
    if (searchEl && searchEl.value !== state.skillsSearch) {
      searchEl.value = state.skillsSearch;
    }
    root.querySelectorAll('[data-sk-mode]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-sk-mode') === state.skillsMode);
    });
    root.querySelectorAll('[data-tg]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tg') === state.taskGroup);
    });
    const wfCard = document.getElementById('sk-wf-card');
    const wfList = document.getElementById('sk-wf-list');
    const wfToggle = root.querySelector('[data-toggle-wf]');
    if (wfCard && wfList && wfToggle) {
      wfCard.classList.toggle('is-open', state.workflowOpen);
      wfToggle.setAttribute('aria-expanded', state.workflowOpen ? 'true' : 'false');
      if (state.workflowOpen) wfList.removeAttribute('hidden');
      else wfList.setAttribute('hidden', '');
    }
  }

  function renderGrid() {
    const q = state.skillsSearch.trim().toLowerCase();
    const filtered = data.skills.filter((item) => {
      if (state.taskGroup !== 'ALL' && item.taskGroup !== state.taskGroup) return false;
      if (state.skillsMode === 'user' && item.invocationMode === 'model-only') return false;
      if (state.skillsMode === 'internal' && !item.isInternal) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.role || '').toLowerCase().includes(q) ||
        item.taskGroup.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      gridBody.innerHTML = '<div class="sk-empty"><span>No skills match your current filter.</span><button class="btn primary" data-sk-clear="1">Clear filters</button></div>';
      return;
    }

    if (state.taskGroup === 'ALL' && !q) {
      const byGroup = new Map();
      for (const item of filtered) {
        const list = byGroup.get(item.taskGroup) || [];
        list.push(item);
        byGroup.set(item.taskGroup, list);
      }
      const sortedEntries = [...byGroup.entries()].sort((a, b) => {
        if (a[0] === 'Uncategorized') return 1;
        if (b[0] === 'Uncategorized') return -1;
        return a[0].localeCompare(b[0]);
      });
      gridBody.innerHTML = sortedEntries
        .map(([g, list]) => {
          const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
          return (
            '<section class="sk-section">' +
              '<div class="sk-section-head"><span class="sk-section-title">' + esc(g) + '</span><span class="sk-section-cnt">' + sorted.length + (sorted.length === 1 ? ' skill' : ' skills') + '</span></div>' +
              '<div class="sk-grid">' + sorted.map((item) => renderCard(item, false)).join('') + '</div>' +
            '</section>'
          );
        })
        .join('');
      return;
    }

    const sorted = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    gridBody.innerHTML = '<div class="sk-grid">' + sorted.map((item) => renderCard(item, Boolean(q))).join('') + '</div>';
  }

  root.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'sk-search') {
      state.skillsSearch = e.target.value;
      persistSkillsState();
      renderGrid();
    }
  });

  root.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-sk-mode]');
    if (modeBtn) {
      state.skillsMode = modeBtn.getAttribute('data-sk-mode') || 'all';
      syncControls();
      persistSkillsState();
      renderGrid();
      return;
    }

    const tgBtn = e.target.closest('[data-tg]');
    if (tgBtn) {
      state.taskGroup = tgBtn.getAttribute('data-tg') || 'ALL';
      syncControls();
      persistSkillsState();
      renderGrid();
      return;
    }

    const toggleWf = e.target.closest('[data-toggle-wf]');
    if (toggleWf) {
      state.workflowOpen = !state.workflowOpen;
      syncControls();
      persistSkillsState();
      return;
    }

    const clearBtn = e.target.closest('[data-sk-clear]');
    if (clearBtn) {
      state.skillsSearch = '';
      state.skillsMode = 'all';
      state.taskGroup = 'ALL';
      syncControls();
      persistSkillsState();
      renderGrid();
      return;
    }

    if (e.target.closest('button')) {
      return;
    }

    const card = e.target.closest('[data-open-skill-card]');
    if (card && vscodeApi) {
      vscodeApi.postMessage({
        type: 'openSkillInspector',
        scopeId: card.getAttribute('data-scope-id') || undefined,
        skillName: card.getAttribute('data-skill-name') || undefined,
      });
    }
  });

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target && e.target.closest && e.target.closest('button, input')) return;
    const card = e.target && e.target.closest ? e.target.closest('[data-open-skill-card]') : null;
    if (card && vscodeApi) {
      e.preventDefault();
      vscodeApi.postMessage({
        type: 'openSkillInspector',
        scopeId: card.getAttribute('data-scope-id') || undefined,
        skillName: card.getAttribute('data-skill-name') || undefined,
      });
    }
  });

  globalThis.addEventListener('message', (event) => {
    const msg = event && event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
    if (msg.namespace && msg.namespace !== data.namespace) return;
    if (!Array.isArray(msg.skills)) return;

    const updatesByKey = new Map();
    for (const item of msg.skills) {
      if (item && typeof item.scopeId === 'string' && typeof item.name === 'string' && typeof item.status === 'string') {
        updatesByKey.set(item.scopeId + '::' + item.name, item);
      }
    }
    if (updatesByKey.size === 0) return;

    for (const item of data.skills) {
      const next = updatesByKey.get(item.scopeId + '::' + item.name);
      if (!next) continue;
      item.status = next.status;
    }

    gridBody.querySelectorAll('.sk-card[data-scope-id][data-skill-name]').forEach((card) => {
      const key = card.getAttribute('data-scope-id') + '::' + card.getAttribute('data-skill-name');
      const next = updatesByKey.get(key);
      if (!next) return;
      card.classList.toggle('is-disabled', next.status === 'disabled');
      const pill = card.querySelector('.sk-status-pill');
      if (pill) {
        const statusCls = next.status === 'conflict' ? 'conflict' : next.status === 'enabled' ? 'enabled' : '';
        const statusTxt = next.status === 'conflict' ? 'Conflict' : next.status === 'enabled' ? 'Enabled' : 'Disabled';
        const statusAction = next.status === 'conflict' ? 'openSkillInspector' : 'toggleSkill';
        const statusTitle =
          next.status === 'conflict'
            ? 'Resolve active/disabled conflict in Skill Inspector'
            : 'Click to toggle enabled/disabled';
        pill.className = 'sk-status-pill' + (statusCls ? ' ' + statusCls : '');
        pill.setAttribute('data-action', statusAction);
        pill.setAttribute('title', statusTitle);
        pill.innerHTML = '<span class="status-dot ' + esc(next.status) + '"></span>' + statusTxt;
      }
    });
  });

  if (saved) {
    syncControls();
    renderGrid();
  }
})();
<\/script>`;
  }

  // packages/vscode/src/InspectorWebviewRenderer.ts
  function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function linkifyWorkflowStep(step, skillsByName) {
    const escaped = escapeHtml(step);
    if (skillsByName.size === 0) {
      return escaped;
    }
    const names = [...skillsByName.keys()].sort((a, b) => b.length - a.length);
    const pattern = new RegExp(`/(${names.map(escapeRegex).join("|")})(?![a-zA-Z0-9_-])`, "g");
    return escaped.replace(pattern, (match, name) => {
      const skill = skillsByName.get(name);
      if (skill === void 0) {
        return match;
      }
      const dotClass = skill.status === "enabled" ? "dot-enabled" : skill.status === "conflict" ? "dot-conflict" : "dot-disabled";
      return `<button class="workflow-chip" data-action="openSkillInspector" data-scope-id="${escapeHtml(skill.scopeId)}" data-skill-name="${escapeHtml(skill.name)}" title="Inspect ${escapeHtml(skill.name)} (${escapeHtml(skill.status)})"><span class="status-dot ${dotClass}"></span>/${escapeHtml(name)}</button>`;
    });
  }
  function formatExamplePromptHtml(example) {
    const spaceIdx = example.indexOf(" ");
    if (spaceIdx === -1) {
      return `<span class="lw-prompt-slash">${escapeHtml(example)}</span>`;
    }
    return `<span class="lw-prompt-slash">${escapeHtml(example.slice(0, spaceIdx))}</span>${escapeHtml(example.slice(spaceIdx))}`;
  }
  function formatCapitalized(value) {
    return value.length === 0 ? "" : value.charAt(0).toUpperCase() + value.slice(1);
  }
  function renderDocPillHtml(pattern, kind, presence) {
    const present = Boolean(presence?.exists);
    const count = presence?.matches.length ?? 0;
    const isGlob = pattern.includes("*");
    const title = present ? isGlob ? `Open one of ${count} matching files in workspace` : `Open ${pattern} in VS Code` : `${pattern} is not in this workspace yet`;
    return `<button type="button" class="md-doc-pill ${kind}${present ? "" : " missing"}" data-open-md-doc="${escapeHtml(pattern)}" data-doc-present="${present ? "true" : "false"}" title="${escapeHtml(title)}"><span class="md-doc-dot ${present ? "present" : "missing"}" aria-hidden="true"></span><span>${escapeHtml(pattern)}</span>${present && isGlob && count > 0 ? `<span class="md-doc-count">${count}</span>` : ""}${!present ? '<span class="md-doc-missing-tag">not in repo</span>' : ""}</button>`;
  }
  function renderMarkdownDocsSectionHtml(docsRead, docsWritten, presenceMap) {
    if (docsRead.length === 0 && docsWritten.length === 0) {
      return "";
    }
    const groups = [];
    if (docsRead.length > 0) {
      groups.push(
        `<div class="md-ins-doc-group">
        <div class="md-docs-dir reads"><span class="md-docs-dir-glyph" aria-hidden="true">\u2193</span><span>Reads</span></div>
        <div class="md-ins-doc-list">
          ${docsRead.map(
          (doc) => `<div class="md-ins-doc-row">
                ${renderDocPillHtml(doc.path, "reads", presenceMap[doc.path])}
                <span class="md-ins-doc-purpose">${formatInlineCode(doc.purpose)}</span>
              </div>`
        ).join("")}
        </div>
      </div>`
      );
    }
    if (docsWritten.length > 0) {
      groups.push(
        `<div class="md-ins-doc-group">
        <div class="md-docs-dir writes"><span class="md-docs-dir-glyph" aria-hidden="true">\u270E</span><span>Writes</span></div>
        <div class="md-ins-doc-list">
          ${docsWritten.map(
          (doc) => `<div class="md-ins-doc-row">
                ${renderDocPillHtml(doc.path, "writes", presenceMap[doc.path])}
                <span class="md-ins-doc-purpose">${formatInlineCode(doc.purpose)}</span>
              </div>`
        ).join("")}
        </div>
      </div>`
      );
    }
    return `<div class="ins-section md-docs-inspector-wrap">
    <div class="md-docs-inspector-head">
      <h2 class="md-docs-inspector-title">Markdown Docs</h2>
      <span class="md-docs-inspector-hint">User-visible workspace .md files</span>
    </div>
    <div class="md-ins-doc-groups">${groups.join("")}</div>
  </div>`;
  }
  var SHARED_STYLES = `
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 22px 26px 44px;
  font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  font-size: var(--vscode-font-size, 13px);
  color: var(--lw-ink, var(--vscode-editor-foreground, #cccccc));
  background: var(--lw-bg, var(--vscode-editor-background, #1e1e1e));
  line-height: 1.55;
}
.meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.pill {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 550;
  background: var(--lw-surface-muted, var(--vscode-badge-background, #3a3d41));
  color: var(--lw-ink-secondary, var(--vscode-badge-foreground, #ffffff));
  border: 1px solid var(--lw-border, transparent);
}
.pill-link {
  cursor: pointer;
  color: var(--lw-accent, #52a9ff);
  border-color: var(--lw-accent-ring, rgba(82, 169, 255, 0.42));
  background: var(--lw-accent-soft, rgba(82, 169, 255, 0.18));
}
.pill-link:hover { filter: brightness(1.1); }
.pill-warn {
  background: var(--lw-helper-soft, rgba(245, 185, 81, 0.15));
  border-color: var(--lw-helper-border, rgba(245, 185, 81, 0.45));
  color: var(--lw-helper, var(--vscode-editorWarning-foreground, #cca700));
}
.pill-danger {
  background: var(--sk-err-tint, rgba(241, 76, 76, 0.14));
  border-color: var(--sk-err-border, var(--vscode-errorForeground, #f14c4c));
  color: var(--sk-err, var(--vscode-errorForeground, #f14c4c));
}
.pill-ok {
  background: var(--sk-ok-tint, rgba(78, 201, 176, 0.14));
  border-color: var(--sk-ok-border, rgba(78, 201, 176, 0.34));
  color: var(--sk-ok, #4ec9b0);
}
.actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
button {
  font-family: inherit; font-size: 12px; font-weight: 550; padding: 5px 10px; border-radius: 7px; cursor: pointer;
  border: 1px solid var(--lw-border, var(--vscode-button-border, transparent));
  background: var(--lw-control-btn-bg, var(--vscode-button-secondaryBackground, #3a3d41));
  color: var(--lw-ink, var(--vscode-button-secondaryForeground, #ffffff));
  transition: background 0.14s ease, border-color 0.14s ease;
}
button:hover {
  border-color: var(--lw-border-strong, var(--vscode-panel-border, #45494e));
  background: var(--lw-surface-muted, var(--vscode-button-secondaryHoverBackground, #45494e));
}
button.primary {
  background: var(--vscode-button-background, #0066b8);
  border-color: transparent;
  color: var(--vscode-button-foreground, #ffffff);
}
button.primary:hover {
  background: var(--vscode-button-hoverBackground, #005a9e);
  color: var(--vscode-button-foreground, #ffffff);
}
button.danger {
  background: var(--sk-err-tint, rgba(241, 76, 76, 0.14));
  border-color: var(--sk-err-border, var(--vscode-errorForeground, #f14c4c));
  color: var(--sk-err, var(--vscode-errorForeground, #f14c4c));
}
button.danger:hover {
  background: rgba(241, 76, 76, 0.24);
}
.banner {
  padding: 11px 14px; border-radius: 12px;
  border: 1px solid var(--lw-border, var(--vscode-panel-border, #3c3c3c));
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  font-size: 12.5px;
}
.banner-conflict {
  border-color: var(--sk-err, var(--vscode-errorForeground, #f14c4c));
  background: var(--sk-err-tint, rgba(241, 76, 76, 0.14));
}
.banner-warn {
  border-color: var(--lw-helper-border, var(--vscode-editorWarning-foreground, #cca700));
  background: var(--lw-helper-soft, rgba(245, 185, 81, 0.15));
}
.banner-info {
  border-color: var(--lw-accent-ring, var(--vscode-textLink-foreground, #3794ff));
  background: var(--lw-accent-soft, rgba(82, 169, 255, 0.18));
}
.code-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 12px; border-radius: 10px;
  background: var(--lw-surface-muted, var(--vscode-textCodeBlock-background, #252526));
  border: 1px solid var(--lw-border, transparent);
  font-family: var(--lw-font-mono, var(--vscode-editor-font-family, monospace)); font-size: 12px;
}
.status-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.dot-enabled { background: var(--sk-ok, #4ec9b0); }
.dot-disabled { background: var(--lw-ink-muted, #858585); }
.dot-conflict { background: var(--sk-err, #f14c4c); }
`;
  var SKILL_INSPECTOR_STYLES = `
body.ins-body {
  background: var(--lw-bg);
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
}
.ins-shell {
  max-width: 820px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ins-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--lw-border);
}
.ins-header h1 {
  margin: 0 0 6px;
  font-size: 21px;
  font-family: var(--lw-font-mono);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--lw-ink);
  line-height: 1.2;
}
.ins-role {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--lw-ink-secondary);
  font-weight: 500;
}
.ins-kv-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin: 8px 0 4px;
  padding: 2px 0;
  font-size: 12px;
}
.ins-kv-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ins-kv-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--lw-ink-muted);
}
.ins-kv-val {
  font-weight: 600;
  color: var(--lw-ink);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ins-kv-link {
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  font-weight: 600;
  color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
  cursor: pointer;
}
.ins-kv-link:hover {
  background: transparent;
  border-color: transparent;
  text-decoration: underline;
}
.ins-state-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
  flex: 0 0 7px;
}
.ins-state-dot.enabled { background: var(--sk-ok, var(--vscode-testing-iconPassed, #4ec9b0)); }
.ins-state-dot.disabled { background: var(--lw-ink-muted, var(--vscode-descriptionForeground, #8b949e)); }
.ins-state-dot.conflict { background: var(--sk-err, var(--vscode-errorForeground, #f14c4c)); }
.seg-control .tab-btn {
  padding: 4px 12px;
  border-radius: 6px;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 550;
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: background 0.16s var(--lw-ease), color 0.16s var(--lw-ease);
}
.seg-control .tab-btn:hover {
  color: var(--lw-ink);
  background: transparent;
}
.seg-control .tab-btn.active {
  background: var(--lw-control-btn-bg);
  color: var(--lw-ink);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
}
.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.tab-panel.hidden { display: none; }
#panel-explanation {
  gap: 20px;
}
.ins-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
#panel-explanation > .ins-section + .ins-section {
  border-top: 1px solid var(--lw-border);
  padding-top: 18px;
}
.ins-section h2 {
  margin: 0 0 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
}
.ins-section .summary {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.56;
  color: var(--lw-ink);
}
.ins-section ul, .ins-section ol {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.52;
  color: var(--lw-ink-secondary);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.md-docs-inspector-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.md-docs-inspector-head .md-docs-inspector-title {
  margin: 0;
}
.md-docs-inspector-hint {
  font-size: 11px;
  color: var(--lw-ink-muted);
}
.md-ins-doc-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.md-ins-doc-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.md-ins-doc-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.md-ins-doc-row {
  display: grid;
  grid-template-columns: minmax(170px, 240px) 1fr;
  align-items: baseline;
  gap: 12px;
}
@media (max-width: 560px) {
  .md-ins-doc-row {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
.md-ins-doc-row .md-doc-pill {
  justify-self: start;
}
.md-ins-doc-purpose {
  font-family: var(--lw-font-ui);
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--lw-ink-secondary);
}
body.vscode-light .md-ins-doc-purpose {
  color: #4b5563;
}
body.vscode-high-contrast .md-ins-doc-purpose,
body.vscode-high-contrast-light .md-ins-doc-purpose {
  color: var(--lw-ink);
}
.ins-body .lw-example-box {
  border: none;
  border-left: 2.5px solid var(--lw-accent);
  border-radius: 0 6px 6px 0;
  background: rgba(55, 148, 255, 0.06);
  padding: 8px 12px;
}
body.vscode-light .ins-body .lw-example-box {
  background: rgba(0, 102, 184, 0.05);
}
.ins-example-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.ins-example-row .lw-example-code {
  flex: 1;
  min-width: 0;
}
.raw-md-bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
.raw-open-link {
  background: transparent;
  border: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.28));
  color: var(--vscode-textLink-foreground, #3794ff);
  font-size: 12px;
  padding: 3px 9px;
  border-radius: 5px;
  cursor: pointer;
}
.raw-open-link:hover {
  background: var(--vscode-toolbar-hoverBackground, rgba(128, 128, 128, 0.14));
}
pre.raw-md {
  margin: 0;
  padding: 14px 16px;
  border-radius: 14px;
  overflow-x: auto;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  box-shadow: var(--lw-shadow-sm);
  font-family: var(--lw-font-mono);
  font-size: 12px;
  line-height: 1.55;
  color: var(--lw-ink);
  white-space: pre-wrap;
}
`;
  function renderSkillInspectorHtml(ctx) {
    const { skill, rawMarkdown, shadowsLowerScopes, role, workspaceDocPresence = {}, nonce } = ctx;
    const defaultToRaw = skill.explanation === null;
    const explainCmd = `/skillbase-setup ${skill.name}`;
    const stateKey = `${skill.scopeId}:${skill.qualifiedId}:${skill.physicalState}`;
    const modifiedDate = formatSkillModifiedDate(skill.modifiedAtMs);
    const conflictBanner = skill.conflictKind === "cross-namespace" ? `<div class="banner banner-conflict">
          <div>
            <strong>Cross-Namespace Skill Conflict</strong><br/>
            <span>This copy (${escapeHtml(skill.qualifiedId)}, <code>${escapeHtml(skill.physicalState)}</code>) competes with: <code>${escapeHtml(skill.conflictingPeerIds.join(", "))}</code></span><br/>
            <span>File: <code>${escapeHtml(skill.skillFilePath)}</code></span>
          </div>
          <div class="actions">
            ${skill.physicalState === "disabled" ? `<button class="primary" data-action="toggleSkill">Enable (Swap Rival)</button>` : `<button data-action="toggleSkill">Disable</button>`}
            <button data-action="resolveConflict" data-keep="${escapeHtml(skill.namespace ?? UNASSIGNED_NAMESPACE)}">Keep Only This Namespace</button>
          </div>
        </div>` : skill.status === "conflict" ? `<div class="banner banner-conflict">
            <div>
              <strong>Same-Namespace Duplicate Conflict</strong><br/>
              <span>Active: <code>${escapeHtml(skill.activePath)}</code></span><br/>
              <span>Disabled: <code>${escapeHtml(skill.disabledPath)}</code></span>${modifiedDate !== null ? `<br/><span>Modified: <code>${escapeHtml(modifiedDate)}</code></span>` : ""}
            </div>
            <div class="actions">
              <button class="primary" data-action="resolveConflict" data-keep="newer">Keep Newer</button>
              <button data-action="resolveConflict" data-keep="older">Keep Older</button>
              <button data-action="resolveConflict" data-keep="active">Keep Active</button>
              <button data-action="resolveConflict" data-keep="disabled">Keep Disabled</button>
            </div>
          </div>` : "";
    const shadowedBanner = skill.shadowedBy !== null ? `<div class="banner banner-info">
          <span>Shadowed by higher-precedence scope <strong>${escapeHtml(skill.shadowedBy.shadowedByScopeLabel)}</strong>.</span>
          <button data-action="openSkillInspector" data-scope-id="${escapeHtml(skill.shadowedBy.shadowedByScopeId)}" data-skill-name="${escapeHtml(skill.name)}">Jump to Active Copy</button>
        </div>` : "";
    const shadowingBanner = shadowsLowerScopes.length > 0 ? `<div class="banner banner-info">
          <span>This copy shadows lower-precedence copies in: ${shadowsLowerScopes.map((s) => `<strong>${escapeHtml(s.scopeLabel)}</strong>`).join(", ")}.</span>
          <button data-action="openSkillInspector" data-scope-id="${escapeHtml(shadowsLowerScopes[0].scopeId)}" data-skill-name="${escapeHtml(shadowsLowerScopes[0].name)}">View Shadowed Copy</button>
        </div>` : "";
    const explanationBanner = skill.explanationStatus === "missing" ? `<div class="banner banner-warn">
          <span>No SkillBase explanation yet. Run <code>${escapeHtml(explainCmd)}</code> in your harness.</span>
          <button data-copy="${escapeHtml(explainCmd)}">Copy Command</button>
        </div>` : skill.explanationStatus === "stale" ? `<div class="banner banner-warn">
            <span><strong>Stale explanation:</strong> <code>SKILL.md</code> changed since this explanation was generated.</span>
            <button data-copy="${escapeHtml(explainCmd)}">Copy Refresh Command</button>
          </div>` : "";
    const exp = skill.explanation;
    const kvItems = [
      skill.namespace !== null ? `<span class="ins-kv-item"><span class="ins-kv-label">Namespace:</span><button type="button" class="ins-kv-link" data-action="openNamespaceGuide" data-namespace="${escapeHtml(skill.namespace)}">${escapeHtml(skill.namespace)} \u2197</button></span>` : `<span class="ins-kv-item"><span class="ins-kv-label">Namespace:</span><span class="ins-kv-val">Unassigned</span></span>`,
      `<span class="ins-kv-item"><span class="ins-kv-label">Install Scope:</span><span class="ins-kv-val">${escapeHtml(formatCapitalized(skill.scopeLabel))}</span></span>`,
      `<span class="ins-kv-item"><span class="ins-kv-label">State:</span><span class="ins-kv-val"><span class="ins-state-dot ${escapeHtml(skill.status)}" aria-hidden="true"></span>${escapeHtml(formatCapitalized(skill.status))}</span></span>`,
      `<span class="ins-kv-item"><span class="ins-kv-label">Invocation:</span><span class="ins-kv-val">${escapeHtml(formatInvocationLabel(skill.invocationMode))}</span></span>`
    ];
    if (exp?.taskGroup !== null && exp?.taskGroup !== void 0 && exp.taskGroup.trim().length > 0) {
      kvItems.push(
        `<span class="ins-kv-item"><span class="ins-kv-label">Group:</span><span class="ins-kv-val">${escapeHtml(exp.taskGroup)}</span></span>`
      );
    }
    if (skill.sets.length > 0) {
      kvItems.push(
        `<span class="ins-kv-item"><span class="ins-kv-label">Sets:</span><span class="ins-kv-val">${escapeHtml(skill.sets.join(", "))}</span></span>`
      );
    }
    if (skill.isSymlink) {
      kvItems.push(
        `<span class="ins-kv-item"><span class="ins-kv-label">Symlink:</span><span class="ins-kv-val">Yes</span></span>`
      );
    }
    const markdownDocsSection = exp === null ? "" : renderMarkdownDocsSectionHtml(exp.docsRead, exp.docsWritten, workspaceDocPresence);
    const explanationSection = exp === null ? `<div class="ins-section">
          <p class="summary">${formatInlineCode(skill.description ?? "No explanation stored yet. Switch to Raw SKILL.md to inspect the skill instructions directly.")}</p>
        </div>` : `<div class="ins-section">
          <p class="summary">${formatInlineCode(exp.summary)}</p>
          ${exp.whenToUse.length > 0 ? `<div><h2>${skill.invocationMode === "model-only" ? "When the Agent Triggers This" : "When to Use"}</h2><ul>${exp.whenToUse.map((item) => `<li>${formatInlineCode(item)}</li>`).join("")}</ul></div>` : ""}
          ${exp.howItWorks.length > 0 ? `<div><h2>How It Works</h2><ol>${exp.howItWorks.map((step) => `<li>${formatInlineCode(step)}</li>`).join("")}</ol></div>` : ""}
        </div>
        ${markdownDocsSection}
        ${exp.platformLimits.length > 0 || exp.differences.length > 0 ? `<div class="ins-section">
                ${exp.platformLimits.length > 0 ? `<div><h2>Platform Limits</h2><ul>${exp.platformLimits.map((l) => `<li>${formatInlineCode(l)}</li>`).join("")}</ul></div>` : ""}
                ${exp.differences.length > 0 ? `<div><h2>Differences from Similar Skills</h2><ul>${exp.differences.map((d) => `<li>${formatInlineCode(d)}</li>`).join("")}</ul></div>` : ""}
              </div>` : ""}
        ${exp.examples.length > 0 ? `<div class="ins-section">
                <h2>Examples</h2>
                ${exp.examples.map(
      (ex) => `<div class="lw-example-box"><div class="ins-example-row"><p class="lw-example-code">${formatExamplePromptHtml(ex)}</p><button data-copy="${escapeHtml(ex)}">Copy</button></div></div>`
    ).join("")}
              </div>` : ""}`;
    const toggleBtn = skill.isConflicted ? "" : `<button class="primary" data-action="toggleSkill">${skill.physicalState === "active" ? "Disable" : "Enable"}</button>`;
    const trimmedRole = role?.trim() ?? "";
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(skill.name)}</title>
  <style>${SHARED_STYLES}${LEARN_FLOW_STYLES}${SKILLS_DIRECTORY_STYLES}${SKILL_INSPECTOR_STYLES}</style>
</head>
<body class="ins-body">
  <div class="ins-shell">
    <header class="ins-header">
      <div>
        <h1>/${escapeHtml(skill.name)}</h1>
        ${trimmedRole.length > 0 ? `<p class="lw-skill-role ins-role">${escapeHtml(formatArrows(trimmedRole))}</p>` : ""}
        <div class="ins-kv-strip">${kvItems.join("")}</div>
      </div>
      <div class="actions">
        ${toggleBtn}
        <button data-action="manageSets">Manage Sets</button>
        <button data-action="assignNamespace">Assign Namespace</button>
        <button class="danger" data-action="deleteSkill">Delete</button>
      </div>
    </header>

    ${conflictBanner}
    ${shadowedBanner}
    ${shadowingBanner}
    ${explanationBanner}

    <div>
      <nav class="seg-control" role="tablist" aria-label="Skill Inspector View">
        <button class="tab-btn ${defaultToRaw ? "" : "active"}" data-tab="explanation" role="tab" aria-selected="${defaultToRaw ? "false" : "true"}">Explanation</button>
        <button class="tab-btn ${defaultToRaw ? "active" : ""}" data-tab="raw" role="tab" aria-selected="${defaultToRaw ? "true" : "false"}">Raw SKILL.md</button>
      </nav>
    </div>

    <section id="panel-explanation" class="tab-panel ${defaultToRaw ? "hidden" : ""}" role="tabpanel">
      ${explanationSection}
    </section>

    <section id="panel-raw" class="tab-panel ${defaultToRaw ? "" : "hidden"}" role="tabpanel">
      <div class="raw-md-bar">
        <button class="raw-open-link" data-action="openRawSkillFile">Open in Editor \u2197</button>
      </div>
      <pre class="raw-md">${escapeHtml(rawMarkdown)}</pre>
    </section>
  </div>

  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = acquireVsCodeApi();
      const stateKey = ${serializeSafeInlineJson(stateKey)};
      const docPresence = ${serializeSafeInlineJson(workspaceDocPresence)};
      const copyResetTimers = new Map();
      const copyOrigLabels = new Map();

      if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('pagehide', () => {
          for (const timer of copyResetTimers.values()) {
            globalThis.clearTimeout(timer);
          }
          copyResetTimers.clear();
          copyOrigLabels.clear();
        });
      }

      function applyTab(tab, persist) {
        if (tab !== 'explanation' && tab !== 'raw') return;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const isActive = b.getAttribute('data-tab') === tab;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        const expPanel = document.getElementById('panel-explanation');
        const rawPanel = document.getElementById('panel-raw');
        if (expPanel) expPanel.classList.toggle('hidden', tab !== 'explanation');
        if (rawPanel) rawPanel.classList.toggle('hidden', tab !== 'raw');
        if (persist && typeof vscode.setState === 'function') {
          vscode.setState({ skillKey: stateKey, tab });
        }
      }

      const saved = typeof vscode.getState === 'function' ? vscode.getState() : null;
      if (saved && typeof saved === 'object' && saved.skillKey === stateKey && (saved.tab === 'explanation' || saved.tab === 'raw')) {
        applyTab(saved.tab, false);
      }

      document.addEventListener('click', (event) => {
        const target = event.target.closest('button');
        if (!target) return;
        const tab = target.getAttribute('data-tab');
        if (tab) {
          applyTab(tab, true);
          return;
        }
        const copyText = target.getAttribute('data-copy');
        if (copyText !== null) {
          vscode.postMessage({ type: 'copyText', text: copyText });
          if (!copyOrigLabels.has(target)) {
            copyOrigLabels.set(target, target.textContent);
          }
          const prevTimer = copyResetTimers.get(target);
          if (prevTimer !== undefined) {
            globalThis.clearTimeout(prevTimer);
          }
          target.textContent = 'Copied';
          const timer = globalThis.setTimeout(() => {
            copyResetTimers.delete(target);
            const orig = copyOrigLabels.get(target);
            copyOrigLabels.delete(target);
            if (orig !== undefined) {
              target.textContent = orig;
            }
          }, 1200);
          copyResetTimers.set(target, timer);
          return;
        }
        const openDocPattern = target.getAttribute('data-open-md-doc');
        if (openDocPattern !== null) {
          const info = docPresence[openDocPattern] || { exists: false, matches: [] };
          vscode.postMessage({
            type: 'openWorkspaceDoc',
            pattern: openDocPattern,
            exists: Boolean(info.exists),
            matches: Array.isArray(info.matches) ? info.matches : [],
          });
          return;
        }
        const action = target.getAttribute('data-action');
        if (!action) return;
        vscode.postMessage({
          type: action,
          keep: target.getAttribute('data-keep') || undefined,
          namespace: target.getAttribute('data-namespace') || undefined,
          scopeId: target.getAttribute('data-scope-id') || undefined,
          skillName: target.getAttribute('data-skill-name') || undefined,
        });
      });
    })();
  <\/script>
</body>
</html>`;
  }
  function renderNamespaceGuideHtml(ctx) {
    const {
      guideResult,
      graphResult,
      allSkills,
      invocationFilter,
      workspaceDocPresence = {},
      nonce
    } = ctx;
    const { namespace, guide, skills } = guideResult;
    const heading = guide?.authorDisplayName ?? graphResult?.graph?.authorDisplayName ?? namespace;
    const effectiveGraphResult = graphResult ?? {
      namespace,
      status: "missing",
      sourceHash: "",
      graphsPath: "",
      graph: null,
      skills
    };
    const defaultSegment = resolveDefaultNamespaceSegment(effectiveGraphResult);
    const enabledCount = skills.filter((s) => s.physicalState === "active").length;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
  <style>${SHARED_STYLES}${LEARN_FLOW_STYLES}${SKILL_GRAPH_STYLES}${SKILLS_DIRECTORY_STYLES}</style>
</head>
<body class="ns-guide-body">
  <header class="ns-header">
    <div class="ns-title-group">
      <span class="ns-title" title="${escapeHtml(heading)}">${escapeHtml(heading)}</span>
      <span class="ns-meta">${enabledCount}/${skills.length} active</span>
      ${invocationFilter !== "all" ? `<span class="pill pill-warn">Filter: ${escapeHtml(invocationFilter)}</span>` : ""}
    </div>

    <nav class="seg-control" role="tablist" aria-label="Namespace View">
      <button class="seg-btn ${defaultSegment === "learn" ? "active" : ""}" role="tab" aria-selected="${defaultSegment === "learn" ? "true" : "false"}" data-ns-seg="learn">Learn</button>
      <button class="seg-btn ${defaultSegment === "graph" ? "active" : ""}" role="tab" aria-selected="${defaultSegment === "graph" ? "true" : "false"}" data-ns-seg="graph">Graph</button>
      <button class="seg-btn ${defaultSegment === "skills" ? "active" : ""}" role="tab" aria-selected="${defaultSegment === "skills" ? "true" : "false"}" data-ns-seg="skills">Skills</button>
    </nav>

    <div class="ns-actions">
      <button class="btn primary" data-action="enableNamespace" data-namespace="${escapeHtml(namespace)}">Enable All</button>
      <button class="btn" data-action="disableNamespace" data-namespace="${escapeHtml(namespace)}">Disable All</button>
    </div>
  </header>

  <main class="ns-stage">
    <section id="ns-panel-learn" class="ns-panel ${defaultSegment === "learn" ? "" : "hidden"}" role="tabpanel">
      ${renderLearnFlowSection(effectiveGraphResult)}
    </section>

    <section id="ns-panel-graph" class="ns-panel ${defaultSegment === "graph" ? "" : "hidden"}" role="tabpanel">
      ${renderSkillGraphSection(effectiveGraphResult)}
    </section>

    <section id="ns-panel-skills" class="ns-panel ${defaultSegment === "skills" ? "" : "hidden"}" role="tabpanel">
      ${renderSkillsDirectorySection({
      guideResult,
      graphResult: effectiveGraphResult,
      allSkills,
      linkifyStep: linkifyWorkflowStep
    })}
    </section>
  </main>

  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = globalThis.__skillbaseVsCodeApi || (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi());
      const currentNamespace = ${serializeSafeInlineJson(namespace)};
      const defaultSeg = ${serializeSafeInlineJson(defaultSegment)};
      const copyResetTimers = new Map();
      const copyOrigLabels = new Map();

      if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('pagehide', () => {
          for (const timer of copyResetTimers.values()) {
            globalThis.clearTimeout(timer);
          }
          copyResetTimers.clear();
          copyOrigLabels.clear();
        });
      }

      function applySegment(seg, persist) {
        if (seg !== 'learn' && seg !== 'graph' && seg !== 'skills') return;
        document.querySelectorAll('[data-ns-seg]').forEach((b) => {
          const isActive = b.getAttribute('data-ns-seg') === seg;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        const panels = {
          learn: document.getElementById('ns-panel-learn'),
          graph: document.getElementById('ns-panel-graph'),
          skills: document.getElementById('ns-panel-skills'),
        };
        if (panels.learn) panels.learn.classList.toggle('hidden', seg !== 'learn');
        if (panels.graph) panels.graph.classList.toggle('hidden', seg !== 'graph');
        if (panels.skills) panels.skills.classList.toggle('hidden', seg !== 'skills');

        if (persist && typeof vscode.setState === 'function') {
          const prev = (typeof vscode.getState === 'function' && vscode.getState()) || {};
          vscode.setState(Object.assign({}, prev, { namespace: currentNamespace, segment: seg }));
        }
        globalThis.dispatchEvent(new CustomEvent('skillbase:segment-changed', { detail: { segment: seg } }));
        if (seg === 'graph') {
          globalThis.dispatchEvent(new Event('skillbase:graph-tab-shown'));
        } else if (seg === 'learn') {
          globalThis.dispatchEvent(new Event('skillbase:learn-tab-shown'));
        }
      }

      const saved = typeof vscode.getState === 'function' ? vscode.getState() : null;
      const restoredSeg =
        saved &&
        typeof saved === 'object' &&
        (!saved.namespace || saved.namespace === currentNamespace) &&
        (saved.segment === 'learn' || saved.segment === 'graph' || saved.segment === 'skills')
          ? saved.segment
          : defaultSeg;
      if (restoredSeg !== defaultSeg) {
        applySegment(restoredSeg, false);
      } else if (typeof vscode.setState === 'function') {
        const prev = saved && typeof saved === 'object' ? saved : {};
        vscode.setState(Object.assign({}, prev, { namespace: currentNamespace, segment: defaultSeg }));
      }

      document.addEventListener('click', (event) => {
        const target = event.target.closest('button');
        if (!target) return;
        const nsSeg = target.getAttribute('data-ns-seg') || target.getAttribute('data-switch-seg');
        if (nsSeg) {
          applySegment(nsSeg, true);
          return;
        }
        const copyText = target.getAttribute('data-copy');
        if (copyText !== null) {
          vscode.postMessage({ type: 'copyText', text: copyText });
          if (!copyOrigLabels.has(target)) {
            copyOrigLabels.set(target, target.textContent);
          }
          const prevTimer = copyResetTimers.get(target);
          if (prevTimer !== undefined) {
            globalThis.clearTimeout(prevTimer);
          }
          target.textContent = 'Copied';
          const timer = globalThis.setTimeout(() => {
            copyResetTimers.delete(target);
            const orig = copyOrigLabels.get(target);
            copyOrigLabels.delete(target);
            if (orig !== undefined) {
              target.textContent = orig;
            }
          }, 1200);
          copyResetTimers.set(target, timer);
          return;
        }
        const action = target.getAttribute('data-action');
        if (!action) return;
        event.stopPropagation();
        vscode.postMessage({
          type: action,
          namespace: target.getAttribute('data-namespace') || undefined,
          scopeId: target.getAttribute('data-scope-id') || undefined,
          skillName: target.getAttribute('data-skill-name') || undefined,
        });
      });

      globalThis.addEventListener('message', (event) => {
        const msg = event && event.data;
        if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
        if (msg.namespace && msg.namespace !== currentNamespace) return;

        const metaEl = document.querySelector('.ns-meta');
        if (metaEl && typeof msg.enabledCount === 'number' && typeof msg.totalCount === 'number') {
          metaEl.textContent = msg.enabledCount + '/' + msg.totalCount + ' active';
        }

        if (Array.isArray(msg.skills)) {
          const statusByKey = new Map();
          for (const item of msg.skills) {
            if (item && typeof item.scopeId === 'string' && typeof item.name === 'string') {
              statusByKey.set(item.scopeId + '::' + item.name, item);
            }
          }
          document.querySelectorAll('.workflow-chip[data-scope-id][data-skill-name]').forEach((chip) => {
            const key = chip.getAttribute('data-scope-id') + '::' + chip.getAttribute('data-skill-name');
            const updated = statusByKey.get(key);
            if (!updated) return;
            const dot = chip.querySelector('.status-dot');
            if (dot) {
              dot.className =
                'status-dot ' +
                (updated.status === 'enabled'
                  ? 'dot-enabled'
                  : updated.status === 'conflict'
                    ? 'dot-conflict'
                    : 'dot-disabled');
            }
            chip.setAttribute('title', 'Inspect ' + updated.name + ' (' + updated.status + ')');
          });
        }
      });
    })();
  <\/script>
  ${renderLearnFlowScript(effectiveGraphResult, nonce, workspaceDocPresence)}
  ${renderSkillGraphScript(effectiveGraphResult, nonce)}
  ${renderSkillsDirectoryScript(guideResult, effectiveGraphResult, nonce)}
</body>
</html>`;
  }
  return __toCommonJS(InspectorWebviewRenderer_exports);
})();
globalThis.SKILLBASE_RENDERERS = __SKILLBASE_RENDERERS_BUNDLE__;
