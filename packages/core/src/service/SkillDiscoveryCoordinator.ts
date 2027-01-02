import path from 'node:path';
import type { HarnessAdapter, LockfileEntry } from '../adapters/HarnessAdapter.js';
import type {
  DomainError,
  ExplanationStatus,
  NamespaceSource,
  Result,
  Scope,
  Skill,
  SkillConflictKind,
  SkillPhysicalState,
  SkillStatus,
} from '../domain/types.js';
import {
  deriveInvocationMode,
  formatQualifiedSkillId,
  ok,
  UNASSIGNED_NAMESPACE,
} from '../domain/types.js';
import {
  computeSkillContentHash,
  parseOpenAiYamlAllowImplicitInvocation,
  type ExplanationStore,
} from '../explanations/ExplanationStore.js';
import type { FileSystem } from '../fs/FileSystem.js';
import type { ManifestStore } from '../manifest/ManifestStore.js';
import {
  DEFAULT_SKILL_FRONTMATTER,
  parseSkillFrontmatter,
  type SkillFrontmatter,
} from '../provenance/FrontmatterParser.js';
import { disabledSkillPath, resolveProvenance } from '../provenance/ProvenanceResolver.js';

const MAX_DISABLED_SCAN_DEPTH = 8;

export interface ScannedPhysicalCopy {
  readonly name: string;
  readonly physicalState: SkillPhysicalState;
  readonly physicalDir: string;
  readonly isSymlink: boolean;
  readonly disabledNamespace: string | null;
}

export interface DiscoveryCoordinatorDeps {
  readonly fs: FileSystem;
  readonly manifestStore: ManifestStore;
  readonly explanationStore: ExplanationStore;
}

export class SkillDiscoveryCoordinator {
  constructor(private readonly deps: DiscoveryCoordinatorDeps) {}

  async readLockfiles(
    scope: Scope,
    adapter: HarnessAdapter,
  ): Promise<Readonly<Record<string, LockfileEntry>>> {
    const merged: Record<string, LockfileEntry> = {};
    for (const lockfilePath of scope.lockfilePaths) {
      if (!(await this.deps.fs.exists(lockfilePath))) {
        continue;
      }
      try {
        const content = await this.deps.fs.readFile(lockfilePath);
        const parsed = adapter.parseLockfile(content);
        for (const [skillName, entry] of Object.entries(parsed)) {
          if (merged[skillName] === undefined) {
            merged[skillName] = entry;
          }
        }
      } catch {
        continue;
      }
    }
    return merged;
  }

  async scanScope(
    scope: Scope,
    adapter: HarnessAdapter,
    signal?: AbortSignal,
  ): Promise<Result<Skill[], DomainError>> {
    const manifestResult = await this.deps.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }
    const manifest = manifestResult.value;
    const { document: explanationsDoc } = await this.deps.explanationStore.readResilient(
      scope.explanationsPath,
    );
    const lockfileEntries = await this.readLockfiles(scope, adapter);

    const activeCopies = await this.scanActiveSkillDirectory(
      scope.activeDir,
      adapter.skillFileName,
    );
    const disabledCopies = await this.scanDisabledSkillDirectory(
      scope.disabledDir,
      adapter.skillFileName,
      signal,
    );
    const allCopies = [...activeCopies, ...disabledCopies];

    interface RawSkillRecord {
      readonly copy: ScannedPhysicalCopy;
      readonly namespace: string | null;
      readonly namespaceSource: NamespaceSource;
      readonly qualifiedId: string;
      readonly frontmatter: SkillFrontmatter;
      readonly disableModelInvocation: boolean;
      readonly contentHash: string;
      readonly modifiedAtMs: number;
      readonly skillFilePath: string;
    }

