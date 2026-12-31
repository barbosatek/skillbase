import { describe, expect, it } from 'vitest';
import { runCli } from '@skillbase/cli';
import { computeSkillContentHash, SkillBaseService } from '@skillbase/core';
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

describe('CLI setup-skill and explain commands', () => {
  it('Given a clean home directory, when setup-skill runs twice, then it installs skillbase-setup and then reports up-to-date', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const first = createCapturedIo();
    const firstCode = await runCli(['setup-skill'], { service, io: first.io });

    const second = createCapturedIo();
    const secondCode = await runCli(['setup-skill', '--json'], { service, io: second.io });

    // Assert
    expect(firstCode).toBe(0);
    expect(first.getStdout()).toContain('Installed companion skill skillbase-setup');
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-setup/SKILL.md')).toBe(true);

    expect(secondCode).toBe(0);
    const secondJson = JSON.parse(second.getStdout()) as {
      action: string;
      removedLegacySkills: string[];
    };
    expect(secondJson.action).toBe('up-to-date');
    expect(secondJson.removedLegacySkills).toEqual([]);
  });

  it('Given legacy managed skills and a custom user skill, when setup-skill runs in human and JSON modes, then removed legacy skills are reported and custom skills stay intact', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/skillbase-explain/SKILL.md':
        '---\nname: skillbase-explain\nskillbase-companion-version: 1.1.0\n---\nlegacy',
      '/home/dev/.agents/skills/skillbase-graph/SKILL.md':
        '---\nname: skillbase-graph\ndescription: Custom graph skill\n---\nkeep me',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act — human output
    const human = createCapturedIo();
    const humanCode = await runCli(['setup-skill'], { service, io: human.io });

    // Re-add a managed disabled legacy graph skill to verify JSON cleanup reporting
    await fs.writeFile(
      '/home/dev/.agents/skills-disabled/skillbase-graph/SKILL.md',
      '---\nname: skillbase-graph\nskillbase-companion-version: 1.0.0\n---\nlegacy disabled',
    );
    const jsonIo = createCapturedIo();
    const jsonCode = await runCli(['setup-skill', '--json'], { service, io: jsonIo.io });

    // Assert
    expect(humanCode).toBe(0);
    expect(human.getStdout()).toContain('Installed companion skill skillbase-setup');
    expect(human.getStdout()).toContain('Removed legacy companion skill: skillbase-explain.');
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-explain')).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-graph/SKILL.md')).toBe(true);

    expect(jsonCode).toBe(0);
    const parsed = JSON.parse(jsonIo.getStdout()) as {
      action: string;
      removedLegacySkills: string[];
    };
    expect(parsed.action).toBe('up-to-date');
    expect(parsed.removedLegacySkills).toEqual(['skillbase-graph']);
    expect(await fs.exists('/home/dev/.agents/skills-disabled/skillbase-graph')).toBe(false);
  });

  it('Given skills with fresh, stale, and missing explanations, when explain runs with skill, namespace, --status, and --validate, then outputs and exit codes match expectations', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n';
    const grillHash = computeSkillContentHash(grillMd, null);
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Runs a structured design interview.',
            produces: 'Resolved design decisions',
            taskGroup: 'Planning',
            externalWrites: ['none'],
            platformLimits: ['Manual slash command'],
            differences: ['Wrapper around grilling'],
            examples: ['/grill-me design a CLI'],
            contentHash: grillHash,
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me', '2. /to-spec'],
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const skillIo = createCapturedIo();
    const skillCode = await runCli(['explain', 'grill-me', '--scope', 'workspace'], {
      service,
      io: skillIo.io,
    });

    const nsIo = createCapturedIo();
    const nsCode = await runCli(['explain', 'mattpocock', '--scope', 'workspace'], {
      service,
      io: nsIo.io,
    });

    const statusIo = createCapturedIo();
    const statusCode = await runCli(['explain', '--status', '--scope', 'workspace', '--json'], {
      service,
      io: statusIo.io,
    });

    const validIo = createCapturedIo();
    const validCode = await runCli(['explain', '--validate', '--scope', 'workspace'], {
      service,
      io: validIo.io,
    });

    await fs.writeFile('/repo/.agents/skillbase-explanations.json', '{broken');
    const invalidIo = createCapturedIo();
    const invalidCode = await runCli(['explain', '--validate', '--scope', 'workspace'], {
      service,
      io: invalidIo.io,
    });

    const missingTargetIo = createCapturedIo();
    const missingTargetCode = await runCli(['explain'], { service, io: missingTargetIo.io });

    // Assert
    expect(skillCode).toBe(0);
    expect(skillIo.getStdout()).toContain('Runs a structured design interview.');
    expect(nsCode).toBe(0);
    expect(nsIo.getStdout()).toContain('# Matt Pocock');
    expect(nsIo.getStdout()).toContain('## Planning');
    expect(statusCode).toBe(0);
    const statusEntries = (
      JSON.parse(statusIo.getStdout()) as {
        entries: Array<{ skillName: string; status: string }>;
      }
    ).entries;
    expect(statusEntries.map((e) => [e.skillName, e.status])).toEqual([
      ['grill-me', 'fresh'],
      ['tdd', 'missing'],
    ]);
    expect(validCode).toBe(0);
    expect(validIo.getStdout()).toContain('valid');
    expect(invalidCode).toBe(1);
    expect(invalidIo.getStderr()).toContain('Invalid JSON');
    expect(missingTargetCode).toBe(1);
  });

  it('Given outdated companion skill and JSON/human explain options, when setup-skill and explain run, then all branches format correctly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/skillbase-setup/SKILL.md':
        '---\nname: skillbase-setup\nskillbase-companion-version: 0.9.0\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const updateIo = createCapturedIo();
    const updateCode = await runCli(['setup-skill'], { service, io: updateIo.io });

    const upToDateIo = createCapturedIo();
    const upToDateCode = await runCli(['setup-skill'], { service, io: upToDateIo.io });

    const statusHumanIo = createCapturedIo();
    const statusHumanCode = await runCli(['explain', '--status', '--scope', 'workspace'], {
      service,
      io: statusHumanIo.io,
    });

    const skillJsonIo = createCapturedIo();
    const skillJsonCode = await runCli(['explain', 'grill-me', '--scope', 'workspace', '--json'], {
      service,
      io: skillJsonIo.io,
    });

    const nsJsonIo = createCapturedIo();
    const nsJsonCode = await runCli(['explain', 'mattpocock', '--scope', 'workspace', '--json'], {
      service,
      io: nsJsonIo.io,
    });

    const validateJsonIo = createCapturedIo();
    const validateJsonCode = await runCli(['explain', '--validate', '--scope', 'workspace', '--json'], {
      service,
      io: validateJsonIo.io,
    });

    const unknownIo = createCapturedIo();
    const unknownCode = await runCli(['explain', 'nonexistent-target', '--scope', 'workspace'], {
      service,
      io: unknownIo.io,
    });

    // Assert
    expect(updateCode).toBe(0);
    expect(updateIo.getStdout()).toContain('Updated companion skill');
    expect(upToDateCode).toBe(0);
    expect(upToDateIo.getStdout()).toContain('already up-to-date');
    expect(statusHumanCode).toBe(0);
    expect(statusHumanIo.getStdout()).toContain('[missing] mattpocock/skills/grill-me');
    expect(skillJsonCode).toBe(0);
    expect((JSON.parse(skillJsonIo.getStdout()) as { kind: string }).kind).toBe('skill');
    expect(nsJsonCode).toBe(0);
    expect((JSON.parse(nsJsonIo.getStdout()) as { kind: string }).kind).toBe('namespace');
    expect(validateJsonCode).toBe(0);
    expect((JSON.parse(validateJsonIo.getStdout()) as { results: unknown[] }).results).toHaveLength(1);
    expect(unknownCode).toBe(1);
    expect(unknownIo.getStderr()).toContain('SkillNotFound');
  });
});
