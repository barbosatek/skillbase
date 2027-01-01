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

describe('CLI set, scope, and gitignore commands', () => {
  it('Given skills, when managing sets via CLI and toggling with --set, then all set commands succeed and return expected output', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/grilling/SKILL.md': '---\nname: grilling\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const emptyList = createCapturedIo();
    expect(await runCli(['set', 'list'], { service, io: emptyList.io })).toBe(0);
    expect(emptyList.getStdout()).toBe('No skill sets defined.\n');

    const createIo = createCapturedIo();
    expect(await runCli(['set', 'create', 'core'], { service, io: createIo.io })).toBe(0);

    const addIo = createCapturedIo();
    expect(await runCli(['set', 'add', 'core', 'tdd', 'grilling'], { service, io: addIo.io })).toBe(
      0,
    );

    const listSetSkills = createCapturedIo();
    expect(await runCli(['list', '--set', 'core'], { service, io: listSetSkills.io })).toBe(0);
    expect(listSetSkills.getStdout()).toContain('[sets: core]');

    const disSet = createCapturedIo();
    expect(await runCli(['disable', '--set', 'core'], { service, io: disSet.io })).toBe(0);
    expect(disSet.getStdout()).toContain('Disable: 2 changed, 0 skipped, 0 conflicts.');

    const listSetsIo = createCapturedIo();
    expect(await runCli(['set', 'list'], { service, io: listSetsIo.io })).toBe(0);
    expect(listSetsIo.getStdout()).toContain('[disabled] core (workspace) — 0/2 enabled');

    const enSet = createCapturedIo();
    expect(await runCli(['enable', '--set', 'core', '--json'], { service, io: enSet.io })).toBe(0);
    expect((JSON.parse(enSet.getStdout()) as { succeeded: unknown[] }).succeeded).toHaveLength(2);

    const remIo = createCapturedIo();
    expect(await runCli(['set', 'remove', 'core', 'grilling'], { service, io: remIo.io })).toBe(0);

    const delIo = createCapturedIo();
    expect(await runCli(['set', 'delete', 'core'], { service, io: delIo.io })).toBe(0);
    expect(delIo.getStdout()).toContain('Deleted skill set "core".');
  });

  it('Given scope and gitignore CLI commands, when executed, then custom scopes and ignore rules are updated cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.git/HEAD': 'ref: refs/heads/main\n',
      '/team-skills/alpha/SKILL.md': '---\nname: alpha\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const addScope = createCapturedIo();
    expect(
      await runCli(['scope', 'add', 'team', '/team-skills'], { service, io: addScope.io }),
    ).toBe(0);

    const listScopes = createCapturedIo();
    expect(await runCli(['scope', 'list'], { service, io: listScopes.io })).toBe(0);
    expect(listScopes.getStdout()).toContain('[custom] custom:team');

    const rmScope = createCapturedIo();
    expect(await runCli(['scope', 'remove', 'team'], { service, io: rmScope.io })).toBe(0);

    const gi1 = createCapturedIo();
    expect(await runCli(['gitignore'], { service, io: gi1.io })).toBe(0);
    expect(gi1.getStdout()).toContain('Added ".agents/skills-disabled/"');

    const gi2 = createCapturedIo();
    expect(await runCli(['gitignore'], { service, io: gi2.io })).toBe(0);
    expect(gi2.getStdout()).toContain('already present');

    const giLocal = createCapturedIo();
    expect(await runCli(['gitignore', '--local', '--json'], { service, io: giLocal.io })).toBe(0);
    expect((JSON.parse(giLocal.getStdout()) as { added: boolean }).added).toBe(true);
  });

  it('Given invalid set/scope arguments, when runCli runs, then it prints usage or domain errors and exits with 1', async () => {
    // Arrange
    const service = new SkillBaseService({
      fs: new InMemoryFileSystem(),
      homeDir: '/home/dev',
      cwd: '/repo',
    });

    const invalidInvocations = [
      ['set', 'create'],
      ['set', 'add', 'core'],
      ['set', 'delete'],
      ['set', 'unknown'],
      ['enable', '--set', 'missing'],
      ['scope', 'add', 'only-name'],
      ['scope', 'remove'],
      ['scope', 'unknown'],
      ['gitignore', '--local'],
    ];

    // Act & Assert
    for (const args of invalidInvocations) {
      const io = createCapturedIo();
      const code = await runCli(args, { service, io: io.io });
      expect(code).toBe(1);
      expect(io.getStderr().length).toBeGreaterThan(0);
    }
  });

  it('Given JSON flags across set, scope, enable, disable, namespace, and resolve commands, when runCli runs, then every command emits valid JSON and propagates conflict exit codes', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    const runJson = async (args: string[]) => {
      const io = createCapturedIo();
      const code = await runCli([...args, '--json'], { service, io: io.io });
      return { code, json: JSON.parse(io.getStdout()) as Record<string, unknown> };
    };

    // Act
    const nsSet = await runJson(['namespace', 'set', 'a', 'poteto']);
    const setCreate = await runJson(['set', 'create', 'pack']);
    const setAdd = await runJson(['set', 'add', 'pack', 'a', 'dup']);
    const setList = await runJson(['set', 'list']);
    const disWithConflict = await runJson(['disable', '--set', 'pack']);
    const resolveDup = await runJson(['resolve', 'dup', '--keep', 'active', '--yes']);
    const enSingle = await runJson(['enable', 'a']);
    const setRemove = await runJson(['set', 'remove', 'pack', 'dup']);
    const setDelete = await runJson(['set', 'delete', 'pack']);
    const scopeAdd = await runJson(['scope', 'add', 'shared', '/shared']);
    const scopeList = await runJson(['scope', 'list']);
    const scopeRemove = await runJson(['scope', 'remove', 'shared']);

    // Assert
    expect(nsSet.code).toBe(0);
    expect(setCreate.code).toBe(0);
    expect(setAdd.code).toBe(0);
    expect(setList.code).toBe(0);
    expect(disWithConflict.code).toBe(1);
    expect((disWithConflict.json.conflicts as unknown[]).length).toBe(1);
    expect(resolveDup.code).toBe(0);
    expect(enSingle.code).toBe(0);
    expect(setRemove.code).toBe(0);
    expect(setDelete.code).toBe(0);
    expect(scopeAdd.code).toBe(0);
    expect(scopeList.code).toBe(0);
    expect(scopeRemove.code).toBe(0);
  });
});