    const rawRecords: RawSkillRecord[] = [];
    for (const copy of allCopies) {
      const skillFilePath = path.join(copy.physicalDir, adapter.skillFileName);
      let skillMarkdown = '';
      let frontmatter: SkillFrontmatter = DEFAULT_SKILL_FRONTMATTER;
      let modifiedAtMs = 0;

      if (await this.deps.fs.exists(skillFilePath)) {
        try {
          skillMarkdown = await this.deps.fs.readFile(skillFilePath);
          frontmatter = parseSkillFrontmatter(skillMarkdown);
        } catch {
          // Keep empty frontmatter when file cannot be read.
        }
        try {
          const fileStat = await this.deps.fs.stat(skillFilePath);
          modifiedAtMs = fileStat?.mtimeMs ?? 0;
        } catch {
          modifiedAtMs = 0;
        }
      }

      const openaiYamlPath = path.join(copy.physicalDir, 'agents', 'openai.yaml');
      let openaiYaml: string | null = null;
      let allowImplicitInvocation: boolean | null = null;
      if (await this.deps.fs.exists(openaiYamlPath)) {
        try {
          openaiYaml = await this.deps.fs.readFile(openaiYamlPath);
          allowImplicitInvocation = parseOpenAiYamlAllowImplicitInvocation(openaiYaml);
        } catch {
          openaiYaml = null;
        }
      }

      const disableModelInvocation =
        frontmatter.disableModelInvocation || allowImplicitInvocation === false;
      const contentHash = computeSkillContentHash(skillMarkdown, openaiYaml);

      let namespace: string | null;
      let namespaceSource: NamespaceSource;
      if (copy.physicalState === 'disabled') {
        namespace = copy.disabledNamespace;
        namespaceSource = copy.disabledNamespace !== null ? 'directory' : 'unassigned';
      } else {
        const provenance = resolveProvenance({
          skillName: copy.name,
          manifest,
          lockfileEntries,
          frontmatter,
          contentHash,
        });
        namespace = provenance.namespace;
        namespaceSource = provenance.source;
      }

      const qualifiedId = formatQualifiedSkillId(namespace, copy.name);
      rawRecords.push({
        copy,
        namespace,
        namespaceSource,
        qualifiedId,
        frontmatter,
        disableModelInvocation,
        contentHash,
        modifiedAtMs,
        skillFilePath,
      });
    }

    const byName = new Map<string, RawSkillRecord[]>();
    for (const rec of rawRecords) {
      const list = byName.get(rec.copy.name) ?? [];
      list.push(rec);
      byName.set(rec.copy.name, list);
    }

    const skills: Skill[] = [];
    for (const rec of rawRecords) {
      const group = byName.get(rec.copy.name) ?? [rec];
      const peers = group.filter((other) => other !== rec);
      const isConflicted = peers.length > 0;
      const hasSameNamespacePeer = peers.some((other) => other.namespace === rec.namespace);
      const conflictKind: SkillConflictKind | null = !isConflicted
        ? null
        : hasSameNamespacePeer
          ? 'same-namespace'
          : 'cross-namespace';
      const conflictingPeerIds = peers
        .map((other) =>
          other.qualifiedId === rec.qualifiedId
            ? `${other.qualifiedId} (${other.copy.physicalState})`
            : other.qualifiedId,
        )
        .sort((a, b) => a.localeCompare(b));

      const status: SkillStatus = isConflicted
        ? 'conflict'
        : rec.copy.physicalState === 'active'
          ? 'enabled'
          : 'disabled';

      const activePath = path.join(scope.activeDir, rec.copy.name);
      const disabledPath =
        rec.copy.physicalState === 'disabled'
          ? rec.copy.physicalDir
          : disabledSkillPath(scope.disabledDir, rec.namespace, rec.copy.name);

      const explanation = explanationsDoc.skills[rec.qualifiedId] ?? null;
      const explanationStatus: ExplanationStatus =
        explanation === null
          ? 'missing'
          : explanation.contentHash === rec.contentHash
            ? 'fresh'
            : 'stale';

      const memberSets = Object.entries(manifest.sets)
        .filter(([, members]) => members.includes(rec.qualifiedId))
        .map(([setName]) => setName)
        .sort((a, b) => a.localeCompare(b));

      skills.push({
        name: rec.copy.name,
        qualifiedId: rec.qualifiedId,
        description: rec.frontmatter.description,
        status,
        physicalState: rec.copy.physicalState,
        isConflicted,
        conflictKind,
        conflictingPeerIds,
        modifiedAtMs: rec.modifiedAtMs,
        scopeId: scope.id,
        scopeKind: scope.kind,
        scopeLabel: scope.label,
        harnessId: scope.harnessId,
        namespace: rec.namespace,
        namespaceSource: rec.namespaceSource,
        userInvocable: rec.frontmatter.userInvocable,
        disableModelInvocation: rec.disableModelInvocation,
        invocationMode: deriveInvocationMode(
          rec.frontmatter.userInvocable,
          rec.disableModelInvocation,
        ),
        sets: memberSets,
        activePath,
        disabledPath,
        skillFilePath: rec.skillFilePath,
        isSymlink: rec.copy.isSymlink,
        shadowedBy: null,
        contentHash: rec.contentHash,
        explanation,
        explanationStatus,
      });
    }

