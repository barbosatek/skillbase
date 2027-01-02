import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runTests } from '@vscode/test-electron';
import { afterEach, describe, expect, it } from 'vitest';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('VS Code Extension Host E2E (GAP-05)', () => {
  it('Given the compiled extension loaded in a real VS Code Extension Host on an isolated workspace, when activating and running SkillBase commands, then activation succeeds and all commands execute cleanly', async () => {
    // Arrange
    const sandbox = await makeTempDir('skillbase-vscode-host-');
    const homeDir = path.join(sandbox, 'home');
    const wsDir = path.join(sandbox, 'workspace');
    const userDataDir = path.join(sandbox, 'user-data');
    const extDir = path.join(sandbox, 'extensions');

    await fs.mkdir(path.join(homeDir, '.agents', 'skills'), { recursive: true });
    await fs.mkdir(path.join(wsDir, '.agents', 'skills', 'plan-work'), { recursive: true });
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skills', 'plan-work', 'SKILL.md'),
      '---\nname: plan-work\nauthor: alpha\n---\n# plan-work\n',
    );

    // Act — clear ELECTRON_RUN_AS_NODE so Electron launches VS Code instead of Node
    const prevRunAsNode = process.env.ELECTRON_RUN_AS_NODE;
    delete process.env.ELECTRON_RUN_AS_NODE;
    let exitCode: number;
    try {
      exitCode = await runTests({
        extensionDevelopmentPath: path.resolve('packages/vscode'),
        extensionTestsPath: path.resolve('tests/e2e/vscode-host/suite.cjs'),
        launchArgs: [
          wsDir,
          '--user-data-dir',
          userDataDir,
          '--extensions-dir',
          extDir,
          '--disable-extensions',
          '--disable-workspace-trust',
          '--disable-gpu',
          '--use-mock-keychain',
          '--password-store=basic',
          '--disable-updates',
          '--disable-telemetry',
          '--skip-welcome',
          '--skip-release-notes',
        ],
        extensionTestsEnv: {
          HOME: homeDir,
          USERPROFILE: homeDir,
        },
      });
    } finally {
      if (prevRunAsNode !== undefined) {
        process.env.ELECTRON_RUN_AS_NODE = prevRunAsNode;
      }
    }

    // Assert
    expect(exitCode).toBe(0);
  }, 60000);
});
