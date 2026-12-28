import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('Multi-scope discovery and shadowed skills', () => {
  it('Given Global, Workspace, Nested monorepo, and Custom scopes, when discoverSkills runs, then all four scopes are discovered and ignored directories are skipped', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.gitignore': 'ignored-pkg/\n',
      '/home/dev/.agents/skills/shared/SKILL.md': '---\nname: shared\n---\n',
      '/repo/.agents/skills/shared/SKILL.md': '---\nname: shared\n---\n',
      '/repo/packages/web/.agents/skills/shared/SKILL.md': '---\nname: shared\n---\n',
      '/repo/packages/web/.agents/skills/web-only/SKILL.md': '---\nname: web-only\n---\n',
      '/repo/node_modules/pkg/.agents/skills/should-skip/SKILL.md': '---\nname: should-skip\n---\n',
      '/repo/ignored-pkg/.agents/skills/also-skip/SKILL.md': '---\nname: also-skip\n---\n',
      '/shared-team/skills/team-skill/SKILL.md': '---\nname: team-skill\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const added = await service.addCustomScope('team', '/shared-team/skills');
    const customList = await service.listCustomScopes();
    const discovered = await service.discoverSkills();

    // Assert
    expect(added.ok).toBe(true);
    expect(customList.ok).toBe(true);
    if (customList.ok) {
      expect(customList.value).toEqual([
        { name: 'team', path: path.resolve('/shared-team/skills') },
      ]);
    }

    expect(discovered.ok).toBe(true);
    if (!discovered.ok) {
      return;
    }

    const names = discovered.value.map((s) => `${s.scopeLabel}:${s.name}`);
    expect(names).toContain('global:shared');
    expect(names).toContain('workspace:shared');
    expect(names).toContain('nested:packages/web:shared');
    expect(names).toContain('nested:packages/web:web-only');
    expect(names).toContain('custom:team:team-skill');
    expect(names.some((n) => n.includes('should-skip'))).toBe(false);
    expect(names.some((n) => n.includes('also-skip'))).toBe(false);

    // Shadowing: nested:packages/web shadows both workspace and global copies of 'shared'
    const globalShared = discovered.value.find(
      (s) => s.scopeKind === 'global' && s.name === 'shared',
    );
    const workspaceShared = discovered.value.find(
      (s) => s.scopeKind === 'workspace' && s.name === 'shared',
    );
    const nestedShared = discovered.value.find(
      (s) => s.scopeKind === 'nested' && s.name === 'shared',
    );
    expect(globalShared?.shadowedBy?.shadowedByScopeLabel).toBe('nested:packages/web');
    expect(workspaceShared?.shadowedBy?.shadowedByScopeLabel).toBe('nested:packages/web');
    expect(nestedShared?.shadowedBy).toBeNull();
  });

  it('Given a workspace skill is disabled while global copy is enabled, when discoverSkills runs, then global copy is not shadowed', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills-disabled/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const result = await service.discoverSkills();

    // Assert
    expect(result.ok).toBe(true);
    if (result.ok) {
      const globalTdd = result.value.find((s) => s.scopeKind === 'global');
      expect(globalTdd?.shadowedBy).toBeNull();
    }
  });

  it('Given multiple workspace roots, when listScopes and removeCustomScope run, then multi-root labels and custom scope removal behave cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/ws-a/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
      '/ws-b/.agents/skills/b/SKILL.md': '---\nname: b\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/ws-a' });

    // Act
    await service.addCustomScope('shared', '/custom/skills');
    const scopes = await service.listScopes({ workspaceRoots: ['/ws-a', '/ws-b'] });
    const removed = await service.removeCustomScope('shared');
    const removeAgain = await service.removeCustomScope('shared');
    const badCustom = await service.addCustomScope('  ', '/x');

    // Assert
    expect(scopes.ok).toBe(true);
    if (scopes.ok) {
      const labels = scopes.value.map((s) => s.label);
      expect(labels).toContain('workspace:ws-a');
      expect(labels).toContain('workspace:ws-b');
      expect(labels).toContain('custom:shared');
      expect(labels).toContain('global');
    }
    expect(removed).toEqual({ ok: true, value: { name: 'shared' } });
    expect(removeAgain.ok).toBe(false);
    if (!removeAgain.ok) expect(removeAgain.error.code).toBe('ScopeNotFound');
    expect(badCustom.ok).toBe(false);
    if (!badCustom.ok) expect(badCustom.error.code).toBe('InvalidArgument');
  });
});
