import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

const HOME = '/home/tester';
const WORKSPACE = '/repo';

function createService(fs: InMemoryFileSystem): SkillBaseService {
  return new SkillBaseService({
    fs,
    homeDir: HOME,
    cwd: WORKSPACE,
  });
}

describe('SkillBaseService and coordinator granular unit tests', () => {
  it('SkillBaseService_EnableNamespaceWithPerSkillSkipUnknownAndIntraSetTie_HandlesAllConflictStrategies', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const activeDir = path.join(WORKSPACE, '.agents', 'skills');
    const disabledDir = path.join(WORKSPACE, '.agents', 'skills-disabled');
    await fs.writeFile(
      path.join(activeDir, 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: author-a\n---\n# A',
    );
    await fs.writeFile(
      path.join(disabledDir, 'author-b', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: author-b\n---\n# B',
    );
    const service = createService(fs);
    const scopesRes = await service.listScopes();
    expect(scopesRes.ok).toBe(true);
    const scopeId = scopesRes.ok ? scopesRes.value.find((s) => s.kind === 'workspace')!.id : '';

    // Act 1 — per-skill-decisions with 'skip'
    const skipRes = await service.enableNamespace('author-b', {
      conflictStrategy: 'per-skill-decisions',
      conflictDecisions: { [`${scopeId}\0tdd`]: 'skip' },
    });

    // Act 2 — per-skill-decisions with unknown chosen qualifiedId
    const unknownRes = await service.enableNamespace('author-b', {
      conflictStrategy: 'per-skill-decisions',
      conflictDecisions: { [`${scopeId}\0tdd`]: 'ghost/tdd' },
    });

    // Act 3 — intra-batch tie via Skill Set containing both rival qualifiedIds
    await fs.writeFile(
      path.join(WORKSPACE, '.agents', 'skillbase.json'),
      JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { rivals: ['author-a/tdd', 'author-b/tdd'] },
      }),
    );
    const tieRes = await service.enableSet('rivals');

    // Assert
    expect(skipRes.ok).toBe(true);
    if (skipRes.ok) {
      expect(skipRes.value.skipped[0]?.reason).toBe('Skipped by user conflict choice');
    }
    expect(unknownRes.ok).toBe(true);
    if (unknownRes.ok) {
      expect(unknownRes.value.skipped[0]?.reason).toContain('not found');
    }
    expect(tieRes.ok).toBe(true);
    if (tieRes.ok) {
      expect(tieRes.value.conflicts).toHaveLength(1);
      expect(tieRes.value.conflicts[0]?.reason).toContain('Ambiguous conflict');
      expect(tieRes.value.conflicts[0]?.disabledPeers).toContain('author-a/tdd');
    }
  });

  it('SkillBaseService_SetNamespaceOnSetMember_RewritesSkillSetMemberQualifiedId', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const activeDir = path.join(WORKSPACE, '.agents', 'skills');
    await fs.writeFile(path.join(activeDir, 'helper', 'SKILL.md'), '---\nname: helper\n---\n# H');
    const service = createService(fs);
    await service.createSet('tooling');
    await service.addToSet('tooling', ['helper']);

    // Act
    const setNsRes = await service.setNamespace('helper', 'team-a');
    const setsAfter = await service.listSets();

    // Assert
    expect(setNsRes.ok).toBe(true);
    expect(setsAfter.ok).toBe(true);
    if (setsAfter.ok) {
      expect(setsAfter.value[0]?.skills).toContain('team-a/helper');
    }
  });

  it('SkillMetadataCoordinator_CompanionSkillInNamespacedDisabledDirAndMissingNamespaceGuide_ScansAndReportsErrors', async () => {
    // Arrange — companion skill parked in a namespaced disabled folder (exercises scanDisabledSkillDirectory)
    const fs = new InMemoryFileSystem();
    const parkedPath = path.join(
      HOME,
      '.agents',
      'skills-disabled',
      'custom-ns',
      'skillbase-setup',
      'SKILL.md',
    );
    await fs.writeFile(
      parkedPath,
      '---\nname: skillbase-setup\nmetadata:\n  version: "0.0.1"\n---\n# Old',
    );
    const service = createService(fs);

    // Act
    const statuses = await service.getCompanionSkillStatuses();
    const missingGuide = await service.getNamespaceGuide('does-not-exist');
    const missingGraph = await service.getNamespaceGraph('does-not-exist');

    // Assert
    expect(statuses[0]?.installed).toBe(true);
    expect(statuses[0]?.upToDate).toBe(false);
    expect(statuses[0]?.installPath).toBe(parkedPath);
    expect(missingGuide.ok).toBe(false);
    if (!missingGuide.ok) {
      expect(missingGuide.error.code).toBe('NamespaceNotFound');
    }
    expect(missingGraph.ok).toBe(false);
    if (!missingGraph.ok) {
      expect(missingGraph.error.code).toBe('NamespaceNotFound');
    }
  });

  it('SkillMigrationCoordinator_DirectionRulesNestedAmbiguityAndNamespaceErrors_EnforcesAllConstraints', async () => {
    // Arrange — global + workspace + two nested scopes
    const fs = new InMemoryFileSystem();
    const globalSkills = path.join(HOME, '.agents', 'skills');
    const wsSkills = path.join(WORKSPACE, '.agents', 'skills');
    const nestedA = path.join(WORKSPACE, 'apps', 'a', '.agents', 'skills');
    const nestedB = path.join(WORKSPACE, 'apps', 'b', '.agents', 'skills');
    await fs.writeFile(
      path.join(globalSkills, 'g-skill', 'SKILL.md'),
      '---\nname: g-skill\nauthor: ns1\n---\n# G',
    );
    await fs.writeFile(
      path.join(wsSkills, 'w-skill', 'SKILL.md'),
      '---\nname: w-skill\nauthor: ns1\n---\n# W',
    );
    await fs.writeFile(
      path.join(nestedA, 'n-skill', 'SKILL.md'),
      '---\nname: n-skill\nauthor: ns1\n---\n# N',
    );
    await fs.writeFile(
      path.join(nestedB, 'b-skill', 'SKILL.md'),
      '---\nname: b-skill\nauthor: ns2\n---\n# B',
    );
    const service = createService(fs);

    // Act
    const moveNoTo = await service.moveSkill('w-skill', { fromScope: 'workspace' });
    const promoteGlobal = await service.promoteSkill('g-skill', { fromScope: 'global' });
    const demoteAmbiguous = await service.demoteSkill('w-skill', {
      fromScope: 'workspace',
      includeNested: true,
    });
    const promoteNestedToWs = await service.promoteSkill('n-skill', {
      fromScope: 'apps/a',
      includeNested: true,
      dryRun: true,
    });
    const moveMissingNs = await service.moveNamespace('no-such-ns', { toScope: 'global' });

    // Assert
    expect(moveNoTo.ok).toBe(false);
    if (!moveNoTo.ok) expect(moveNoTo.error.code).toBe('InvalidArgument');

    expect(promoteGlobal.ok).toBe(false);
    if (!promoteGlobal.ok) expect(promoteGlobal.error.code).toBe('InvalidTargetScope');

    expect(demoteAmbiguous.ok).toBe(false);
    if (!demoteAmbiguous.ok) expect(demoteAmbiguous.error.code).toBe('AmbiguousTargetScope');

    expect(promoteNestedToWs.ok).toBe(true);
    if (promoteNestedToWs.ok) {
      expect(promoteNestedToWs.value.moved[0]?.targetScopeLabel).toBe('workspace');
    }

    expect(moveMissingNs.ok).toBe(false);
    if (!moveMissingNs.ok) expect(moveMissingNs.error.code).toBe('NamespaceNotFound');
  });
});
