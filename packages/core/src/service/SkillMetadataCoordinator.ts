import path from 'node:path';
import type {
  CompanionSkillInstallResult,
  CompanionSkillStatus,
  DiscoverOptions,
  DomainError,
  ExplanationStatus,
  ExplanationStatusEntry,
  GraphStatusEntry,
  NamespaceGraphResult,
  NamespaceGuide,
  NamespaceGuideResult,
  NamespaceSkillGraph,
  Result,
  Scope,
  Skill,
  ValidateExplanationsResult,
  ValidateGraphsResult,
  WorkspaceDocPresence,
} from '../domain/types.js';
import { err, ok, UNASSIGNED_NAMESPACE } from '../domain/types.js';
import {
  BUNDLED_COMPANION_SKILLS,
  extractCompanionSkillVersion,
  SETUP_COMPANION_SKILL_NAME,
  type BundledCompanionSkillDefinition,
} from '../explanations/CompanionSkill.js';
import type { ExplanationStore } from '../explanations/ExplanationStore.js';
import type { WorkspaceDocResolver } from '../explanations/WorkspaceDocResolver.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { computeNamespaceGraphHash, type SkillGraphStore } from '../graphs/SkillGraphStore.js';
import { matchesNamespace } from '../provenance/ProvenanceResolver.js';
import type { ScopeTargetOptions } from './SkillBaseService.js';

export interface MetadataCoordinatorDeps {
  readonly fs: FileSystem;
  readonly homeDir: string;
  readonly cwd: string;
  readonly explanationStore: ExplanationStore;
  readonly graphStore: SkillGraphStore;
  readonly workspaceDocResolver: WorkspaceDocResolver;
  readonly listScopes: (
    options?: Pick<DiscoverOptions, 'workspaceRoots' | 'scopeFilter' | 'includeNested' | 'signal'>,
  ) => Promise<Result<readonly Scope[], DomainError>>;
  readonly discoverSkills: (
    options?: DiscoverOptions,
  ) => Promise<Result<readonly Skill[], DomainError>>;
  readonly locateSkillAndScope: (
    skillIdentifier: string,
    options?: ScopeTargetOptions,
  ) => Promise<Result<{ readonly skill: Skill; readonly scope: Scope }, DomainError>>;
  readonly scanDisabledSkillDirectory: (
    disabledRoot: string,
    skillFileName: string,
  ) => Promise<readonly { readonly name: string; readonly physicalDir: string }[]>;
}

export class SkillMetadataCoordinator {
  constructor(private readonly deps: MetadataCoordinatorDeps) {}

  async getCompanionSkillStatus(
    skillName: string = SETUP_COMPANION_SKILL_NAME,
  ): Promise<CompanionSkillStatus> {
    const def = this.resolveBundledCompanionSkill(skillName);
    const activePath = path.join(this.deps.homeDir, '.agents', 'skills', def.name, 'SKILL.md');
    const disabledRoot = path.join(this.deps.homeDir, '.agents', 'skills-disabled');
    const defaultDisabledPath = path.join(disabledRoot, UNASSIGNED_NAMESPACE, def.name, 'SKILL.md');
    const activeExists = await this.deps.fs.exists(activePath);
    let disabledPath = defaultDisabledPath;
    let disabledExists = !activeExists && (await this.deps.fs.exists(defaultDisabledPath));
    if (!activeExists && !disabledExists && (await this.deps.fs.exists(disabledRoot))) {
      const scanned = await this.deps.scanDisabledSkillDirectory(disabledRoot, 'SKILL.md');
      const match = scanned.find((entry) => entry.name === def.name);
      if (match !== undefined) {
        disabledPath = path.join(match.physicalDir, 'SKILL.md');
        disabledExists = true;
      }
    }
    const installPath = disabledExists ? disabledPath : activePath;

    if (!activeExists && !disabledExists) {
      return {
        name: def.name,
        installed: false,
        upToDate: false,
        installedVersion: null,
        bundledVersion: def.version,
        installPath,
      };
    }

    let installedVersion: string | null = null;
    try {
      const content = await this.deps.fs.readFile(installPath);
      installedVersion = extractCompanionSkillVersion(content);
    } catch {
      installedVersion = null;
    }

    return {
      name: def.name,
      installed: true,
      upToDate: installedVersion === def.version,
      installedVersion,
      bundledVersion: def.version,
      installPath,
    };
  }

  async getCompanionSkillStatuses(): Promise<readonly CompanionSkillStatus[]> {
    const statuses: CompanionSkillStatus[] = [];
    for (const def of BUNDLED_COMPANION_SKILLS) {
      statuses.push(await this.getCompanionSkillStatus(def.name));
    }
    return statuses;
  }

