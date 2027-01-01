export type ScopeKind = 'global' | 'workspace' | 'nested' | 'custom';

export type SkillStatus = 'enabled' | 'disabled' | 'conflict';

export type SkillPhysicalState = 'active' | 'disabled';

export type SkillConflictKind = 'cross-namespace' | 'same-namespace';

export const UNASSIGNED_NAMESPACE = 'unassigned';

export function formatQualifiedSkillId(namespace: string | null, skillName: string): string {
  const ns =
    namespace !== null && namespace.trim().length > 0 ? namespace.trim() : UNASSIGNED_NAMESPACE;
  return `${ns}/${skillName}`;
}

export function parseQualifiedSkillId(
  raw: string,
): { readonly namespace: string; readonly skillName: string } | null {
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '');
  const lastSlash = trimmed.lastIndexOf('/');
  if (lastSlash <= 0 || lastSlash === trimmed.length - 1) {
    return null;
  }
  const namespace = trimmed.slice(0, lastSlash);
  const skillName = trimmed.slice(lastSlash + 1);
  if (namespace.length === 0 || skillName.length === 0) {
    return null;
  }
  return { namespace, skillName };
}

export function formatSkillModifiedDate(mtimeMs: number): string | null {
  if (!Number.isFinite(mtimeMs) || mtimeMs <= 0) {
    return null;
  }
  return new Date(mtimeMs).toISOString().slice(0, 10);
}

export function countUniqueConflicts(skills: readonly Skill[]): number {
  return new Set(skills.filter((s) => s.isConflicted).map((s) => `${s.scopeId}\0${s.name}`)).size;
}

export function compareSkillCopies(a: Skill, b: Skill): number {
  const nameCmp = a.name.localeCompare(b.name);
  if (nameCmp !== 0) {
    return nameCmp;
  }
  if (a.physicalState !== b.physicalState) {
    return a.physicalState === 'active' ? -1 : 1;
  }
  return a.qualifiedId.localeCompare(b.qualifiedId);
}

export type InvocationMode = 'both' | 'user-only' | 'model-only' | 'none';

export const INVOCATION_MODE_COMPACT_LABELS: Readonly<Record<InvocationMode, string>> = {
  both: 'auto + slash',
  'user-only': 'slash-only',
  'model-only': 'agent-only',
  none: 'no-trigger',
};

export const INVOCATION_MODE_LABELS: Readonly<Record<InvocationMode, string>> = {
  both: 'Manual or agent (auto + /slash)',
  'user-only': 'Manual (/slash only)',
  'model-only': 'Agent-only (auto)',
  none: 'None (not invocable)',
};

export function formatInvocationCompactLabel(mode: InvocationMode): string {
  return INVOCATION_MODE_COMPACT_LABELS[mode];
}

export function formatInvocationLabel(mode: InvocationMode): string {
  return INVOCATION_MODE_LABELS[mode];
}

export type InvocationFilter = 'all' | 'user-only' | 'user-invocable' | 'model-invocable';

export const INVOCATION_FILTERS: readonly InvocationFilter[] = [
  'all',
  'user-only',
  'user-invocable',
  'model-invocable',
];

export const INVOCATION_FILTER_LABELS: Readonly<Record<InvocationFilter, string>> = {
  all: 'All',
  'user-only': 'User-only',
  'user-invocable': 'User-invocable',
  'model-invocable': 'Model-invocable',
};

export function formatInvocationFilterLabel(filter: InvocationFilter): string {
  return INVOCATION_FILTER_LABELS[filter];
}

export function isInvocationFilter(value: string): value is InvocationFilter {
  return (INVOCATION_FILTERS as readonly string[]).includes(value);
}

export function deriveInvocationMode(
  userInvocable: boolean,
  disableModelInvocation: boolean,
): InvocationMode {
  if (userInvocable && disableModelInvocation) {
    return 'user-only';
  }
  if (!userInvocable && !disableModelInvocation) {
    return 'model-only';
  }
  if (userInvocable && !disableModelInvocation) {
    return 'both';
  }
  return 'none';
}

