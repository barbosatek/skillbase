import crypto from 'node:crypto';
import type {
  NamespaceSkillGraph,
  SkillGraphBand,
  SkillGraphEdge,
  SkillGraphEdgeKind,
  SkillGraphJourney,
  SkillGraphJourneyStep,
  SkillGraphLayer,
  SkillGraphMentalModel,
  SkillGraphNode,
  SkillGraphsDocument,
} from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

export const SKILL_GRAPH_BANDS: readonly SkillGraphBand[] = [
  'top',
  'left',
  'spine',
  'bottom',
  'satellite',
];

export const SKILL_GRAPH_EDGE_KINDS: readonly SkillGraphEdgeKind[] = [
  'flows-into',
  'invokes',
  'detour',
  'requires',
  'alternative-to',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function isBand(value: unknown): value is SkillGraphBand {
  return typeof value === 'string' && (SKILL_GRAPH_BANDS as readonly string[]).includes(value);
}

function isEdgeKind(value: unknown): value is SkillGraphEdgeKind {
  return (
    typeof value === 'string' && (SKILL_GRAPH_EDGE_KINDS as readonly string[]).includes(value)
  );
}

export function createEmptySkillGraphsDocument(): SkillGraphsDocument {
  return {
    schemaVersion: 1,
    namespaces: {},
  };
}

export function computeNamespaceGraphHash(
  skills: readonly { readonly name: string; readonly contentHash: string }[],
): string {
  const sorted = [...skills].sort((a, b) => a.name.localeCompare(b.name));
  const hash = crypto.createHash('sha256');
  for (const item of sorted) {
    hash.update(item.name).update('\0').update(item.contentHash).update('\n');
  }
  return hash.digest('hex');
}

function normalizeMentalModel(raw: unknown): SkillGraphMentalModel | null {
  if (!isRecord(raw)) {
    return null;
  }
  const headline = toOptionalString(raw.headline);
  const summary = toOptionalString(raw.summary);
  if (headline === null || summary === null) {
    return null;
  }
  return {
    headline,
    summary,
    routerSkill: toOptionalString(raw.routerSkill),
    setupSkill: toOptionalString(raw.setupSkill),
    principles: toStringArray(raw.principles),
  };
}

function normalizeLayer(raw: unknown): SkillGraphLayer | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = toOptionalString(raw.id);
  const label = toOptionalString(raw.label);
  const color = toOptionalString(raw.color) ?? '#4ec9b0';
  if (id === null || label === null || !isBand(raw.band)) {
    return null;
  }
  return {
    id,
    label,
    band: raw.band,
    color,
    ...(raw.defaultCollapsed === true ? { defaultCollapsed: true } : {}),
  };
}

function normalizeNode(raw: unknown): SkillGraphNode | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = toOptionalString(raw.id);
  const layer = toOptionalString(raw.layer);
  if (id === null || layer === null) {
    return null;
  }
  const order = typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : 0;
  const role = toOptionalString(raw.role) ?? '';
  return { id, layer, order, role };
}

function normalizeEdge(raw: unknown): SkillGraphEdge | null {
  if (!isRecord(raw)) {
    return null;
  }
  const from = toOptionalString(raw.from);
  const to = toOptionalString(raw.to);
  if (from === null || to === null || !isEdgeKind(raw.kind)) {
    return null;
  }
  return {
    from,
    to,
    kind: raw.kind,
    label: toOptionalString(raw.label) ?? raw.kind,
    evidence: toOptionalString(raw.evidence) ?? '',
  };
}

function canonicalizeJourneyStep(step: SkillGraphJourneyStep): SkillGraphJourneyStep {
  const prompt = toOptionalString(step.prompt);
  return {
    node: step.node,
    invokes: [...step.invokes],
    note: step.note,
    ...(prompt !== null ? { prompt } : {}),
  };
}

function canonicalizeJourney(journey: SkillGraphJourney): SkillGraphJourney {
  const category = toOptionalString(journey.category);
  const userPrompt = toOptionalString(journey.userPrompt);
  const tagline = toOptionalString(journey.tagline);
  return {
    id: journey.id,
    title: journey.title,
    ...(category !== null ? { category } : {}),
    ...(userPrompt !== null ? { userPrompt } : {}),
    ...(tagline !== null ? { tagline } : {}),
    steps: journey.steps.map(canonicalizeJourneyStep),
  };
}