  async installCompanionSkill(
    skillName: string = SETUP_COMPANION_SKILL_NAME,
  ): Promise<CompanionSkillInstallResult> {
    const def = this.resolveBundledCompanionSkill(skillName);
    const before = await this.getCompanionSkillStatus(def.name);
    if (before.installed && before.upToDate) {
      return { action: 'up-to-date', status: before };
    }

    await this.deps.fs.writeFile(before.installPath, def.renderMarkdown());
    const after = await this.getCompanionSkillStatus(def.name);
    return {
      action: before.installed ? 'updated' : 'installed',
      status: after,
    };
  }

  async installAllCompanionSkills(): Promise<readonly CompanionSkillInstallResult[]> {
    const results: CompanionSkillInstallResult[] = [];
    for (const def of BUNDLED_COMPANION_SKILLS) {
      results.push(await this.installCompanionSkill(def.name));
    }
    return results;
  }

  private resolveBundledCompanionSkill(skillName: string): BundledCompanionSkillDefinition {
    return (
      BUNDLED_COMPANION_SKILLS.find((item) => item.name === skillName) ??
      BUNDLED_COMPANION_SKILLS[0]!
    );
  }

  async resolveWorkspaceDocPresence(
    patterns: readonly string[],
    options: DiscoverOptions = {},
  ): Promise<Readonly<Record<string, WorkspaceDocPresence>>> {
    const workspaceRoots =
      options.workspaceRoots !== undefined
        ? options.workspaceRoots.map((root) => path.resolve(root))
        : [this.deps.cwd];
    return this.deps.workspaceDocResolver.resolve(patterns, workspaceRoots, options.signal);
  }

  async getExplanationStatus(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly ExplanationStatusEntry[], DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.deps.listScopes(options),
      this.deps.discoverSkills(options),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const scopeMap = new Map(scopesResult.value.map((s) => [s.id, s]));
    const entries: ExplanationStatusEntry[] = skillsResult.value.map((skill) => ({
      skillName: skill.name,
      qualifiedId: skill.qualifiedId,
      scopeId: skill.scopeId,
      scopeLabel: skill.scopeLabel,
      namespace: skill.namespace,
      status: skill.explanationStatus,
      contentHash: skill.contentHash,
      skillFilePath: skill.skillFilePath,
      explanationsPath: scopeMap.get(skill.scopeId)?.explanationsPath ?? '',
    }));

    return ok(entries);
  }

