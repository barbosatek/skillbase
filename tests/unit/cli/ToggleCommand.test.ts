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

  it('Given a same-namespace duplicate conflict, when disable runs then exit code is 1, and when resolve --keep active runs then conflict is resolved', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md': '---\nname: dup\n---\n',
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

    const unconfirmedResolveIo = createCapturedIo();
    const unconfirmedResolveCode = await runCli(['resolve', 'dup', '--keep', 'active'], {
      service,
      io: unconfirmedResolveIo.io,
      isTTY: false,
    });

    const ttyAbortIo = createCapturedIo();
    const ttyAbortCode = await runCli(['resolve', 'dup', '--keep', 'active'], {
      service,
      io: ttyAbortIo.io,
      isTTY: true,
      confirm: async () => false,
    });

    const resolveIo = createCapturedIo();
    const resolveCode = await runCli(['resolve', 'dup', '--keep', 'active', '--yes'], {
      service,
      io: resolveIo.io,
    });

    const missingTargetIo = createCapturedIo();
    const missingTargetCode = await runCli(['enable'], { service, io: missingTargetIo.io });

    // Assert
    expect(conflictCode).toBe(1);
    expect(conflictIo.getStderr()).toContain('SameNamespaceDuplicate');
    expect(badResolveCode).toBe(1);
    expect(unconfirmedResolveCode).toBe(1);
    expect(unconfirmedResolveIo.getStderr()).toContain('--yes');
    expect(ttyAbortCode).toBe(0);
    expect(ttyAbortIo.getStdout()).toContain('Aborted.');
    expect(resolveCode).toBe(0);
    expect(resolveIo.getStdout()).toContain('Resolved conflict for dup');
    expect(missingTargetCode).toBe(1);
  });

  it('Given cross-namespace conflicts, when enabling by qualified ID, --namespace, --skip-conflicts, interactive TTY chooser, and bulk namespace resolve, then CLI handles every conflict flow cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\nMatt TDD\n',
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md':
        '---\nname: tdd\n---\nPstack TDD\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nOlder\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\nNewer\n',
    });
    fs.setFileSync('/repo/.agents/skills/dup/SKILL.md', '---\nname: dup\n---\nOlder\n', 1_000);
    fs.setFileSync(
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md',
      '---\nname: dup\n---\nNewer\n',
      5_000,
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act 1: bare name is ambiguous
    const ambigIo = createCapturedIo();
    const ambigCode = await runCli(['enable', 'tdd'], { service, io: ambigIo.io });

    // Act 2: qualified ID swaps cleanly
    const swapIo = createCapturedIo();
    const swapCode = await runCli(['enable', 'backnotprop/pstack/tdd'], {
      service,
      io: swapIo.io,
    });

    // Act 3: --skip-conflicts on namespace enable disables competing copies and warns
    const skipIo = createCapturedIo();
    const skipCode = await runCli(['enable', 'mattpocock/skills/*', '--skip-conflicts', '--json'], {
      service,
      io: skipIo.io,
      isTTY: false,
    });
    const tddActiveAfterSkip = await fs.exists('/repo/.agents/skills/tdd');

    // Act 4: interactive TTY batch enable invokes chooseConflict callback
    const ttyIo = createCapturedIo();
    const ttyCode = await runCli(['enable', 'mattpocock/skills/*'], {
      service,
      io: ttyIo.io,
      isTTY: true,
      chooseConflict: async () => 'mattpocock/skills/tdd',
    });

    // Act 5: bulk namespace resolve dry-run + --yes
    const dryResolveIo = createCapturedIo();
    const dryResolveCode = await runCli(
      ['resolve', 'mattpocock/skills/*', '--keep', 'newer', '--dry-run'],
      { service, io: dryResolveIo.io, isTTY: false },
    );
    const blockedResolveIo = createCapturedIo();
    const blockedResolveCode = await runCli(['resolve', 'mattpocock/skills/*', '--keep', 'newer'], {
      service,
      io: blockedResolveIo.io,
      isTTY: false,
    });
    const yesResolveIo = createCapturedIo();
    const yesResolveCode = await runCli(
      ['resolve', 'mattpocock/skills/*', '--keep', 'newer', '--yes', '--json'],
      { service, io: yesResolveIo.io, isTTY: false },
    );

    // Assert
    expect(ambigCode).toBe(1);
    expect(ambigIo.getStderr()).toContain('AmbiguousSkill');

    expect(swapCode).toBe(0);
    expect(swapIo.getStdout()).toContain('Enabled backnotprop/pstack/tdd');
    expect(swapIo.getStdout()).toContain('disabled mattpocock/skills/tdd');

    expect(skipCode).toBe(1);
    const skipJson = JSON.parse(skipIo.getStdout()) as { warnings: string[] };
    expect(skipJson.warnings.some((w) => w.includes('tdd'))).toBe(true);
    expect(tddActiveAfterSkip).toBe(false);

    expect(ttyCode).toBe(1); // dup is still same-namespace duplicate, while tdd was chosen!
    expect(await fs.readFile('/repo/.agents/skills/tdd/SKILL.md')).toContain('Matt TDD');

    expect(dryResolveCode).toBe(0);
    expect(dryResolveIo.getStdout()).toContain('Dry run');
    expect(blockedResolveCode).toBe(1);
    expect(yesResolveCode).toBe(0);
    const yesJson = JSON.parse(yesResolveIo.getStdout()) as {
      resolved: Array<{ skillName: string }>;
    };
    expect(yesJson.resolved.map((r) => r.skillName)).toEqual(['dup']);
    expect(await fs.exists('/repo/.agents/skills/dup')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md')).toBe(
      true,
    );
  });
});
