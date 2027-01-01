import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AGENT_SKILLS_ADAPTER_ID,
  AgentSkillsAdapter,
  HarnessAdapterRegistry,
  ManifestStore,
  parseSkillFrontmatter,
  serializeManifest,
  serializeUserConfig,
  SkillBaseService,
} from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('FrontmatterParser', () => {
  it('parseSkillFrontmatter_WithValidMetadataBlock_ExtractsFields', () => {
    // Arrange
    const markdown = [
      '---',
      'name: tdd',
      'description: "Test-driven development"',
      'metadata:',
      '  author: mattpocock',
      '  source: mattpocock/skills',
      '---',
      '# TDD',
    ].join('\n');

    // Act
    const parsed = parseSkillFrontmatter(markdown);

    // Assert
    expect(parsed).toEqual({
      name: 'tdd',
      description: 'Test-driven development',
      author: 'mattpocock',
      source: 'mattpocock/skills',
      userInvocable: true,
      disableModelInvocation: false,
    });
  });

  it('parseSkillFrontmatter_WithoutFrontmatter_ReturnsNullFields', () => {
    // Arrange
    const markdown = '# Plain markdown without YAML frontmatter\n';

    // Act
    const parsed = parseSkillFrontmatter(markdown);

    // Assert
    expect(parsed).toEqual({
      name: null,
      description: null,
      author: null,
      source: null,
      userInvocable: true,
      disableModelInvocation: false,
    });
  });

  it('parseSkillFrontmatter_WithUnclosedFrontmatter_ReturnsNullFields', () => {
    // Arrange
    const markdown = '---\nname: broken\n# no closing fence';

    // Act
    const parsed = parseSkillFrontmatter(markdown);

    // Assert
    expect(parsed).toEqual({
      name: null,
      description: null,
      author: null,
      source: null,
      userInvocable: true,
      disableModelInvocation: false,
    });
  });

  it('parseSkillFrontmatter_WithTopLevelAuthorAndComments_PrefersTopLevelFields', () => {
    // Arrange
    const markdown = [
      '---',
      '# comment line',
      "author: 'poteto'",
      'source: poteto/skills',
      'invalid-line-without-colon',
      'empty:',
      'metadata:',
      '  ignored-without-colon',
      '  author: ignored-fallback',
      '---',
    ].join('\n');

    // Act
    const parsed = parseSkillFrontmatter(markdown);

    // Assert
    expect(parsed.author).toBe('poteto');
    expect(parsed.source).toBe('poteto/skills');
  });
});