export function matchesInvocationFilter(
  skill: { readonly userInvocable: boolean; readonly disableModelInvocation: boolean },
  filter: InvocationFilter,
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'user-only':
      return skill.userInvocable && skill.disableModelInvocation;
    case 'user-invocable':
      return skill.userInvocable;
    case 'model-invocable':
      return !skill.disableModelInvocation;
  }
}

export type NamespaceSource =
  'manifest' | 'active-provenance' | 'directory' | 'lockfile' | 'frontmatter' | 'unassigned';

export type SkillSetStatus = 'enabled' | 'partial' | 'disabled' | 'empty';

export type ConflictResolution = 'active' | 'disabled' | 'newer' | 'older' | (string & {});

export type BatchConflictStrategy = 'prefer-target' | 'skip-conflicts' | 'per-skill-decisions';

export type GitIgnoreMode = 'gitignore' | 'local';

export type ExplanationStatus = 'fresh' | 'stale' | 'missing';

export interface WorkspaceDocReference {
  readonly path: string;
  readonly purpose: string;
}

export interface WorkspaceDocPresence {
  readonly exists: boolean;
  readonly matches: readonly string[];
}

export interface SkillExplanation {
  readonly summary: string;
  readonly whenToUse: readonly string[];
  readonly howItWorks: readonly string[];
  readonly docsRead: readonly WorkspaceDocReference[];
  readonly docsWritten: readonly WorkspaceDocReference[];
  readonly taskGroup: string | null;
  readonly platformLimits: readonly string[];
  readonly differences: readonly string[];
  readonly examples: readonly string[];
  readonly contentHash: string;
  readonly updatedAt: string;
}

export interface NamespaceGuide {
  readonly authorDisplayName: string | null;
  readonly aliases: readonly string[];
  readonly suggestedWorkflow: readonly string[];
  readonly updatedAt: string;
}

export interface ExplanationsDocument {
  readonly schemaVersion: 2;
  readonly skills: Readonly<Record<string, SkillExplanation>>;
  readonly namespaces: Readonly<Record<string, NamespaceGuide>>;
}

export type SkillGraphBand = 'top' | 'left' | 'spine' | 'bottom' | 'satellite';

export type SkillGraphEdgeKind =
  'flows-into' | 'invokes' | 'detour' | 'requires' | 'alternative-to';

export interface SkillGraphMentalModel {
  readonly headline: string;
  readonly summary: string;
  readonly routerSkill: string | null;
  readonly setupSkill: string | null;
  readonly principles: readonly string[];
}

export interface SkillGraphLayer {
  readonly id: string;
  readonly label: string;
  readonly band: SkillGraphBand;
  readonly color: string;
  readonly defaultCollapsed?: boolean;
}

export interface SkillGraphNode {
  readonly id: string;
  readonly layer: string;
  readonly order: number;
  readonly role: string;
}

export interface SkillGraphEdge {
  readonly from: string;
  readonly to: string;
  readonly kind: SkillGraphEdgeKind;
  readonly label: string;
  readonly evidence: string;
}

export interface SkillGraphJourneyStep {
  readonly node: string;
  readonly invokes: readonly string[];
  readonly note: string;
  readonly prompt: string;
}

export interface SkillGraphJourney {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly userPrompt: string;
  readonly tagline: string;
  readonly steps: readonly SkillGraphJourneyStep[];
}

export interface NamespaceSkillGraph {
  readonly namespace: string;
  readonly authorDisplayName: string | null;
  readonly mentalModel: SkillGraphMentalModel;
  readonly layers: readonly SkillGraphLayer[];
  readonly nodes: readonly SkillGraphNode[];
  readonly edges: readonly SkillGraphEdge[];
  readonly journeys: readonly SkillGraphJourney[];
  readonly sourceHash: string;
  readonly updatedAt: string;
}

export interface SkillGraphsDocument {
  readonly schemaVersion: 1;
  readonly namespaces: Readonly<Record<string, NamespaceSkillGraph>>;
}

export interface GraphStatusSkillRef {
  readonly skillName: string;
  readonly scopeId: string;
  readonly status: SkillStatus;
  readonly invocationMode: InvocationMode;
  readonly contentHash: string;
  readonly skillFilePath: string;
}

