import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { runCli } from '@skillbase/cli';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function createCliRunner() {
  const fs = new InMemoryFileSystem();
  const service = new SkillBaseService({ fs, homeDir: '/home/user' });
  return async (argv: readonly string[]) => {
    let stdout = '';
    let stderr = '';
    const code = await runCli(argv, {
      service,
      io: {
        stdout: (text) => {
          stdout += text;
        },
        stderr: (text) => {
          stderr += text;
        },
      },
    });
    return { code, stdout, stderr };
  };
}

describe('CLI flag validation (GAP-03)', () => {
  it('runCli_UnknownLongFlag_ExitsWithInvalidArgument', async () => {
    // Arrange
    const run = createCliRunner();

    // Act
    const result = await run(['list', '--unknown-flag']);

    // Assert
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('InvalidArgument');
    expect(result.stderr).toContain('--unknown-flag');
    expect(result.stdout).toBe('');
  });

  it('runCli_UnknownShortFlag_ExitsWithInvalidArgument', async () => {
    // Arrange
    const run = createCliRunner();

    // Act
    const result = await run(['list', '-z']);

    // Assert
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('InvalidArgument');
    expect(result.stderr).toContain('-z');
  });

  it('runCli_MissingValueForScopeFlag_ExitsWithInvalidArgument', async () => {
    // Arrange
    const run = createCliRunner();

    // Act
    const result = await run(['list', '--scope']);

    // Assert
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('InvalidArgument');
    expect(result.stderr).toContain('--scope');
    expect(result.stderr).toContain('requires a value');
  });

  it('runCli_MissingValueForInvocationFlag_ReportsMissingValueInsteadOfTrue', async () => {
    // Arrange
    const run = createCliRunner();

    // Act
    const result = await run(['list', '--invocation']);

    // Assert
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('InvalidArgument');
    expect(result.stderr).toContain('--invocation');
    expect(result.stderr).toContain('requires a value');
    expect(result.stderr).not.toContain('"true"');
  });

  it('runCli_ValueFlagFollowedByAnotherFlag_ReportsMissingValue', async () => {
    // Arrange
    const run = createCliRunner();

    // Act
    const result = await run(['delete', '--scope', '--all', '--dry-run']);

    // Assert
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('InvalidArgument');
    expect(result.stderr).toContain('--scope');
    expect(result.stderr).toContain('requires a value');
  });
});