describe('ManifestStore', () => {
  it('serializeManifest_UnsortedKeysAndDuplicateSkills_ProducesDeterministicSortedJson', () => {
    // Arrange
    const manifest = {
      schemaVersion: 2 as const,
      namespaces: { zebra: 'poteto', alpha: 'mattpocock' },
      activeProvenance: {},
      sets: {
        work: ['poteto/z-skill', 'mattpocock/a-skill', 'mattpocock/a-skill'],
        frontend: ['unassigned/react'],
      },
    };

    // Act
    const serialized = serializeManifest(manifest);

    // Assert
    expect(serialized).toBe(
      `${JSON.stringify(
        {
          schemaVersion: 2,
          namespaces: { alpha: 'mattpocock', zebra: 'poteto' },
          activeProvenance: {},
          sets: {
            frontend: ['unassigned/react'],
            work: ['mattpocock/a-skill', 'poteto/z-skill'],
          },
        },
        null,
        2,
      )}\n`,
    );
  });

  it('readManifest_WhenMissing_ReturnsEmptyManifest', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const store = new ManifestStore(fs);

    // Act
    const result = await store.readManifest('/repo/.agents/skillbase.json');

    // Assert
    expect(result).toEqual({
      ok: true,
      value: { schemaVersion: 2, namespaces: {}, activeProvenance: {}, sets: {} },
    });
  });

  it('readManifest_WithInvalidJsonOrSchema_ReturnsInvalidManifestError', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/a.json': '{not json',
      '/b.json': '[]',
      '/c.json': JSON.stringify({ namespaces: 'bad' }),
      '/d.json': JSON.stringify({ sets: 'bad' }),
      '/e.json': JSON.stringify({ sets: { work: [123] } }),
    });
    const store = new ManifestStore(fs);

    // Act & Assert
    for (const filePath of ['/a.json', '/b.json', '/c.json', '/d.json', '/e.json']) {
      const result = await store.readManifest(filePath);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('InvalidManifest');
      }
    }
  });

  it('writeAndReadManifest_RoundTrip_PreservesNormalizedData', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const store = new ManifestStore(fs);

    // Act
    await store.writeManifest('/repo/.agents/skillbase.json', {
      schemaVersion: 2,
      namespaces: { tdd: 'mattpocock' },
      activeProvenance: { tdd: { namespace: 'mattpocock', contentHash: 'abc' } },
      sets: { core: ['mattpocock/tdd'] },
    });
    const result = await store.readManifest('/repo/.agents/skillbase.json');

    // Assert
    expect(result).toEqual({
      ok: true,
      value: {
        schemaVersion: 2,
        namespaces: { tdd: 'mattpocock' },
        activeProvenance: { tdd: { namespace: 'mattpocock', contentHash: 'abc' } },
        sets: { core: ['mattpocock/tdd'] },
      },
    });
  });

  it('readAndWriteUserConfig_RoundTripAndValidation_HandlesValidAndInvalidConfig', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/bad-json.json': '{',
      '/not-obj.json': '"str"',
      '/bad-scopes.json': JSON.stringify({ customScopes: 'nope' }),
    });
    const store = new ManifestStore(fs);

    // Act
    const emptyRes = await store.readUserConfig('/missing.json');
    await store.writeUserConfig('/good.json', {
      schemaVersion: 1,
      customScopes: [
        { name: 'work', path: '/tmp/work-skills' },
        { name: 'alpha', path: '/tmp/alpha-skills' },
      ],
    });
    const goodRes = await store.readUserConfig('/good.json');
    const serialized = serializeUserConfig({
      schemaVersion: 1,
      customScopes: [
        { name: 'b', path: '/b' },
        { name: 'a', path: '/a' },
      ],
    });

    // Assert
    expect(emptyRes).toEqual({ ok: true, value: { schemaVersion: 1, customScopes: [] } });
    expect(goodRes.ok).toBe(true);
    if (goodRes.ok) {
      expect(goodRes.value.customScopes.map((s) => s.name)).toEqual(['alpha', 'work']);
    }
    expect(serialized.indexOf('"a"')).toBeLessThan(serialized.indexOf('"b"'));

    for (const badPath of ['/bad-json.json', '/not-obj.json', '/bad-scopes.json']) {
      const badRes = await store.readUserConfig(badPath);
      expect(badRes.ok).toBe(false);
      if (!badRes.ok) {
        expect(badRes.error.code).toBe('InvalidConfig');
      }
    }
  });
});

