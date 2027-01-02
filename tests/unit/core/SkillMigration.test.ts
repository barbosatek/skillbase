import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('SkillMigration (Move, Promote, and Demote)', () => {
  it('SkillBaseService_PromoteWorkspaceSkillToGlobal_MovesFilesLockfileManifestAndExplanations', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: {
          'grill-me': { source: 'mattpocock/skills', sourceType: 'github' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: { 'grill-me': 'mattpocock/skills' },
        activeProvenance: {},
        sets: { daily: ['mattpocock/skills/grill-me'] },
      }),
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a design interview.',
            whenToUse: ['Before writing a spec.'],
            howItWorks: ['Walks design branches.'],
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/grill-me'],
            contentHash: 'hash-1',
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['matt'],
            suggestedWorkflow: ['1. /grill-me'],
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
      }),
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Plan then ship',
              summary: 'Interview before building.',
              routerSkill: null,
              setupSkill: null,
              principles: ['Plan first.'],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' }],
            nodes: [{ id: 'grill-me', layer: 'spine', order: 0, role: 'Interview' }],
            edges: [],
            journeys: [],
            sourceHash: 'ghash-1',
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const dryRes = await service.promoteSkill('grill-me', { dryRun: true });
    const res = await service.promoteSkill('grill-me');

    // Assert
    expect(dryRes.ok).toBe(true);
    if (dryRes.ok) {
      expect(dryRes.value.dryRun).toBe(true);
      expect(dryRes.value.moved).toHaveLength(1);
      expect(dryRes.value.moved[0]?.targetPath).toBe('/home/dev/.agents/skills/grill-me');
    }

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.moved).toHaveLength(1);
    expect(res.value.moved[0]?.targetScopeLabel).toBe('global');
    expect(res.value.lockfileUpdated).toBe(true);
    expect(res.value.manifestUpdated).toBe(true);
    expect(res.value.explanationsUpdated).toBe(true);
    expect(res.value.graphsUpdated).toBe(true);

    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills/grill-me/SKILL.md')).toBe(true);

    const globalLock = JSON.parse(await fs.readFile('/home/dev/.agents/.skill-lock.json')) as {
      skills: Record<string, { source: string }>;
    };
    expect(globalLock.skills['grill-me']?.source).toBe('mattpocock/skills');

    const repoLock = JSON.parse(await fs.readFile('/repo/skills-lock.json')) as {
      skills: Record<string, unknown>;
    };
    expect(repoLock.skills['grill-me']).toBeUndefined();

    const repoManifest = JSON.parse(await fs.readFile('/repo/.agents/skillbase.json')) as {
      namespaces: Record<string, string>;
      sets: Record<string, string[]>;
    };
    expect(repoManifest.namespaces['grill-me']).toBeUndefined();
    expect(repoManifest.sets.daily).toEqual([]);

    const globalExp = JSON.parse(
      await fs.readFile('/home/dev/.agents/skillbase-explanations.json'),
    ) as {
      skills: Record<string, { summary: string }>;
      namespaces: Record<string, { authorDisplayName: string }>;
    };
    expect(globalExp.skills['mattpocock/skills/grill-me']?.summary).toBe(
      'Runs a design interview.',
    );
    expect(globalExp.namespaces['mattpocock/skills']?.authorDisplayName).toBe('Matt Pocock');

    const globalGraphs = JSON.parse(
      await fs.readFile('/home/dev/.agents/skillbase-graphs.json'),
    ) as { namespaces: Record<string, unknown> };
    expect(globalGraphs.namespaces['mattpocock/skills']).toBeDefined();

    const repoGraphs = JSON.parse(await fs.readFile('/repo/.agents/skillbase-graphs.json')) as {
      namespaces: Record<string, unknown>;
    };
    expect(repoGraphs.namespaces['mattpocock/skills']).toBeUndefined();
  });

  it('SkillBaseService_DemoteActiveGlobalSkill_WarnsAboutExternalHarnessSymlinks', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# TDD\n',
      '/home/dev/.agents/.skill-lock.json': JSON.stringify({
        version: 3,
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const res = await service.demoteSkill('tdd', { fromScope: 'global' });

    // Assert
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.moved).toHaveLength(1);
    expect(res.value.moved[0]?.targetScopeLabel).toBe('workspace');
    expect(res.value.warnings.some((w) => w.toLowerCase().includes('symlink'))).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/home/dev/.agents/skills/tdd/SKILL.md')).toBe(false);
  });

  it('SkillBaseService_MoveDisabledSkillAndRelativeSymlink_PreservesDisabledNamespacePathAndRewritesSymlink', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills-disabled/cursor/plugins/poteto-mode/SKILL.md':
        '---\nname: poteto-mode\n---\n',
      '/shared/local-skill/SKILL.md': '---\nname: local-skill\n---\n',
    });
    await fs.mkdir('/repo/.agents/skills');
    await fs.symlink('../../../shared/local-skill', '/repo/.agents/skills/local-skill');

    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disRes = await service.moveSkill('cursor/plugins/poteto-mode', { toScope: 'global' });
    const symRes = await service.moveSkill('local-skill', { toScope: 'global' });

    // Assert
    expect(disRes.ok).toBe(true);
    expect(
      await fs.exists('/home/dev/.agents/skills-disabled/cursor/plugins/poteto-mode/SKILL.md'),
    ).toBe(true);
    expect(
      await fs.exists('/repo/.agents/skills-disabled/cursor/plugins/poteto-mode/SKILL.md'),
    ).toBe(false);

    expect(symRes.ok).toBe(true);
    const stat = await fs.lstat('/home/dev/.agents/skills/local-skill');
    expect(stat?.isSymbolicLink).toBe(true);
    const target = await fs.readlink('/home/dev/.agents/skills/local-skill');
    expect(target).toBe('../../../../shared/local-skill');
  });

  it('SkillBaseService_MoveConflictedOrCollidingSkill_BlocksByDefaultAndReplacesWithFlag', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n# Active Repo\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md':
        '---\nname: dup\n---\n# Disabled Repo\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Repo TDD\n',
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Global TDD\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const conflictRes = await service.promoteSkill('dup');
    const blockedRes = await service.promoteSkill('tdd', { fromScope: 'workspace' });
    const contentAfterBlock = await fs.readFile('/home/dev/.agents/skills/tdd/SKILL.md');
    const replacedRes = await service.promoteSkill('tdd', {
      fromScope: 'workspace',
      replace: true,
    });

    // Assert
    expect(conflictRes.ok).toBe(false);
    if (!conflictRes.ok) {
      expect(['SkillConflict', 'SameNamespaceDuplicate']).toContain(conflictRes.error.code);
    }

    expect(blockedRes.ok).toBe(true);
    if (blockedRes.ok) {
      expect(blockedRes.value.moved).toHaveLength(0);
      expect(blockedRes.value.blocked).toHaveLength(1);
    }
    expect(contentAfterBlock).toContain('# Global TDD');

    expect(replacedRes.ok).toBe(true);
    if (replacedRes.ok) {
      expect(replacedRes.value.moved).toHaveLength(1);
      expect(replacedRes.value.moved[0]?.action).toBe('replaced');
    }
    expect(await fs.readFile('/home/dev/.agents/skills/tdd/SKILL.md')).toContain('# Repo TDD');
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false);
  });

  it('SkillBaseService_MoveNamespaceAndSetWithInvocationFilter_CopiesSharedGuidesAndRecreatesTargetSet', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/grill-me', 'mattpocock/skills/tdd'] },
      }),
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {},
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: [],
            suggestedWorkflow: [],
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act: move only user-only skills in set `core` to global -> tdd remains in repo, so guide is COPIED not deleted from repo
    const res = await service.moveSet('core', {
      toScope: 'global',
      invocationFilter: 'user-only',
    });

    // Assert
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.moved.map((m) => m.skillName)).toEqual(['grill-me']);
    expect(await fs.exists('/home/dev/.agents/skills/grill-me/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);

    const globalManifest = JSON.parse(await fs.readFile('/home/dev/.agents/skillbase.json')) as {
      sets: Record<string, string[]>;
    };
    expect(globalManifest.sets.core).toEqual(['mattpocock/skills/grill-me']);

    const repoExp = JSON.parse(await fs.readFile('/repo/.agents/skillbase-explanations.json')) as {
      namespaces: Record<string, unknown>;
    };
    expect(repoExp.namespaces['mattpocock/skills']).toBeDefined();

    const globalExp = JSON.parse(
      await fs.readFile('/home/dev/.agents/skillbase-explanations.json'),
    ) as { namespaces: Record<string, unknown> };
    expect(globalExp.namespaces['mattpocock/skills']).toBeDefined();
  });

  it('SkillBaseService_DemoteWorkspaceWithMultipleNestedScopes_ReturnsAmbiguousTargetScope', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/packages/a/.agents/skills/s1/SKILL.md': '---\nname: s1\n---\n',
      '/repo/packages/b/.agents/skills/s2/SKILL.md': '---\nname: s2\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const ambigRes = await service.demoteSkill('tdd', { fromScope: 'workspace' });
    const explicitRes = await service.demoteSkill('tdd', {
      fromScope: 'workspace',
      toScope: 'nested:packages/a',
    });

    // Assert
    expect(ambigRes.ok).toBe(false);
    if (!ambigRes.ok) {
      expect(ambigRes.error.code).toBe('AmbiguousTargetScope');
    }
    expect(explicitRes.ok).toBe(true);
    expect(await fs.exists('/repo/packages/a/.agents/skills/tdd/SKILL.md')).toBe(true);
  });

  it('SkillBaseService_MoveCrossDeviceExdevAndInvalidDirections_FallsBackToCopyAndValidatesTargets', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/exdev-skill/SKILL.md': '---\nname: exdev-skill\n---\n# EXDEV\n',
      '/repo/.agents/skills/exdev-skill/sub/note.md': 'nested note',
      '/home/dev/.agents/skills/global-only/SKILL.md': '---\nname: global-only\n---\n',
    });
    const origRename = fs.rename.bind(fs);
    fs.rename = async (oldPath: string, newPath: string) => {
      if (oldPath.includes('exdev-skill')) {
        const err = new Error('EXDEV: cross-device link not permitted') as NodeJS.ErrnoException;
        err.code = 'EXDEV';
        throw err;
      }
      return origRename(oldPath, newPath);
    };

    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const exdevRes = await service.promoteSkill('exdev-skill');
    const badPromote = await service.promoteSkill('global-only', { fromScope: 'global' });
    const badDemote = await service.demoteSkill('global-only', {
      fromScope: 'global',
      toScope: 'global',
    });
    const sameScopeMove = await service.moveSkill('global-only', {
      fromScope: 'global',
      toScope: 'global',
    });
    const missingScopeMove = await service.moveSkill('global-only', {
      fromScope: 'global',
      toScope: 'nonexistent',
    });
    const missingNsMove = await service.promoteNamespace('nope/missing');
    const missingSetMove = await service.promoteSet('nope-set');

    // Assert
    expect(exdevRes.ok).toBe(true);
    expect(await fs.readFile('/home/dev/.agents/skills/exdev-skill/sub/note.md')).toBe(
      'nested note',
    );
    expect(await fs.exists('/repo/.agents/skills/exdev-skill/SKILL.md')).toBe(false);

    expect(badPromote.ok).toBe(false);
    if (!badPromote.ok) expect(badPromote.error.code).toBe('InvalidTargetScope');

    expect(badDemote.ok).toBe(false);
    if (!badDemote.ok) expect(badDemote.error.code).toBe('InvalidTargetScope');

    expect(sameScopeMove.ok).toBe(true);
    if (sameScopeMove.ok) expect(sameScopeMove.value.skipped).toHaveLength(1);

    expect(missingScopeMove.ok).toBe(false);
    if (!missingScopeMove.ok) expect(missingScopeMove.error.code).toBe('ScopeNotFound');

    expect(missingNsMove.ok).toBe(false);
    if (!missingNsMove.ok) expect(missingNsMove.error.code).toBe('NamespaceNotFound');

    expect(missingSetMove.ok).toBe(false);
    if (!missingSetMove.ok) expect(missingSetMove.error.code).toBe('SetNotFound');
  });

  it('SkillBaseService_PromoteNestedToWorkspaceAndReplaceDisabledCollision_MigratesActiveProvenanceAndReplacesDisabledTarget', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/packages/cli/.agents/skills/helper/SKILL.md': '---\nname: helper\n---\n# Nested\n',
      '/repo/packages/cli/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: { helper: 'custom-org/tools' },
        activeProvenance: {
          helper: { namespace: 'custom-org/tools', contentHash: 'abc' },
        },
        sets: {},
      }),
      '/repo/.agents/skills-disabled/other-org/helper/SKILL.md':
        '---\nname: helper\n---\n# Old Disabled\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const promoteRes = await service.promoteNamespace('custom-org/tools', {
      fromScope: 'nested:packages/cli',
      replace: true,
    });

    // Assert
    expect(promoteRes.ok).toBe(true);
    if (!promoteRes.ok) return;
    expect(promoteRes.value.moved).toHaveLength(1);
    expect(promoteRes.value.moved[0]?.action).toBe('replaced');
    expect(promoteRes.value.moved[0]?.targetScopeLabel).toBe('workspace');
    expect(await fs.exists('/repo/.agents/skills/helper/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/other-org/helper/SKILL.md')).toBe(false);
  });

  it('SkillBaseService_ReplaceCollisionAndBatchSourceConflict_CleansStaleTargetMetadataAndBlocksAtomically', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Incoming Unassigned TDD\n',
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Old Global TDD\n',
      '/home/dev/.agents/.skill-lock.json': JSON.stringify({
        version: 3,
        skills: { tdd: { source: 'old-author/skills' } },
      }),
      '/home/dev/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: { tdd: 'old-author/skills' },
        activeProvenance: {},
        sets: {},
      }),
      '/home/dev/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'old-author/skills/tdd': {
            summary: 'Stale old explanation.',
            whenToUse: ['Old'],
            howItWorks: ['Old'],
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Testing',
            platformLimits: [],
            differences: [],
            examples: [],
            contentHash: 'old-hash',
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
        namespaces: {},
      }),
      // Batch conflict setup in namespace mattpocock/skills
      '/repo/.agents/skills/clean-one/SKILL.md': '---\nname: clean-one\n---\n',
      '/repo/.agents/skills/dup-one/SKILL.md': '---\nname: dup-one\n---\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup-one/SKILL.md':
        '---\nname: dup-one\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: {
          'clean-one': { source: 'mattpocock/skills' },
          'dup-one': { source: 'mattpocock/skills' },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const replaceRes = await service.promoteSkill('tdd', { fromScope: 'workspace', replace: true });
    const batchConflictRes = await service.promoteNamespace('mattpocock/skills', {
      fromScope: 'workspace',
    });

    // Assert: stale target manifest override, lockfile entry, and explanation are all pruned
    expect(replaceRes.ok).toBe(true);
    const globalManifest = JSON.parse(await fs.readFile('/home/dev/.agents/skillbase.json')) as {
      namespaces: Record<string, string>;
    };
    expect(globalManifest.namespaces.tdd).toBeUndefined();
    const globalLock = JSON.parse(await fs.readFile('/home/dev/.agents/.skill-lock.json')) as {
      skills: Record<string, unknown>;
    };
    expect(globalLock.skills.tdd).toBeUndefined();
    const globalExp = JSON.parse(
      await fs.readFile('/home/dev/.agents/skillbase-explanations.json'),
    ) as { skills: Record<string, unknown> };
    expect(globalExp.skills['old-author/skills/tdd']).toBeUndefined();

    // Assert: batch namespace move fails with SkillConflict BEFORE moving clean-one
    expect(batchConflictRes.ok).toBe(false);
    if (!batchConflictRes.ok) {
      expect(batchConflictRes.error.code).toBe('SkillConflict');
    }
    expect(await fs.exists('/repo/.agents/skills/clean-one/SKILL.md')).toBe(true);
    expect(await fs.exists('/home/dev/.agents/skills/clean-one/SKILL.md')).toBe(false);
  });

  it('SkillMigrationCoordinator_InvalidMoveOptionsNoNarrowerScopeAndSetConflicts_ReturnsStructuredDomainErrors', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          manual: { source: 'acme/kit' },
          auto: { source: 'acme/kit' },
          dup: { source: 'acme/kit' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { brokenSet: ['acme/kit/dup'] },
      }),
      '/repo/.agents/skills/manual/SKILL.md':
        '---\nname: manual\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/auto/SKILL.md': '---\nname: auto\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive\n',
      '/repo/.agents/skills-disabled/acme/kit/dup/SKILL.md': '---\nname: dup\n---\nDisabled\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const moveMissingTo = await service.moveSkill('manual', {});
    const demoteNoNested = await service.demoteSkill('manual', { fromScope: 'workspace' });
    const moveConflictedSet = await service.moveSet('brokenSet', { toScope: 'global' });
    const filteredNsPromote = await service.promoteNamespace('acme/kit', {
      fromScope: 'workspace',
      invocationFilter: 'user-only',
    });

    // Assert
    expect(moveMissingTo.ok).toBe(false);
    if (!moveMissingTo.ok) expect(moveMissingTo.error.code).toBe('InvalidArgument');

    expect(demoteNoNested.ok).toBe(false);
    if (!demoteNoNested.ok) expect(demoteNoNested.error.code).toBe('InvalidTargetScope');

    expect(moveConflictedSet.ok).toBe(false);
    if (!moveConflictedSet.ok) expect(moveConflictedSet.error.code).toBe('SkillConflict');

    expect(filteredNsPromote.ok).toBe(true);
    if (filteredNsPromote.ok) {
      expect(filteredNsPromote.value.moved.map((m) => m.skillName)).toEqual(['manual']);
    }
    expect(await fs.exists('/home/dev/.agents/skills/manual/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/auto/SKILL.md')).toBe(true);
  });
});
