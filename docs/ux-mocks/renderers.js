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
  function scopePrecedenceRank(kind) {
    switch (kind) {
      case "nested":
        return 3;
      case "workspace":
        return 2;
      case "custom":
        return 1;
      case "global":
        return 0;
    }
  }
  function indexSkillsByWorkspacePrecedence(skills) {
    const byName = /* @__PURE__ */ new Map();
    for (const skill of skills) {
      const existing = byName.get(skill.name);
      if (existing === void 0) {
        byName.set(skill.name, skill);
        continue;
      }
      const nextRank = scopePrecedenceRank(skill.scopeKind);
      const prevRank = scopePrecedenceRank(existing.scopeKind);
      if (nextRank > prevRank || nextRank === prevRank && skill.physicalState === "active" && existing.physicalState !== "active") {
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
    SINGLE_SIDE_DX: 396,
    SINGLE_SIDE_GAP_Y: 104,
    SINGLE_MAX_SIDE: 4,
    SINGLE_MAX_HELPERS: 3,
    SINGLE_MAX_DETOURS: 3,
    SINGLE_DOC_HELPER_GAP: 34,
    SINGLE_DETOUR_GAP_X: 24,
    HELPER_DOC_BYPASS_SHOULDER: 0.44,
    HELPER_DOC_BYPASS_BOW_X: 64,
    HELPER_DOC_BYPASS_BOW_Y: 20,
    HELPER_DOC_BYPASS_ENTRY_Y: 44,
    ROW_DY: 304,
    COLS_PER_ROW: 3,
    TIER_THRESHOLD: 5,
    WAVE_SINGLE: [-10, 10, -8, 10],
    WAVE_TIER: [-6, 6, -6],
    HELPER_W: 224,
    HELPER_H: 56,
    HELPER_DX: 246,
    HELPER_DY: 136,
    SINGLE_HELPER_DY: 164,
    DETOUR_W: 240,
    DETOUR_H: 74,
    DETOUR_DX_RIGHT: 24,
    DETOUR_DX_LEFT: -34,
    DETOUR_DY: -144,
    SINGLE_DETOUR_DY: -162,
    TURNAROUND_PAD_X: 84,
    DOC_PILL_H: 22,
    DOC_GAP: 6,
    DOC_OFFSET_Y: 16,
    DOC_ROW_PITCH: 28,
    DOC_OVERFLOW_W: 54,
    DOC_FIT_MAX_VISIBLE: 2,
    DOC_FOCUS_MAX_PER_ROW: 3
  };
  function compactDocLabel(pattern) {
    const codePoints = Array.from(pattern);
    if (codePoints.length <= 16) {
      return pattern;
    }
    const parts = pattern.split("/");
    if (parts.length >= 2) {
      const tail = parts.slice(-2).join("/");
      if (Array.from(tail).length <= 18) {
        return tail;
      }
    }
    return `${codePoints.slice(0, 15).join("")}\u2026`;
  }
  function collectSkillDocItems(skillMeta, presenceMap) {
    if (skillMeta === void 0) {
      return [];
    }
    const byPattern = /* @__PURE__ */ new Map();
    const order = [];
    for (const ref of skillMeta.docsWritten) {
      const existing = byPattern.get(ref.path);
      if (existing === void 0) {
        byPattern.set(ref.path, {
          pattern: ref.path,
          reads: false,
          writes: true,
          writePurpose: ref.purpose,
          readPurpose: ""
        });
        order.push(ref.path);
      } else {
        existing.writes = true;
        if (ref.purpose.length > 0) {
          existing.writePurpose = ref.purpose;
        }
      }
    }
    for (const ref of skillMeta.docsRead) {
      const existing = byPattern.get(ref.path);
      if (existing === void 0) {
        byPattern.set(ref.path, {
          pattern: ref.path,
          reads: true,
          writes: false,
          writePurpose: "",
          readPurpose: ref.purpose
        });
        order.push(ref.path);
      } else {
        existing.reads = true;
        if (ref.purpose.length > 0) {
          existing.readPurpose = ref.purpose;
        }
      }
    }
    return order.map((pattern) => {
      const item = byPattern.get(pattern);
      const presence = presenceMap[pattern];
      const direction = item.reads && item.writes ? "rw" : item.writes ? "write" : "read";
      return {
        pattern,
        direction,
        purpose: item.writePurpose || item.readPurpose,
        shortLabel: compactDocLabel(pattern),
        exists: Boolean(presence?.exists),
        matchCount: presence?.matches.length ?? 0
      };
    });
  }
  function buildLearnFlowPayload(graphResult, workspaceDocPresence = {}, displayNameOverride, invocationFilter = "all") {
    const graph = graphResult.graph;
    const skills = {};
    const indexed = indexSkillsByWorkspacePrecedence(graphResult.skills);
    const skillOrder = [...indexed.keys()].sort((a, b) => a.localeCompare(b));
    for (const name of skillOrder) {
      const skill = indexed.get(name);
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
    const activeSkillCount = graphResult.skills.filter((s) => s.physicalState === "active").length;
    return {
      namespace: graphResult.namespace,
      authorDisplayName: displayNameOverride ?? graph?.authorDisplayName ?? graphResult.namespace,
      graphStatus: graphResult.status,
      invocationFilter,
      activeSkillCount,
      totalSkillCount: graphResult.skills.length,
      mentalModel: graph?.mentalModel ?? {
        headline: "",
        summary: "",
        routerSkill: null,
        setupSkill: null,
        principles: []
      },
      nodes: graph?.nodes ?? [],
      edges: graph?.edges ?? [],
      journeys: graph?.journeys ?? [],
      skills,
      skillOrder,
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
  --ed-hairline: rgba(255, 255, 255, 0.08);
  --ed-hairline-soft: rgba(255, 255, 255, 0.045);
  --ed-fg-3: #646b7a;
  --ed-link: #82c4ff;
  --ed-link-hover: #c4e3ff;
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
  --ed-hairline: rgba(255, 255, 255, 0.08);
  --ed-hairline-soft: rgba(255, 255, 255, 0.045);
  --ed-fg-3: #646b7a;
  --ed-link: #82c4ff;
  --ed-link-hover: #c4e3ff;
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
  --ed-hairline: rgba(15, 23, 42, 0.09);
  --ed-hairline-soft: rgba(15, 23, 42, 0.055);
  --ed-fg-3: #6e7781;
  --ed-link: #0066cc;
  --ed-link-hover: #004fa3;
}

body.vscode-high-contrast,
body.vscode-high-contrast-light {
  --lw-border: var(--vscode-contrastBorder, #6fc3df);
  --lw-border-strong: var(--vscode-contrastBorder, #6fc3df);
  --lw-node-border: var(--vscode-contrastBorder, #6fc3df);
  --lw-focus-ring: var(--vscode-focusBorder, #f38518);
  --lw-node-active-border: var(--vscode-focusBorder, #f38518);
  --lw-surface-glass: var(--vscode-editorWidget-background, #000000);
  --ed-hairline: var(--vscode-contrastBorder, #6fc3df);
  --ed-hairline-soft: var(--vscode-contrastBorder, #6fc3df);
  --ed-fg-3: var(--vscode-editor-foreground, #ffffff);
}
body.vscode-high-contrast-light {
  --lw-surface-glass: var(--vscode-editorWidget-background, #ffffff);
  --lw-accent: #00529b;
  --lw-accent-hover: #003f7a;
  --lw-edge-active: #00529b;
  --ed-fg-3: #1f2328;
  --ed-link: #00529b;
  --ed-link-hover: #003f7a;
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

body.ns-guide-body button:focus-visible,
body.ns-guide-body [tabindex]:focus-visible {
  outline: 2px solid var(--lw-focus-ring);
  outline-offset: 2px;
}

body.ns-guide-body > main.ns-stage,
.ns-stage {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.learn-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.learn-stale-wrap {
  padding: 10px 24px 0;
  background: var(--lw-bg);
  flex-shrink: 0;
}

/* =====================================================================
   UNIFIED BOXLESS HUB (Swiss / Linear Hairline Directory \u2014 Zero Boxes)
   ===================================================================== */
.ed-scroll {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  overflow-y: auto;
  background: var(--lw-bg);
}
.ed-container {
  max-width: 980px;
  margin: 0 auto;
  padding: 36px 40px 72px;
}
.ed-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}
.ed-title {
  margin: 0;
  font-size: 30px;
  font-weight: 600;
  letter-spacing: -0.03em;
  color: var(--lw-ink);
  line-height: 1.15;
}
.ed-subtitle {
  margin: 6px 0 0;
  font-size: 13.5px;
  color: var(--lw-ink-muted);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.ed-hero-actions {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  padding-top: 8px;
  flex-shrink: 0;
}
button.ed-action-link {
  background: transparent;
  border: none;
  padding: 4px 2px;
  font-family: var(--lw-font-ui);
  font-size: 12.5px;
  font-weight: 550;
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: color 120ms ease;
}
button.ed-action-link:hover {
  background: transparent;
  border: none;
  color: var(--lw-ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}
button.ed-action-link.primary {
  background: transparent;
  border: none;
  color: var(--lw-accent);
}
button.ed-action-link.primary:hover {
  background: transparent;
  border: none;
  color: var(--lw-accent-hover);
}
.ed-action-sep {
  width: 1px;
  height: 12px;
  background: var(--ed-hairline);
}

.ed-controls-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-top: 26px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--ed-hairline);
  flex-wrap: wrap;
}
.ed-search-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 240px;
  max-width: 360px;
}
.ed-search-icon { color: var(--ed-fg-3); font-size: 13px; user-select: none; }
.ed-search-input {
  width: 100%;
  background: transparent;
  border: none;
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
  font-size: 13px;
  outline: none;
  padding: 2px 0;
}
.ed-search-input::placeholder { color: var(--ed-fg-3); }
.ed-text-tabs { display: inline-flex; align-items: center; gap: 18px; }
button.ed-text-tab {
  background: transparent;
  border: none;
  border-bottom: 1.5px solid transparent;
  border-radius: 0;
  padding: 4px 0 11px;
  margin-bottom: -11px;
  color: var(--ed-fg-3);
  font-family: var(--lw-font-ui);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.14s, border-color 0.14s;
}
button.ed-text-tab:hover {
  color: var(--lw-ink-secondary);
  background: transparent;
  border-color: transparent;
}
button.ed-text-tab.active,
button.ed-text-tab.active:hover {
  color: var(--lw-ink);
  background: transparent;
  border-color: transparent;
  border-bottom-color: var(--lw-accent);
}

.ed-eyebrow {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ed-fg-3);
}
.ed-section-gap { margin-top: 38px; }

/* Symmetrical 2-Column Swiss Guided Workflows Strip */
.ed-wf-strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 24px;
  border-top: 1px solid var(--ed-hairline);
  margin-top: 12px;
}
@media (max-width: 720px) {
  .ed-wf-strip { grid-template-columns: 1fr; }
}
button.ed-wf-col {
  text-align: left;
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--ed-hairline);
  border-left: 2px solid rgba(82, 169, 255, 0.35);
  border-radius: 0;
  padding: 18px 16px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--lw-ink);
  transition: background 140ms ease, border-color 140ms ease;
}
button.ed-wf-col:hover {
  border-color: transparent;
  border-bottom-color: var(--ed-hairline);
  border-left-color: var(--lw-accent);
  background: linear-gradient(90deg, rgba(82, 169, 255, 0.08) 0%, rgba(255, 255, 255, 0.015) 60%, transparent 100%);
}
body.vscode-light button.ed-wf-col:hover {
  background: linear-gradient(90deg, rgba(0, 113, 227, 0.06) 0%, rgba(15, 23, 42, 0.01) 60%, transparent 100%);
}
button.ed-wf-col:hover .ed-wf-name { color: var(--lw-accent); }
.ed-wf-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 11px;
  color: var(--ed-fg-3);
  font-family: var(--lw-font-mono);
  white-space: nowrap;
}
.ed-wf-cta {
  color: var(--lw-accent);
  font-family: var(--lw-font-ui);
  font-weight: 550;
  font-size: 12px;
}
.ed-wf-name {
  font-size: 15px;
  font-weight: 550;
  letter-spacing: -0.015em;
  color: var(--lw-ink);
  transition: color 140ms ease;
}
.ed-wf-quote {
  font-size: 12.5px;
  color: var(--lw-ink-muted);
  line-height: 1.5;
}
.ed-router-note {
  margin-top: 14px;
  font-size: 12px;
  color: var(--lw-ink-muted);
}
.ed-router-note code {
  font-family: var(--lw-font-mono);
  color: var(--ed-link);
  font-weight: 600;
}

/* Swiss 2-Column Skills Directory */
.ed-swiss-group {
  display: grid;
  grid-template-columns: 168px 1fr;
  gap: 24px;
  padding: 22px 0;
  border-top: 1px solid var(--ed-hairline);
}
@media (max-width: 720px) {
  .ed-swiss-group { grid-template-columns: 1fr; gap: 10px; }
}
.ed-swiss-cat {
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ed-swiss-cat-name { font-size: 13px; font-weight: 600; color: var(--lw-ink); letter-spacing: -0.01em; }
.ed-swiss-cat-count { font-size: 11.5px; color: var(--ed-fg-3); }
.ed-row-list { display: flex; flex-direction: column; }
.ed-row {
  display: grid;
  grid-template-columns: minmax(195px, 240px) 1fr auto;
  align-items: center;
  gap: 16px;
  padding: 10px 12px;
  margin: 0 -12px;
  border-radius: 0;
  border-left: 2px solid transparent;
  border-bottom: 1px solid var(--ed-hairline-soft);
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}
.ed-row:last-child { border-bottom: none; }
.ed-row:hover {
  background: linear-gradient(90deg, rgba(82, 169, 255, 0.1) 0%, rgba(255, 255, 255, 0.025) 42%, transparent 100%);
  border-left-color: var(--lw-accent);
}
body.vscode-light .ed-row:hover {
  background: linear-gradient(90deg, rgba(0, 113, 227, 0.08) 0%, rgba(15, 23, 42, 0.02) 45%, transparent 100%);
}
.ed-row-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ed-row-name {
  font-family: var(--lw-font-mono);
  font-size: 12.5px;
  font-weight: 550;
  color: var(--ed-link);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 120ms ease;
}
.ed-row:hover .ed-row-name { color: var(--ed-link-hover); }
.ed-row-desc {
  font-size: 12.5px;
  color: var(--lw-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 120ms ease;
}
.ed-row:hover .ed-row-desc { color: var(--lw-ink); }
.ed-row-right {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  font-family: var(--lw-font-mono);
  color: var(--ed-fg-3);
  white-space: nowrap;
}
.ed-row:hover .ed-row-right { color: var(--lw-ink-secondary); }
.ed-arrow {
  font-size: 13px;
  color: rgba(82, 169, 255, 0.6);
  transition: transform 120ms ease, color 120ms ease;
}
.ed-row:hover .ed-arrow { color: var(--lw-accent); transform: translateX(3px); }
button.ed-dot-btn {
  background: transparent;
  border: none;
  padding: 4px;
  margin: -4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
}
button.ed-dot-btn:hover { background: transparent; border: none; }
button.ed-dot-btn.is-conflict .status-dot { box-shadow: 0 0 0 2.5px var(--sk-err-tint); }
.ed-row.is-disabled .ed-row-name,
.ed-row.is-disabled .ed-row-desc { opacity: 0.62; }
.ed-empty-msg {
  padding: 24px 0;
  font-size: 13px;
  color: var(--lw-ink-muted);
}

/* Split Editorial Learn View (Exact 1:1 Production) */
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

.md-coach-top-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: -2px;
}
.md-coach-top-back {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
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
.md-coach-crumb-sep { color: var(--lw-ink-muted); font-size: 11px; opacity: 0.65; }
.md-coach-crumb-btn {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--lw-ink-muted);
  font-family: var(--lw-font-mono);
  font-size: 11px;
  cursor: pointer;
}
.md-coach-crumb-btn:hover { color: var(--lw-accent); text-decoration: underline; background: transparent; }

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
  cursor: pointer;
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
  font-family: var(--lw-font-ui);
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
.lw-usedby-tag {
  flex: 0 0 auto;
  min-width: 44px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--lw-helper);
  background: transparent;
  padding: 0;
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
#learn-canvas-wrap.md-focus-mode .lw-pulse-main {
  opacity: 0.18;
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
  cursor: pointer;
}
.lw-pop-close:hover { background: var(--lw-surface-muted); color: var(--lw-ink); }
.lw-pop-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}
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
  cursor: pointer;
}
.lw-pop-link:hover { background: var(--lw-accent-soft); border-color: var(--lw-accent); }
.lw-pop-link.secondary {
  border-color: var(--lw-border);
  background: transparent;
  color: var(--lw-ink-secondary);
}
.lw-pop-link.secondary:hover { border-color: var(--lw-accent); color: var(--lw-accent); }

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
  .ed-container { padding: 24px 20px 56px; }
  .ed-row { grid-template-columns: minmax(140px, 190px) 1fr auto; gap: 10px; }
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
}
`;
  function renderInitialHubHtml(payload, setupCmd) {
    const groupedMap = /* @__PURE__ */ new Map();
    for (const name of payload.skillOrder) {
      const sk = payload.skills[name];
      const group = sk.taskGroup ?? "General";
      const list = groupedMap.get(group);
      if (list === void 0) {
        groupedMap.set(group, [name]);
      } else {
        list.push(name);
      }
    }
    const grouped = [...groupedMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const missingBanner = payload.graphStatus === "missing" ? `<div class="banner banner-warn" style="margin-top:20px;">
          <span>No Skill Graph or Learning Journeys stored for <strong>${escapeHtml(payload.namespace)}</strong> yet. Run <code>${escapeHtml(setupCmd)}</code> in your harness to generate guided walkthroughs and dependency links.</span>
          <button class="primary" data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
        </div>` : "";
    const routerSkill = payload.mentalModel.routerSkill;
    const journeysSection = payload.journeys.length > 0 ? `<section class="ed-section-gap">
          <div class="ed-eyebrow">Guided Workflows</div>
          <div class="ed-wf-strip">
            ${payload.journeys.map((j, idx) => {
      const formattedTitle = formatArrows(j.title);
      const stepCount = j.steps.length;
      const ordinal = idx + 1 < 10 ? `0${idx + 1}` : String(idx + 1);
      return `<button type="button" class="ed-wf-col" data-pick-journey="${escapeHtml(j.id)}">
                  <div class="ed-wf-meta">
                    <span>${ordinal} \xB7 ${escapeHtml(j.category)}</span>
                    <span class="ed-wf-cta">Start ${stepCount}-step guide \u2192</span>
                  </div>
                  <div class="ed-wf-name">${escapeHtml(formattedTitle)}</div>
                  <div class="ed-wf-quote">\u201C${escapeHtml(j.userPrompt)}\u201D</div>
                </button>`;
    }).join("")}
          </div>
          ${routerSkill !== null ? `<div class="ed-router-note">Not sure which workflow fits your task? Start with <code>/${escapeHtml(routerSkill)}</code> in your harness.</div>` : ""}
        </section>` : "";
    const directorySection = `<section class="ed-section-gap">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px">
      <span class="ed-eyebrow">Skills Directory</span>
      <span style="font-size:12px;color:var(--ed-fg-3)">${payload.skillOrder.length} of ${payload.skillOrder.length}</span>
    </div>
    ${grouped.length === 0 ? '<p class="ed-empty-msg">No skills installed in this Namespace yet.</p>' : grouped.map(
      ([groupName, names]) => `<div class="ed-swiss-group">
                <div class="ed-swiss-cat">
                  <span class="ed-swiss-cat-name">${escapeHtml(groupName)}</span>
                  <span class="ed-swiss-cat-count">${names.length} ${names.length === 1 ? "skill" : "skills"}</span>
                </div>
                <div class="ed-row-list">
                  ${names.map((name) => {
        const sk = payload.skills[name];
        const edgeCount = payload.edges.filter(
          (e) => e.from === name || e.to === name
        ).length;
        const docCount = collectSkillDocItems(
          sk,
          payload.workspaceDocPresence
        ).length;
        const meta = [
          edgeCount > 0 ? `${edgeCount} ${edgeCount === 1 ? "link" : "links"}` : "",
          docCount > 0 ? `${docCount} ${docCount === 1 ? "doc" : "docs"}` : ""
        ].filter(Boolean).join(" \xB7 ");
        const statusAction = sk.status === "conflict" ? "openSkillInspector" : "toggleSkill";
        return `<div class="ed-row${sk.status === "disabled" ? " is-disabled" : ""}" data-open-skill-graph="${escapeHtml(name)}" data-skill-name="${escapeHtml(name)}" data-scope-id="${escapeHtml(sk.scopeId)}">
                        <div class="ed-row-left">
                          <button type="button" class="ed-dot-btn${sk.status === "conflict" ? " is-conflict" : ""}" data-action="${statusAction}" data-scope-id="${escapeHtml(sk.scopeId)}" data-skill-name="${escapeHtml(name)}" title="Status: ${escapeHtml(sk.status)} (click to ${sk.status === "conflict" ? "inspect & resolve conflict" : "toggle"})">
                            <span class="status-dot ${escapeHtml(sk.status)}"></span>
                          </button>
                          <span class="ed-row-name">/${escapeHtml(name)}</span>
                        </div>
                        <span class="ed-row-desc">${escapeHtml(sk.summary)}</span>
                        <div class="ed-row-right">
                          ${meta ? `<span>${escapeHtml(meta)}</span>` : ""}
                          <span class="ed-arrow">\u2192</span>
                        </div>
                      </div>`;
      }).join("")}
                </div>
              </div>`
    ).join("")}
  </section>`;
    const filterTag = payload.invocationFilter !== "all" ? `<span class="pill pill-warn">Filter: ${escapeHtml(payload.invocationFilter)}</span>` : "";
    return `<div class="ed-scroll">
    <div class="ed-container">
      <header>
        <div class="ed-hero-top">
          <div>
            <h1 class="ed-title">${escapeHtml(payload.authorDisplayName)}</h1>
            <p class="ed-subtitle">
              <span class="ns-meta">${payload.activeSkillCount}/${payload.totalSkillCount} active</span>
              <span>\xB7 Pick a workflow or click any skill to inspect its flow &amp; docs</span>
              ${filterTag}
            </p>
          </div>
          <div class="ed-hero-actions">
            <button type="button" class="ed-action-link primary" data-action="enableNamespace" data-namespace="${escapeHtml(payload.namespace)}">Enable All</button>
            <span class="ed-action-sep" aria-hidden="true"></span>
            <button type="button" class="ed-action-link" data-action="disableNamespace" data-namespace="${escapeHtml(payload.namespace)}">Disable All</button>
          </div>
        </div>
        <div class="ed-controls-bar">
          <label class="ed-search-wrap">
            <span class="ed-search-icon" aria-hidden="true">\u2315</span>
            <input id="learn-hub-search" class="ed-search-input" type="search" placeholder="Filter skills by name, category, or summary..." value="" />
          </label>
          <div class="ed-text-tabs" role="group" aria-label="Invocation filter">
            <button type="button" class="ed-text-tab active" data-hub-inv="all">All (${payload.skillOrder.length})</button>
            <button type="button" class="ed-text-tab" data-hub-inv="user">You invoke</button>
            <button type="button" class="ed-text-tab" data-hub-inv="internal">Internal</button>
          </div>
        </div>
      </header>
      ${missingBanner}
      ${journeysSection}
      ${directorySection}
    </div>
  </div>`;
  }
  function renderLearnFlowSection(graphResult, options = {}) {
    const setupCmd = `/skillbase-setup ${graphResult.namespace}`;
    const payload = buildLearnFlowPayload(
      graphResult,
      options.workspaceDocPresence ?? {},
      options.displayNameOverride,
      options.invocationFilter ?? "all"
    );
    const staleBanner = graphResult.status === "stale" ? `<div class="learn-stale-wrap"><div class="banner banner-warn" style="margin-top:0;">
          <span><strong>Stale skill graph:</strong> Skills in <code>${escapeHtml(graphResult.namespace)}</code> changed since this graph was generated.</span>
          <button data-copy="${escapeHtml(setupCmd)}">Copy Refresh Command</button>
        </div></div>` : "";
    return `${staleBanner}<div id="learn-root" class="learn-wrap">${renderInitialHubHtml(payload, setupCmd)}</div>`;
  }
  function renderLearnFlowScript(graphResult, nonce, workspaceDocPresence = {}, options = {}) {
    const payload = buildLearnFlowPayload(
      graphResult,
      workspaceDocPresence,
      options.displayNameOverride,
      options.invocationFilter ?? "all"
    );
    const setupCmd = `/skillbase-setup ${graphResult.namespace}`;
    const jsonLiteral = serializeSafeInlineJson(payload);
    const metricsLiteral = serializeSafeInlineJson(LEARN_LAYOUT_METRICS);
    const setupCmdLiteral = serializeSafeInlineJson(setupCmd);
    return `<script nonce="${escapeHtml(nonce)}">
(function () {
  const data = ${jsonLiteral};
  const LW = ${metricsLiteral};
  const setupCmd = ${setupCmdLiteral};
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
  const restoredFocusSkill = sameNs && typeof saved.focusSkillId === 'string' && Boolean(data.skills[saved.focusSkillId])
    ? saved.focusSkillId
    : null;

  let restoredMode = 'hub';
  if (sameNs && saved.mode === 'journey' && restoredJourney) {
    restoredMode = 'journey';
  } else if (sameNs && saved.mode === 'skill' && restoredFocusSkill) {
    restoredMode = 'skill';
  } else if (sameNs && !saved.mode && restoredJourney) {
    restoredMode = 'journey';
  }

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
  const detourAnchorSkill =
    restoredMode === 'journey' && restoredStepObj
      ? restoredStepObj.node
      : restoredMode === 'skill' && restoredFocusSkill
        ? restoredFocusSkill
        : null;
  let restoredDetour = null;
  if (
    sameNs &&
    detourAnchorSkill &&
    saved.activeDetour &&
    typeof saved.activeDetour === 'object' &&
    typeof saved.activeDetour.target === 'string' &&
    validNodeIds.has(saved.activeDetour.target)
  ) {
    const targetId = saved.activeDetour.target;
    const matchingForkEdge = data.edges.find(
      (e) =>
        (e.from === detourAnchorSkill && e.to === targetId && (e.kind === 'detour' || e.kind === 'alternative-to')) ||
        (e.to === detourAnchorSkill && e.from === targetId && e.kind === 'alternative-to'),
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
    restoredMode === 'journey' &&
    restoredStepObj &&
    typeof saved.activeHelper === 'string' &&
    validNodeIds.has(saved.activeHelper) &&
    Array.isArray(restoredStepObj.invokes) &&
    restoredStepObj.invokes.includes(saved.activeHelper)
      ? saved.activeHelper
      : null;

  const restoredCameraMode = sameNs && saved.cameraMode === 'focus' ? 'focus' : 'fit';
  const restoredShowCanvasDocs = sameNs && typeof saved.showCanvasDocs === 'boolean' ? saved.showCanvasDocs : true;
  const restoredSearch = sameNs && typeof saved.search === 'string' ? saved.search : '';
  const restoredInvFilter =
    sameNs && (saved.invFilter === 'user' || saved.invFilter === 'internal' || saved.invFilter === 'all')
      ? saved.invFilter
      : 'all';

  const state = {
    mode: restoredMode,
    journeyId: restoredMode === 'journey' ? restoredJourney : null,
    stepIndex: restoredStep,
    maxRevealed: restoredMaxRevealed,
    focusSkillId: restoredMode === 'skill' ? restoredFocusSkill : null,
    skillHistory: restoredMode === 'skill' && restoredFocusSkill ? [restoredFocusSkill] : [],
    activeDetour: restoredDetour,
    activeHelper: restoredHelper,
    activeStepPopover: null,
    docsPopoverSkill: null,
    cameraMode: restoredCameraMode,
    showCanvasDocs: restoredShowCanvasDocs,
    search: restoredSearch,
    invFilter: restoredInvFilter,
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
      mode: state.mode,
      journeyId: state.journeyId,
      stepIndex: state.stepIndex,
      maxRevealed: state.maxRevealed,
      focusSkillId: state.focusSkillId,
      activeDetour: state.activeDetour,
      activeHelper: state.activeHelper,
      cameraMode: state.cameraMode,
      showCanvasDocs: state.showCanvasDocs,
      search: state.search,
      invFilter: state.invFilter,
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

  function appendContinuousFlowPulse(pulseLayer, pathId, options) {
    const opts = options || {};
    const glow = opts.detour ? 'url(#lwDetourGlow)' : opts.helper ? 'url(#lwHelperGlow)' : 'url(#lwPulseGlow)';
    const core = opts.detour ? '#cbb8ff' : opts.helper ? '#f7be59' : '#70b8ff';
    const dur = opts.dur || (opts.helper ? '2.2s' : '2.4s');
    const delay = opts.delay || '0s';
    const pulseKindClass = opts.detour
      ? 'lw-pulse-detour'
      : opts.helper
        ? 'lw-pulse-helper'
        : 'lw-pulse-main';
    const grp = lwSvgEl('g', { class: pulseKindClass, 'pointer-events': 'none' });
    grp.append(
      lwSvgEl('circle', { r: opts.helper ? 9.5 : 11.5, fill: glow }),
      lwSvgEl('circle', { r: opts.helper ? 2.8 : 3.5, fill: core }),
    );
    const anim = lwSvgEl('animateMotion', {
      dur,
      begin: delay,
      repeatCount: 'indefinite',
      keyPoints: '0;1',
      keyTimes: '0;1',
      calcMode: 'spline',
      keySplines: '0.42 0 0.58 1',
    });
    anim.append(lwSvgEl('mpath', { href: '#' + pathId }));
    grp.append(anim);
    pulseLayer.append(grp);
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

  function buildDocNodesForHosts(hosts, hasHelpers) {
    const docNodes = [];
    const docStats = { totalDocs: 0, hasRead: false, hasWrite: false, hasRw: false, hasMissing: false };

    for (const host of hosts) {
      const items = collectSkillDocItems(host.skillId);
      if (items.length === 0) continue;
      docStats.totalDocs += items.length;

      const isActiveStep = host.isActive;
      const placedAbove = Boolean(host.forceDocsAbove || (isActiveStep && hasHelpers));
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
        let cursorX = host.cx - totalW / 2;
        const offsetFromCard = LW.DOC_OFFSET_Y + rowIdx * LW.DOC_ROW_PITCH;
        const chipCy = placedAbove
          ? host.cy - host.h / 2 - offsetFromCard - LW.DOC_PILL_H / 2
          : host.cy + host.h / 2 + offsetFromCard + LW.DOC_PILL_H / 2;

        for (const chip of rowChips) {
          docNodes.push({
            kind: chip.kind,
            skillId: host.skillId,
            stepIndex: host.index || 0,
            parentCx: host.cx,
            parentCy: host.cy,
            parentH: host.h,
            isActiveStep,
            placedAbove,
            row: rowIdx,
            label: chip.label,
            totalDocCount: items.length,
            item: chip.item,
            cx: cursorX + chip.w / 2,
            cy: chipCy,
            w: chip.w,
            h: LW.DOC_PILL_H,
          });
          cursorX += chip.w + LW.DOC_GAP;
        }
      });
    }

    return { docNodes, docStats };
  }

  function computeBoundsFromBoxes(boxes, extraRight) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of boxes) {
      minX = Math.min(minX, b.cx - b.w / 2);
      maxX = Math.max(maxX, b.cx + b.w / 2);
      minY = Math.min(minY, b.cy - b.h / 2);
      maxY = Math.max(maxY, b.cy + b.h / 2);
    }
    if (extraRight) maxX += extraRight;
    return { minX, minY, maxX, maxY };
  }

  function computeProgressiveLayout(journey) {
    const total = journey.steps.length;
    if (total === 0) {
      return {
        mainNodes: [],
        helperNodes: [],
        detourNodes: [],
        docNodes: [],
        docStats: { totalDocs: 0, hasRead: false, hasWrite: false, hasRw: false, hasMissing: false },
        useTiers: false,
        activeFocusBox: null,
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
        skillId: st.node,
        cx,
        cy,
        w: LW.MAIN_W,
        h: LW.MAIN_H,
        status: i === clampedStep ? 'active' : i < clampedStep ? 'completed' : 'future',
        isActive: i === clampedStep,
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

    const detourNodes = [];
    if (activeNode && state.activeDetour) {
      const onRightFlank = useTiers && activeNode.dir === -1 && activeNode.col === colsPerRow - 1;
      const detourDx = onRightFlank ? LW.DETOUR_DX_LEFT : LW.DETOUR_DX_RIGHT;
      detourNodes.push({
        target: state.activeDetour.target,
        label: state.activeDetour.label,
        kind: state.activeDetour.kind,
        cx: activeNode.cx + detourDx,
        cy: activeNode.cy + LW.DETOUR_DY,
        w: LW.DETOUR_W,
        h: LW.DETOUR_H,
      });
    }

    const built = buildDocNodesForHosts(mainNodes, helperNodes.length > 0);
    const all = mainNodes.concat(helperNodes, detourNodes, state.showCanvasDocs ? built.docNodes : []);
    const bounds = computeBoundsFromBoxes(all, useTiers && mainNodes.length >= 4 ? LW.TURNAROUND_PAD_X : 0);
    return {
      mainNodes,
      helperNodes,
      detourNodes,
      docNodes: built.docNodes,
      docStats: built.docStats,
      useTiers,
      activeFocusBox: activeNode,
      bounds,
    };
  }

  function computeSingleSkillLayout(skillId) {
    const outgoing = data.edges.filter((e) => e.from === skillId);
    const leftIds = [], rightIds = [], bottomIds = [];
    const canvasEdges = [];
    const seen = new Set([skillId]);

    for (const e of outgoing) {
      const other = e.to;
      if (seen.has(other)) continue;
      if (e.kind === 'invokes') {
        seen.add(other);
        bottomIds.push(other);
        canvasEdges.push(e);
      } else if (e.kind === 'requires') {
        seen.add(other);
        leftIds.push(other);
        canvasEdges.push(e);
      } else if (e.kind === 'flows-into') {
        seen.add(other);
        rightIds.push(other);
        canvasEdges.push(e);
      }
    }

    const detourNodes = [];
    if (state.activeDetour) {
      detourNodes.push({
        target: state.activeDetour.target,
        label: state.activeDetour.label || 'detour',
        kind: state.activeDetour.kind || 'detour',
        cx: 0,
        cy: LW.SINGLE_DETOUR_DY,
        w: LW.DETOUR_W,
        h: LW.DETOUR_H,
      });
      canvasEdges.push({
        from: skillId,
        to: state.activeDetour.target,
        kind: state.activeDetour.kind || 'detour',
        label: state.activeDetour.label || '',
      });
    }

    const placeDocsAbove = bottomIds.length > 0 && detourNodes.length === 0;
    const centerNode = {
      id: skillId,
      skillId,
      index: 0,
      cx: 0,
      cy: 0,
      w: LW.MAIN_W,
      h: LW.MAIN_H,
      zone: 'center',
      isActive: true,
      forceDocsAbove: placeDocsAbove,
    };

    const sideNodes = [];
    const placeCol = (ids, x, zone) => {
      const limited = ids.slice(0, LW.SINGLE_MAX_SIDE);
      const totalH = (limited.length - 1) * LW.SINGLE_SIDE_GAP_Y;
      limited.forEach((id, i) => {
        sideNodes.push({
          id,
          skillId: id,
          cx: x,
          cy: -totalH / 2 + i * LW.SINGLE_SIDE_GAP_Y,
          w: LW.MAIN_W,
          h: LW.MAIN_H,
          zone,
        });
      });
    };
    placeCol(leftIds, -LW.SINGLE_SIDE_DX, 'left');
    placeCol(rightIds, LW.SINGLE_SIDE_DX, 'right');

    const built = buildDocNodesForHosts([centerNode], placeDocsAbove);
    let lowestDocBottom = centerNode.cy + centerNode.h / 2;
    if (state.showCanvasDocs) {
      for (const d of built.docNodes) {
        if (!d.placedAbove) lowestDocBottom = Math.max(lowestDocBottom, d.cy + d.h / 2);
      }
    }
    const helperCy = Math.max(
      LW.SINGLE_HELPER_DY,
      lowestDocBottom + LW.SINGLE_DOC_HELPER_GAP + LW.HELPER_H / 2,
    );

    const helperNodes = [];
    const limitedHelpers = bottomIds.slice(0, LW.SINGLE_MAX_HELPERS);
    if (limitedHelpers.length > 0) {
      const startX = -((limitedHelpers.length - 1) * LW.HELPER_DX) / 2;
      limitedHelpers.forEach((id, idx) => {
        helperNodes.push({
          id,
          skillId: id,
          parentSkillId: skillId,
          cx: startX + idx * LW.HELPER_DX,
          cy: helperCy,
          w: LW.HELPER_W,
          h: LW.HELPER_H,
        });
      });
    }

    const posMap = new Map();
    posMap.set(skillId, centerNode);
    for (const n of sideNodes) posMap.set(n.id, n);
    for (const h of helperNodes) posMap.set(h.id, h);
    for (const dn of detourNodes) posMap.set(dn.target, dn);

    const all = [centerNode].concat(sideNodes, helperNodes, detourNodes, state.showCanvasDocs ? built.docNodes : []);
    return {
      centerNode,
      sideNodes,
      helperNodes,
      detourNodes,
      docNodes: built.docNodes,
      docStats: built.docStats,
      edges: canvasEdges,
      posMap,
      activeFocusBox: centerNode,
      bounds: computeBoundsFromBoxes(all, 0),
    };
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
    const s = Math.max(0.45, Math.min(1.06, Math.min(usableW / worldW, usableH / worldH)));
    const tx = rect.width / 2 - ((bounds.minX + bounds.maxX) / 2) * s;
    const ty = padTop + usableH / 2 - ((bounds.minY + bounds.maxY) / 2) * s;
    animateCameraTo({ scale: s, tx, ty }, animate, 500);
  }

  function focusActiveStepCamera(layout, animate) {
    const wrap = document.getElementById('learn-canvas-wrap');
    const vp = document.getElementById('learn-vp');
    if (!wrap || !vp || !layout || !layout.activeFocusBox) return;
    const activeNode = layout.activeFocusBox;

    const rect = wrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    let minX = activeNode.cx - 170;
    let maxX = activeNode.cx + 170;
    let minY = activeNode.cy - 92;
    let maxY = activeNode.cy + 92;

    for (const h of layout.helperNodes || []) {
      minX = Math.min(minX, h.cx - h.w / 2 - 14);
      maxX = Math.max(maxX, h.cx + h.w / 2 + 14);
      maxY = Math.max(maxY, h.cy + h.h / 2 + 20);
    }
    for (const dn of layout.detourNodes || []) {
      minX = Math.min(minX, dn.cx - dn.w / 2 - 14);
      maxX = Math.max(maxX, dn.cx + dn.w / 2 + 14);
      minY = Math.min(minY, dn.cy - dn.h / 2 - 18);
    }
    if (state.showCanvasDocs) {
      for (const d of layout.docNodes || []) {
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
      '<div class="lw-pop-actions">' +
        '<button type="button" class="lw-pop-link" data-learn-open-skill="' + esc(state.activeHelper) + '">Open in Skill Inspector \u2197</button>' +
        (data.skills[state.activeHelper]
          ? '<button type="button" class="lw-pop-link secondary" data-open-skill-graph="' + esc(state.activeHelper) + '">Skill graph \u2192</button>'
          : '') +
      '</div>';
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
            '<div class="lw-pop-kicker is-active-step">' + (state.mode === 'journey' ? 'Active step' : 'Focused skill') + '</div>' +
            '<div class="md-docs-pop-title">/' + esc(skillId) + '</div>' +
            (role ? '<div class="md-docs-pop-sub">' + esc(lwFormat(role)) + '</div>' : '') +
          '</div>' +
          '<button type="button" class="md-docs-pop-close" data-close-canvas-popover="1" aria-label="Close popover">\xD7</button>' +
        '</div>' +
        '<p class="lw-pop-summary">' + formatInlineCode((sk && sk.summary) || 'No explanation stored yet.') + '</p>' +
        docsHtml +
        '<div class="lw-pop-actions">' +
          '<button type="button" class="lw-pop-link" data-learn-open-skill="' + esc(skillId) + '">Open in Skill Inspector \u2197</button>' +
          (state.mode === 'journey' && data.skills[skillId]
            ? '<button type="button" class="lw-pop-link secondary" data-open-skill-graph="' + esc(skillId) + '">Skill graph \u2192</button>'
            : '') +
        '</div>';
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
      const hasHelpers = Boolean(layout && layout.helperNodes && layout.helperNodes.length > 0 && !state.activeDetour);
      const hasDetour = Boolean(state.activeDetour || (layout && layout.detourNodes && layout.detourNodes.length > 0));
      const parts = [
        '<span class="leg-item"><span class="leg-dot" style="background:var(--lw-accent)"></span>' + (state.mode === 'journey' ? 'Active step' : 'Focused skill') + '</span>',
      ];
      if (hasHelpers) {
        parts.push('<span class="leg-item"><span class="leg-dot" style="background:var(--lw-helper-stroke)"></span>Invoked helper</span>');
      }
      if (hasDetour) {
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
        if (state.mode !== 'hub') {
          applyCurrentCameraFraming(false);
        }
      });
      resizeObserver.observe(wrap);
    }
  }

  function buildSvgSkeleton() {
    return (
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
      '<g id="learn-vp"><g id="lw-edges"></g><g id="lw-docs" class="md-svg-doc-layer"></g><g id="lw-pulses"></g><g id="lw-nodes"></g></g>'
    );
  }

  function renderJourneyConstellation(journey, animateOverride) {
    const svg = document.getElementById('learn-svg');
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!svg || !wrap) return;

    cancelCameraAnimations();
    const layout = computeProgressiveLayout(journey);
    lastLayout = layout;
    lastBounds = layout.bounds;
    const dir = state.learnDir || 'none';
    state.learnDir = 'none';

    svg.innerHTML = buildSvgSkeleton();
    const edgesLayer = svg.querySelector('#lw-edges');
    const pulseLayer = svg.querySelector('#lw-pulses');
    const nodesLayer = svg.querySelector('#lw-nodes');

    for (let i = 0; i < layout.mainNodes.length - 1; i++) {
      const a = layout.mainNodes[i];
      const b = layout.mainNodes[i + 1];
      const spec = lwMainConnectorSpec(a, b);
      const isRecent = i === state.stepIndex - 1;
      const animateMain = dir === 'forward' && isRecent;
      const pathId = 'lw-j-edge-' + i;
      const path = lwSvgEl('path', {
        id: pathId,
        d: spec.d,
        pathLength: '1',
        class: 'lw-edge-main' + (isRecent ? ' is-recent' : '') + (animateMain ? ' lw-is-drawing' : ''),
        'marker-end': 'url(#lwArrowMain)',
      });
      edgesLayer.append(path);
      appendContinuousFlowPulse(pulseLayer, pathId, {
        dur: (2.1 + (i % 3) * 0.25).toFixed(2) + 's',
        delay: (i * 0.35).toFixed(2) + 's',
      });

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
        const pathId = 'lw-j-helper-' + idx;
        const d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
        const path = lwSvgEl('path', {
          id: pathId,
          d,
          pathLength: '1',
          class: 'lw-edge-helper' + (animateHelpers ? ' lw-is-drawing' : ''),
        });
        if (animateHelpers && idx > 0) path.style.animationDelay = idx * 40 + 'ms';
        edgesLayer.append(path);
        appendContinuousFlowPulse(pulseLayer, pathId, {
          helper: true,
          dur: '2.1s',
          delay: (idx * 0.45).toFixed(2) + 's',
        });
      });
    }

    if (activeMain && layout.detourNodes.length > 0) {
      const dn = layout.detourNodes[0];
      const x1 = activeMain.cx;
      const y1 = activeMain.cy - activeMain.h / 2;
      const x2 = dn.cx;
      const y2 = dn.cy + dn.h / 2 + 2;
      const midY = y1 + (y2 - y1) * 0.5;
      const pathId = 'lw-j-detour-0';
      const d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
      edgesLayer.append(
        lwSvgEl('path', {
          id: pathId,
          d,
          class: 'lw-edge-detour' + (dir === 'detour' ? ' lw-is-drawing-detour' : ''),
        }),
      );
      appendContinuousFlowPulse(pulseLayer, pathId, { detour: true, dur: '2.2s', delay: '0.1s' });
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

    if (layout.detourNodes.length > 0) {
      const dn = layout.detourNodes[0];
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

  function renderSingleSkillConstellation(skillId, animateOverride, preserveCamera) {
    const svg = document.getElementById('learn-svg');
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!svg || !wrap) return;

    const savedCam = preserveCamera && state.camInit ? Object.assign({}, state.cam) : null;
    cancelCameraAnimations();
    const layout = computeSingleSkillLayout(skillId);
    lastLayout = layout;
    lastBounds = layout.bounds;

    svg.innerHTML = buildSvgSkeleton();
    const edgesLayer = svg.querySelector('#lw-edges');
    const pulseLayer = svg.querySelector('#lw-pulses');
    const nodesLayer = svg.querySelector('#lw-nodes');

    const hasBottomDocs = state.showCanvasDocs && layout.docNodes.some((d) => !d.placedAbove);
    layout.edges.forEach((e, idx) => {
      const fromPos = layout.posMap.get(e.from);
      const toPos = layout.posMap.get(e.to);
      if (!fromPos || !toPos) return;
      const isHelper = e.kind === 'invokes' && e.from === skillId;
      const isDetour = e.kind === 'detour' || e.kind === 'alternative-to';
      const isRecent = !isHelper && !isDetour && e.to === skillId;

      const dx = toPos.cx - fromPos.cx;
      const dy = toPos.cy - fromPos.cy;
      const isHoriz = !isHelper && !isDetour && Math.abs(dx) >= Math.abs(dy);
      let x1 = fromPos.cx, y1 = fromPos.cy, x2 = toPos.cx, y2 = toPos.cy;
      if (isHoriz) {
        x1 += dx > 0 ? fromPos.w / 2 : -fromPos.w / 2;
        x2 += dx > 0 ? -toPos.w / 2 - 5 : toPos.w / 2 + 5;
      } else {
        y1 += dy > 0 ? fromPos.h / 2 : -fromPos.h / 2;
        y2 += dy > 0 ? -toPos.h / 2 - 2 : toPos.h / 2 + 2;
      }
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      let c1x = isHoriz ? mx : x1;
      let c1y = isHoriz ? y1 : my;
      let c2x = isHoriz ? mx : x2;
      let c2y = isHoriz ? y2 : my;
      if (isHelper && hasBottomDocs) {
        const dirSign = dx < -10 ? -1 : 1;
        x1 = fromPos.cx + dirSign * (fromPos.w * LW.HELPER_DOC_BYPASS_SHOULDER);
        c1x = x1 + dirSign * LW.HELPER_DOC_BYPASS_BOW_X;
        c1y = y1 + LW.HELPER_DOC_BYPASS_BOW_Y;
        c2x = Math.abs(dx) <= 10 ? x2 + LW.HELPER_DOC_BYPASS_BOW_X : x2;
        c2y = y2 - LW.HELPER_DOC_BYPASS_ENTRY_Y;
      }
      const d = 'M ' + x1 + ' ' + y1 + ' C ' + c1x + ' ' + c1y + ', ' + c2x + ' ' + c2y + ', ' + x2 + ' ' + y2;
      const pathId = 'lw-s-edge-' + idx;

      const edgeCls = isHelper ? 'lw-edge-helper' : isDetour ? 'lw-edge-detour' : ('lw-edge-main' + (isRecent ? ' is-recent' : ''));
      const attrs = { id: pathId, d, class: edgeCls };
      if (!isHelper && !isDetour) attrs['marker-end'] = 'url(#lwArrowMain)';
      edgesLayer.append(lwSvgEl('path', attrs));
      appendContinuousFlowPulse(pulseLayer, pathId, {
        helper: isHelper,
        detour: isDetour,
        dur: (2.0 + (idx % 3) * 0.3).toFixed(2) + 's',
        delay: ((idx % 4) * 0.32).toFixed(2) + 's',
      });

      if (!isHelper && !isDetour && e.label) {
        const labelStr = lwTrunc(lwFormat(e.label), 22);
        const pillW = Math.min(132, Math.max(56, labelStr.length * 5.3 + 14));
        const ly = isHoriz ? my - 17 : my;
        const pillG = lwSvgEl('g');
        pillG.append(lwSvgEl('rect', { class: 'lw-edge-label-bg', x: mx - pillW / 2, y: ly - 9.5, width: pillW, height: 19, rx: 9.5 }));
        const txt = lwSvgEl('text', { class: 'lw-edge-label-text', x: mx, y: ly + 3.2, 'text-anchor': 'middle' });
        txt.textContent = labelStr;
        pillG.append(txt);
        edgesLayer.append(pillG);
      }
    });

    renderDocLayer(layout);

    // Center Focused Skill Card
    const c = layout.centerNode;
    {
      const g = lwSvgEl('g', {
        class: 'lw-svg-node is-active',
        transform: 'translate(' + c.cx + ', ' + c.cy + ')',
        'data-peek-focused': c.id,
        'data-step-skill': c.id,
        'data-lw-skill-status': (data.skills[c.id] && data.skills[c.id].status) || 'enabled',
      });
      const x = -c.w / 2, y = -c.h / 2;
      g.append(lwSvgEl('rect', { class: 'lw-node-halo', x: x - 3, y: y - 3, width: c.w + 6, height: c.h + 6, rx: 17 }));
      g.append(lwSvgEl('rect', { class: 'lw-card-bg', x, y, width: c.w, height: c.h, rx: 14, filter: 'url(#lwActiveShadow)' }));
      g.append(lwSvgEl('rect', { class: 'lw-step-badge', x: x + 12, y: y + 10, width: 60, height: 18, rx: 9 }));
      const bTxt = lwSvgEl('text', { class: 'lw-badge-text', x: x + 42, y: y + 22.5, 'text-anchor': 'middle' });
      bTxt.textContent = 'FOCUSED';
      g.append(bTxt);
      const cmdLabel = '/' + c.id;
      const tEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 12, y: y + 45, 'font-size': lwTitleSize(cmdLabel.length) });
      tEl.textContent = lwTrunc(cmdLabel, 35);
      g.append(tEl);
      const rEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 12, y: y + 60 });
      rEl.textContent = lwTrunc(lwFormat(lwFindRole(c.id)), 31);
      g.append(rEl);
      nodesLayer.append(g);
    }

    // Prerequisite & Next Step Cards
    for (const n of layout.sideNodes) {
      const isPrereq = n.zone === 'left';
      const g = lwSvgEl('g', {
        class: 'lw-svg-node ' + (isPrereq ? 'is-completed' : 'is-future'),
        transform: 'translate(' + n.cx + ', ' + n.cy + ')',
        'data-open-skill-graph': n.id,
        'data-step-skill': n.id,
        'data-lw-skill-status': (data.skills[n.id] && data.skills[n.id].status) || 'enabled',
      });
      const x = -n.w / 2, y = -n.h / 2;
      g.append(lwSvgEl('rect', { class: 'lw-card-bg', x, y, width: n.w, height: n.h, rx: 14, filter: 'url(#lwCardShadow)' }));
      const bw = isPrereq ? 64 : 66;
      g.append(lwSvgEl('rect', { class: 'lw-step-badge', x: x + 12, y: y + 10, width: bw, height: 18, rx: 9 }));
      const bTxt = lwSvgEl('text', { class: 'lw-badge-text', x: x + 12 + bw / 2, y: y + 22.5, 'text-anchor': 'middle' });
      bTxt.textContent = isPrereq ? 'REQUIRES' : 'NEXT STEP';
      g.append(bTxt);
      const cmdLabel = '/' + n.id;
      const tEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 12, y: y + 45, 'font-size': lwTitleSize(cmdLabel.length) });
      tEl.textContent = lwTrunc(cmdLabel, 35);
      g.append(tEl);
      const rEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 12, y: y + 60 });
      rEl.textContent = lwTrunc(lwFormat(lwFindRole(n.id)), 31);
      g.append(rEl);
      nodesLayer.append(g);
    }

    // Runtime Helper Cards
    for (const h of layout.helperNodes) {
      const edge = lwFindEdge(h.parentSkillId, h.id, 'invokes');
      const kicker = edge && edge.label ? lwFormat(edge.label) : 'runtime helper';
      const g = lwSvgEl('g', {
        class: 'lw-svg-node is-helper',
        transform: 'translate(' + h.cx + ', ' + h.cy + ')',
        'data-peek-helper': h.id,
        'data-lw-skill-status': (data.skills[h.id] && data.skills[h.id].status) || 'enabled',
      });
      const x = -h.w / 2, y = -h.h / 2;
      g.append(lwSvgEl('rect', { class: 'lw-card-bg', x, y, width: h.w, height: h.h, rx: 12, filter: 'url(#lwCardShadow)' }));
      g.append(lwSvgEl('circle', { cx: x + 15, cy: y + 13.5, r: 3, fill: 'var(--lw-helper-stroke)' }));
      const kEl = lwSvgEl('text', { class: 'lw-helper-kicker', x: x + 23, y: y + 17 });
      kEl.textContent = lwTrunc(kicker, 30);
      g.append(kEl);
      const cmdLabel = '/' + h.id;
      const tEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 12, y: y + 34, 'font-size': lwTitleSize(cmdLabel.length) });
      tEl.textContent = lwTrunc(cmdLabel, 38);
      g.append(tEl);
      const rEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 12, y: y + 48 });
      rEl.textContent = lwTrunc(lwFormat(lwFindRole(h.id) || 'Runtime helper'), 30);
      g.append(rEl);
      nodesLayer.append(g);
    }

    // Detour / Alternative Cards
    for (const dn of layout.detourNodes) {
      const kindLabel = dn.kind === 'alternative-to' ? 'Alternative' : 'Detour';
      const g = lwSvgEl('g', {
        class: 'lw-svg-node is-detour',
        transform: 'translate(' + dn.cx + ', ' + dn.cy + ')',
        'data-open-skill-graph': dn.target,
        'data-step-skill': dn.target,
        'data-lw-skill-status': (data.skills[dn.target] && data.skills[dn.target].status) || 'enabled',
      });
      const x = -dn.w / 2, y = -dn.h / 2;
      g.append(lwSvgEl('rect', { class: 'lw-card-bg', x, y, width: dn.w, height: dn.h, rx: 14, filter: 'url(#lwCardShadow)' }));
      const kEl = lwSvgEl('text', { class: 'lw-detour-kicker', x: x + 13, y: y + 19 });
      kEl.textContent = lwTrunc(kindLabel + ' \xB7 ' + lwFormat(dn.label), 33);
      g.append(kEl);
      const cmdLabel = '/' + dn.target;
      const tEl = lwSvgEl('text', { class: 'lw-title-text', x: x + 13, y: y + 41, 'font-size': lwTitleSize(cmdLabel.length) });
      tEl.textContent = lwTrunc(cmdLabel, 34);
      g.append(tEl);
      const rEl = lwSvgEl('text', { class: 'lw-role-text', x: x + 13, y: y + 58 });
      rEl.textContent = lwTrunc(lwFormat(lwFindRole(dn.target) || 'Optional branch'), 32);
      g.append(rEl);
      nodesLayer.append(g);
    }

    syncCameraModeButtons();
    renderLegendAndDocsToggle(layout);
    bindCanvasNavigation();

    if (savedCam) {
      state.cam = savedCam;
      applyCamTransform();
      return;
    }

    const shouldAnimate = animateOverride !== undefined ? animateOverride : state.camInit;
    frameRaf = globalThis.requestAnimationFrame(() => {
      frameRaf = null;
      applyCurrentCameraFraming(shouldAnimate);
    });
  }

  function renderHub() {
    unbindCanvasNavigation();
    disconnectResizeObserver();
    cancelCameraAnimations();

    const activeEl = document.activeElement;
    const preserveSearchFocus = Boolean(activeEl && activeEl.id === 'learn-hub-search');
    const selStart = preserveSearchFocus && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;

    const q = state.search.trim().toLowerCase();
    const filtered = data.skillOrder.filter((name) => {
      const sk = data.skills[name];
      if (!sk) return false;
      if (state.invFilter === 'user' && sk.invocationMode === 'model-only') return false;
      if (state.invFilter === 'internal' && sk.invocationMode !== 'model-only') return false;
      if (!q) return true;
      return (
        name.toLowerCase().includes(q) ||
        (sk.summary || '').toLowerCase().includes(q) ||
        (sk.taskGroup || 'General').toLowerCase().includes(q)
      );
    });

    const groupedMap = new Map();
    for (const name of filtered) {
      const sk = data.skills[name];
      const g = (sk && sk.taskGroup) || 'General';
      if (!groupedMap.has(g)) groupedMap.set(g, []);
      groupedMap.get(g).push(name);
    }
    const grouped = [...groupedMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    const missingBanner =
      data.graphStatus === 'missing'
        ? '<div class="banner banner-warn" style="margin-top:20px;">' +
            '<span>No Skill Graph or Learning Journeys stored for <strong>' + esc(data.namespace) + '</strong> yet. Run <code>' + esc(setupCmd) + '</code> in your harness to generate guided walkthroughs and dependency links.</span>' +
            '<button class="primary" data-copy="' + esc(setupCmd) + '">Copy Command</button>' +
          '</div>'
        : '';

    const routerSkill = data.mentalModel && data.mentalModel.routerSkill;
    const workflowsHtml =
      data.journeys.length > 0 && !q
        ? '<section class="ed-section-gap">' +
            '<div class="ed-eyebrow">Guided Workflows</div>' +
            '<div class="ed-wf-strip">' +
              data.journeys.map((j, idx) => {
                const ordinal = idx + 1 < 10 ? '0' + (idx + 1) : String(idx + 1);
                return '<button type="button" class="ed-wf-col" data-pick-journey="' + esc(j.id) + '">' +
                  '<div class="ed-wf-meta">' +
                    '<span>' + ordinal + ' \xB7 ' + esc(j.category) + '</span>' +
                    '<span class="ed-wf-cta">Start ' + j.steps.length + '-step guide \u2192</span>' +
                  '</div>' +
                  '<div class="ed-wf-name">' + esc(lwFormat(j.title)) + '</div>' +
                  '<div class="ed-wf-quote">\u201C' + esc(j.userPrompt) + '\u201D</div>' +
                '</button>';
              }).join('') +
            '</div>' +
            (routerSkill
              ? '<div class="ed-router-note">Not sure which workflow fits your task? Start with <code>/' + esc(routerSkill) + '</code> in your harness.</div>'
              : '') +
          '</section>'
        : '';

    const filterTag =
      data.invocationFilter && data.invocationFilter !== 'all'
        ? '<span class="pill pill-warn">Filter: ' + esc(data.invocationFilter) + '</span>'
        : '';

    root.innerHTML =
      '<div class="ed-scroll">' +
        '<div class="ed-container">' +
          '<header>' +
            '<div class="ed-hero-top">' +
              '<div>' +
                '<h1 class="ed-title">' + esc(data.authorDisplayName) + '</h1>' +
                '<p class="ed-subtitle">' +
                  '<span class="ns-meta">' + data.activeSkillCount + '/' + data.totalSkillCount + ' active</span>' +
                  '<span>\xB7 Pick a workflow or click any skill to inspect its flow &amp; docs</span>' +
                  filterTag +
                '</p>' +
              '</div>' +
              '<div class="ed-hero-actions">' +
                '<button type="button" class="ed-action-link primary" data-action="enableNamespace" data-namespace="' + esc(data.namespace) + '">Enable All</button>' +
                '<span class="ed-action-sep" aria-hidden="true"></span>' +
                '<button type="button" class="ed-action-link" data-action="disableNamespace" data-namespace="' + esc(data.namespace) + '">Disable All</button>' +
              '</div>' +
            '</div>' +
            '<div class="ed-controls-bar">' +
              '<label class="ed-search-wrap">' +
                '<span class="ed-search-icon" aria-hidden="true">\u2315</span>' +
                '<input id="learn-hub-search" class="ed-search-input" type="search" placeholder="Filter skills by name, category, or summary..." value="' + esc(state.search) + '" />' +
              '</label>' +
              '<div class="ed-text-tabs" role="group" aria-label="Invocation filter">' +
                '<button type="button" class="ed-text-tab ' + (state.invFilter === 'all' ? 'active' : '') + '" data-hub-inv="all">All (' + data.skillOrder.length + ')</button>' +
                '<button type="button" class="ed-text-tab ' + (state.invFilter === 'user' ? 'active' : '') + '" data-hub-inv="user">You invoke</button>' +
                '<button type="button" class="ed-text-tab ' + (state.invFilter === 'internal' ? 'active' : '') + '" data-hub-inv="internal">Internal</button>' +
              '</div>' +
            '</div>' +
          '</header>' +
          missingBanner +
          workflowsHtml +
          '<section class="ed-section-gap">' +
            '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px">' +
              '<span class="ed-eyebrow">Skills Directory</span>' +
              '<span style="font-size:12px;color:var(--ed-fg-3)">' + filtered.length + ' of ' + data.skillOrder.length + '</span>' +
            '</div>' +
            (grouped.length === 0
              ? '<p class="ed-empty-msg">' + (data.skillOrder.length === 0 ? 'No skills installed in this Namespace yet.' : 'No skills match your current filter.') + '</p>'
              : grouped.map(([groupName, names]) =>
                  '<div class="ed-swiss-group">' +
                    '<div class="ed-swiss-cat">' +
                      '<span class="ed-swiss-cat-name">' + esc(groupName) + '</span>' +
                      '<span class="ed-swiss-cat-count">' + names.length + ' ' + (names.length === 1 ? 'skill' : 'skills') + '</span>' +
                    '</div>' +
                    '<div class="ed-row-list">' +
                      names.map((name) => {
                        const sk = data.skills[name];
                        const edgeCount = data.edges.filter((e) => e.from === name || e.to === name).length;
                        const docCount = collectSkillDocItems(name).length;
                        const metaBits = [];
                        if (edgeCount > 0) metaBits.push(edgeCount + ' ' + (edgeCount === 1 ? 'link' : 'links'));
                        if (docCount > 0) metaBits.push(docCount + ' ' + (docCount === 1 ? 'doc' : 'docs'));
                        const statusAction = sk.status === 'conflict' ? 'openSkillInspector' : 'toggleSkill';
                        return '<div class="ed-row' + (sk.status === 'disabled' ? ' is-disabled' : '') + '" data-open-skill-graph="' + esc(name) + '" data-skill-name="' + esc(name) + '" data-scope-id="' + esc(sk.scopeId) + '">' +
                          '<div class="ed-row-left">' +
                            '<button type="button" class="ed-dot-btn' + (sk.status === 'conflict' ? ' is-conflict' : '') + '" data-action="' + statusAction + '" data-scope-id="' + esc(sk.scopeId) + '" data-skill-name="' + esc(name) + '" title="Status: ' + esc(sk.status) + ' (click to ' + (sk.status === 'conflict' ? 'inspect & resolve conflict' : 'toggle') + ')">' +
                              '<span class="status-dot ' + esc(sk.status) + '"></span>' +
                            '</button>' +
                            '<span class="ed-row-name">/' + esc(name) + '</span>' +
                          '</div>' +
                          '<span class="ed-row-desc">' + esc(sk.summary) + '</span>' +
                          '<div class="ed-row-right">' +
                            (metaBits.length > 0 ? '<span>' + esc(metaBits.join(' \xB7 ')) + '</span>' : '') +
                            '<span class="ed-arrow">\u2192</span>' +
                          '</div>' +
                        '</div>';
                      }).join('') +
                    '</div>' +
                  '</div>'
                ).join('')) +
          '</section>' +
        '</div>' +
      '</div>';

    if (preserveSearchFocus) {
      const inp = document.getElementById('learn-hub-search');
      if (inp && typeof inp.focus === 'function') {
        inp.focus();
        if (selStart !== null && typeof inp.setSelectionRange === 'function') {
          inp.setSelectionRange(selStart, selStart);
        }
      }
    }
  }

  function renderSplitShell(journey, skillId) {
    const isJourney = Boolean(journey);
    const step = isJourney ? (journey.steps[state.stepIndex] || journey.steps[0]) : null;
    const activeDetour = state.activeDetour;
    const baseNodeId = isJourney ? step.node : skillId;
    const focusSkillId = activeDetour ? activeDetour.target : baseNodeId;
    const sk = data.skills[focusSkillId] || null;
    const focusRole = lwFindRole(focusSkillId) || (activeDetour ? 'Optional branch' : isJourney ? 'Workflow step' : 'Skill');

    const forks = data.edges.filter(
      (e) => (e.from === baseNodeId && (e.kind === 'detour' || e.kind === 'alternative-to')) ||
             (e.to === baseNodeId && e.kind === 'alternative-to'),
    );
    const visibleForks = activeDetour
      ? forks.filter((edge) => {
          const target = edge.from === baseNodeId ? edge.to : edge.from;
          return target !== activeDetour.target;
        })
      : forks;

    const invokedBy = [];
    if (!isJourney && !activeDetour) {
      const seenCallers = new Set();
      for (const edge of data.edges) {
        if (edge.kind === 'invokes' && edge.to === skillId && !seenCallers.has(edge.from)) {
          seenCallers.add(edge.from);
          invokedBy.push(edge);
        }
      }
    }

    const rawPrompt = isJourney
      ? (activeDetour ? ((sk && sk.examples && sk.examples[0]) || '/' + focusSkillId) : (step.prompt || '/' + step.node))
      : ((sk && sk.examples && sk.examples[0]) || '');
    const spaceIdx = rawPrompt.indexOf(' ');
    const hasExampleArgs = Boolean(rawPrompt) && spaceIdx !== -1;
    const promptHtml = hasExampleArgs
      ? '<span class="lw-prompt-slash">' + esc(rawPrompt.slice(0, spaceIdx)) + '</span>' + esc(rawPrompt.slice(spaceIdx))
      : '<span class="lw-prompt-slash">' + esc(rawPrompt) + '</span>';

    const detourSummary = activeDetour ? (activeDetour.summary || (sk && sk.summary) || '') : '';
    const detourSentences = detourSummary.match(/[^.!?]+[.!?]+/g);
    const whyCopy = activeDetour
      ? ((detourSentences && detourSentences.slice(0, 2).join(' ')) || detourSummary || 'Optional branch from this skill.')
      : isJourney
        ? step.note
        : ((sk && sk.summary) || 'No explanation stored yet.');
    const atLast = isJourney && state.stepIndex >= journey.steps.length - 1;
    const hasHowItWorks = Boolean(sk && sk.howItWorks && sk.howItWorks.length > 0);
    const hasWhenToUse = Boolean(sk && sk.whenToUse && sk.whenToUse.length > 0);

    const trailHtml = !isJourney && state.skillHistory.length > 1
      ? state.skillHistory
          .slice(0, -1)
          .map((h) => '<span class="md-coach-crumb-sep">\u203A</span><button type="button" class="md-coach-crumb-btn" data-open-skill-graph="' + esc(h) + '">/' + esc(h) + '</button>')
          .join('')
      : '';

    const stepIndicatorLabel = activeDetour
      ? (activeDetour.kind === 'alternative-to' ? 'Alternative' : 'Detour') +
        (isJourney ? ' \xB7 Step ' + (state.stepIndex + 1) : '')
      : isJourney
        ? 'Step ' + (state.stepIndex + 1) + ' of ' + journey.steps.length
        : 'Focused skill';

    root.innerHTML =
      '<div class="learn-split">' +
        '<aside class="coach-pane">' +
          '<div class="coach-body">' +
            '<div class="md-coach-top-nav">' +
              '<button type="button" class="md-coach-top-back" data-back-tasks="1">\u2190 All skills &amp; workflows</button>' +
              trailHtml +
            '</div>' +

            '<div class="lw-step-header-meta">' +
              '<div class="lw-step-meta-row">' +
                '<span class="lw-step-indicator ' + (activeDetour ? 'is-detour' : '') + '">' +
                  esc(stepIndicatorLabel) +
                '</span>' +
                '<span class="lw-scenario-mini" title="' + esc(isJourney ? lwFormat(journey.title) : ((sk && sk.taskGroup) || data.authorDisplayName)) + '">' +
                  esc(isJourney ? lwFormat(journey.title) : ((sk && sk.taskGroup) || data.authorDisplayName)) +
                '</span>' +
              '</div>' +
              (isJourney
                ? '<div class="lw-progress-track" aria-hidden="true">' +
                    journey.steps.map((_, idx) =>
                      '<div class="lw-progress-seg ' + (idx < state.stepIndex ? 'is-done' : idx === state.stepIndex ? 'is-active' : '') + '"></div>',
                    ).join('') +
                  '</div>'
                : '') +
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
              '<span class="lw-section-label">' + (isJourney ? 'Why this step runs now' : 'What it does') + '</span>' +
              '<p class="lw-why-text">' + formatInlineCode(whyCopy) + '</p>' +
            '</div>' +

            (invokedBy.length > 0
              ? '<div class="lw-coach-section">' +
                  '<span class="lw-section-label">Used By</span>' +
                  '<div class="lw-fork-pills">' +
                    invokedBy.map((edge) =>
                      '<button type="button" class="lw-fork-pill" data-open-skill-graph="' + esc(edge.from) + '">' +
                        '<span class="lw-usedby-tag">CALLER</span>' +
                        '<span>/' + esc(edge.from) + (edge.label ? ' \xB7 ' + esc(lwFormat(edge.label)) : '') + '</span>' +
                      '</button>',
                    ).join('') +
                  '</div>' +
                '</div>'
              : '') +

            (visibleForks.length > 0
              ? '<div class="lw-coach-section">' +
                  '<span class="lw-section-label">Alternative Paths</span>' +
                  '<div class="lw-fork-pills">' +
                    visibleForks.map((edge) => {
                      const target = edge.from === baseNodeId ? edge.to : edge.from;
                      const kindTag = edge.kind === 'alternative-to' ? 'ALT' : 'DETOUR';
                      const cleanLbl = edge.kind === 'detour' ? edge.label.replace(/^detour\\s+to\\s+/i, '') : edge.label;
                      return '<button type="button" class="lw-fork-pill" data-pick-detour="' + esc(target) + '" data-detour-label="' + esc(edge.label) + '" data-detour-kind="' + esc(edge.kind) + '">' +
                        '<span class="lw-fork-tag">' + kindTag + '</span>' +
                        '<span>' + esc(lwFormat(cleanLbl)) + ' \u2192 /' + esc(target) + '</span>' +
                      '</button>';
                    }).join('') +
                  '</div>' +
                '</div>'
              : '') +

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
                '<button type="button" class="md-cam-seg-btn' + (state.cameraMode === 'focus' ? ' is-active' : '') + '" data-learn-cam-mode="focus" aria-pressed="' + (state.cameraMode === 'focus' ? 'true' : 'false') + '" title="Zoom into active skill and expand all its Markdown docs">' +
                  '<svg class="md-cam-seg-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.5"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/></svg>' +
                  '<span>Focus</span>' +
                '</button>' +
                '<button type="button" class="md-cam-seg-btn' + (state.cameraMode === 'fit' ? ' is-active' : '') + '" data-learn-cam-mode="fit" aria-pressed="' + (state.cameraMode === 'fit' ? 'true' : 'false') + '" title="Fit entire revealed flow">' +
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
          (isJourney
            ? '<div class="md-canvas-stepper" role="group" aria-label="Step navigation">' +
                '<button type="button" class="md-stepper-btn" data-step-prev="1"' + (state.stepIndex === 0 && !activeDetour ? ' disabled' : '') + '>\u2190 Prev</button>' +
                '<button type="button" class="md-stepper-btn primary" data-step-next="1">' + (atLast ? 'Replay \u21BA' : 'Next \u2192') + '</button>' +
              '</div>'
            : '') +
          '<button type="button" id="learn-docs-toggle" class="md-docs-canvas-toggle' + (state.showCanvasDocs ? '' : ' is-off') + '" data-toggle-canvas-docs="1" aria-pressed="' + (state.showCanvasDocs ? 'true' : 'false') + '" hidden></button>' +
          '<div id="helper-popover" class="helper-popover" ' + (state.activeHelper ? '' : 'hidden') + '></div>' +
          '<div id="canvas-popover" class="md-docs-popover" hidden></div>' +
        '</div>' +
      '</div>';
  }

  function render() {
    persistLearnState();
    if (state.mode === 'journey' && state.journeyId) {
      const journey = data.journeys.find((j) => j.id === state.journeyId) || data.journeys[0];
      if (journey) {
        renderSplitShell(journey, null);
        renderJourneyConstellation(journey);
        renderHelperPopover();
        renderCanvasPopover(null);
        return;
      }
      state.mode = 'hub';
      state.journeyId = null;
    }

    if (state.mode === 'skill' && state.focusSkillId) {
      renderSplitShell(null, state.focusSkillId);
      renderSingleSkillConstellation(state.focusSkillId);
      renderHelperPopover();
      renderCanvasPopover(null);
      return;
    }

    renderHub();
  }

  root.addEventListener('input', (e) => {
    const target = e.target;
    if (target && target.id === 'learn-hub-search') {
      state.search = target.value || '';
      render();
    }
  });

  root.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;

    const hubInvBtn = target.closest('[data-hub-inv]');
    if (hubInvBtn) {
      const next = hubInvBtn.getAttribute('data-hub-inv');
      if (next === 'all' || next === 'user' || next === 'internal') {
        state.invFilter = next;
        render();
      }
      return;
    }

    // Let action buttons (Enable All, Disable All, Status dot toggle/openSkillInspector) bubble to host shell handler
    if (target.closest('[data-action]') || target.closest('[data-copy]')) {
      return;
    }

    const pickJ = target.closest('[data-pick-journey]');
    if (pickJ) {
      state.mode = 'journey';
      state.journeyId = pickJ.getAttribute('data-pick-journey');
      state.stepIndex = 0;
      state.maxRevealed = 0;
      clearTransientOverlays();
      state.camInit = false;
      state.learnDir = 'start';
      render();
      return;
    }

    const openGraphBtn = target.closest('[data-open-skill-graph]');
    if (openGraphBtn) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      const skillId = openGraphBtn.getAttribute('data-open-skill-graph');
      if (skillId) {
        state.mode = 'skill';
        state.journeyId = null;
        state.focusSkillId = skillId;
        const existingIdx = state.skillHistory.indexOf(skillId);
        if (existingIdx >= 0) {
          state.skillHistory = state.skillHistory.slice(0, existingIdx + 1);
        } else {
          state.skillHistory = state.skillHistory.slice(-4).concat([skillId]);
        }
        clearTransientOverlays();
        state.camInit = false;
        render();
      }
      return;
    }

    const backTasks = target.closest('[data-back-tasks]');
    if (backTasks) {
      state.mode = 'hub';
      state.journeyId = null;
      state.focusSkillId = null;
      state.skillHistory = [];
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

    const peekFocused = target.closest('[data-peek-focused]');
    if (peekFocused) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      const skillId = peekFocused.getAttribute('data-peek-focused');
      const togglingOff = state.activeStepPopover === skillId;
      closeAllPopovers(true);
      if (!togglingOff && skillId) {
        state.activeStepPopover = skillId;
        renderCanvasPopover(peekFocused);
      }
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

    function refreshActiveCanvas(reRenderFull) {
      if (state.mode === 'journey') {
        const j = data.journeys.find((x) => x.id === state.journeyId);
        if (!j) return;
        if (reRenderFull) {
          renderJourneyConstellation(j, true);
        } else {
          const nextLayout = computeProgressiveLayout(j);
          lastLayout = nextLayout;
          lastBounds = nextLayout.bounds;
          renderDocLayer(nextLayout);
          renderLegendAndDocsToggle(nextLayout);
        }
      } else if (state.mode === 'skill' && state.focusSkillId) {
        if (reRenderFull) {
          renderSingleSkillConstellation(state.focusSkillId, true, false);
        } else {
          // Single-skill helper positions depend on bottom doc row count, so redraw while preserving pan/zoom.
          renderSingleSkillConstellation(state.focusSkillId, false, true);
        }
      }
    }

    const docsToggleBtn = target.closest('[data-toggle-canvas-docs]');
    if (docsToggleBtn) {
      state.showCanvasDocs = !state.showCanvasDocs;
      if (state.docsPopoverSkill) {
        state.docsPopoverSkill = null;
        renderCanvasPopover(null);
      }
      persistLearnState();
      refreshActiveCanvas(false);
      return;
    }

    const camModeBtn = target.closest('[data-learn-cam-mode]');
    if (camModeBtn) {
      const nextMode = camModeBtn.getAttribute('data-learn-cam-mode') === 'focus' ? 'focus' : 'fit';
      const modeChanged = state.cameraMode !== nextMode;
      state.cameraMode = nextMode;
      closeAllPopovers(true);
      persistLearnState();
      if (modeChanged) {
        refreshActiveCanvas(true);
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

    if (state.mode !== 'journey' || !state.journeyId) return;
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

  globalThis.addEventListener('pagehide', () => {
    cancelCameraAnimations();
    unbindCanvasNavigation();
    disconnectResizeObserver();
  });

  globalThis.addEventListener('message', (event) => {
    const msg = event && event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
    if (msg.namespace && msg.namespace !== data.namespace) return;

    if (typeof msg.enabledCount === 'number' && typeof msg.totalCount === 'number') {
      data.activeSkillCount = msg.enabledCount;
      data.totalSkillCount = msg.totalCount;
      const metaEl = root.querySelector('.ns-meta');
      if (metaEl) {
        metaEl.textContent = msg.enabledCount + '/' + msg.totalCount + ' active';
      }
    }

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

    // Update Hub directory row dots in place without losing search/filter state
    root.querySelectorAll('.ed-row[data-skill-name]').forEach((rowEl) => {
      const name = rowEl.getAttribute('data-skill-name');
      const nextStatus = name ? statusByName.get(name) : undefined;
      if (!nextStatus) return;
      rowEl.classList.toggle('is-disabled', nextStatus === 'disabled');
      const dotBtn = rowEl.querySelector('.ed-dot-btn');
      if (dotBtn) {
        dotBtn.classList.toggle('is-conflict', nextStatus === 'conflict');
        dotBtn.setAttribute('data-action', nextStatus === 'conflict' ? 'openSkillInspector' : 'toggleSkill');
        dotBtn.setAttribute(
          'title',
          'Status: ' + nextStatus + ' (click to ' + (nextStatus === 'conflict' ? 'inspect & resolve conflict' : 'toggle') + ')',
        );
        const dot = dotBtn.querySelector('.status-dot');
        if (dot) dot.className = 'status-dot ' + nextStatus;
      }
    });

    // Update active Journey / Single-Skill canvas cards in place without resetting camera or step
    root.querySelectorAll('.lw-svg-node').forEach((nodeEl) => {
      const skillId =
        nodeEl.getAttribute('data-step-skill') ||
        nodeEl.getAttribute('data-peek-focused') ||
        nodeEl.getAttribute('data-open-skill-graph') ||
        nodeEl.getAttribute('data-peek-helper') ||
        nodeEl.getAttribute('data-learn-open-skill');
      const nextStatus = skillId ? statusByName.get(skillId) : undefined;
      if (nextStatus) {
        nodeEl.setAttribute('data-lw-skill-status', nextStatus);
      }
    });
  });

  render();
})();
<\/script>`;
  }

  // packages/vscode/src/InspectorWebviewRenderer.ts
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
:root {
  color-scheme: light dark;
  --sk-ok: var(--vscode-testing-iconPassed, #4ec9b0);
  --sk-ok-tint: rgba(78, 201, 176, 0.14);
  --sk-ok-border: rgba(78, 201, 176, 0.34);
  --sk-err: var(--vscode-errorForeground, #f14c4c);
  --sk-err-tint: rgba(241, 76, 76, 0.14);
  --sk-err-border: rgba(241, 76, 76, 0.4);
}
body.vscode-light {
  --sk-ok: #0d9488;
  --sk-ok-tint: rgba(13, 148, 136, 0.11);
  --sk-ok-border: rgba(13, 148, 136, 0.34);
  --sk-err: var(--vscode-errorForeground, #d1242f);
  --sk-err-tint: rgba(209, 36, 47, 0.1);
  --sk-err-border: rgba(209, 36, 47, 0.35);
}
body.vscode-high-contrast,
body.vscode-high-contrast-light {
  --sk-ok-border: var(--vscode-contrastBorder, #6fc3df);
  --sk-err-border: var(--vscode-contrastBorder, #f48771);
}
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
.status-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex: 0 0 7px; }
.status-dot.enabled { background: var(--sk-ok); }
.status-dot.disabled { background: var(--ed-fg-3, var(--lw-ink-muted, #858585)); opacity: 0.65; }
.status-dot.conflict { background: var(--sk-err); }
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
  <style>${SHARED_STYLES}${LEARN_FLOW_STYLES}${SKILL_INSPECTOR_STYLES}</style>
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
    const { guideResult, graphResult, invocationFilter, workspaceDocPresence = {}, nonce } = ctx;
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
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
  <style>${SHARED_STYLES}${LEARN_FLOW_STYLES}</style>
</head>
<body class="ns-guide-body">
  <main class="ns-stage">
    ${renderLearnFlowSection(effectiveGraphResult, {
      displayNameOverride: heading,
      invocationFilter,
      workspaceDocPresence
    })}
  </main>

  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = globalThis.__skillbaseVsCodeApi || (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi());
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

      document.addEventListener('click', (event) => {
        const target = event.target && typeof event.target.closest === 'function' ? event.target.closest('button') : null;
        if (!target) return;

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
    })();
  <\/script>
  ${renderLearnFlowScript(effectiveGraphResult, nonce, workspaceDocPresence, {
      displayNameOverride: heading,
      invocationFilter
    })}
</body>
</html>`;
  }
  return __toCommonJS(InspectorWebviewRenderer_exports);
})();
globalThis.SKILLBASE_RENDERERS = __SKILLBASE_RENDERERS_BUNDLE__;
