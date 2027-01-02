import {
  formatInvocationCompactLabel,
  formatNamespaceGraphMarkdown,
  formatNamespaceGuideMarkdown,
  formatSkillExplanationMarkdown,
  formatSkillGraphMermaid,
  formatSkillModifiedDate,
  INVOCATION_FILTERS,
  isInvocationFilter,
  SkillBaseService,
  UNASSIGNED_NAMESPACE,
  type BatchToggleOptions,
  type CompanionSkillInstallResult,
  type ConflictResolution,
  type DeleteBatchResult,
  type ExplanationStatusEntry,
  type GraphStatusEntry,
  type InvocationFilter,
  type MoveBatchResult,
  type ResolveBatchResult,
  type ResolveOutcome,
  type Skill,
  type SkillSetSummary,
  type ToggleBatchResult,
  type ValidateExplanationsResult,
  type ValidateGraphsResult,
} from '@skillbase/core';

export const CLI_VERSION = '0.1.0';

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

export interface RunCliOptions {
  readonly service?: SkillBaseService;
  readonly io?: CliIo;
  readonly isTTY?: boolean;
  readonly launchTui?: (service: SkillBaseService) => Promise<number>;
  readonly confirm?: (prompt: string) => Promise<boolean>;
  readonly chooseConflict?: (
    skillName: string,
    candidates: readonly Skill[],
  ) => Promise<string | 'skip'>;
}

const HELP_TEXT = `Usage: skillbase [command] [options]
Alias: skb

Commands:
  (no args in TTY)                         Launch interactive TUI
  list                                     List discovered skills across scopes
  enable <skill|namespace/*>               Enable a skill, namespace, or --set
  disable <skill|namespace/*>              Disable a skill, namespace, or --set
  delete|rm <skill|namespace/*>            Permanently delete skills (or --set / --scope --all)
  move <skill|namespace/*> --to <scope>    Move skills, a namespace, or --set to another scope
  promote <skill|namespace/*>              Promote skills to a broader scope (nested -> workspace -> global)
  demote <skill|namespace/*>               Demote skills to a narrower scope (global -> workspace -> nested)
  resolve <skill|namespace/*> --keep <v>   Resolve conflicts (--keep <ns>|newer|older|active|disabled)
  namespace set <skill> <namespace>        Set a manual namespace override
  namespace clear <skill>                  Clear a manual namespace override
  set create|add|remove|delete|list        Manage custom skill sets
  scope list|add|remove                    List or manage custom scopes
  gitignore [--local]                      Ignore disabled directory in .gitignore or .git/info/exclude
  setup-skill                              Install or update bundled skillbase-setup companion skill
  explain <skill|namespace>                Show stored skill explanation or namespace guide
  explain --status                         List fresh, stale, and missing explanations
  explain --validate                       Validate and sort skillbase-explanations.json files
  graph <namespace> [--mermaid]            Show stored namespace skill graph (Markdown or Mermaid)
  graph --status                           List fresh, stale, and missing namespace graphs
  graph --validate                         Validate and sort skillbase-graphs.json files

Options:
  --scope <scope>                          Filter or target a specific scope
  --from <scope>                           Source scope for move, promote, or demote
  --to <scope>                             Target scope for move, promote, or demote
  --replace                                Overwrite existing destination collision on move/promote/demote
  --namespace <namespace>                  Filter or target skills by namespace (or disambiguate)
  --set <name>                             Filter or target skills by skill set
  --invocation <filter>                    Filter by invocation (all|user-only|user-invocable|model-invocable)
  --skip-conflicts                         Disable competing copies on batch enable instead of swapping
  --keep <ns|newer|older|active|disabled>  Conflict resolution strategy
  --local                                  Write gitignore entry to .git/info/exclude
  --status                                 Report freshness status for explain or graph
  --validate                               Validate and format metadata stores for explain or graph
  --mermaid                                Output a Mermaid flowchart for graph <namespace>
  --all                                    Target all skills in --scope for delete
  --dry-run                                Preview deletions/resolutions without modifying disk
  -y, --yes                                Confirm permanent deletion/resolution without prompting
  --json                                   Output machine-readable JSON
  -h, --help                               Show help
  -v, --version                            Show version
`;

const BOOLEAN_FLAGS = new Set([
  '--json',
  '--help',
  '-h',
  '--version',
  '-v',
  '--local',
  '--dry-run',
  '--yes',
  '-y',
  '--all',
  '--status',
  '--validate',
  '--mermaid',
  '--skip-conflicts',
  '--replace',
]);

const VALUE_FLAGS = new Set([
  '--scope',
  '--from',
  '--to',
  '--namespace',
  '--set',
  '--invocation',
  '--keep',
]);

