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
  readonly cameraMode?: 'fit' | 'focus';
  readonly showCanvasDocs?: boolean;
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

export type ProgressiveDocDirection = 'read' | 'write' | 'rw';

export interface ProgressiveLayoutDocNode extends ProgressiveLayoutBox {
  readonly kind: 'doc' | 'overflow';
  readonly skillId: string;
  readonly stepIndex: number;
  readonly isActiveStep: boolean;
  readonly placedAbove: boolean;
  readonly row: number;
  readonly label: string;
  readonly pattern?: string;
  readonly direction?: ProgressiveDocDirection;
  readonly purpose?: string;
  readonly exists?: boolean;
  readonly matchCount?: number;
  readonly totalDocCount?: number;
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
  readonly docNodes: readonly ProgressiveLayoutDocNode[];
  readonly useTiers: boolean;
  readonly bounds: ProgressiveLayoutBounds;
}

export interface ProgressiveConstellationLayoutInput {
  readonly stepIndex: number;
  readonly maxRevealed: number;
  readonly activeDetour?: LearnFlowDetourState | null;
  readonly cameraMode?: 'fit' | 'focus';
  readonly showCanvasDocs?: boolean;
  readonly skills?: Readonly<Record<string, Pick<LearnFlowSkillMeta, 'docsRead' | 'docsWritten'>>>;
  readonly workspaceDocPresence?: Readonly<Record<string, WorkspaceDocPresence>>;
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
  DOC_PILL_H: 22,
  DOC_GAP: 6,
  DOC_OFFSET_Y: 16,
  DOC_ROW_PITCH: 28,
  DOC_OVERFLOW_W: 54,
  DOC_FIT_MAX_VISIBLE: 2,
  DOC_FOCUS_MAX_PER_ROW: 3,
} as const;

interface CollectedDocItem {
  readonly pattern: string;
  readonly direction: ProgressiveDocDirection;
  readonly purpose: string;
  readonly shortLabel: string;
  readonly exists: boolean;
  readonly matchCount: number;
}

function compactDocLabel(pattern: string): string {
  const codePoints = Array.from(pattern);
  if (codePoints.length <= 16) {
    return pattern;
  }
  const parts = pattern.split('/');
  if (parts.length >= 2) {
    const tail = parts.slice(-2).join('/');
    if (Array.from(tail).length <= 18) {
      return tail;
    }
  }
  return `${codePoints.slice(0, 15).join('')}…`;
}

