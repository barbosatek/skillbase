import type {
  NamespaceGraphResult,
  NamespaceSkillGraph,
  SkillGraphJourney,
  SkillGraphJourneyStep,
  WorkspaceDocPresence,
  WorkspaceDocReference,
} from '@skillbase/core';
import {
  escapeHtml,
  formatArrows,
  indexSkillsByWorkspacePrecedence,
  serializeSafeInlineJson,
} from './WebviewHtmlUtils.js';

export type NamespaceGuideSegment = 'learn' | 'graph' | 'skills';

export interface LearnFlowDetourState {
  readonly target: string;
  readonly label: string;
  readonly kind: string;
  readonly summary?: string;
}

export interface NamespaceGuideWebviewState {
  readonly segment: NamespaceGuideSegment;
  readonly journeyId: string | null;
  readonly stepIndex: number;
  readonly maxRevealed: number;
  readonly activeDetour: LearnFlowDetourState | null;
  readonly activeHelper: string | null;
  readonly detailsOpen: boolean;
  readonly fgSelectedId: string | null;
  readonly fgLens: 'reflow' | 'inplace';
  readonly fgDepth: '1hop' | 'full';
  readonly fgSearch: string;
  readonly skillsSearch: string;
  readonly skillsMode: 'all' | 'user' | 'internal';
  readonly taskGroup: string;
  readonly workflowOpen: boolean;
}

export interface ProgressiveLayoutBox {
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
}

export interface ProgressiveLayoutMainNode extends ProgressiveLayoutBox {
  readonly index: number;
  readonly row: number;
  readonly col: number;
  readonly dir: 1 | -1;
  readonly step: SkillGraphJourneyStep;
  readonly status: 'active' | 'completed' | 'future';
}

export interface ProgressiveLayoutHelperNode extends ProgressiveLayoutBox {
  readonly id: string;
  readonly parentSkillId: string;
}

export interface ProgressiveLayoutDetourNode extends ProgressiveLayoutBox {
  readonly target: string;
  readonly label: string;
  readonly kind: string;
}

export interface ProgressiveLayoutBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface ProgressiveConstellationLayout {
  readonly mainNodes: readonly ProgressiveLayoutMainNode[];
  readonly helperNodes: readonly ProgressiveLayoutHelperNode[];
  readonly detourNode: ProgressiveLayoutDetourNode | null;
  readonly useTiers: boolean;
  readonly bounds: ProgressiveLayoutBounds;
}

export interface ProgressiveConstellationLayoutInput {
  readonly stepIndex: number;
  readonly maxRevealed: number;
  readonly activeDetour?: LearnFlowDetourState | null;
}

export interface LearnFlowSkillMeta {
  readonly scopeId: string;
  readonly status: 'enabled' | 'disabled' | 'conflict';
  readonly invocationMode: string;
  readonly taskGroup: string | null;
  readonly summary: string;
  readonly whenToUse: readonly string[];
  readonly howItWorks: readonly string[];
  readonly docsRead: readonly WorkspaceDocReference[];
  readonly docsWritten: readonly WorkspaceDocReference[];
  readonly examples: readonly string[];
}

export interface LearnFlowWebviewPayload {
  readonly namespace: string;
  readonly authorDisplayName: string;
  readonly mentalModel: NamespaceSkillGraph['mentalModel'];
  readonly nodes: NamespaceSkillGraph['nodes'];
  readonly edges: NamespaceSkillGraph['edges'];
  readonly journeys: NamespaceSkillGraph['journeys'];
  readonly skills: Readonly<Record<string, LearnFlowSkillMeta>>;
  readonly workspaceDocPresence: Readonly<Record<string, WorkspaceDocPresence>>;
}

export const LEARN_LAYOUT_METRICS = {
  MAIN_W: 222,
  MAIN_H: 72,
  STEP_DX: 366,
  ROW_DY: 304,
  COLS_PER_ROW: 3,
  TIER_THRESHOLD: 5,
  WAVE_SINGLE: [-10, 10, -8, 10] as readonly number[],
  WAVE_TIER: [-6, 6, -6] as readonly number[],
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
} as const;

/**
 * Selects the default Namespace Guide segment:
 * - 'learn' when the namespace has at least one Learning Journey
 * - 'graph' when a Skill Graph exists with zero journeys
 * - 'skills' when no Skill Graph exists
 */
export function resolveDefaultNamespaceSegment(
  graphResult?: NamespaceGraphResult,
): NamespaceGuideSegment {
  const graph = graphResult?.graph ?? null;
  if (graph === null) {
    return 'skills';
  }
  return graph.journeys.length > 0 ? 'learn' : 'graph';
}

/**
 * Computes deterministic, zero-overlap coordinates for the Progressive SVG Constellation.
 * Uses a single horizontal row for <= 4 steps and a 2-tier S-curve (3 cols/row) for >= 5 steps.
 */