describe('AgentSkillsAdapter & HarnessAdapterRegistry', () => {
  it('parseLockfile_WithValidAndInvalidLockfiles_ExtractsSourcesSafely', () => {
    // Arrange
    const adapter = new AgentSkillsAdapter();
    const validLockfile = JSON.stringify({
      skills: {
        tdd: { source: 'mattpocock/skills', sourceType: 'github' },
        empty: { source: '   ' },
        malformed: 'not-an-object',
      },
    });

    // Act
    const valid = adapter.parseLockfile(validLockfile);
    const invalidJson = adapter.parseLockfile('{bad');
    const missingSkills = adapter.parseLockfile('{}');

    // Assert
    expect(valid).toEqual({ tdd: { source: 'mattpocock/skills', sourceType: 'github' } });
    expect(invalidJson).toEqual({});
    expect(missingSkills).toEqual({});
  });

  it('createScope_ForCustomKind_UsesSiblingDisabledDirectory', () => {
    // Arrange
    const adapter = new AgentSkillsAdapter();
    const registry = new HarnessAdapterRegistry([adapter]);

    // Act
    const scope = adapter.createScope({
      id: 'custom:shared',
      kind: 'custom',
      label: 'custom:shared',
      rootDir: '/Users/dev/dotfiles/skills',
    });

    // Assert
    expect(registry.get(AGENT_SKILLS_ADAPTER_ID)).toBe(adapter);
    expect(registry.list()).toHaveLength(1);
    expect(scope.activeDir).toBe(path.resolve('/Users/dev/dotfiles/skills'));
    expect(scope.disabledDir).toBe(path.resolve('/Users/dev/dotfiles/skills-disabled'));
  });
});

describe('SkillBaseService discovery', () => {
  it('Given active, disabled, conflicted, and symlinked skills across Workspace and Global scopes, when discoverSkills runs, then it reports accurate statuses and paths', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/global-skill/SKILL.md':
        '---\nname: global-skill\ndescription: Global helper\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: TDD workflow\n---\n',
      '/repo/.agents/skills-disabled/unassigned/old-skill/SKILL.md':
        '---\nname: old-skill\ndescription: Disabled skill\n---\n',
      '/repo/.agents/skills/dup-skill/SKILL.md':
        '---\nname: dup-skill\ndescription: Active copy\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup-skill/SKILL.md':
        '---\nname: dup-skill\ndescription: Disabled copy\n---\n',
      '/repo/.agents/skills/.hidden/SKILL.md': '---\nname: hidden\n---\n',
      '/repo/.agents/skills/not-a-skill/README.md': '# Missing SKILL.md',
      '/repo/.agents/skills/plain-file.txt': 'ignored',
      '/repo/shared/linked-target/SKILL.md':
        '---\nname: linked-skill\ndescription: Linked via relative symlink\n---\n',
    });
    fs.setSymlinkSync('../../shared/linked-target', '/repo/.agents/skills/linked-skill');

    const service = new SkillBaseService({
      fs,
      homeDir: '/home/dev',
      cwd: '/repo',
    });

    // Act
    const result = await service.discoverSkills();

    // Assert
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const byKey = new Map(
      result.value.map((s) => [`${s.scopeKind}:${s.name}:${s.physicalState}`, s]),
    );
    expect(byKey.size).toBe(6);

    expect(byKey.get('global:global-skill:active')?.status).toBe('enabled');
    expect(byKey.get('global:global-skill:active')?.description).toBe('Global helper');
    expect(byKey.get('workspace:tdd:active')?.status).toBe('enabled');
    expect(byKey.get('workspace:old-skill:disabled')?.status).toBe('disabled');
    expect(byKey.get('workspace:dup-skill:active')?.status).toBe('conflict');
    expect(byKey.get('workspace:dup-skill:disabled')?.status).toBe('conflict');
    expect(byKey.get('workspace:linked-skill:active')?.isSymlink).toBe(true);
    expect(byKey.get('workspace:linked-skill:active')?.description).toBe(
      'Linked via relative symlink',
    );
  });

  it('Given scopeFilter is global, when discoverSkills runs, then only global skills are returned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/g1/SKILL.md': '---\nname: g1\n---\n',
      '/repo/.agents/skills/w1/SKILL.md': '---\nname: w1\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const result = await service.discoverSkills({ scopeFilter: 'global' });

    // Assert
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.map((s) => s.name)).toEqual(['g1']);
    }
  });

  it('Given cwd equals homeDir, when listScopes runs, then global scope is not duplicated as workspace', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/home/dev' });

    // Act
    const result = await service.listScopes();

    // Assert
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0]?.kind).toBe('global');
    }
  });
});
