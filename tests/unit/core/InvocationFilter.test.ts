import { describe, expect, it } from 'vitest';
import {
  deriveInvocationMode,
  matchesInvocationFilter,
  parseSkillFrontmatter,
  SkillBaseService,
} from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('Invocation metadata parsing and filtering', () => {
  it('parseSkillFrontmatter_WithInvocationBooleansAndComments_ParsesCaseInsensitivelyWithDefaults', () => {
    // Arrange
    const defaultMd = '---\nname: tdd\n---\n';
    const userOnlyMd =
      '---\nname: grill-me\nDisable-Model-Invocation: true # manual slash command\n---\n';
    const modelOnlyMd = '---\nname: background\nUser-Invocable: FALSE\n---\n';
    const neitherMd =
      '---\nname: muted\nuser-invocable: false\ndisable-model-invocation: TRUE\n---\n';

    // Act
    const def = parseSkillFrontmatter(defaultMd);
    const userOnly = parseSkillFrontmatter(userOnlyMd);
    const modelOnly = parseSkillFrontmatter(modelOnlyMd);
    const neither = parseSkillFrontmatter(neitherMd);

    // Assert
    expect(def.userInvocable).toBe(true);
    expect(def.disableModelInvocation).toBe(false);
    expect(userOnly.userInvocable).toBe(true);
    expect(userOnly.disableModelInvocation).toBe(true);
    expect(modelOnly.userInvocable).toBe(false);
    expect(modelOnly.disableModelInvocation).toBe(false);
    expect(neither.userInvocable).toBe(false);
    expect(neither.disableModelInvocation).toBe(true);
  });

  it('deriveInvocationMode_AllBooleanCombinations_ReturnsCanonicalMode', () => {
    // Arrange
    const inputs: Array<[boolean, boolean]> = [
      [true, false],
      [true, true],
      [false, false],
      [false, true],
    ];

    // Act
    const modes = inputs.map(([userInvocable, disableModel]) =>
      deriveInvocationMode(userInvocable, disableModel),
    );

    // Assert
    expect(modes).toEqual(['both', 'user-only', 'model-only', 'none']);
  });

  it('matchesInvocationFilter_AcrossAllModesAndFilters_MatchesExpectedSubset', () => {
    // Arrange
    const skills = [
      { name: 'both', userInvocable: true, disableModelInvocation: false },
      { name: 'user-only', userInvocable: true, disableModelInvocation: true },
      { name: 'model-only', userInvocable: false, disableModelInvocation: false },
      { name: 'none', userInvocable: false, disableModelInvocation: true },
    ];

    // Act
    const allNames = skills.filter((s) => matchesInvocationFilter(s, 'all')).map((s) => s.name);
    const userOnlyNames = skills
      .filter((s) => matchesInvocationFilter(s, 'user-only'))
      .map((s) => s.name);
    const userInvocableNames = skills
      .filter((s) => matchesInvocationFilter(s, 'user-invocable'))
      .map((s) => s.name);
    const modelInvocableNames = skills
      .filter((s) => matchesInvocationFilter(s, 'model-invocable'))
      .map((s) => s.name);

    // Assert
    expect(allNames).toEqual(['both', 'user-only', 'model-only', 'none']);
    expect(userOnlyNames).toEqual(['user-only']);
    expect(userInvocableNames).toEqual(['both', 'user-only']);
    expect(modelInvocableNames).toEqual(['both', 'model-only']);
  });

  it('Given skills with mixed invocation modes in a namespace and set, when filtering discovery and running batch toggles with invocationFilter, then only matching skills are returned and toggled', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          internal: { source: 'mattpocock/skills' },
          muted: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: {
          workflow: [
            'mattpocock/skills/grill-me',
            'mattpocock/skills/tdd',
            'mattpocock/skills/internal',
          ],
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/internal/SKILL.md': '---\nname: internal\nuser-invocable: false\n---\n',
      '/repo/.agents/skills/muted/SKILL.md':
        '---\nname: muted\nuser-invocable: false\ndisable-model-invocation: true\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const userOnlyRes = await service.discoverSkills({ invocationFilter: 'user-only' });
    const userInvocableRes = await service.discoverSkills({ invocationFilter: 'user-invocable' });
    const modelInvocableRes = await service.discoverSkills({ invocationFilter: 'model-invocable' });
    const disableNsRes = await service.disableNamespace('mattpocock', {
      invocationFilter: 'user-only',
    });
    const enableSetRes = await service.enableSet('workflow', {
      invocationFilter: 'user-only',
    });

    // Assert
    expect(userOnlyRes.ok).toBe(true);
    if (userOnlyRes.ok) {
      expect(userOnlyRes.value.map((s) => [s.name, s.invocationMode])).toEqual([
        ['grill-me', 'user-only'],
      ]);
    }

    expect(userInvocableRes.ok).toBe(true);
    if (userInvocableRes.ok) {
      expect(userInvocableRes.value.map((s) => s.name)).toEqual(['grill-me', 'tdd']);
    }

    expect(modelInvocableRes.ok).toBe(true);
    if (modelInvocableRes.ok) {
      expect(modelInvocableRes.value.map((s) => s.name)).toEqual(['internal', 'tdd']);
    }

    expect(disableNsRes.ok).toBe(true);
    if (disableNsRes.ok) {
      expect(disableNsRes.value.succeeded.map((o) => o.skillName)).toEqual(['grill-me']);
    }
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/internal/SKILL.md')).toBe(true);

    expect(enableSetRes.ok).toBe(true);
    if (enableSetRes.ok) {
      expect(enableSetRes.value.succeeded.map((o) => o.skillName)).toEqual(['grill-me']);
    }
    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(true);
  });

  it('Given an existing namespace with zero skills matching invocationFilter, when disableNamespace runs, then it succeeds with zero changes instead of returning NamespaceNotFound', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const result = await service.disableNamespace('mattpocock', {
      invocationFilter: 'user-only',
    });

    // Assert
    expect(result).toEqual({
      ok: true,
      value: { succeeded: [], skipped: [], conflicts: [], warnings: [] },
    });
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
  });
});