function parseFlags(args: readonly string[]): {
  positionals: string[];
  flags: Record<string, string | boolean>;
  flagError?: string;
} {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i]!;
    if (BOOLEAN_FLAGS.has(token)) {
      flags[token.replace(/^-+/, '')] = true;
    } else if (VALUE_FLAGS.has(token)) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('-')) {
        flags[key] = next;
        i += 1;
      } else {
        return {
          positionals,
          flags,
          flagError: `Option "${token}" requires a value.`,
        };
      }
    } else if (token.startsWith('-') && token.length > 1) {
      return {
        positionals,
        flags,
        flagError: `Unknown option "${token}". Run "skillbase --help" for usage.`,
      };
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function formatStatusBadge(skill: Skill): string {
  if (skill.isConflicted) {
    return skill.physicalState === 'active' ? '[enabled | CONFLICT]' : '[disabled | CONFLICT]';
  }
  return skill.physicalState === 'active' ? '[enabled]' : '[disabled]';
}

function resolveBatchNamespaceTarget(
  target: string | undefined,
  namespaceFilter: string | undefined,
): string | undefined {
  if (target !== undefined && target.endsWith('/*')) {
    return target.slice(0, -2);
  }
  return target === undefined ? namespaceFilter : undefined;
}

function formatSkillList(skills: readonly Skill[]): string {
  if (skills.length === 0) {
    return 'No skills discovered.\n';
  }

  const lines: string[] = [];
  for (const skill of skills) {
    const ns = skill.namespace ?? UNASSIGNED_NAMESPACE;
    const badge = formatStatusBadge(skill);
    const extras: string[] = [formatInvocationCompactLabel(skill.invocationMode)];
    if (skill.sets.length > 0) {
      extras.push(`sets: ${skill.sets.join(', ')}`);
    }
    if (skill.shadowedBy !== null) {
      extras.push(`shadowed by ${skill.shadowedBy.shadowedByScopeLabel}`);
    }
    if (skill.conflictKind === 'same-namespace') {
      const formattedDate = formatSkillModifiedDate(skill.modifiedAtMs);
      if (formattedDate !== null) {
        extras.push(`modified ${formattedDate}`);
      }
    }
    if (skill.conflictingPeerIds.length > 0) {
      extras.push(`conflicts with ${skill.conflictingPeerIds.join(', ')}`);
    }
    const suffix = extras.length > 0 ? ` [${extras.join(' | ')}]` : '';
    lines.push(`${badge} ${ns}/${skill.name} (${skill.scopeLabel})${suffix}`);
  }
  return `${lines.join('\n')}\n`;
}

function formatMoveBatchSummary(batch: MoveBatchResult): string {
  const header = batch.dryRun
    ? `Dry run — would move: ${batch.moved.length}, skipped: ${batch.skipped.length}, blocked: ${batch.blocked.length}.`
    : `Moved: ${batch.moved.length}, skipped: ${batch.skipped.length}, blocked: ${batch.blocked.length}.`;
  const lines: string[] = [header];
  for (const item of batch.moved) {
    lines.push(
      `  [${item.action}] ${item.qualifiedId} (${item.sourceScopeLabel} -> ${item.targetScopeLabel}) ${item.targetPath}`,
    );
  }
  for (const item of batch.skipped) {
    lines.push(`  [skipped] ${item.qualifiedId}: ${item.reason ?? 'skipped'}`);
  }
  for (const item of batch.blocked) {
    lines.push(`  [blocked] ${item.qualifiedId}: ${item.reason ?? 'blocked'}`);
  }
  for (const warning of batch.warnings) {
    lines.push(`  [warning] ${warning}`);
  }
  return `${lines.join('\n')}\n`;
}

function formatBatchSummary(batch: ToggleBatchResult, verb: string): string {
  const lines: string[] = [
    `${verb}: ${batch.succeeded.length} changed, ${batch.skipped.length} skipped, ${batch.conflicts.length} conflicts.`,
  ];
  for (const item of batch.succeeded) {
    const swappedNote = item.swappedFrom !== undefined ? ` (disabled ${item.swappedFrom})` : '';
    lines.push(`  [${item.action}] ${item.skillName}${swappedNote}`);
  }
  const conflictReasons = new Set<string>();
  for (const conflict of batch.conflicts) {
    const reason = conflict.reason ?? 'conflict';
    conflictReasons.add(reason);
    lines.push(`  [CONFLICT] ${conflict.skillName}: ${reason}`);
  }
  for (const warning of batch.warnings) {
    if (!conflictReasons.has(warning)) {
      lines.push(`  [warning] ${warning}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function formatResolveOutcomeLine(outcome: ResolveOutcome, dryRun: boolean): string {
  const prefix = dryRun ? 'Would resolve' : 'Resolved';
  const count = outcome.removedPaths.length;
  return `${prefix} conflict for ${outcome.skillName} (kept ${outcome.keptQualifiedId}; ${dryRun ? 'would remove' : 'removed'} ${count} ${count === 1 ? 'copy' : 'copies'}).`;
}

function formatResolveBatchSummary(batch: ResolveBatchResult, heading: string): string {
  if (batch.resolved.length === 0) {
    return 'No matching conflicts to resolve.\n';
  }
  const lines: string[] = [
    `${heading} (${batch.resolved.length} skill${batch.resolved.length === 1 ? '' : 's'}):`,
  ];
  for (const item of batch.resolved) {
    lines.push(`  - ${formatResolveOutcomeLine(item, batch.dryRun)}`);
    for (const removed of item.removedPaths) {
      lines.push(`      remove: ${removed}`);
    }
  }
  for (const warning of batch.warnings) {
    lines.push(`  [warning] ${warning}`);
  }
  return `${lines.join('\n')}\n`;
}

function formatDeletePreview(batch: DeleteBatchResult, heading: string): string {
  if (batch.deleted.length === 0) {
    return 'No matching skills to delete.\n';
  }
  const lines: string[] = [
    `${heading} (${batch.deleted.length} skill${batch.deleted.length === 1 ? '' : 's'}):`,
  ];
  for (const item of batch.deleted) {
    const notes: string[] = [item.scopeLabel];
    if (item.status === 'conflict') {
      notes.push('conflicted copy: removes only this copy');
    }
    if (item.isSymlink) {
      notes.push('symlink only; target kept');
    }
    lines.push(`  - ${item.skillName} (${notes.join(' | ')})`);
    for (const removedPath of item.paths) {
      lines.push(`      ${removedPath}`);
    }
  }
  for (const warning of batch.warnings) {
    lines.push(`  [warning] ${warning}`);
  }
  return `${lines.join('\n')}\n`;
}

function formatSetList(sets: readonly SkillSetSummary[]): string {
  if (sets.length === 0) {
    return 'No skill sets defined.\n';
  }
  return `${sets
    .map(
      (set) =>
        `[${set.status}] ${set.name} (${set.scopeLabel}) — ${set.enabledCount}/${set.skills.length} enabled`,
    )
    .join('\n')}\n`;
}

function formatExplanationStatusList(entries: readonly ExplanationStatusEntry[]): string {
  if (entries.length === 0) {
    return 'No skills discovered.\n';
  }
  const countsByKey = new Map<string, number>();
  for (const entry of entries) {
    const key = `${entry.scopeId}\0${entry.qualifiedId}`;
    countsByKey.set(key, (countsByKey.get(key) ?? 0) + 1);
  }
  return `${entries
    .map((entry) => {
      const key = `${entry.scopeId}\0${entry.qualifiedId}`;
      const isDuplicate = (countsByKey.get(key) ?? 0) > 1;
      const stateTag = isDuplicate
        ? ` | ${entry.skillFilePath.includes('-disabled') ? 'disabled' : 'active'}`
        : '';
      return `[${entry.status}] ${entry.namespace ?? 'unassigned'}/${entry.skillName} (${entry.scopeLabel}${stateTag})`;
    })
    .join('\n')}\n`;
}

function formatGraphStatusList(entries: readonly GraphStatusEntry[]): string {
  if (entries.length === 0) {
    return 'No namespaced skills discovered.\n';
  }
  return `${entries
    .map(
      (entry) =>
        `[${entry.status}] ${entry.namespace} (${entry.scopeLabel}) — ${entry.skillCount} skill${entry.skillCount === 1 ? '' : 's'}`,
    )
    .join('\n')}\n`;
}

function formatGraphValidationResults(results: readonly ValidateGraphsResult[]): {
  stdout: string;
  stderr: string;
  hasErrors: boolean;
} {
  const outLines: string[] = [];
  const errLines: string[] = [];
  let hasErrors = false;

  for (const item of results) {
    if (!item.exists) {
      outLines.push(`[missing] ${item.scopeLabel}: ${item.graphsPath} (not created yet)`);
    } else if (item.valid) {
      const suffix = item.formatted ? ' (formatted)' : '';
      outLines.push(`[valid] ${item.scopeLabel}: ${item.graphsPath}${suffix}`);
    } else {
      hasErrors = true;
      errLines.push(
        `[invalid] ${item.scopeLabel}: ${item.graphsPath}\n${item.errors.map((e) => `  - ${e}`).join('\n')}`,
      );
    }
  }

  return {
    stdout: outLines.length > 0 ? `${outLines.join('\n')}\n` : '',
    stderr: errLines.length > 0 ? `${errLines.join('\n')}\n` : '',
    hasErrors,
  };
}

function summarizeCompanionActions(
  results: readonly CompanionSkillInstallResult[],
): 'installed' | 'updated' | 'up-to-date' {
  if (results.some((r) => r.action === 'installed')) {
    return 'installed';
  }
  if (results.some((r) => r.action === 'updated')) {
    return 'updated';
  }
  return 'up-to-date';
}

function formatCompanionInstallLine(result: CompanionSkillInstallResult): string {
  if (result.action === 'installed') {
    return `Installed companion skill ${result.status.name} v${result.status.bundledVersion} to ${result.status.installPath}.`;
  }
  if (result.action === 'updated') {
    return `Updated companion skill ${result.status.name} to v${result.status.bundledVersion} at ${result.status.installPath}.`;
  }
  return `Companion skill ${result.status.name} v${result.status.bundledVersion} is already up-to-date at ${result.status.installPath}.`;
}

function formatValidationResults(results: readonly ValidateExplanationsResult[]): {
  stdout: string;
  stderr: string;
  hasErrors: boolean;
} {
  const outLines: string[] = [];
  const errLines: string[] = [];
  let hasErrors = false;

  for (const item of results) {
    if (!item.exists) {
      outLines.push(`[missing] ${item.scopeLabel}: ${item.explanationsPath} (not created yet)`);
    } else if (item.valid) {
      const suffix = item.formatted ? ' (formatted)' : '';
      outLines.push(`[valid] ${item.scopeLabel}: ${item.explanationsPath}${suffix}`);
    } else {
      hasErrors = true;
      errLines.push(
        `[invalid] ${item.scopeLabel}: ${item.explanationsPath}\n${item.errors.map((e) => `  - ${e}`).join('\n')}`,
      );
    }
  }

  return {
    stdout: outLines.length > 0 ? `${outLines.join('\n')}\n` : '',
    stderr: errLines.length > 0 ? `${errLines.join('\n')}\n` : '',
    hasErrors,
  };
}

export async function runCli(
  argv: readonly string[],
  options: RunCliOptions = {},
): Promise<number> {
  const io: CliIo = options.io ?? {
    stdout: (text) => {
      process.stdout.write(text);
    },
    stderr: (text) => {
      process.stderr.write(text);
    },
  };
  const service = options.service ?? new SkillBaseService();

  const { positionals, flags, flagError } = parseFlags(argv);

  if (flagError !== undefined) {
    io.stderr(`Error [InvalidArgument]: ${flagError}\n`);
    return 1;
  }

  if (flags.help === true || flags.h === true) {
    io.stdout(HELP_TEXT);
    return 0;
  }

  if (flags.version === true || flags.v === true) {
    io.stdout(`${CLI_VERSION}\n`);
    return 0;
  }

  const command = positionals[0];
  if (command === undefined) {
    if (options.isTTY === true && options.launchTui !== undefined) {
      return options.launchTui(service);
    }
    io.stdout(HELP_TEXT);
    return 0;
  }

  const asJson = flags.json === true;
  const scopeFilter = typeof flags.scope === 'string' ? flags.scope : undefined;
  const namespaceFilter = typeof flags.namespace === 'string' ? flags.namespace : undefined;
  const setFilter = typeof flags.set === 'string' ? flags.set : undefined;
  let invocationFilter: InvocationFilter | undefined;
  if (flags.invocation !== undefined) {
    if (typeof flags.invocation !== 'string' || !isInvocationFilter(flags.invocation)) {
      io.stderr(
        `Error [InvalidArgument]: Invalid --invocation value "${String(flags.invocation)}". Expected one of: ${INVOCATION_FILTERS.join(', ')}.\n`,
      );
      return 1;
    }
    invocationFilter = flags.invocation;
  }

  const targetOptions = scopeFilter !== undefined ? { scopeFilter } : {};
  const singleTargetOptions = {
    ...targetOptions,
    ...(namespaceFilter !== undefined ? { namespaceFilter } : {}),
  };
  const batchTargetOptions = {
    ...targetOptions,
    ...(invocationFilter !== undefined ? { invocationFilter } : {}),
  };

  if (command === 'list' || command === 'ls') {
    const result = await service.discoverSkills({
      ...batchTargetOptions,
      ...(namespaceFilter !== undefined ? { namespaceFilter } : {}),
      ...(setFilter !== undefined ? { setFilter } : {}),
    });
    if (!result.ok) {
      io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
      return 1;
    }

    if (asJson) {
      io.stdout(`${JSON.stringify({ skills: result.value }, null, 2)}\n`);
    } else {
      io.stdout(formatSkillList(result.value));
    }
    return 0;
  }

  if (command === 'enable' || command === 'disable') {
    const skipConflicts = flags['skip-conflicts'] === true;

    const buildEnableBatchOpts = async (discoverQuery: {
      namespaceFilter?: string;
      setFilter?: string;
    }): Promise<BatchToggleOptions> => {
      if (skipConflicts) {
        return { ...batchTargetOptions, conflictStrategy: 'skip-conflicts' };
      }
      if (options.isTTY === true && !asJson && options.chooseConflict !== undefined) {
        const [allRes, targetedRes] = await Promise.all([
          service.discoverSkills(targetOptions),
          service.discoverSkills({ ...batchTargetOptions, ...discoverQuery }),
        ]);
        if (allRes.ok && targetedRes.ok) {
          const decisions: Record<string, string | 'skip'> = {};
          const prompted = new Set<string>();
          for (const targetSkill of targetedRes.value) {
            const groupKey = `${targetSkill.scopeId}\0${targetSkill.name}`;
            if (prompted.has(groupKey)) {
              continue;
            }
            const peers = allRes.value.filter(
              (s) => s.scopeId === targetSkill.scopeId && s.name === targetSkill.name,
            );
            const uniqueNamespaces = new Set(peers.map((p) => p.qualifiedId));
            if (uniqueNamespaces.size > 1) {
              prompted.add(groupKey);
              decisions[groupKey] = await options.chooseConflict(targetSkill.name, peers);
            }
          }
          if (Object.keys(decisions).length > 0) {
            return {
              ...batchTargetOptions,
              conflictStrategy: 'per-skill-decisions',
              conflictDecisions: decisions,
            };
          }
        }
      }
      return { ...batchTargetOptions, conflictStrategy: 'prefer-target' };
    };

    if (setFilter !== undefined) {
      const setBatch =
        command === 'enable'
          ? await service.enableSet(setFilter, await buildEnableBatchOpts({ setFilter }))
          : await service.disableSet(setFilter, batchTargetOptions);

      if (!setBatch.ok) {
        io.stderr(`Error [${setBatch.error.code}]: ${setBatch.error.message}\n`);
        return 1;
      }

      if (asJson) {
        io.stdout(`${JSON.stringify(setBatch.value, null, 2)}\n`);
      } else {
        io.stdout(formatBatchSummary(setBatch.value, command === 'enable' ? 'Enable' : 'Disable'));
      }
      return setBatch.value.conflicts.length > 0 ? 1 : 0;
    }

    const target = positionals[1];
    const batchNamespace = resolveBatchNamespaceTarget(target, namespaceFilter);

    if (batchNamespace !== undefined) {
      const batchResult =
        command === 'enable'
          ? await service.enableNamespace(
              batchNamespace,
              await buildEnableBatchOpts({ namespaceFilter: batchNamespace }),
            )
          : await service.disableNamespace(batchNamespace, batchTargetOptions);

      if (!batchResult.ok) {
        io.stderr(`Error [${batchResult.error.code}]: ${batchResult.error.message}\n`);
        return 1;
      }

      if (asJson) {
        io.stdout(`${JSON.stringify(batchResult.value, null, 2)}\n`);
      } else {
        io.stdout(
          formatBatchSummary(batchResult.value, command === 'enable' ? 'Enable' : 'Disable'),
        );
      }
      return batchResult.value.conflicts.length > 0 ? 1 : 0;
    }

    if (target === undefined) {
      io.stderr(
        `Usage: skillbase ${command} <skill|namespace/*> [--namespace <ns>] [--set <name>] [--scope <scope>]\n`,
      );
      return 1;
    }

    const singleResult =
      command === 'enable'
        ? await service.enableSkill(target, singleTargetOptions)
        : await service.disableSkill(target, singleTargetOptions);

    if (!singleResult.ok) {
      io.stderr(`Error [${singleResult.error.code}]: ${singleResult.error.message}\n`);
      return 1;
    }

    if (asJson) {
      io.stdout(`${JSON.stringify({ outcome: singleResult.value }, null, 2)}\n`);
    } else if (singleResult.value.action === 'skipped') {
      io.stdout(`Skipped ${singleResult.value.skillName}: ${singleResult.value.reason}.\n`);
    } else if (singleResult.value.swappedFrom !== undefined) {
      io.stdout(
        `Enabled ${singleResult.value.qualifiedId} (disabled ${singleResult.value.swappedFrom}).\n`,
      );
    } else {
      io.stdout(
        `${singleResult.value.action === 'enabled' ? 'Enabled' : 'Disabled'} ${singleResult.value.skillName}.\n`,
      );
    }
    return 0;
  }

  if (command === 'delete' || command === 'rm') {
    const target = positionals[1];
    const dryRun = flags['dry-run'] === true;
    const autoYes = flags.yes === true || flags.y === true;
    const deleteAllInScope = flags.all === true;
    const batchNamespace = resolveBatchNamespaceTarget(target, namespaceFilter);

    const runDelete = async (isDryRun: boolean) => {
      if (setFilter !== undefined) {
        return service.deleteSetSkills(setFilter, { ...batchTargetOptions, dryRun: isDryRun });
      }
      if (batchNamespace !== undefined) {
        return service.deleteNamespace(batchNamespace, { ...batchTargetOptions, dryRun: isDryRun });
      }
      if (deleteAllInScope && scopeFilter !== undefined) {
        return service.deleteScopeSkills(scopeFilter, {
          ...(invocationFilter !== undefined ? { invocationFilter } : {}),
          dryRun: isDryRun,
        });
      }
      if (target !== undefined) {
        return service.deleteSkill(target, { ...singleTargetOptions, dryRun: isDryRun });
      }
      return null;
    };

    const previewResult = await runDelete(true);
    if (previewResult === null) {
      io.stderr(
        'Usage: skillbase delete <skill|namespace/*> [--namespace <ns>] [--set <name>] [--scope <scope> --all] [--invocation <filter>] [--dry-run] [--yes]\n',
      );
      return 1;
    }
    if (!previewResult.ok) {
      io.stderr(`Error [${previewResult.error.code}]: ${previewResult.error.message}\n`);
      return 1;
    }

    if (dryRun || previewResult.value.deleted.length === 0) {
      if (asJson) {
        io.stdout(`${JSON.stringify(previewResult.value, null, 2)}\n`);
      } else {
        io.stdout(formatDeletePreview(previewResult.value, 'Dry run — would permanently delete'));
      }
      return 0;
    }

    if (!autoYes) {
      if (options.isTTY !== true || options.confirm === undefined) {
        io.stderr(
          formatDeletePreview(
            previewResult.value,
            'Refusing to delete without --yes in non-interactive mode',
          ),
        );
        return 1;
      }
      io.stdout(formatDeletePreview(previewResult.value, 'Planned permanent deletion'));
      const scopeWarning =
        deleteAllInScope && scopeFilter !== undefined
          ? `WARNING: This will permanently delete ${previewResult.value.deleted.length} skill(s) from scope "${scopeFilter}". Continue? [y/N] `
          : `Permanently delete ${previewResult.value.deleted.length} skill(s)? [y/N] `;
      const confirmed = await options.confirm(scopeWarning);
      if (!confirmed) {
        io.stdout('Aborted.\n');
        return 0;
      }
    }

    const finalResult = await runDelete(false);
    if (finalResult === null || !finalResult.ok) {
      const error =
        finalResult === null
          ? { code: 'InvalidArgument', message: 'Invalid delete target.' }
          : finalResult.error;
      io.stderr(`Error [${error.code}]: ${error.message}\n`);
      return 1;
    }

    if (asJson) {
      io.stdout(`${JSON.stringify(finalResult.value, null, 2)}\n`);
    } else {
      io.stdout(formatDeletePreview(finalResult.value, 'Deleted'));
    }
    return 0;
  }

  if (command === 'resolve') {
    const target = positionals[1];
    const keepRaw = typeof flags.keep === 'string' ? flags.keep.trim() : '';
    const dryRun = flags['dry-run'] === true;
    const autoYes = flags.yes === true || flags.y === true;
    const bulkNamespace = resolveBatchNamespaceTarget(target, namespaceFilter);

    if (keepRaw.length === 0 || (target === undefined && bulkNamespace === undefined)) {
      io.stderr(
        'Usage: skillbase resolve <skill|namespace/*> --keep <namespace>|newer|older|active|disabled [--dry-run] [--yes] [--scope <scope>]\n',
      );
      return 1;
    }

    const keep: ConflictResolution = keepRaw;

    if (bulkNamespace !== undefined) {
      const preview = await service.resolveNamespaceConflicts(bulkNamespace, keep, {
        ...targetOptions,
        dryRun: true,
      });
      if (!preview.ok) {
        io.stderr(`Error [${preview.error.code}]: ${preview.error.message}\n`);
        return 1;
      }

      if (dryRun || preview.value.resolved.length === 0) {
        if (asJson) {
          io.stdout(`${JSON.stringify(preview.value, null, 2)}\n`);
        } else {
          io.stdout(
            formatResolveBatchSummary(preview.value, 'Dry run — would resolve duplicate conflicts'),
          );
        }
        return 0;
      }

      if (!autoYes) {
        if (options.isTTY !== true || options.confirm === undefined) {
          io.stderr(
            formatResolveBatchSummary(
              preview.value,
              'Refusing to bulk-resolve without --yes in non-interactive mode',
            ),
          );
          return 1;
        }
        io.stdout(formatResolveBatchSummary(preview.value, 'Planned conflict resolution'));
        const confirmed = await options.confirm(
          `Resolve ${preview.value.resolved.length} conflict(s) in "${bulkNamespace}" keeping ${keep}? [y/N] `,
        );
        if (!confirmed) {
          io.stdout('Aborted.\n');
          return 0;
        }
      }

      const finalRes = await service.resolveNamespaceConflicts(bulkNamespace, keep, {
        ...targetOptions,
        dryRun: false,
      });
      if (!finalRes.ok) {
        io.stderr(`Error [${finalRes.error.code}]: ${finalRes.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify(finalRes.value, null, 2)}\n`);
      } else {
        io.stdout(formatResolveBatchSummary(finalRes.value, 'Resolved'));
      }
      return 0;
    }

    const previewResult = await service.resolveConflict(target!, keep, {
      ...singleTargetOptions,
      dryRun: true,
    });
    if (!previewResult.ok) {
      io.stderr(`Error [${previewResult.error.code}]: ${previewResult.error.message}\n`);
      return 1;
    }

    if (dryRun || previewResult.value.removedPaths.length === 0) {
      if (asJson) {
        io.stdout(`${JSON.stringify({ outcome: previewResult.value }, null, 2)}\n`);
      } else {
        io.stdout(`${formatResolveOutcomeLine(previewResult.value, true)}\n`);
        if (previewResult.value.reason !== undefined) {
          io.stdout(`  [warning] ${previewResult.value.reason}\n`);
        }
      }
      return 0;
    }

    if (!autoYes) {
      if (options.isTTY !== true || options.confirm === undefined) {
        io.stderr(
          `Refusing to permanently remove ${previewResult.value.removedPaths.length} conflicting copy(ies) for "${previewResult.value.skillName}" without --yes in non-interactive mode.\n`,
        );
        return 1;
      }
      io.stdout(`${formatResolveOutcomeLine(previewResult.value, true)}\n`);
      for (const removed of previewResult.value.removedPaths) {
        io.stdout(`  remove: ${removed}\n`);
      }
      const confirmed = await options.confirm(
        `Permanently remove ${previewResult.value.removedPaths.length} rival copy(ies) for "${previewResult.value.skillName}" (keep ${previewResult.value.keptQualifiedId})? [y/N] `,
      );
      if (!confirmed) {
        io.stdout('Aborted.\n');
        return 0;
      }
    }

    const result = await service.resolveConflict(target!, keep, {
      ...singleTargetOptions,
      dryRun: false,
    });
    if (!result.ok) {
      io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
      return 1;
    }
    if (asJson) {
      io.stdout(`${JSON.stringify({ outcome: result.value }, null, 2)}\n`);
    } else {
      io.stdout(`${formatResolveOutcomeLine(result.value, false)}\n`);
      if (result.value.reason !== undefined) {
        io.stdout(`  [warning] ${result.value.reason}\n`);
      }
      for (const warning of result.value.warnings ?? []) {
        io.stdout(`  [warning] ${warning}\n`);
      }
    }
    return 0;
  }

  if (command === 'namespace' || command === 'ns') {
    const subcommand = positionals[1];
    const skillName = positionals[2];
    const namespaceValue = positionals[3];

    if (subcommand === 'set') {
      if (skillName === undefined || namespaceValue === undefined) {
        io.stderr('Usage: skillbase namespace set <skill> <namespace> [--scope <scope>]\n');
        return 1;
      }
      const result = await service.setNamespace(skillName, namespaceValue, singleTargetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ skill: result.value }, null, 2)}\n`);
      } else {
        io.stdout(
          `Set namespace for ${result.value.name} to ${result.value.namespace} (${result.value.scopeLabel}).\n`,
        );
      }
      return 0;
    }

    if (subcommand === 'clear') {
      if (skillName === undefined) {
        io.stderr('Usage: skillbase namespace clear <skill> [--scope <scope>]\n');
        return 1;
      }
      const result = await service.clearNamespace(skillName, singleTargetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ skill: result.value }, null, 2)}\n`);
      } else {
        io.stdout(
          `Cleared manual namespace for ${result.value.name} (now: ${result.value.namespace ?? 'unassigned'}).\n`,
        );
      }
      return 0;
    }

    io.stderr('Usage: skillbase namespace <set|clear> ...\n');
    return 1;
  }

  if (command === 'set') {
    const subcommand = positionals[1];
    const setName = positionals[2];

    if (subcommand === 'list' || subcommand === 'ls' || subcommand === undefined) {
      const result = await service.listSets(targetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ sets: result.value }, null, 2)}\n`);
      } else {
        io.stdout(formatSetList(result.value));
      }
      return 0;
    }

    if (subcommand === 'create') {
      if (setName === undefined) {
        io.stderr('Usage: skillbase set create <name> [--scope <scope>]\n');
        return 1;
      }
      const result = await service.createSet(setName, targetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ set: result.value }, null, 2)}\n`);
      } else {
        io.stdout(`Created skill set "${result.value.name}" (${result.value.scopeLabel}).\n`);
      }
      return 0;
    }

    if (subcommand === 'add' || subcommand === 'remove') {
      const skillNames = positionals.slice(3);
      if (setName === undefined || skillNames.length === 0) {
        io.stderr(`Usage: skillbase set ${subcommand} <name> <skill...> [--scope <scope>]\n`);
        return 1;
      }
      const result =
        subcommand === 'add'
          ? await service.addToSet(setName, skillNames, targetOptions)
          : await service.removeFromSet(setName, skillNames, targetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ set: result.value }, null, 2)}\n`);
      } else {
        io.stdout(
          `Updated skill set "${result.value.name}" (${result.value.skills.length} skill${result.value.skills.length === 1 ? '' : 's'}).\n`,
        );
      }
      return 0;
    }

    if (subcommand === 'delete' || subcommand === 'rm') {
      if (setName === undefined) {
        io.stderr('Usage: skillbase set delete <name> [--scope <scope>]\n');
        return 1;
      }
      const result = await service.deleteSet(setName, targetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ deleted: result.value }, null, 2)}\n`);
      } else {
        io.stdout(`Deleted skill set "${result.value.name}".\n`);
      }
      return 0;
    }

    io.stderr('Usage: skillbase set <create|add|remove|delete|list> ...\n');
    return 1;
  }

  if (command === 'scope') {
    const subcommand = positionals[1];
    if (subcommand === 'list' || subcommand === 'ls' || subcommand === undefined) {
      const result = await service.listScopes();
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ scopes: result.value }, null, 2)}\n`);
      } else {
        io.stdout(
          `${result.value.map((s) => `[${s.kind}] ${s.label} -> ${s.activeDir}`).join('\n')}\n`,
        );
      }
      return 0;
    }

    if (subcommand === 'add') {
      const name = positionals[2];
      const dirPath = positionals[3];
      if (name === undefined || dirPath === undefined) {
        io.stderr('Usage: skillbase scope add <name> <path>\n');
        return 1;
      }
      const result = await service.addCustomScope(name, dirPath);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ scope: result.value }, null, 2)}\n`);
      } else {
        io.stdout(`Added custom scope "${result.value.name}" -> ${result.value.path}.\n`);
      }
      return 0;
    }

    if (subcommand === 'remove' || subcommand === 'rm') {
      const name = positionals[2];
      if (name === undefined) {
        io.stderr('Usage: skillbase scope remove <name>\n');
        return 1;
      }
      const result = await service.removeCustomScope(name);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ removed: result.value }, null, 2)}\n`);
      } else {
        io.stdout(`Removed custom scope "${result.value.name}".\n`);
      }
      return 0;
    }

    io.stderr('Usage: skillbase scope <list|add|remove> ...\n');
    return 1;
  }

  if (command === 'gitignore') {
    const mode = flags.local === true ? 'local' : 'gitignore';
    const result = await service.applyGitIgnore(mode, targetOptions);
    if (!result.ok) {
      io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
      return 1;
    }
    if (asJson) {
      io.stdout(`${JSON.stringify(result.value, null, 2)}\n`);
    } else if (result.value.added) {
      io.stdout(`Added "${result.value.pattern}" to ${result.value.targetPath}.\n`);
    } else {
      io.stdout(`"${result.value.pattern}" is already present in ${result.value.targetPath}.\n`);
    }
    return 0;
  }

  if (command === 'setup-skill') {
    const results = await service.installAllCompanionSkills();
    if (asJson) {
      io.stdout(
        `${JSON.stringify(
          {
            action: summarizeCompanionActions(results),
            status: results[0]?.status,
            skills: results,
          },
          null,
          2,
        )}\n`,
      );
    } else {
      const lines = results.map(formatCompanionInstallLine);
      io.stdout(`${lines.join('\n')}\n`);
    }
    return 0;
  }

  if (command === 'graph') {
    if (flags.status === true) {
      const result = await service.getGraphStatus({
        ...batchTargetOptions,
        ...(namespaceFilter !== undefined ? { namespaceFilter } : {}),
        ...(setFilter !== undefined ? { setFilter } : {}),
      });
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ entries: result.value }, null, 2)}\n`);
      } else {
        io.stdout(formatGraphStatusList(result.value));
      }
      return 0;
    }

    if (flags.validate === true) {
      const result = await service.validateGraphs(targetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      const hasErrors = result.value.some((item) => item.exists && !item.valid);
      if (asJson) {
        io.stdout(`${JSON.stringify({ results: result.value }, null, 2)}\n`);
        return hasErrors ? 1 : 0;
      }
      const formatted = formatGraphValidationResults(result.value);
      if (formatted.stdout.length > 0) {
        io.stdout(formatted.stdout);
      }
      if (formatted.stderr.length > 0) {
        io.stderr(formatted.stderr);
      }
      return formatted.hasErrors ? 1 : 0;
    }

    const target = positionals[1];
    if (target === undefined) {
      io.stderr(
        'Usage: skillbase graph <namespace> [--mermaid] | --status | --validate [--scope <scope>] [--json]\n',
      );
      return 1;
    }

    const graphResult = await service.getNamespaceGraph(target, targetOptions);
    if (!graphResult.ok) {
      io.stderr(`Error [${graphResult.error.code}]: ${graphResult.error.message}\n`);
      return 1;
    }

    if (flags.mermaid === true) {
      if (graphResult.value.graph === null) {
        io.stderr(
          `No skill graph stored for "${graphResult.value.namespace}". Run "/skillbase-setup ${graphResult.value.namespace}" first.\n`,
        );
        return 1;
      }
      io.stdout(formatSkillGraphMermaid(graphResult.value.graph));
      return 0;
    }

    if (asJson) {
      io.stdout(`${JSON.stringify(graphResult.value, null, 2)}\n`);
    } else {
      io.stdout(formatNamespaceGraphMarkdown(graphResult.value));
    }
    return 0;
  }

  if (command === 'explain') {
    if (flags.status === true) {
      const result = await service.getExplanationStatus({
        ...batchTargetOptions,
        ...(namespaceFilter !== undefined ? { namespaceFilter } : {}),
        ...(setFilter !== undefined ? { setFilter } : {}),
      });
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      if (asJson) {
        io.stdout(`${JSON.stringify({ entries: result.value }, null, 2)}\n`);
      } else {
        io.stdout(formatExplanationStatusList(result.value));
      }
      return 0;
    }

    if (flags.validate === true) {
      const result = await service.validateExplanations(targetOptions);
      if (!result.ok) {
        io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
        return 1;
      }
      const hasErrors = result.value.some((item) => item.exists && !item.valid);
      if (asJson) {
        io.stdout(`${JSON.stringify({ results: result.value }, null, 2)}\n`);
        return hasErrors ? 1 : 0;
      }
      const formatted = formatValidationResults(result.value);
      if (formatted.stdout.length > 0) {
        io.stdout(formatted.stdout);
      }
      if (formatted.stderr.length > 0) {
        io.stderr(formatted.stderr);
      }
      return formatted.hasErrors ? 1 : 0;
    }

    const target = positionals[1];
    if (target === undefined) {
      io.stderr(
        'Usage: skillbase explain <skill|namespace> | --status | --validate [--scope <scope>] [--json]\n',
      );
      return 1;
    }

    const skillResult = await service.getSkillExplanation(target, singleTargetOptions);
    if (skillResult.ok) {
      if (asJson) {
        io.stdout(`${JSON.stringify({ kind: 'skill', skill: skillResult.value }, null, 2)}\n`);
      } else {
        io.stdout(formatSkillExplanationMarkdown(skillResult.value));
      }
      return 0;
    }

    if (skillResult.error.code === 'SkillNotFound') {
      const nsResult = await service.getNamespaceGuide(target, targetOptions);
      if (nsResult.ok) {
        if (asJson) {
          io.stdout(`${JSON.stringify({ kind: 'namespace', ...nsResult.value }, null, 2)}\n`);
        } else {
          io.stdout(formatNamespaceGuideMarkdown(nsResult.value));
        }
        return 0;
      }
    }

    io.stderr(`Error [${skillResult.error.code}]: ${skillResult.error.message}\n`);
    return 1;
  }

  if (command === 'move' || command === 'promote' || command === 'demote') {
    const target = positionals[1];
    const fromScope = typeof flags.from === 'string' ? flags.from : scopeFilter;
    const toScope = typeof flags.to === 'string' ? flags.to : undefined;
    const replace = flags.replace === true;
    const dryRunFlag = flags['dry-run'] === true;
    const moveOpts = {
      fromScope,
      toScope,
      invocationFilter,
      replace,
      dryRun: dryRunFlag,
    };

    const batchNs = resolveBatchNamespaceTarget(target, namespaceFilter);
    let result;
    if (setFilter !== undefined) {
      result =
        command === 'promote'
          ? await service.promoteSet(setFilter, moveOpts)
          : command === 'demote'
            ? await service.demoteSet(setFilter, moveOpts)
            : await service.moveSet(setFilter, moveOpts);
    } else if (batchNs !== undefined) {
      result =
        command === 'promote'
          ? await service.promoteNamespace(batchNs, moveOpts)
          : command === 'demote'
            ? await service.demoteNamespace(batchNs, moveOpts)
            : await service.moveNamespace(batchNs, moveOpts);
    } else if (target !== undefined) {
      result =
        command === 'promote'
          ? await service.promoteSkill(target, moveOpts)
          : command === 'demote'
            ? await service.demoteSkill(target, moveOpts)
            : await service.moveSkill(target, moveOpts);
    } else {
      io.stderr(
        `Usage: skillbase ${command} <skill|namespace/*> [--from <scope>] [--to <scope>] [--set <name>] [--invocation <filter>] [--replace] [--dry-run] [--json]\n`,
      );
      return 1;
    }

    if (!result.ok) {
      io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
      return 1;
    }

    if (asJson) {
      io.stdout(`${JSON.stringify(result.value, null, 2)}\n`);
    } else {
      io.stdout(formatMoveBatchSummary(result.value));
    }
    return result.value.blocked.length > 0 ? 1 : 0;
  }

  io.stderr(`Unknown command: ${command}\nRun "skillbase --help" for usage.\n`);
  return 1;
}
