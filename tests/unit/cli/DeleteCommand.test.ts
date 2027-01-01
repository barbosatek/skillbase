import { describe, expect, it, vi } from 'vitest';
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

describe('CLI delete / rm subcommand', () => {
  it('Given skills on disk, when delete runs without --yes in non-TTY, then it refuses with exit code 1 and previews targets; with --dry-run it previews and exits 0; with --yes it deletes', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const blockedIo = createCapturedIo();
    const blockedCode = await runCli(['delete', 'tdd'], {
      service,
      io: blockedIo.io,
      isTTY: false,
    });

    const dryIo = createCapturedIo();
    const dryCode = await runCli(['rm', 'mattpocock/*', '--invocation', 'user-only', '--dry-run'], {
      service,
      io: dryIo.io,
      isTTY: false,
    });
    const grillStillThereAfterDry = await fs.exists('/repo/.agents/skills/grill-me/SKILL.md');

    const delIo = createCapturedIo();
    const delCode = await runCli(
      ['delete', 'mattpocock/*', '--invocation', 'user-only', '--yes', '--json'],
      { service, io: delIo.io, isTTY: false },
    );
    const grillGone = !(await fs.exists('/repo/.agents/skills/grill-me'));
    const tddStillActive = await fs.exists('/repo/.agents/skills/tdd/SKILL.md');

    // Assert
    expect(blockedCode).toBe(1);
    expect(blockedIo.getStderr()).toContain('--yes');
    expect(dryCode).toBe(0);
    expect(dryIo.getStdout()).toContain('Dry run');
    expect(dryIo.getStdout()).toContain('grill-me');
    expect(grillStillThereAfterDry).toBe(true);
    expect(delCode).toBe(0);
    expect(
      (JSON.parse(delIo.getStdout()) as { deleted: Array<{ skillName: string }> }).deleted.map(
        (d) => d.skillName,
      ),
    ).toEqual(['grill-me']);
    expect(grillGone).toBe(true);
    expect(tddStillActive).toBe(true);
  });

  it('Given an interactive TTY, when delete targets a skill set or whole scope, then it prompts with confirm callback and respects cancellation and confirmation', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/global-one/SKILL.md': '---\nname: global-one\n---\n',
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { dev: ['unassigned/tdd'] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const confirmCancel = vi.fn(async (_prompt: string) => false);
    const confirmAccept = vi.fn(async (_prompt: string) => true);

    // Act
    const cancelIo = createCapturedIo();
    const cancelCode = await runCli(['delete', '--set', 'dev'], {
      service,
      io: cancelIo.io,
      isTTY: true,
      confirm: confirmCancel,
    });
    const tddStillThere = await fs.exists('/repo/.agents/skills/tdd/SKILL.md');

    const scopeIo = createCapturedIo();
    const scopeCode = await runCli(['delete', '--scope', 'global', '--all'], {
      service,
      io: scopeIo.io,
      isTTY: true,
      confirm: confirmAccept,
    });
    const globalGone = !(await fs.exists('/home/dev/.agents/skills/global-one'));

    const missingTargetIo = createCapturedIo();
    const missingTargetCode = await runCli(['delete', '-y'], {
      service,
      io: missingTargetIo.io,
      isTTY: false,
    });

    // Assert
    expect(cancelCode).toBe(0);
    expect(cancelIo.getStdout()).toContain('Aborted');
    expect(confirmCancel).toHaveBeenCalledTimes(1);
    expect(tddStillThere).toBe(true);

    expect(scopeCode).toBe(0);
    expect(confirmAccept).toHaveBeenCalledTimes(1);
    expect(confirmAccept.mock.calls[0]?.[0]).toContain('global');
    expect(globalGone).toBe(true);

    expect(missingTargetCode).toBe(1);
    expect(missingTargetIo.getStderr()).toContain('Usage: skillbase delete');
  });
});
