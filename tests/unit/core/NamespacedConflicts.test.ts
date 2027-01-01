import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ManifestStore, SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('Namespaced Disabled Directory and Switchable Conflicts (ADR-0011)', () => {
  it('Given namespaced and unassigned active skills, when disabling and re-enabling them, then they move under their namespace folder and empty parent directories are pruned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: Matt TDD\n---\n',
      '/repo/.agents/skills/local-helper/SKILL.md': '---\nname: local-helper\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disTdd = await service.disableSkill('tdd');
    const disLocal = await service.disableSkill('local-helper');
    const afterDisable = await service.discoverSkills();

    // Assert
    expect(disTdd.ok).toBe(true);
    expect(disLocal.ok).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md')).toBe(
      true,
    );
    expect(await fs.exists('/repo/.agents/skills-disabled/unassigned/local-helper/SKILL.md')).toBe(
      true,
    );
    expect(afterDisable.ok).toBe(true);
    if (afterDisable.ok) {
      const tdd = afterDisable.value.find((s) => s.name === 'tdd');
      const local = afterDisable.value.find((s) => s.name === 'local-helper');
      expect(tdd?.namespace).toBe('mattpocock/skills');
      expect(tdd?.physicalState).toBe('disabled');
      expect(tdd?.qualifiedId).toBe('mattpocock/skills/tdd');
      expect(local?.namespace).toBeNull();
      expect(local?.qualifiedId).toBe('unassigned/local-helper');
    }

    // Act: re-enable and confirm empty parent directories are pruned
    const enTdd = await service.enableSkill('mattpocock/skills/tdd');
    expect(enTdd.ok).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock')).toBe(false);
  });

  it('Given two namespaces sharing a skill name, when discovering and swapping copies, then both copies are emitted and hash-guarded active provenance is preserved', async () => {
    // Arrange: Matt's tdd is disabled in skills-disabled/mattpocock/skills/tdd; pstack's tdd is active & in lockfile
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'backnotprop/pstack' },
        },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: Pstack TDD\n---\n# Pstack',
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md':
        '---\nname: tdd\ndescription: Matt TDD\n---\n# Matt',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act 1: discover both competing copies
    const discovered = await service.discoverSkills();

    // Assert 1: both copies appear under their own namespace with conflict flag
    expect(discovered.ok).toBe(true);
    if (discovered.ok) {
      expect(discovered.value).toHaveLength(2);
      const matt = discovered.value.find((s) => s.qualifiedId === 'mattpocock/skills/tdd');
      const pstack = discovered.value.find((s) => s.qualifiedId === 'backnotprop/pstack/tdd');
      expect(matt).toBeDefined();
      expect(pstack).toBeDefined();
      expect(matt?.physicalState).toBe('disabled');
      expect(matt?.status).toBe('conflict');
      expect(matt?.isConflicted).toBe(true);
      expect(matt?.conflictKind).toBe('cross-namespace');
      expect(matt?.conflictingPeerIds).toEqual(['backnotprop/pstack/tdd']);
      expect(matt?.description).toBe('Matt TDD');

      expect(pstack?.physicalState).toBe('active');
      expect(pstack?.status).toBe('conflict');
      expect(pstack?.isConflicted).toBe(true);
      expect(pstack?.conflictingPeerIds).toEqual(['mattpocock/skills/tdd']);
      expect(pstack?.description).toBe('Pstack TDD');
    }

    // Act 2: ambiguous bare enable must be rejected
    const ambiguous = await service.enableSkill('tdd');
    expect(ambiguous.ok).toBe(false);
    if (!ambiguous.ok) {
      expect(ambiguous.error.code).toBe('AmbiguousSkill');
    }

    // Act 3: enable mattpocock/skills/tdd -> auto-disables backnotprop/pstack/tdd
    const swapped = await service.enableSkill('mattpocock/skills/tdd');
    expect(swapped.ok).toBe(true);
    if (swapped.ok) {
      expect(swapped.value.action).toBe('enabled');
      expect(swapped.value.swappedFrom).toBe('backnotprop/pstack/tdd');
    }

    // Assert 3: lockfile untouched, Matt is active with hash-guarded provenance, pstack moved to disabled
    const lockRaw = JSON.parse(await fs.readFile('/repo/skills-lock.json')) as {
      skills: Record<string, { source: string }>;
    };
    expect(lockRaw.skills.tdd?.source).toBe('backnotprop/pstack');
    expect(await fs.exists('/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md')).toBe(
      true,
    );

    const afterSwap = await service.discoverSkills();
    expect(afterSwap.ok).toBe(true);
    if (afterSwap.ok) {
      const matt = afterSwap.value.find((s) => s.qualifiedId === 'mattpocock/skills/tdd');
      const pstack = afterSwap.value.find((s) => s.qualifiedId === 'backnotprop/pstack/tdd');
      expect(matt?.physicalState).toBe('active');
      expect(pstack?.physicalState).toBe('disabled');
      expect(matt?.isConflicted).toBe(true);
      expect(pstack?.isConflicted).toBe(true);
    }

    // Act 4: disable Matt's tdd too -> BOTH copies disabled simultaneously and BOTH still flagged conflicted
    const disMatt = await service.disableSkill('mattpocock/skills/tdd');
    expect(disMatt.ok).toBe(true);
    const bothDisabled = await service.discoverSkills();
    expect(bothDisabled.ok).toBe(true);
    if (bothDisabled.ok) {
      expect(bothDisabled.value.every((s) => s.physicalState === 'disabled')).toBe(true);
      expect(bothDisabled.value.every((s) => s.isConflicted)).toBe(true);
    }

    // Act 5: external installer overwrites skills/tdd with brand-new content -> hash mismatch falls back to lockfile
    await service.enableSkill('mattpocock/skills/tdd');
    fs.setFileSync(
      '/repo/.agents/skills/tdd/SKILL.md',
      '---\nname: tdd\ndescription: Brand New Pstack\n---\n# Reinstalled',
    );
    const afterExternalReinstall = await service.discoverSkills();
    expect(afterExternalReinstall.ok).toBe(true);
    if (afterExternalReinstall.ok) {
      const activeCopy = afterExternalReinstall.value.find((s) => s.physicalState === 'active');
      expect(activeCopy?.namespace).toBe('backnotprop/pstack');
      expect(activeCopy?.conflictKind).toBe('same-namespace');
      expect(path.basename(activeCopy?.skillFilePath ?? '')).toBe('SKILL.md');
    }
  });

  it('Given cross-namespace conflicts, when running batch enable across prefer-target, skip-conflicts, per-skill-decisions, and intra-batch ties, then each conflict strategy behaves cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'backnotprop/pstack' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Pstack',
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Matt',
      '/repo/.agents/skills-disabled/mattpocock/skills/grill-me/SKILL.md':
        '---\nname: grill-me\n---\n# Grill',
      '/repo/.agents/skills-disabled/third/pack/tdd/SKILL.md': '---\nname: tdd\n---\n# Third',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act 1: skip-conflicts disables active rival so 0 copies of tdd are active + enables non-conflicted grill-me
    const skipRes = await service.enableNamespace('mattpocock/skills', {
      conflictStrategy: 'skip-conflicts',
    });
    expect(skipRes.ok).toBe(true);
    if (skipRes.ok) {
      expect(skipRes.value.succeeded.map((o) => o.skillName)).toEqual(['grill-me']);
      expect(skipRes.value.conflicts).toHaveLength(1);
      expect(skipRes.value.conflicts[0]?.disabledPeers).toEqual(['backnotprop/pstack/tdd']);
      expect(skipRes.value.warnings[0]).toContain('tdd');
    }
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md')).toBe(
      true,
    );

    // Act 2: re-enable pstack/tdd, then enable mattpocock/skills with default prefer-target -> swaps Matt in & warns
    await service.enableSkill('backnotprop/pstack/tdd');
    const preferRes = await service.enableNamespace('mattpocock/skills');
    expect(preferRes.ok).toBe(true);
    if (preferRes.ok) {
      expect(preferRes.value.succeeded.map((o) => o.qualifiedId)).toEqual([
        'mattpocock/skills/tdd',
      ]);
      expect(preferRes.value.warnings[0]).toContain('Swapped tdd');
      expect(preferRes.value.warnings[0]).toContain('backnotprop/pstack/tdd');
    }

    // Act 3: per-skill-decisions chooses third/pack/tdd
    const decidedRes = await service.enableNamespace('backnotprop/pstack', {
      conflictStrategy: 'per-skill-decisions',
      conflictDecisions: { tdd: 'third/pack/tdd' },
    });
    expect(decidedRes.ok).toBe(true);
    if (decidedRes.ok) {
      expect(decidedRes.value.succeeded[0]?.qualifiedId).toBe('third/pack/tdd');
      expect(decidedRes.value.succeeded[0]?.swappedFrom).toBe('mattpocock/skills/tdd');
    }

    // Act 4: Skill Set containing two competing copies -> intra-batch tie disables active copy & warns
    await service.createSet('mixed');
    await service.addToSet('mixed', ['mattpocock/skills/tdd', 'backnotprop/pstack/tdd']);
    const tieRes = await service.enableSet('mixed');
    expect(tieRes.ok).toBe(true);
    if (tieRes.ok) {
      expect(tieRes.value.conflicts).toHaveLength(1);
      expect(tieRes.value.conflicts[0]?.disabledPeers).toEqual(['third/pack/tdd']);
    }
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false);
  });

  it('Given same-namespace duplicates with distinct mtimes, when disabling and bulk-resolving by mtime, then blind overwrite is blocked and newer copies are kept', async () => {
    // Arrange: two skills in mattpocock/skills both have same-namespace duplicates with explicit mtimes
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          teach: { source: 'mattpocock/skills' },
        },
      }),
    });
    fs.setFileSync('/repo/.agents/skills/tdd/SKILL.md', '---\nname: tdd\n---\n# Newer TDD', 2000);
    fs.setFileSync(
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md',
      '---\nname: tdd\n---\n# Older TDD',
      1000,
    );
    fs.setFileSync(
      '/repo/.agents/skills/teach/SKILL.md',
      '---\nname: teach\n---\n# Older Teach',
      1000,
    );
    fs.setFileSync(
      '/repo/.agents/skills-disabled/mattpocock/skills/teach/SKILL.md',
      '---\nname: teach\n---\n# Newer Teach',
      3000,
    );

    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act 1: disabling active duplicate blocks without overwriting
    const disErr = await service.disableSkill('mattpocock/skills/tdd', {
      physicalState: 'active',
    });
    expect(disErr.ok).toBe(false);
    if (!disErr.ok) {
      expect(disErr.error.code).toBe('SameNamespaceDuplicate');
    }

    // Act 2: bulk namespace resolve keeping newer removes older copy for both skills
    const bulkRes = await service.resolveNamespaceConflicts('mattpocock/skills', 'newer');
    expect(bulkRes.ok).toBe(true);
    if (bulkRes.ok) {
      expect(bulkRes.value.resolved).toHaveLength(2);
    }

    // Assert: active tdd (2000) kept, disabled teach (3000) kept, conflicts cleared
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md')).toBe(
      false,
    );
    expect(await fs.exists('/repo/.agents/skills/teach/SKILL.md')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/teach/SKILL.md')).toBe(
      true,
    );

    const after = await service.discoverSkills();
    expect(after.ok).toBe(true);
    if (after.ok) {
      expect(after.value.every((s) => !s.isConflicted)).toBe(true);
    }
  });

  it('Given competing copies with qualified explanations, when discovering skills and moving a disabled skill namespace, then dual explanations stay isolated and disabled folders relocate cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'backnotprop/pstack' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Pstack',
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Matt',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const statusBefore = await service.getExplanationStatus();
    expect(statusBefore.ok).toBe(true);
    const mattHash = statusBefore.ok
      ? statusBefore.value.find((e) => e.qualifiedId === 'mattpocock/skills/tdd')!.contentHash
      : '';
    const pstackHash = statusBefore.ok
      ? statusBefore.value.find((e) => e.qualifiedId === 'backnotprop/pstack/tdd')!.contentHash
      : '';

    fs.setFileSync(
      '/repo/.agents/skillbase-explanations.json',
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/tdd': {
            summary: 'Matt vertical TDD',
            whenToUse: ['Feature TDD'],
            howItWorks: ['Red-green-refactor'],
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Testing',
            platformLimits: [],
            differences: [],
            examples: ['/tdd'],
            contentHash: mattHash,
            updatedAt: '2027-01-01T00:00:00.000Z',
          },
          'backnotprop/pstack/tdd': {
            summary: 'Pstack bug-fix TDD',
            whenToUse: ['Bug fixes'],
            howItWorks: ['Cheap local repro'],
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Testing',
            platformLimits: [],
            differences: [],
            examples: ['/tdd fix'],
            contentHash: pstackHash,
            updatedAt: '2027-01-01T00:00:00.000Z',
          },
        },
        namespaces: {},
      }),
    );

    // Act 1: discover verifies both explanations are fresh and independent
    const discovered = await service.discoverSkills();
    expect(discovered.ok).toBe(true);
    if (discovered.ok) {
      const matt = discovered.value.find((s) => s.qualifiedId === 'mattpocock/skills/tdd');
      const pstack = discovered.value.find((s) => s.qualifiedId === 'backnotprop/pstack/tdd');
      expect(matt?.explanation?.summary).toBe('Matt vertical TDD');
      expect(matt?.explanationStatus).toBe('fresh');
      expect(pstack?.explanation?.summary).toBe('Pstack bug-fix TDD');
      expect(pstack?.explanationStatus).toBe('fresh');
    }

    // Act 2: setNamespace on disabled skill moves its disabled directory cleanly
    const moved = await service.setNamespace('mattpocock/skills/tdd', 'custom/team');
    expect(moved.ok).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/custom/team/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock')).toBe(false);
  });

  it('Given swap failure, invalid activeProvenance, and tied mtimes, when swapping, discovering, and resolving, then rollback restores the rival, invalid manifest errors, and tie warning is returned', async () => {
    // Arrange: rival already has a same-namespace disabled copy -> swap blocked with SameNamespaceDuplicate;
    // also test atomic rollback if second rename throws, and invalid activeProvenance manifest rejection.
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\nMatt active\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md':
        '---\nname: tdd\n---\nMatt dup\n',
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md':
        '---\nname: tdd\n---\nPstack\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act 1: swap fails safely because rival's disabled destination already exists
    const blockedSwap = await service.enableSkill('backnotprop/pstack/tdd');
    expect(blockedSwap.ok).toBe(false);
    if (!blockedSwap.ok) {
      expect(blockedSwap.error.code).toBe('SameNamespaceDuplicate');
    }

    // Act 2: remove rival's duplicate, simulate throw on 2nd rename -> atomic rollback restores rival!
    await fs.rm('/repo/.agents/skills-disabled/mattpocock/skills/tdd', {
      recursive: true,
      force: true,
    });
    let renameCalls = 0;
    const origRename = fs.rename.bind(fs);
    fs.rename = async (oldPath: string, newPath: string) => {
      renameCalls += 1;
      if (renameCalls === 2) {
        throw new Error('Simulated rename failure');
      }
      return origRename(oldPath, newPath);
    };
    await expect(service.enableSkill('backnotprop/pstack/tdd')).rejects.toThrow(
      'Simulated rename failure',
    );
    // Rival restored to active!
    expect(await fs.readFile('/repo/.agents/skills/tdd/SKILL.md')).toContain('Matt active');
    expect(await fs.exists('/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md')).toBe(
      true,
    );

    // Act 3: invalid activeProvenance in skillbase.json returns InvalidManifest
    await fs.writeFile(
      '/repo/.agents/skillbase.json',
      JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: { tdd: 'bad' },
        sets: {},
      }),
    );
    const badProv = await service.discoverSkills({ scopeFilter: 'workspace' });
    expect(badProv.ok).toBe(false);
    if (!badProv.ok) {
      expect(badProv.error.code).toBe('InvalidManifest');
    }

    // Act 4: tie mtime warning on resolveConflict + keep older
    await fs.writeFile(
      '/repo/.agents/skillbase.json',
      JSON.stringify({ schemaVersion: 2, namespaces: {}, activeProvenance: {}, sets: {} }),
    );
    fs.setFileSync('/repo/.agents/skills/tdd/SKILL.md', '---\nname: tdd\n---\nA\n', 4000);
    fs.setFileSync(
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md',
      '---\nname: tdd\n---\nB\n',
      4000,
    );
    const tieResolve = await service.resolveConflict('tdd', 'older');
    expect(tieResolve.ok).toBe(true);
    if (tieResolve.ok) {
      expect(tieResolve.value.reason).toContain('equal');
    }
  });

  it('Given two disabled conflicted workspace copies and an active global copy, when discoverSkills runs, then the global active copy is not marked shadowed by disabled workspace copies', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\nGlobal active\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md':
        '---\nname: tdd\n---\nWorkspace Matt disabled\n',
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md':
        '---\nname: tdd\n---\nWorkspace Pstack disabled\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const result = await service.discoverSkills();

    // Assert
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const globalTdd = result.value.find((s) => s.scopeKind === 'global' && s.name === 'tdd');
    expect(globalTdd?.shadowedBy).toBeNull();
  });

  it('Given a same-namespace duplicate and a cross-namespace conflict with explanations, sets, and graphs, when deleting one copy or resolving a conflict, then surviving metadata is kept while removed namespace metadata is pruned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          dup: { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: {
          core: ['mattpocock/skills/dup', 'mattpocock/skills/tdd', 'backnotprop/pstack/tdd'],
        },
      }),
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/dup': {
            summary: 'Keep dup explanation',
            docsRead: [],
            docsWritten: [],
            contentHash: 'h1',
            updatedAt: '2027-01-01T00:00:00Z',
          },
          'backnotprop/pstack/tdd': {
            summary: 'Prune pstack explanation',
            docsRead: [],
            docsWritten: [],
            contentHash: 'h2',
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
        namespaces: {},
      }),
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: null,
            mentalModel: {
              headline: 'M',
              summary: 'M',
              routerSkill: null,
              setupSkill: null,
              principles: [],
            },
            layers: [{ id: 's', label: 'S', band: 'spine', color: '#fff' }],
            nodes: [{ id: 'tdd', layer: 's', order: 0, role: 'Matt TDD' }],
            edges: [],
            journeys: [],
            sourceHash: 'hm',
            updatedAt: '2027-01-01T00:00:00Z',
          },
          'backnotprop/pstack': {
            namespace: 'backnotprop/pstack',
            authorDisplayName: null,
            mentalModel: {
              headline: 'P',
              summary: 'P',
              routerSkill: null,
              setupSkill: null,
              principles: [],
            },
            layers: [{ id: 's', label: 'S', band: 'spine', color: '#fff' }],
            nodes: [{ id: 'tdd', layer: 's', order: 0, role: 'Pstack TDD' }],
            edges: [],
            journeys: [],
            sourceHash: 'hp',
            updatedAt: '2027-01-01T00:00:00Z',
          },
        },
      }),
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive dup\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\nDisabled dup\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\nMatt TDD\n',
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md':
        '---\nname: tdd\n---\nPstack TDD\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act — 1. Delete disabled copy of same-namespace duplicate `dup`
    const delDup = await service.deleteSkill('mattpocock/skills/dup', {
      scopeFilter: 'workspace',
      physicalState: 'disabled',
    });
    // Act — 2. Resolve cross-namespace conflict `tdd` with namespaceFilter keeping mattpocock/skills
    const resolveTdd = await service.resolveConflict('tdd', 'mattpocock/skills', {
      scopeFilter: 'workspace',
      namespaceFilter: 'mattpocock/skills',
    });
    const manifestAfter = JSON.parse(await fs.readFile('/repo/.agents/skillbase.json')) as {
      sets: Record<string, string[]>;
    };
    const explanationsAfter = JSON.parse(
      await fs.readFile('/repo/.agents/skillbase-explanations.json'),
    ) as { skills: Record<string, unknown> };
    const graphsAfter = JSON.parse(await fs.readFile('/repo/.agents/skillbase-graphs.json')) as {
      namespaces: Record<string, { nodes: Array<{ id: string }> }>;
    };

    // Assert
    expect(delDup.ok).toBe(true);
    expect(resolveTdd.ok).toBe(true);
    expect(explanationsAfter.skills['mattpocock/skills/dup']).toBeDefined();
    expect(explanationsAfter.skills['backnotprop/pstack/tdd']).toBeUndefined();
    expect(manifestAfter.sets.core).toEqual(['mattpocock/skills/dup', 'mattpocock/skills/tdd']);
    expect(graphsAfter.namespaces['mattpocock/skills']?.nodes.map((n) => n.id)).toEqual(['tdd']);
    expect(graphsAfter.namespaces['backnotprop/pstack']?.nodes).toEqual([]);
  });

  it('Given a schemaVersion 1 manifest or unqualified set entries, when ManifestStore reads it, then InvalidManifest is returned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/v1.json': JSON.stringify({ schemaVersion: 1, namespaces: {}, sets: {} }),
      '/bare-set.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['tdd'] },
      }),
    });
    const store = new ManifestStore(fs);

    // Act
    const v1Res = await store.readManifest('/v1.json');
    const bareSetRes = await store.readManifest('/bare-set.json');

    // Assert
    expect(v1Res.ok).toBe(false);
    if (!v1Res.ok) expect(v1Res.error.code).toBe('InvalidManifest');
    expect(bareSetRes.ok).toBe(false);
    if (!bareSetRes.ok) expect(bareSetRes.error.code).toBe('InvalidManifest');
  });

  it('Given manual namespace overrides, unassigned assignment, and same-namespace --keep namespace, when mutating namespaces and swapping, then stale overrides clear cleanly and ambiguous keep is rejected', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: { tdd: 'custom/ns' },
        activeProvenance: {},
        sets: { dev: ['custom/ns/tdd'] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\nCustom TDD\n',
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md':
        '---\nname: tdd\n---\nPstack TDD\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md': '---\nname: dup\n---\nDisabled\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act 1: swap in backnotprop/pstack/tdd -> stale manifest.namespaces['tdd'] must NOT hijack it back to custom/ns!
    const swapRes = await service.enableSkill('backnotprop/pstack/tdd');
    const afterSwap = await service.discoverSkills({ scopeFilter: 'workspace' });

    // Act 2: setNamespace active skill to 'unassigned' and clearNamespace rewrites sets
    const setUnassigned = await service.setNamespace('backnotprop/pstack/tdd', 'unassigned');
    const clearNs = await service.clearNamespace('custom/ns/tdd', { physicalState: 'disabled' });
    const manifestAfter = JSON.parse(await fs.readFile('/repo/.agents/skillbase.json')) as {
      sets: Record<string, string[]>;
    };

    // Act 3: --keep <namespace> on same-namespace duplicate returns AmbiguousSkill
    const ambigResolve = await service.resolveConflict('dup', 'unassigned');

    // Assert
    expect(swapRes.ok).toBe(true);
    expect(afterSwap.ok).toBe(true);
    if (afterSwap.ok) {
      const activeTdd = afterSwap.value.find(
        (s) => s.name === 'tdd' && s.physicalState === 'active',
      );
      expect(activeTdd?.qualifiedId).toBe('backnotprop/pstack/tdd');
    }
    expect(setUnassigned.ok).toBe(true);
    if (setUnassigned.ok) {
      expect(setUnassigned.value.namespace).toBeNull();
      expect(setUnassigned.value.qualifiedId).toBe('unassigned/tdd');
    }
    expect(clearNs.ok).toBe(true);
    expect(manifestAfter.sets.dev).toEqual(['unassigned/tdd']);
    expect(ambigResolve.ok).toBe(false);
    if (!ambigResolve.ok) expect(ambigResolve.error.code).toBe('AmbiguousSkill');
  });
});