function canonicalizeNamespaceGraph(graph: NamespaceSkillGraph): NamespaceSkillGraph {
  return {
    namespace: graph.namespace,
    authorDisplayName: graph.authorDisplayName,
    mentalModel: {
      headline: graph.mentalModel.headline,
      summary: graph.mentalModel.summary,
      routerSkill: graph.mentalModel.routerSkill,
      setupSkill: graph.mentalModel.setupSkill,
      principles: [...graph.mentalModel.principles],
    },
    layers: graph.layers.map((layer) => ({
      id: layer.id,
      label: layer.label,
      band: layer.band,
      color: layer.color,
      ...(layer.defaultCollapsed === true ? { defaultCollapsed: true } : {}),
    })),
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      layer: node.layer,
      order: node.order,
      role: node.role,
    })),
    edges: graph.edges.map((edge) => ({
      from: edge.from,
      to: edge.to,
      kind: edge.kind,
      label: edge.label,
      evidence: edge.evidence,
    })),
    journeys: graph.journeys.map(canonicalizeJourney),
    sourceHash: graph.sourceHash,
    updatedAt: graph.updatedAt,
  };
}

function normalizeJourney(raw: unknown): SkillGraphJourney | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = toOptionalString(raw.id);
  const title = toOptionalString(raw.title);
  if (id === null || title === null || !Array.isArray(raw.steps)) {
    return null;
  }
  const category = toOptionalString(raw.category);
  const userPrompt = toOptionalString(raw.userPrompt);
  const tagline = toOptionalString(raw.tagline);
  const steps: SkillGraphJourneyStep[] = [];
  for (const rawStep of raw.steps) {
    if (!isRecord(rawStep)) {
      continue;
    }
    const node = toOptionalString(rawStep.node);
    if (node === null) {
      continue;
    }
    const prompt = toOptionalString(rawStep.prompt);
    steps.push({
      node,
      invokes: toStringArray(rawStep.invokes),
      note: toOptionalString(rawStep.note) ?? '',
      ...(prompt !== null ? { prompt } : {}),
    });
  }
  return {
    id,
    title,
    ...(category !== null ? { category } : {}),
    ...(userPrompt !== null ? { userPrompt } : {}),
    ...(tagline !== null ? { tagline } : {}),
    steps,
  };
}

