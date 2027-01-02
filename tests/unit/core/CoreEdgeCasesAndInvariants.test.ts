import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  ExplanationStore,
  formatSkillModifiedDate,
  GitIgnoreHelper,
  ManifestStore,
  parseSkillFrontmatter,
  SkillGraphStore,
  SkillMover,
  SkillToggler,
  WorkspaceDocResolver,
  type FileSystem,
  type Scope,
  type Skill,
} from '@skillbase/core';
import { moveSkillEntry } from '../../../packages/core/src/toggle/SkillToggler.js';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function makeScope(overrides: Partial<Scope> & { containerDir?: string } = {}): Scope {
  const { containerDir: customContainer, ...scopeOverrides } = overrides;
  const containerDir = customContainer ?? '/repo/.agents';
  const activeDir = scopeOverrides.activeDir ?? path.join(containerDir, 'skills');
  const disabledDir = scopeOverrides.disabledDir ?? path.join(containerDir, 'skills-disabled');
  return {
    id: scopeOverrides.id ?? `workspace:${activeDir}`,
    kind: scopeOverrides.kind ?? 'workspace',
    label: scopeOverrides.label ?? 'workspace',
    harnessId: 'agent-skills',
    rootDir: path.dirname(containerDir),
    activeDir,
    disabledDir,
    manifestPath: path.join(containerDir, 'skillbase.json'),
    explanationsPath: path.join(containerDir, 'skillbase-explanations.json'),
    graphsPath: path.join(containerDir, 'skillbase-graphs.json'),
    lockfilePaths: scopeOverrides.lockfilePaths ?? [
      path.join(path.dirname(containerDir), 'skills-lock.json'),
    ],
    ...scopeOverrides,
  };
}

function makeSkill(scope: Scope, overrides: Partial<Skill> = {}): Skill {
  const name = overrides.name ?? 'tdd';
  const namespace = overrides.namespace === undefined ? 'author-a' : overrides.namespace;
  const physicalState = overrides.physicalState ?? 'active';
  const activePath = path.join(scope.activeDir, name);
  const disabledPath = path.join(scope.disabledDir, namespace ?? 'unassigned', name);
  return {
    name,
    namespace,
    qualifiedId: namespace !== null ? `${namespace}/${name}` : name,
    namespaceSource:
      overrides.namespaceSource ?? (namespace !== null ? 'frontmatter' : 'unassigned'),
    scopeId: scope.id,
    scopeKind: scope.kind,
    scopeLabel: scope.label,
    harnessId: scope.harnessId,
    physicalState,
    status: physicalState === 'active' ? 'enabled' : 'disabled',
    isConflicted: false,
    conflictKind: null,
    conflictingPeerIds: [],
    modifiedAtMs: 1_700_000_000_000,
    activePath,
    disabledPath,
    skillFilePath: path.join(physicalState === 'active' ? activePath : disabledPath, 'SKILL.md'),
    contentHash: 'hash-1',
    description: 'Test skill',
    isSymlink: false,
    invocationMode: 'both',
    userInvocable: true,
    disableModelInvocation: false,
    sets: [],
    shadowedBy: null,
    explanation: null,
    explanationStatus: 'missing',
    ...overrides,
  };
}

