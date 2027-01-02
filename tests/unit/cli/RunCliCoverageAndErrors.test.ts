import { describe, expect, it, vi } from 'vitest';
import {
  err,
  ok,
  type DeleteBatchResult,
  type MoveBatchResult,
  type ResolveBatchResult,
  type ResolveOutcome,
  type SkillBaseService,
  type Skill,
  type ToggleBatchResult,
} from '@skillbase/core';
import { runCli, type CliIo } from '../../../packages/cli/src/commands/runCli.js';

function createBufferIo(): { io: CliIo; out: string[]; errOut: string[] } {
  const out: string[] = [];
  const errOut: string[] = [];
  return {
    io: {
      stdout: (text) => out.push(text),
      stderr: (text) => errOut.push(text),
    },
    out,
    errOut,
  };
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
    description: 'Test skill',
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

function fail(code: string, message: string) {
  return err({ code, message } as Parameters<typeof err>[0]);
}

function makeMockService(
  overrides: Partial<Record<keyof SkillBaseService, unknown>> = {},
): SkillBaseService {
  return overrides as unknown as SkillBaseService;
}

describe('runCli granular formatting, interactive prompts, and error handling', () => {
  it('runCli_DefaultIoHelpAndInvalidFlag_WritesToProcessStreams', async () => {
    // Arrange
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    try {
      // Act
      const helpCode = await runCli(['--help'], { service: makeMockService() });
      const errCode = await runCli(['list', '--unknown-flag'], { service: makeMockService() });

      // Assert
      expect(helpCode).toBe(0);
      expect(errCode).toBe(1);
      expect(stdoutSpy).toHaveBeenCalled();
      expect(stderrSpy).toHaveBeenCalled();
    } finally {
      stdoutSpy.mockRestore();
      stderrSpy.mockRestore();
    }
  });

  it('runCli_ListWithShadowedSkillAndError_FormatsShadowedSuffixAndPropagatesErrors', async () => {
    // Arrange
    const { io, out, errOut } = createBufferIo();
    const shadowed = makeSkill({
      name: 'tdd',
      scopeLabel: 'global',
      shadowedBy: {
        shadowedByScopeId: 'workspace:/repo/.agents/skills',
        shadowedByScopeKind: 'workspace',
        shadowedByScopeLabel: 'workspace',
      },
    });
    const service = makeMockService({
      discoverSkills: vi
        .fn()
        .mockResolvedValueOnce(ok([shadowed]))
        .mockResolvedValueOnce(fail('ScopeNotFound', 'Missing scope')),
    });

    // Act
    const okCode = await runCli(['list'], { service, io });
    const failCode = await runCli(['list'], { service, io });

    // Assert
    expect(okCode).toBe(0);
    expect(out.join('')).toContain('shadowed by workspace');
    expect(failCode).toBe(1);
    expect(errOut.join('')).toContain('Error [ScopeNotFound]: Missing scope');
  });

  it('runCli_EnableBatchInteractiveChooseConflictAndWarnings_PassesPerSkillDecisionsAndPrintsWarnings', async () => {
    // Arrange
    const { io, out, errOut } = createBufferIo();
    const peerA = makeSkill({ name: 'tdd', namespace: 'author-a', qualifiedId: 'author-a/tdd' });
    const peerB = makeSkill({
      name: 'tdd',
      namespace: 'author-b',
      qualifiedId: 'author-b/tdd',
      physicalState: 'disabled',
      status: 'disabled',
    });
    const batch: ToggleBatchResult = {
      succeeded: [
        {
          skillName: 'tdd',
          qualifiedId: 'author-b/tdd',
          scopeId: peerB.scopeId,
          action: 'enabled',
          swappedFrom: 'author-a/tdd',
        },
      ],
      skipped: [],
      conflicts: [],
      warnings: ['Swapped out author-a/tdd'],
    };
    const enableNamespace = vi
      .fn()
      .mockResolvedValueOnce(ok(batch))
      .mockResolvedValueOnce(fail('NamespaceNotFound', 'No such ns'));
    const enableSet = vi.fn().mockResolvedValue(fail('SetNotFound', 'Missing set'));
    const chooseConflict = vi.fn().mockResolvedValue('author-b/tdd');
    const service = makeMockService({
      discoverSkills: vi.fn().mockResolvedValue(ok([peerA, peerB])),
      enableNamespace,
      enableSet,
    });

    // Act
    const okCode = await runCli(['enable', 'author-b/*'], {
      service,
      io,
      isTTY: true,
      chooseConflict,
    });
    const nsErrCode = await runCli(['enable', 'missing/*'], { service, io });
    const setErrCode = await runCli(['enable', '--set', 'missing'], { service, io });

    // Assert
    expect(okCode).toBe(0);
    expect(chooseConflict).toHaveBeenCalledTimes(1);
    expect(enableNamespace).toHaveBeenNthCalledWith(
      1,
      'author-b',
      expect.objectContaining({
        conflictStrategy: 'per-skill-decisions',
        conflictDecisions: { [`${peerA.scopeId}\0tdd`]: 'author-b/tdd' },
      }),
    );
    expect(out.join('')).toContain('[warning] Swapped out author-a/tdd');
    expect(nsErrCode).toBe(1);
    expect(setErrCode).toBe(1);
    expect(errOut.join('')).toContain('Error [NamespaceNotFound]: No such ns');
    expect(errOut.join('')).toContain('Error [SetNotFound]: Missing set');
  });

  it('runCli_DeleteInteractiveConfirmAbortEmptyAndMetadataNotes_HandlesAllBranches', async () => {
    // Arrange
    const { io, out, errOut } = createBufferIo();
    const emptyBatch: DeleteBatchResult = {
      dryRun: true,
      deleted: [],
      pathsRemoved: [],
      manifestUpdated: false,
      lockfileUpdated: false,
      warnings: [],
    };
    const richPreview: DeleteBatchResult = {
      dryRun: true,
      deleted: [
        {
          skillName: 'tdd',
          qualifiedId: 'author-a/tdd',
          scopeId: 'global',
          scopeLabel: 'global',
          status: 'conflict',
          isSymlink: true,
          paths: ['/home/.agents/skills/tdd'],
        },
      ],
      pathsRemoved: ['/home/.agents/skills/tdd'],
      manifestUpdated: false,
      lockfileUpdated: false,
      warnings: ['Pruned stale lockfile entry'],
    };
    const deleteSkill = vi
      .fn()
      .mockResolvedValueOnce(ok(emptyBatch))
      .mockResolvedValueOnce(ok(richPreview))
      .mockResolvedValueOnce(ok(richPreview))
      .mockResolvedValueOnce(fail('IoError', 'Disk full'));
    const deleteScopeSkills = vi
      .fn()
      .mockResolvedValueOnce(ok(richPreview))
      .mockResolvedValueOnce(ok({ ...richPreview, dryRun: false }));
    const confirm = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true);
    const service = makeMockService({ deleteSkill, deleteScopeSkills });

    // Act
    const emptyCode = await runCli(['delete', 'tdd'], { service, io });
    const abortCode = await runCli(['delete', 'tdd'], { service, io, isTTY: true, confirm });
    const failFinalCode = await runCli(['delete', 'tdd'], { service, io, isTTY: true, confirm });
    const scopeConfirmCode = await runCli(['delete', '--scope', 'global', '--all'], {
      service,
      io,
      isTTY: true,
      confirm,
    });
    const usageCode = await runCli(['delete'], { service, io });

    // Assert
    expect(emptyCode).toBe(0);
    expect(out.join('')).toContain('No matching skills to delete.');
    expect(abortCode).toBe(0);
    expect(out.join('')).toContain('conflicted copy: removes only this copy');
    expect(out.join('')).toContain('symlink only; target kept');
    expect(out.join('')).toContain('[warning] Pruned stale lockfile entry');
    expect(out.join('')).toContain('Aborted.');
    expect(failFinalCode).toBe(1);
    expect(errOut.join('')).toContain('Error [IoError]: Disk full');
    expect(scopeConfirmCode).toBe(0);
    expect(confirm).toHaveBeenLastCalledWith(
      expect.stringContaining('WARNING: This will permanently delete'),
    );
    expect(usageCode).toBe(1);
    expect(errOut.join('')).toContain('Usage: skillbase delete');
  });

  it('runCli_ResolveBulkAndSingleInteractiveNonTtyAndWarnings_CoversAllBranches', async () => {
    // Arrange
    const { io, out, errOut } = createBufferIo();
    const emptyResolve: ResolveBatchResult = {
      dryRun: true,
      resolved: [],
      skipped: [],
      warnings: [],
    };
    const bulkOutcome: ResolveOutcome = {
      skillName: 'tdd',
      scopeId: 'global',
      scopeLabel: 'global',
      action: 'resolved',
      keptQualifiedId: 'author-a/tdd',
      keptPath: '/home/.agents/skills/tdd',
      removedPaths: ['/home/.agents/skills-disabled/author-a/tdd'],
      reason: 'Kept newer timestamp',
      warnings: ['Lockfile unchanged'],
    };
    const bulkBatch: ResolveBatchResult = {
      dryRun: true,
      resolved: [bulkOutcome],
      skipped: [],
      warnings: ['Check sibling scope'],
    };
    const resolveNamespaceConflicts = vi
      .fn()
      .mockResolvedValueOnce(ok(emptyResolve))
      .mockResolvedValueOnce(ok(bulkBatch))
      .mockResolvedValueOnce(ok(bulkBatch))
      .mockResolvedValueOnce(ok(bulkBatch))
      .mockResolvedValueOnce(fail('IoError', 'Bulk write failed'))
      .mockResolvedValueOnce(fail('ScopeNotFound', 'No scope'));
    const resolveConflict = vi
      .fn()
      .mockResolvedValueOnce(ok({ ...bulkOutcome, removedPaths: [] }))
      .mockResolvedValueOnce(ok(bulkOutcome))
      .mockResolvedValueOnce(ok(bulkOutcome))
      .mockResolvedValueOnce(ok(bulkOutcome))
      .mockResolvedValueOnce(ok({ ...bulkOutcome, dryRun: false }))
      .mockResolvedValueOnce(ok(bulkOutcome))
      .mockResolvedValueOnce(fail('IoError', 'Single write failed'));
    const confirm = vi
      .fn()
      .mockResolvedValueOnce(false) // bulk abort
      .mockResolvedValueOnce(true) // bulk final error
      .mockResolvedValueOnce(false) // single abort
      .mockResolvedValueOnce(true) // single success
      .mockResolvedValueOnce(true); // single final error
    const service = makeMockService({ resolveNamespaceConflicts, resolveConflict });

    // Act
    const emptyBulkCode = await runCli(['resolve', 'author-a/*', '--keep', 'newer'], {
      service,
      io,
    });
    const nonTtyBulkCode = await runCli(['resolve', 'author-a/*', '--keep', 'newer'], {
      service,
      io,
    });
    const abortBulkCode = await runCli(['resolve', 'author-a/*', '--keep', 'newer'], {
      service,
      io,
      isTTY: true,
      confirm,
    });
    const failBulkFinalCode = await runCli(['resolve', 'author-a/*', '--keep', 'newer'], {
      service,
      io,
      isTTY: true,
      confirm,
    });
    const previewErrBulkCode = await runCli(['resolve', 'author-a/*', '--keep', 'newer'], {
      service,
      io,
    });
    const noOpSingleCode = await runCli(['resolve', 'tdd', '--keep', 'active'], { service, io });
    const nonTtySingleCode = await runCli(['resolve', 'tdd', '--keep', 'active'], { service, io });
    const abortSingleCode = await runCli(['resolve', 'tdd', '--keep', 'active'], {
      service,
      io,
      isTTY: true,
      confirm,
    });
    const okSingleCode = await runCli(['resolve', 'tdd', '--keep', 'active'], {
      service,
      io,
      isTTY: true,
      confirm,
    });
    const failSingleFinalCode = await runCli(['resolve', 'tdd', '--keep', 'active'], {
      service,
      io,
      isTTY: true,
      confirm,
    });

    // Assert
    expect(emptyBulkCode).toBe(0);
    expect(out.join('')).toContain('No matching conflicts to resolve.');
    expect(nonTtyBulkCode).toBe(1);
    expect(errOut.join('')).toContain('Refusing to bulk-resolve without --yes');
    expect(abortBulkCode).toBe(0);
    expect(out.join('')).toContain('[warning] Check sibling scope');
    expect(failBulkFinalCode).toBe(1);
    expect(errOut.join('')).toContain('Error [IoError]: Bulk write failed');
    expect(previewErrBulkCode).toBe(1);
    expect(noOpSingleCode).toBe(0);
    expect(out.join('')).toContain('[warning] Kept newer timestamp');
    expect(nonTtySingleCode).toBe(1);
    expect(errOut.join('')).toContain('Refusing to permanently remove 1 conflicting copy(ies)');
    expect(abortSingleCode).toBe(0);
    expect(okSingleCode).toBe(0);
    expect(out.join('')).toContain('[warning] Lockfile unchanged');
    expect(failSingleFinalCode).toBe(1);
    expect(errOut.join('')).toContain('Error [IoError]: Single write failed');
  });

  it('runCli_NamespaceSetScopeGitignoreErrorsAndEmptyLists_ReturnsExpectedCodesAndMessages', async () => {
    // Arrange
    const { io, out, errOut } = createBufferIo();
    const service = makeMockService({
      setNamespace: vi.fn().mockResolvedValue(fail('SkillNotFound', 'No skill')),
      clearNamespace: vi.fn().mockResolvedValue(fail('SkillNotFound', 'No skill')),
      listSets: vi
        .fn()
        .mockResolvedValueOnce(ok([]))
        .mockResolvedValueOnce(fail('IoError', 'Sets read failed')),
      createSet: vi.fn().mockResolvedValue(fail('InvalidArgument', 'Bad set')),
      addToSet: vi.fn().mockResolvedValue(fail('SetNotFound', 'No set')),
      deleteSet: vi.fn().mockResolvedValue(fail('SetNotFound', 'No set')),
      listScopes: vi.fn().mockResolvedValue(fail('IoError', 'Scopes failed')),
      addCustomScope: vi.fn().mockResolvedValue(fail('InvalidArgument', 'Bad path')),
      removeCustomScope: vi.fn().mockResolvedValue(fail('ScopeNotFound', 'No custom scope')),
      applyGitIgnore: vi.fn().mockResolvedValue(fail('ScopeNotFound', 'No git repo')),
    });

    // Act & Assert
    expect(await runCli(['namespace', 'set', 'x', 'ns'], { service, io })).toBe(1);
    expect(await runCli(['namespace', 'clear', 'x'], { service, io })).toBe(1);
    expect(await runCli(['namespace', 'unknown'], { service, io })).toBe(1);
    expect(await runCli(['set', 'list'], { service, io })).toBe(0);
    expect(out.join('')).toContain('No skill sets defined.');
    expect(await runCli(['set', 'list'], { service, io })).toBe(1);
    expect(await runCli(['set', 'create'], { service, io })).toBe(1);
    expect(await runCli(['set', 'create', 'bad'], { service, io })).toBe(1);
    expect(await runCli(['set', 'add', 's', 'a'], { service, io })).toBe(1);
    expect(await runCli(['set', 'delete'], { service, io })).toBe(1);
    expect(await runCli(['set', 'delete', 's'], { service, io })).toBe(1);
    expect(await runCli(['set', 'unknown'], { service, io })).toBe(1);
    expect(await runCli(['scope', 'list'], { service, io })).toBe(1);
    expect(await runCli(['scope', 'add', 'team', '/p'], { service, io })).toBe(1);
    expect(await runCli(['scope', 'remove', 'team'], { service, io })).toBe(1);
    expect(await runCli(['scope', 'unknown'], { service, io })).toBe(1);
    expect(await runCli(['gitignore'], { service, io })).toBe(1);
    expect(errOut.join('')).toContain('Usage: skillbase namespace <set|clear>');
    expect(errOut.join('')).toContain('Usage: skillbase set <create|add|remove|delete|list>');
    expect(errOut.join('')).toContain('Usage: skillbase scope <list|add|remove>');
  });

  it('runCli_SetupSkillExplainGraphAndMoveEdgePaths_FormatsSummariesAndErrors', async () => {
    // Arrange
    const { io, out, errOut } = createBufferIo();
    const moveBatch: MoveBatchResult = {
      dryRun: false,
      moved: [],
      skipped: [
        {
          skillName: 'tdd',
          qualifiedId: 'author-a/tdd',
          sourceScopeId: 'global',
          sourceScopeLabel: 'global',
          targetScopeId: 'global',
          targetScopeLabel: 'global',
          targetPath: '/home/.agents/skills/tdd',
          sourcePath: '/home/.agents/skills/tdd',
          physicalState: 'active',
          isSymlink: false,
          action: 'skipped',
          reason: 'Already in target scope',
        },
      ],
      blocked: [],
      manifestUpdated: false,
      lockfileUpdated: false,
      explanationsUpdated: false,
      graphsUpdated: false,
      warnings: ['Shadowed copy exists'],
    };
    const service = makeMockService({
      installAllCompanionSkills: vi.fn().mockResolvedValue([
        {
          action: 'updated',
          status: {
            name: 'skillbase-setup',
            bundledVersion: '3.0.0',
            installPath: '/home/.agents/skills/skillbase-setup/SKILL.md',
            installed: true,
            upToDate: true,
          },
        },
      ]),
      getGraphStatus: vi
        .fn()
        .mockResolvedValueOnce(ok([]))
        .mockResolvedValueOnce(fail('ScopeNotFound', 'No scope')),
      validateGraphs: vi
        .fn()
        .mockResolvedValueOnce(
          ok([
            {
              scopeId: 'global',
              scopeLabel: 'global',
              graphsPath: '/home/.agents/skillbase-graphs.json',
              exists: false,
              valid: true,
              formatted: false,
              errors: [],
            },
            {
              scopeId: 'workspace',
              scopeLabel: 'workspace',
              graphsPath: '/repo/.agents/skillbase-graphs.json',
              exists: true,
              valid: false,
              formatted: false,
              errors: ['Missing journeys'],
            },
          ]),
        )
        .mockResolvedValueOnce(fail('IoError', 'Validate graph err')),
      getExplanationStatus: vi
        .fn()
        .mockResolvedValueOnce(ok([]))
        .mockResolvedValueOnce(fail('ScopeNotFound', 'No explain scope')),
      validateExplanations: vi
        .fn()
        .mockResolvedValueOnce(
          ok([
            {
              scopeId: 'global',
              scopeLabel: 'global',
              explanationsPath: '/home/.agents/skillbase-explanations.json',
              exists: false,
              valid: true,
              formatted: false,
              errors: [],
            },
            {
              scopeId: 'workspace',
              scopeLabel: 'workspace',
              explanationsPath: '/repo/.agents/skillbase-explanations.json',
              exists: true,
              valid: false,
              formatted: false,
              errors: ['Invalid JSON'],
            },
          ]),
        )
        .mockResolvedValueOnce(fail('IoError', 'Validate explain err')),
      promoteSet: vi.fn().mockResolvedValue(ok(moveBatch)),
      demoteSet: vi.fn().mockResolvedValue(ok(moveBatch)),
      promoteNamespace: vi.fn().mockResolvedValue(ok(moveBatch)),
      demoteNamespace: vi.fn().mockResolvedValue(ok(moveBatch)),
    });

    // Act
    const setupJsonCode = await runCli(['setup-skill', '--json'], { service, io });
    const graphEmptyCode = await runCli(['graph', '--status'], { service, io });
    const graphStatusErr = await runCli(['graph', '--status'], { service, io });
    const graphValCode = await runCli(['graph', '--validate'], { service, io });
    const graphValErr = await runCli(['graph', '--validate'], { service, io });
    const explainEmptyCode = await runCli(['explain', '--status'], { service, io });
    const explainStatusErr = await runCli(['explain', '--status'], { service, io });
    const explainValCode = await runCli(['explain', '--validate'], { service, io });
    const explainValErr = await runCli(['explain', '--validate'], { service, io });
    const promoteSetCode = await runCli(['promote', '--set', 'frontend'], { service, io });
    const demoteSetCode = await runCli(['demote', '--set', 'frontend', '--to', 'workspace'], {
      service,
      io,
    });
    const promoteNsCode = await runCli(['promote', 'author-a/*'], { service, io });
    const demoteNsCode = await runCli(['demote', 'author-a/*', '--to', 'workspace'], {
      service,
      io,
    });
    const moveUsageCode = await runCli(['move'], { service, io });

    // Assert
    expect(setupJsonCode).toBe(0);
    expect(out.join('')).toContain('"action": "updated"');
    expect(graphEmptyCode).toBe(0);
    expect(out.join('')).toContain('No namespaced skills discovered.');
    expect(graphStatusErr).toBe(1);
    expect(graphValCode).toBe(1);
    expect(out.join('')).toContain('[missing] global:');
    expect(errOut.join('')).toContain('[invalid] workspace:');
    expect(graphValErr).toBe(1);
    expect(explainEmptyCode).toBe(0);
    expect(out.join('')).toContain('No skills discovered.');
    expect(explainStatusErr).toBe(1);
    expect(explainValCode).toBe(1);
    expect(explainValErr).toBe(1);
    expect(promoteSetCode).toBe(0);
    expect(demoteSetCode).toBe(0);
    expect(promoteNsCode).toBe(0);
    expect(demoteNsCode).toBe(0);
    expect(out.join('')).toContain('[skipped] author-a/tdd: Already in target scope');
    expect(out.join('')).toContain('[warning] Shadowed copy exists');
    expect(moveUsageCode).toBe(1);
    expect(errOut.join('')).toContain('Usage: skillbase move');
  });
});
