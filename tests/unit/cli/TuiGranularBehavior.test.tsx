import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'ink-testing-library';
import {
  err,
  ok,
  type NamespaceGuide,
  type SkillBaseService,
  type Skill,
  type SkillSetSummary,
} from '@skillbase/core';
import { App } from '../../../packages/cli/src/tui/App.js';
import { DetailPane } from '../../../packages/cli/src/tui/DetailPane.js';
import { StatusFooter } from '../../../packages/cli/src/tui/StatusFooter.js';
import { buildTuiRows, type TuiRow } from '../../../packages/cli/src/tui/tuiModel.js';

function fail(code: string, message: string) {
  return err({ code, message } as Parameters<typeof err>[0]);
}

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  const name = overrides.name ?? 'tdd';
  const namespace = overrides.namespace === undefined ? 'author-a' : overrides.namespace;
  return {
    name,
    namespace,
    qualifiedId: namespace !== null ? `${namespace}/${name}` : name,
    namespaceSource: namespace !== null ? 'frontmatter' : 'unassigned',
    scopeId: 'workspace:/repo/.agents/skills',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    contentHash: 'hash-1',
    status: 'enabled',
    physicalState: 'active',
    isConflicted: false,
    conflictKind: null,
    conflictingPeerIds: [],
    modifiedAtMs: 1_700_000_000_000,
    activePath: `/repo/.agents/skills/${name}`,
    disabledPath: '/home/.agents/skills-disabled/author-a/tdd',
    skillFilePath: `/repo/.agents/skills/${name}/SKILL.md`,
    description: 'Test skill description',
    isSymlink: false,
    sets: [],
    shadowedBy: null,
    invocationMode: 'both',
    userInvocable: true,
    disableModelInvocation: false,
    explanationStatus: 'missing',
    explanation: null,
    ...overrides,
  };
}

