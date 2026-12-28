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

describe('CLI namespace commands', () => {
  it('Given a skill, when `namespace set`, `list --namespace`, and `namespace clear` run, then overrides are persisted and displayed', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const setIo = createCapturedIo();
    const setCode = await runCli(['namespace', 'set', 'tdd', 'poteto'], {
      service,
      io: setIo.io,
    });

    const listIo = createCapturedIo();
    const listCode = await runCli(['list', '--namespace', 'poteto'], {
      service,
      io: listIo.io,
    });

    const clearIo = createCapturedIo();
    const clearCode = await runCli(['ns', 'clear', 'tdd', '--json'], {
      service,
      io: clearIo.io,
    });

    // Assert
    expect(setCode).toBe(0);
    expect(setIo.getStdout()).toContain('Set namespace for tdd to poteto');

    expect(listCode).toBe(0);
    expect(listIo.getStdout()).toContain('[enabled] poteto/tdd (workspace)');

    expect(clearCode).toBe(0);
    const parsed = JSON.parse(clearIo.getStdout()) as {
      skill: { namespace: string; namespaceSource: string };
    };
    expect(parsed.skill.namespace).toBe('mattpocock/skills');
    expect(parsed.skill.namespaceSource).toBe('lockfile');
  });

  it('Given invalid namespace subcommands or missing skills, when runCli runs, then it prints errors and returns exit code 1', async () => {
    // Arrange
    const service = new SkillBaseService({
      fs: new InMemoryFileSystem(),
      homeDir: '/home/dev',
      cwd: '/repo',
    });

    // Act
    const badSubIo = createCapturedIo();
    const badSubCode = await runCli(['namespace', 'invalid'], { service, io: badSubIo.io });

    const missingArgsSetIo = createCapturedIo();
    const missingArgsSetCode = await runCli(['namespace', 'set', 'only-one'], {
      service,
      io: missingArgsSetIo.io,
    });

    const missingArgsClearIo = createCapturedIo();
    const missingArgsClearCode = await runCli(['namespace', 'clear'], {
      service,
      io: missingArgsClearIo.io,
    });

    const notFoundIo = createCapturedIo();
    const notFoundCode = await runCli(['namespace', 'set', 'missing', 'poteto'], {
      service,
      io: notFoundIo.io,
    });

    // Assert
    expect(badSubCode).toBe(1);
    expect(missingArgsSetCode).toBe(1);
    expect(missingArgsClearCode).toBe(1);
    expect(notFoundCode).toBe(1);
    expect(notFoundIo.getStderr()).toContain('SkillNotFound');
  });
});
