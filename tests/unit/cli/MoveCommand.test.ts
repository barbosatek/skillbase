import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { runCli, type CliIo } from '@skillbase/cli';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function createCapturedIo(): {
  io: CliIo;
  getStdout: () => string;
  getStderr: () => string;
} {
  let out = '';
  let err = '';
  return {
    io: {
      stdout: (text: string) => {
        out += text;
      },
      stderr: (text: string) => {
        err += text;
      },
    },
    getStdout: () => out,
    getStderr: () => err,
  };
}

describe('CLI move, promote, and demote commands', () => {
  it('runCli_PromoteDemoteMoveWithFlags_RelocatesSkillsAndReportsJsonAndExitCodes', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# TDD\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Global TDD\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const dryIo = createCapturedIo();
    const dryCode = await runCli(['promote', 'grill-me', '--dry-run'], { service, io: dryIo.io });

    const promoteIo = createCapturedIo();
    const promoteCode = await runCli(['promote', 'grill-me', '--json'], {
      service,
      io: promoteIo.io,
    });

    const collisionIo = createCapturedIo();
    const collisionCode = await runCli(['promote', 'tdd', '--from', 'workspace'], {
      service,
      io: collisionIo.io,
    });

    const replaceIo = createCapturedIo();
    const replaceCode = await runCli(['promote', 'tdd', '--from', 'workspace', '--replace'], {
      service,
      io: replaceIo.io,
    });

    const demoteIo = createCapturedIo();
    const demoteCode = await runCli(['demote', 'mattpocock/skills/*', '--from', 'global'], {
      service,
      io: demoteIo.io,
    });

    const missingToIo = createCapturedIo();
    const missingToCode = await runCli(['move', 'grill-me'], { service, io: missingToIo.io });

    // Assert
    expect(dryCode).toBe(0);
    expect(dryIo.getStdout()).toContain('Dry run');
    expect(dryIo.getStdout()).toContain('/home/dev/.agents/skills/grill-me');

    expect(promoteCode).toBe(0);
    const promotedJson = JSON.parse(promoteIo.getStdout()) as { moved: { skillName: string }[] };
    expect(promotedJson.moved.map((m) => m.skillName)).toEqual(['grill-me']);

    expect(collisionCode).toBe(1);
    expect(collisionIo.getStdout()).toContain('blocked');

    expect(replaceCode).toBe(0);
    expect(replaceIo.getStdout()).toContain('replaced');

    expect(demoteCode).toBe(0);
    expect(demoteIo.getStdout()).toContain('Moved: 2');
    expect(demoteIo.getStdout()).toContain('warning');

    expect(missingToCode).toBe(1);
    expect(missingToIo.getStderr()).toContain('Error');
  });

  it('runCli_PromoteDemoteSetAndMissingTarget_MovesSetMembersAndReturnsUsageOnMissingArgs', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    await service.createSet('core');
    await service.addToSet('core', ['mattpocock/skills/grill-me']);

    // Act
    const moveSetIo = createCapturedIo();
    const moveSetCode = await runCli(['promote', '--set', 'core'], { service, io: moveSetIo.io });
    const demoteSetIo = createCapturedIo();
    const demoteSetCode = await runCli(['demote', '--set', 'core', '--from', 'global'], {
      service,
      io: demoteSetIo.io,
    });
    const noArgIo = createCapturedIo();
    const noArgCode = await runCli(['promote'], { service, io: noArgIo.io });

    // Assert
    expect(moveSetCode).toBe(0);
    expect(demoteSetCode).toBe(0);
    expect(noArgCode).toBe(1);
    expect(noArgIo.getStderr()).toContain('Usage:');
  });
});
