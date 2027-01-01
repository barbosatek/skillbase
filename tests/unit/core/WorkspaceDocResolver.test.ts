import { describe, expect, it } from 'vitest';
import { SkillBaseService, WorkspaceDocResolver } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('WorkspaceDocResolver and SkillBaseService.resolveWorkspaceDocPresence', () => {
  it('WorkspaceDocResolver_ExactPaths_ResolvesPresentMissingNonMarkdownAndSymlinksSafely', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/GLOSSARY.md': '# Glossary\n',
      '/repo/docs/adr/0010.md': '# ADR 0010\n',
      '/repo/package.json': '{}',
      '/external/linked.md': '# Linked\n',
      '/external/dir/secret.md': '# Secret\n',
      '/outside.md': '# Outside\n',
    });
    fs.setSymlinkSync('/external/linked.md', '/repo/LINKED.md');
    fs.setSymlinkSync('/external/dir', '/repo/docs/linked-dir');
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const result = await resolver.resolve(
      [
        'GLOSSARY.md',
        './docs/adr/0010.md',
        'docs\\adr\\0010.md',
        'MISSING.md',
        'package.json',
        'LINKED.md',
        'docs/linked-dir/secret.md',
        '../outside.md',
        '/outside.md',
      ],
      ['/repo'],
    );

    // Assert
    expect(result).toEqual({
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      './docs/adr/0010.md': { exists: true, matches: ['docs/adr/0010.md'] },
      'docs\\adr\\0010.md': { exists: true, matches: ['docs/adr/0010.md'] },
      'MISSING.md': { exists: false, matches: [] },
      'package.json': { exists: false, matches: [] },
      'LINKED.md': { exists: false, matches: [] },
      'docs/linked-dir/secret.md': { exists: false, matches: [] },
      '../outside.md': { exists: false, matches: [] },
      '/outside.md': { exists: false, matches: [] },
    });
  });

  it('WorkspaceDocResolver_SingleSegmentGlob_MatchesOnlyDirectMarkdownChildrenSorted', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/docs/adr/0010-ux.md': '# 10\n',
      '/repo/docs/adr/0001-init.md': '# 1\n',
      '/repo/docs/adr/nested/0002-deep.md': '# 2\n',
      '/repo/docs/adr/diagram.svg': '<svg/>',
    });
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const result = await resolver.resolve(['docs/adr/*.md', 'docs/specs/*.md'], ['/repo']);

    // Assert
    expect(result).toEqual({
      'docs/adr/*.md': {
        exists: true,
        matches: ['docs/adr/0001-init.md', 'docs/adr/0010-ux.md'],
      },
      'docs/specs/*.md': { exists: false, matches: [] },
    });
  });

  it('WorkspaceDocResolver_RecursiveGlob_MatchesZeroAndMultiDepthDirectories', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/AGENTS.md': '# Agents\n',
      '/repo/docs/overview.md': '# Overview\n',
      '/repo/docs/adr/0001.md': '# ADR 1\n',
      '/repo/docs/specs/deep/plan.md': '# Deep Plan\n',
      '/repo/docs/specs/deep/notes.txt': 'ignored',
    });
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const result = await resolver.resolve(['docs/**/*.md', '**/*.md'], ['/repo']);

    // Assert
    expect(result).toEqual({
      'docs/**/*.md': {
        exists: true,
        matches: ['docs/adr/0001.md', 'docs/overview.md', 'docs/specs/deep/plan.md'],
      },
      '**/*.md': {
        exists: true,
        matches: ['AGENTS.md', 'docs/adr/0001.md', 'docs/overview.md', 'docs/specs/deep/plan.md'],
      },
    });
  });

  it('WorkspaceDocResolver_ExcludedDirectories_SkipsVendorGitBuildCoverageAndAgents', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/GLOSSARY.md': '# Glossary\n',
      '/repo/node_modules/pkg/README.md': '# Vendor\n',
      '/repo/.git/NOTES.md': '# Git\n',
      '/repo/dist/README.md': '# Dist\n',
      '/repo/coverage/report.md': '# Coverage\n',
      '/repo/.agents/skills/tdd/SKILL.md': '# Skill\n',
      '/repo/packages/app/node_modules/dep/README.md': '# Nested Vendor\n',
    });
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const result = await resolver.resolve(
      [
        '**/*.md',
        '.agents/skills/tdd/SKILL.md',
        'node_modules/pkg/README.md',
        '.git/NOTES.md',
        'dist/README.md',
        'coverage/report.md',
      ],
      ['/repo'],
    );

    // Assert
    expect(result).toEqual({
      '**/*.md': { exists: true, matches: ['GLOSSARY.md'] },
      '.agents/skills/tdd/SKILL.md': { exists: false, matches: [] },
      'node_modules/pkg/README.md': { exists: false, matches: [] },
      '.git/NOTES.md': { exists: false, matches: [] },
      'dist/README.md': { exists: false, matches: [] },
      'coverage/report.md': { exists: false, matches: [] },
    });
  });

  it('WorkspaceDocResolver_MultipleWorkspaceRoots_DeduplicatesAndSortsAcrossRoots', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo-a/GLOSSARY.md': '# Glossary A\n',
      '/repo-a/docs/adr/0002-second.md': '# 2\n',
      '/repo-b/GLOSSARY.md': '# Glossary B\n',
      '/repo-b/docs/adr/0001-first.md': '# 1\n',
    });
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const result = await resolver.resolve(
      ['GLOSSARY.md', 'docs/adr/*.md'],
      ['/repo-a', '/repo-b'],
    );

    // Assert
    expect(result).toEqual({
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'docs/adr/*.md': {
        exists: true,
        matches: ['docs/adr/0001-first.md', 'docs/adr/0002-second.md'],
      },
    });
  });

  it('WorkspaceDocResolver_EmptyWorkspaceRoots_ReturnsFalseAndEmptyMatchesForEveryPattern', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/GLOSSARY.md': '# Glossary\n',
    });
    const resolver = new WorkspaceDocResolver(fs);

    // Act
    const result = await resolver.resolve(['GLOSSARY.md', 'docs/**/*.md'], []);

    // Assert
    expect(result).toEqual({
      'GLOSSARY.md': { exists: false, matches: [] },
      'docs/**/*.md': { exists: false, matches: [] },
    });
  });

  it('SkillBaseService_ResolveWorkspaceDocPresence_RespectsDefaultCwdExplicitRootsAndEmptyRoots', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/global-skill/SKILL.md': '---\nname: global-skill\n---\n',
      '/repo/GLOSSARY.md': '# Glossary\n',
      '/repo/docs/specs/feature.md': '# Feature\n',
      '/other/CODING_STANDARDS.md': '# Standards\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const defaultResult = await service.resolveWorkspaceDocPresence([
      'GLOSSARY.md',
      'docs/specs/*.md',
      'CODING_STANDARDS.md',
    ]);
    const multiRootResult = await service.resolveWorkspaceDocPresence(
      ['GLOSSARY.md', 'CODING_STANDARDS.md'],
      { workspaceRoots: ['/repo', '/other'] },
    );
    const noWorkspaceResult = await service.resolveWorkspaceDocPresence(['GLOSSARY.md'], {
      workspaceRoots: [],
    });

    // Assert
    expect(defaultResult).toEqual({
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'docs/specs/*.md': { exists: true, matches: ['docs/specs/feature.md'] },
      'CODING_STANDARDS.md': { exists: false, matches: [] },
    });
    expect(multiRootResult).toEqual({
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'CODING_STANDARDS.md': { exists: true, matches: ['CODING_STANDARDS.md'] },
    });
    expect(noWorkspaceResult).toEqual({
      'GLOSSARY.md': { exists: false, matches: [] },
    });
  });

  it('WorkspaceDocResolver_EmptyPatternsExcludedGlobSymlinkInGlobAndAbortSignal_HandlesEdgeCasesCleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/docs/adr/0001.md': '# ADR 1\n',
      '/repo/.agents/skills/demo/SKILL.md': '# Skill\n',
      '/external/linked.md': '# External\n',
    });
    fs.setSymlinkSync('/external/linked.md', '/repo/docs/adr/linked.md');
    const resolver = new WorkspaceDocResolver(fs);
    const controller = new AbortController();
    controller.abort();

    // Act
    const emptyPatterns = await resolver.resolve([], ['/repo']);
    const edgePatterns = await resolver.resolve(
      ['.agents/**/*.md', 'docs/adr/*.md', 'docs/**', ''],
      ['/repo'],
    );
    const aborted = await resolver.resolve(['docs/adr/*.md'], ['/repo'], controller.signal);

    // Assert
    expect(emptyPatterns).toEqual({});
    expect(edgePatterns).toEqual({
      '.agents/**/*.md': { exists: false, matches: [] },
      'docs/adr/*.md': { exists: true, matches: ['docs/adr/0001.md'] },
      'docs/**': { exists: true, matches: ['docs/adr/0001.md'] },
      '': { exists: false, matches: [] },
    });
    expect(aborted).toEqual({
      'docs/adr/*.md': { exists: false, matches: [] },
    });
  });
});
