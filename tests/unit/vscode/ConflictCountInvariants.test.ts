import { describe, expect, it, vi } from 'vitest';
import { SkillBaseService, type NamespaceGuideResult, type Skill } from '@skillbase/core';
import { buildTuiRows } from '../../../packages/cli/src/tui/tuiModel.js';
import {
  renderNamespaceGuideHtml,
  SkillTreeDataProvider,
  StatusBarController,
  type StatusBarHandle,
} from '@skillbase/vscode';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function makeSkill(overrides: Partial<Skill>): Skill {
  const name = overrides.name ?? 'lint-fix';
  const namespace = overrides.namespace !== undefined ? overrides.namespace : 'alpha';
  const physicalState = overrides.physicalState ?? 'active';
  const status = overrides.status ?? (physicalState === 'active' ? 'enabled' : 'disabled');
  return {
    name,
    qualifiedId: `${namespace ?? 'unassigned'}/${name}`,
    description: `Description for ${name}`,
    status,
    physicalState,
    isConflicted: status === 'conflict',
    conflictKind: overrides.conflictKind ?? null,
    conflictingPeerIds: overrides.conflictingPeerIds ?? [],
    modifiedAtMs: 1_700_000_000_000,
    scopeId: 'workspace:agent-skills:/repo',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    namespace,
    namespaceSource: 'frontmatter',
    userInvocable: true,
    disableModelInvocation: false,
    invocationMode: 'both',
    sets: [],
    activePath: `/repo/.agents/skills/${name}`,
    disabledPath: `/repo/.agents/skills-disabled/${namespace ?? 'unassigned'}/${name}`,
    skillFilePath:
      physicalState === 'active'
        ? `/repo/.agents/skills/${name}/SKILL.md`
        : `/repo/.agents/skills-disabled/${namespace ?? 'unassigned'}/${name}/SKILL.md`,
    isSymlink: false,
    shadowedBy: null,
    contentHash: `hash-${name}-${physicalState}`,
    explanation: null,
    explanationStatus: 'missing',
    ...overrides,
  };
}

function createConflictedNamespaceSkills(): readonly Skill[] {
  return [
    makeSkill({ name: 'plan-work', physicalState: 'active', status: 'enabled' }),
    makeSkill({
      name: 'lint-fix',
      physicalState: 'active',
      status: 'conflict',
      isConflicted: true,
      conflictKind: 'same-namespace',
    }),
    makeSkill({
      name: 'lint-fix',
      physicalState: 'disabled',
      status: 'conflict',
      isConflicted: true,
      conflictKind: 'same-namespace',
    }),
    makeSkill({
      name: 'tdd',
      physicalState: 'active',
      status: 'conflict',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['beta/tdd'],
    }),
  ];
}

describe('Conflict and active count invariants across surfaces (GAP-04)', () => {
  it('buildTuiRows_SameNamespaceAndCrossNamespaceConflicts_CountsUniqueConflicts', () => {
    // Arrange
    const skills = createConflictedNamespaceSkills();

    // Act
    const rows = buildTuiRows(skills, [], 'namespace', '');
    const alphaGroup = rows.find((r) => r.kind === 'group' && r.groupKey === 'alpha');

    // Assert
    expect(alphaGroup?.kind).toBe('group');
    if (alphaGroup?.kind === 'group') {
      expect(alphaGroup.enabledCount).toBe(3);
      expect(alphaGroup.conflictCount).toBe(2);
    }
  });

  it('SkillTreeDataProvider_SameNamespaceAndCrossNamespaceConflicts_CountsUniqueConflictsAndPluralizes', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.writeFile(
      '/repo/.agents/skills/plan-work/SKILL.md',
      '---\nname: plan-work\nauthor: alpha\n---\n',
    );
    await fs.writeFile(
      '/repo/.agents/skills/lint-fix/SKILL.md',
      '---\nname: lint-fix\nauthor: alpha\n---\n',
    );
    await fs.writeFile(
      '/repo/.agents/skills-disabled/alpha/lint-fix/SKILL.md',
      '---\nname: lint-fix\nauthor: alpha\n---\n',
    );
    await fs.writeFile('/repo/.agents/skills/tdd/SKILL.md', '---\nname: tdd\nauthor: alpha\n---\n');
    await fs.writeFile(
      '/repo/.agents/skills-disabled/beta/tdd/SKILL.md',
      '---\nname: tdd\nauthor: beta\n---\n',
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/user' });
    const provider = new SkillTreeDataProvider(service, () => ['/repo']);
    await provider.refresh();

    // Act
    const groups = await provider.getChildren();
    const alphaNode = groups.find((n) => n.kind === 'group' && n.groupKey === 'alpha');
    const item = alphaNode !== undefined ? provider.getTreeItem(alphaNode) : undefined;

    // Assert
    expect(item?.description).toBe('3/4 active • 2 conflicts');
  });

  it('StatusBarController_OneAndMultipleConflicts_UsesCorrectPluralization', () => {
    // Arrange
    const setText = vi.fn();
    const setTooltip = vi.fn();
    const setWarning = vi.fn();
    const handle: StatusBarHandle = {
      setText,
      setTooltip,
      setWarning,
      show: vi.fn(),
      dispose: vi.fn(),
    };
    const controller = new StatusBarController(handle);
    setText.mockClear();
    setTooltip.mockClear();
    const twoConflictSkills = createConflictedNamespaceSkills();
    const oneConflictSkills = twoConflictSkills.slice(0, 3);

    // Act
    controller.update(oneConflictSkills);
    controller.update(twoConflictSkills);

    // Assert
    expect(setText).toHaveBeenNthCalledWith(1, '$(warning) Skills: 2 active (1 conflict)');
    expect(setTooltip).toHaveBeenNthCalledWith(
      1,
      'SkillBase — 2 enabled, 1 disabled, 1 conflict requires resolution.',
    );
    expect(setText).toHaveBeenNthCalledWith(2, '$(warning) Skills: 3 active (2 conflicts)');
    expect(setTooltip).toHaveBeenNthCalledWith(
      2,
      'SkillBase — 3 enabled, 1 disabled, 2 conflicts require resolution.',
    );
  });

  it('renderNamespaceGuideHtml_ActiveConflictedSkills_CountsPhysicalActiveCopies', () => {
    // Arrange
    const skills = createConflictedNamespaceSkills();
    const guideResult: NamespaceGuideResult = {
      namespace: 'alpha',
      guide: null,
      skills,
    };

    // Act
    const html = renderNamespaceGuideHtml({
      guideResult,
      allSkills: skills,
      invocationFilter: 'all',
      nonce: 'test-nonce',
    });

    // Assert
    expect(html).toContain('3/4 active');
  });
});