describe('Core engines and stores granular unit tests', () => {
  it('moveSkillEntry_CrossDeviceExdevError_FallsBackToRecursiveCopyWithSymlinks', async () => {
    // Arrange
    const baseFs = new InMemoryFileSystem();
    await baseFs.writeFile('/vol1/src/SKILL.md', '# Skill');
    await baseFs.writeFile('/vol1/src/nested/ref.md', '# Ref');
    await baseFs.writeFile('/shared/target.md', '# Target');
    await baseFs.symlink('../../shared/target.md', '/vol1/src/nested/link.md');

    const exdevFs: FileSystem = {
      exists: (p) => baseFs.exists(p),
      lstat: (p) => baseFs.lstat(p),
      stat: (p) => baseFs.stat(p),
      readFile: (p) => baseFs.readFile(p),
      writeFile: (p, c) => baseFs.writeFile(p, c),
      readdir: (p) => baseFs.readdir(p),
      mkdir: (p) => baseFs.mkdir(p),
      rename: async () => {
        const e = new Error('Cross-device link') as NodeJS.ErrnoException;
        e.code = 'EXDEV';
        throw e;
      },
      rm: (p, o) => baseFs.rm(p, o),
      readlink: (p) => baseFs.readlink(p),
      symlink: (t, p) => baseFs.symlink(t, p),
    };

    // Act
    await moveSkillEntry(exdevFs, '/vol1/src', '/vol2/deep/dst');

    // Assert
    expect(await baseFs.exists('/vol1/src')).toBe(false);
    expect(await baseFs.readFile('/vol2/deep/dst/SKILL.md')).toBe('# Skill');
    expect(await baseFs.readFile('/vol2/deep/dst/nested/ref.md')).toBe('# Ref');
    const linkInfo = await baseFs.lstat('/vol2/deep/dst/nested/link.md');
    expect(linkInfo?.isSymbolicLink).toBe(true);
    expect(await baseFs.readlink('/vol2/deep/dst/nested/link.md')).toBe(
      '../../../../vol1/shared/target.md',
    );
  });

  it('moveSkillEntry_NonExdevRenameError_RethrowsOriginalError', async () => {
    // Arrange
    const baseFs = new InMemoryFileSystem();
    await baseFs.writeFile('/a/SKILL.md', '# Skill');
    const failingFs: FileSystem = {
      ...baseFs,
      exists: (p) => baseFs.exists(p),
      lstat: (p) => baseFs.lstat(p),
      stat: (p) => baseFs.stat(p),
      readFile: (p) => baseFs.readFile(p),
      writeFile: (p, c) => baseFs.writeFile(p, c),
      readdir: (p) => baseFs.readdir(p),
      mkdir: (p) => baseFs.mkdir(p),
      rename: async () => {
        const e = new Error('Permission denied') as NodeJS.ErrnoException;
        e.code = 'EACCES';
        throw e;
      },
      rm: (p, o) => baseFs.rm(p, o),
      readlink: (p) => baseFs.readlink(p),
      symlink: (t, p) => baseFs.symlink(t, p),
    };

    // Act & Assert
    await expect(moveSkillEntry(failingFs, '/a', '/b')).rejects.toThrow('Permission denied');
  });

  it('SkillToggler_MissingDiskPathsAndSwapRollbackAndRivalDuplicate_ReturnsErrorsAndRestoresRival', async () => {
    // Arrange
    const baseFs = new InMemoryFileSystem();
    const scope = makeScope();
    const toggler = new SkillToggler(baseFs);
    const missingActive = makeSkill(scope, { name: 'ghost-active', physicalState: 'active' });
    const missingDisabled = makeSkill(scope, { name: 'ghost-disabled', physicalState: 'disabled' });

    // Act — missing active/disabled paths
    const enableMissingActive = await toggler.enableSkill(missingActive);
    const disableMissingDisabled = await toggler.disableSkill(missingDisabled);

    // Assert
    expect(enableMissingActive.ok).toBe(false);
    expect(disableMissingDisabled.ok).toBe(false);

    // Arrange — rival already has a disabled duplicate copy
    const incoming = makeSkill(scope, {
      name: 'tdd',
      namespace: 'author-b',
      physicalState: 'disabled',
    });
    const activeRival = makeSkill(scope, {
      name: 'tdd',
      namespace: 'author-a',
      physicalState: 'active',
    });
    await baseFs.writeFile(path.join(incoming.disabledPath, 'SKILL.md'), '# B');
    await baseFs.writeFile(path.join(activeRival.activePath, 'SKILL.md'), '# A active');
    await baseFs.writeFile(path.join(activeRival.disabledPath, 'SKILL.md'), '# A dup');

    // Act
    const dupRes = await toggler.enableSkill(incoming, scope.disabledDir, activeRival);

    // Assert
    expect(dupRes.ok).toBe(false);
    if (!dupRes.ok) {
      expect(dupRes.error.code).toBe('SameNamespaceDuplicate');
    }

    // Arrange — swap rollback when second move fails
    await baseFs.rm(activeRival.disabledPath, { recursive: true, force: true });
    let renameCalls = 0;
    const flakyFs: FileSystem = {
      exists: (p) => baseFs.exists(p),
      lstat: (p) => baseFs.lstat(p),
      stat: (p) => baseFs.stat(p),
      readFile: (p) => baseFs.readFile(p),
      writeFile: (p, c) => baseFs.writeFile(p, c),
      readdir: (p) => baseFs.readdir(p),
      mkdir: (p) => baseFs.mkdir(p),
      rename: async (o, n) => {
        renameCalls++;
        if (renameCalls === 2) {
          const e = new Error('Simulated second move failure') as NodeJS.ErrnoException;
          e.code = 'EIO';
          throw e;
        }
        return baseFs.rename(o, n);
      },
      rm: (p, o) => baseFs.rm(p, o),
      readlink: (p) => baseFs.readlink(p),
      symlink: (t, p) => baseFs.symlink(t, p),
    };
    const flakyToggler = new SkillToggler(flakyFs);

    // Act & Assert — throws and restores activeRival back to activePath
    await expect(
      flakyToggler.enableSkill(incoming, scope.disabledDir, activeRival),
    ).rejects.toThrow('Simulated second move failure');
    expect(await baseFs.exists(activeRival.activePath)).toBe(true);
    expect(await baseFs.exists(activeRival.disabledPath)).toBe(false);
  });

  it('SkillMover_MissingSourceCorruptStoresAndReplaceSetCleanup_RecordsWarningsAndCleansTarget', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const srcScope = makeScope({
      id: 'workspace:/repo/.agents/skills',
      kind: 'workspace',
      label: 'workspace',
      containerDir: '/repo/.agents',
    });
    const dstScope = makeScope({
      id: 'global:/home/.agents/skills',
      kind: 'global',
      label: 'global',
      containerDir: '/home/.agents',
      lockfilePaths: ['/home/.agents/.skill-lock.json'],
    });
    const manifestStore = new ManifestStore(fs);
    const explanationStore = new ExplanationStore(fs);
    const graphStore = new SkillGraphStore(fs);
    const mover = new SkillMover(fs, manifestStore, explanationStore, graphStore);

    const missingSkill = makeSkill(srcScope, { name: 'missing-on-disk', physicalState: 'active' });
    const realSkill = makeSkill(srcScope, {
      name: 'tdd',
      namespace: 'author-a',
      namespaceSource: 'manifest',
      physicalState: 'active',
    });
    const targetExisting = makeSkill(dstScope, {
      name: 'tdd',
      namespace: 'author-old',
      physicalState: 'disabled',
    });
    await fs.writeFile(path.join(realSkill.activePath, 'SKILL.md'), '# TDD');
    await fs.writeFile(path.join(targetExisting.disabledPath, 'SKILL.md'), '# Old TDD');
    // Corrupt source lockfile + corrupt target explanations so resilient warning branches execute
    await fs.writeFile(srcScope.lockfilePaths[0]!, '{ broken json');
    await fs.writeFile(dstScope.explanationsPath, '{ broken json');
    // Populate destination manifest with old namespace, activeProvenance, and set membership
    await manifestStore.writeManifest(dstScope.manifestPath, {
      schemaVersion: 2,
      namespaces: { tdd: 'author-old' },
      activeProvenance: { tdd: { namespace: 'author-old', contentHash: 'old' } },
      sets: { legacy: ['author-old/tdd'] },
    });

    // Act
    const batch = await mover.moveSkills({
      items: [
        { skill: missingSkill, sourceScope: srcScope, targetScope: dstScope },
        { skill: realSkill, sourceScope: srcScope, targetScope: dstScope },
      ],
      allSkills: [missingSkill, realSkill, targetExisting],
      replace: true,
      dryRun: false,
      recreateSetName: 'migrated',
    });

    // Assert
    expect(batch.skipped).toHaveLength(1);
    expect(batch.skipped[0]?.reason).toBe('Source path not found on disk');
    expect(batch.moved).toHaveLength(1);
    expect(batch.moved[0]?.action).toBe('replaced');
    expect(batch.warnings.some((w) => w.includes('Could not update source lockfile'))).toBe(true);
    expect(await fs.exists(targetExisting.disabledPath)).toBe(false);
    const dstManifest = await manifestStore.readManifest(dstScope.manifestPath);
    expect(dstManifest.ok).toBe(true);
    if (dstManifest.ok) {
      expect(dstManifest.value.sets['legacy']).toEqual([]);
      expect(dstManifest.value.sets['migrated']).toEqual(['author-a/tdd']);
      expect(dstManifest.value.activeProvenance?.['tdd']?.namespace).toBe('author-a');
    }
  });

  it('SkillGraphStore_ReadErrorsNonObjectJsonAndMalformedJourneys_ReturnsWarningsAndErrors', async () => {
    // Arrange
    const baseFs = new InMemoryFileSystem();
    await baseFs.writeFile('/g/array.json', '[]');
    await baseFs.writeFile('/g/bad.json', '{not-json');
    await baseFs.writeFile(
      '/g/malformed-journey.json',
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          ns1: {
            mentalModel: {
              headline: 'Loop',
              summary: 'Ok',
              coreLoop: 'Plan -> Build',
              principles: [],
              antiPatterns: [],
            },
            sourceHash: 'h1',
            layers: [{ id: 'l1', label: 'L1', band: 'spine', order: 0 }],
            nodes: [{ id: 's1', layer: 'l1', role: 'R' }],
            edges: [],
            journeys: [
              'not-an-object',
              {
                id: 'j1',
                title: 'T',
                category: 'C',
                userPrompt: 'P',
                tagline: 'Tag',
                steps: ['bad-step', { node: 's1' }, { node: 's1', prompt: '/s1', invokes: [] }],
              },
            ],
          },
          nsBad: 'not-an-object',
        },
      }),
    );
    const store = new SkillGraphStore(baseFs);

    // Act
    const arrRes = await store.readResilient('/g/array.json');
    const badRes = await store.readResilient('/g/bad.json');
    const journeyRes = await store.readResilient('/g/malformed-journey.json');
    const valArr = await store.validateAndFormat('/g/array.json');
    const valBad = await store.validateAndFormat('/g/bad.json');

    const throwingFs: FileSystem = {
      ...baseFs,
      exists: async () => true,
      readFile: async () => {
        throw new Error('EIO');
      },
      lstat: (p) => baseFs.lstat(p),
      stat: (p) => baseFs.stat(p),
      writeFile: (p, c) => baseFs.writeFile(p, c),
      readdir: (p) => baseFs.readdir(p),
      mkdir: (p) => baseFs.mkdir(p),
      rename: (o, n) => baseFs.rename(o, n),
      rm: (p, o) => baseFs.rm(p, o),
      readlink: (p) => baseFs.readlink(p),
      symlink: (t, p) => baseFs.symlink(t, p),
    };
    const throwingStore = new SkillGraphStore(throwingFs);
    const readThrowRes = await throwingStore.readResilient('/g/unreadable.json');
    const valThrowRes = await throwingStore.validateAndFormat('/g/unreadable.json');

    // Assert
    expect(arrRes.warning).toContain('must be a JSON object');
    expect(badRes.warning).toContain('Invalid JSON');
    expect(journeyRes.warning).toBeNull();
    expect(journeyRes.document.namespaces['ns1']?.journeys[0]?.steps).toHaveLength(1);
    expect(journeyRes.document.namespaces['nsBad']).toBeUndefined();
    expect(valArr.valid).toBe(false);
    expect(valBad.valid).toBe(false);
    expect(readThrowRes.warning).toContain('Could not read skill graphs file');
    expect(valThrowRes.valid).toBe(false);
  });

  it('ExplanationStoreAndManifestStore_UnreadableAndNonObjectFiles_HandleGracefully', async () => {
    // Arrange
    const baseFs = new InMemoryFileSystem();
    await baseFs.writeFile('/e/array.json', '[]');
    const expStore = new ExplanationStore(baseFs);
    const manifestStore = new ManifestStore(baseFs);

    const throwingFs: FileSystem = {
      exists: async () => true,
      readFile: async () => {
        throw new Error('Permission denied');
      },
      lstat: (p) => baseFs.lstat(p),
      stat: (p) => baseFs.stat(p),
      writeFile: (p, c) => baseFs.writeFile(p, c),
      readdir: (p) => baseFs.readdir(p),
      mkdir: (p) => baseFs.mkdir(p),
      rename: (o, n) => baseFs.rename(o, n),
      rm: (p, o) => baseFs.rm(p, o),
      readlink: (p) => baseFs.readlink(p),
      symlink: (t, p) => baseFs.symlink(t, p),
    };

    // Act
    const expArr = await expStore.readResilient('/e/array.json');
    const expValArr = await expStore.validateAndFormat('/e/array.json');
    const expThrow = await new ExplanationStore(throwingFs).readResilient('/e/unreadable.json');
    const expValThrow = await new ExplanationStore(throwingFs).validateAndFormat(
      '/e/unreadable.json',
    );
    const manifestArr = await manifestStore.readManifest('/e/array.json');
    const manifestThrow = await new ManifestStore(throwingFs).readManifest('/e/unreadable.json');

    // Assert
    expect(expArr.warning).toContain('must be a JSON object');
    expect(expValArr.valid).toBe(false);
    expect(expThrow.warning).toContain('Could not read explanations file');
    expect(expValThrow.valid).toBe(false);
    expect(manifestArr.ok).toBe(false);
    expect(manifestThrow.ok).toBe(false);
  });

  it('Utilities_FrontmatterGitIgnoreDateAndDocResolverEdgeCases_BehaveDeterministically', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.mkdir('/repo/.git');
    await fs.writeFile('/repo/.gitignore', '# existing without trailing newline');
    const gitHelper = new GitIgnoreHelper(fs);
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const noTrailingRes = await gitHelper.ensureIgnored({
      rootDir: '/repo',
      pattern: '.agents/skills-disabled/',
      mode: 'gitignore',
    });
    const invalidDate = formatSkillModifiedDate(Number.NaN);
    const nullDate = formatSkillModifiedDate(null as unknown as number);
    const emptyFrontmatter = parseSkillFrontmatter('No frontmatter here');
    const escapedDoc = await resolver.resolve(['../outside.md', '/abs/path.md'], ['/repo']);

    // Assert
    expect(noTrailingRes.ok).toBe(true);
    expect(await fs.readFile('/repo/.gitignore')).toContain(
      '# existing without trailing newline\n.agents/skills-disabled/\n',
    );
    expect(invalidDate).toBeNull();
    expect(nullDate).toBeNull();
    expect(emptyFrontmatter.name).toBeNull();
    expect(escapedDoc['../outside.md']?.exists).toBe(false);
    expect(escapedDoc['/abs/path.md']?.exists).toBe(false);
    expect(vi.fn()).toBeDefined();
  });
});