async function flushUi(ms = 40): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe('TUI granular component and hook unit tests', () => {
  it('DetailPane_NonNamespaceGroupAndNamespaceGuideVariants_RendersExpectedContent', () => {
    // Arrange
    const setGroupRow: TuiRow = {
      kind: 'group',
      id: 'group:set:frontend',
      groupType: 'set',
      groupKey: 'frontend',
      label: 'frontend',
      enabledCount: 1,
      totalCount: 2,
      conflictCount: 0,
    };
    const nsGroupRow: TuiRow = {
      kind: 'group',
      id: 'group:namespace:mattpocock/skills',
      groupType: 'namespace',
      groupKey: 'mattpocock/skills',
      label: 'mattpocock/skills',
      enabledCount: 2,
      totalCount: 2,
      conflictCount: 0,
    };
    const guide: NamespaceGuide = {
      authorDisplayName: 'Matt Pocock',
      aliases: ['mp', 'matt'],
      suggestedWorkflow: ['1. /grill-me', '2. /tdd'],
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    // Act
    const setView = render(<DetailPane row={setGroupRow} namespaceGuides={{}} />);
    const missingGuideView = render(<DetailPane row={nsGroupRow} namespaceGuides={{}} />);
    const fullGuideView = render(
      <DetailPane row={nsGroupRow} namespaceGuides={{ 'mattpocock/skills': guide }} />,
    );

    // Assert
    expect(setView.lastFrame()).toContain('Select an individual skill or switch to Namespace view');
    expect(missingGuideView.lastFrame()).toContain('No namespace guide yet');
    expect(fullGuideView.lastFrame()).toContain('Matt Pocock');
    expect(fullGuideView.lastFrame()).toContain('Aliases: mp, matt');
    expect(fullGuideView.lastFrame()).toContain('Suggested Workflow:');
    expect(fullGuideView.lastFrame()).toContain('1. /grill-me');
    setView.unmount();
    missingGuideView.unmount();
    fullGuideView.unmount();
  });

  it('DetailPane_ConflictedStaleAndModelOnlySkills_RendersConflictStaleAndTriggerHints', () => {
    // Arrange
    const staleModelSkill = makeSkill({
      name: 'reviewer',
      invocationMode: 'model-only',
      isConflicted: true,
      conflictKind: 'same-namespace',
      conflictingPeerIds: [],
      explanationStatus: 'stale',
      explanation: {
        summary: 'Reviews diffs automatically.',
        whenToUse: ['After code edits'],
        howItWorks: ['Reads git diff'],
        taskGroup: 'Quality',
        platformLimits: ['Requires git'],
        differences: [],
        examples: ['auto-triggered'],
        docsRead: [{ path: 'AGENTS.md', purpose: 'Check rules' }],
        docsWritten: [{ path: 'docs/review.md', purpose: 'Write notes' }],
        contentHash: 'abc',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });
    const crossConflictSkill = makeSkill({
      name: 'tdd',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-b/tdd'],
      explanationStatus: 'missing',
      explanation: null,
    });

    // Act
    const staleView = render(
      <DetailPane
        row={{ kind: 'skill', id: 'skill:reviewer', skill: staleModelSkill }}
        namespaceGuides={{}}
      />,
    );
    const crossView = render(
      <DetailPane
        row={{ kind: 'skill', id: 'skill:tdd', skill: crossConflictSkill }}
        namespaceGuides={{}}
      />,
    );

    // Assert
    expect(staleView.lastFrame()).toContain('duplicate copy');
    expect(staleView.lastFrame()).toContain('Stale explanation');
    expect(staleView.lastFrame()).toContain('Agent triggers when: After code edits');
    expect(staleView.lastFrame()).toContain('Limits: Requires git');
    expect(staleView.lastFrame()).toContain('Example: auto-triggered');
    expect(crossView.lastFrame()).toContain('competes with author-b/tdd');
    expect(crossView.lastFrame()).toContain('Frontmatter: Test skill description');
    staleView.unmount();
    crossView.unmount();
  });

  it('StatusFooter_AllPendingPromptModes_RendersExactActionPrompts', () => {
    // Arrange
    const symlinkConflictSkill = makeSkill({
      name: 'linked',
      status: 'conflict',
      isSymlink: true,
    });

    // Act
    const skillDel = render(
      <StatusFooter
        statusMessage={null}
        isError={false}
        isSearching={false}
        pendingDelete={{ kind: 'confirm-skill', skill: symlinkConflictSkill }}
      />,
    );
    const setFilteredDel = render(
      <StatusFooter
        statusMessage={null}
        isError={false}
        isSearching={false}
        pendingDelete={{
          kind: 'confirm-set-skills',
          setName: 'frontend',
          filteredCount: 1,
          totalCount: 3,
          isFilteredSubset: true,
        }}
      />,
    );
    const scopeAllDel = render(
      <StatusFooter
        statusMessage={null}
        isError={false}
        isSearching={false}
        pendingDelete={{
          kind: 'confirm-group',
          groupType: 'scope',
          groupKey: 'global',
          label: 'global',
          filteredCount: 2,
          totalCount: 2,
          isFilteredSubset: false,
        }}
      />,
    );
    const batchEmpty = render(
      <StatusFooter
        statusMessage={null}
        isError={false}
        isSearching={false}
        pendingDelete={null}
        pendingBatchConflicts={{
          groupType: 'namespace',
          groupKey: 'author-a',
          label: 'author-a',
          items: [],
          currentIndex: 0,
          decisions: {},
        }}
      />,
    );
    const resolveNoCandidates = render(
      <StatusFooter
        statusMessage={null}
        isError={false}
        isSearching={false}
        pendingDelete={null}
        pendingResolve={{
          kind: 'skill',
          skill: symlinkConflictSkill,
          candidates: [],
        }}
      />,
    );

    // Assert
    expect(skillDel.lastFrame()).toContain('conflicted copy: removes only this copy');
    expect(skillDel.lastFrame()).toContain('symlink only; target kept');
    expect(setFilteredDel.lastFrame()).toContain('[f] Delete 1 filtered');
    expect(scopeAllDel.lastFrame()).toContain('WARNING: Permanently delete 2 skill(s)');
    expect(batchEmpty.lastFrame()).toContain('Press number to choose copy');
    expect(resolveNoCandidates.lastFrame()).toContain('[n] Keep newer');
    skillDel.unmount();
    setFilteredDel.unmount();
    scopeAllDel.unmount();
    batchEmpty.unmount();
    resolveNoCandidates.unmount();
  });

  it('buildTuiRows_EmptySetWithActiveSearchQuery_DropsEmptySetGroup', () => {
    // Arrange
    const skills = [makeSkill({ name: 'tdd', sets: ['backend'] })];
    const sets: SkillSetSummary[] = [
      {
        name: 'empty-set',
        scopeId: 'workspace',
        scopeLabel: 'workspace',
        skills: [],
        enabledCount: 0,
        disabledCount: 0,
        conflictCount: 0,
        status: 'disabled',
      },
      {
        name: 'backend',
        scopeId: 'workspace',
        scopeLabel: 'workspace',
        skills: ['tdd'],
        enabledCount: 1,
        disabledCount: 0,
        conflictCount: 0,
        status: 'enabled',
      },
    ];

    // Act
    const unfiltered = buildTuiRows(skills, sets, 'set', '', 'all');
    const searched = buildTuiRows(skills, sets, 'set', 'tdd', 'all');

    // Assert
    expect(unfiltered.some((r) => r.kind === 'group' && r.groupKey === 'empty-set')).toBe(true);
    expect(searched.some((r) => r.kind === 'group' && r.groupKey === 'empty-set')).toBe(false);
    expect(searched.some((r) => r.kind === 'group' && r.groupKey === 'backend')).toBe(true);
  });

  it('App_MoveSkillNamespaceSetAndErrorGuards_ExecutesAndReportsOutcomes', async () => {
    // Arrange
    const activeSkill = makeSkill({
      name: 'tdd',
      namespace: 'author-a',
      sets: ['core-set'],
      scopeId: 'workspace:/repo/.agents/skills',
      scopeLabel: 'workspace',
    });
    const conflictedSkill = makeSkill({
      name: 'dup',
      namespace: 'author-a',
      isConflicted: true,
      conflictKind: 'same-namespace',
      scopeId: 'workspace:/repo/.agents/skills',
      scopeLabel: 'workspace',
    });
    const scopes = [
      {
        id: 'workspace:/repo/.agents/skills',
        kind: 'workspace',
        label: 'workspace',
        activeDir: '/repo/.agents/skills',
        disabledDir: '/repo/.agents/skills-disabled',
        containerDir: '/repo/.agents',
      },
      {
        id: 'global:/home/.agents/skills',
        kind: 'global',
        label: 'global',
        activeDir: '/home/.agents/skills',
        disabledDir: '/home/.agents/skills-disabled',
        containerDir: '/home/.agents',
      },
    ];
    const moveSkill = vi.fn().mockResolvedValue(
      ok({
        dryRun: false,
        moved: [{ skillName: 'tdd', qualifiedId: 'author-a/tdd' }],
        skipped: [],
        blocked: [],
        warnings: ['Updated lockfile'],
      }),
    );
    const moveNamespace = vi.fn().mockResolvedValue(fail('IoError', 'Move ns failed'));
    const moveSet = vi.fn().mockResolvedValue(
      ok({
        dryRun: false,
        moved: [],
        skipped: [],
        blocked: [{ skillName: 'tdd', reason: 'Conflict at target' }],
        warnings: [],
      }),
    );
    const listScopes = vi
      .fn()
      .mockResolvedValueOnce(ok(scopes)) // move namespace
      .mockResolvedValueOnce(ok(scopes)) // move conflicted skill (blocked before prompt)
      .mockResolvedValueOnce(ok([scopes[0]])) // move active skill with no other scope
      .mockResolvedValueOnce(ok(scopes)) // move active skill -> confirm 1
      .mockResolvedValueOnce(ok(scopes)) // move set -> confirm 1
      .mockResolvedValueOnce(fail('IoError', 'Scopes load error')); // scope error
    const service = {
      discoverSkills: vi.fn().mockResolvedValue(ok([activeSkill, conflictedSkill])),
      listSets: vi.fn().mockResolvedValue(
        ok([
          {
            name: 'core-set',
            scopeId: 'workspace:/repo/.agents/skills',
            scopeLabel: 'workspace',
            skills: ['tdd'],
            enabledCount: 1,
            status: 'enabled',
          },
        ]),
      ),
      getNamespaceGuides: vi.fn().mockResolvedValue(ok({})),
      listScopes,
      moveSkill,
      moveNamespace,
      moveSet,
    } as unknown as SkillBaseService;

    // Act
    const app = render(<App service={service} />);
    await flushUi();

    // 1. Move namespace group (index 0) -> press 'm', then '1' -> error path
    app.stdin.write('m');
    await flushUi();
    app.stdin.write('1');
    await flushUi();
    expect(app.lastFrame()).toContain('Move ns failed');

    // 2. Move down to conflicted skill 'dup' (alphabetically first under author-a) -> guard message
    app.stdin.write('j');
    await flushUi();
    app.stdin.write('m');
    await flushUi();
    expect(app.lastFrame()).toContain('Resolve conflict on "dup" before moving.');

    // 3. Move down to 'tdd', try 'm' when only 1 scope exists -> guard message
    app.stdin.write('j');
    await flushUi();
    app.stdin.write('m');
    await flushUi();
    expect(app.lastFrame()).toContain('No other target scope available.');

    // 4. Press 'm' again -> 2 scopes -> press '1' -> succeeds with warning
    app.stdin.write('m');
    await flushUi();
    app.stdin.write('1');
    await flushUi();
    expect(moveSkill).toHaveBeenCalledTimes(1);
    expect(app.lastFrame()).toContain('Moved 1 skill(s) to global');
    expect(app.lastFrame()).toContain('Updated lockfile');

    // 5. Switch to Set view ('2'), press 'm' on core-set -> confirm '1' -> blocked count
    app.stdin.write('2');
    await flushUi();
    app.stdin.write('m');
    await flushUi();
    app.stdin.write('1');
    await flushUi();
    expect(moveSet).toHaveBeenCalledTimes(1);
    expect(app.lastFrame()).toContain('1 blocked');

    // 6. Press 'm' when listScopes fails -> error status
    app.stdin.write('m');
    await flushUi();
    expect(app.lastFrame()).toContain('Scopes load error');

    // Assert
    expect(moveNamespace).toHaveBeenCalledTimes(1);
    app.unmount();
  });

  it('App_InitialLoadErrorAndBatchConflictCancelAndScopeDelete_HandlesEdgePaths', async () => {
    // Arrange — initial discoverSkills error
    const failingService = {
      discoverSkills: vi.fn().mockResolvedValue(fail('IoError', 'Cannot read workspace')),
      listSets: vi.fn().mockResolvedValue(ok([])),
      getNamespaceGuides: vi.fn().mockResolvedValue(ok({})),
    } as unknown as SkillBaseService;

    // Act
    const failApp = render(<App service={failingService} />);
    await flushUi();

    // Assert
    expect(failApp.lastFrame()).toContain('Error [IoError]: Cannot read workspace');
    failApp.unmount();

    // Arrange — scope delete + batch conflict cancel + resolve error
    const peerA = makeSkill({
      name: 'tdd',
      namespace: 'author-a',
      physicalState: 'disabled',
      status: 'disabled',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-b/tdd'],
    });
    const peerB = makeSkill({
      name: 'tdd',
      namespace: 'author-b',
      physicalState: 'active',
      status: 'enabled',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-a/tdd'],
    });
    const deleteScopeSkills = vi
      .fn()
      .mockResolvedValue(ok({ dryRun: false, deleted: [{ skillName: 'tdd' }], warnings: [] }));
    const resolveConflict = vi.fn().mockResolvedValue(fail('IoError', 'Resolve failed'));
    const okService = {
      discoverSkills: vi.fn().mockResolvedValue(ok([peerA, peerB])),
      listSets: vi.fn().mockResolvedValue(ok([])),
      getNamespaceGuides: vi.fn().mockResolvedValue(ok({})),
      deleteScopeSkills,
      resolveConflict,
    } as unknown as SkillBaseService;

    const app = render(<App service={okService} />);
    await flushUi();

    // Press Space on author-a (0/1 active, has rival peerB) -> opens batch conflict prompt, then Esc cancels
    app.stdin.write(' ');
    await flushUi();
    expect(app.lastFrame()).toContain('Conflict (1/1) on "tdd"');
    app.stdin.write('\u001b');
    await flushUi();
    expect(app.lastFrame()).toContain('Batch enable cancelled.');

    // Move to skill row, press 'x' -> 'o' (older) -> resolve error path
    app.stdin.write('j');
    await flushUi();
    app.stdin.write('x');
    await flushUi();
    app.stdin.write('o');
    await flushUi();
    expect(resolveConflict).toHaveBeenCalledWith('tdd', 'older', expect.anything());
    expect(app.lastFrame()).toContain('Resolve failed');

    // Switch to Scope view ('3'), press Space (guard), then press 'd' -> 'y' (deleteScopeSkills)
    app.stdin.write('3');
    await flushUi();
    app.stdin.write(' ');
    await flushUi();
    expect(app.lastFrame()).toContain('Select an individual skill to toggle within a scope.');
    app.stdin.write('d');
    await flushUi();
    app.stdin.write('y');
    await flushUi();
    expect(deleteScopeSkills).toHaveBeenCalledTimes(1);
    expect(app.lastFrame()).toContain('Deleted 1 skill(s)');

    app.unmount();
  });

  it('App_ErrorBranchesFilteredDeleteAndMultiItemBatchConflicts_HandlesAllStates', async () => {
    // Arrange
    const s1 = makeSkill({
      name: 'alpha',
      namespace: 'author-a',
      sets: ['mix'],
      invocationMode: 'user-only',
      userInvocable: true,
      disableModelInvocation: true,
      physicalState: 'disabled',
      status: 'disabled',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-b/alpha'],
    });
    const s1Rival = makeSkill({
      name: 'alpha',
      namespace: 'author-b',
      physicalState: 'active',
      status: 'enabled',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-a/alpha'],
    });
    const s2 = makeSkill({
      name: 'beta',
      namespace: 'author-a',
      sets: ['mix'],
      invocationMode: 'both',
      physicalState: 'disabled',
      status: 'disabled',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-b/beta'],
    });
    const s2Rival = makeSkill({
      name: 'beta',
      namespace: 'author-b',
      physicalState: 'active',
      status: 'enabled',
      isConflicted: true,
      conflictKind: 'cross-namespace',
      conflictingPeerIds: ['author-a/beta'],
    });
    const noSetSkill = makeSkill({
      name: 'solo',
      namespace: 'author-c',
      sets: [],
      physicalState: 'active',
      status: 'enabled',
    });
    const enableSkill = vi.fn().mockResolvedValue(fail('IoError', 'Enable failed'));
    const disableNamespace = vi.fn().mockResolvedValue(fail('IoError', 'Disable ns failed'));
    const enableNamespace = vi.fn().mockResolvedValue(fail('IoError', 'Batch enable failed'));
    const deleteSet = vi.fn().mockResolvedValue(fail('IoError', 'Delete set failed'));
    const deleteSkill = vi.fn().mockResolvedValue(fail('IoError', 'Delete skill failed'));
    const deleteSetSkills = vi.fn().mockResolvedValue(fail('IoError', 'Delete set skills failed'));
    const deleteNamespace = vi.fn().mockResolvedValue(fail('IoError', 'Delete ns failed'));
    const resolveNamespaceConflicts = vi
      .fn()
      .mockResolvedValue(fail('IoError', 'Resolve ns failed'));
    const service = {
      discoverSkills: vi.fn().mockResolvedValue(ok([s1, s1Rival, s2, s2Rival, noSetSkill])),
      listSets: vi.fn().mockResolvedValue(
        ok([
          {
            name: 'mix',
            scopeId: s1.scopeId,
            scopeLabel: 'workspace',
            skills: ['alpha', 'beta'],
            enabledCount: 0,
            status: 'disabled',
          },
        ]),
      ),
      getNamespaceGuides: vi.fn().mockResolvedValue(ok({})),
      enableSkill,
      disableNamespace,
      enableNamespace,
      deleteSet,
      deleteSkill,
      deleteSetSkills,
      deleteNamespace,
      resolveNamespaceConflicts,
    } as unknown as SkillBaseService;

    // Act
    const app = render(<App service={service} />);
    await flushUi();

    // Wrap-around up from index 0 -> last row, then down back to index 0
    app.stdin.write('k');
    await flushUi();
    app.stdin.write('j');
    await flushUi();

    // Multi-item batch conflict on author-a (alpha + beta): press Space -> 's' (skip alpha) -> '1' (pick beta) -> triggers enableNamespace error
    app.stdin.write(' ');
    await flushUi();
    expect(app.lastFrame()).toContain('Conflict (1/2) on "alpha"');
    app.stdin.write('s');
    await flushUi();
    expect(app.lastFrame()).toContain('Conflict (2/2) on "beta"');
    app.stdin.write('1');
    await flushUi();
    expect(enableNamespace).toHaveBeenCalledTimes(1);
    expect(app.lastFrame()).toContain('Batch enable failed');

    // Delete namespace error on author-a
    app.stdin.write('d');
    await flushUi();
    app.stdin.write('y');
    await flushUi();
    expect(app.lastFrame()).toContain('Delete ns failed');

    // Move to skill 'alpha', Space -> enableSkill error; 'd' -> 'y' -> deleteSkill error
    app.stdin.write('j');
    await flushUi();
    app.stdin.write(' ');
    await flushUi();
    expect(app.lastFrame()).toContain('Enable failed');
    app.stdin.write('d');
    await flushUi();
    app.stdin.write('y');
    await flushUi();
    expect(app.lastFrame()).toContain('Delete skill failed');

    // Switch to Set view ('2'), filter to user-only ('f'), test set-only error and filtered set-skills delete ('f') error
    app.stdin.write('2');
    await flushUi();
    app.stdin.write('f');
    await flushUi();
    // On 'mix' set (1 filtered of 2 total): 'd' -> 's' (set-only error)
    app.stdin.write('d');
    await flushUi();
    app.stdin.write('s');
    await flushUi();
    expect(app.lastFrame()).toContain('Delete set failed');
    // 'd' -> 'k' (confirm-set-skills filtered subset) -> 'f' (filtered error)
    app.stdin.write('d');
    await flushUi();
    app.stdin.write('k');
    await flushUi();
    app.stdin.write('f');
    await flushUi();
    expect(deleteSetSkills).toHaveBeenCalledWith('mix', { invocationFilter: 'user-only' });
    expect(app.lastFrame()).toContain('Delete set skills failed');

    // Reset filter back to All (3 more 'f' presses) and test '(no set)' delete guard
    app.stdin.write('f');
    await flushUi();
    app.stdin.write('f');
    await flushUi();
    app.stdin.write('f');
    await flushUi();
    // Search for 'solo' then clear with Esc
    app.stdin.write('/');
    await flushUi();
    app.stdin.write('solo');
    await flushUi();
    app.stdin.write('\r');
    await flushUi();
    // Row 0 is '(no set)' group -> press 'd' -> guard message
    app.stdin.write('d');
    await flushUi();
    expect(app.lastFrame()).toContain('Select an individual skill to delete.');
    // Press Esc to clear search query
    app.stdin.write('\u001b');
    await flushUi();

    // Assert
    expect(disableNamespace).not.toHaveBeenCalled();
    app.unmount();
  });
});