    return ok(skills);
  }

  async scanActiveSkillDirectory(
    dirPath: string,
    skillFileName: string,
  ): Promise<ScannedPhysicalCopy[]> {
    const entries = await this.deps.fs.readdir(dirPath);
    const found: ScannedPhysicalCopy[] = [];

    for (const entry of entries) {
      if (entry.name.startsWith('.')) {
        continue;
      }
      const entryPath = path.join(dirPath, entry.name);
      const resolvedStat = await this.deps.fs.stat(entryPath);
      if (resolvedStat === null || !resolvedStat.isDirectory) {
        continue;
      }
      const skillFile = path.join(entryPath, skillFileName);
      if (!(await this.deps.fs.exists(skillFile))) {
        continue;
      }
      found.push({
        name: entry.name,
        physicalState: 'active',
        physicalDir: entryPath,
        isSymlink: entry.isSymbolicLink,
        disabledNamespace: null,
      });
    }

    return found;
  }

  async scanDisabledSkillDirectory(
    disabledRootDir: string,
    skillFileName: string,
    signal?: AbortSignal,
  ): Promise<ScannedPhysicalCopy[]> {
    const found: ScannedPhysicalCopy[] = [];
    const rootResolved = path.resolve(disabledRootDir);

    const walk = async (currentDir: string, depth: number): Promise<void> => {
      if (signal?.aborted || depth > MAX_DISABLED_SCAN_DEPTH) {
        return;
      }
      const entries = await this.deps.fs.readdir(currentDir);
      for (const entry of entries) {
        if (signal?.aborted) {
          return;
        }
        if (entry.name.startsWith('.')) {
          continue;
        }
        const entryPath = path.join(currentDir, entry.name);
        const lstat = await this.deps.fs.lstat(entryPath);
        if (lstat === null) {
          continue;
        }
        const resolvedStat = await this.deps.fs.stat(entryPath);
        const isDirOrSymlink = lstat.isSymbolicLink || (resolvedStat?.isDirectory ?? false);
        if (!isDirOrSymlink) {
          continue;
        }

        const skillFile = path.join(entryPath, skillFileName);
        if (await this.deps.fs.exists(skillFile)) {
          const relParent = path
            .relative(rootResolved, currentDir)
            .replace(/\\/g, '/')
            .replace(/^\/+|\/+$/g, '');
          if (relParent.length === 0) {
            continue;
          }
          const disabledNamespace = relParent === UNASSIGNED_NAMESPACE ? null : relParent;
          found.push({
            name: entry.name,
            physicalState: 'disabled',
            physicalDir: entryPath,
            isSymlink: entry.isSymbolicLink,
            disabledNamespace,
          });
          continue;
        }

        if (!lstat.isSymbolicLink && (resolvedStat?.isDirectory ?? false)) {
          await walk(entryPath, depth + 1);
        }
      }
    };

    await walk(rootResolved, 0);
    return found;
  }
}
