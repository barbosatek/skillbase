import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  SETUP_COMPANION_SKILL_NAME,
  SkillBaseService,
  type NamespaceGraphResult,
  type NamespaceSkillGraph,
  type Skill,
} from '@skillbase/core';
import {
  activateSkillBaseExtension,
  buildSkillGraphPayload,
  renderNamespaceGuideHtml,
  renderSkillGraphScript,
  renderSkillGraphSection,
  type FileSystemWatcherHandle,
  type StatusBarHandle,
  type VsCodeHost,
} from '@skillbase/vscode';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    name: 'grill-me',
    description: 'Interview user',
    status: 'enabled',
    scopeId: 'workspace:agent-skills:/repo',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    namespace: 'mattpocock/skills',
    namespaceSource: 'lockfile',
    userInvocable: true,
    disableModelInvocation: true,
    invocationMode: 'user-only',
    sets: [],
    activePath: '/repo/.agents/skills/grill-me',
    disabledPath: '/repo/.agents/skills-disabled/grill-me',
    skillFilePath: '/repo/.agents/skills/grill-me/SKILL.md',
    isSymlink: false,
    shadowedBy: null,
    contentHash: 'hash-grill',
    explanation: {
      summary: 'Interviews the user before coding.',
      whenToUse: ['Before writing a spec.'],
      howItWorks: ['Walks each decision branch.'],
      produces: 'Resolved design decisions',
      taskGroup: 'Planning',
      externalWrites: ['none'],
      platformLimits: ['Manual slash only'],
      differences: [],
      examples: ['/grill-me plan feature'],
      contentHash: 'hash-grill',
      updatedAt: '2026-12-28T00:00:00.000Z',
    },
    explanationStatus: 'fresh',
    ...overrides,
  };
}

