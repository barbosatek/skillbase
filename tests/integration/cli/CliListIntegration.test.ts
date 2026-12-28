import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '@skillbase/cli';
import { NodeFileSystem, SkillBaseService } from '@skillbase/core';

const tempDirs: string[] = [];

async function createTempDir(prefix: string): Promise<string> {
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

describe('CLI list integration (real filesystem)', () => {
  it('Given a real workspace on disk, when runCli executes `list --json`, then it returns discovered skills from disk', async () => {
    // Arrange
    const root = await createTempDir('skillbase-cli-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\ndescription: Relentless interview\n---\n',
    );

    let stdout = '';
    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const exitCode = await runCli(['list', '--json'], {
      service,
      io: {
        stdout: (text) => {
          stdout += text;
        },
        stderr: () => {},
      },
    });

    // Assert
    expect(exitCode).toBe(0);
    const parsed = JSON.parse(stdout) as { skills: Array<{ name: string; status: string }> };
    expect(parsed.skills).toEqual([
      expect.objectContaining({ name: 'grill-me', status: 'enabled' }),
    ]);
  });
});
