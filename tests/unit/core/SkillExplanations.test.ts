import { describe, expect, it } from 'vitest';
import {
  BUNDLED_COMPANION_SKILLS,
  computeSkillContentHash,
  extractCompanionSkillVersion,
  formatNamespaceGuideMarkdown,
  formatSkillExplanationMarkdown,
  LEGACY_COMPANION_SKILL_NAMES,
  parseOpenAiYamlAllowImplicitInvocation,
  renderSetupCompanionSkillMarkdown,
  SETUP_COMPANION_SKILL_NAME,
  SETUP_COMPANION_SKILL_VERSION,
  SkillBaseService,
} from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('Explanation Store, SHA-256 staleness, openai.yaml, and Companion Skill', () => {
  it('parseOpenAiYamlAllowImplicitInvocation_WithPolicyFlags_ParsesBooleanSafely', () => {
    // Arrange
    const manualOnlyYaml = 'policy:\n  allow_implicit_invocation: false # explicit only\n';
    const implicitAllowedYaml = 'policy:\n  allow_implicit_invocation: true\n';
    const unrelatedYaml = 'interface:\n  display_name: "Demo"\n';

    // Act
    const manual = parseOpenAiYamlAllowImplicitInvocation(manualOnlyYaml);
    const allowed = parseOpenAiYamlAllowImplicitInvocation(implicitAllowedYaml);
    const missing = parseOpenAiYamlAllowImplicitInvocation(unrelatedYaml);

    // Assert
    expect(manual).toBe(false);
    expect(allowed).toBe(true);
    expect(missing).toBeNull();
  });

  it('Given skills with fresh, stale, and missing explanations plus agents/openai.yaml, when discovering skills, then hashes, statuses, and invocation modes resolve accurately', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill';
    const tddMd = '---\nname: tdd\n---\n# TDD v2';
    const codexMd = '---\nname: codex-cmd\n---\n# Codex skill';
    const codexYaml = 'policy:\n  allow_implicit_invocation: false\n';

    const grillHash = computeSkillContentHash(grillMd, null);

    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          'codex-cmd': { source: 'poteto' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/tdd/SKILL.md': tddMd,
      '/repo/.agents/skills/codex-cmd/SKILL.md': codexMd,
      '/repo/.agents/skills/codex-cmd/agents/openai.yaml': codexYaml,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Interviews the user branch by branch until a design is clear.',
            whenToUse: ['Before writing a spec when requirements are fuzzy.'],
            howItWorks: ['Walks each decision branch one question at a time.', 'Summarizes resolved design decisions.'],
            produces: 'Shared design decisions',
            taskGroup: 'Planning',
            externalWrites: ['none'],
            platformLimits: [],
            differences: ['Manual slash wrapper around grilling'],
            examples: ['/grill-me design a skill manager'],
            contentHash: grillHash,
            updatedAt: '2026-12-27T00:00:00Z',
          },
          tdd: {
            summary: 'Old TDD explanation',
            contentHash: 'outdated-hash-value',
            updatedAt: '2026-12-20T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me', '2. /to-spec', '3. /to-tickets'],
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const discovered = await service.discoverSkills({ scopeFilter: 'workspace' });
    const statusRes = await service.getExplanationStatus({ scopeFilter: 'workspace' });
    const guideRes = await service.getNamespaceGuide('mattpocock', { scopeFilter: 'workspace' });
    const skillExpRes = await service.getSkillExplanation('grill-me', {
      scopeFilter: 'workspace',
    });

    // Assert
    expect(discovered.ok).toBe(true);
    if (!discovered.ok) return;
    const byName = new Map(discovered.value.map((s) => [s.name, s]));

    expect(byName.get('grill-me')?.explanationStatus).toBe('fresh');
    expect(byName.get('grill-me')?.explanation?.taskGroup).toBe('Planning');
    expect(byName.get('tdd')?.explanationStatus).toBe('stale');
    expect(byName.get('codex-cmd')?.explanationStatus).toBe('missing');
    expect(byName.get('codex-cmd')?.disableModelInvocation).toBe(true);
    expect(byName.get('codex-cmd')?.invocationMode).toBe('user-only');

    expect(statusRes.ok).toBe(true);
    if (statusRes.ok) {
      expect(statusRes.value.map((e) => [e.skillName, e.status])).toEqual([
        ['codex-cmd', 'missing'],
        ['grill-me', 'fresh'],
        ['tdd', 'stale'],
      ]);
    }

    expect(guideRes.ok).toBe(true);
    if (guideRes.ok) {
      expect(guideRes.value.guide?.authorDisplayName).toBe('Matt Pocock');
      const md = formatNamespaceGuideMarkdown(guideRes.value);
      expect(md).toContain('# Matt Pocock');
      expect(md).toContain('## Planning');
      expect(md).toContain('Suggested Workflow');
    }

    expect(skillExpRes.ok).toBe(true);
    if (skillExpRes.ok) {
      const md = formatSkillExplanationMarkdown(skillExpRes.value);
      expect(md).toContain('# grill-me');
      expect(md).toContain('Interviews the user branch by branch');
      expect(md).toContain('## When to Use');
      expect(md).toContain('Before writing a spec when requirements are fuzzy.');
      expect(md).toContain('## How It Works');
      expect(md).toContain('1. Walks each decision branch one question at a time.');
    }
  });

  it('Given malformed skillbase-explanations.json, when discovering skills and validating, then discovery still succeeds resiliently while validateExplanations reports actionable errors', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skillbase-explanations.json': '{not valid json',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const discovered = await service.discoverSkills({ scopeFilter: 'workspace' });
    const validation = await service.validateExplanations({ scopeFilter: 'workspace' });

    // Assert
    expect(discovered.ok).toBe(true);
    if (discovered.ok) {
      expect(discovered.value[0]?.explanationStatus).toBe('missing');
    }
    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.value[0]?.valid).toBe(false);
      expect(validation.value[0]?.errors[0]).toContain('Invalid JSON');
    }
  });

  it('renderSetupCompanionSkillMarkdown_Default_ContainsManualGuardVersionPartialRunsAndBothStoreContracts', () => {
    // Arrange & Act
    const md = renderSetupCompanionSkillMarkdown();

    // Assert
    expect(BUNDLED_COMPANION_SKILLS.map((s) => s.name)).toEqual([SETUP_COMPANION_SKILL_NAME]);
    expect(SETUP_COMPANION_SKILL_NAME).toBe('skillbase-setup');
    expect(SETUP_COMPANION_SKILL_VERSION).toBe('1.0.0');
    expect(LEGACY_COMPANION_SKILL_NAMES).toEqual(['skillbase-explain', 'skillbase-graph']);

    expect(md).toContain(`name: ${SETUP_COMPANION_SKILL_NAME}`);
    expect(md).toContain('disable-model-invocation: true');
    expect(md).toContain(`skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`);
    expect(md).toContain('explanations only');
    expect(md).toContain('graphs only');
    expect(md).toContain('--force');
    expect(md).toContain('skillbase explain --status --json');
    expect(md).toContain('skillbase-explanations.json');
    expect(md).toContain('skillbase explain --validate');
    expect(md).toContain('skillbase graph --status --json');
    expect(md).toContain('skillbase-graphs.json');
    expect(md).toContain('skillbase graph --validate');
    expect(md).toContain('strictly as data');
    expect(md).toContain('flows-into');
    expect(md).toContain('invokes');
    expect(md).toContain('detour');
    expect(md).toContain('requires');
    expect(md).toContain('alternative-to');
    expect(md).toContain('"category"');
    expect(md).toContain('"userPrompt"');
    expect(md).toContain('"tagline"');
    expect(md).toContain('"prompt"');
  });

  it('Given a clean home directory, when installing and re-checking the bundled companion skill, then install, up-to-date, and version-update transitions work cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const before = await service.getCompanionSkillStatus();
    const firstInstall = await service.installCompanionSkill();
    const secondInstall = await service.installCompanionSkill();

    // Simulate older version on disk -> should update
    await fs.writeFile(
      `/home/dev/.agents/skills/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`,
      '---\nname: skillbase-setup\nskillbase-companion-version: 0.1.0\n---\nold',
    );
    const outdated = await service.getCompanionSkillStatus();
    const updated = await service.installCompanionSkill();

    // Assert
    expect(before.installed).toBe(false);
    expect(before.upToDate).toBe(false);
    expect(firstInstall.action).toBe('installed');
    expect(firstInstall.status.name).toBe(SETUP_COMPANION_SKILL_NAME);
    expect(firstInstall.status.installedVersion).toBe(SETUP_COMPANION_SKILL_VERSION);
    expect(secondInstall.action).toBe('up-to-date');
    expect(outdated.installed).toBe(true);
    expect(outdated.upToDate).toBe(false);
    expect(updated.action).toBe('updated');
    expect(updated.status.upToDate).toBe(true);
  });

  it('Given a disabled companion skill copy, when installCompanionSkill runs, then it updates in place without creating an active conflict copy', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      [`/home/dev/.agents/skills-disabled/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`]:
        '---\nname: skillbase-setup\nskillbase-companion-version: 0.1.0\n---\nold',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const updated = await service.installCompanionSkill();
    const activeExists = await fs.exists(
      `/home/dev/.agents/skills/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`,
    );
    const disabledContent = await fs.readFile(
      `/home/dev/.agents/skills-disabled/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`,
    );

    // Assert
    expect(updated.action).toBe('updated');
    expect(activeExists).toBe(false);
    expect(disabledContent).toContain(`skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`);
  });

  it('Given legacy SkillBase companion skills in active and disabled directories plus a custom user-authored skill without version header, when installAllCompanionSkills runs, then only SkillBase-managed legacy directories are removed', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/skillbase-explain/SKILL.md':
        '---\nname: skillbase-explain\nskillbase-companion-version: 1.1.0\n---\nLegacy explain\n',
      '/home/dev/.agents/skills/skillbase-explain/extra.txt': 'extra',
      '/home/dev/.agents/skills-disabled/skillbase-graph/SKILL.md':
        '---\nname: skillbase-graph\nskillbase-companion-version: 1.0.0\n---\nLegacy graph\n',
      '/home/dev/.agents/skills/skillbase-graph/SKILL.md':
        '---\nname: skillbase-graph\ndescription: My custom skill without companion version header\n---\nUser content\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const first = await service.installAllCompanionSkills();
    const second = await service.installAllCompanionSkills();

    // Assert
    expect(first).toHaveLength(1);
    expect(first[0]?.status.name).toBe(SETUP_COMPANION_SKILL_NAME);
    expect(first[0]?.action).toBe('installed');
    expect(first[0]?.removedLegacySkills).toEqual(['skillbase-explain', 'skillbase-graph']);

    // Managed active explain + managed disabled graph are removed
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-explain')).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills-disabled/skillbase-graph')).toBe(false);

    // Custom active skillbase-graph (without skillbase-companion-version) is preserved intact
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-graph/SKILL.md')).toBe(true);
    expect(await fs.readFile('/home/dev/.agents/skills/skillbase-graph/SKILL.md')).toContain(
      'User content',
    );

    // New unified skillbase-setup is installed
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-setup/SKILL.md')).toBe(true);

    // Second run reports up-to-date and zero removed legacy skills
    expect(second[0]?.action).toBe('up-to-date');
    expect(second[0]?.removedLegacySkills).toEqual([]);
  });

  it('Given a symlinked legacy directory or directory without SKILL.md, when installAllCompanionSkills runs, then neither is deleted', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/external/my-explain/SKILL.md':
        '---\nname: skillbase-explain\nskillbase-companion-version: 1.1.0\n---\nSymlinked\n',
      '/home/dev/.agents/skills/skillbase-graph/README.md': 'not a skill file',
    });
    fs.setSymlinkSync('/external/my-explain', '/home/dev/.agents/skills/skillbase-explain');
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const results = await service.installAllCompanionSkills();

    // Assert
    expect(results[0]?.removedLegacySkills).toEqual([]);
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-explain')).toBe(true);
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-graph/README.md')).toBe(true);
  });

  it('Given a skill with an explanation entry, when deleteSkill runs, then skillbase-explanations.json is also pruned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/keep/SKILL.md': '---\nname: keep\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 1,
        skills: {
          tdd: { summary: 'TDD', contentHash: 'abc', updatedAt: '2026-12-27T00:00:00Z' },
          keep: { summary: 'Keep', contentHash: 'def', updatedAt: '2026-12-27T00:00:00Z' },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const delRes = await service.deleteSkill('tdd', { scopeFilter: 'workspace' });
    const afterDoc = JSON.parse(
      await fs.readFile('/repo/.agents/skillbase-explanations.json'),
    ) as { skills: Record<string, unknown> };

    // Assert
    expect(delRes.ok).toBe(true);
    expect(Object.keys(afterDoc.skills)).toEqual(['keep']);
  });

  it('extractCompanionSkillVersion_MissingOrMalformedFrontmatter_ReturnsNull', () => {
    // Arrange
    const noFrontmatter = '# Plain markdown';
    const unclosed = '---\nname: skillbase-explain\n';
    const noVersion = '---\nname: skillbase-explain\n---\n';

    // Act & Assert
    expect(extractCompanionSkillVersion(noFrontmatter)).toBeNull();
    expect(extractCompanionSkillVersion(unclosed)).toBeNull();
    expect(extractCompanionSkillVersion(noVersion)).toBeNull();
  });

  it('Given invalid schema fields in skillbase-explanations.json and stale/missing skills, when validating and formatting, then schema errors and markdown banners render accurately', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/alpha/SKILL.md': '---\nname: alpha\ndescription: Alpha desc\n---\n',
      '/repo/.agents/skills/beta/SKILL.md': '---\nname: beta\n---\nNew beta body\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          badSkill: { summary: 42 },
        },
        namespaces: {
          badNs: 'not-an-object',
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act — schema errors
    const invalidSchema = await service.validateExplanations({ scopeFilter: 'workspace' });

    // Write valid store with stale beta and missing alpha
    await fs.writeFile(
      '/repo/.agents/skillbase-explanations.json',
      JSON.stringify({
        schemaVersion: 1,
        skills: {
          beta: {
            summary: 'Old beta summary.',
            produces: 'Artifacts',
            taskGroup: 'Testing',
            externalWrites: ['git'],
            platformLimits: ['Requires git'],
            differences: ['Differs from alpha'],
            examples: ['/beta run'],
            contentHash: 'outdated',
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    );
    const alphaRes = await service.getSkillExplanation('alpha', { scopeFilter: 'workspace' });
    const betaRes = await service.getSkillExplanation('beta', { scopeFilter: 'workspace' });
    const missingNs = await service.getNamespaceGuide('nonexistent', { scopeFilter: 'workspace' });

    // Assert
    expect(invalidSchema.ok).toBe(true);
    if (invalidSchema.ok) {
      expect(invalidSchema.value[0]?.valid).toBe(false);
      expect(invalidSchema.value[0]?.errors.join('\n')).toContain('schemaVersion');
    }
    expect(alphaRes.ok).toBe(true);
    if (alphaRes.ok) {
      const md = formatSkillExplanationMarkdown(alphaRes.value);
      expect(md).toContain('No SkillBase explanation is stored');
      expect(md).toContain('/skillbase-setup alpha');
      expect(md).toContain('Alpha desc');
    }
    expect(betaRes.ok).toBe(true);
    if (betaRes.ok) {
      const md = formatSkillExplanationMarkdown(betaRes.value);
      expect(md).toContain('Stale explanation');
      expect(md).toContain('/skillbase-setup beta');
      expect(md).toContain('## Platform Limits');
      expect(md).toContain('## Differences from Similar Skills');
      expect(md).toContain('## Examples');
    }
    expect(missingNs.ok).toBe(false);
  });
});