export interface GraphStatusEntry {
  readonly namespace: string;
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly status: ExplanationStatus;
  readonly sourceHash: string;
  readonly skillCount: number;
  readonly graphsPath: string;
  readonly skills: readonly GraphStatusSkillRef[];
}

export interface NamespaceGraphResult {
  readonly namespace: string;
  readonly status: ExplanationStatus;
  readonly sourceHash: string;
  readonly graphsPath: string;
  readonly graph: NamespaceSkillGraph | null;
  readonly skills: readonly Skill[];
}

export interface ValidateGraphsResult {
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly graphsPath: string;
  readonly exists: boolean;
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly formatted: boolean;
}

export interface CompanionSkillStatus {
  readonly name: string;
  readonly installed: boolean;
  readonly upToDate: boolean;
  readonly installedVersion: string | null;
  readonly bundledVersion: string;
  readonly installPath: string;
}

export interface CompanionSkillInstallResult {
  readonly action: 'installed' | 'updated' | 'up-to-date';
  readonly status: CompanionSkillStatus;
}

export interface ExplanationStatusEntry {
  readonly skillName: string;
  readonly qualifiedId: string;
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly namespace: string | null;
  readonly status: ExplanationStatus;
  readonly contentHash: string;
  readonly skillFilePath: string;
  readonly explanationsPath: string;
}

export interface NamespaceGuideResult {
  readonly namespace: string;
  readonly guide: NamespaceGuide | null;
  readonly skills: readonly Skill[];
}

export interface ValidateExplanationsResult {
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly explanationsPath: string;
  readonly exists: boolean;
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly formatted: boolean;
}

export interface Scope {
  readonly id: string;
  readonly kind: ScopeKind;
  readonly label: string;
  readonly harnessId: string;
  readonly rootDir: string;
  readonly activeDir: string;
  readonly disabledDir: string;
  readonly manifestPath: string;
  readonly explanationsPath: string;
  readonly graphsPath: string;
  readonly lockfilePaths: readonly string[];
}

export interface ShadowInfo {
  readonly shadowedByScopeId: string;
  readonly shadowedByScopeLabel: string;
  readonly shadowedByScopeKind: ScopeKind;
}

export interface Skill {
  readonly name: string;
  readonly qualifiedId: string;
  readonly description: string | null;
  readonly status: SkillStatus;
  readonly physicalState: SkillPhysicalState;
  readonly isConflicted: boolean;
  readonly conflictKind: SkillConflictKind | null;
  readonly conflictingPeerIds: readonly string[];
  readonly modifiedAtMs: number;
  readonly scopeId: string;
  readonly scopeKind: ScopeKind;
  readonly scopeLabel: string;
  readonly harnessId: string;
  readonly namespace: string | null;
  readonly namespaceSource: NamespaceSource;
  readonly userInvocable: boolean;
  readonly disableModelInvocation: boolean;
  readonly invocationMode: InvocationMode;
  readonly sets: readonly string[];
  readonly activePath: string;
  readonly disabledPath: string;
  readonly skillFilePath: string;
  readonly isSymlink: boolean;
  readonly shadowedBy: ShadowInfo | null;
  readonly contentHash: string;
  readonly explanation: SkillExplanation | null;
  readonly explanationStatus: ExplanationStatus;
}

export interface SkillSetSummary {
  readonly name: string;
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly skills: readonly string[];
  readonly enabledCount: number;
  readonly disabledCount: number;
  readonly conflictCount: number;
  readonly status: SkillSetStatus;
}

export interface ActiveProvenanceEntry {
  readonly namespace: string;
  readonly contentHash: string;
}

export interface Manifest {
  readonly schemaVersion: 2;
  readonly namespaces: Readonly<Record<string, string>>;
  readonly activeProvenance: Readonly<Record<string, ActiveProvenanceEntry>>;
  readonly sets: Readonly<Record<string, readonly string[]>>;
}

export interface CustomScopeConfig {
  readonly name: string;
  readonly path: string;
}

export interface UserConfig {
  readonly schemaVersion: 1;
  readonly customScopes: readonly CustomScopeConfig[];
}

