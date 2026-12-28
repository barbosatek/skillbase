import { describe, expect, it } from 'vitest';
import {
  runBuildGate,
  type BuildLevelsConfig,
  type CommandResult,
  type CommandRunner,
} from '../../../scripts/build-gate.mjs';

interface RecordedCall {
  command: string;
}

function createFakeRunner(
  responses: Record<string, CommandResult>,
): { runner: CommandRunner; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const runner: CommandRunner = (command) => {
    calls.push({ command });
    return responses[command] ?? { exitCode: 0, stdout: '1 passed', stderr: '' };
  };
  return { runner, calls };
}

describe('BuildGate', () => {
  it('Given all required levels pass, when build gate runs, then unit runs first, other required levels run in order, and build runs once with exit code 0', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [{ name: 'Integration', command: 'pnpm test:integration', required: true }],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({});

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).toBe(0);
    expect(calls.map((c) => c.command)).toEqual([
      'pnpm test:unit',
      'pnpm test:integration',
      'pnpm compile',
    ]);
  });

  it('Given unit tests fail, when build gate runs, then it names Unit, exits non-zero, and skips later commands', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [{ name: 'Integration', command: 'pnpm test:integration', required: true }],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({
      'pnpm test:unit': { exitCode: 1, stdout: '', stderr: '1 failed' },
    });

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).not.toBe(0);
    expect(result.messages.join('\n')).toContain('Unit');
    expect(calls.map((c) => c.command)).toEqual(['pnpm test:unit']);
  });

  it('Given integration tests fail, when build gate runs, then it names Integration, exits non-zero, and does not run build', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [{ name: 'Integration', command: 'pnpm test:integration', required: true }],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({
      'pnpm test:integration': { exitCode: 1, stdout: '', stderr: 'integration failed' },
    });

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).not.toBe(0);
    expect(result.messages.join('\n')).toContain('Integration');
    expect(calls.map((c) => c.command)).toEqual(['pnpm test:unit', 'pnpm test:integration']);
  });

  it('Given an optional level would fail, when build gate runs, then it names the skipped level, never invokes it, and build succeeds', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [
        { name: 'Integration', command: 'pnpm test:integration', required: true },
        { name: 'Evals', command: 'pnpm test:evals', required: false },
      ],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({
      'pnpm test:evals': { exitCode: 1, stdout: '', stderr: 'boom' },
    });

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).toBe(0);
    expect(result.messages.join('\n')).toContain('Skipped optional level: Evals');
    expect(calls.map((c) => c.command)).toEqual([
      'pnpm test:unit',
      'pnpm test:integration',
      'pnpm compile',
    ]);
  });

  it('Given a project adds another required level, when build gate runs, then it executes in configured order before build', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [
        { name: 'Integration', command: 'pnpm test:integration', required: true },
        { name: 'Browser', command: 'pnpm test:browser', required: true },
      ],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({});

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).toBe(0);
    expect(calls.map((c) => c.command)).toEqual([
      'pnpm test:unit',
      'pnpm test:integration',
      'pnpm test:browser',
      'pnpm compile',
    ]);
  });

  it('Given missing or invalid configuration (duplicate names), when build gate runs, then it explains the error and exits non-zero without building', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [
        { name: 'Integration', command: 'pnpm test:integration', required: true },
        { name: 'Integration', command: 'pnpm test:integration2', required: true },
      ],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({});

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).not.toBe(0);
    expect(result.messages.join('\n')).toContain('Duplicate');
    expect(calls).toHaveLength(0);
  });

  it('Given null config, when build gate runs, then it explains missing config and exits non-zero without building', () => {
    // Arrange
    const { runner, calls } = createFakeRunner({});

    // Act
    const result = runBuildGate(null as unknown as BuildLevelsConfig, runner);

    // Assert
    expect(result.exitCode).not.toBe(0);
    expect(result.messages.join('\n')).toContain('Missing or invalid');
    expect(calls).toHaveLength(0);
  });

  it('Given unit tests are absent, marked optional, or lack a command, when build gate runs, then it reports the unit test error without building', () => {
    // Arrange
    const { runner, calls } = createFakeRunner({});

    // Act
    const missingUnit = runBuildGate(
      { otherLevels: [], buildCommand: 'pnpm compile' } as unknown as BuildLevelsConfig,
      runner,
    );
    const optionalUnit = runBuildGate(
      {
        unit: { name: 'Unit', command: 'pnpm test:unit', required: false } as unknown as BuildLevelsConfig['unit'],
        otherLevels: [],
        buildCommand: 'pnpm compile',
      },
      runner,
    );
    const placeholderUnit = runBuildGate(
      {
        unit: { name: 'Unit', command: '<unit test command>' },
        otherLevels: [],
        buildCommand: 'pnpm compile',
      },
      runner,
    );

    // Assert
    expect(missingUnit.exitCode).not.toBe(0);
    expect(missingUnit.messages.join('\n')).toContain('Unit');
    expect(optionalUnit.exitCode).not.toBe(0);
    expect(optionalUnit.messages.join('\n')).toContain('mandatory');
    expect(placeholderUnit.exitCode).not.toBe(0);
    expect(placeholderUnit.messages.join('\n')).toContain('Unit');
    expect(calls).toHaveLength(0);
  });

  it('Given a required command is unset or tool is unavailable, when build gate runs, then it names the level and problem without building', () => {
    // Arrange
    const unsetConfig: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [{ name: 'Integration', command: '   ', required: true }],
      buildCommand: 'pnpm compile',
    };
    const missingToolConfig: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [{ name: 'Integration', command: 'missing-runner', required: true }],
      buildCommand: 'pnpm compile',
    };
    const { runner: unsetRunner, calls: unsetCalls } = createFakeRunner({});
    const { runner: missingToolRunner, calls: missingToolCalls } = createFakeRunner({
      'missing-runner': { exitCode: 127, stdout: '', stderr: 'command not found', notFound: true },
    });

    // Act
    const unsetResult = runBuildGate(unsetConfig, unsetRunner);
    const missingToolResult = runBuildGate(missingToolConfig, missingToolRunner);

    // Assert
    expect(unsetResult.exitCode).not.toBe(0);
    expect(unsetResult.messages.join('\n')).toContain('Integration');
    expect(unsetCalls).toHaveLength(0);

    expect(missingToolResult.exitCode).not.toBe(0);
    expect(missingToolResult.messages.join('\n')).toContain('Integration');
    expect(missingToolResult.messages.join('\n')).toContain('missing-runner');
    expect(missingToolCalls.map((c) => c.command)).toEqual(['pnpm test:unit', 'missing-runner']);
  });

  it('Given a required runner detects zero tests, when build gate runs, then it names the level and exits non-zero without building', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [{ name: 'Integration', command: 'pnpm test:integration', required: true }],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({
      'pnpm test:integration': { exitCode: 0, stdout: 'No test files found', stderr: '', zeroTests: true },
    });

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).not.toBe(0);
    expect(result.messages.join('\n')).toContain('Integration');
    expect(result.messages.join('\n')).toContain('zero tests');
    expect(calls.map((c) => c.command)).toEqual(['pnpm test:unit', 'pnpm test:integration']);
  });

  it('Given invalid config variants (empty names, non-array otherLevels, non-boolean required, missing buildCommand), when build gate runs, then it rejects each without building', () => {
    // Arrange
    const { runner, calls } = createFakeRunner({});
    const cases: unknown[] = [
      { unit: { name: '  ', command: 'pnpm test:unit' }, otherLevels: [], buildCommand: 'pnpm compile' },
      { unit: { name: 'Unit', command: 'pnpm test:unit' }, otherLevels: 'bad', buildCommand: 'pnpm compile' },
      { unit: { name: 'Unit', command: 'pnpm test:unit' }, otherLevels: [null], buildCommand: 'pnpm compile' },
      { unit: { name: 'Unit', command: 'pnpm test:unit' }, otherLevels: [{ name: '', command: 'x', required: true }], buildCommand: 'pnpm compile' },
      { unit: { name: 'Unit', command: 'pnpm test:unit' }, otherLevels: [{ name: 'Int', command: 'x', required: 'yes' }], buildCommand: 'pnpm compile' },
      { unit: { name: 'Unit', command: 'pnpm test:unit' }, otherLevels: [], buildCommand: '' },
    ];

    // Act & Assert
    for (const invalidConfig of cases) {
      const result = runBuildGate(invalidConfig as BuildLevelsConfig, runner);
      expect(result.exitCode).not.toBe(0);
    }
    expect(calls).toHaveLength(0);
  });

  it('Given the build command itself fails after all tests pass, when build gate runs, then it reports build failure and returns its exit code', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({
      'pnpm compile': { exitCode: 2, stdout: '', stderr: 'compile failed' },
    });

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).toBe(2);
    expect(result.messages.join('\n')).toContain('Build failed');
    expect(calls.map((c) => c.command)).toEqual(['pnpm test:unit', 'pnpm compile']);
  });

  it('Given runner output mentions No test files found, when build gate runs, then it detects zero tests and blocks build', () => {
    // Arrange
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'pnpm test:unit' },
      otherLevels: [],
      buildCommand: 'pnpm compile',
    };
    const { runner, calls } = createFakeRunner({
      'pnpm test:unit': { exitCode: 0, stdout: 'No test files found', stderr: '' },
    });

    // Act
    const result = runBuildGate(config, runner);

    // Assert
    expect(result.exitCode).not.toBe(0);
    expect(result.messages.join('\n')).toContain('zero tests');
    expect(calls.map((c) => c.command)).toEqual(['pnpm test:unit']);
  });
});
