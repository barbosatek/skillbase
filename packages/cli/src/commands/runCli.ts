import {
  SkillBaseService,
  type ConflictResolution,
  type Skill,
  type ToggleBatchResult,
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
}

const HELP_TEXT = `Usage: skillbase [command] [options]
Alias: skb

Commands:
  list                                     List discovered skills across scopes
  enable <skill|namespace/*>               Enable a skill or all skills in a namespace
  disable <skill|namespace/*>              Disable a skill or all skills in a namespace
  resolve <skill> --keep active|disabled   Resolve an active/disabled conflict
  namespace set <skill> <namespace>        Set a manual namespace override
  namespace clear <skill>                  Clear a manual namespace override

Options:
  --scope <scope>                          Filter or target a specific scope
  --namespace <namespace>                  Filter or target skills by namespace
  --keep <active|disabled>                 Conflict resolution strategy
  --json                                   Output machine-readable JSON
  -h, --help                               Show help
  -v, --version                            Show version
`;

function parseFlags(args: readonly string[]): {
  positionals: string[];
  flags: Record<string, string | boolean>;
} {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i]!;
    if (
      token === '--json' ||
      token === '--help' ||
      token === '-h' ||
      token === '--version' ||
      token === '-v' ||
      token === '--local'
    ) {
      flags[token.replace(/^-+/, '')] = true;
    } else if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('-')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function formatStatusBadge(status: Skill['status']): string {
  if (status === 'enabled') {
    return '[enabled]';
  }
  if (status === 'disabled') {
    return '[disabled]';
  }
  return '[CONFLICT]';
}

function formatSkillList(skills: readonly Skill[]): string {
  if (skills.length === 0) {
    return 'No skills discovered.\n';
  }

  const lines: string[] = [];
  for (const skill of skills) {
    const ns = skill.namespace ?? 'unassigned';
    const badge = formatStatusBadge(skill.status);
    lines.push(`${badge} ${ns}/${skill.name} (${skill.scopeLabel})`);
  }
  return `${lines.join('\n')}\n`;
}

function formatBatchSummary(batch: ToggleBatchResult, verb: string): string {
  const lines: string[] = [
    `${verb}: ${batch.succeeded.length} changed, ${batch.skipped.length} skipped, ${batch.conflicts.length} conflicts.`,
  ];
  for (const item of batch.succeeded) {
    lines.push(`  [${item.action}] ${item.skillName}`);
  }
  for (const conflict of batch.conflicts) {
    lines.push(`  [CONFLICT] ${conflict.skillName}: ${conflict.reason ?? 'conflict'}`);
  }
  return `${lines.join('\n')}\n`;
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

  const { positionals, flags } = parseFlags(argv);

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
    io.stdout(HELP_TEXT);
    return 0;
  }

  const asJson = flags.json === true;
  const scopeFilter = typeof flags.scope === 'string' ? flags.scope : undefined;
  const namespaceFilter = typeof flags.namespace === 'string' ? flags.namespace : undefined;

  if (command === 'list' || command === 'ls') {
    const result = await service.discoverSkills({
      ...(scopeFilter !== undefined ? { scopeFilter } : {}),
      ...(namespaceFilter !== undefined ? { namespaceFilter } : {}),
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
    const target = positionals[1];
    const targetOptions = scopeFilter !== undefined ? { scopeFilter } : {};
    const isNamespaceWildcard = target !== undefined && target.endsWith('/*');
    const batchNamespace =
      namespaceFilter ?? (isNamespaceWildcard ? target.slice(0, -2) : undefined);

    if (batchNamespace !== undefined) {
      const batchResult =
        command === 'enable'
          ? await service.enableNamespace(batchNamespace, targetOptions)
          : await service.disableNamespace(batchNamespace, targetOptions);

      if (!batchResult.ok) {
        io.stderr(`Error [${batchResult.error.code}]: ${batchResult.error.message}\n`);
        return 1;
      }

      if (asJson) {
        io.stdout(`${JSON.stringify(batchResult.value, null, 2)}\n`);
      } else {
        io.stdout(formatBatchSummary(batchResult.value, command === 'enable' ? 'Enable' : 'Disable'));
      }
      return batchResult.value.conflicts.length > 0 ? 1 : 0;
    }

    if (target === undefined) {
      io.stderr(`Usage: skillbase ${command} <skill|namespace/*> [--namespace <ns>] [--scope <scope>]\n`);
      return 1;
    }

    const singleResult =
      command === 'enable'
        ? await service.enableSkill(target, targetOptions)
        : await service.disableSkill(target, targetOptions);

    if (!singleResult.ok) {
      io.stderr(`Error [${singleResult.error.code}]: ${singleResult.error.message}\n`);
      return 1;
    }

    if (asJson) {
      io.stdout(`${JSON.stringify({ outcome: singleResult.value }, null, 2)}\n`);
    } else if (singleResult.value.action === 'skipped') {
      io.stdout(`Skipped ${singleResult.value.skillName}: ${singleResult.value.reason}.\n`);
    } else {
      io.stdout(`${singleResult.value.action === 'enabled' ? 'Enabled' : 'Disabled'} ${singleResult.value.skillName}.\n`);
    }
    return 0;
  }

  if (command === 'resolve') {
    const skillName = positionals[1];
    const keepRaw = typeof flags.keep === 'string' ? flags.keep : undefined;
    if (skillName === undefined || (keepRaw !== 'active' && keepRaw !== 'disabled')) {
      io.stderr('Usage: skillbase resolve <skill> --keep active|disabled [--scope <scope>]\n');
      return 1;
    }
    const keep: ConflictResolution = keepRaw;
    const result = await service.resolveConflict(skillName, keep, {
      ...(scopeFilter !== undefined ? { scopeFilter } : {}),
    });
    if (!result.ok) {
      io.stderr(`Error [${result.error.code}]: ${result.error.message}\n`);
      return 1;
    }
    if (asJson) {
      io.stdout(`${JSON.stringify({ skill: result.value }, null, 2)}\n`);
    } else {
      io.stdout(
        `Resolved conflict for ${result.value.name} (kept ${keep}; status: ${result.value.status}).\n`,
      );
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
      const result = await service.setNamespace(skillName, namespaceValue, {
        ...(scopeFilter !== undefined ? { scopeFilter } : {}),
      });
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
      const result = await service.clearNamespace(skillName, {
        ...(scopeFilter !== undefined ? { scopeFilter } : {}),
      });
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

  io.stderr(`Unknown command: ${command}\nRun "skillbase --help" for usage.\n`);
  return 1;
}
