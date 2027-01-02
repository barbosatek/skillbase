import { describe, expect, it } from 'vitest';
import { SkillBaseService, SkillToggler } from '@skillbase/core';
import type { Skill } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    name: 'plan',
    namespace: 'acme',
    qualifiedId: 'acme/plan',
    scopeId: 'workspace:agent-skills:/repo',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    status: 'disabled',
    physicalState: 'disabled',
    isConflicted: false,
    conflictKind: null,
    conflictingPeerIds: [],
    shadowedBy: null,
    invocationMode: 'both',
    description: 'Plans work',
    activePath: '/repo/.agents/skills/plan',
    disabledPath: '/repo/.agents/skills-disabled/acme/plan',
    isSymlink: false,
    modifiedAtMs: 1000,
    sets: [],
    namespaceSource: 'frontmatter',
    explanation: null,
    contentHash: 'hash-1',
    userInvocable: true,
    disableModelInvocation: false,
    skillFilePath: '/repo/.agents/skills-disabled/acme/plan/SKILL.md',
    explanationStatus: 'missing',
    ...overrides,
  };
}

describe('Core service, toggler, and migration guard invariants', () => {
  it('SkillToggler_EnableAndDisableWithSameNamespaceDuplicate_ReturnsSameNamespaceDuplicate', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/plan/SKILL.md': '---\nname: plan\nauthor: acme\n---\n',
      '/repo/.agents/skills-disabled/acme/plan/SKILL.md': '---\nname: plan\nauthor: acme\n---\n',
      '/repo/.agents/skills-disabled/acme/other/SKILL.md': '---\nname: other\nauthor: acme\n---\n',
    });
    const toggler = new SkillToggler(fs);

    // Act
    const enableDup = await toggler.enableSkill(
      makeSkill({ physicalState: 'disabled' }),
      '/repo/.agents/skills-disabled',
      undefined,
    );
    const disableDup = await toggler.disableSkill(
      makeSkill({ physicalState: 'active', status: 'enabled' }),
    );

    // Assert
    expect(enableDup.ok).toBe(false);
    if (!enableDup.ok) {
      expect(enableDup.error.code).toBe('SameNamespaceDuplicate');
    }
    expect(disableDup.ok).toBe(false);
    if (!disableDup.ok) {
      expect(disableDup.error.code).toBe('SameNamespaceDuplicate');
    }
  });

  it('SkillMigrationCoordinator_MoveConflictedOrMissingTargets_ReturnsDomainErrors', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/plan/SKILL.md': '---\nname: plan\nauthor: acme\n---\n',
      '/repo/.agents/skills-disabled/acme/plan/SKILL.md': '---\nname: plan\nauthor: acme\n---\n',
      '/home/.agents/skills/global-one/SKILL.md': '---\nname: global-one\nauthor: gns\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home', cwd: '/repo' });

    // Act
    const moveConflictedSkill = await service.moveSkill('acme/plan', {
      fromScope: 'workspace',
      toScope: 'global',
    });
    const moveConflictedNs = await service.moveNamespace('acme', {
      fromScope: 'workspace',
      toScope: 'global',
    });
    const moveMissingNs = await service.moveNamespace('no-such-ns', {
      fromScope: 'workspace',
      toScope: 'global',
    });
    const moveMissingSet = await service.moveSet('no-such-set', {
      fromScope: 'workspace',
      toScope: 'global',
    });
    const moveMissingTo = await service.moveSkill('gns/global-one', {
      fromScope: 'global',
    });
    const moveUnknownTo = await service.moveSkill('gns/global-one', {
      fromScope: 'global',
      toScope: 'does-not-exist',
    });
    const invalidPromote = await service.promoteSkill('gns/global-one', {
      fromScope: 'global',
      toScope: 'workspace',
    });

    // Assert
    expect(moveConflictedSkill.ok).toBe(false);
    if (!moveConflictedSkill.ok) {
      expect(moveConflictedSkill.error.code).toBe('SameNamespaceDuplicate');
    }
    expect(moveConflictedNs.ok).toBe(false);
    if (!moveConflictedNs.ok) expect(moveConflictedNs.error.code).toBe('SkillConflict');
    expect(moveMissingNs.ok).toBe(false);
    if (!moveMissingNs.ok) expect(moveMissingNs.error.code).toBe('NamespaceNotFound');
    expect(moveMissingSet.ok).toBe(false);
    if (!moveMissingSet.ok) expect(moveMissingSet.error.code).toBe('SetNotFound');
    expect(moveMissingTo.ok).toBe(false);
    if (!moveMissingTo.ok) expect(moveMissingTo.error.code).toBe('InvalidArgument');
    expect(moveUnknownTo.ok).toBe(false);
    if (!moveUnknownTo.ok) expect(moveUnknownTo.error.code).toBe('ScopeNotFound');
    expect(invalidPromote.ok).toBe(false);
    if (!invalidPromote.ok) expect(invalidPromote.error.code).toBe('InvalidTargetScope');
  });

  it('SkillBaseService_SetScopeConflictAndMetadataErrorPaths_ReturnsTypedDomainErrors', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/clean/SKILL.md': '---\nname: clean\nauthor: acme\n---\n# Clean\n',
      '/home/.agents/skills/g-clean/SKILL.md': '---\nname: g-clean\nauthor: gns\n---\n# Global\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home', cwd: '/repo' });

    // Act
    const emptySet = await service.createSet('   ');
    await service.createSet('alpha');
    const dupSet = await service.createSet('alpha');
    const delMissingSet = await service.deleteSet('missing-set');
    const addMissingSet = await service.addToSet('missing-set', ['acme/clean']);
    const removeMissingSet = await service.removeFromSet('missing-set', ['acme/clean']);
    const enableMissingSet = await service.enableSet('missing-set');
    const disableMissingSet = await service.disableSet('missing-set');
    const removeMissingScope = await service.removeCustomScope('missing-scope');
    const resolveNoConflict = await service.resolveConflict('acme/clean', 'active');
    const resolveMissingSkill = await service.resolveConflict('no-such-skill', 'active');
    const resolveNsNoConflict = await service.resolveNamespaceConflicts('acme', 'active');
    const explainMissing = await service.getSkillExplanation('no-such-skill');
    const guideMissing = await service.getNamespaceGuide('no-such-ns');
    const graphMissing = await service.getNamespaceGraph('no-such-ns');

    // Assert
    expect(emptySet.ok).toBe(false);
    expect(dupSet.ok).toBe(false);
    expect(delMissingSet.ok).toBe(false);
    expect(addMissingSet.ok).toBe(false);
    expect(removeMissingSet.ok).toBe(false);
    expect(enableMissingSet.ok).toBe(false);
    expect(disableMissingSet.ok).toBe(false);
    expect(removeMissingScope.ok).toBe(false);
    expect(resolveNoConflict.ok).toBe(false);
    expect(resolveMissingSkill.ok).toBe(false);
    expect(resolveNsNoConflict.ok).toBe(true);
    if (resolveNsNoConflict.ok) {
      expect(resolveNsNoConflict.value.resolved).toHaveLength(0);
    }
    expect(explainMissing.ok).toBe(false);
    expect(guideMissing.ok).toBe(false);
    expect(graphMissing.ok).toBe(false);
  });
});
