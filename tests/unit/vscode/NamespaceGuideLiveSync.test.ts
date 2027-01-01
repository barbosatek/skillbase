import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  SkillBaseService,
  type NamespaceGraphResult,
  type NamespaceSkillGraph,
} from '@skillbase/core';
import {
  activateSkillBaseExtension,
  renderNamespaceGuideHtml,
  type FileSystemWatcherHandle,
  type SkillBaseTreeNode,
  type SkillSetTreeNode,
  type StatusBarHandle,
  type TreeCheckboxChange,
  type TreeDataProviderLike,
  type TreeViewOptions,
  type VsCodeHost,
  type WebviewPanelHandle,
} from '@skillbase/vscode';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

interface TrackedWebviewPanel {
  readonly panelId: string;
  title: string;
  html: string;
  htmlAssignCount: number;
  revealedCount: number;
  disposed: boolean;
  readonly postedMessages: unknown[];
  sendMessage(msg: unknown): Promise<void>;
}

function createLiveSyncFakeHost(fs: InMemoryFileSystem, roots: readonly string[]) {
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const panels = new Map<string, TrackedWebviewPanel>();
  const workspaceState = new Map<string, unknown>();
  const quickPickQueue: Array<string | undefined> = [];
  const quickPickCalls: Array<{ readonly items: readonly string[]; readonly placeHolder: string }> =
    [];
  const modalQueue: Array<string | undefined> = [];
  const openedFiles: string[] = [];
  const infoMessages: string[] = [];
  const checkboxListenersByView = new Map<
    string,
    Set<(changes: readonly TreeCheckboxChange<unknown>[]) => void>
  >();

  const host: VsCodeHost = {
    getWorkspaceRoots: () => roots,
    registerTreeDataProvider: <TNode>(
      viewId: string,
      _provider: TreeDataProviderLike<TNode>,
      _options?: TreeViewOptions<TNode>,
    ) => {
      const listeners = new Set<(changes: readonly TreeCheckboxChange<unknown>[]) => void>();
      checkboxListenersByView.set(viewId, listeners);
      return {
        setDescription: () => {},
        setBadge: () => {},
        onDidChangeCheckboxState: (listener) => {
          const wrapped = listener as (changes: readonly TreeCheckboxChange<unknown>[]) => void;
          listeners.add(wrapped);
          return { dispose: () => listeners.delete(wrapped) };
        },
        reveal: async () => {},
        dispose: () => {},
      };
    },
    registerFileDecorationProvider: () => ({ dispose: () => {} }),
    getWorkspaceState: <T>(key: string) => workspaceState.get(key) as T | undefined,
    updateWorkspaceState: async <T>(key: string, value: T) => {
      workspaceState.set(key, value);
    },
    getConfiguration: <T>(key: string, defaultValue: T) =>
      (key === 'autoInstallCompanionSkill' ? false : defaultValue) as T,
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
    createFileSystemWatcher: (): FileSystemWatcherHandle => ({
      onDidCreate: () => ({ dispose: () => {} }),
      onDidChange: () => ({ dispose: () => {} }),
      onDidDelete: () => ({ dispose: () => {} }),
      dispose: () => {},
    }),
    onDidChangeWorkspaceFolders: () => ({ dispose: () => {} }),
    openFile: async (filePath) => {
      openedFiles.push(filePath);
    },
    openMarkdownPreview: async () => {},
    openVirtualMarkdownPreview: async () => {},
    openWebviewPanel: (panelId, title, html, onMessage): WebviewPanelHandle => {
      const disposeListeners = new Set<() => void>();
      const tracked: TrackedWebviewPanel = {
        panelId,
        title,
        html,
        htmlAssignCount: 1,
        revealedCount: 0,
        disposed: false,
        postedMessages: [],
        sendMessage: async (msg) => {
          await onMessage(msg);
        },
      };
      panels.set(panelId, tracked);
      return {
        update: (nextTitle, nextHtml) => {
          tracked.title = nextTitle;
          tracked.html = nextHtml;
          tracked.htmlAssignCount += 1;
        },
        reveal: () => {
          tracked.revealedCount += 1;
        },
        postMessage: async (msg) => {
          tracked.postedMessages.push(msg);
        },
        onDidDispose: (listener) => {
          disposeListeners.add(listener);
          return { dispose: () => disposeListeners.delete(listener) };
        },
        dispose: () => {
          tracked.disposed = true;
          for (const fn of disposeListeners) fn();
        },
      };
    },
    readTextFile: async (filePath) => {
      try {
        return await fs.readFile(filePath);
      } catch {
        return undefined;
      }
    },
    writeClipboard: async () => {},
    showInputBox: async () => undefined,
    showQuickPick: async (items, opts) => {
      quickPickCalls.push({ items: [...items], placeHolder: opts.placeHolder });
      return quickPickQueue.shift();
    },
    showMultiQuickPick: async () => undefined,
    showWarningModal: async () => modalQueue.shift(),
    trashEntry: async (targetPath, info) => {
      await fs.rm(targetPath, { recursive: !info.isSymbolicLink, force: true });
    },
    showInformationMessage: (msg) => {
      infoMessages.push(msg);
    },
    showWarningMessage: () => {},
    showErrorMessage: () => {},
  };

  return {
    host,
    panels,
    quickPickQueue,
    quickPickCalls,
    modalQueue,
    openedFiles,
    infoMessages,
    runCommand: async (id: string, ...args: unknown[]) => {
      const fn = commands.get(id);
      if (fn === undefined) throw new Error(`Command not registered: ${id}`);
      return fn(...args);
    },
    emitCheckbox: async <TNode>(viewId: string, changes: readonly TreeCheckboxChange<TNode>[]) => {
      const listeners = checkboxListenersByView.get(viewId);
      if (listeners === undefined) throw new Error(`View not registered: ${viewId}`);
      for (const fn of listeners) {
        await fn(changes as readonly TreeCheckboxChange<unknown>[]);
      }
    },
  };
}

