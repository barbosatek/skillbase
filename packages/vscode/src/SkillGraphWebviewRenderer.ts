import { formatSkillGraphMermaid, type NamespaceGraphResult, type NamespaceSkillGraph } from '@skillbase/core';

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
.sg-shell {
  margin-top: 14px;
  border: 1px solid var(--vscode-panel-border, #3c3c3c);
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--vscode-editor-background, #1e1e1e);
}
.sg-mental-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  background: var(--vscode-sideBar-background, #252526);
  border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c);
}
.sg-mental-thesis { display: flex; flex-direction: column; gap: 3px; max-width: 680px; }
.sg-mental-headline { font-size: 13px; font-weight: 700; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sg-mental-sub { font-size: 11.5px; color: var(--vscode-descriptionForeground, #969696); }
.sg-journeys { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sg-journey-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground, #969696); font-weight: 600; }
.sg-journey-btn { border-radius: 999px; padding: 3px 10px; font-size: 11.5px; }
.sg-journey-btn.active { border-color: #4ec9b0; background: rgba(78, 201, 176, 0.2); }
.sg-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 6px 14px;
  border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c);
  font-size: 11.5px;
}
.sg-edge-chips, .sg-toggles { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sg-edge-chip {
  display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px;
  border: 1px solid var(--vscode-panel-border, #3c3c3c);
  background: var(--vscode-sideBar-background, #252526);
  cursor: pointer; user-select: none;
}
.sg-edge-chip.off { opacity: 0.38; text-decoration: line-through; }
.sg-swatch { width: 14px; height: 3px; border-radius: 2px; display: inline-block; }
.sg-swatch.dashed { background: repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 7px); height: 2px; }
.sg-search {
  background: var(--vscode-input-background, #1e1e1e);
  color: var(--vscode-input-foreground, #cccccc);
  border: 1px solid var(--vscode-input-border, #3c3c3c);
  border-radius: 4px; padding: 3px 8px; font-size: 12px; width: 150px;
}
.sg-workspace { display: flex; height: 64vh; min-height: 440px; position: relative; }
.sg-canvas-wrap {
  flex: 1; min-width: 0; position: relative; overflow: hidden; cursor: grab;
  background-color: var(--vscode-editor-background, #1e1e1e);
  background-image: radial-gradient(rgba(128, 128, 128, 0.16) 1px, transparent 1px);
  background-size: 20px 20px;
}
.sg-canvas-wrap.panning { cursor: grabbing; }
svg#sg-svg { width: 100%; height: 100%; display: block; }
@keyframes sgDashFlow { from { stroke-dashoffset: 28; } to { stroke-dashoffset: 0; } }
@keyframes sgPulseRing { 0% { opacity: 0.78; transform: scale(1); } 75% { opacity: 0; transform: scale(1.07); } 100% { opacity: 0; transform: scale(1.07); } }
.sg-band-bg { fill: var(--vscode-sideBar-background, #252526); fill-opacity: 0.55; stroke: var(--vscode-panel-border, #3c3c3c); stroke-width: 1; rx: 10; }
.sg-focus-zone-bg { fill: var(--vscode-sideBar-background, #252526); fill-opacity: 0.45; stroke: var(--vscode-panel-border, #3c3c3c); stroke-dasharray: 5 4; stroke-width: 1; rx: 10; }
.sg-band-header { cursor: pointer; }
.sg-band-title { fill: var(--vscode-editor-foreground, #cccccc); font-size: 11.5px; font-weight: 700; }
.sg-band-sub { fill: var(--vscode-descriptionForeground, #969696); font-size: 10.5px; }
.sg-edges-layer, #sg-pulses-layer, #sg-labels-layer { transition: opacity 0.22s ease; }
.sg-edges-layer.settling { opacity: 0; transition: none; }
.sg-edge-base { fill: none; transition: opacity 0.22s ease, stroke-width 0.2s ease; pointer-events: none; }
.sg-edge-base.dimmed { opacity: 0.03; }
.sg-edge-base.subtle { opacity: 0.34; }
.sg-edge-base.active { opacity: 0.96; }
.sg-edge-flow { fill: none; pointer-events: none; stroke-dasharray: 8 20; animation: sgDashFlow 1.1s linear infinite; }
.sg-edge-label-bg { fill: var(--vscode-sideBar-background, #252526); stroke: var(--vscode-panel-border, #3c3c3c); stroke-width: 0.95; rx: 4; }
.sg-edge-label-txt { fill: var(--vscode-editor-foreground, #cccccc); font-size: 10px; font-weight: 600; text-anchor: middle; pointer-events: none; }
.sg-node-g { cursor: pointer; transition: transform 0.44s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease; }
.sg-node-g.no-anim { transition: none; }
.sg-node-g.dimmed { opacity: 0.12; }
.sg-node-g.faded-away { opacity: 0; pointer-events: none; }
.sg-node-card { fill: var(--vscode-sideBar-background, #252526); stroke: var(--vscode-panel-border, #3c3c3c); stroke-width: 1.2; rx: 7; transition: stroke 0.15s, stroke-width 0.15s; }
.sg-node-g:hover .sg-node-card { stroke: var(--vscode-focusBorder, #007acc); }
.sg-node-g.selected .sg-node-card { stroke: var(--vscode-focusBorder, #007acc); stroke-width: 2.6; }
.sg-node-g.journey-current .sg-node-card { stroke: #4ec9b0; stroke-width: 2.6; }
.sg-node-g.journey-invoked .sg-node-card { stroke: #e5c07b; stroke-width: 2.2; }
.sg-node-aura { fill: none; stroke-width: 3; rx: 9; opacity: 0; pointer-events: none; transform-box: fill-box; transform-origin: center; }
.sg-node-g.journey-current .sg-node-aura, .sg-node-g.selected .sg-node-aura { animation: sgPulseRing 1.8s ease-out infinite; }
.sg-node-name { fill: var(--vscode-editor-foreground, #cccccc); font-family: var(--vscode-editor-font-family, monospace); font-size: 11.5px; font-weight: 600; pointer-events: none; }
.sg-node-role { fill: var(--vscode-descriptionForeground, #969696); font-size: 10px; pointer-events: none; }
.sg-node-pill-bg { fill: var(--vscode-badge-background, #3a3d41); rx: 3; }
.sg-node-pill-txt { fill: var(--vscode-badge-foreground, #ffffff); font-size: 8.5px; font-family: var(--vscode-editor-font-family, monospace); pointer-events: none; }
.sg-focus-banner {
  position: absolute; top: 10px; left: 12px; display: flex; align-items: center; gap: 8px;
  background: var(--vscode-sideBar-background, #252526);
  border: 1px solid var(--vscode-focusBorder, #007acc); border-radius: 999px;
  padding: 4px 10px 4px 12px; font-size: 12px; z-index: 12;
}
.sg-focus-banner.hidden, .sg-story-card.hidden, .sg-rules-box.hidden, .sg-inspector.hidden { display: none; }
.sg-rules-box {
  position: absolute; top: 48px; left: 12px; max-width: 360px;
  background: var(--vscode-sideBar-background, #252526);
  border: 1px solid var(--vscode-panel-border, #3c3c3c); border-radius: 6px;
  padding: 8px 12px; font-size: 11.5px; z-index: 13;
}
.sg-rules-box ul { margin: 6px 0 0; padding-left: 16px; }
.sg-zoom-hud {
  position: absolute; bottom: 12px; left: 12px; display: flex; gap: 4px;
  background: var(--vscode-sideBar-background, #252526);
  border: 1px solid var(--vscode-panel-border, #3c3c3c); border-radius: 5px; padding: 3px; z-index: 10;
}
.sg-story-card {
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%);
  width: min(560px, calc(100% - 24px));
  background: var(--vscode-sideBar-background, #252526);
  border: 1px solid #4ec9b0; border-radius: 8px; padding: 10px 14px;
  display: flex; flex-direction: column; gap: 7px; z-index: 12;
}
.sg-story-top, .sg-story-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.sg-story-progress { display: flex; gap: 4px; align-items: center; }
.sg-story-dot { width: 8px; height: 8px; border-radius: 999px; background: var(--vscode-panel-border, #3c3c3c); cursor: pointer; }
.sg-story-dot.done { background: rgba(78, 201, 176, 0.55); }
.sg-story-dot.active { width: 20px; background: #4ec9b0; }
.sg-inspector {
  width: 340px; max-width: 44%;
  background: var(--vscode-sideBar-background, #252526);
  border-left: 1px solid var(--vscode-panel-border, #3c3c3c);
  display: flex; flex-direction: column; overflow: hidden; z-index: 11;
}
.sg-ins-head { padding: 10px 12px; border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c); display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.sg-ins-head h3 { margin: 0 0 4px; font-size: 14px; font-family: var(--vscode-editor-font-family, monospace); }
.sg-ins-body { padding: 10px 12px; overflow-y: auto; flex: 1; font-size: 12px; }
.sg-ins-body h4 { margin: 12px 0 5px; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--vscode-descriptionForeground, #969696); }
.sg-ins-foot { padding: 8px 12px; border-top: 1px solid var(--vscode-panel-border, #3c3c3c); display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.sg-pivot-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.sg-pivot-chip { font-family: var(--vscode-editor-font-family, monospace); font-size: 11px; padding: 2px 7px; border-radius: 4px; }
.sg-empty {
  margin-top: 14px; padding: 20px; border-radius: 6px;
  border: 1px dashed var(--vscode-panel-border, #3c3c3c);
  background: var(--vscode-sideBar-background, #252526);
  display: flex; flex-direction: column; gap: 10px; align-items: flex-start;
}
`;

export function renderSkillGraphSection(graphResult: NamespaceGraphResult): string {
  const cmd = `/skillbase-graph ${graphResult.namespace}`;
  const graph = graphResult.graph;

  if (graph === null) {
    return `<div class="sg-empty">
      <h2 style="margin:0;">No Mental-Model Skill Graph Yet</h2>
      <p style="margin:0;">Generate an interactive, animated Skill Graph showing how skills in <strong>${escapeHtmlAttr(graphResult.namespace)}</strong> flow into each other, invoke runtime primitives, and form playable journeys.</p>
      <div class="code-row" style="width:100%;max-width:520px;">
        <span>${escapeHtmlAttr(cmd)}</span>
        <button class="primary" data-copy="${escapeHtmlAttr(cmd)}">Copy Command</button>
      </div>
    </div>`;
  }

  const staleBanner =
    graphResult.status === 'stale'
      ? `<div class="banner banner-warn">
          <span><strong>Stale skill graph:</strong> Skills in <code>${escapeHtmlAttr(graphResult.namespace)}</code> changed since this graph was generated.</span>
          <button data-copy="${escapeHtmlAttr(cmd)}">Copy Refresh Command</button>
        </div>`
      : '';

  const routerPill =
    graph.mentalModel.routerSkill !== null
      ? `<button class="pill pill-link" data-sg-pivot="${escapeHtmlAttr(graph.mentalModel.routerSkill)}">Router: /${escapeHtmlAttr(graph.mentalModel.routerSkill)}</button>`
      : '';
  const setupPill =
    graph.mentalModel.setupSkill !== null
      ? `<button class="pill pill-link" data-sg-pivot="${escapeHtmlAttr(graph.mentalModel.setupSkill)}">Setup: /${escapeHtmlAttr(graph.mentalModel.setupSkill)}</button>`
      : '';

  return `${staleBanner}
  <div class="sg-shell">
    <div class="sg-mental-bar">
      <div class="sg-mental-thesis">
        <div class="sg-mental-headline">
          <span>${escapeHtmlAttr(graph.mentalModel.headline)}</span>
          ${routerPill}
          ${setupPill}
        </div>
        <div class="sg-mental-sub">${escapeHtmlAttr(graph.mentalModel.summary)}</div>
      </div>
      <div class="sg-journeys" id="sg-journeys"></div>
    </div>

    <div class="sg-toolbar">
      <div class="sg-edge-chips" id="sg-edge-chips">
        <span class="sg-edge-chip" data-edge="flows-into"><span class="sg-swatch" style="background:#4ec9b0"></span>flows-into</span>
        <span class="sg-edge-chip" data-edge="invokes"><span class="sg-swatch" style="background:#e5c07b"></span>invokes</span>
        <span class="sg-edge-chip" data-edge="detour"><span class="sg-swatch dashed" style="color:#56b6c2"></span>detour</span>
        <span class="sg-edge-chip" data-edge="requires"><span class="sg-swatch dashed" style="color:#c678dd"></span>requires</span>
        <span class="sg-edge-chip" data-edge="alternative-to"><span class="sg-swatch dashed" style="color:#e06c75"></span>alternative-to</span>
      </div>
      <div class="sg-toggles">
        <input id="sg-search" class="sg-search" type="search" placeholder="Search graph..." />
        <button class="primary" id="sg-lens-reflow">Focus Reflow</button>
        <button id="sg-lens-inplace">Keep Map</button>
        <button class="primary" id="sg-depth-1">1-Hop</button>
        <button id="sg-depth-full">Full Chain</button>
        <button id="sg-btn-rules">Rules</button>
        <button id="sg-btn-mermaid">Copy Mermaid</button>
      </div>
    </div>

    <div class="sg-workspace">
      <div class="sg-canvas-wrap" id="sg-canvas-wrap">
        <svg id="sg-svg" xmlns="http://www.w3.org/2000/svg"></svg>

        <div class="sg-focus-banner hidden" id="sg-focus-banner">
          <button id="sg-back-full">← Full Map</button>
          <span>Focused on <strong id="sg-focus-name"></strong></span>
          <span id="sg-focus-stats" style="opacity:0.75;"></span>
        </div>

        <div class="sg-rules-box hidden" id="sg-rules-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Author Mental Model Rules</strong>
            <button id="sg-close-rules" style="padding:1px 6px;">✕</button>
          </div>
          <ul>${graph.mentalModel.principles.map((p) => `<li>${escapeHtmlAttr(p)}</li>`).join('')}</ul>
        </div>

        <div class="sg-zoom-hud">
          <button id="sg-zoom-out">−</button>
          <button id="sg-zoom-reset">100%</button>
          <button id="sg-zoom-in">+</button>
          <button id="sg-zoom-fit">Fit</button>
        </div>

        <div class="sg-story-card hidden" id="sg-story-card">
          <div class="sg-story-top">
            <strong id="sg-story-title"></strong>
            <button id="sg-story-stop">Exit ✕</button>
          </div>
          <div id="sg-story-note" style="font-size:12px;"></div>
          <div id="sg-story-invokes" style="font-size:11px;color:#e5c07b;"></div>
          <div class="sg-story-controls">
            <div class="sg-story-progress" id="sg-story-progress"></div>
            <div style="display:flex;gap:5px;">
              <button id="sg-story-prev">◀ Prev</button>
              <button class="primary" id="sg-story-play">▶ Auto-Play</button>
              <button id="sg-story-next">Next ▶</button>
              <button id="sg-story-focus">Focus Skill →</button>
            </div>
          </div>
        </div>
      </div>

      <aside class="sg-inspector hidden" id="sg-inspector">
        <div class="sg-ins-head">
          <div>
            <h3 id="sg-ins-name"></h3>
            <div class="meta" id="sg-ins-pills"></div>
          </div>
          <button id="sg-ins-close">✕</button>
        </div>
        <div class="sg-ins-body" id="sg-ins-body"></div>
        <div class="sg-ins-foot">
          <span id="sg-ins-foot-meta" style="font-size:11px;opacity:0.75;"></span>
          <button class="primary" id="sg-ins-open">Open in Skill Inspector ↗</button>
        </div>
      </aside>
    </div>
  </div>`;
}

export function renderSkillGraphScript(
  graphResult: NamespaceGraphResult,
  nonce: string,
): string {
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
  const NODE_W = 196;
  const NODE_H = 48;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const EDGE_META = {
    'flows-into': { color: '#4ec9b0', width: 2.2, dash: '', marker: 'flows-into' },
    'invokes': { color: '#e5c07b', width: 2.4, dash: '', marker: 'invokes' },
    'detour': { color: '#56b6c2', width: 1.9, dash: '6 4', marker: 'detour' },
    'requires': { color: '#c678dd', width: 1.5, dash: '3 4', marker: 'requires' },
    'alternative-to': { color: '#e06c75', width: 1.6, dash: '8 4', marker: 'alternative-to' },
  };

  const state = {
    selectedId: null,
    hoveredId: null,
    search: '',
    focusLens: 'reflow',
    depthMode: '1hop',
    enabledEdges: new Set(['flows-into', 'invokes', 'detour', 'requires', 'alternative-to']),
    collapsedLayers: new Set(graph.layers.filter((l) => l.defaultCollapsed).map((l) => l.id)),
    journeyId: null,
    journeyStep: 0,
    journeyPlaying: false,
    journeyTimer: null,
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

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function stopJourneyAutoPlay() {
    state.journeyPlaying = false;
    if (state.journeyTimer !== null) {
      clearInterval(state.journeyTimer);
      state.journeyTimer = null;
    }
    const btn = document.getElementById('sg-story-play');
    if (btn) btn.textContent = '▶ Auto-Play';
  }

  function cancelCameraAnim() {
    if (state.cameraAnim) {
      cancelAnimationFrame(state.cameraAnim);
      state.cameraAnim = null;
    }
  }

  function computeBaseLayout() {
    const GAP_X = 34, GAP_Y = 14, PAD = 16, HEAD_H = 34;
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
    for (const b of boxes) { maxX = Math.max(maxX, b.x + b.w + 40); maxY = Math.max(maxY, b.y + b.h + 80); }
    return { positions, boxes, focusZones: [], bounds: { minX: 0, minY: 0, maxX, maxY }, isReflow: false };
  }

  function computeFocusReflowLayout(rootId, highlight, baseLayout) {
    const positions = new Map();
    const layerById = new Map(graph.layers.map((l) => [l.id, l]));
    const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
    const focusZones = [];
    for (const [id, p] of baseLayout.positions.entries()) positions.set(id, { ...p });

    const activeEdges = graph.edges.filter((e) => state.enabledEdges.has(e.kind));
    const connectedIds = [...highlight.nodes].filter((id) => id !== rootId);
    const GAP_Y = 20, COL_GAP = 105, ROW_GAP = 86, PAD = 16, HEAD_H = 30;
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
        focusZones.push({ label: isPrim ? 'Called By / Upstream' : 'Before This & Prerequisites', x: x0 - PAD, y: startY - HEAD_H, w: w + PAD * 2, h: h + HEAD_H + PAD, color: '#c586c0' });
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
        focusZones.push({ label: 'Next Steps (Downstream)', x: x0 - PAD, y: startY - HEAD_H, w: w + PAD * 2, h: h + HEAD_H + PAD, color: '#4ec9b0' });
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
      focusZones.push({ label: 'Detours & Alternatives', x: startX - PAD, y: startY - HEAD_H, w: rowW + PAD * 2, h: rowH + HEAD_H + PAD, color: '#56b6c2' });
    }
    if (bottomIds.length > 0) {
      const gapX = 24, maxCols = bottomIds.length > 12 ? 6 : 4, cols = Math.min(bottomIds.length, maxCols), rows = Math.ceil(bottomIds.length / cols);
      const rowW = cols * NODE_W + (cols - 1) * gapX, rowH = rows * NODE_H + (rows - 1) * GAP_Y;
      const startX = centerX - rowW / 2;
      const baseY = centerY + NODE_H / 2 + ROW_GAP;
      const startY = rowW + PAD * 2 <= innerCorridorW ? baseY : Math.max(baseY, sideMaxY + HEAD_H + 34);
      bottomIds.forEach((id, idx) => placeNode(id, startX + (idx % cols) * (NODE_W + gapX), startY + Math.floor(idx / cols) * (NODE_H + GAP_Y), 'bottom'));
      focusZones.push({ label: 'Calls Under the Hood (Runtime Invokes)', x: startX - PAD, y: startY - HEAD_H, w: rowW + PAD * 2, h: rowH + HEAD_H + PAD, color: '#e5c07b' });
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

  function getActiveJourneyContext() {
    if (!state.journeyId) return null;
    const journey = graph.journeys.find((j) => j.id === state.journeyId);
    if (!journey) return null;
    const step = journey.steps[state.journeyStep];
    if (!step) return null;
    const visitedNodes = new Set();
    const currentFocusNodes = new Set([step.node, ...(step.invokes || [])]);
    const invokedNow = new Set(step.invokes || []);
    const activeEdgeKeys = new Set(), pulseEdgeKeys = new Set();
    for (let i = 0; i <= state.journeyStep; i++) {
      const s = journey.steps[i];
      visitedNodes.add(s.node);
      for (const inv of s.invokes || []) visitedNodes.add(inv);
      if (i > 0) {
        const prev = journey.steps[i - 1].node;
        activeEdgeKeys.add(prev + '->' + s.node);
        if (i === state.journeyStep) { pulseEdgeKeys.add(prev + '->' + s.node); currentFocusNodes.add(prev); }
      }
    }
    for (const inv of invokedNow) { activeEdgeKeys.add(step.node + '->' + inv); pulseEdgeKeys.add(step.node + '->' + inv); }
    return { journey, step, visitedNodes, currentFocusNodes, invokedNow, activeEdgeKeys, pulseEdgeKeys };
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

  function initSvg() {
    nodeDomMap.clear();
    const defs = ['<defs>',
      ...Object.entries(EDGE_META).map(([kind, m]) => '<marker id="sg-mk-' + kind + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="' + m.color + '" /></marker>'),
      '<filter id="sg-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
      '</defs>'].join('');
    svg.innerHTML = defs + '<g id="sg-viewport" transform="translate(' + state.tx + ', ' + state.ty + ') scale(' + state.scale + ')"><g id="sg-bands-layer"></g><g id="sg-edges-layer" class="sg-edges-layer"></g><g id="sg-pulses-layer"></g><g id="sg-nodes-layer"></g><g id="sg-labels-layer"></g></g>';

    const nodesLayer = document.getElementById('sg-nodes-layer');
    const layerMap = new Map(graph.layers.map((l) => [l.id, l]));
    for (const node of graph.nodes) {
      const layer = layerMap.get(node.layer);
      const meta = graph.skills[node.id] || {};
      const statusColor = meta.status === 'conflict' ? '#f14c4c' : meta.status === 'enabled' ? '#4ec9b0' : '#858585';
      const badgeText = meta.manualOnly ? 'user-only' : '';
      const badgeW = badgeText ? 52 : 0;
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'sg-node-g no-anim');
      g.setAttribute('data-sg-node', node.id);
      g.innerHTML =
        '<rect class="sg-node-aura" x="-3" y="-3" width="' + (NODE_W + 6) + '" height="' + (NODE_H + 6) + '" stroke="#007acc" />' +
        '<rect class="sg-node-card" width="' + NODE_W + '" height="' + NODE_H + '" />' +
        '<rect width="4" height="' + NODE_H + '" rx="2" fill="' + (layer ? layer.color : '#007acc') + '" />' +
        '<circle cx="15" cy="17" r="3.5" fill="' + statusColor + '" />' +
        '<text class="sg-node-name" x="24" y="21">/' + esc(node.id.length > 21 ? node.id.slice(0, 20) + '…' : node.id) + '</text>' +
        '<text class="sg-node-role" x="14" y="38">' + esc((node.role || meta.taskGroup || '').slice(0, 24)) + '</text>' +
        (badgeText ? '<rect class="sg-node-pill-bg" x="' + (NODE_W - badgeW - 7) + '" y="27" width="' + badgeW + '" height="14" /><text class="sg-node-pill-txt" x="' + (NODE_W - badgeW / 2 - 7) + '" y="37" text-anchor="middle">' + badgeText + '</text>' : '');
      nodesLayer.appendChild(g);
      nodeDomMap.set(node.id, g);
    }

    const journeysEl = document.getElementById('sg-journeys');
    if (journeysEl && graph.journeys.length > 0) {
      journeysEl.innerHTML = '<span class="sg-journey-label">Walkthroughs:</span>' +
        graph.journeys.map((j) => '<button class="sg-journey-btn" data-sg-journey="' + esc(j.id) + '">▶ ' + esc(j.title) + '</button>').join('');
    }
  }

  function applyViewportTransform() {
    const vp = document.getElementById('sg-viewport');
    if (vp) vp.setAttribute('transform', 'translate(' + state.tx + ', ' + state.ty + ') scale(' + state.scale + ')');
    const zr = document.getElementById('sg-zoom-reset');
    if (zr) zr.textContent = Math.round(state.scale * 100) + '%';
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
    const padTop = state.selectedId ? 58 : 26, padBottom = state.journeyId ? 150 : 52, padX = 36;
    const availW = Math.max(200, rect.width - padX * 2), availH = Math.max(160, rect.height - padTop - padBottom);
    const bw = Math.max(220, bounds.maxX - bounds.minX), bh = Math.max(120, bounds.maxY - bounds.minY);
    const s = Math.max(0.32, Math.min(maxZoom || 1.15, Math.min(availW / bw, availH / bh)));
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
    if (!Number.isFinite(minX)) { fitBoundsToView(activeLayout.bounds, animate, 1.05); return; }
    fitBoundsToView({ minX, minY, maxX, maxY }, animate, maxZoom || 1.18);
  }

  function renderGraph(options) {
    const opts = options || {};
    const baseLayout = computeBaseLayout();
    const journeyCtx = getActiveJourneyContext();
    const selectedHighlight = !journeyCtx && state.selectedId ? computeHighlightSet(state.selectedId) : null;
    const hoverHighlight = !journeyCtx && !state.selectedId && state.hoveredId ? computeHighlightSet(state.hoveredId) : null;
    const highlight = selectedHighlight || hoverHighlight;
    const useReflow = Boolean(selectedHighlight && state.focusLens === 'reflow');

    activeLayout = useReflow ? computeFocusReflowLayout(state.selectedId, selectedHighlight, baseLayout) : baseLayout;

    const focusBanner = document.getElementById('sg-focus-banner');
    if (state.selectedId && !journeyCtx) {
      focusBanner.classList.remove('hidden');
      document.getElementById('sg-focus-name').textContent = '/' + state.selectedId;
      const count = selectedHighlight ? selectedHighlight.nodes.size - 1 : 0;
      document.getElementById('sg-focus-stats').textContent = count + ' connected · ' + (useReflow ? 'Focus Reflow' : 'Map');
    } else {
      focusBanner.classList.add('hidden');
    }

    const bandsLayer = document.getElementById('sg-bands-layer');
    if (activeLayout.isReflow) {
      bandsLayer.innerHTML = activeLayout.focusZones.map((z) =>
        '<g><rect class="sg-focus-zone-bg" x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="' + z.h + '" />' +
        '<rect x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="3" rx="1.5" fill="' + z.color + '" />' +
        '<text class="sg-band-title" x="' + (z.x + 12) + '" y="' + (z.y + 20) + '">' + esc(z.label) + '</text></g>'
      ).join('');
    } else {
      bandsLayer.innerHTML = activeLayout.boxes.map((b) => {
        const collapsible = b.layer.band === 'bottom' && b.count > 8;
        const hint = collapsible ? (b.collapsed ? '▸ Click to expand ' + b.count : '▾ Collapse') : b.count + ' skills';
        return '<g><rect class="sg-band-bg" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" />' +
          '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="4" rx="2" fill="' + b.layer.color + '" />' +
          '<g class="' + (collapsible ? 'sg-band-header' : '') + '"' + (collapsible ? ' data-sg-toggle-layer="' + esc(b.layer.id) + '"' : '') + '>' +
          '<text class="sg-band-title" x="' + (b.x + 14) + '" y="' + (b.y + 22) + '">' + esc(b.layer.label) + '</text>' +
          '<text class="sg-band-sub" x="' + (b.x + b.w - 14) + '" y="' + (b.y + 22) + '" text-anchor="end">' + esc(hint) + '</text></g></g>';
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
      else if (journeyCtx) {
        if (journeyCtx.step.node === node.id) stateCls = 'journey-current';
        else if (journeyCtx.invokedNow.has(node.id)) stateCls = 'journey-invoked';
        else if (!journeyCtx.visitedNodes.has(node.id)) stateCls = 'dimmed';
      } else if (selectedHighlight) {
        if (state.selectedId === node.id) stateCls = 'selected';
        else if (!selectedHighlight.nodes.has(node.id)) stateCls = 'faded-away';
      } else if (hoverHighlight) {
        if (!hoverHighlight.nodes.has(node.id)) stateCls = 'dimmed';
      } else if (!matches) stateCls = 'dimmed';
      g.classList.remove('selected', 'journey-current', 'journey-invoked', 'dimmed', 'faded-away');
      if (stateCls) g.classList.add(stateCls);
    }

    const edgePaths = [], edgePulses = [], edgeLabels = [];
    const focusId = state.selectedId || state.hoveredId;
    graph.edges.forEach((edge, idx) => {
      if (!state.enabledEdges.has(edge.kind)) return;
      const a = activeLayout.positions.get(edge.from), b = activeLayout.positions.get(edge.to);
      if (!a || !b || a.hiddenByCollapse || b.hiddenByCollapse) return;
      if (selectedHighlight && !selectedHighlight.edgeIndexes.has(idx)) return;
      const em = EDGE_META[edge.kind];
      const key = edge.from + '->' + edge.to;
      let cls = 'subtle', animate = false, showLabel = false;
      if (journeyCtx) {
        if (journeyCtx.pulseEdgeKeys.has(key)) { cls = 'active'; animate = true; showLabel = true; }
        else if (journeyCtx.activeEdgeKeys.has(key)) cls = 'active';
        else cls = 'dimmed';
      } else if (highlight) {
        if (highlight.edgeIndexes.has(idx)) { cls = 'active'; animate = true; showLabel = edge.from === focusId || edge.to === focusId; }
        else cls = 'dimmed';
      } else if (q) {
        cls = edge.from.includes(q) || edge.to.includes(q) ? 'active' : 'dimmed';
      } else {
        cls = edge.kind === 'flows-into' ? 'active' : 'subtle';
      }
      const c = computeCurve(a, b, edge, activeLayout.isReflow);
      const sw = cls === 'active' ? em.width + 0.6 : em.width;
      edgePaths.push('<path class="sg-edge-base ' + cls + '" d="' + c.d + '" stroke="' + em.color + '" stroke-width="' + sw + '" stroke-dasharray="' + em.dash + '" marker-end="url(#sg-mk-' + em.marker + ')" />');
      if (animate) {
        edgePaths.push('<path class="sg-edge-flow" d="' + c.d + '" stroke="#ffffff" stroke-width="' + (sw + 0.4) + '" opacity="0.65" />');
        edgePulses.push('<circle r="4.2" fill="' + em.color + '" filter="url(#sg-glow)"><animateMotion dur="' + (edge.kind === 'invokes' ? '1.35s' : '1.7s') + '" repeatCount="indefinite" path="' + c.d + '" /></circle>');
      }
      if (showLabel && edge.label) {
        const lw = Math.max(54, edge.label.length * 5.7 + 14);
        edgeLabels.push('<g transform="translate(' + c.mx + ', ' + c.my + ')"><rect class="sg-edge-label-bg" x="' + (-lw / 2) + '" y="-9" width="' + lw + '" height="18" /><text class="sg-edge-label-txt" y="3.5">' + esc(edge.label) + '</text></g>');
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
      if (selectedHighlight) fitNodesToView(selectedHighlight.nodes, true, 1.18);
      else if (journeyCtx) fitNodesToView(journeyCtx.currentFocusNodes, true, 1.1);
      else fitBoundsToView(activeLayout.bounds, true, 1.05);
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
    document.getElementById('sg-ins-pills').innerHTML =
      '<span class="pill">' + esc(node.role || 'Skill') + '</span>' +
      '<span class="pill">' + esc(meta.status || 'enabled') + '</span>' +
      '<span class="pill">' + esc(meta.invocationMode || 'both') + '</span>';

    const invokes = graph.edges.filter((e) => e.from === id && e.kind === 'invokes');
    const calledBy = graph.edges.filter((e) => e.to === id && e.kind === 'invokes');
    const upstream = graph.edges.filter((e) => e.to === id && (e.kind === 'flows-into' || e.kind === 'detour'));
    const downstream = graph.edges.filter((e) => e.from === id && (e.kind === 'flows-into' || e.kind === 'detour'));
    const requires = graph.edges.filter((e) => e.from === id && e.kind === 'requires');
    const alts = graph.edges.filter((e) => (e.from === id || e.to === id) && e.kind === 'alternative-to');
    const chips = (list, targetFn) => '<div class="sg-pivot-chips">' + list.map((e) => {
      const t = targetFn(e);
      return '<button class="sg-pivot-chip" data-sg-pivot="' + esc(t) + '">/' + esc(t) + ' <span style="opacity:0.7;">' + esc(e.label) + '</span></button>';
    }).join('') + '</div>';

    document.getElementById('sg-ins-body').innerHTML =
      '<p style="margin:0 0 8px;">' + esc(meta.summary || 'No summary stored.') + '</p>' +
      (invokes.length ? '<h4>Calls Under the Hood</h4>' + chips(invokes, (e) => e.to) : '') +
      (calledBy.length ? '<h4>Invoked By (' + calledBy.length + ')</h4>' + chips(calledBy, (e) => e.from) : '') +
      (upstream.length ? '<h4>Before This</h4>' + chips(upstream, (e) => e.from) : '') +
      (downstream.length ? '<h4>Next Steps</h4>' + chips(downstream, (e) => e.to) : '') +
      (requires.length ? '<h4>Prerequisite</h4>' + chips(requires, (e) => e.to) : '') +
      (alts.length ? '<h4>Alternatives</h4>' + chips(alts, (e) => (e.from === id ? e.to : e.from)) : '') +
      (meta.whenToUse && meta.whenToUse.length ? '<h4>When to Use</h4><ul>' + meta.whenToUse.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') +
      (meta.howItWorks && meta.howItWorks.length ? '<h4>How It Works</h4><ol>' + meta.howItWorks.map((h) => '<li>' + esc(h) + '</li>').join('') + '</ol>' : '') +
      (meta.examples && meta.examples.length ? '<h4>Examples</h4>' + meta.examples.map((ex) => '<div class="code-row"><span>' + esc(ex) + '</span><button data-copy="' + esc(ex) + '">Copy</button></div>').join('') : '');

    document.getElementById('sg-ins-foot-meta').textContent = meta.produces ? 'Produces: ' + meta.produces : graph.namespace;
    const openBtn = document.getElementById('sg-ins-open');
    openBtn.disabled = !meta.scopeId;
  }

  function renderStoryCard() {
    const ctx = getActiveJourneyContext();
    document.querySelectorAll('.sg-journey-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-sg-journey') === state.journeyId));
    const card = document.getElementById('sg-story-card');
    if (!ctx) { card.classList.add('hidden'); return; }
    card.classList.remove('hidden');
    document.getElementById('sg-story-title').textContent = 'Step ' + (state.journeyStep + 1) + '/' + ctx.journey.steps.length + ' · /' + ctx.step.node;
    document.getElementById('sg-story-note').textContent = ctx.step.note;
    document.getElementById('sg-story-invokes').innerHTML = ctx.step.invokes && ctx.step.invokes.length
      ? 'Calls under the hood: ' + ctx.step.invokes.map((n) => '<button class="pill pill-link" data-sg-pivot="' + esc(n) + '">/' + esc(n) + '</button>').join(' ')
      : '';
    document.getElementById('sg-story-progress').innerHTML = ctx.journey.steps.map((_, i) =>
      '<span class="sg-story-dot ' + (i < state.journeyStep ? 'done' : i === state.journeyStep ? 'active' : '') + '" data-sg-step="' + i + '"></span>'
    ).join('');
  }

  function exitFocus(animate) {
    stopJourneyAutoPlay();
    state.selectedId = null; state.hoveredId = null; state.journeyId = null;
    renderStoryCard(); renderInspector();
    requestAnimationFrame(() => { renderGraph({ autoFit: animate }); if (!animate) fitBoundsToView(activeLayout.bounds, false, 1.05); });
  }

  function focusSkill(nodeId) {
    const node = graph.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    stopJourneyAutoPlay();
    state.journeyId = null; state.hoveredId = null; state.selectedId = nodeId;
    if (state.focusLens === 'inplace') state.collapsedLayers.delete(node.layer);
    renderStoryCard(); renderInspector();
    requestAnimationFrame(() => renderGraph({ autoFit: true }));
  }

  function setJourneyStep(nextIdx) {
    const j = graph.journeys.find((x) => x.id === state.journeyId);
    if (!j) return;
    state.journeyStep = (nextIdx + j.steps.length) % j.steps.length;
    renderStoryCard(); renderGraph({ autoFit: true });
  }

  function startJourney(jid) {
    const j = graph.journeys.find((x) => x.id === jid);
    if (!j) return;
    stopJourneyAutoPlay();
    state.selectedId = null; state.hoveredId = null; state.journeyId = jid; state.journeyStep = 0;
    for (const s of j.steps) {
      for (const id of [s.node, ...(s.invokes || [])]) {
        const n = graph.nodes.find((x) => x.id === id);
        if (n) state.collapsedLayers.delete(n.layer);
      }
    }
    renderInspector(); renderStoryCard();
    requestAnimationFrame(() => renderGraph({ autoFit: true }));
  }

  document.addEventListener('click', (e) => {
    const pivot = e.target.closest('[data-sg-pivot]');
    if (pivot) { focusSkill(pivot.getAttribute('data-sg-pivot')); return; }
    const jBtn = e.target.closest('[data-sg-journey]');
    if (jBtn) {
      const jid = jBtn.getAttribute('data-sg-journey');
      if (state.journeyId === jid) exitFocus(true); else startJourney(jid);
      return;
    }
    const dot = e.target.closest('[data-sg-step]');
    if (dot) { stopJourneyAutoPlay(); setJourneyStep(Number(dot.getAttribute('data-sg-step'))); }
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
    } else if (state.selectedId || state.journeyId) {
      exitFocus(true);
    }
  });

  svg.addEventListener('mouseover', (e) => {
    if (state.journeyId || state.selectedId) return;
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
    document.getElementById('sg-lens-reflow').classList.add('primary');
    document.getElementById('sg-lens-inplace').classList.remove('primary');
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-lens-inplace').addEventListener('click', () => {
    state.focusLens = 'inplace';
    document.getElementById('sg-lens-inplace').classList.add('primary');
    document.getElementById('sg-lens-reflow').classList.remove('primary');
    if (state.selectedId) {
      const n = graph.nodes.find((x) => x.id === state.selectedId);
      if (n) state.collapsedLayers.delete(n.layer);
    }
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-depth-1').addEventListener('click', () => {
    state.depthMode = '1hop';
    document.getElementById('sg-depth-1').classList.add('primary');
    document.getElementById('sg-depth-full').classList.remove('primary');
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-depth-full').addEventListener('click', () => {
    state.depthMode = 'full';
    document.getElementById('sg-depth-full').classList.add('primary');
    document.getElementById('sg-depth-1').classList.remove('primary');
    renderGraph({ autoFit: Boolean(state.selectedId) });
  });
  document.getElementById('sg-search').addEventListener('input', (e) => { state.search = e.target.value; renderGraph(); });
  document.getElementById('sg-btn-rules').addEventListener('click', () => document.getElementById('sg-rules-box').classList.toggle('hidden'));
  document.getElementById('sg-close-rules').addEventListener('click', () => document.getElementById('sg-rules-box').classList.add('hidden'));
  document.getElementById('sg-btn-mermaid').addEventListener('click', () => {
    if (vscodeApi) vscodeApi.postMessage({ type: 'copyText', text: graph.mermaid });
  });
  document.getElementById('sg-back-full').addEventListener('click', () => exitFocus(true));
  document.getElementById('sg-ins-close').addEventListener('click', () => exitFocus(true));
  document.getElementById('sg-story-stop').addEventListener('click', () => exitFocus(true));
  document.getElementById('sg-story-prev').addEventListener('click', () => { stopJourneyAutoPlay(); setJourneyStep(state.journeyStep - 1); });
  document.getElementById('sg-story-next').addEventListener('click', () => { stopJourneyAutoPlay(); setJourneyStep(state.journeyStep + 1); });
  document.getElementById('sg-story-play').addEventListener('click', () => {
    if (state.journeyPlaying) { stopJourneyAutoPlay(); return; }
    state.journeyPlaying = true;
    document.getElementById('sg-story-play').textContent = '❚❚ Pause';
    state.journeyTimer = setInterval(() => setJourneyStep(state.journeyStep + 1), 3400);
  });
  document.getElementById('sg-story-focus').addEventListener('click', () => {
    const ctx = getActiveJourneyContext();
    if (ctx) focusSkill(ctx.step.node);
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
    if (e.target.closest('.sg-node-g') || e.target.closest('.sg-zoom-hud') || e.target.closest('.sg-story-card') || e.target.closest('.sg-focus-banner') || e.target.closest('.sg-rules-box') || e.target.closest('[data-sg-toggle-layer]')) return;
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
  document.getElementById('sg-zoom-reset').addEventListener('click', () => animateCamera(1, 24, 24, 240));
  document.getElementById('sg-zoom-fit').addEventListener('click', () => {
    if (state.selectedId) fitNodesToView(computeHighlightSet(state.selectedId).nodes, true, 1.18);
    else fitBoundsToView(activeLayout.bounds, true, 1.05);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') exitFocus(true);
    else if (state.journeyId && e.key === 'ArrowRight') { stopJourneyAutoPlay(); setJourneyStep(state.journeyStep + 1); }
    else if (state.journeyId && e.key === 'ArrowLeft') { stopJourneyAutoPlay(); setJourneyStep(state.journeyStep - 1); }
  });
  window.addEventListener('skillbase:graph-tab-shown', () => {
    requestAnimationFrame(() => fitBoundsToView(activeLayout.bounds, false, 1.05));
  });

  initSvg();
  renderGraph({ instantNodes: true, autoFit: false });
  requestAnimationFrame(() => fitBoundsToView(activeLayout.bounds, false, 1.05));
})();
</script>`;
}