function normalizeNamespaceGraph(
  nsKey: string,
  raw: unknown,
): NamespaceSkillGraph | null {
  if (!isRecord(raw)) {
    return null;
  }
  const mentalModel = normalizeMentalModel(raw.mentalModel);
  const sourceHash = toOptionalString(raw.sourceHash);
  if (mentalModel === null || sourceHash === null) {
    return null;
  }

  const layers = Array.isArray(raw.layers)
    ? raw.layers
        .map(normalizeLayer)
        .filter((item): item is SkillGraphLayer => item !== null)
    : [];
  const layerIds = new Set(layers.map((l) => l.id));

  const nodes = Array.isArray(raw.nodes)
    ? raw.nodes
        .map(normalizeNode)
        .filter((item): item is SkillGraphNode => item !== null && layerIds.has(item.layer))
    : [];
  const nodeIds = new Set(nodes.map((n) => n.id));

  const edges = Array.isArray(raw.edges)
    ? raw.edges
        .map(normalizeEdge)
        .filter(
          (item): item is SkillGraphEdge =>
            item !== null && nodeIds.has(item.from) && nodeIds.has(item.to),
        )
    : [];

  const journeys = Array.isArray(raw.journeys)
    ? raw.journeys
        .map(normalizeJourney)
        .filter((item): item is SkillGraphJourney => item !== null)
        .map((journey) => ({
          ...journey,
          steps: journey.steps
            .filter((step) => nodeIds.has(step.node))
            .map((step) => ({
              ...step,
              invokes: step.invokes.filter((inv) => nodeIds.has(inv)),
            })),
        }))
        .filter((journey) => journey.steps.length > 0)
    : [];

  return {
    namespace: toOptionalString(raw.namespace) ?? nsKey,
    authorDisplayName: toOptionalString(raw.authorDisplayName),
    mentalModel,
    layers,
    nodes,
    edges,
    journeys,
    sourceHash,
    updatedAt: toOptionalString(raw.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeSkillGraphs(doc: SkillGraphsDocument): string {
  const sortedNamespaces: Record<string, NamespaceSkillGraph> = {};
  for (const key of Object.keys(doc.namespaces).sort((a, b) => a.localeCompare(b))) {
    const entry = doc.namespaces[key];
    if (entry !== undefined) {
      sortedNamespaces[key] = canonicalizeNamespaceGraph(entry);
    }
  }

  return `${JSON.stringify(
    {
      schemaVersion: 1,
      namespaces: sortedNamespaces,
    },
    null,
    2,
  )}\n`;
}

export class SkillGraphStore {
  constructor(private readonly fs: FileSystem) {}

  async readResilient(graphsPath: string): Promise<{
    readonly document: SkillGraphsDocument;
    readonly warning: string | null;
  }> {
    if (!(await this.fs.exists(graphsPath))) {
      return { document: createEmptySkillGraphsDocument(), warning: null };
    }

    let raw: string;
    try {
      raw = await this.fs.readFile(graphsPath);
    } catch {
      return {
        document: createEmptySkillGraphsDocument(),
        warning: `Could not read skill graphs file at ${graphsPath}.`,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        document: createEmptySkillGraphsDocument(),
        warning: `Invalid JSON in ${graphsPath}. Run "skillbase graph --validate" for details.`,
      };
    }

    if (!isRecord(parsed)) {
      return {
        document: createEmptySkillGraphsDocument(),
        warning: `Skill graphs file at ${graphsPath} must be a JSON object.`,
      };
    }

    const namespaces: Record<string, NamespaceSkillGraph> = {};
    if (isRecord(parsed.namespaces)) {
      for (const [nsKey, rawGraph] of Object.entries(parsed.namespaces)) {
        const normalized = normalizeNamespaceGraph(nsKey, rawGraph);
        if (normalized !== null) {
          namespaces[nsKey] = normalized;
        }
      }
    }

    return {
      document: { schemaVersion: 1, namespaces },
      warning: null,
    };
  }

  async validateAndFormat(graphsPath: string): Promise<{
    readonly exists: boolean;
    readonly valid: boolean;
    readonly errors: readonly string[];
    readonly formatted: boolean;
  }> {
    if (!(await this.fs.exists(graphsPath))) {
      return { exists: false, valid: true, errors: [], formatted: false };
    }

    let raw: string;
    try {
      raw = await this.fs.readFile(graphsPath);
    } catch {
      return {
        exists: true,
        valid: false,
        errors: [`Failed to read ${graphsPath}.`],
        formatted: false,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        exists: true,
        valid: false,
        errors: [`Invalid JSON in ${graphsPath}.`],
        formatted: false,
      };
    }

    const errors: string[] = [];
    if (!isRecord(parsed)) {
      errors.push('Root document must be a JSON object.');
      return { exists: true, valid: false, errors, formatted: false };
    }

    if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== 1) {
      errors.push(`Unsupported schemaVersion "${String(parsed.schemaVersion)}"; expected 1.`);
    }

    const normalizedNamespaces: Record<string, NamespaceSkillGraph> = {};
    if (parsed.namespaces !== undefined) {
      if (!isRecord(parsed.namespaces)) {
        errors.push('Field "namespaces" must be an object.');
      } else {
        for (const [nsKey, rawGraph] of Object.entries(parsed.namespaces)) {
          this.validateNamespaceEntry(nsKey, rawGraph, errors);
          const normalized = normalizeNamespaceGraph(nsKey, rawGraph);
          if (normalized !== null) {
            normalizedNamespaces[nsKey] = normalized;
          }
        }
      }
    }

    if (errors.length > 0) {
      return { exists: true, valid: false, errors, formatted: false };
    }

    const serialized = serializeSkillGraphs({
      schemaVersion: 1,
      namespaces: normalizedNamespaces,
    });
    const formatted = serialized !== raw;
    if (formatted) {
      await this.fs.writeFile(graphsPath, serialized);
    }

    return { exists: true, valid: true, errors: [], formatted };
  }

  async pruneSkills(
    graphsPath: string,
    deletedNames: ReadonlySet<string>,
    warnings: string[],
  ): Promise<boolean> {
    if (!(await this.fs.exists(graphsPath))) {
      return false;
    }
    const { document, warning } = await this.readResilient(graphsPath);
    if (warning !== null) {
      warnings.push(warning);
      return false;
    }

    let changed = false;
    const nextNamespaces: Record<string, NamespaceSkillGraph> = {};

    for (const [nsKey, graph] of Object.entries(document.namespaces)) {
      const nextNodes = graph.nodes.filter((n) => !deletedNames.has(n.id));
      const nextEdges = graph.edges.filter(
        (e) => !deletedNames.has(e.from) && !deletedNames.has(e.to),
      );
      const nextJourneys = graph.journeys
        .map((j) => ({
          ...j,
          steps: j.steps
            .filter((s) => !deletedNames.has(s.node))
            .map((s) => ({
              ...s,
              invokes: s.invokes.filter((inv) => !deletedNames.has(inv)),
            })),
        }))
        .filter((j) => j.steps.length > 0);
      const nextRouter =
        graph.mentalModel.routerSkill !== null && deletedNames.has(graph.mentalModel.routerSkill)
          ? null
          : graph.mentalModel.routerSkill;
      const nextSetup =
        graph.mentalModel.setupSkill !== null && deletedNames.has(graph.mentalModel.setupSkill)
          ? null
          : graph.mentalModel.setupSkill;

      if (
        nextNodes.length !== graph.nodes.length ||
        nextEdges.length !== graph.edges.length ||
        JSON.stringify(nextJourneys) !== JSON.stringify(graph.journeys) ||
        nextRouter !== graph.mentalModel.routerSkill ||
        nextSetup !== graph.mentalModel.setupSkill
      ) {
        changed = true;
      }

      nextNamespaces[nsKey] = {
        ...graph,
        mentalModel: {
          ...graph.mentalModel,
          routerSkill: nextRouter,
          setupSkill: nextSetup,
        },
        nodes: nextNodes,
        edges: nextEdges,
        journeys: nextJourneys,
      };
    }

    if (!changed) {
      return false;
    }

    await this.fs.writeFile(
      graphsPath,
      serializeSkillGraphs({ schemaVersion: 1, namespaces: nextNamespaces }),
    );
    return true;
  }

  private validateNamespaceEntry(nsKey: string, rawGraph: unknown, errors: string[]): void {
    const prefix = `namespaces["${nsKey}"]`;
    if (!isRecord(rawGraph)) {
      errors.push(`${prefix} must be an object.`);
      return;
    }

    if (toOptionalString(rawGraph.sourceHash) === null) {
      errors.push(`${prefix}.sourceHash must be a non-empty string.`);
    }

    if (!isRecord(rawGraph.mentalModel)) {
      errors.push(`${prefix}.mentalModel must be an object.`);
    } else {
      if (toOptionalString(rawGraph.mentalModel.headline) === null) {
        errors.push(`${prefix}.mentalModel.headline must be a non-empty string.`);
      }
      if (toOptionalString(rawGraph.mentalModel.summary) === null) {
        errors.push(`${prefix}.mentalModel.summary must be a non-empty string.`);
      }
    }

    const layerIds = new Set<string>();
    if (!Array.isArray(rawGraph.layers)) {
      errors.push(`${prefix}.layers must be an array.`);
    } else {
      for (const [idx, rawLayer] of rawGraph.layers.entries()) {
        if (!isRecord(rawLayer)) {
          errors.push(`${prefix}.layers[${idx}] must be an object.`);
          continue;
        }
        const lid = toOptionalString(rawLayer.id);
        if (lid === null) {
          errors.push(`${prefix}.layers[${idx}].id must be a non-empty string.`);
        } else {
          layerIds.add(lid);
        }
        if (toOptionalString(rawLayer.label) === null) {
          errors.push(`${prefix}.layers[${idx}].label must be a non-empty string.`);
        }
        if (!isBand(rawLayer.band)) {
          errors.push(
            `${prefix}.layers[${idx}].band "${String(rawLayer.band)}" is invalid; expected one of ${SKILL_GRAPH_BANDS.join(', ')}.`,
          );
        }
      }
    }

    const nodeIds = new Set<string>();
    if (!Array.isArray(rawGraph.nodes)) {
      errors.push(`${prefix}.nodes must be an array.`);
    } else {
      for (const [idx, rawNode] of rawGraph.nodes.entries()) {
        if (!isRecord(rawNode)) {
          errors.push(`${prefix}.nodes[${idx}] must be an object.`);
          continue;
        }
        const nid = toOptionalString(rawNode.id);
        if (nid === null) {
          errors.push(`${prefix}.nodes[${idx}].id must be a non-empty string.`);
        } else {
          nodeIds.add(nid);
        }
        const layerRef = toOptionalString(rawNode.layer);
        if (layerRef === null || !layerIds.has(layerRef)) {
          errors.push(
            `${prefix}.nodes[${idx}].layer "${String(rawNode.layer)}" does not match any declared layer.`,
          );
        }
      }
    }

    if (!Array.isArray(rawGraph.edges)) {
      errors.push(`${prefix}.edges must be an array.`);
    } else {
      for (const [idx, rawEdge] of rawGraph.edges.entries()) {
        if (!isRecord(rawEdge)) {
          errors.push(`${prefix}.edges[${idx}] must be an object.`);
          continue;
        }
        const from = toOptionalString(rawEdge.from);
        const to = toOptionalString(rawEdge.to);
        if (from === null || !nodeIds.has(from)) {
          errors.push(
            `${prefix}.edges[${idx}].from "${String(rawEdge.from)}" does not match any node.`,
          );
        }
        if (to === null || !nodeIds.has(to)) {
          errors.push(
            `${prefix}.edges[${idx}].to "${String(rawEdge.to)}" does not match any node.`,
          );
        }
        if (!isEdgeKind(rawEdge.kind)) {
          errors.push(
            `${prefix}.edges[${idx}].kind "${String(rawEdge.kind)}" is invalid; expected one of ${SKILL_GRAPH_EDGE_KINDS.join(', ')}.`,
          );
        }
      }
    }

    if (rawGraph.journeys !== undefined) {
      if (!Array.isArray(rawGraph.journeys)) {
        errors.push(`${prefix}.journeys must be an array.`);
      } else {
        for (const [jIdx, rawJourney] of rawGraph.journeys.entries()) {
          if (!isRecord(rawJourney) || !Array.isArray(rawJourney.steps)) {
            errors.push(`${prefix}.journeys[${jIdx}] must have a steps array.`);
            continue;
          }
          for (const field of ['category', 'userPrompt', 'tagline'] as const) {
            if (rawJourney[field] !== undefined && typeof rawJourney[field] !== 'string') {
              errors.push(`${prefix}.journeys[${jIdx}].${field} must be a string.`);
            }
          }
          for (const [sIdx, rawStep] of rawJourney.steps.entries()) {
            if (!isRecord(rawStep)) {
              errors.push(`${prefix}.journeys[${jIdx}].steps[${sIdx}] must be an object.`);
              continue;
            }
            const stepNode = toOptionalString(rawStep.node);
            if (stepNode === null || !nodeIds.has(stepNode)) {
              errors.push(
                `${prefix}.journeys[${jIdx}].steps[${sIdx}].node "${String(rawStep.node)}" does not match any node.`,
              );
            }
            for (const inv of toStringArray(rawStep.invokes)) {
              if (!nodeIds.has(inv)) {
                errors.push(
                  `${prefix}.journeys[${jIdx}].steps[${sIdx}].invokes references unknown node "${inv}".`,
                );
              }
            }
            if (rawStep.prompt !== undefined && typeof rawStep.prompt !== 'string') {
              errors.push(`${prefix}.journeys[${jIdx}].steps[${sIdx}].prompt must be a string.`);
            }
          }
        }
      }
    }
  }
}