  async getSkillExplanation(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const located = await this.deps.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }
    return ok(located.value.skill);
  }

  async getNamespaceGuide(
    namespaceQuery: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<NamespaceGuideResult, DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.deps.listScopes(options),
      this.deps.discoverSkills({ ...options, namespaceFilter: namespaceQuery }),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }
    if (skillsResult.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespaceQuery}".`,
        details: { namespace: namespaceQuery },
      });
    }

    const canonicalNamespace = skillsResult.value[0]?.namespace ?? namespaceQuery;
    let foundGuide: NamespaceGuide | null = null;
    for (const scope of scopesResult.value) {
      const { document } = await this.deps.explanationStore.readResilient(scope.explanationsPath);
      const exact = document.namespaces[canonicalNamespace];
      if (exact !== undefined) {
        foundGuide = exact;
        break;
      }
      for (const [nsKey, candidate] of Object.entries(document.namespaces)) {
        if (matchesNamespace(nsKey, namespaceQuery)) {
          foundGuide = candidate;
          break;
        }
      }
      if (foundGuide !== null) {
        break;
      }
    }

    return ok({
      namespace: canonicalNamespace,
      guide: foundGuide,
      skills: skillsResult.value,
    });
  }

  async getNamespaceGuides(
    options: ScopeTargetOptions = {},
  ): Promise<Result<Readonly<Record<string, NamespaceGuide>>, DomainError>> {
    const scopesResult = await this.deps.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const guides: Record<string, NamespaceGuide> = {};
    for (const scope of scopesResult.value) {
      const { document } = await this.deps.explanationStore.readResilient(scope.explanationsPath);
      for (const [nsKey, guide] of Object.entries(document.namespaces)) {
        if (guides[nsKey] === undefined) {
          guides[nsKey] = guide;
        }
      }
    }
    return ok(guides);
  }

  async validateExplanations(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly ValidateExplanationsResult[], DomainError>> {
    const scopesResult = await this.deps.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const results: ValidateExplanationsResult[] = [];
    for (const scope of scopesResult.value) {
      const check = await this.deps.explanationStore.validateAndFormat(scope.explanationsPath);
      results.push({
        scopeId: scope.id,
        scopeLabel: scope.label,
        explanationsPath: scope.explanationsPath,
        exists: check.exists,
        valid: check.valid,
        errors: check.errors,
        formatted: check.formatted,
      });
    }

    return ok(results);
  }

  async getGraphStatus(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly GraphStatusEntry[], DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.deps.listScopes(options),
      this.deps.discoverSkills(options),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const scopeMap = new Map(scopesResult.value.map((scope) => [scope.id, scope]));
    const graphDocsByScope = new Map<string, Readonly<Record<string, NamespaceSkillGraph>>>();
    for (const scope of scopesResult.value) {
      const { document } = await this.deps.graphStore.readResilient(scope.graphsPath);
      graphDocsByScope.set(scope.id, document.namespaces);
    }

    const grouped = new Map<string, { scope: Scope; namespace: string; skills: Skill[] }>();
    for (const skill of skillsResult.value) {
      if (skill.namespace === null) {
        continue;
      }
      const scope = scopeMap.get(skill.scopeId);
      if (scope === undefined) {
        continue;
      }
      const key = `${scope.id}\0${skill.namespace}`;
      const existing = grouped.get(key);
      if (existing !== undefined) {
        const existingIdx = existing.skills.findIndex((s) => s.name === skill.name);
        if (existingIdx === -1) {
          existing.skills.push(skill);
        } else if (skill.physicalState === 'active') {
          existing.skills[existingIdx] = skill;
        }
      } else {
        grouped.set(key, { scope, namespace: skill.namespace, skills: [skill] });
      }
    }

    const entries: GraphStatusEntry[] = [];
    for (const { scope, namespace, skills } of grouped.values()) {
      const sourceHash = computeNamespaceGraphHash(skills);
      const stored = graphDocsByScope.get(scope.id)?.[namespace] ?? null;
      const status: ExplanationStatus =
        stored === null ? 'missing' : stored.sourceHash === sourceHash ? 'fresh' : 'stale';

      entries.push({
        namespace,
        scopeId: scope.id,
        scopeLabel: scope.label,
        status,
        sourceHash,
        skillCount: skills.length,
        graphsPath: scope.graphsPath,
        skills: skills.map((s) => ({
          skillName: s.name,
          scopeId: s.scopeId,
          status: s.status,
          invocationMode: s.invocationMode,
          contentHash: s.contentHash,
          skillFilePath: s.skillFilePath,
        })),
      });
    }

    entries.sort((a, b) => {
      const scopeCmp = a.scopeLabel.localeCompare(b.scopeLabel);
      if (scopeCmp !== 0) {
        return scopeCmp;
      }
      return a.namespace.localeCompare(b.namespace);
    });

    return ok(entries);
  }

  async getNamespaceGraph(
    namespaceQuery: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<NamespaceGraphResult, DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.deps.listScopes(options),
      this.deps.discoverSkills({ ...options, namespaceFilter: namespaceQuery }),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }
    if (skillsResult.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespaceQuery}".`,
        details: { namespace: namespaceQuery },
      });
    }

    const canonicalNamespace = skillsResult.value[0]?.namespace ?? namespaceQuery;
    const primaryScopeId = skillsResult.value[0]?.scopeId;
    const primaryScope = scopesResult.value.find((s) => s.id === primaryScopeId);

    let foundGraph: NamespaceSkillGraph | null = null;
    let foundScope: Scope | null = null;
    let graphsPath = primaryScope?.graphsPath ?? '';

    for (const scope of scopesResult.value) {
      const { document } = await this.deps.graphStore.readResilient(scope.graphsPath);
      const exact = document.namespaces[canonicalNamespace];
      if (exact !== undefined) {
        foundGraph = exact;
        foundScope = scope;
        graphsPath = scope.graphsPath;
        break;
      }
      for (const [nsKey, candidate] of Object.entries(document.namespaces)) {
        if (matchesNamespace(nsKey, namespaceQuery)) {
          foundGraph = candidate;
          foundScope = scope;
          graphsPath = scope.graphsPath;
          break;
        }
      }
      if (foundGraph !== null) {
        break;
      }
    }

    const hashScopeId = foundScope?.id ?? primaryScopeId;
    const scopedRaw =
      hashScopeId !== undefined
        ? skillsResult.value.filter((s) => s.scopeId === hashScopeId)
        : skillsResult.value;
    const dedupedByName = new Map<string, Skill>();
    for (const skill of scopedRaw.length > 0 ? scopedRaw : skillsResult.value) {
      const existing = dedupedByName.get(skill.name);
      if (existing === undefined || skill.physicalState === 'active') {
        dedupedByName.set(skill.name, skill);
      }
    }
    const sourceHash = computeNamespaceGraphHash([...dedupedByName.values()]);

    const status: ExplanationStatus =
      foundGraph === null ? 'missing' : foundGraph.sourceHash === sourceHash ? 'fresh' : 'stale';

    return ok({
      namespace: canonicalNamespace,
      status,
      sourceHash,
      graphsPath,
      graph: foundGraph,
      skills: skillsResult.value,
    });
  }

  async validateGraphs(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly ValidateGraphsResult[], DomainError>> {
    const scopesResult = await this.deps.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const results: ValidateGraphsResult[] = [];
    for (const scope of scopesResult.value) {
      const check = await this.deps.graphStore.validateAndFormat(scope.graphsPath);
      results.push({
        scopeId: scope.id,
        scopeLabel: scope.label,
        graphsPath: scope.graphsPath,
        exists: check.exists,
        valid: check.valid,
        errors: check.errors,
        formatted: check.formatted,
      });
    }

    return ok(results);
  }
}
