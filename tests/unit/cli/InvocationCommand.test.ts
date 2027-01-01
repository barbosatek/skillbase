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

describe('CLI --invocation flag and badges', () => {
  it('Given skills with different invocation modes, when running list, disable, and enable with --invocation, then inline badges render and batch toggles stay scoped to matching skills', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          internal: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/grill-me', 'mattpocock/skills/tdd'] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/internal/SKILL.md': '---\nname: internal\nuser-invocable: false\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const allList = createCapturedIo();
    const allCode = await runCli(['list'], { service, io: allList.io });

    const userOnlyList = createCapturedIo();
    const userOnlyCode = await runCli(['list', '--invocation', 'user-only'], {
      service,
      io: userOnlyList.io,
    });

    const disNs = createCapturedIo();
    const disNsCode = await runCli(['disable', 'mattpocock/*', '--invocation', 'user-only'], {
      service,
      io: disNs.io,
    });

    const enSet = createCapturedIo();
    const enSetCode = await runCli(['enable', '--set', 'core', '--invocation', 'user-only'], {
      service,
      io: enSet.io,
    });

    const invalidFlag = createCapturedIo();
    const invalidCode = await runCli(['list', '--invocation', 'bogus'], {
      service,
      io: invalidFlag.io,
    });

    // Assert
    expect(allCode).toBe(0);
    expect(allList.getStdout()).toContain('grill-me (workspace) [slash-only');
    expect(allList.getStdout()).toContain('internal (workspace) [agent-only]');

    expect(userOnlyCode).toBe(0);
    expect(userOnlyList.getStdout()).toContain('grill-me');
    expect(userOnlyList.getStdout()).not.toContain('tdd');
    expect(userOnlyList.getStdout()).not.toContain('internal');

    expect(disNsCode).toBe(0);
    expect(disNs.getStdout()).toContain('Disable: 1 changed, 0 skipped, 0 conflicts.');
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);

    expect(enSetCode).toBe(0);
    expect(enSet.getStdout()).toContain('Enable: 1 changed, 0 skipped, 0 conflicts.');

    expect(invalidCode).toBe(1);
    expect(invalidFlag.getStderr()).toContain('InvalidArgument');
  });
});