function collectSkillDocItems(
  skillMeta: Pick<LearnFlowSkillMeta, 'docsRead' | 'docsWritten'> | undefined,
  presenceMap: Readonly<Record<string, WorkspaceDocPresence>>,
): CollectedDocItem[] {
  if (skillMeta === undefined) {
    return [];
  }
  const byPattern = new Map<
    string,
    {
      pattern: string;
      reads: boolean;
      writes: boolean;
      writePurpose: string;
      readPurpose: string;
    }
  >();
  const order: string[] = [];

  for (const ref of skillMeta.docsWritten) {
    const existing = byPattern.get(ref.path);
    if (existing === undefined) {
      byPattern.set(ref.path, {
        pattern: ref.path,
        reads: false,
        writes: true,
        writePurpose: ref.purpose,
        readPurpose: '',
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
    if (existing === undefined) {
      byPattern.set(ref.path, {
        pattern: ref.path,
        reads: true,
        writes: false,
        writePurpose: '',
        readPurpose: ref.purpose,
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
    const item = byPattern.get(pattern)!;
    const presence = presenceMap[pattern];
    const direction: ProgressiveDocDirection =
      item.reads && item.writes ? 'rw' : item.writes ? 'write' : 'read';
    return {
      pattern,
      direction,
      purpose: item.writePurpose || item.readPurpose,
      shortLabel: compactDocLabel(pattern),
      exists: Boolean(presence?.exists),
      matchCount: presence?.matches.length ?? 0,
    };
  });
}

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
 * Computes deterministic, zero-overlap coordinates for the Progressive SVG Constellation,
 * including mini clickable `.md` doc nodes beneath each step card (or cleanly above the
 * active step card when Runtime Helpers occupy below).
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
      docNodes: [],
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

  const docNodes: ProgressiveLayoutDocNode[] = [];
  const showCanvasDocs = input.showCanvasDocs !== false;
  const cameraMode = input.cameraMode ?? 'fit';
  const skillsMap = input.skills;
  const presenceMap = input.workspaceDocPresence ?? {};

  if (showCanvasDocs && skillsMap !== undefined) {
    const hasHelpers = helperNodes.length > 0;
    for (const mainNode of mainNodes) {
      const items = collectSkillDocItems(skillsMap[mainNode.step.node], presenceMap);
      if (items.length === 0) {
        continue;
      }

      const isActiveStep = mainNode.status === 'active';
      const placedAbove = isActiveStep && hasHelpers;
      const expandAll = isActiveStep && cameraMode === 'focus';
      const maxVisible = expandAll ? items.length : LEARN_LAYOUT_METRICS.DOC_FIT_MAX_VISIBLE;
      const shown = items.slice(0, maxVisible);
      const overflowCount = items.length - shown.length;

      interface PendingChip {
        readonly kind: 'doc' | 'overflow';
        readonly label: string;
        readonly w: number;
        readonly item?: CollectedDocItem;
      }

      const chips: PendingChip[] = shown.map((item) => {
        const label = expandAll && item.pattern.length <= 24 ? item.pattern : item.shortLabel;
        const w = Math.max(82, Math.min(expandAll ? 196 : 154, 38 + label.length * 6.4));
        return { kind: 'doc', label, w, item };
      });
      if (overflowCount > 0) {
        chips.push({
          kind: 'overflow',
          label: `${items.length} docs`,
          w: LEARN_LAYOUT_METRICS.DOC_OVERFLOW_W,
        });
      }

      const chipRows: PendingChip[][] = [];
      if (expandAll && chips.length > LEARN_LAYOUT_METRICS.DOC_FOCUS_MAX_PER_ROW) {
        const rowCount = Math.ceil(chips.length / LEARN_LAYOUT_METRICS.DOC_FOCUS_MAX_PER_ROW);
        const perRow = Math.ceil(chips.length / rowCount);
        for (let r = 0; r < chips.length; r += perRow) {
          chipRows.push(chips.slice(r, r + perRow));
        }
      } else {
        chipRows.push(chips);
      }

      chipRows.forEach((rowChips, rowIdx) => {
        const totalW =
          rowChips.reduce((acc, c) => acc + c.w, 0) +
          LEARN_LAYOUT_METRICS.DOC_GAP * (rowChips.length - 1);
        let cursorX = mainNode.cx - totalW / 2;
        const offsetFromCard =
          LEARN_LAYOUT_METRICS.DOC_OFFSET_Y + rowIdx * LEARN_LAYOUT_METRICS.DOC_ROW_PITCH;
        const chipCy = placedAbove
          ? mainNode.cy - mainNode.h / 2 - offsetFromCard - LEARN_LAYOUT_METRICS.DOC_PILL_H / 2
          : mainNode.cy + mainNode.h / 2 + offsetFromCard + LEARN_LAYOUT_METRICS.DOC_PILL_H / 2;

        for (const chip of rowChips) {
          const chipCx = cursorX + chip.w / 2;
          if (chip.kind === 'overflow') {
            docNodes.push({
              kind: 'overflow',
              skillId: mainNode.step.node,
              stepIndex: mainNode.index,
              isActiveStep,
              placedAbove,
              row: rowIdx,
              label: chip.label,
              totalDocCount: items.length,
              cx: chipCx,
              cy: chipCy,
              w: chip.w,
              h: LEARN_LAYOUT_METRICS.DOC_PILL_H,
            });
          } else {
            const item = chip.item!;
            docNodes.push({
              kind: 'doc',
              skillId: mainNode.step.node,
              stepIndex: mainNode.index,
              isActiveStep,
              placedAbove,
              row: rowIdx,
              label: chip.label,
              pattern: item.pattern,
              direction: item.direction,
              purpose: item.purpose,
              exists: item.exists,
              matchCount: item.matchCount,
              cx: chipCx,
              cy: chipCy,
              w: chip.w,
              h: LEARN_LAYOUT_METRICS.DOC_PILL_H,
            });
          }
          cursorX += chip.w + LEARN_LAYOUT_METRICS.DOC_GAP;
        }
      });
    }
  }

  const allBoxes: ProgressiveLayoutBox[] = [
    ...mainNodes,
    ...helperNodes,
    ...(detourNode !== null ? [detourNode] : []),
    ...docNodes,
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
    docNodes,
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
          const formattedTitle = formatArrows(j.title);
          const stepLabel = `${j.steps.length} ${j.steps.length === 1 ? 'step' : 'steps'}`;
          return `<button class="tp-card" data-pick-journey="${escapeHtml(j.id)}">
            <div class="tp-card-top"><span class="tp-cat">${escapeHtml(j.category)}</span><span>${escapeHtml(stepLabel)}</span></div>
            <div class="tp-title">${escapeHtml(formattedTitle)}</div>
            <div class="tp-quote">“${escapeHtml(j.userPrompt)}”</div>
            <div class="tp-tagline">${escapeHtml(j.tagline)}</div>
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
    return text ? String(text).replace(/\\s*->\\s*/g, ' → ') : '';
  }

  function lwTrunc(text, maxChars) {
    if (!text) return '';
    const codePoints = Array.from(text);
    return codePoints.length <= maxChars
      ? text
      : codePoints.slice(0, maxChars - 1).join('').trimEnd() + '…';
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
    return codePoints.slice(0, 15).join('') + '…';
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
          '<span class="md-docs-dir reads"><span class="md-docs-dir-glyph" aria-hidden="true">↓</span>Reads</span>' +
          '<div class="md-docs-pills">' +
            reads.map((item) => buildDocPillHtml(item.path, 'reads')).join('') +
          '</div>' +
        '</div>',
      );
    }
    if (writes.length > 0) {
      rows.push(
        '<div class="md-docs-row">' +
          '<span class="md-docs-dir writes"><span class="md-docs-dir-glyph" aria-hidden="true">✎</span>Writes</span>' +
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
        '<button type="button" class="lw-pop-close" data-close-helper="1" aria-label="Close popover">×</button>' +
      '</div>' +
      '<p class="lw-pop-summary">' + formatInlineCode((sk && sk.summary) || 'Helper skill invoked under the hood.') + '</p>' +
      '<button type="button" class="lw-pop-link" data-learn-open-skill="' + esc(state.activeHelper) + '">Open in Skill Inspector ↗</button>';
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
          '<button type="button" class="md-docs-pop-close" data-close-canvas-popover="1" aria-label="Close popover">×</button>' +
        '</div>' +
        '<p class="lw-pop-summary">' + formatInlineCode((sk && sk.summary) || 'No explanation stored yet.') + '</p>' +
        docsHtml +
        '<button type="button" class="lw-pop-link" data-learn-open-skill="' + esc(skillId) + '">Open in Skill Inspector ↗</button>';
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
            '<div class="md-docs-pop-sub">All workspace Markdown docs · click to open</div>' +
          '</div>' +
          '<button type="button" class="md-docs-pop-close" data-close-canvas-popover="1" aria-label="Close popover">×</button>' +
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
          (it.purpose ? ' — ' + it.purpose : '') +
          (it.exists ? ' (click to open)' : ' (not in workspace yet)');
        dg.append(dt);
        dg.append(lwSvgEl('rect', { class: 'md-svg-doc-bg', x: 0, y: 0, width: d.w, height: d.h, rx: 6.5 }));

        const iconG = lwSvgEl('g', { transform: 'translate(7, 5.2)' });
        iconG.append(lwSvgEl('path', { class: 'md-svg-doc-icon', d: 'M1.5 0.5 H6.5 L9.5 3.5 V11 H1.5 Z' }));
        iconG.append(lwSvgEl('path', { class: 'md-svg-doc-icon', d: 'M6.5 0.5 V3.5 H9.5' }));
        dg.append(iconG);

        const dirSym = it.direction === 'rw' ? '⇄' : it.direction === 'write' ? '✎' : '↓';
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
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph">↓</span>Reads</span>');
        }
        if (stats.hasWrite) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph is-write">✎</span>Writes</span>');
        }
        if (stats.hasRw) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph is-write">⇄</span>Reads &amp; writes</span>');
        }
        if (stats.hasMissing) {
          parts.push('<span class="md-leg-chip"><span class="md-leg-glyph is-missing">◌</span>Not in repo</span>');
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
          '<p>' + esc(data.mentalModel.headline) + ' — ' + esc(data.mentalModel.summary) + '</p>' +
        '</div>' +
        '<div class="tp-grid">' +
          data.journeys.map((j) => {
            const stepLabel = j.steps.length + (j.steps.length === 1 ? ' step' : ' steps');
            return '<button class="tp-card" data-pick-journey="' + esc(j.id) + '">' +
              '<div class="tp-card-top"><span class="tp-cat">' + esc(j.category) + '</span><span>' + esc(stepLabel) + '</span></div>' +
              '<div class="tp-title">' + esc(lwFormat(j.title)) + '</div>' +
              '<div class="tp-quote">“' + esc(j.userPrompt) + '”</div>' +
              '<div class="tp-tagline">' + esc(j.tagline) + '</div>' +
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
            '<button type="button" class="md-coach-top-back" data-back-tasks="1">← All workflows</button>' +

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
                  '<button type="button" class="lw-return-btn" data-clear-detour="1">← Return to flow</button>' +
                '</div>'
              : '') +

            '<div class="lw-skill-heading">' +
              '<div class="md-skill-head-row">' +
                '<h2 class="lw-skill-cmd">/' + esc(focusSkillId) + '</h2>' +
                '<button type="button" class="md-inspect-head-btn" data-learn-open-skill="' + esc(focusSkillId) + '" title="Open /' + esc(focusSkillId) + ' in Skill Inspector">Inspect ↗</button>' +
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
                          '<span>' + esc(lwFormat(cleanLbl)) + ' → /' + esc(target) + '</span>' +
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
            '<button type="button" class="md-stepper-btn" data-step-prev="1"' + (state.stepIndex === 0 && !activeDetour ? ' disabled' : '') + '>← Prev</button>' +
            '<button type="button" class="md-stepper-btn primary" data-step-next="1">' + (atLast ? 'Replay ↺' : 'Next →') + '</button>' +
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
</script>`;
}
