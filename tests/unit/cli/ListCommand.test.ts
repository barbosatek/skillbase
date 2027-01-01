import { describe, expect, it } from 'vitest';
import { CLI_VERSION, runCli } from '@skillbase/cli';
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

describe('CLI list command', () => {
  it('Given discovered active, disabled, and conflicted skills, when `list` runs, then it prints human-readable entries and returns 0', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills-disabled/unassigned/old/SKILL.md': '---\nname: old\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const captured = createCapturedIo();

    // Act
    const code = await runCli(['list'], { service, io: captured.io });

    // Assert
    expect(code).toBe(0);
    expect(captured.getStderr()).toBe('');
    expect(captured.getStdout()).toContain('[enabled] unassigned/tdd (workspace)');
    expect(captured.getStdout()).toContain('[disabled] unassigned/old (workspace)');
    expect(captured.getStdout()).toContain('[enabled | CONFLICT] unassigned/dup (workspace)');
    expect(captured.getStdout()).toContain('[disabled | CONFLICT] unassigned/dup (workspace)');
  });

  it('Given discovered skills, when `ls --json --scope global` runs, then it outputs valid JSON filtered to global scope', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/g1/SKILL.md': '---\nname: g1\n---\n',
      '/repo/.agents/skills/w1/SKILL.md': '---\nname: w1\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const captured = createCapturedIo();

    // Act
    const code = await runCli(['ls', '--json', '--scope', 'global'], {
      service,
      io: captured.io,
    });

    // Assert
    expect(code).toBe(0);
    const parsed = JSON.parse(captured.getStdout()) as { skills: Array<{ name: string }> };
    expect(parsed.skills.map((s) => s.name)).toEqual(['g1']);
  });

  it('Given no skills exist, when `list` runs, then it prints an empty state message', async () => {
    // Arrange
    const service = new SkillBaseService({
      fs: new InMemoryFileSystem(),
      homeDir: '/home/dev',
      cwd: '/repo',
    });
    const captured = createCapturedIo();

    // Act
    const code = await runCli(['list'], { service, io: captured.io });

    // Assert
    expect(code).toBe(0);
    expect(captured.getStdout()).toBe('No skills discovered.\n');
  });

  it('Given --help, --version, no args, or unknown command, when runCli runs, then it returns expected output and exit codes', async () => {
    // Arrange
    const service = new SkillBaseService({
      fs: new InMemoryFileSystem(),
      homeDir: '/home/dev',
      cwd: '/repo',
    });

    // Act
    const helpIo = createCapturedIo();
    const helpCode = await runCli(['--help'], { service, io: helpIo.io });

    const verIo = createCapturedIo();
    const verCode = await runCli(['-v'], { service, io: verIo.io });

    const emptyIo = createCapturedIo();
    const emptyCode = await runCli([], { service, io: emptyIo.io });

    const unknownIo = createCapturedIo();
    const unknownCode = await runCli(['nope'], { service, io: unknownIo.io });

    // Assert
    expect(helpCode).toBe(0);
    expect(helpIo.getStdout()).toContain('Usage: skillbase');
    expect(verCode).toBe(0);
    expect(verIo.getStdout()).toBe(`${CLI_VERSION}\n`);
    expect(emptyCode).toBe(0);
    expect(emptyIo.getStdout()).toContain('Usage: skillbase');
    expect(unknownCode).toBe(1);
    expect(unknownIo.getStderr()).toContain('Unknown command: nope');
  });
});
