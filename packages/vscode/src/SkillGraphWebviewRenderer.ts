import {
  formatSkillGraphMermaid,
  type NamespaceGraphResult,
  type NamespaceSkillGraph,
} from '@skillbase/core';

export interface SkillGraphWebviewSkillMeta {
  readonly scopeId: string;
  readonly status: 'enabled' | 'disabled' | 'conflict';
  readonly invocationMode: string;
  readonly manualOnly: boolean;
  readonly taskGroup: string | null;
  readonly summary: string;
  readonly whenToUse: readonly string[];
  readonly howItWorks: readonly string[];
  readonly produces: string | null;
  readonly examples: readonly string[];
}

export interface SkillGraphWebviewPayload {
  readonly namespace: string;
  readonly authorDisplayName: string;
  readonly mentalModel: NamespaceSkillGraph['mentalModel'];
  readonly layers: NamespaceSkillGraph['layers'];
  readonly nodes: NamespaceSkillGraph['nodes'];
  readonly edges: NamespaceSkillGraph['edges'];
  readonly journeys: NamespaceSkillGraph['journeys'];
  readonly mermaid: string;
  readonly skills: Readonly<Record<string, SkillGraphWebviewSkillMeta>>;
}

function escapeHtmlAttr(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeSafeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildSkillGraphPayload(
  graphResult: NamespaceGraphResult,
): SkillGraphWebviewPayload | null {
  const graph = graphResult.graph;
  if (graph === null) {
    return null;
  }

  const skills: Record<string, SkillGraphWebviewSkillMeta> = {};
  for (const skill of graphResult.skills) {
    if (skills[skill.name] !== undefined && skill.scopeKind !== 'workspace') {
      continue;
    }
    skills[skill.name] = {
      scopeId: skill.scopeId,
      status: skill.status,
      invocationMode: skill.invocationMode,
      manualOnly: skill.invocationMode === 'user-only',
      taskGroup: skill.explanation?.taskGroup ?? null,
      summary: skill.explanation?.summary ?? skill.description ?? 'No explanation stored yet.',
      whenToUse: skill.explanation?.whenToUse ?? [],
      howItWorks: skill.explanation?.howItWorks ?? [],
      produces: skill.explanation?.produces ?? null,
      examples: skill.explanation?.examples ?? [],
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
    skills,
  };
}

export const SKILL_GRAPH_STYLES = `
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

export function renderSkillGraphSection(graphResult: NamespaceGraphResult): string {
  const cmd = `/skillbase-setup ${graphResult.namespace}`;
  const graph = graphResult.graph;

  if (graph === null) {
    return `<div class="sg-empty-wrap"><div class="sg-empty">
      <h2>No Mental-Model Skill Graph Yet</h2>
      <p>Generate an interactive, animated Skill Graph showing how skills in <strong>${escapeHtmlAttr(graphResult.namespace)}</strong> flow into each other, invoke runtime primitives, and form playable journeys.</p>
      <div class="code-row" style="width:100%;max-width:520px;">
        <span>${escapeHtmlAttr(cmd)}</span>
        <button class="primary" data-copy="${escapeHtmlAttr(cmd)}">Copy Command</button>
      </div>
    </div></div>`;
  }

  const staleBanner =
    graphResult.status === 'stale'
      ? `<div class="sg-stale-wrap"><div class="banner banner-warn" style="margin-top:0;">
          <span><strong>Stale skill graph:</strong> Skills in <code>${escapeHtmlAttr(graphResult.namespace)}</code> changed since this graph was generated.</span>
          <button data-copy="${escapeHtmlAttr(cmd)}">Copy Refresh Command</button>
        </div></div>`
      : '';

  const routerPill =
    graph.mentalModel.routerSkill !== null
      ? `<button class="sg-pivot-chip" data-sg-pivot="${escapeHtmlAttr(graph.mentalModel.routerSkill)}">Router: /${escapeHtmlAttr(graph.mentalModel.routerSkill)}</button>`
      : '';
  const setupPill =
    graph.mentalModel.setupSkill !== null
      ? `<button class="sg-pivot-chip" data-sg-pivot="${escapeHtmlAttr(graph.mentalModel.setupSkill)}">Setup: /${escapeHtmlAttr(graph.mentalModel.setupSkill)}</button>`
      : '';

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
        ${graph.mentalModel.principles.length > 0 ? '<button class="sg-tool-btn" id="sg-btn-rules">Rules</button>' : ''}
        <button class="sg-tool-btn" id="sg-btn-mermaid">Copy Mermaid</button>
      </div>
    </div>

    <div class="sg-workspace">
      <div class="sg-canvas-wrap" id="sg-canvas-wrap">
        <svg id="sg-svg" xmlns="http://www.w3.org/2000/svg"></svg>

        <div class="sg-focus-banner hidden" id="sg-focus-banner">
          <button class="sg-focus-back" id="sg-back-full">← Full Map</button>
          <span>Focused on <strong class="sg-focus-name" id="sg-focus-name"></strong></span>
          <span class="sg-focus-stats" id="sg-focus-stats"></span>
        </div>

        <div class="sg-rules-box hidden" id="sg-rules-box">
          <div class="sg-rules-head">
            <strong>${escapeHtmlAttr(graph.mentalModel.headline)}</strong>
            <button class="sg-ins-close" id="sg-close-rules" aria-label="Close rules">×</button>
          </div>
          <p>${escapeHtmlAttr(graph.mentalModel.summary)}</p>
          ${routerPill || setupPill ? `<div class="sg-rules-pivots">${routerPill}${setupPill}</div>` : ''}
          ${graph.mentalModel.principles.length > 0 ? `<ul>${graph.mentalModel.principles.map((p) => `<li>${escapeHtmlAttr(p)}</li>`).join('')}</ul>` : ''}
        </div>

        <div class="lw-cam-controls sg-cam-hud">
          <button class="lw-cam-btn" id="sg-zoom-out" aria-label="Zoom out">−</button>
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
          <button class="sg-ins-close" id="sg-ins-close" aria-label="Close details">×</button>
        </div>
        <div class="sg-ins-body" id="sg-ins-body"></div>
        <div class="sg-ins-foot">
          <button class="lw-pop-link" id="sg-ins-open">Open in Skill Inspector ↗</button>
        </div>
      </aside>
    </div>
  </div>`;
}

export function renderSkillGraphScript(graphResult: NamespaceGraphResult, nonce: string): string {
  const payload = buildSkillGraphPayload(graphResult);
  if (payload === null) {
    return '';
  }

  const jsonLiteral = serializeSafeInlineJson(payload);

  return `<script nonce="${escapeHtmlAttr(nonce)}">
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
    return String(s || '').replace(/\\s*->\\s*/g, ' → ');
  }

  function trunc(s, max) {
    const str = String(s || '');
    return str.length > max ? str.slice(0, max - 1) + '…' : str;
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
      topNodes.forEach((n, i) => positions.set(n.id, { x: spineStartX + PAD + i * (NODE_W + GAP_X), y: cursorY + HEAD_H, w: NODE_W, h: NODE_H, layer: topLayer, node: n }));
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
      leftNodes.forEach((n, idx) => positions.set(n.id, { x: leftX + PAD, y: 26 + HEAD_H + idx * (NODE_H + GAP_Y), w: NODE_W, h: NODE_H, layer: leftLayer, node: n }));
      leftBottomY = 26 + leftH;
    }

    for (const fLayer of byBand.bottom) {
      const fNodes = nodesIn(fLayer.id);
      const isCollapsed = state.collapsedLayers.has(fLayer.id);
      const maxCols = Math.max(5, Math.floor((spineW - PAD * 2 + GAP_X) / (NODE_W + GAP_X)));
      if (isCollapsed) {
        const h = 46;
        boxes.push({ layer: fLayer, x: spineStartX, y: cursorY, w: spineW, h, collapsed: true, count: fNodes.length });
        fNodes.forEach((n, idx) => positions.set(n.id, { x: spineStartX + PAD + (idx % maxCols) * 32, y: cursorY + 10, w: NODE_W, h: NODE_H, layer: fLayer, node: n, hiddenByCollapse: true }));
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
      ids.forEach((id, i) => placeNode(id, x0 + Math.floor(i / rows) * (NODE_W + subGapX), startY + (i % rows) * (NODE_H + GAP_Y), 'left'));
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
      ids.forEach((id, i) => placeNode(id, x0 + Math.floor(i / rows) * (NODE_W + subGapX), startY + (i % rows) * (NODE_H + GAP_Y), 'right'));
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
      topIds.forEach((id, idx) => placeNode(id, startX + (idx % cols) * (NODE_W + gapX), startY + Math.floor(idx / cols) * (NODE_H + GAP_Y), 'top'));
      focusZones.push({ label: 'Detours & Alternatives', x: startX - PAD, y: startY - HEAD_H, w: rowW + PAD * 2, h: rowH + HEAD_H + PAD, color: edgeMeta.detour.color });
    }
    if (bottomIds.length > 0) {
      const gapX = 24, maxCols = bottomIds.length > 12 ? 6 : 4, cols = Math.min(bottomIds.length, maxCols), rows = Math.ceil(bottomIds.length / cols);
      const rowW = cols * NODE_W + (cols - 1) * gapX, rowH = rows * NODE_H + (rows - 1) * GAP_Y;
      const startX = centerX - rowW / 2;
      const baseY = centerY + NODE_H / 2 + ROW_GAP;
      const startY = rowW + PAD * 2 <= innerCorridorW ? baseY : Math.max(baseY, sideMaxY + HEAD_H + 34);
      bottomIds.forEach((id, idx) => placeNode(id, startX + (idx % cols) * (NODE_W + gapX), startY + Math.floor(idx / cols) * (NODE_H + GAP_Y), 'bottom'));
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
      document.getElementById('sg-focus-stats').textContent = count + ' connected · ' + (useReflow ? 'Focus Reflow' : 'Map');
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
        const hint = collapsible ? (b.collapsed ? '▸ Expand ' + b.count + ' skills' : '▾ Collapse') : b.count + (b.count === 1 ? ' skill' : ' skills');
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
    const upstream = graph.edges.filter((e) => e.to === id && (e.kind === 'flows-into' || e.kind === 'detour'));
    const downstream = graph.edges.filter((e) => e.from === id && (e.kind === 'flows-into' || e.kind === 'detour'));
    const requires = graph.edges.filter((e) => e.from === id && e.kind === 'requires');
    const alts = graph.edges.filter((e) => (e.from === id || e.to === id) && e.kind === 'alternative-to');
    const chips = (list, targetFn) => '<div class="sg-pivot-chips">' + list.map((e) => {
      const t = targetFn(e);
      return '<button class="sg-pivot-chip" data-sg-pivot="' + esc(t) + '">/' + esc(t) + ' <span class="sg-pivot-tag">' + esc(formatArrows(e.label)) + '</span></button>';
    }).join('') + '</div>';

    document.getElementById('sg-ins-body').innerHTML =
      '<p class="lw-why-text">' + esc(meta.summary || 'No summary stored.') + '</p>' +
      (meta.produces ? '<div class="lw-produces-callout"><svg class="lw-produces-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg><p class="lw-produces-text">' + esc(meta.produces) + '</p></div>' : '') +
      (invokes.length ? '<div><div class="sg-sec-title">Calls Internally</div>' + chips(invokes, (e) => e.to) + '</div>' : '') +
      (calledBy.length ? '<div><div class="sg-sec-title">Invoked By (' + calledBy.length + ')</div>' + chips(calledBy, (e) => e.from) + '</div>' : '') +
      (upstream.length ? '<div><div class="sg-sec-title">Before This</div>' + chips(upstream, (e) => e.from) + '</div>' : '') +
      (downstream.length ? '<div><div class="sg-sec-title">Next Steps</div>' + chips(downstream, (e) => e.to) + '</div>' : '') +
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
    requestAnimationFrame(() => renderGraph({ autoFit: true }));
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
  document.getElementById('sg-back-full').addEventListener('click', () => exitFocus(true));
  document.getElementById('sg-ins-close').addEventListener('click', () => exitFocus(true));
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

  document.getElementById('sg-zoom-in').addEventListener('click', () => animateCamera(Math.min(2.2, state.scale * 1.2), state.tx, state.ty, 180));
  document.getElementById('sg-zoom-out').addEventListener('click', () => animateCamera(Math.max(0.28, state.scale * 0.82), state.tx, state.ty, 180));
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
    const themeObserver = new MutationObserver(() => renderGraph({ instantNodes: true, autoFit: false }));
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
</script>`;
}