export function computeProgressiveConstellationLayout(
  journey: SkillGraphJourney,
  input: ProgressiveConstellationLayoutInput,
): ProgressiveConstellationLayout {
  const total = journey.steps.length;
  if (total === 0) {
    return {
      mainNodes: [],
      helperNodes: [],
      detourNode: null,
      useTiers: false,
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
  }

  const clampedStep = Math.max(0, Math.min(input.stepIndex, total - 1));
  const clampedRevealed = Math.max(clampedStep, Math.min(input.maxRevealed, total - 1));
  const visibleCount = Math.min(clampedRevealed + 1, total);
  const useTiers = total >= LEARN_LAYOUT_METRICS.TIER_THRESHOLD;
  const colsPerRow = LEARN_LAYOUT_METRICS.COLS_PER_ROW;
  const totalRows = useTiers ? Math.ceil(total / colsPerRow) : 1;

  const mainNodes: ProgressiveLayoutMainNode[] = [];
  for (let i = 0; i < visibleCount; i++) {
    const step = journey.steps[i]!;
    let cx: number;
    let cy: number;
    let row = 0;
    let col = i;
    let dir: 1 | -1 = 1;

    if (!useTiers) {
      cx = i * LEARN_LAYOUT_METRICS.STEP_DX;
      cy = LEARN_LAYOUT_METRICS.WAVE_SINGLE[i % LEARN_LAYOUT_METRICS.WAVE_SINGLE.length]!;
    } else {
      row = Math.floor(i / colsPerRow);
      const colInRow = i % colsPerRow;
      dir = row % 2 === 0 ? 1 : -1;
      col = dir === 1 ? colInRow : colsPerRow - 1 - colInRow;
      cx = col * LEARN_LAYOUT_METRICS.STEP_DX;
      const baseRowY = (row - (totalRows - 1) / 2) * LEARN_LAYOUT_METRICS.ROW_DY;
      cy =
        baseRowY +
        LEARN_LAYOUT_METRICS.WAVE_TIER[colInRow % LEARN_LAYOUT_METRICS.WAVE_TIER.length]!;
    }

    mainNodes.push({
      index: i,
      row,
      col,
      dir,
      step,
      cx,
      cy,
      w: LEARN_LAYOUT_METRICS.MAIN_W,
      h: LEARN_LAYOUT_METRICS.MAIN_H,
      status: i === clampedStep ? 'active' : i < clampedStep ? 'completed' : 'future',
    });
  }

  const activeNode = mainNodes[clampedStep] ?? mainNodes[0]!;
  const activeDetour = input.activeDetour ?? null;
  const helperNodes: ProgressiveLayoutHelperNode[] = [];

  if (activeDetour === null && activeNode.step.invokes.length > 0) {
    const invokes = activeNode.step.invokes;
    const startX = activeNode.cx - ((invokes.length - 1) * LEARN_LAYOUT_METRICS.HELPER_DX) / 2;
    invokes.forEach((id, idx) => {
      helperNodes.push({
        id,
        parentSkillId: activeNode.step.node,
        cx: startX + idx * LEARN_LAYOUT_METRICS.HELPER_DX,
        cy: activeNode.cy + LEARN_LAYOUT_METRICS.HELPER_DY,
        w: LEARN_LAYOUT_METRICS.HELPER_W,
        h: LEARN_LAYOUT_METRICS.HELPER_H,
      });
    });
  }

  let detourNode: ProgressiveLayoutDetourNode | null = null;
  if (activeDetour !== null) {
    const onRightFlank = useTiers && activeNode.dir === -1 && activeNode.col === colsPerRow - 1;
    const detourDx = onRightFlank
      ? LEARN_LAYOUT_METRICS.DETOUR_DX_LEFT
      : LEARN_LAYOUT_METRICS.DETOUR_DX_RIGHT;
    detourNode = {
      target: activeDetour.target,
      label: activeDetour.label,
      kind: activeDetour.kind,
      cx: activeNode.cx + detourDx,
      cy: activeNode.cy + LEARN_LAYOUT_METRICS.DETOUR_DY,
      w: LEARN_LAYOUT_METRICS.DETOUR_W,
      h: LEARN_LAYOUT_METRICS.DETOUR_H,
    };
  }

  const allBoxes: ProgressiveLayoutBox[] = [
    ...mainNodes,
    ...helperNodes,
    ...(detourNode !== null ? [detourNode] : []),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of allBoxes) {
    minX = Math.min(minX, box.cx - box.w / 2);
    maxX = Math.max(maxX, box.cx + box.w / 2);
    minY = Math.min(minY, box.cy - box.h / 2);
    maxY = Math.max(maxY, box.cy + box.h / 2);
  }
  if (useTiers && mainNodes.length >= 4) {
    maxX += LEARN_LAYOUT_METRICS.TURNAROUND_PAD_X;
  }

  return {
    mainNodes,
    helperNodes,
    detourNode,
    useTiers,
    bounds: { minX, minY, maxX, maxY },
  };
}

export function buildLearnFlowPayload(
  graphResult: NamespaceGraphResult,
  workspaceDocPresence: Readonly<Record<string, WorkspaceDocPresence>> = {},
): LearnFlowWebviewPayload | null {
  const graph = graphResult.graph;
  if (graph === null) {
    return null;
  }

  const skills: Record<string, LearnFlowSkillMeta> = {};
  for (const [name, skill] of indexSkillsByWorkspacePrecedence(graphResult.skills)) {
    skills[name] = {
      scopeId: skill.scopeId,
      status: skill.status,
      invocationMode: skill.invocationMode,
      taskGroup: skill.explanation?.taskGroup ?? null,
      summary: skill.explanation?.summary ?? skill.description ?? 'No explanation stored yet.',
      whenToUse: skill.explanation?.whenToUse ?? [],
      howItWorks: skill.explanation?.howItWorks ?? [],
      docsRead: skill.explanation?.docsRead ?? [],
      docsWritten: skill.explanation?.docsWritten ?? [],
      examples: skill.explanation?.examples ?? [],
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
    workspaceDocPresence,
  };
}

export const LEARN_FLOW_STYLES = `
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
  background: var(--lw-accent);
  border-color: transparent;
  color: #ffffff;
}
.ns-actions .btn.primary:hover {
  background: var(--lw-accent-hover);
  color: #ffffff;
}

body.ns-guide-body > main.ns-stage,
.ns-stage {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
body.ns-guide-body > main.ns-stage > .ns-panel,
.ns-panel {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
#ns-panel-learn:not(.hidden),
#ns-panel-graph:not(.hidden) {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
#ns-panel-skills:not(.hidden) {
  overflow-y: auto;
}
.ns-panel.hidden { display: none; }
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

/* Split Animated Step View */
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
.lw-skill-role {
  margin: 0;
  font-size: 13px;
  color: var(--lw-ink-secondary);
  font-weight: 500;
}

.lw-example-box {
  border-radius: 12px;
  background: var(--lw-surface-muted);
  border: 1px solid var(--lw-border);
  padding: 10px 13px;
  display: flex;
  flex-direction: column;
  gap: 5px;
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

.lw-coach-section { display: flex; flex-direction: column; gap: 5px; }
.lw-why-text { margin: 0; font-size: 13.5px; line-height: 1.52; color: var(--lw-ink); }

.lw-produces-callout {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--lw-surface-muted);
  border: 1px solid var(--lw-border);
}
.lw-produces-icon { width: 15px; height: 15px; margin-top: 2px; color: var(--lw-accent); flex: none; }
.lw-produces-text { margin: 0; font-size: 12.5px; line-height: 1.45; color: var(--lw-ink-secondary); }

.lw-internal-row { display: flex; flex-wrap: wrap; gap: 7px; }
.lw-helper-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--lw-font-mono);
  font-size: 12px;
  font-weight: 550;
  padding: 5px 10px;
  border-radius: 10px;
  background: var(--lw-helper-soft);
  border: 1px solid var(--lw-helper-border);
  color: var(--lw-helper);
  transition: transform 150ms var(--lw-ease), background 150ms ease;
}
.lw-helper-pill:hover, .lw-helper-pill.active {
  transform: translateY(-1px);
  background: var(--lw-helper-stroke);
  color: #ffffff;
  border-color: transparent;
}
.lw-helper-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--lw-helper-stroke); flex: none; }
.lw-helper-pill:hover .lw-helper-dot, .lw-helper-pill.active .lw-helper-dot { background: #ffffff; }

.lw-fork-pills { display: flex; flex-wrap: wrap; gap: 7px; }
.lw-fork-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  text-align: left;
  line-height: 1.3;
  border: 1px solid var(--lw-detour-border);
  background: var(--lw-detour-soft);
  color: var(--lw-detour);
  border-radius: 11px;
  padding: 6px 11px;
  font-size: 12px;
  font-weight: 550;
  transition: transform 160ms var(--lw-ease), background 150ms ease;
}
.lw-fork-pill:hover, .lw-fork-pill.active {
  transform: translateY(-1px);
  background: var(--lw-detour-solid);
  color: #ffffff;
  border-color: transparent;
}
.lw-fork-tag {
  flex: none;
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 2px 5px;
  border-radius: 5px;
  background: rgba(124, 92, 255, 0.16);
}
.lw-fork-pill:hover .lw-fork-tag, .lw-fork-pill.active .lw-fork-tag {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.lw-details-card {
  border: 1px solid var(--lw-border);
  border-radius: 12px;
  background: var(--lw-surface);
  overflow: hidden;
}
.lw-details-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--lw-ink-secondary);
  background: transparent;
  border: none;
  border-radius: 0;
  transition: background 140ms ease, color 140ms ease;
}
.lw-details-toggle:hover { color: var(--lw-ink); background: var(--lw-surface-muted); }
.lw-details-chevron { width: 14px; height: 14px; transition: transform 200ms var(--lw-ease); flex: none; }
.lw-details-card.is-open .lw-details-chevron { transform: rotate(180deg); }
.lw-details-content {
  padding: 0 12px 12px;
  border-top: 1px solid var(--lw-border);
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.lw-details-content[hidden] { display: none; }
.lw-detail-group { padding-top: 10px; display: flex; flex-direction: column; gap: 5px; }
.lw-detail-list {
  margin: 0;
  padding-left: 16px;
  font-size: 12.5px;
  line-height: 1.46;
  color: var(--lw-ink-secondary);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.lw-write-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.lw-write-chip {
  font-family: var(--lw-font-mono);
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--lw-surface-muted);
  color: var(--lw-ink-secondary);
  border: 1px solid var(--lw-border);
}

.lw-transport-bar {
  position: relative;
  flex: 0 0 auto;
  padding: 11px 18px 12px;
  border-top: 1px solid var(--lw-border);
  background: var(--lw-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lw-play-rail {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  overflow: hidden;
  pointer-events: none;
}
.lw-play-fill { height: 100%; width: 0%; background: var(--lw-accent); }
@keyframes lwPlaySweep { from { width: 0%; } to { width: 100%; } }
.lw-transport-bar.is-playing .lw-play-fill { animation: lwPlaySweep 2.6s linear infinite; }
.lw-transport-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 8px;
  align-items: center;
}
.lw-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px;
  border-radius: 10px;
  border: 1px solid var(--lw-border);
  background: var(--lw-control-btn-bg);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--lw-ink);
  transition: transform 140ms ease, opacity 160ms ease, border-color 140ms ease;
}
.lw-nav-btn:hover:not(:disabled) { border-color: var(--lw-border-strong); background: var(--lw-surface-muted); }
.lw-nav-btn:active:not(:disabled) { transform: scale(0.98); }
.lw-nav-btn:disabled { opacity: 0.38; cursor: not-allowed; }
.lw-nav-btn.primary { background: var(--lw-accent); border-color: transparent; color: #ffffff; }
.lw-nav-btn.primary:hover:not(:disabled) { background: var(--lw-accent-hover); border-color: transparent; color: #ffffff; }
.lw-nav-btn.play { min-width: 86px; }
.lw-nav-btn.play.is-playing {
  background: var(--lw-accent-soft);
  border-color: var(--lw-accent-ring);
  color: var(--lw-accent);
}
.lw-transport-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--lw-ink-muted);
}
.lw-switch-btn {
  border: 0;
  background: transparent;
  padding: 2px 0;
  font-size: 12px;
  font-weight: 550;
  color: var(--lw-accent);
}
.lw-switch-btn:hover { background: transparent; text-decoration: underline; }

/* Progressive Animated SVG Stage */
.learn-canvas-wrap {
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

.lw-hud-top {
  position: absolute;
  top: 14px;
  left: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  z-index: 5;
}
.lw-status-pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--lw-border);
  font-size: 12px;
  font-weight: 550;
  color: var(--lw-ink-secondary);
  box-shadow: var(--lw-shadow-sm);
}
.lw-status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--lw-accent); }
.lw-status-dot.is-detour { background: var(--lw-detour-stroke); }
.lw-cam-controls {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--lw-border);
  box-shadow: var(--lw-shadow-sm);
}
.lw-cam-btn {
  border: 0;
  background: transparent;
  color: var(--lw-ink-secondary);
  height: 26px;
  min-width: 28px;
  padding: 0 7px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.lw-cam-btn:hover { background: var(--lw-surface-muted); color: var(--lw-ink); }

.canvas-legend {
  position: absolute;
  left: 16px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--lw-border);
  font-size: 11.5px;
  color: var(--lw-ink-muted);
  box-shadow: var(--lw-shadow-sm);
  z-index: 5;
}
.leg-item { display: inline-flex; align-items: center; gap: 6px; }
.leg-dot { width: 8px; height: 8px; border-radius: 50%; }

.helper-popover {
  position: absolute;
  bottom: 54px;
  left: 16px;
  width: 286px;
  padding: 14px 15px;
  border-radius: 14px;
  background: var(--lw-surface-glass);
  backdrop-filter: blur(18px);
  border: 1px solid var(--lw-border-strong);
  box-shadow: var(--lw-shadow-lg);
  z-index: 12;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.5px;
  color: var(--lw-ink-secondary);
  animation: lwPopIn 200ms var(--lw-ease);
}
.helper-popover[hidden] { display: none; }
.lw-pop-kicker {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lw-helper);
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
.lw-pop-summary { margin: 0; font-size: 12.5px; line-height: 1.45; color: var(--lw-ink-secondary); }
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
  border: 1px solid var(--lw-border);
  background: var(--lw-node-bg);
  color: var(--lw-accent);
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;
}
.lw-pop-link:hover { background: var(--lw-accent-soft); border-color: var(--lw-accent-ring); }

@media (max-width: 760px) {
  .learn-split { flex-direction: column; overflow-y: auto; }
  .coach-pane {
    width: 100%;
    max-width: none;
    min-width: 0;
    border-right: none;
    border-bottom: 1px solid var(--lw-border);
    flex-shrink: 0;
  }
  .learn-canvas-wrap { min-height: 360px; flex: 1 0 360px; }
  .tp-grid { grid-template-columns: 1fr; }
}
`;

export function renderLearnFlowSection(graphResult: NamespaceGraphResult): string {
  const setupCmd = `/skillbase-setup ${graphResult.namespace}`;
  const graph = graphResult.graph;

  if (graph === null || graph.journeys.length === 0) {
    return `<div class="ns-panel-scroll">
      <div class="banner banner-warn">
        <span>No Learning Journeys stored for <strong>${escapeHtml(graphResult.namespace)}</strong> yet. Run <code>${escapeHtml(setupCmd)}</code> in your harness to generate guided walkthroughs and the interactive Skill Graph.</span>
        <button class="primary" data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
      </div>
      <p style="color:var(--lw-ink-muted);font-size:12.5px;margin-top:12px;">Switch to the <strong>${graph !== null ? 'Graph' : 'Skills'}</strong> segment to explore this Namespace now.</p>
    </div>`;
  }

  const staleBanner =
    graphResult.status === 'stale'
      ? `<div class="learn-stale-wrap"><div class="banner banner-warn" style="margin-top:0;">
          <span><strong>Stale skill graph:</strong> Skills in <code>${escapeHtml(graphResult.namespace)}</code> changed since this graph was generated.</span>
          <button data-copy="${escapeHtml(setupCmd)}">Copy Refresh Command</button>
        </div></div>`
      : '';

  const routerSkill = graph.mentalModel.routerSkill;
  const initialTaskPicker = `<div class="task-picker"><div class="task-picker-inner">
    <div class="tp-head">
      <h2>Choose a workflow to walk through</h2>
      <p>${escapeHtml(graph.mentalModel.headline)} — ${escapeHtml(graph.mentalModel.summary)}</p>
    </div>
    <div class="tp-grid">
      ${graph.journeys
        .map((j) => {
          const category = j.category ?? 'Workflow';
          const formattedTitle = formatArrows(j.title);
          const quote = j.userPrompt ?? j.title;
          const tagline = j.tagline ?? j.title;
          const stepLabel = `${j.steps.length} ${j.steps.length === 1 ? 'step' : 'steps'}`;
          return `<button class="tp-card" data-pick-journey="${escapeHtml(j.id)}">
            <div class="tp-card-top"><span class="tp-cat">${escapeHtml(category)}</span><span>${escapeHtml(stepLabel)}</span></div>
            <div class="tp-title">${escapeHtml(formattedTitle)}</div>
            <div class="tp-quote">“${escapeHtml(quote)}”</div>
            <div class="tp-tagline">${escapeHtml(tagline)}</div>
            <div class="tp-foot"><span>Start flow →</span></div>
          </button>`;
        })
        .join('')}
    </div>
    ${
      routerSkill !== null
        ? `<div class="tp-router-note">
            <span>Not sure which workflow fits your task? Start with <code>/${escapeHtml(routerSkill)}</code> in your harness.</span>
          </div>`
        : ''
    }
  </div></div>`;

  return `${staleBanner}<div id="learn-root" class="learn-wrap">${initialTaskPicker}</div>`;
}

export function renderLearnFlowScript(
  graphResult: NamespaceGraphResult,
  nonce: string,
  workspaceDocPresence: Readonly<Record<string, WorkspaceDocPresence>> = {},
): string {
  const payload = buildLearnFlowPayload(graphResult, workspaceDocPresence);
  if (payload === null || payload.journeys.length === 0) {
    return '';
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

  const state = {
    journeyId: restoredJourney,
    stepIndex: restoredStep,
    maxRevealed: restoredMaxRevealed,
    activeDetour: restoredDetour,
    activeHelper: restoredHelper,
    detailsOpen: sameNs ? Boolean(saved.detailsOpen) : false,
    playing: false,
    playTimer: null,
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
  let lastBounds = { minX: 0, minY: 0, maxX: 400, maxY: 200 };

  function persistLearnState() {
    writePersisted({
      journeyId: state.journeyId,
      stepIndex: state.stepIndex,
      maxRevealed: state.maxRevealed,
      activeDetour: state.activeDetour,
      activeHelper: state.activeHelper,
      detailsOpen: state.detailsOpen,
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

  function lwFormat(text) {
    return text ? String(text).replace(/\\s*->\\s*/g, ' → ') : '';
  }

  function lwTrunc(text, maxChars) {
    if (!text) return '';
    return text.length <= maxChars ? text : text.slice(0, maxChars - 1).trimEnd() + '…';
  }

  function lwTitleSize(len) {
    if (len <= 24) return 12;
    if (len <= 30) return 10.7;
    if (len <= 35) return 9.6;
    return 9;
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
    for (const raf of pulseRafs) globalThis.cancelAnimationFrame(raf);
    pulseRafs = [];
  }

  function stopPlay() {
    state.playing = false;
    if (state.playTimer !== null) {
      globalThis.clearInterval(state.playTimer);
      state.playTimer = null;
    }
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

  function computeProgressiveLayout(journey) {
    const total = journey.steps.length;
    if (total === 0) {
      return { mainNodes: [], helperNodes: [], detourNode: null, useTiers: false, bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };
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

    const all = mainNodes.concat(helperNodes, detourNode ? [detourNode] : []);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of all) {
      minX = Math.min(minX, b.cx - b.w / 2);
      maxX = Math.max(maxX, b.cx + b.w / 2);
      minY = Math.min(minY, b.cy - b.h / 2);
      maxY = Math.max(maxY, b.cy + b.h / 2);
    }
    if (useTiers && mainNodes.length >= 4) maxX += LW.TURNAROUND_PAD_X;
    return { mainNodes, helperNodes, detourNode, useTiers, bounds: { minX, minY, maxX, maxY } };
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
      if (raw < 1) pulseRafs.push(globalThis.requestAnimationFrame(step));
      else grp.remove();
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

  function fitLearnCamera(bounds, animate) {
    const wrap = document.getElementById('learn-canvas-wrap');
    const vp = document.getElementById('learn-vp');
    if (!wrap || !vp) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const padX = 52, padTop = 64, padBottom = 58;
    const worldW = Math.max(240, bounds.maxX - bounds.minX);
    const worldH = Math.max(130, bounds.maxY - bounds.minY);
    const usableW = Math.max(180, rect.width - padX * 2);
    const usableH = Math.max(160, rect.height - padTop - padBottom);
    const s = Math.max(0.5, Math.min(1.06, Math.min(usableW / worldW, usableH / worldH)));
    const tx = rect.width / 2 - ((bounds.minX + bounds.maxX) / 2) * s;
    const ty = padTop + usableH / 2 - ((bounds.minY + bounds.maxY) / 2) * s;
    const target = { scale: s, tx, ty };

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
    let t0 = null;
    const tick = (now) => {
      if (t0 === null) t0 = now;
      const raw = Math.min(1, (now - t0) / 520);
      const eased = 1 - Math.pow(1 - raw, 3);
      state.cam.tx = start.tx + (target.tx - start.tx) * eased;
      state.cam.ty = start.ty + (target.ty - start.ty) * eased;
      state.cam.scale = start.scale + (target.scale - start.scale) * eased;
      applyCamTransform();
      if (raw < 1) camRaf = globalThis.requestAnimationFrame(tick);
      else camRaf = null;
    };
    camRaf = globalThis.requestAnimationFrame(tick);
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
        '<button class="lw-pop-close" data-close-helper="1" aria-label="Close popover">×</button>' +
      '</div>' +
      '<p class="lw-pop-summary">' + esc((sk && sk.summary) || 'Helper skill invoked under the hood.') + '</p>' +
      '<button class="lw-pop-link" data-learn-open-skill="' + esc(state.activeHelper) + '">Open in Skill Inspector ↗</button>';
  }

  function bindCanvasNavigation() {
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!wrap) return;

    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (camRaf !== null) {
        globalThis.cancelAnimationFrame(camRaf);
        camRaf = null;
      }
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const rect = wrap.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const nextScale = Math.max(0.4, Math.min(1.8, state.cam.scale * factor));
      state.cam.tx = mx - (mx - state.cam.tx) * (nextScale / state.cam.scale);
      state.cam.ty = my - (my - state.cam.ty) * (nextScale / state.cam.scale);
      state.cam.scale = nextScale;
      applyCamTransform();
    }, { passive: false });

    wrap.addEventListener('mousedown', (e) => {
      state.panMoved = false;
      if (e.target.closest('.lw-svg-node') || e.target.closest('.lw-hud-top') || e.target.closest('.helper-popover') || e.target.closest('.canvas-legend')) return;
      if (camRaf !== null) {
        globalThis.cancelAnimationFrame(camRaf);
        camRaf = null;
      }
      state.panning = true;
      state.panDownX = e.clientX;
      state.panDownY = e.clientY;
      state.panStartX = e.clientX - state.cam.tx;
      state.panStartY = e.clientY - state.cam.ty;
      wrap.classList.add('panning');
    });
  }

  function renderConstellation(journey) {
    const svg = document.getElementById('learn-svg');
    const wrap = document.getElementById('learn-canvas-wrap');
    if (!svg || !wrap) return;

    clearPulses();
    const layout = computeProgressiveLayout(journey);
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
      '<g id="learn-vp"><g id="lw-edges"></g><g id="lw-pulses"></g><g id="lw-nodes"></g></g>';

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
      badgeTxt.textContent = m.status === 'completed' ? '✓ STEP ' + (m.index + 1) : 'STEP ' + (m.index + 1);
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
      kickerEl.textContent = lwTrunc(kindLabel + ' · ' + lwFormat(dn.label), 33);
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

    bindCanvasNavigation();
    globalThis.requestAnimationFrame(() => {
      fitLearnCamera(layout.bounds, state.camInit && dir !== 'start');
    });
  }

  function renderTaskPicker() {
    const routerSkill = data.mentalModel.routerSkill;
    root.innerHTML =
      '<div class="task-picker"><div class="task-picker-inner">' +
        '<div class="tp-head">' +
          '<h2>Choose a workflow to walk through</h2>' +
          '<p>' + esc(data.mentalModel.headline) + ' — ' + esc(data.mentalModel.summary) + '</p>' +
        '</div>' +
        '<div class="tp-grid">' +
          data.journeys.map((j) => {
            const stepLabel = j.steps.length + (j.steps.length === 1 ? ' step' : ' steps');
            return '<button class="tp-card" data-pick-journey="' + esc(j.id) + '">' +
              '<div class="tp-card-top"><span class="tp-cat">' + esc(j.category || 'Workflow') + '</span><span>' + esc(stepLabel) + '</span></div>' +
              '<div class="tp-title">' + esc(lwFormat(j.title)) + '</div>' +
              '<div class="tp-quote">“' + esc(j.userPrompt || j.title) + '”</div>' +
              '<div class="tp-tagline">' + esc(j.tagline || j.title) + '</div>' +
              '<div class="tp-foot"><span>Start flow →</span></div>' +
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
    const invokes = activeDetour ? [] : (step.invokes || []);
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
    const writes = (sk && sk.docsWritten) || [];
    const atLast = state.stepIndex >= journey.steps.length - 1;

    root.innerHTML =
      '<div class="learn-split">' +
        '<aside class="coach-pane">' +
          '<div class="coach-body">' +
            '<div class="lw-step-header-meta">' +
              '<div class="lw-step-meta-row">' +
                '<span class="lw-step-indicator ' + (activeDetour ? 'is-detour' : '') + '">' +
                  esc(activeDetour ? (activeDetour.kind === 'alternative-to' ? 'Alternative' : 'Detour') + ' · Step ' + (state.stepIndex + 1) : 'Step ' + (state.stepIndex + 1) + ' of ' + journey.steps.length) +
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
                  '<button class="lw-return-btn" data-clear-detour="1">← Return to flow</button>' +
                '</div>'
              : '') +

            '<div class="lw-skill-heading">' +
              '<h2 class="lw-skill-cmd">/' + esc(focusSkillId) + '</h2>' +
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
              '<p class="lw-why-text">' + esc(whyCopy) + '</p>' +
            '</div>' +

            (invokes.length > 0
              ? '<div class="lw-coach-section">' +
                  '<span class="lw-section-label"><span>Calls internally</span><span style="font-weight:500;text-transform:none;letter-spacing:0;">Automatic · click to peek</span></span>' +
                  '<div class="lw-internal-row">' +
                    invokes.map((inv) =>
                      '<button class="lw-helper-pill ' + (state.activeHelper === inv ? 'active' : '') + '" data-peek-helper="' + esc(inv) + '">' +
                        '<span class="lw-helper-dot"></span>/' + esc(inv) +
                      '</button>',
                    ).join('') +
                  '</div>' +
                '</div>'
              : '') +

            (forks.length > 0
              ? '<div class="lw-coach-section">' +
                  '<span class="lw-section-label">What if?</span>' +
                  '<div class="lw-fork-pills">' +
                    forks.map((edge) => {
                      const target = edge.from === step.node ? edge.to : edge.from;
                      const active = activeDetour && activeDetour.target === target;
                      const kindTag = edge.kind === 'alternative-to' ? 'ALT' : 'DETOUR';
                      const cleanLbl = edge.kind === 'detour' ? edge.label.replace(/^detour\\s+to\\s+/i, '') : edge.label;
                      return '<button class="lw-fork-pill ' + (active ? 'active' : '') + '" data-pick-detour="' + esc(target) + '" data-detour-label="' + esc(edge.label) + '" data-detour-kind="' + esc(edge.kind) + '">' +
                        '<span class="lw-fork-tag">' + kindTag + '</span>' +
                        '<span>' + esc(lwFormat(cleanLbl)) + ' → /' + esc(target) + '</span>' +
                      '</button>';
                    }).join('') +
                  '</div>' +
                '</div>'
              : '') +

            '<div class="lw-details-card ' + (state.detailsOpen ? 'is-open' : '') + '">' +
              '<button class="lw-details-toggle" data-toggle-details="1" aria-expanded="' + (state.detailsOpen ? 'true' : 'false') + '">' +
                '<span>Details about /' + esc(focusSkillId) + '</span>' +
                '<svg class="lw-details-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' +
              '</button>' +
              '<div class="lw-details-content" ' + (state.detailsOpen ? '' : 'hidden') + '>' +
                (sk && sk.howItWorks && sk.howItWorks.length
                  ? '<div class="lw-detail-group"><span class="lw-section-label">How It Works</span><ol class="lw-detail-list">' + sk.howItWorks.map((h) => '<li>' + esc(h) + '</li>').join('') + '</ol></div>'
                  : '') +
                (sk && sk.whenToUse && sk.whenToUse.length
                  ? '<div class="lw-detail-group"><span class="lw-section-label">When to Use</span><ul class="lw-detail-list">' + sk.whenToUse.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul></div>'
                  : '') +
                (writes.length
                  ? '<div class="lw-detail-group"><span class="lw-section-label">Writes</span><div class="lw-write-chips">' + writes.map((w) => '<span class="lw-write-chip">' + esc(w.path) + '</span>').join('') + '</div></div>'
                  : '') +
                '<div class="lw-detail-group"><button class="lw-pop-link" data-learn-open-skill="' + esc(focusSkillId) + '">Open in Skill Inspector ↗</button></div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<footer class="lw-transport-bar ' + (state.playing ? 'is-playing' : '') + '">' +
            '<div class="lw-play-rail" aria-hidden="true"><div class="lw-play-fill"></div></div>' +
            '<div class="lw-transport-row">' +
              '<button class="lw-nav-btn" data-step-prev="1" ' + (state.stepIndex === 0 && !activeDetour ? 'disabled' : '') + '>← Prev</button>' +
              '<button class="lw-nav-btn play ' + (state.playing ? 'is-playing' : '') + '" data-step-play="1">' + (state.playing ? '❚❚ Pause' : '▶ Play') + '</button>' +
              '<button class="lw-nav-btn primary" data-step-next="1">' + (atLast ? 'Replay ↺' : 'Next →') + '</button>' +
            '</div>' +
            '<div class="lw-transport-foot">' +
              '<button class="lw-switch-btn" data-back-tasks="1">← All workflows</button>' +
              '<span>← → Step · Space Play</span>' +
            '</div>' +
          '</footer>' +
        '</aside>' +

        '<div id="learn-canvas-wrap" class="learn-canvas-wrap">' +
          '<div class="lw-hud-top">' +
            '<div class="lw-status-pill">' +
              '<span class="lw-status-dot ' + (activeDetour ? 'is-detour' : '') + '"></span>' +
              '<span>' + esc(activeDetour ? 'Detour from Step ' + (state.stepIndex + 1) + ' · /' + activeDetour.target : 'Step ' + (state.stepIndex + 1) + ' of ' + journey.steps.length + (invokes.length ? ' · ' + invokes.length + (invokes.length > 1 ? ' helpers' : ' helper') : '')) + '</span>' +
            '</div>' +
            '<div class="lw-cam-controls">' +
              '<button class="lw-cam-btn" data-learn-zoom="out" aria-label="Zoom out">−</button>' +
              '<button class="lw-cam-btn" data-learn-zoom="fit" aria-label="Fit constellation">Fit</button>' +
              '<button class="lw-cam-btn" data-learn-zoom="in" aria-label="Zoom in">+</button>' +
            '</div>' +
          '</div>' +
          '<svg id="learn-svg" class="flow-svg" xmlns="http://www.w3.org/2000/svg"></svg>' +
          '<div class="canvas-legend">' +
            '<span class="leg-item"><span class="leg-dot" style="background:var(--lw-accent)"></span>Active step</span>' +
            (invokes.length > 0 && !activeDetour ? '<span class="leg-item"><span class="leg-dot" style="background:var(--lw-helper-stroke)"></span>Invoked helper</span>' : '') +
            (activeDetour ? '<span class="leg-item"><span class="leg-dot" style="background:var(--lw-detour-stroke)"></span>Detour branch</span>' : '') +
          '</div>' +
          '<div id="helper-popover" class="helper-popover" ' + (state.activeHelper ? '' : 'hidden') + '></div>' +
        '</div>' +
      '</div>';

    renderConstellation(journey);
    renderHelperPopover();
  }

  root.addEventListener('click', (e) => {
    const target = e.target;

    const pickJ = target.closest('[data-pick-journey]');
    if (pickJ) {
      stopPlay();
      state.journeyId = pickJ.getAttribute('data-pick-journey');
      state.stepIndex = 0;
      state.maxRevealed = 0;
      state.activeDetour = null;
      state.activeHelper = null;
      state.detailsOpen = false;
      state.camInit = false;
      state.learnDir = 'start';
      render();
      return;
    }

    const backTasks = target.closest('[data-back-tasks]');
    if (backTasks) {
      stopPlay();
      state.journeyId = null;
      state.activeDetour = null;
      state.activeHelper = null;
      state.detailsOpen = false;
      render();
      return;
    }

    const prevBtn = target.closest('[data-step-prev]');
    if (prevBtn) {
      stopPlay();
      if (state.activeDetour) {
        state.activeDetour = null;
        state.learnDir = 'return';
        render();
      } else if (state.stepIndex > 0) {
        state.stepIndex -= 1;
        state.activeDetour = null;
        state.activeHelper = null;
        state.learnDir = 'jump';
        render();
      }
      return;
    }

    const nextBtn = target.closest('[data-step-next]');
    if (nextBtn) {
      stopPlay();
      const j = data.journeys.find((x) => x.id === state.journeyId);
      if (j) {
        if (state.stepIndex < j.steps.length - 1) {
          state.stepIndex += 1;
          state.maxRevealed = Math.max(state.maxRevealed, state.stepIndex);
          state.activeDetour = null;
          state.activeHelper = null;
          state.learnDir = 'forward';
        } else {
          state.stepIndex = 0;
          state.maxRevealed = 0;
          state.activeDetour = null;
          state.activeHelper = null;
          state.camInit = false;
          state.learnDir = 'start';
        }
        render();
      }
      return;
    }

    const playBtn = target.closest('[data-step-play]');
    if (playBtn) {
      const j = data.journeys.find((x) => x.id === state.journeyId);
      if (!j) return;
      if (state.playing) {
        stopPlay();
        render();
        return;
      }
      if (state.stepIndex >= j.steps.length - 1) {
        state.stepIndex = 0;
        state.maxRevealed = 0;
        state.activeDetour = null;
        state.activeHelper = null;
        state.camInit = false;
        state.learnDir = 'start';
      }
      state.playing = true;
      render();
      state.playTimer = globalThis.setInterval(() => {
        if (state.stepIndex < j.steps.length - 1) {
          state.stepIndex += 1;
          state.maxRevealed = Math.max(state.maxRevealed, state.stepIndex);
          state.activeDetour = null;
          state.activeHelper = null;
          state.learnDir = 'forward';
          render();
        } else {
          stopPlay();
          render();
        }
      }, 2600);
      return;
    }

    const jumpStep = target.closest('[data-jump-step]');
    if (jumpStep) {
      if (state.panMoved) {
        state.panMoved = false;
        return;
      }
      stopPlay();
      const idx = Number(jumpStep.getAttribute('data-jump-step'));
      if (idx === state.stepIndex && !state.activeDetour) {
        openInspectorForSkill(jumpStep.getAttribute('data-step-skill'));
        return;
      }
      state.learnDir = idx > state.stepIndex ? 'forward' : 'jump';
      state.stepIndex = idx;
      state.activeDetour = null;
      state.activeHelper = null;
      render();
      return;
    }

    const peekHelper = target.closest('[data-peek-helper]');
    if (peekHelper) {
      const id = peekHelper.getAttribute('data-peek-helper');
      state.activeHelper = state.activeHelper === id ? null : id;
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
      stopPlay();
      const targetId = pickDetour.getAttribute('data-pick-detour');
      const label = pickDetour.getAttribute('data-detour-label') || '';
      const kind = pickDetour.getAttribute('data-detour-kind') || 'detour';
      const sk = data.skills[targetId];
      const clearing = Boolean(state.activeDetour && state.activeDetour.target === targetId);
      state.activeDetour = clearing
        ? null
        : { target: targetId, label, kind, summary: (sk && sk.summary) || '' };
      state.activeHelper = null;
      state.learnDir = clearing ? 'return' : 'detour';
      render();
      return;
    }

    const clearDetour = target.closest('[data-clear-detour]');
    if (clearDetour) {
      state.activeDetour = null;
      state.learnDir = 'return';
      render();
      return;
    }

    const toggleDetails = target.closest('[data-toggle-details]');
    if (toggleDetails) {
      state.detailsOpen = !state.detailsOpen;
      persistLearnState();
      toggleDetails.setAttribute('aria-expanded', state.detailsOpen ? 'true' : 'false');
      const card = toggleDetails.closest('.lw-details-card');
      if (card) {
        card.classList.toggle('is-open', state.detailsOpen);
        const content = card.querySelector('.lw-details-content');
        if (content) {
          if (state.detailsOpen) {
            content.removeAttribute('hidden');
          } else {
            content.setAttribute('hidden', '');
          }
        }
      }
      return;
    }

    const openSkillBtn = target.closest('[data-learn-open-skill]');
    if (openSkillBtn) {
      openInspectorForSkill(openSkillBtn.getAttribute('data-learn-open-skill'));
      return;
    }

    const zoomBtn = target.closest('[data-learn-zoom]');
    if (zoomBtn) {
      const mode = zoomBtn.getAttribute('data-learn-zoom');
      if (mode === 'fit') {
        fitLearnCamera(lastBounds, true);
      } else {
        state.cam.scale = Math.max(0.4, Math.min(1.8, state.cam.scale * (mode === 'in' ? 1.18 : 0.85)));
        applyCamTransform();
      }
    }
  });

  globalThis.addEventListener('mousemove', (e) => {
    if (!state.panning) return;
    if (Math.hypot(e.clientX - state.panDownX, e.clientY - state.panDownY) > 4) state.panMoved = true;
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
      if (state.activeHelper) {
        state.activeHelper = null;
        persistLearnState();
        renderHelperPopover();
        root.querySelectorAll('[data-peek-helper]').forEach((el) => {
        el.classList.remove('active');
      });
      } else if (state.activeDetour) {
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
      stopPlay();
      state.stepIndex += 1;
      state.maxRevealed = Math.max(state.maxRevealed, state.stepIndex);
      state.activeDetour = null;
      state.activeHelper = null;
      state.learnDir = 'forward';
      render();
    } else if (e.key === 'ArrowLeft') {
      if (state.activeDetour) {
        stopPlay();
        state.activeDetour = null;
        state.learnDir = 'return';
        render();
      } else if (state.stepIndex > 0) {
        stopPlay();
        state.stepIndex -= 1;
        state.activeDetour = null;
        state.activeHelper = null;
        state.learnDir = 'jump';
        render();
      }
    } else if (e.key === ' ' && !(document.activeElement && document.activeElement.closest('button, a'))) {
      e.preventDefault();
      const playEl = root.querySelector('[data-step-play]');
      if (playEl) playEl.click();
    }
  });

  globalThis.addEventListener('skillbase:learn-tab-shown', () => {
    if (state.journeyId) {
      globalThis.requestAnimationFrame(() => {
        fitLearnCamera(lastBounds, false);
      });
    }
  });

  globalThis.addEventListener('skillbase:segment-changed', (ev) => {
    if (ev && ev.detail && ev.detail.segment !== 'learn') {
      stopPlay();
    }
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
</script>`;
}
