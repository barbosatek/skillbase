import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  runBuildGate,
  type BuildLevelsConfig,
  type CommandRunner,
} from '../../../scripts/build-gate.mjs';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-buildgate-int-'));
  tempDirs.push(dir);
  return dir;
}

function createRealShellRunner(cwd: string): CommandRunner {
  return (command: string) => {
    const res = spawnSync(command, {
      cwd,
      shell: true,
      encoding: 'utf8',
    });
    return {
      exitCode: res.status ?? 1,
      stdout: res.stdout ?? '',
      stderr: res.stderr ?? '',
    };
  };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Build gate integration (real child processes)', () => {
  it('Given a build-levels config with passing required commands and a failing optional command, when running build-gate with real node child processes, then required levels and build run in order and optional level is skipped', async () => {
    // Arrange
    const dir = await makeTempDir();
    const traceFile = path.join(dir, 'trace.log');
    const appendCmd = (label: string) =>
      `node -e "require('fs').appendFileSync('${traceFile.replace(/\\/g, '/')}', '${label}\\n')"`;

    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: appendCmd('unit') },
      otherLevels: [
        { name: 'Integration', command: appendCmd('integration'), required: true },
        { name: 'E2E', command: 'node -e "process.exit(1)"', required: false },
      ],
      buildCommand: appendCmd('compile'),
    };

    // Act
    const result = runBuildGate(config, createRealShellRunner(dir));

    // Assert
    expect(result.exitCode).toBe(0);
    expect(await fs.readFile(traceFile, 'utf8')).toBe('unit\nintegration\ncompile\n');
    expect(result.messages.some((l) => l.includes('Skipped optional level: E2E'))).toBe(true);
  });

  it('Given a required level that exits non-zero as a real child process, when running build-gate, then execution stops before compile and returns non-zero', async () => {
    // Arrange
    const dir = await makeTempDir();
    const traceFile = path.join(dir, 'trace.log');
    const config: BuildLevelsConfig = {
      unit: { name: 'Unit', command: 'node -e "process.exit(0)"' },
      otherLevels: [{ name: 'Integration', command: 'node -e "process.exit(2)"', required: true }],
      buildCommand: `node -e "require('fs').writeFileSync(${JSON.stringify(traceFile)}, 'ran')"`,
    };

    // Act
    const result = runBuildGate(config, createRealShellRunner(dir));

    // Assert
    expect(result.exitCode).toBe(2);
    expect(result.messages.some((l) => l.includes('Failed required level: Integration'))).toBe(
      true,
    );
    await expect(fs.access(traceFile)).rejects.toThrow();
  });
});
