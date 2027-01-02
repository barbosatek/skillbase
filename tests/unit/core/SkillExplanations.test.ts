import { describe, expect, it } from 'vitest';
import {
  BUNDLED_COMPANION_SKILLS,
  computeSkillContentHash,
  ExplanationStore,
  extractCompanionSkillVersion,
  formatNamespaceGuideMarkdown,
  formatSkillExplanationMarkdown,
  parseOpenAiYamlAllowImplicitInvocation,
  renderSetupCompanionSkillMarkdown,
  serializeExplanations,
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

  it('Given skills with fresh, stale, and missing explanations plus agents/openai.yaml, when discovering skills, then hashes, statuses, workspace doc references, and invocation modes resolve accurately', async () => {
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
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Interviews the user branch by branch until a design is clear.',
            whenToUse: ['Before writing a spec when requirements are fuzzy.'],
            howItWorks: [
              'Walks each decision branch one question at a time.',
              'Summarizes resolved design decisions.',
            ],
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Loads canonical domain terms.' },
              { path: 'AGENTS.md', purpose: 'Checks workspace constraints.' },
            ],
            docsWritten: [
              { path: 'docs/specs/*.md', purpose: 'Captures agreed design decisions.' },
            ],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: ['Manual slash wrapper around grilling'],
            examples: ['/grill-me design a skill manager'],
            contentHash: grillHash,
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'mattpocock/skills/tdd': {
            summary: 'Old TDD explanation',
            docsRead: [],
            docsWritten: [],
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
    expect(byName.get('grill-me')?.explanation?.docsRead).toEqual([
      { path: 'AGENTS.md', purpose: 'Checks workspace constraints.' },
      { path: 'GLOSSARY.md', purpose: 'Loads canonical domain terms.' },
    ]);
    expect(byName.get('grill-me')?.explanation?.docsWritten).toEqual([
      { path: 'docs/specs/*.md', purpose: 'Captures agreed design decisions.' },
    ]);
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
      expect(md).toContain('## Reads');
      expect(md).toContain('`AGENTS.md` — Checks workspace constraints.');
      expect(md).toContain('`GLOSSARY.md` — Loads canonical domain terms.');
      expect(md).toContain('## Writes');
      expect(md).toContain('`docs/specs/*.md` — Captures agreed design decisions.');
      expect(md).not.toContain('Produces');
      expect(md).not.toContain('External Writes');
    }
  });

  it('ExplanationStore_ValidateAndFormat_CanonicalizesDocsAndRejectsLegacyOrInvalidFields', async () => {
    // Arrange
    const storePath = '/repo/.agents/skillbase-explanations.json';
    const fs = new InMemoryFileSystem({
      [storePath]: JSON.stringify({
        schemaVersion: 2,
        skills: {
          'unassigned/legacySkill': {
            summary: 'Legacy record',
            produces: 'Old artifact',
            externalWrites: ['none'],
            docsRead: [],
            docsWritten: [],
            contentHash: 'h1',
            updatedAt: '2026-12-31T00:00:00Z',
          },
          'unassigned/badDocs': {
            summary: 'Invalid docs record',
            docsRead: [
              'not-an-object',
              { path: '  ', purpose: 'Missing path' },
              { path: 'GLOSSARY.md', purpose: '   ' },
              { path: 'GLOSSARY.md', purpose: 'Duplicate path' },
            ],
            docsWritten: 'not-an-array',
            contentHash: 'h2',
            updatedAt: '2026-12-31T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const store = new ExplanationStore(fs);

    // Act — invalid validation
    const invalidRes = await store.validateAndFormat(storePath);

    // Act — valid unsorted doc entries & skills -> formatted deterministically
    await fs.writeFile(
      storePath,
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'unassigned/z-skill': {
            summary: '  Z skill summary  ',
            docsRead: [
              { path: '  GLOSSARY.md  ', purpose: '  Reads domain terms.  ' },
              { path: 'AGENTS.md', purpose: 'Reads workspace rules.' },
            ],
            docsWritten: [
              { path: 'docs/specs/*.md', purpose: 'Writes feature specs.' },
              { path: 'docs/adr/*.md', purpose: 'Records architecture decisions.' },
            ],
            contentHash: 'hash-z',
            updatedAt: '2026-12-31T00:00:00Z',
          },
          'unassigned/a-skill': {
            summary: 'A skill summary',
            docsRead: [],
            docsWritten: [],
            contentHash: 'hash-a',
            updatedAt: '2026-12-31T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    );
    const validRes = await store.validateAndFormat(storePath);
    const secondValidRes = await store.validateAndFormat(storePath);
    const written = await fs.readFile(storePath);
    const readAfter = await store.readResilient(storePath);

    // Assert
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('skills["unassigned/legacySkill"].produces'),
        expect.stringContaining('skills["unassigned/legacySkill"].externalWrites'),
        expect.stringContaining('skills["unassigned/badDocs"].docsRead[0] must be an object'),
        expect.stringContaining(
          'skills["unassigned/badDocs"].docsRead[1].path must be a non-empty string',
        ),
        expect.stringContaining(
          'skills["unassigned/badDocs"].docsRead[2].purpose must be a non-empty string',
        ),
        expect.stringContaining(
          'skills["unassigned/badDocs"].docsRead[3].path "GLOSSARY.md" is duplicated',
        ),
        expect.stringContaining('skills["unassigned/badDocs"].docsWritten must be an array'),
      ]),
    );

    expect(validRes).toEqual({ exists: true, valid: true, errors: [], formatted: true });
    expect(secondValidRes).toEqual({ exists: true, valid: true, errors: [], formatted: false });
    expect(written.indexOf('"unassigned/a-skill"')).toBeLessThan(
      written.indexOf('"unassigned/z-skill"'),
    );
    expect(written.indexOf('"AGENTS.md"')).toBeLessThan(written.indexOf('"GLOSSARY.md"'));
    expect(written.indexOf('"docs/adr/*.md"')).toBeLessThan(written.indexOf('"docs/specs/*.md"'));
    expect(readAfter.document.skills['unassigned/z-skill']?.docsRead).toEqual([
      { path: 'AGENTS.md', purpose: 'Reads workspace rules.' },
      { path: 'GLOSSARY.md', purpose: 'Reads domain terms.' },
    ]);
    expect(serializeExplanations(readAfter.document)).toBe(written);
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

  it('renderSetupCompanionSkillMarkdown_Default_ContainsV2WorkspaceDocContractAndNamespaceGraphRebuildRules', () => {
    // Arrange & Act
    const md = renderSetupCompanionSkillMarkdown();

    // Assert
    expect(BUNDLED_COMPANION_SKILLS.map((s) => s.name)).toEqual([SETUP_COMPANION_SKILL_NAME]);
    expect(SETUP_COMPANION_SKILL_NAME).toBe('skillbase-setup');
    expect(SETUP_COMPANION_SKILL_VERSION).toBe('3.0.0');

    expect(md).toContain(`name: ${SETUP_COMPANION_SKILL_NAME}`);
    expect(md).toContain('disable-model-invocation: true');
    expect(md).toContain(`skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`);
    expect(md).toContain('explanations only');
    expect(md).toContain('graphs only');
    expect(md).toContain('--force');
    expect(md).toContain('skillbase explain --status --json');
    expect(md).toContain('skillbase-explanations.json');
    expect(md).toContain('skillbase explain --validate');
    expect(md).toContain('"docsRead"');
    expect(md).toContain('"docsWritten"');
    expect(md).not.toContain('"produces"');
    expect(md).not.toContain('"externalWrites"');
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
      '---\nname: skillbase-setup\nskillbase-companion-version: 1.0.0\n---\nold',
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
      [`/home/dev/.agents/skills-disabled/unassigned/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`]:
        '---\nname: skillbase-setup\nskillbase-companion-version: 1.0.0\n---\nold',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const updated = await service.installCompanionSkill();
    const activeExists = await fs.exists(
      `/home/dev/.agents/skills/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`,
    );
    const disabledContent = await fs.readFile(
      `/home/dev/.agents/skills-disabled/unassigned/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`,
    );

    // Assert
    expect(updated.action).toBe('updated');
    expect(activeExists).toBe(false);
    expect(disabledContent).toContain(
      `skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`,
    );
  });

  it('Given installAllCompanionSkills runs twice, then skillbase-setup installs and reports up-to-date without legacy cleanup properties', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const first = await service.installAllCompanionSkills();
    const second = await service.installAllCompanionSkills();

    // Assert
    expect(first).toHaveLength(1);
    expect(first[0]?.status.name).toBe(SETUP_COMPANION_SKILL_NAME);
    expect(first[0]?.action).toBe('installed');
    expect('removedLegacySkills' in first[0]!).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-setup/SKILL.md')).toBe(true);
    expect(second[0]?.action).toBe('up-to-date');
  });

  it('Given a skill with an explanation entry, when deleteSkill runs, then skillbase-explanations.json is also pruned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/keep/SKILL.md': '---\nname: keep\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'unassigned/tdd': {
            summary: 'TDD',
            docsRead: [],
            docsWritten: [],
            contentHash: 'abc',
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'unassigned/keep': {
            summary: 'Keep',
            docsRead: [],
            docsWritten: [],
            contentHash: 'def',
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const delRes = await service.deleteSkill('tdd', { scopeFilter: 'workspace' });
    const afterDoc = JSON.parse(await fs.readFile('/repo/.agents/skillbase-explanations.json')) as {
      skills: Record<string, unknown>;
    };

    // Assert
    expect(delRes.ok).toBe(true);
    expect(Object.keys(afterDoc.skills)).toEqual(['unassigned/keep']);
  });

  it('extractCompanionSkillVersion_MissingOrMalformedFrontmatter_ReturnsNull', () => {
    // Arrange
    const noFrontmatter = '# Plain markdown';
    const unclosed = '---\nname: skillbase-setup\n';
    const noVersion = '---\nname: skillbase-setup\n---\n';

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
        schemaVersion: 1,
        skills: {
          'unassigned/badSkill': { summary: 42 },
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
        schemaVersion: 2,
        skills: {
          'unassigned/beta': {
            summary: 'Old beta summary.',
            docsRead: [{ path: 'TESTING_STANDARDS.md', purpose: 'Reads test conventions.' }],
            docsWritten: [{ path: 'docs/specs/*.md', purpose: 'Writes test notes.' }],
            taskGroup: 'Testing',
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
      expect(md).toContain('## Reads');
      expect(md).toContain('`TESTING_STANDARDS.md` — Reads test conventions.');
      expect(md).toContain('## Writes');
      expect(md).toContain('`docs/specs/*.md` — Writes test notes.');
      expect(md).toContain('## Platform Limits');
      expect(md).toContain('## Differences from Similar Skills');
      expect(md).toContain('## Examples');
    }
    expect(missingNs.ok).toBe(false);
  });

  it('ExplanationStore_MalformedRootsLegacyFieldsInvalidDocsAndReadFailures_ReportsExactErrorsAndWarnsSafely', async () => {
    // Arrange
    const { ExplanationStore } = await import('@skillbase/core');
    const fs = new InMemoryFileSystem({
      '/repo/.agents/non-object.json': '["not", "an", "object"]',
      '/repo/.agents/invalid-json.json': '{broken json',
      '/repo/.agents/bad-fields.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          unqualified: { summary: 'No slash', contentHash: 'h', docsRead: [], docsWritten: [] },
          'ns/notObj': 'string-entry',
          'ns/legacy': {
            summary: '',
            contentHash: '',
            produces: 'legacy',
            externalWrites: ['legacy'],
            docsRead: 'not-array',
            docsWritten: [{ path: '', purpose: '' }, 'bad-item'],
          },
        },
        namespaces: 'not-an-object',
      }),
      '/repo/.agents/bad-skills-type.json': JSON.stringify({
        schemaVersion: 2,
        skills: ['array-not-object'],
        namespaces: { 'ns/a': 'bad-guide' },
      }),
      '/repo/.agents/unreadable.json': '{}',
    });
    const origReadFile = fs.readFile.bind(fs);
    fs.readFile = async (filePath: string) => {
      if (filePath.endsWith('unreadable.json')) {
        throw new Error('EACCES: permission denied');
      }
      return origReadFile(filePath);
    };
    const store = new ExplanationStore(fs);
    const pruneWarnings: string[] = [];

    // Act
    const resilientArray = await store.readResilient('/repo/.agents/non-object.json');
    const resilientReadErr = await store.readResilient('/repo/.agents/unreadable.json');
    const validateArray = await store.validateAndFormat('/repo/.agents/non-object.json');
    const validateBroken = await store.validateAndFormat('/repo/.agents/invalid-json.json');
    const validateReadErr = await store.validateAndFormat('/repo/.agents/unreadable.json');
    const validateFields = await store.validateAndFormat('/repo/.agents/bad-fields.json');
    const validateTypes = await store.validateAndFormat('/repo/.agents/bad-skills-type.json');
    const prunedBroken = await store.pruneSkills(
      '/repo/.agents/invalid-json.json',
      new Set(['ns/a']),
      pruneWarnings,
    );

    // Assert
    expect(resilientArray.warning).toContain('must be a JSON object');
    expect(resilientReadErr.warning).toContain('Could not read explanations file');
    expect(validateArray.valid).toBe(false);
    expect(validateArray.errors[0]).toContain('JSON object');
    expect(validateBroken.valid).toBe(false);
    expect(validateBroken.errors[0]).toContain('Invalid JSON');
    expect(validateReadErr.valid).toBe(false);
    expect(validateReadErr.errors[0]).toContain('Failed to read');

    const fieldErrors = validateFields.errors.join('\n');
    expect(validateFields.valid).toBe(false);
    expect(fieldErrors).toContain('namespace-qualified ID');
    expect(fieldErrors).toContain('skills["ns/notObj"] must be an object');
    expect(fieldErrors).toContain('produces is no longer supported');
    expect(fieldErrors).toContain('externalWrites is no longer supported');
    expect(fieldErrors).toContain('summary must be a non-empty string');
    expect(fieldErrors).toContain('contentHash must be a non-empty string');
    expect(fieldErrors).toContain('Field "namespaces" must be an object');

    const typeErrors = validateTypes.errors.join('\n');
    expect(validateTypes.valid).toBe(false);
    expect(typeErrors).toContain('Field "skills" must be an object');
    expect(typeErrors).toContain('namespaces["ns/a"] must be an object');

    expect(prunedBroken).toBe(false);
    expect(pruneWarnings).toHaveLength(1);
    expect(pruneWarnings[0]).toContain('Invalid JSON');
  });
});
