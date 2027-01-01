import { describe, expect, it } from 'vitest';
import {
  matchesNamespace,
  normalizeNamespace,
  resolveProvenance,
  SkillBaseService,
} from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('ProvenanceResolver', () => {
  it('normalizeNamespace_WithGitHubUrlsAndSlugs_NormalizesCleanly', () => {
    // Arrange & Act & Assert
    expect(normalizeNamespace('https://github.com/mattpocock/skills.git')).toBe(
      'mattpocock/skills',
    );
    expect(normalizeNamespace('https://github.com/poteto/agent-skills')).toBe(
      'poteto/agent-skills',
    );
    expect(normalizeNamespace('  mattpocock/skills  ')).toBe('mattpocock/skills');
    expect(normalizeNamespace('/poteto/')).toBe('poteto');
    expect(normalizeNamespace('   ')).toBeNull();
  });

  it('matchesNamespace_WithExactOwnerPrefixAndWildcard_MatchesAsExpected', () => {
    // Arrange & Act & Assert
    expect(matchesNamespace('mattpocock/skills', 'mattpocock')).toBe(true);
    expect(matchesNamespace('mattpocock/skills', 'mattpocock/*')).toBe(true);
    expect(matchesNamespace('mattpocock/skills', 'mattpocock/skills')).toBe(true);
    expect(matchesNamespace('mattpocock/skills', 'poteto')).toBe(false);
    expect(matchesNamespace(null, 'unassigned')).toBe(true);
    expect(matchesNamespace(null, 'mattpocock')).toBe(false);
    expect(matchesNamespace('poteto', '  ')).toBe(false);
  });

  it('resolveProvenance_PrecedenceOrder_ManifestBeatsLockfileBeatsFrontmatter', () => {
    // Arrange
    const lockfileEntries = {
      a: { source: 'mattpocock/skills' },
      b: { source: 'mattpocock/skills' },
    };
    const manifest = {
      schemaVersion: 2 as const,
      namespaces: { a: 'custom-owner' },
      activeProvenance: {},
      sets: {},
    };
    const frontmatter = {
      name: null,
      description: null,
      author: 'poteto',
      source: null,
      userInvocable: true,
      disableModelInvocation: false,
    };

    // Act
    const fromManifest = resolveProvenance({
      skillName: 'a',
      manifest,
      lockfileEntries,
      frontmatter,
    });
    const fromLockfile = resolveProvenance({
      skillName: 'b',
      manifest,
      lockfileEntries,
      frontmatter,
    });
    const fromFrontmatter = resolveProvenance({
      skillName: 'c',
      manifest,
      lockfileEntries,
      frontmatter,
    });
    const unassigned = resolveProvenance({
      skillName: 'd',
      manifest,
      lockfileEntries,
      frontmatter: {
        name: null,
        description: null,
        author: null,
        source: null,
        userInvocable: true,
        disableModelInvocation: false,
      },
    });

    // Assert
    expect(fromManifest).toEqual({ namespace: 'custom-owner', source: 'manifest' });
    expect(fromLockfile).toEqual({ namespace: 'mattpocock/skills', source: 'lockfile' });
    expect(fromFrontmatter).toEqual({ namespace: 'poteto', source: 'frontmatter' });
    expect(unassigned).toEqual({ namespace: null, source: 'unassigned' });
  });
});

describe('SkillBaseService provenance and manual namespaces', () => {
  it('Given lockfile, frontmatter, and manifest overrides, when discoverSkills runs, then each skill resolves the expected namespace and source', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills', sourceType: 'github' },
          'grill-me': { source: 'mattpocock/skills', sourceType: 'github' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: { 'grill-me': 'team/custom' },
        activeProvenance: {},
        sets: {},
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
      '/repo/.agents/skills/poteto-skill/SKILL.md':
        '---\nname: poteto-skill\nmetadata:\n  author: poteto\n---\n',
      '/repo/.agents/skills/local-only/SKILL.md': '---\nname: local-only\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const allRes = await service.discoverSkills();
    const filteredRes = await service.discoverSkills({ namespaceFilter: 'mattpocock' });

    // Assert
    expect(allRes.ok).toBe(true);
    if (!allRes.ok) {
      return;
    }
    const byName = new Map(allRes.value.map((s) => [s.name, s]));
    expect(byName.get('tdd')?.namespace).toBe('mattpocock/skills');
    expect(byName.get('tdd')?.namespaceSource).toBe('lockfile');
    expect(byName.get('grill-me')?.namespace).toBe('team/custom');
    expect(byName.get('grill-me')?.namespaceSource).toBe('manifest');
    expect(byName.get('poteto-skill')?.namespace).toBe('poteto');
    expect(byName.get('poteto-skill')?.namespaceSource).toBe('frontmatter');
    expect(byName.get('local-only')?.namespace).toBeNull();
    expect(byName.get('local-only')?.namespaceSource).toBe('unassigned');

    expect(filteredRes.ok).toBe(true);
    if (filteredRes.ok) {
      expect(filteredRes.value.map((s) => s.name)).toEqual(['tdd']);
    }
  });

  it('Given a discovered skill, when setNamespace and clearNamespace run, then deterministic skillbase.json is updated and fallback provenance returns', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/alpha/SKILL.md': '---\nname: alpha\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const set1 = await service.setNamespace('tdd', 'personal');
    const set2 = await service.setNamespace('alpha', 'poteto');
    const rawManifest = await fs.readFile('/repo/.agents/skillbase.json');
    const cleared = await service.clearNamespace('tdd');

    // Assert
    expect(set1.ok).toBe(true);
    if (set1.ok) {
      expect(set1.value.namespace).toBe('personal');
      expect(set1.value.namespaceSource).toBe('manifest');
    }
    expect(set2.ok).toBe(true);
    expect(rawManifest.indexOf('"alpha"')).toBeLessThan(rawManifest.indexOf('"tdd"'));

    expect(cleared.ok).toBe(true);
    if (cleared.ok) {
      expect(cleared.value.namespace).toBe('mattpocock/skills');
      expect(cleared.value.namespaceSource).toBe('lockfile');
    }
  });

  it('Given invalid namespace, missing skill, unknown scope, or invalid manifest, when namespace APIs run, then typed domain errors are returned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/broken/.agents/skillbase.json': '{invalid',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const brokenService = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/broken' });

    // Act
    const emptyNs = await service.setNamespace('tdd', '   ');
    const missingSkill = await service.setNamespace('missing', 'poteto');
    const missingScope = await service.clearNamespace('tdd', { scopeFilter: 'nonexistent' });
    const invalidManifest = await brokenService.discoverSkills();

    // Assert
    expect(emptyNs.ok).toBe(false);
    if (!emptyNs.ok) expect(emptyNs.error.code).toBe('InvalidArgument');
    expect(missingSkill.ok).toBe(false);
    if (!missingSkill.ok) expect(missingSkill.error.code).toBe('SkillNotFound');
    expect(missingScope.ok).toBe(false);
    if (!missingScope.ok) expect(missingScope.error.code).toBe('ScopeNotFound');
    expect(invalidManifest.ok).toBe(false);
    if (!invalidManifest.ok) expect(invalidManifest.error.code).toBe('InvalidManifest');
  });
});
