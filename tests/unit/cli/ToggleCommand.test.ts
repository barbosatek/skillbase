import { describe, expect, it } from 'vitest';
import { runCli } from '@skillbase/cli';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function createCapturedIo() {
  let stdout = '';
  let stderr = '';
  return {
    io: {
      stdout: (text: string) => {
        stdout += text;
      },
      stderr: (text: string) => {
        stderr += text;
      },
    },
    getStdout: () => stdout,
    getStderr: () => stderr,
  };
}

describe('CLI enable, disable, and resolve commands', () => {
  it('Given skills in a namespace, when disabling/enabling single skills and namespace wildcards, then CLI reports outcomes cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          grilling: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/grilling/SKILL.md': '---\nname: grilling\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disOne = createCapturedIo();
    const disOneCode = await runCli(['disable', 'tdd'], { service, io: disOne.io });

    const disSkip = createCapturedIo();
    const disSkipCode = await runCli(['disable', 'tdd'], { service, io: disSkip.io });

    const disNs = createCapturedIo();
    const disNsCode = await runCli(['disable', 'mattpocock/*'], { service, io: disNs.io });

    const enNs = createCapturedIo();
    const enNsCode = await runCli(['enable', '--namespace', 'mattpocock', '--json'], {
      service,
      io: enNs.io,
    });

    // Assert
    expect(disOneCode).toBe(0);
    expect(disOne.getStdout()).toContain('Disabled tdd.');
    expect(disSkipCode).toBe(0);
    expect(disSkip.getStdout()).toContain('Skipped tdd');
    expect(disNsCode).toBe(0);
    expect(disNs.getStdout()).toContain('Disable: 1 changed, 1 skipped, 0 conflicts.');
    expect(enNsCode).toBe(0);
    const parsed = JSON.parse(enNs.getStdout()) as { succeeded: unknown[] };
    expect(parsed.succeeded).toHaveLength(2);
  });

  it('Given a conflict, when disable runs then exit code is 1, and when resolve --keep active runs then conflict is resolved', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const conflictIo = createCapturedIo();
    const conflictCode = await runCli(['disable', 'dup'], { service, io: conflictIo.io });

    const badResolveIo = createCapturedIo();
    const badResolveCode = await runCli(['resolve', 'dup', '--keep', 'invalid'], {
      service,
      io: badResolveIo.io,
    });

    const resolveIo = createCapturedIo();
    const resolveCode = await runCli(['resolve', 'dup', '--keep', 'active'], {
      service,
      io: resolveIo.io,
    });

    const missingTargetIo = createCapturedIo();
    const missingTargetCode = await runCli(['enable'], { service, io: missingTargetIo.io });

    // Assert
    expect(conflictCode).toBe(1);
    expect(conflictIo.getStderr()).toContain('SkillConflict');
    expect(badResolveCode).toBe(1);
    expect(resolveCode).toBe(0);
    expect(resolveIo.getStdout()).toContain('Resolved conflict for dup');
    expect(missingTargetCode).toBe(1);
  });
});