function createSampleGraph(
  sourceHash: string,
  overrides: Partial<NamespaceSkillGraph> = {},
): NamespaceSkillGraph {
  return {
    namespace: 'mattpocock/skills',
    authorDisplayName: 'Matt Pocock',
    mentalModel: {
      headline: 'Spine + Helpers',
      summary: 'Clarify first, then build with TDD.',
      routerSkill: 'grill-me',
      setupSkill: null,
      principles: ['Clarify before coding.'],
    },
    layers: [
      { id: 'spine', label: 'Spine', band: 'spine', color: '#52a9ff' },
      { id: 'helpers', label: 'Helpers', band: 'bottom', color: '#f0b443' },
    ],
    nodes: [
      { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery interview' },
      { id: 'tdd', layer: 'helpers', order: 0, role: 'Red-green loop' },
    ],
    edges: [
      {
        from: 'grill-me',
        to: 'tdd',
        kind: 'invokes',
        label: 'applies TDD',
        evidence: 'Calls tdd.',
      },
    ],
    journeys: [
      {
        id: 'main',
        title: 'Idea -> Ship',
        category: 'Delivery',
        userPrompt: 'Build a feature test-first.',
        tagline: 'Clarify then loop.',
        steps: [
          {
            node: 'grill-me',
            invokes: ['tdd'],
            note: 'Interview first.',
            prompt: '/grill-me design the feature',
          },
        ],
      },
    ],
    sourceHash,
    updatedAt: '2026-12-30T00:00:00.000Z',
    ...overrides,
  };
}

describe('Namespace Guide Live Incremental Status Sync', () => {
  it('Given an open Namespace Guide panel, when toggling skills via sidebar checkbox, Skills card pill, Enable/Disable All, or Skill Set checkbox, then extension pushes incremental skillsStatusUpdated messages without reassigning webview HTML', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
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
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/grill-me'] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/tdd/SKILL.md': tddMd,
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash),
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createLiveSyncFakeHost(fs, ['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const children = await ext.treeProvider.getChildren(mpGroup);
    const grillNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;

    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    const nsPanel = fake.panels.get('namespace:mattpocock/skills')!;
    expect(nsPanel.htmlAssignCount).toBe(1);
    expect(nsPanel.postedMessages).toHaveLength(0);

    // Act 1: Toggle grill-me off via sidebar checkbox
    await fake.emitCheckbox<SkillBaseTreeNode>('skillbase.skillsView', [
      { node: grillNode, checked: false },
    ]);

    // Act 2: Toggle grill-me back on via Skills card inline status pill
    const grillSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'grill-me')!;
    await nsPanel.sendMessage({
      type: 'toggleSkill',
      scopeId: grillSkill.scopeId,
      skillName: 'grill-me',
    });

    // Act 3: Disable All then Enable All from Namespace Guide header
    await nsPanel.sendMessage({ type: 'disableNamespace', namespace: 'mattpocock/skills' });
    await nsPanel.sendMessage({ type: 'enableNamespace', namespace: 'mattpocock/skills' });

    // Act 4: Toggle Skill Set checkbox off
    const setRoots = await ext.setsTreeProvider.getChildren();
    const coreSet = setRoots.find((n) => n.kind === 'set-group' && n.set.name === 'core')!;
    await fake.emitCheckbox<SkillSetTreeNode>('skillbase.setsView', [
      { node: coreSet, checked: false },
    ]);

    // Act 5: Re-open same Namespace Guide when metadata unchanged -> reveals without replacing HTML
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);

    ext.dispose();

    // Assert
    expect(nsPanel.htmlAssignCount).toBe(1);
    expect(nsPanel.revealedCount).toBe(1);
    expect(nsPanel.postedMessages).toHaveLength(6);

    expect(nsPanel.postedMessages[0]).toEqual({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 1,
      totalCount: 2,
      skills: [
        {
          scopeId: grillSkill.scopeId,
          name: 'grill-me',
          status: 'disabled',
          sets: ['core'],
        },
        {
          scopeId: grillSkill.scopeId,
          name: 'tdd',
          status: 'enabled',
          sets: [],
        },
      ],
    });
    expect(nsPanel.postedMessages[1]).toMatchObject({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 2,
      totalCount: 2,
    });
    expect(nsPanel.postedMessages[2]).toMatchObject({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 0,
      totalCount: 2,
    });
    expect(nsPanel.postedMessages[3]).toMatchObject({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 2,
      totalCount: 2,
    });
    expect(nsPanel.postedMessages[4]).toMatchObject({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 1,
      totalCount: 2,
    });
  });

  it('Given an open Namespace Guide panel, when graphs store, explanations store, invocation filter, or namespace membership changes, then extension performs a full webview HTML re-render', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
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
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Original interview summary.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me'],
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
      }),
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash),
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createLiveSyncFakeHost(fs, ['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    const nsPanel = fake.panels.get('namespace:mattpocock/skills')!;
    expect(nsPanel.htmlAssignCount).toBe(1);

    // Act 1: Edit skillbase-graphs.json -> full HTML re-render (count = 2)
    await fs.writeFile(
      '/repo/.agents/skillbase-graphs.json',
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash, {
            updatedAt: '2026-12-31T01:00:00.000Z',
            mentalModel: {
              headline: 'Updated Graph Headline',
              summary: 'Freshly regenerated mental model.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: [],
            },
          }),
        },
      }),
    );
    await ext.refresh();
    expect(nsPanel.htmlAssignCount).toBe(2);
    expect(nsPanel.html).toContain('Updated Graph Headline');

    // Act 2: Edit skillbase-explanations.json -> full HTML re-render (count = 3)
    await fs.writeFile(
      '/repo/.agents/skillbase-explanations.json',
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Refreshed interview explanation summary.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T02:00:00.000Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me', '2. /tdd'],
            updatedAt: '2026-12-31T02:00:00.000Z',
          },
        },
      }),
    );
    await ext.refresh();
    expect(nsPanel.htmlAssignCount).toBe(3);
    expect(nsPanel.html).toContain('Refreshed interview explanation summary.');

    // Act 3: Change invocation filter -> full HTML re-render (count = 4)
    fake.quickPickQueue.push('User-only (manual slash commands)');
    await fake.runCommand('skillbase.filterInvocation');
    expect(nsPanel.htmlAssignCount).toBe(4);
    expect(nsPanel.html).toContain('Filter: user-only');

    // Act 4: Reset invocation filter -> full HTML re-render (count = 5)
    const filteredGroup = (await ext.treeProvider.getChildren()).find(
      (g) => g.kind === 'group' && g.label === 'mattpocock/skills',
    )!;
    const filteredChildren = await ext.treeProvider.getChildren(filteredGroup);
    expect(
      filteredChildren.find((c) => c.kind === 'skill' && c.skill.name === 'tdd'),
    ).toBeUndefined();
    await fake.runCommand('skillbase.resetInvocationFilter');
    expect(nsPanel.htmlAssignCount).toBe(5);

    // Act 5: Delete a skill from namespace -> full HTML re-render (count = 6)
    const refreshedGroup = (await ext.treeProvider.getChildren()).find(
      (g) => g.kind === 'group' && g.label === 'mattpocock/skills',
    )!;
    const allChildren = await ext.treeProvider.getChildren(refreshedGroup);
    const visibleTdd = allChildren.find((c) => c.kind === 'skill' && c.skill.name === 'tdd')!;
    fake.modalQueue.push('Move to Trash');
    await fake.runCommand('skillbase.deleteSkill', visibleTdd);
    expect(nsPanel.htmlAssignCount).toBe(6);
    expect(nsPanel.html).toContain('1/1 active');

    // Act 6: Add a new skill to namespace -> full HTML re-render (count = 7)
    await fs.writeFile(
      '/repo/skills-lock.json',
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          'new-skill': { source: 'mattpocock/skills' },
        },
      }),
    );
    await fs.writeFile(
      '/repo/.agents/skills/new-skill/SKILL.md',
      '---\nname: new-skill\n---\n# New Skill\n',
    );
    await ext.refresh();
    expect(nsPanel.htmlAssignCount).toBe(7);
    expect(nsPanel.html).toContain('new-skill');

    // Act 7: Re-open an existing Namespace Guide panel after metadata changes -> updates HTML & reveals
    await fs.writeFile(
      '/repo/.agents/skillbase-graphs.json',
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash, {
            updatedAt: '2026-12-31T03:00:00.000Z',
            mentalModel: {
              headline: 'Reopen Refreshed Headline',
              summary: 'Refreshed on explicit reopen.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: [],
            },
          }),
        },
      }),
    );
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    expect(nsPanel.htmlAssignCount).toBe(8);
    expect(nsPanel.revealedCount).toBe(1);
    expect(nsPanel.html).toContain('Reopen Refreshed Headline');

    ext.dispose();
  });

  it('renderNamespaceGuideHtml_EmittedWebviewScriptsHandleSkillsStatusUpdated_UpdatesHeaderCardsGraphAndLearnInPlaceWithoutResettingState', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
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
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a structured interview.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
          'mattpocock/skills/tdd': {
            summary: 'Drives red-green-refactor loops.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Testing',
            examples: ['/tdd'],
            contentHash: computeSkillContentHash(tddMd, null),
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me then /tdd'],
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    const guideRes = await service.getNamespaceGuide('mattpocock/skills', {
      scopeFilter: 'workspace',
    });
    if (!discovered.ok || !guideRes.ok) throw new Error('setup failed');

    const graphResult: NamespaceGraphResult = {
      namespace: 'mattpocock/skills',
      status: 'fresh',
      sourceHash: mpHash,
      graphsPath: '/repo/.agents/skillbase-graphs.json',
      graph: createSampleGraph(mpHash),
      skills: guideRes.value.skills,
    };

    const html = renderNamespaceGuideHtml({
      guideResult: guideRes.value,
      graphResult,
      allSkills: discovered.value,
      invocationFilter: 'all',
      nonce: 'nonce-sync-vm',
    });

    // Assert CSP, zero inline handlers, and syntax compilation via vm.Script
    expect(html).toContain("script-src 'nonce-nonce-sync-vm';");
    expect(html).not.toMatch(/https?:\/\/[^\s"'<>]*cdn/i);
    expect(html).not.toMatch(
      /\bon(?:click|change|input|load|error|keydown|keyup|mouseover|submit)\s*=/i,
    );
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
    expect(scripts).toHaveLength(4);
    for (const src of scripts) {
      expect(() => new vm.Script(src)).not.toThrow();
    }

    // Build a lightweight DOM harness to execute all 4 webview scripts in one shared context
    class FakeClassList {
      private readonly set = new Set<string>();
      constructor(initial = '') {
        this.setFromString(initial);
      }
      setFromString(val: string) {
        this.set.clear();
        for (const token of val.split(/\s+/).filter(Boolean)) {
          this.set.add(token);
        }
      }
      add(...tokens: string[]) {
        for (const t of tokens) if (t) this.set.add(t);
      }
      remove(...tokens: string[]) {
        for (const t of tokens) this.set.delete(t);
      }
      toggle(token: string, force?: boolean): boolean {
        if (force === undefined) {
          if (this.set.has(token)) {
            this.set.delete(token);
            return false;
          }
          this.set.add(token);
          return true;
        }
        if (force) this.set.add(token);
        else this.set.delete(token);
        return force;
      }
      contains(token: string): boolean {
        return this.set.has(token);
      }
      toString(): string {
        return [...this.set].join(' ');
      }
    }

    class FakeElement {
      readonly tagName: string;
      readonly attrs = new Map<string, string>();
      readonly children: FakeElement[] = [];
      readonly listeners = new Map<string, Array<(ev: unknown) => void>>();
      readonly style: Record<string, string> = {};
      readonly classList = new FakeClassList();
      parent: FakeElement | null = null;
      textContent = '';
      value = '';
      disabled = false;
      private _innerHTML = '';

      constructor(tagName: string, attrs: Record<string, string> = {}) {
        this.tagName = tagName.toUpperCase();
        for (const [k, v] of Object.entries(attrs)) {
          this.setAttribute(k, v);
        }
      }

      get id(): string {
        return this.attrs.get('id') ?? '';
      }

      get className(): string {
        return this.classList.toString();
      }

      set className(val: string) {
        this.classList.setFromString(val);
        this.attrs.set('class', val);
      }

      get innerHTML(): string {
        return this._innerHTML;
      }

      set innerHTML(val: string) {
        this._innerHTML = val;
        // Preserve lightweight child lookup for containers updated during init/render
        if (this.id === 'sg-svg') {
          this.children.length = 0;
          const defs = new FakeElement('defs', { id: 'sg-defs' });
          const vp = new FakeElement('g', {
            id: 'sg-viewport',
            transform: 'translate(24, 24) scale(0.85)',
          });
          for (const layerId of [
            'sg-bands-layer',
            'sg-edges-layer',
            'sg-pulses-layer',
            'sg-nodes-layer',
            'sg-labels-layer',
          ]) {
            vp.append(new FakeElement('g', { id: layerId }));
          }
          this.append(defs, vp);
        } else if (this.id === 'learn-root' && val.includes('learn-svg')) {
          this.children.length = 0;
          const focusClass = val.includes('learn-canvas-wrap md-focus-mode')
            ? 'learn-canvas-wrap md-focus-mode'
            : 'learn-canvas-wrap';
          const wrap = new FakeElement('div', { id: 'learn-canvas-wrap', class: focusClass });
          const svg = new FakeElement('svg', { id: 'learn-svg' });
          const legend = new FakeElement('div', { id: 'learn-legend', class: 'canvas-legend' });
          const toggle = new FakeElement('button', {
            id: 'learn-docs-toggle',
            class: 'md-docs-canvas-toggle',
          });
          const pop = new FakeElement('div', { id: 'helper-popover', class: 'helper-popover' });
          const canvasPop = new FakeElement('div', {
            id: 'canvas-popover',
            class: 'md-docs-popover',
            hidden: '',
          });
          wrap.append(legend, svg, toggle, pop, canvasPop);
          this.append(wrap);
        } else if (this.id === 'learn-svg') {
          this.children.length = 0;
          const vp = new FakeElement('g', {
            id: 'learn-vp',
            transform: 'translate(10, 20) scale(0.9)',
          });
          vp.append(
            new FakeElement('g', { id: 'lw-edges' }),
            new FakeElement('g', { id: 'lw-docs', class: 'md-svg-doc-layer' }),
            new FakeElement('g', { id: 'lw-pulses' }),
            new FakeElement('g', { id: 'lw-nodes' }),
          );
          this.append(vp);
        }
      }

      append(...nodes: FakeElement[]) {
        for (const node of nodes) {
          node.parent = this;
          this.children.push(node);
        }
      }

      appendChild(node: FakeElement) {
        this.append(node);
        return node;
      }

      remove() {
        if (!this.parent) return;
        const idx = this.parent.children.indexOf(this);
        if (idx >= 0) this.parent.children.splice(idx, 1);
        this.parent = null;
      }

      setAttribute(name: string, value: string) {
        const str = String(value);
        this.attrs.set(name, str);
        if (name === 'class') {
          this.classList.setFromString(str);
        }
      }

      getAttribute(name: string): string | null {
        if (name === 'class') return this.classList.toString();
        return this.attrs.has(name) ? this.attrs.get(name)! : null;
      }

      removeAttribute(name: string) {
        this.attrs.delete(name);
      }

      hasAttribute(name: string): boolean {
        return this.attrs.has(name);
      }

      addEventListener(type: string, fn: (ev: unknown) => void) {
        const list = this.listeners.get(type) ?? [];
        list.push(fn);
        this.listeners.set(type, list);
      }

      getBoundingClientRect() {
        return { left: 0, top: 0, width: 900, height: 600 };
      }

      closest(_selector: string): FakeElement | null {
        return null;
      }

      matches(selector: string): boolean {
        const idMatch = selector.match(/^#([a-zA-Z0-9_-]+)$/);
        if (idMatch) return this.id === idMatch[1];

        const attrOnlyMatch = selector.match(/^\[([a-zA-Z0-9_-]+)\]$/);
        if (attrOnlyMatch) return this.attrs.has(attrOnlyMatch[1]!);

        const classAndAttrsMatch = selector.match(/^\.([a-zA-Z0-9_-]+)((?:\[[a-zA-Z0-9_-]+\])*)$/);
        if (classAndAttrsMatch) {
          const cls = classAndAttrsMatch[1]!;
          if (!this.classList.contains(cls)) return false;
          const attrMatches = [...classAndAttrsMatch[2]!.matchAll(/\[([a-zA-Z0-9_-]+)\]/g)];
          return attrMatches.every((m) => this.attrs.has(m[1]!));
        }
        return false;
      }

      querySelectorAll(selector: string): FakeElement[] {
        const out: FakeElement[] = [];
        const walk = (el: FakeElement) => {
          for (const child of el.children) {
            if (child.matches(selector)) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      }

      querySelector(selector: string): FakeElement | null {
        return this.querySelectorAll(selector)[0] ?? null;
      }
    }

    const docRoot = new FakeElement('html');
    const bodyEl = new FakeElement('body', { class: 'ns-guide-body vscode-dark' });
    docRoot.append(bodyEl);

    const nsMetaEl = new FakeElement('span', { class: 'ns-meta' });
    nsMetaEl.textContent = '2/2 active';
    const segLearn = new FakeElement('button', { class: 'seg-btn active', 'data-ns-seg': 'learn' });
    const segGraph = new FakeElement('button', { class: 'seg-btn', 'data-ns-seg': 'graph' });
    const segSkills = new FakeElement('button', { class: 'seg-btn', 'data-ns-seg': 'skills' });

    const panelLearn = new FakeElement('section', { id: 'ns-panel-learn', class: 'ns-panel' });
    const learnRoot = new FakeElement('div', { id: 'learn-root', class: 'learn-wrap' });
    panelLearn.append(learnRoot);

    const panelGraph = new FakeElement('section', {
      id: 'ns-panel-graph',
      class: 'ns-panel hidden',
    });
    const sgCanvasWrap = new FakeElement('div', { id: 'sg-canvas-wrap' });
    const sgSvg = new FakeElement('svg', { id: 'sg-svg' });
    sgCanvasWrap.append(sgSvg);
    panelGraph.append(
      sgCanvasWrap,
      new FakeElement('div', { id: 'sg-edge-chips' }),
      new FakeElement('button', { id: 'sg-lens-reflow' }),
      new FakeElement('button', { id: 'sg-lens-inplace' }),
      new FakeElement('button', { id: 'sg-depth-1' }),
      new FakeElement('button', { id: 'sg-depth-full' }),
      new FakeElement('input', { id: 'sg-search' }),
      new FakeElement('button', { id: 'sg-btn-mermaid' }),
      new FakeElement('button', { id: 'sg-back-full' }),
      new FakeElement('button', { id: 'sg-ins-close' }),
      new FakeElement('button', { id: 'sg-ins-open' }),
      new FakeElement('button', { id: 'sg-zoom-in' }),
      new FakeElement('button', { id: 'sg-zoom-out' }),
      new FakeElement('button', { id: 'sg-zoom-fit' }),
      new FakeElement('div', { id: 'sg-focus-banner', class: 'hidden' }),
      new FakeElement('strong', { id: 'sg-focus-name' }),
      new FakeElement('span', { id: 'sg-focus-stats' }),
      new FakeElement('aside', { id: 'sg-inspector', class: 'hidden' }),
      new FakeElement('h2', { id: 'sg-ins-name' }),
      new FakeElement('p', { id: 'sg-ins-role' }),
      new FakeElement('div', { id: 'sg-ins-body' }),
    );

    const scopeId = `workspace:agent-skills:${path.resolve('/repo')}`;
    const panelSkills = new FakeElement('section', {
      id: 'ns-panel-skills',
      class: 'ns-panel hidden',
    });
    const skillsRoot = new FakeElement('div', { id: 'skills-dir-root' });
    const searchInput = new FakeElement('input', { id: 'sk-search' });
    searchInput.value = 'keep-my-query';
    const wfChipGrill = new FakeElement('button', {
      class: 'workflow-chip',
      'data-scope-id': scopeId,
      'data-skill-name': 'grill-me',
    });
    const wfDotGrill = new FakeElement('span', { class: 'status-dot dot-enabled' });
    wfChipGrill.append(wfDotGrill);

    const gridBody = new FakeElement('div', { id: 'skills-grid-body' });
    const grillCard = new FakeElement('div', {
      class: 'sk-card',
      'data-open-skill-card': '1',
      'data-scope-id': scopeId,
      'data-skill-name': 'grill-me',
    });
    const grillPill = new FakeElement('button', {
      class: 'sk-status-pill enabled',
      'data-action': 'toggleSkill',
      'data-scope-id': scopeId,
      'data-skill-name': 'grill-me',
    });
    grillPill.innerHTML = '<span class="status-dot enabled"></span>Enabled';
    grillCard.append(grillPill);

    const tddCard = new FakeElement('div', {
      class: 'sk-card',
      'data-open-skill-card': '1',
      'data-scope-id': scopeId,
      'data-skill-name': 'tdd',
    });
    const tddPill = new FakeElement('button', {
      class: 'sk-status-pill enabled',
      'data-action': 'toggleSkill',
      'data-scope-id': scopeId,
      'data-skill-name': 'tdd',
    });
    tddPill.innerHTML = '<span class="status-dot enabled"></span>Enabled';
    tddCard.append(tddPill);
    gridBody.append(grillCard, tddCard);
    skillsRoot.append(searchInput, wfChipGrill, gridBody);
    panelSkills.append(skillsRoot);

    bodyEl.append(nsMetaEl, segLearn, segGraph, segSkills, panelLearn, panelGraph, panelSkills);

    const globalListeners = new Map<string, Array<(ev: unknown) => void>>();
    let persistedState: Record<string, unknown> = {
      namespace: 'mattpocock/skills',
      segment: 'learn',
      journeyId: 'main',
      stepIndex: 0,
      maxRevealed: 0,
      activeHelper: 'tdd',
      cameraMode: 'focus',
      showCanvasDocs: false,
    };
    const postedByWebview: unknown[] = [];

    const sandbox: Record<string, unknown> = {
      document: {
        body: bodyEl,
        activeElement: null,
        getElementById: (id: string) => docRoot.querySelector(`#${id}`),
        querySelector: (sel: string) => docRoot.querySelector(sel),
        querySelectorAll: (sel: string) => docRoot.querySelectorAll(sel),
        createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
        addEventListener: (type: string, fn: (ev: unknown) => void) =>
          docRoot.addEventListener(type, fn),
      },
      acquireVsCodeApi: () => ({
        postMessage: (msg: unknown) => postedByWebview.push(msg),
        getState: () => persistedState,
        setState: (next: Record<string, unknown>) => {
          persistedState = next;
        },
      }),
      addEventListener: (type: string, fn: (ev: unknown) => void) => {
        const list = globalListeners.get(type) ?? [];
        list.push(fn);
        globalListeners.set(type, list);
      },
      dispatchEvent: (ev: { readonly type: string }) => {
        for (const fn of globalListeners.get(ev.type) ?? []) {
          fn(ev);
        }
        return true;
      },
      CustomEvent: class CustomEvent {
        constructor(
          public readonly type: string,
          init?: { readonly detail?: unknown },
        ) {
          this.detail = init?.detail;
        }
        readonly detail: unknown;
      },
      Event: class Event {
        constructor(public readonly type: string) {}
      },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      performance: { now: () => 0 },
      console,
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;

    const ctx = vm.createContext(sandbox);
    for (const src of scripts) {
      new vm.Script(src).runInContext(ctx);
    }

    // Preserve custom camera transforms on Graph & Learn and active Skills search query before message arrives
    searchInput.value = 'keep-my-query';
    const sgViewport = docRoot.querySelector('#sg-viewport')!;
    sgViewport.setAttribute('transform', 'translate(123, 456) scale(1.42)');
    const lwViewport = docRoot.querySelector('#learn-vp')!;
    lwViewport.setAttribute('transform', 'translate(77, 88) scale(1.15)');
    const helperPopoverBefore = docRoot.querySelector('#helper-popover')!;
    expect(helperPopoverBefore.hasAttribute('hidden')).toBe(false);

    // Act 1: Dispatch skillsStatusUpdated message disabling grill-me and marking tdd conflict
    const dispatchMessage = (data: unknown) => {
      for (const fn of globalListeners.get('message') ?? []) {
        fn({ data });
      }
    };
    dispatchMessage({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 0,
      totalCount: 2,
      skills: [
        { scopeId, name: 'grill-me', status: 'disabled', sets: [] },
        { scopeId, name: 'tdd', status: 'conflict', sets: [] },
      ],
    });

    // Assert 1: Header, workflow chip, Skills cards, Graph SVG nodes, and Learn SVG nodes updated in place!
    expect(nsMetaEl.textContent).toBe('0/2 active');
    expect(wfDotGrill.className).toBe('status-dot dot-disabled');
    expect(searchInput.value).toBe('keep-my-query');

    expect(grillCard.classList.contains('is-disabled')).toBe(true);
    expect(grillPill.className).toBe('sk-status-pill');
    expect(grillPill.getAttribute('data-action')).toBe('toggleSkill');
    expect(grillPill.innerHTML).toContain('Disabled');

    expect(tddCard.classList.contains('is-disabled')).toBe(false);
    expect(tddPill.className).toBe('sk-status-pill conflict');
    expect(tddPill.getAttribute('data-action')).toBe('openSkillInspector');
    expect(tddPill.innerHTML).toContain('Conflict');

    const sgNodes = docRoot.querySelector('#sg-nodes-layer')!.children;
    const sgGrill = sgNodes.find((n) => n.getAttribute('data-sg-node') === 'grill-me')!;
    const sgTdd = sgNodes.find((n) => n.getAttribute('data-sg-node') === 'tdd')!;
    expect(sgGrill.getAttribute('data-sg-status')).toBe('disabled');
    expect(sgTdd.getAttribute('data-sg-status')).toBe('conflict');
    expect(sgViewport.getAttribute('transform')).toBe('translate(123, 456) scale(1.42)');

    const lwNodes = docRoot.querySelector('#lw-nodes')!.children;
    const lwGrill = lwNodes.find((n) => n.getAttribute('data-step-skill') === 'grill-me')!;
    const lwTdd = lwNodes.find((n) => n.getAttribute('data-peek-helper') === 'tdd')!;
    expect(lwGrill.getAttribute('data-lw-skill-status')).toBe('disabled');
    expect(lwTdd.getAttribute('data-lw-skill-status')).toBe('conflict');
    expect(lwViewport.getAttribute('transform')).toBe('translate(77, 88) scale(1.15)');
    expect(helperPopoverBefore.hasAttribute('hidden')).toBe(false);
    expect(persistedState.cameraMode).toBe('focus');
    expect(persistedState.showCanvasDocs).toBe(false);
    expect(docRoot.querySelector('#learn-canvas-wrap')!.classList.contains('md-focus-mode')).toBe(
      true,
    );

    // Act 2: Resolve conflict back to enabled, and verify foreign namespace message is ignored
    dispatchMessage({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 1,
      totalCount: 2,
      skills: [
        { scopeId, name: 'grill-me', status: 'disabled', sets: [] },
        { scopeId, name: 'tdd', status: 'enabled', sets: [] },
      ],
    });
    dispatchMessage({
      type: 'skillsStatusUpdated',
      namespace: 'other/namespace',
      enabledCount: 99,
      totalCount: 99,
      skills: [{ scopeId, name: 'grill-me', status: 'enabled', sets: [] }],
    });

    // Assert 2
    expect(nsMetaEl.textContent).toBe('1/2 active');
    expect(tddPill.className).toBe('sk-status-pill enabled');
    expect(tddPill.getAttribute('data-action')).toBe('toggleSkill');
    expect(tddPill.innerHTML).toContain('Enabled');
    expect(sgTdd.getAttribute('data-sg-status')).toBe('enabled');
    expect(lwTdd.getAttribute('data-lw-skill-status')).toBe('enabled');

    // Assert 3: Subsequent Skills directory search re-renders from updated in-memory data.skills
    for (const fn of skillsRoot.listeners.get('input') ?? []) {
      fn({ target: { id: 'sk-search', value: 'grill-me' } });
    }
    expect(gridBody.innerHTML).toContain('sk-card is-disabled');
    expect(gridBody.innerHTML).toContain('Disabled');
  });

  it('openNamespaceGuidePanel_DisposedOrPanelClosedWhileAwaitingAsyncReadsOrPostMessage_DoesNotOpenUpdateOrReveal', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\n---\n# Grill Me\n';
    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
    ]);
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash),
        },
      }),
    });

    // Case 1: Extension disposed while awaiting Promise.all([getNamespaceGuide, getNamespaceGraph])
    const service1 = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake1 = createLiveSyncFakeHost(fs, ['/repo']);
    let releaseGuide1!: () => void;
    const origGetGuide1 = service1.getNamespaceGuide.bind(service1);
    service1.getNamespaceGuide = async (ns, opts) => {
      await new Promise<void>((resolve) => {
        releaseGuide1 = resolve;
      });
      return origGetGuide1(ns, opts);
    };
    const ext1 = activateSkillBaseExtension(fake1.host, service1, { debounceMs: 20 });
    await ext1.refresh();
    const groups1 = await ext1.treeProvider.getChildren();
    const mpGroup1 = groups1.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;

    // Act 1
    const pendingOpen1 = fake1.runCommand('skillbase.viewNamespaceGuide', mpGroup1);
    await Promise.resolve();
    ext1.dispose();
    releaseGuide1();
    await pendingOpen1;

    // Assert 1: panel must never be opened after extension disposal
    expect(fake1.panels.size).toBe(0);

    // Case 2: Existing panel closed while awaiting postMessage inside openNamespaceGuidePanel
    const service2 = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    let openPanelCount = 0;
    let releasePostMessage!: () => void;
    let simulateClosePanel!: () => void;
    const fake2 = createLiveSyncFakeHost(fs, ['/repo']);
    const baseOpenWebview = fake2.host.openWebviewPanel;
    let deferNextPostMessage = false;
    const wrappedHost: VsCodeHost = {
      ...fake2.host,
      openWebviewPanel: (panelId, title, html, onMessage) => {
        openPanelCount += 1;
        const inner = baseOpenWebview(panelId, title, html, onMessage);
        simulateClosePanel = () => {
          inner.dispose();
        };
        return {
          ...inner,
          postMessage: async (msg) => {
            if (deferNextPostMessage) {
              await new Promise<void>((resolve) => {
                releasePostMessage = resolve;
              });
            }
            await inner.postMessage(msg);
          },
        };
      },
    };
    const ext2 = activateSkillBaseExtension(wrappedHost, service2, { debounceMs: 20 });
    await ext2.refresh();
    const groups2 = await ext2.treeProvider.getChildren();
    const mpGroup2 = groups2.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;

    await fake2.runCommand('skillbase.viewNamespaceGuide', mpGroup2);
    const trackedPanel2 = fake2.panels.get('namespace:mattpocock/skills')!;
    expect(openPanelCount).toBe(1);
    expect(trackedPanel2.htmlAssignCount).toBe(1);
    expect(trackedPanel2.revealedCount).toBe(0);

    // Act 2: Re-open existing panel (unchanged metadata -> calls postMessage), close panel before postMessage finishes
    deferNextPostMessage = true;
    const pendingReveal = fake2.runCommand('skillbase.viewNamespaceGuide', mpGroup2);
    await new Promise((r) => setTimeout(r, 10));
    simulateClosePanel();
    releasePostMessage();
    await pendingReveal;

    // Assert 2: closed panel must not be updated or revealed
    expect(trackedPanel2.disposed).toBe(true);
    expect(trackedPanel2.htmlAssignCount).toBe(1);
    expect(trackedPanel2.revealedCount).toBe(0);
    expect(openPanelCount).toBe(1);

    // Case 3: Existing panel closed while awaiting getNamespaceGuide/getNamespaceGraph reads
    deferNextPostMessage = false;
    await fake2.runCommand('skillbase.viewNamespaceGuide', mpGroup2);
    expect(openPanelCount).toBe(2);
    const trackedPanel3 = fake2.panels.get('namespace:mattpocock/skills')!;
    let releaseGuide3!: () => void;
    const origGetGuide2 = service2.getNamespaceGuide.bind(service2);
    service2.getNamespaceGuide = async (ns, opts) => {
      await new Promise<void>((resolve) => {
        releaseGuide3 = resolve;
      });
      return origGetGuide2(ns, opts);
    };

    // Act 3
    const pendingReopen3 = fake2.runCommand('skillbase.viewNamespaceGuide', mpGroup2);
    await Promise.resolve();
    simulateClosePanel();
    releaseGuide3();
    await pendingReopen3;

    // Assert 3: closed panel must not be re-opened, updated, or revealed
    expect(openPanelCount).toBe(2);
    expect(trackedPanel3.htmlAssignCount).toBe(1);
    expect(trackedPanel3.revealedCount).toBe(0);

    ext2.dispose();
  });

  it('renderNamespaceGuideHtml_StaticViewportShellAndWorkspaceDocPresence_Emits100vhFlexRulesAndPlumbsPresenceIntoLearnPayload', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\n---\n# Grill Me\n';
    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
    ]);
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Clarifies decisions.',
            docsRead: [{ path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' }],
            docsWritten: [{ path: 'docs/adr/*.md', purpose: 'Records decisions.' }],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T00:00:00.000Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    const guideRes = await service.getNamespaceGuide('mattpocock/skills', {
      scopeFilter: 'workspace',
    });
    if (!discovered.ok || !guideRes.ok) throw new Error('setup failed');

    const graphResult: NamespaceGraphResult = {
      namespace: 'mattpocock/skills',
      status: 'fresh',
      sourceHash: mpHash,
      graphsPath: '/repo/.agents/skillbase-graphs.json',
      graph: createSampleGraph(mpHash),
      skills: guideRes.value.skills,
    };

    // Act
    const html = renderNamespaceGuideHtml({
      guideResult: guideRes.value,
      graphResult,
      allSkills: discovered.value,
      invocationFilter: 'all',
      workspaceDocPresence: {
        'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
        'docs/adr/*.md': { exists: false, matches: [] },
      },
      nonce: 'nonce-100vh',
    });

    // Assert: 100vh static outer shell & flex coach scrolling rules
    expect(html).toContain('html:has(body.ns-guide-body)');
    expect(html).toContain('height: 100vh;');
    expect(html).toContain('#ns-panel-skills:not(.hidden)');
    expect(html).toContain('.coach-body > *');
    expect(html).toContain('flex-shrink: 0;');

    // Assert: workspaceDocPresence serialized into Learn flow payload
    expect(html).toContain('"workspaceDocPresence"');
    expect(html).toContain('"GLOSSARY.md":{"exists":true,"matches":["GLOSSARY.md"]}');
    expect(html).toContain('"docs/adr/*.md":{"exists":false,"matches":[]}');
  });

  it('Given an open Namespace Guide panel, when openWorkspaceDoc is sent for 0, 1, or >1 workspace matches and when workspace .md files change on refresh, then host routes files cleanly and live presence updates', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\n---\n# Grill Me\n';
    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
    ]);
    const fs = new InMemoryFileSystem({
      '/repo/GLOSSARY.md': '# Glossary\n',
      '/repo/docs/adr/0001-a.md': '# A\n',
      '/repo/docs/adr/0002-b.md': '# B\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Clarifies decisions.',
            docsRead: [{ path: 'GLOSSARY.md', purpose: 'Canonical terms.' }],
            docsWritten: [
              { path: 'docs/adr/*.md', purpose: 'ADR files.' },
              { path: 'CONSTRAINTS.md', purpose: 'Project constraints.' },
            ],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T00:00:00.000Z',
          },
        },
        namespaces: {},
      }),
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash),
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createLiveSyncFakeHost(fs, ['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    const nsPanel = fake.panels.get('namespace:mattpocock/skills')!;

    expect(nsPanel.html).toContain('"CONSTRAINTS.md":{"exists":false,"matches":[]}');

    // Act 1: openWorkspaceDoc from Namespace Guide (0, 1, >1 matches)
    await nsPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'CONSTRAINTS.md' });
    await nsPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'GLOSSARY.md' });
    fake.quickPickQueue.push('docs/adr/0001-a.md');
    await nsPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'docs/adr/*.md' });

    // Act 2: Add CONSTRAINTS.md on disk and refresh -> Namespace Guide re-renders with live presence
    await fs.writeFile('/repo/CONSTRAINTS.md', '# Constraints\n');
    await ext.refresh();

    ext.dispose();

    // Assert
    expect(fake.infoMessages).toContain('"CONSTRAINTS.md" is not in this workspace yet.');
    expect(fake.openedFiles).toEqual([
      path.resolve('/repo/GLOSSARY.md'),
      path.resolve('/repo/docs/adr/0001-a.md'),
    ]);
    expect(fake.quickPickCalls[0]?.items).toEqual(['docs/adr/0001-a.md', 'docs/adr/0002-b.md']);
    expect(nsPanel.htmlAssignCount).toBe(2);
    expect(nsPanel.html).toContain('"CONSTRAINTS.md":{"exists":true,"matches":["CONSTRAINTS.md"]}');
  });
});