function makeGraph(sourceHash = 'hash-ns'): NamespaceSkillGraph {
  return {
    namespace: 'mattpocock/skills',
    authorDisplayName: 'Matt Pocock',
    mentalModel: {
      headline: 'One spine backed by primitives',
      summary: 'Move ideas from discovery to shipped code.',
      routerSkill: 'grill-me',
      setupSkill: null,
      principles: ['Clarify before coding.'],
    },
    layers: [
      { id: 'spine', label: 'Delivery Spine', band: 'spine', color: '#4ec9b0' },
      { id: 'primitives', label: 'Primitives', band: 'bottom', color: '#e5c07b' },
    ],
    nodes: [
      { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' },
      { id: 'tdd', layer: 'primitives', order: 0, role: 'Test loop' },
    ],
    edges: [
      {
        from: 'grill-me',
        to: 'tdd',
        kind: 'invokes',
        label: 'applies TDD',
        evidence: 'Uses TDD during delivery.',
      },
    ],
    journeys: [
      {
        id: 'main',
        title: 'Main Journey',
        steps: [
          { node: 'grill-me', invokes: ['tdd'], note: 'Interview and test.' },
        ],
      },
    ],
    sourceHash,
    updatedAt: '2026-12-28T00:00:00.000Z',
  };
}

function createGraphTestHost(config: Record<string, unknown> = {}) {
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const watchers: string[] = [];
  const infoMessages: string[] = [];
  const webviews: Array<{
    panelId: string;
    title: string;
    html: string;
    onMessage?: (msg: unknown) => Promise<void> | void;
  }> = [];

  const host: VsCodeHost = {
    getWorkspaceRoots: () => ['/repo'],
    registerTreeDataProvider: () => ({
      setDescription: () => {},
      setBadge: () => {},
      onDidChangeCheckboxState: () => ({ dispose: () => {} }),
      reveal: async () => {},
      dispose: () => {},
    }),
    registerFileDecorationProvider: () => ({ dispose: () => {} }),
    getWorkspaceState: () => undefined,
    updateWorkspaceState: async () => {},
    getConfiguration: <T,>(key: string, defaultValue: T) =>
      key in config ? (config[key] as T) : defaultValue,
    registerCommand: (id, handler) => {
      commands.set(id, handler);
      return { dispose: () => commands.delete(id) };
    },
    createStatusBarItem: (): StatusBarHandle => ({
      setText: () => {},
      setTooltip: () => {},
      setWarning: () => {},
      show: () => {},
      dispose: () => {},
    }),
    createFileSystemWatcher: (pattern): FileSystemWatcherHandle => {
      watchers.push(pattern);
      return {
        onDidCreate: () => ({ dispose: () => {} }),
        onDidChange: () => ({ dispose: () => {} }),
        onDidDelete: () => ({ dispose: () => {} }),
        dispose: () => {},
      };
    },
    onDidChangeWorkspaceFolders: () => ({ dispose: () => {} }),
    openMarkdownPreview: async () => {},
    openVirtualMarkdownPreview: async () => {},
    openWebviewPanel: (panelId, title, html, onMessage) => {
      const rec = { panelId, title, html, onMessage };
      webviews.push(rec);
      return {
        update: (nextTitle, nextHtml) => {
          rec.title = nextTitle;
          rec.html = nextHtml;
        },
        reveal: () => {},
        postMessage: async () => {},
        onDidDispose: () => ({ dispose: () => {} }),
        dispose: () => {},
      };
    },
    readTextFile: async () => '# Skill Markdown',
    writeClipboard: async () => {},
    showInputBox: async () => undefined,
    showQuickPick: async () => undefined,
    showMultiQuickPick: async () => undefined,
    showWarningModal: async () => undefined,
    trashEntry: async () => {},
    showInformationMessage: (msg) => {
      infoMessages.push(msg);
    },
    showWarningMessage: () => {},
    showErrorMessage: () => {},
  };

  return {
    host,
    watchers,
    infoMessages,
    webviews,
    runCommand: async (id: string, ...args: unknown[]) => commands.get(id)?.(...args),
  };
}

describe('VS Code Skill Graph Webview and Dual Companion Skill Auto-Install', () => {
  it('buildSkillGraphPayload_WithSkillsAndExplanations_EnrichesNodesSafely', () => {
    // Arrange
    const grill = makeSkill();
    const tdd = makeSkill({
      name: 'tdd',
      status: 'disabled',
      invocationMode: 'both',
      disableModelInvocation: false,
      explanation: null,
      explanationStatus: 'missing',
    });
    const graphResult: NamespaceGraphResult = {
      namespace: 'mattpocock/skills',
      status: 'fresh',
      sourceHash: 'hash-ns',
      graphsPath: '/repo/.agents/skillbase-graphs.json',
      graph: makeGraph('hash-ns'),
      skills: [grill, tdd],
    };

    // Act
    const payload = buildSkillGraphPayload(graphResult);
    const sectionHtml = renderSkillGraphSection(graphResult);
    const scriptHtml = renderSkillGraphScript(graphResult, 'nonce-123');

    // Assert
    expect(payload).not.toBeNull();
    expect(payload?.skills['grill-me']?.scopeId).toBe(grill.scopeId);
    expect(payload?.skills['grill-me']?.manualOnly).toBe(true);
    expect(payload?.skills['tdd']?.status).toBe('disabled');
    expect(sectionHtml).toContain('Focus Reflow');
    expect(sectionHtml).toContain('Keep Map');
    expect(sectionHtml).toContain('Open in Skill Inspector');
    expect(scriptHtml).toContain('nonce="nonce-123"');

    // Verify inline script syntax with Node vm.Script
    const match = scriptHtml.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    expect(() => new vm.Script(match![1]!)).not.toThrow();
  });

  it('renderNamespaceGuideHtml_WithAndWithoutGraph_DefaultsActiveTabAndEscapesScriptTags', () => {
    // Arrange
    const skill = makeSkill({
      explanation: {
        ...makeSkill().explanation!,
        summary: 'Safe summary </script><script>alert(1)</script>',
      },
    });
    const missingGraphResult: NamespaceGraphResult = {
      namespace: 'mattpocock/skills',
      status: 'missing',
      sourceHash: 'abc',
      graphsPath: '/repo/.agents/skillbase-graphs.json',
      graph: null,
      skills: [skill],
    };
    const staleGraphResult: NamespaceGraphResult = {
      ...missingGraphResult,
      status: 'stale',
      graph: makeGraph('old-hash'),
    };

    // Act
    const htmlWithoutGraph = renderNamespaceGuideHtml({
      guideResult: { namespace: 'mattpocock/skills', guide: null, skills: [skill] },
      graphResult: missingGraphResult,
      allSkills: [skill],
      invocationFilter: 'all',
      nonce: 'n1',
    });
    const htmlWithGraph = renderNamespaceGuideHtml({
      guideResult: { namespace: 'mattpocock/skills', guide: null, skills: [skill] },
      graphResult: staleGraphResult,
      allSkills: [skill],
      invocationFilter: 'all',
      nonce: 'n2',
    });

    // Assert
    expect(htmlWithoutGraph).toContain(
      'class="seg-btn active" role="tab" aria-selected="true" data-ns-seg="skills"',
    );
    expect(htmlWithoutGraph).toContain('/skillbase-setup mattpocock/skills');
    expect(htmlWithGraph).toContain(
      'class="seg-btn active" role="tab" aria-selected="true" data-ns-seg="learn"',
    );
    expect(htmlWithGraph).toContain('data-ns-seg="graph"');
    expect(htmlWithGraph).toContain('Stale skill graph');
    expect(htmlWithGraph).not.toContain('</script><script>alert(1)');
  });

  it('Given default autoInstallCompanionSkill enabled, when extension activates and user opens Namespace Guide with stored graph, then skillbase-setup installs, graphs file is watched, and graph pivot opens Skill Inspector', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';
    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/tdd/SKILL.md': tddMd,
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': makeGraph(mpHash),
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createGraphTestHost({});

    // Act
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await new Promise((resolve) => setTimeout(resolve, 25));

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);

    // Simulate clicking "Open in Skill Inspector" inside the Skill Graph webview
    const nsWebview = fake.webviews[0]!;
    await nsWebview.onMessage?.({
      type: 'openSkillInspector',
      scopeId: 'workspace:agent-skills:/repo',
      skillName: 'grill-me',
    });

    ext.dispose();

    // Assert
    expect(
      await fs.exists(`/home/dev/.agents/skills/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`),
    ).toBe(true);
    expect(fake.watchers.some((p) => p.includes('skillbase-graphs.json'))).toBe(true);
    expect(nsWebview.html).toContain('One spine backed by primitives');
    expect(nsWebview.html).toContain('Focus Reflow');
    expect(fake.webviews).toHaveLength(2);
    expect(fake.webviews[1]?.panelId).toContain('grill-me');
  });
});