export type DomainErrorCode =
  | 'SkillNotFound'
  | 'AmbiguousSkill'
  | 'ScopeNotFound'
  | 'AmbiguousTargetScope'
  | 'InvalidTargetScope'
  | 'SkillConflict'
  | 'SameNamespaceDuplicate'
  | 'InvalidManifest'
  | 'InvalidConfig'
  | 'SetNotFound'
  | 'SetAlreadyExists'
  | 'NamespaceNotFound'
  | 'NotAGitRepository'
  | 'InvalidArgument';

export interface DomainError {
  readonly code: DomainErrorCode;
  readonly message: string;
  readonly details?: Readonly<Record<string, string | number | boolean | null>>;
}

export type Result<T, E = DomainError> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E = DomainError>(error: E): Result<never, E> {
  return { ok: false, error };
}

export interface ToggleOutcome {
  readonly skillName: string;
  readonly qualifiedId: string;
  readonly scopeId: string;
  readonly action: 'enabled' | 'disabled' | 'skipped' | 'conflict';
  readonly reason?: string;
  readonly swappedFrom?: string;
  readonly disabledPeers?: readonly string[];
}

export interface ToggleBatchResult {
  readonly succeeded: readonly ToggleOutcome[];
  readonly skipped: readonly ToggleOutcome[];
  readonly conflicts: readonly ToggleOutcome[];
  readonly warnings: readonly string[];
}

export interface ResolveOutcome {
  readonly skillName: string;
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly keptQualifiedId: string;
  readonly keptPath: string;
  readonly removedPaths: readonly string[];
  readonly action: 'resolved' | 'skipped';
  readonly reason?: string;
  readonly warnings?: readonly string[];
}

export interface ResolveBatchResult {
  readonly dryRun: boolean;
  readonly resolved: readonly ResolveOutcome[];
  readonly skipped: readonly ResolveOutcome[];
  readonly warnings: readonly string[];
}

export type DeleteEntryFn = (
  targetPath: string,
  info: { readonly isSymbolicLink: boolean },
) => Promise<void>;

export interface DeleteOutcome {
  readonly skillName: string;
  readonly qualifiedId: string;
  readonly scopeId: string;
  readonly scopeLabel: string;
  readonly status: SkillStatus;
  readonly isSymlink: boolean;
  readonly paths: readonly string[];
}

export interface DeleteBatchResult {
  readonly dryRun: boolean;
  readonly deleted: readonly DeleteOutcome[];
  readonly pathsRemoved: readonly string[];
  readonly manifestUpdated: boolean;
  readonly lockfileUpdated: boolean;
  readonly warnings: readonly string[];
}

export type MoveDirection = 'move' | 'promote' | 'demote';

export type MoveAction = 'moved' | 'replaced' | 'skipped' | 'blocked';

export interface MoveOutcome {
  readonly skillName: string;
  readonly qualifiedId: string;
  readonly sourceScopeId: string;
  readonly sourceScopeLabel: string;
  readonly targetScopeId: string;
  readonly targetScopeLabel: string;
  readonly sourcePath: string;
  readonly targetPath: string;
  readonly physicalState: SkillPhysicalState;
  readonly isSymlink: boolean;
  readonly action: MoveAction;
  readonly reason?: string;
}

export interface MoveBatchResult {
  readonly dryRun: boolean;
  readonly moved: readonly MoveOutcome[];
  readonly skipped: readonly MoveOutcome[];
  readonly blocked: readonly MoveOutcome[];
  readonly manifestUpdated: boolean;
  readonly lockfileUpdated: boolean;
  readonly explanationsUpdated: boolean;
  readonly graphsUpdated: boolean;
  readonly warnings: readonly string[];
}

export interface GitIgnoreResult {
  readonly targetPath: string;
  readonly pattern: string;
  readonly added: boolean;
}

export interface DiscoverOptions {
  readonly workspaceRoots?: readonly string[];
  readonly scopeFilter?: string;
  readonly namespaceFilter?: string;
  readonly setFilter?: string;
  readonly invocationFilter?: InvocationFilter;
  readonly includeNested?: boolean;
  readonly signal?: AbortSignal;
}
