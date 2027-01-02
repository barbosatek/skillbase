import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import {
  computeSkillContentHash,
  SkillBaseService,
  type NamespaceGraphResult,
} from '@skillbase/core';
import {
  activateSkillBaseExtension,
  buildSkillResourceUri,
  collectDocPatternsFromSkills,
  escapeHtml,
  formatArrows,
  formatInlineCode,
  indexSkillsByWorkspacePrecedence,
  parseDraggedSkills,
  renderNamespaceGuideHtml,
  renderSkillInspectorHtml,
  serializeDraggedSkills,
  serializeSafeInlineJson,
  SkillDecorationProvider,
  type FileDecorationProviderLike,
  type FileSystemWatcherHandle,
  type MultiQuickPickItem,
  type NamespaceGuideWebviewState,
  type SkillBaseTreeNode,
  type SkillSetTreeNode,
  type StatusBarHandle,
  type TreeCheckboxChange,
  type TreeDataProviderLike,
  type TreeViewBadge,
  type TreeViewOptions,
  type VsCodeHost,
  type WebviewPanelHandle,
} from '@skillbase/vscode';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

interface FakeWebviewPanel {
  readonly panelId: string;
  title: string;
  html: string;
  revealedCount: number;
  disposed: boolean;
  readonly postedMessages: unknown[];
  sendMessage(msg: unknown): Promise<void>;
  simulateClose(): void;
}

function createEnhancedFakeHost(fs: InMemoryFileSystem, initialRoots: readonly string[]) {
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const treeViews = new Map<
    string,
    {
      description: string | undefined;
      badge: TreeViewBadge | undefined;
      revealed: unknown[];
      options?: TreeViewOptions<unknown>;
      checkboxListeners: Set<(changes: readonly TreeCheckboxChange<unknown>[]) => void>;
    }
  >();
  let decorationProvider: FileDecorationProviderLike | null = null;
  const webviewPanels = new Map<string, FakeWebviewPanel>();
  const clipboardHistory: string[] = [];
  const infoMessages: string[] = [];
  const warningMessages: string[] = [];
  const errorMessages: string[] = [];
  const openedFiles: string[] = [];
  const openedPreviews: string[] = [];
  const inputQueue: Array<string | undefined> = [];
  const quickPickQueue: Array<string | undefined> = [];
  const quickPickCalls: Array<{ readonly items: readonly string[]; readonly placeHolder: string }> =
    [];
  const multiQuickPickQueue: Array<readonly string[] | undefined> = [];
  const modalQueue: Array<string | undefined> = [];
  const workspaceState = new Map<string, unknown>();

  const host: VsCodeHost = {
    getWorkspaceRoots: () => initialRoots,
    registerTreeDataProvider: <TNode>(
      viewId: string,
      _provider: TreeDataProviderLike<TNode>,
      options?: TreeViewOptions<TNode>,
    ) => {
      const record = {
        description: undefined as string | undefined,
        badge: undefined as TreeViewBadge | undefined,
        revealed: [] as unknown[],
        options: options as TreeViewOptions<unknown> | undefined,
        checkboxListeners: new Set<(changes: readonly TreeCheckboxChange<unknown>[]) => void>(),
      };
      treeViews.set(viewId, record);
      return {
        setDescription: (desc) => {
          record.description = desc;
        },
        setBadge: (badge) => {
          record.badge = badge;
        },
        onDidChangeCheckboxState: (listener) => {
          const wrapped = listener as (changes: readonly TreeCheckboxChange<unknown>[]) => void;
          record.checkboxListeners.add(wrapped);
          return {
            dispose: () => {
              record.checkboxListeners.delete(wrapped);
            },
          };
        },
        reveal: async (node) => {
          record.revealed.push(node);
        },
        dispose: () => {},
      };
    },
    registerFileDecorationProvider: (provider) => {
      decorationProvider = provider;
      return { dispose: () => {} };
    },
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
    openMarkdownPreview: async (filePath) => {
      openedPreviews.push(filePath);
    },
    openVirtualMarkdownPreview: async () => {},
    openWebviewPanel: (panelId, title, html, onMessage): WebviewPanelHandle => {
      const disposeListeners = new Set<() => void>();
      const fakePanel: FakeWebviewPanel = {
        panelId,
        title,
        html,
        revealedCount: 0,
        disposed: false,
        postedMessages: [],
        sendMessage: async (msg) => {
          await onMessage(msg);
        },
        simulateClose: () => {
          fakePanel.disposed = true;
          for (const fn of disposeListeners) fn();
        },
      };
      webviewPanels.set(panelId, fakePanel);
      return {
        update: (nextTitle, nextHtml) => {
          fakePanel.title = nextTitle;
          fakePanel.html = nextHtml;
        },
        reveal: () => {
          fakePanel.revealedCount += 1;
        },
        postMessage: async (msg) => {
          fakePanel.postedMessages.push(msg);
        },
        onDidDispose: (listener) => {
          disposeListeners.add(listener);
          return { dispose: () => disposeListeners.delete(listener) };
        },
        dispose: () => {
          fakePanel.disposed = true;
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
    writeClipboard: async (text) => {
      clipboardHistory.push(text);
    },
    showInputBox: async () => inputQueue.shift(),
    showQuickPick: async (items, opts) => {
      quickPickCalls.push({ items: [...items], placeHolder: opts.placeHolder });
      return quickPickQueue.shift();
    },
    showMultiQuickPick: async (_items: readonly MultiQuickPickItem[]) =>
      multiQuickPickQueue.shift(),
    showWarningModal: async () => modalQueue.shift(),
    trashEntry: async (targetPath, info) => {
      await fs.rm(targetPath, { recursive: !info.isSymbolicLink, force: true });
    },
    showInformationMessage: (msg) => infoMessages.push(msg),
    showWarningMessage: (msg) => warningMessages.push(msg),
    showErrorMessage: (msg) => errorMessages.push(msg),
  };

  return {
    host,
    treeViews,
    webviewPanels,
    clipboardHistory,
    infoMessages,
    warningMessages,
    errorMessages,
    openedFiles,
    openedPreviews,
    inputQueue,
    quickPickQueue,
    quickPickCalls,
    multiQuickPickQueue,
    modalQueue,
    getDecorationProvider: () => decorationProvider,
    runCommand: async (id: string, ...args: unknown[]) => {
      const fn = commands.get(id);
      if (fn === undefined) throw new Error(`Command not registered: ${id}`);
      return fn(...args);
    },
    emitCheckbox: async <TNode>(viewId: string, changes: readonly TreeCheckboxChange<TNode>[]) => {
      const view = treeViews.get(viewId);
      if (view === undefined) throw new Error(`View not registered: ${viewId}`);
      for (const listener of view.checkboxListeners) {
        await listener(changes as readonly TreeCheckboxChange<unknown>[]);
      }
    },
  };
}

describe('Proposal A: Enhanced Native Workbench (Checkboxes, Decorations, Sets DnD, Webview Inspector & Namespace Guide)', () => {
  it('SkillDecorationProvider_ConflictStaleShadowedPriority_ReturnsHighestPriorityBadge', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/stale-one/SKILL.md': '---\nname: stale-one\n---\nChanged\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'unassigned/stale-one': {
            summary: 'Old',
            docsRead: [],
            docsWritten: [],
            contentHash: '0'.repeat(64),
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'unassigned/dup': {
            summary: 'Also stale',
            docsRead: [],
            docsWritten: [],
            contentHash: '0'.repeat(64),
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');

    const provider = new SkillDecorationProvider();
    const changeSpy = vi.fn();
    const sub = provider.onDidChangeFileDecorations(changeSpy);

    // Act
    provider.update(discovered.value);
    const dupSkill = discovered.value.find((s) => s.name === 'dup')!;
    const staleSkill = discovered.value.find((s) => s.name === 'stale-one')!;
    const globalTdd = discovered.value.find((s) => s.name === 'tdd' && s.scopeKind === 'global')!;
    const wsTdd = discovered.value.find((s) => s.name === 'tdd' && s.scopeKind === 'workspace')!;

    // Assert
    expect(changeSpy).toHaveBeenCalledTimes(1);
    expect(provider.provideFileDecoration(buildSkillResourceUri(dupSkill))).toEqual(
      expect.objectContaining({ badge: '!', colorId: 'error' }),
    );
    expect(provider.provideFileDecoration(buildSkillResourceUri(staleSkill))).toEqual(
      expect.objectContaining({ badge: '~', colorId: 'warning' }),
    );
    expect(provider.provideFileDecoration(buildSkillResourceUri(globalTdd))).toEqual(
      expect.objectContaining({ badge: 'S', colorId: 'muted' }),
    );
    expect(provider.provideFileDecoration(buildSkillResourceUri(wsTdd))).toBeUndefined();
    expect(provider.provideFileDecoration('skillbase-skill:/missing/none')).toBeUndefined();
    sub.dispose();
  });

  it('DragPayloadHelpers_ValidAndMalformedInputs_SerializeAndParseSafely', () => {
    // Arrange
    const raw = serializeDraggedSkills([{ scopeId: 'workspace', name: 'grill-me' }]);

    // Act & Assert
    expect(parseDraggedSkills(raw)).toEqual([{ scopeId: 'workspace', name: 'grill-me' }]);
    expect(parseDraggedSkills('{broken')).toEqual([]);
    expect(parseDraggedSkills('{"not":"array"}')).toEqual([]);
  });

  it('InspectorWebviewRenderer_EscapingAndSinglePassWorkflowLinking_ProducesSafeInteractiveHtml', async () => {
    // Arrange
    const grillMd =
      '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill <script>alert(1)</script>';
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          'grill-me-plus': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills-disabled/mattpocock/skills/grill-me-plus/SKILL.md':
        '---\nname: grill-me-plus\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs an interview for <teams> & "devs".',
            whenToUse: ['When requirements feel ambiguous before coding.'],
            howItWorks: ['Walks each decision branch.', 'Outputs shared decisions.'],
            docsRead: [{ path: 'GLOSSARY.md', purpose: 'Reads canonical terms.' }],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: ['Manual only'],
            differences: ['Wrapper around grilling'],
            examples: ["/grill-me design 'my' CLI"],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me then /grill-me-plus'],
            updatedAt: '2026-12-27T00:00:00Z',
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

    const wsGrill = discovered.value.find(
      (s) => s.name === 'grill-me' && s.scopeKind === 'workspace',
    )!;
    const globalGrill = discovered.value.find(
      (s) => s.name === 'grill-me' && s.scopeKind === 'global',
    )!;
    const missingSkill = discovered.value.find((s) => s.name === 'grill-me-plus')!;

    // Act
    const freshHtml = renderSkillInspectorHtml({
      skill: wsGrill,
      rawMarkdown: grillMd,
      shadowsLowerScopes: [globalGrill],
      nonce: 'abc123',
    });
    const missingHtml = renderSkillInspectorHtml({
      skill: missingSkill,
      rawMarkdown: '# Raw',
      shadowsLowerScopes: [],
      nonce: 'abc123',
    });
    const guideHtml = renderNamespaceGuideHtml({
      guideResult: guideRes.value,
      invocationFilter: 'all',
      nonce: 'abc123',
    });

    // Assert
    expect(escapeHtml(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
    expect(freshHtml).toContain('nonce-abc123');
    expect(freshHtml).toContain('<h2>When to Use</h2>');
    expect(freshHtml).toContain('When requirements feel ambiguous before coding.');
    expect(freshHtml).toContain('<h2>How It Works</h2>');
    expect(freshHtml).toContain('Walks each decision branch.');
    expect(freshHtml).toContain('Markdown Docs');
    expect(freshHtml).toContain('GLOSSARY.md');
    expect(freshHtml).toContain('Reads canonical terms.');
    expect(freshHtml).not.toContain('Read-only (none)');
    expect(freshHtml).toContain('shadows lower-precedence copies');
    expect(freshHtml).not.toContain('<script>alert(1)</script>');
    // Missing explanation defaults Raw SKILL.md tab to active
    expect(missingHtml).toContain('class="tab-btn active" data-tab="raw"');
    expect(guideHtml).toContain('Matt Pocock');
    expect(guideHtml).toContain('class="ns-stage"');
    expect(guideHtml).not.toContain('data-ns-seg="learn"');
    expect(guideHtml).not.toContain('data-ns-seg="graph"');
    expect(guideHtml).not.toContain('data-ns-seg="skills"');
    expect(guideHtml).toContain('data-open-skill-graph="grill-me"');
    expect(guideHtml).toContain('data-open-skill-graph="grill-me-plus"');
  });

  it('Given skills, conflicts, sets, and explanations, when using native checkboxes, drag-to-set, Attention Items, multi-select sets, and interactive Inspector/Guide WebviewPanels, then all workflows sync live', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
          'stale-one': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { planning: ['mattpocock/skills/grill-me'], emptySet: [] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\nDisabled\n',
      '/repo/.agents/skills/stale-one/SKILL.md': '---\nname: stale-one\n---\nUpdated\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a structured interview.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: ['Manual only'],
            differences: [],
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'mattpocock/skills/stale-one': {
            summary: 'Stale summary',
            docsRead: [],
            docsWritten: [],
            contentHash: '0'.repeat(64),
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me', '2. /stale-one'],
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createEnhancedFakeHost(fs, ['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    // Verify Activity Bar attention badge = 1 conflict + 1 stale = 2
    expect(fake.treeViews.get('skillbase.skillsView')?.badge?.value).toBe(2);

    // 1. Native checkbox on SKILLS disables grill-me
    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups[0]!;
    const children = await ext.treeProvider.getChildren(mpGroup);
    const grillNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;
    const dupNode = children.find(
      (c) => c.kind === 'skill' && c.skill.name === 'dup' && c.skill.physicalState === 'disabled',
    )!;
    const staleNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'stale-one')!;

    expect(ext.treeProvider.getTreeItem(grillNode).checkboxState).toBe('checked');
    expect(ext.treeProvider.getTreeItem(dupNode).checkboxState).toBe('unchecked');
    expect(ext.treeProvider.getTreeItem(grillNode).tooltipMarkdown).toContain(
      'command:skillbase.toggleSkill',
    );

    await fake.emitCheckbox<SkillBaseTreeNode>('skillbase.skillsView', [
      { node: grillNode, checked: false },
    ]);
    expect(
      await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/grill-me/SKILL.md'),
    ).toBe(true);

    // 2. Checking a same-namespace duplicate intercepts and resolves conflict safely
    fake.quickPickQueue.push('active');
    await fake.emitCheckbox<SkillBaseTreeNode>('skillbase.skillsView', [
      { node: dupNode, checked: true },
    ]);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md')).toBe(
      false,
    );
    // Badge drops from 2 -> 1 (only stale-one left)
    expect(fake.treeViews.get('skillbase.skillsView')?.badge?.value).toBe(1);

    // 3. SKILL SETS view: inspect emptySet, drag stale-one onto emptySet, toggle set checkbox, create & delete set
    const setRoots = await ext.setsTreeProvider.getChildren();
    const emptySetNode = setRoots.find((n) => n.kind === 'set-group' && n.set.name === 'emptySet')!;
    expect(ext.setsTreeProvider.getTreeItem(emptySetNode).description).toContain('empty');

    const skillsDnd = fake.treeViews.get('skillbase.skillsView')?.options?.dragAndDrop;
    const setsDnd = fake.treeViews.get('skillbase.setsView')?.options?.dragAndDrop;
    const dragPayload = skillsDnd?.handleDrag?.([staleNode]);
    expect(dragPayload).toBeDefined();
    await setsDnd?.handleDrop?.(emptySetNode, dragPayload!);

    const updatedSetRoots = await ext.setsTreeProvider.getChildren();
    const populatedEmptySet = updatedSetRoots.find(
      (n) => n.kind === 'set-group' && n.set.name === 'emptySet',
    )!;
    const emptySetChildren = await ext.setsTreeProvider.getChildren(populatedEmptySet);
    expect(emptySetChildren).toHaveLength(1);
    expect(ext.setsTreeProvider.getTreeItem(emptySetChildren[0]!).label).toBe('stale-one');

    // Toggle set checkbox on planning (re-enables grill-me!)
    const planningSet = updatedSetRoots.find(
      (n) => n.kind === 'set-group' && n.set.name === 'planning',
    )!;
    await fake.emitCheckbox<SkillSetTreeNode>('skillbase.setsView', [
      { node: planningSet, checked: true },
    ]);
    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(true);

    // Create new set via skillbase.createSet
    fake.inputQueue.push('review-kit');
    await fake.runCommand('skillbase.createSet');
    expect(ext.treeProvider.getSnapshot().sets.some((s) => s.name === 'review-kit')).toBe(true);

    // 4. pickGroupMode, resetInvocationFilter, showAttentionItems
    fake.quickPickQueue.push('Scope');
    await fake.runCommand('skillbase.pickGroupMode');
    expect(ext.treeProvider.getGroupMode()).toBe('scope');
    await fake.runCommand('skillbase.resetInvocationFilter');
    expect(ext.treeProvider.getInvocationFilter()).toBe('all');

    fake.quickPickQueue.push('[STALE] mattpocock/skills/stale-one (workspace)');
    await fake.runCommand('skillbase.showAttentionItems');
    const staleSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'stale-one')!;
    const grillSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'grill-me')!;
    const stalePanel = fake.webviewPanels.get(`skill:${staleSkill.scopeId}:stale-one`);
    expect(stalePanel).toBeDefined();
    expect(fake.treeViews.get('skillbase.skillsView')?.revealed.length).toBeGreaterThan(0);

    // 5. Interactive WebviewPanel messages (copyText, toggleSkill, openNamespaceGuide, enable/disableNamespace, deleteSkill)
    await stalePanel!.sendMessage({ type: 'copyText', text: '/skillbase-setup stale-one' });
    expect(fake.clipboardHistory).toContain('/skillbase-setup stale-one');

    await stalePanel!.sendMessage({ type: 'toggleSkill' });
    expect(
      await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/stale-one/SKILL.md'),
    ).toBe(true);

    // Open Namespace Guide from Inspector badge
    await stalePanel!.sendMessage({ type: 'openNamespaceGuide', namespace: 'mattpocock/skills' });
    const nsPanel = fake.webviewPanels.get('namespace:mattpocock/skills');
    expect(nsPanel?.html).toContain('Matt Pocock');

    // Repeat open reveals existing panel instead of creating duplicate
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    expect(nsPanel?.revealedCount).toBe(1);

    // Enable namespace from Namespace Guide Webview
    await nsPanel!.sendMessage({ type: 'enableNamespace', namespace: 'mattpocock/skills' });
    expect(await fs.exists('/repo/.agents/skills/stale-one/SKILL.md')).toBe(true);

    // Jump to skill from Namespace Guide workflow chip
    await nsPanel!.sendMessage({
      type: 'openSkillInspector',
      scopeId: grillSkill.scopeId,
      skillName: 'grill-me',
    });
    const grillPanel = fake.webviewPanels.get(`skill:${grillSkill.scopeId}:grill-me`);
    expect(grillPanel?.html).toContain('Runs a structured interview.');

    // Multi-select Manage Sets from Inspector (+ Create New Set...)
    fake.multiQuickPickQueue.push(['planning', '+ Create New Set...']);
    fake.inputQueue.push('fresh-set');
    await grillPanel!.sendMessage({ type: 'manageSets' });
    expect(
      ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'grill-me')?.sets,
    ).toContain('fresh-set');

    // Open raw file from Inspector
    await grillPanel!.sendMessage({ type: 'openRawSkillFile' });
    expect(
      fake.openedPreviews.some((p) => p === path.resolve('/repo/.agents/skills/grill-me/SKILL.md')),
    ).toBe(true);

    // Delete stale-one from Inspector -> disposes stalePanel cleanly!
    fake.modalQueue.push('Move to Trash');
    await stalePanel!.sendMessage({ type: 'deleteSkill' });
    expect(stalePanel!.disposed).toBe(true);
    expect(fake.treeViews.get('skillbase.skillsView')?.badge).toBeUndefined();

    // showAttentionItems when 0 items left
    await fake.runCommand('skillbase.showAttentionItems');
    expect(fake.infoMessages.some((m) => m.includes('No conflicts or stale'))).toBe(true);

    ext.dispose();
    expect(nsPanel!.disposed).toBe(true);
    expect(grillPanel!.disposed).toBe(true);
  });

  it('renderNamespaceGuideHtml_UnifiedHubWithAndWithoutJourneys_RendersWorkflowStripSwissDirectoryFiltersAndConflictRouting', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';
    const hiddenMd = '---\nname: hidden-helper\nuser-invocable: false\n---\n# Hidden Helper\n';
    const dupMd = '---\nname: dup-skill\n---\n# Dup Skill\n';
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          'hidden-helper': { source: 'mattpocock/skills' },
          'dup-skill': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md': tddMd,
      '/repo/.agents/skills/hidden-helper/SKILL.md': hiddenMd,
      '/repo/.agents/skills/dup-skill/SKILL.md': dupMd,
      '/repo/.agents/skills-disabled/mattpocock/skills/dup-skill/SKILL.md': dupMd,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a structured interview.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            examples: ['/grill-me plan feature'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-30T00:00:00Z',
          },
          'mattpocock/skills/tdd': {
            summary: 'Drives red-green-refactor loops.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Testing',
            examples: ['/tdd'],
            contentHash: computeSkillContentHash(tddMd, null),
            updatedAt: '2026-12-30T00:00:00Z',
          },
          'mattpocock/skills/hidden-helper': {
            summary: 'Model-only background helper.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Testing',
            examples: [],
            contentHash: computeSkillContentHash(hiddenMd, null),
            updatedAt: '2026-12-30T00:00:00Z',
          },
          'mattpocock/skills/dup-skill': {
            summary: 'Exists in both active and disabled directories.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            examples: [],
            contentHash: computeSkillContentHash(dupMd, null),
            updatedAt: '2026-12-30T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['Start with /grill-me then invoke /tdd'],
            updatedAt: '2026-12-30T00:00:00Z',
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

    const graphWithJourneys: NamespaceGraphResult = {
      namespace: 'mattpocock/skills',
      status: 'fresh',
      sourceHash: 'h1',
      graphsPath: '/repo/.agents/skillbase-graphs.json',
      skills: guideRes.value.skills,
      graph: {
        namespace: 'mattpocock/skills',
        authorDisplayName: 'Matt Pocock',
        mentalModel: {
          headline: 'Spine + Helpers',
          summary: 'Structured flow.',
          routerSkill: 'grill-me',
          setupSkill: null,
          principles: [],
        },
        layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#52a9ff' }],
        nodes: [
          { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery -> Decisions' },
          { id: 'tdd', layer: 'spine', order: 1, role: 'Red-green loop' },
        ],
        edges: [
          {
            from: 'grill-me',
            to: 'tdd',
            kind: 'invokes',
            label: 'verifies behavior',
            evidence: 'Invokes tdd.',
          },
        ],
        journeys: [
          {
            id: 'main',
            title: 'Idea -> Ship',
            category: 'Core Delivery',
            userPrompt: 'Build a feature from idea to ship.',
            tagline: 'Clarify first, then build.',
            steps: [
              {
                node: 'grill-me',
                invokes: ['tdd'],
                note: 'Clarify first.',
                prompt: '/grill-me plan the feature',
              },
            ],
          },
        ],
        sourceHash: 'h1',
        updatedAt: '2026-12-30T00:00:00Z',
      },
    };

    // Act
    const htmlWithJourneys = renderNamespaceGuideHtml({
      guideResult: guideRes.value,
      graphResult: graphWithJourneys,
      invocationFilter: 'all',
      nonce: 'nonce-sk-1',
    });
    const htmlWithoutJourneys = renderNamespaceGuideHtml({
      guideResult: guideRes.value,
      invocationFilter: 'all',
      nonce: 'nonce-sk-2',
    });

    // Assert: unified boxless Hub renders search input, underline invocation tabs, Swiss Task Groups, and no legacy <table> or segmented tabs
    expect(htmlWithJourneys).toContain('Filter skills by name, category, or summary...');
    expect(htmlWithJourneys).toContain('data-hub-inv="all"');
    expect(htmlWithJourneys).toContain('data-hub-inv="user"');
    expect(htmlWithJourneys).toContain('data-hub-inv="internal"');
    expect(htmlWithJourneys).toContain('You invoke');
    expect(htmlWithJourneys).toContain('Internal');
    expect(htmlWithJourneys).toContain('Planning');
    expect(htmlWithJourneys).toContain('Testing');
    expect(htmlWithJourneys).not.toContain('<table');
    expect(htmlWithJourneys).not.toContain('data-ns-seg=');

    // Assert: when journeys exist, Hub renders Guided Workflows strip; when graph missing, Hub renders setup banner and Skills Directory rows
    const markupWithoutJourneys = htmlWithoutJourneys.replace(/<script[\s\S]*?<\/script>/gi, '');
    expect(htmlWithJourneys).toContain('class="ed-wf-strip"');
    expect(htmlWithJourneys).toContain('Start 1-step guide →');
    expect(htmlWithJourneys).toContain('Idea → Ship');
    expect(markupWithoutJourneys).not.toContain('class="ed-wf-strip"');
    expect(markupWithoutJourneys).toContain('/skillbase-setup mattpocock/skills');
    expect(markupWithoutJourneys).toContain('Skills Directory');

    // Assert: Swiss directory groups, clickable status dots, and conflict routing to Skill Inspector
    expect(htmlWithJourneys).toContain('class="ed-swiss-group"');
    expect(htmlWithJourneys).toContain('data-open-skill-graph="grill-me"');
    const wsScopeId = `workspace:agent-skills:${path.resolve('/repo')}`;
    expect(htmlWithJourneys).toContain(
      `data-action="toggleSkill" data-scope-id="${wsScopeId}" data-skill-name="grill-me"`,
    );
    expect(htmlWithJourneys).toContain(
      `data-action="toggleSkill" data-scope-id="${wsScopeId}" data-skill-name="tdd"`,
    );
    // Conflict dot opens Skill Inspector and NEVER sends toggleSkill
    expect(htmlWithJourneys).toContain(
      `class="ed-dot-btn is-conflict" data-action="openSkillInspector" data-scope-id="${wsScopeId}" data-skill-name="dup-skill"`,
    );
    expect(htmlWithJourneys).not.toContain(
      `data-action="toggleSkill" data-scope-id="${wsScopeId}" data-skill-name="dup-skill"`,
    );

    // Assert: client script persists unified Learn state, compiles cleanly with vm.Script, zero inline handlers
    expect(htmlWithJourneys).toContain('focusSkillId');
    expect(htmlWithJourneys).toContain('invFilter');
    expect(htmlWithJourneys).toContain('renderSingleSkillConstellation');
    expect(htmlWithJourneys).not.toMatch(
      /\bon(?:click|change|input|load|error|keydown|keyup|mouseover|submit)\s*=/i,
    );
    const scripts = [...htmlWithJourneys.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(2);
    for (const scriptMatch of scripts) {
      expect(() => new vm.Script(scriptMatch[1]!)).not.toThrow();
    }
  });

  it('Given an open Namespace Guide WebviewPanel with normal and conflicted skills, when the webview sends toggleSkill for a normal skill and openSkillInspector for a conflict pill, then the normal skill toggles in place while the conflict opens Skill Inspector without overwriting either directory', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n# Grill\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive copy\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\nDisabled copy\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createEnhancedFakeHost(fs, ['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    const nsPanel = fake.webviewPanels.get('namespace:mattpocock/skills')!;
    const grillSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'grill-me')!;
    const dupSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'dup')!;

    // Act: click Enabled pill on grill-me -> sends toggleSkill with scopeId & skillName
    await nsPanel.sendMessage({
      type: 'toggleSkill',
      scopeId: grillSkill.scopeId,
      skillName: 'grill-me',
    });
    // Act: click Conflict pill on dup -> sends openSkillInspector with scopeId & skillName
    await nsPanel.sendMessage({
      type: 'openSkillInspector',
      scopeId: dupSkill.scopeId,
      skillName: 'dup',
    });

    // Assert
    expect(
      await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/grill-me/SKILL.md'),
    ).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills/dup/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md')).toBe(
      true,
    );
    const dupInspector = fake.webviewPanels.get(`skill:${dupSkill.scopeId}:dup`);
    expect(dupInspector).toBeDefined();
    expect(dupInspector?.html).toContain('Same-Namespace Duplicate Conflict');

    ext.dispose();
  });

  it('renderSkillInspectorHtml_UnifiedAppleCleanStyleWithRoleConflictShadowStaleAndExamples_RendersSegmentedBarCardsSyntaxExamplesAndValidScript', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
      '/home/dev/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nGlobal\n',
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive changed\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\nDisabled\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a structured interview before writing code.',
            whenToUse: ['Before writing a spec or PRD.'],
            howItWorks: ['Walks each decision branch systematically.'],
            docsRead: [{ path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' }],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: ['Manual only'],
            differences: ['Interactive grilling instead of passive summary'],
            examples: ['/grill-me design billing checkout'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-30T00:00:00Z',
          },
          'mattpocock/skills/dup': {
            summary: 'Stale conflicted skill summary.',
            docsRead: [],
            docsWritten: [{ path: 'docs/specs/file.md', purpose: 'Writes draft spec.' }],
            taskGroup: 'Planning',
            examples: ['/dup'],
            contentHash: '0'.repeat(64),
            updatedAt: '2026-12-30T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');

    const grillSkill = discovered.value.find((s) => s.name === 'grill-me')!;
    const globalDup = discovered.value.find((s) => s.name === 'dup' && s.scopeKind === 'global')!;
    const wsDup = discovered.value.find((s) => s.name === 'dup' && s.scopeKind === 'workspace')!;

    // Act
    const freshHtml = renderSkillInspectorHtml({
      skill: grillSkill,
      rawMarkdown: grillMd,
      shadowsLowerScopes: [],
      role: 'Discovery -> Decisions',
      nonce: 'nonce-ins-1',
    });
    const conflictShadowHtml = renderSkillInspectorHtml({
      skill: {
        ...wsDup,
        shadowedBy: {
          shadowedByScopeId: globalDup.scopeId,
          shadowedByScopeKind: globalDup.scopeKind,
          shadowedByScopeLabel: globalDup.scopeLabel,
        },
      },
      rawMarkdown: '# Dup',
      shadowsLowerScopes: [globalDup],
      nonce: 'nonce-ins-2',
    });

    // Assert: unified Apple-clean tokens, segmented bar, role subtitle, boxless editorial sections, syntax-colored example
    expect(freshHtml).toContain('--lw-surface');
    expect(freshHtml).toContain('--lw-bg');
    expect(freshHtml).toContain('body.vscode-light');
    expect(freshHtml).toContain('body.vscode-dark');
    expect(freshHtml).toContain('body.vscode-high-contrast');
    expect(freshHtml).toContain('class="seg-control" role="tablist"');
    expect(freshHtml).toContain('class="tab-btn active" data-tab="explanation"');
    expect(freshHtml).toContain('class="tab-btn " data-tab="raw"');
    expect(freshHtml).toContain('Discovery → Decisions');
    expect(freshHtml).toContain('class="ins-kv-strip"');
    expect(freshHtml).toContain('class="ins-section"');
    expect(freshHtml).not.toContain('class="ins-card"');
    expect(freshHtml).not.toContain('class="facts-grid"');
    expect(freshHtml).toContain('class="lw-example-box"');
    expect(freshHtml).toContain(
      '<span class="lw-prompt-slash">/grill-me</span> design billing checkout',
    );
    expect(freshHtml).toContain('data-action="toggleSkill"');
    expect(freshHtml).toContain('data-action="manageSets"');
    expect(freshHtml).toContain('data-action="assignNamespace"');
    expect(freshHtml).toContain('data-action="openRawSkillFile"');
    expect(freshHtml).toContain('data-action="deleteSkill"');

    // Assert: conflict, shadow, stale banners & external write warning pill preserved
    expect(conflictShadowHtml).toContain('Same-Namespace Duplicate Conflict');
    expect(conflictShadowHtml).toContain('data-action="resolveConflict" data-keep="active"');
    expect(conflictShadowHtml).toContain('data-action="resolveConflict" data-keep="disabled"');
    expect(conflictShadowHtml).toContain('Jump to Active Copy');
    expect(conflictShadowHtml).toContain('View Shadowed Copy');
    expect(conflictShadowHtml).toContain('Stale explanation:');
    expect(conflictShadowHtml).toContain('/skillbase-setup dup');
    expect(conflictShadowHtml).toContain('docs/specs/file.md');

    // Assert: strict CSP, zero external CDNs, zero inline handlers, valid vm.Script
    expect(freshHtml).toContain(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-nonce-ins-1';",
    );
    expect(freshHtml).not.toMatch(/https?:\/\/[^\s"'<>]*cdn/i);
    expect(freshHtml).not.toMatch(
      /\bon(?:click|change|input|load|error|keydown|keyup|mouseover|submit)\s*=/i,
    );
    const scripts = [...freshHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    expect(() => new vm.Script(scripts[0]![1]!)).not.toThrow();
  });

  it('renderInspectorAndNamespaceGuideHtml_ScriptCloseTagInScopeIdOrNamespace_EscapesInlineJsonWithoutScriptBreakout', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n# Grill\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');
    const baseSkill = discovered.value[0]!;
    const evilScopeId = 'workspace:agent-skills:</script><script>alert("xss")</script>';
    const evilNamespace = 'evil/</script><script>alert("ns")</script>';

    // Act
    const inspectorHtml = renderSkillInspectorHtml({
      skill: { ...baseSkill, scopeId: evilScopeId, namespace: evilNamespace },
      rawMarkdown: '# Grill',
      shadowsLowerScopes: [],
      nonce: 'nonce-safe-json-1',
    });
    const guideHtml = renderNamespaceGuideHtml({
      guideResult: {
        namespace: evilNamespace,
        guide: null,
        skills: [{ ...baseSkill, scopeId: evilScopeId, namespace: evilNamespace }],
      },
      invocationFilter: 'all',
      nonce: 'nonce-safe-json-2',
    });

    // Assert
    expect(inspectorHtml).not.toContain('</script><script>alert("xss")');
    expect(guideHtml).not.toContain('</script><script>alert("ns")');
    expect(inspectorHtml).toContain('\\u003c/script\\u003e');
    expect(guideHtml).toContain('\\u003c/script\\u003e');

    const inspectorScripts = [...inspectorHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(inspectorScripts).toHaveLength(1);
    expect(() => new vm.Script(inspectorScripts[0]![1]!)).not.toThrow();

    const guideScripts = [...guideHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(guideScripts.length).toBeGreaterThanOrEqual(2);
    for (const match of guideScripts) {
      expect(() => new vm.Script(match[1]!)).not.toThrow();
    }
  });

  it('renderInspectorAndNamespaceGuideHtml_RapidDoubleClickCopyButton_ClearsPreviousTimerAndRestoresOriginalLabel', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n# Grill\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');
    const skill = discovered.value[0]!;

    const inspectorHtml = renderSkillInspectorHtml({
      skill,
      rawMarkdown: '# Grill',
      shadowsLowerScopes: [],
      nonce: 'nonce-copy-1',
    });
    const guideHtml = renderNamespaceGuideHtml({
      guideResult: {
        namespace: 'mattpocock/skills',
        guide: null,
        skills: [skill],
      },
      invocationFilter: 'all',
      nonce: 'nonce-copy-2',
    });

    const inspectorScript = inspectorHtml.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1]!;
    const guideShellScript = guideHtml.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1]!;

    const runCopyDoubleClickCheck = (scriptSource: string, initialLabel: string) => {
      const clickListeners: Array<(ev: unknown) => void> = [];
      let nextTimerId = 1;
      const activeTimers = new Map<number, () => void>();
      const clearedTimerIds: number[] = [];
      const postedMessages: unknown[] = [];

      const copyButton = {
        textContent: initialLabel,
        getAttribute: (name: string) => (name === 'data-copy' ? '/skillbase-setup grill-me' : null),
        closest: (selector: string) => (selector === 'button' ? copyButton : null),
      };

      const sandbox: Record<string, unknown> = {
        document: {
          addEventListener: (type: string, fn: (ev: unknown) => void) => {
            if (type === 'click') clickListeners.push(fn);
          },
          querySelectorAll: () => [],
          querySelector: () => null,
          getElementById: () => null,
        },
        acquireVsCodeApi: () => ({
          postMessage: (msg: unknown) => postedMessages.push(msg),
          getState: () => null,
          setState: () => {},
        }),
        addEventListener: () => {},
        dispatchEvent: () => true,
        CustomEvent: class CustomEvent {
          constructor(public readonly type: string) {}
        },
        Event: class Event {
          constructor(public readonly type: string) {}
        },
        setTimeout: (fn: () => void) => {
          const id = nextTimerId++;
          activeTimers.set(id, fn);
          return id;
        },
        clearTimeout: (id: number) => {
          clearedTimerIds.push(id);
          activeTimers.delete(id);
        },
      };
      sandbox.globalThis = sandbox;
      sandbox.window = sandbox;

      new vm.Script(scriptSource).runInContext(vm.createContext(sandbox));

      // Act: rapid double-click before first timeout expires
      for (const fn of clickListeners) {
        fn({ target: copyButton, stopPropagation: () => {} });
      }
      const labelAfterFirstClick = copyButton.textContent;
      for (const fn of clickListeners) {
        fn({ target: copyButton, stopPropagation: () => {} });
      }
      const labelAfterSecondClick = copyButton.textContent;

      // Flush remaining scheduled timers
      for (const callback of [...activeTimers.values()]) {
        callback();
      }

      return {
        labelAfterFirstClick,
        labelAfterSecondClick,
        finalLabel: copyButton.textContent,
        clearedTimerIds,
        postedCount: postedMessages.length,
      };
    };

    // Act
    const inspectorResult = runCopyDoubleClickCheck(inspectorScript, 'Copy Command');
    const guideResult = runCopyDoubleClickCheck(guideShellScript, 'Copy Command');

    // Assert
    for (const res of [inspectorResult, guideResult]) {
      expect(res.postedCount).toBe(2);
      expect(res.labelAfterFirstClick).toBe('Copied');
      expect(res.labelAfterSecondClick).toBe('Copied');
      expect(res.clearedTimerIds).toEqual([1]);
      expect(res.finalLabel).toBe('Copy Command');
    }
  });

  it('WebviewHtmlUtils_EscapeInlineJsonArrowsAndWorkspacePrecedence_NormalizesAllEdgeCases', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/home/dev/.agents/skills/global-only/SKILL.md': '---\nname: global-only\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');
    const globalTdd = discovered.value.find((s) => s.name === 'tdd' && s.scopeKind === 'global')!;
    const wsTdd = discovered.value.find((s) => s.name === 'tdd' && s.scopeKind === 'workspace')!;
    const globalOnly = discovered.value.find((s) => s.name === 'global-only')!;

    // Act
    const escaped = escapeHtml(`<a href="x" data-y='z'>&</a>`);
    const safeJson = serializeSafeInlineJson({ text: '</script>&\u2028\u2029' });
    const arrows = formatArrows('idea -> spec->code');
    const wsFirstIndex = indexSkillsByWorkspacePrecedence([wsTdd, globalTdd, globalOnly]);
    const globalFirstIndex = indexSkillsByWorkspacePrecedence([globalTdd, wsTdd, globalOnly]);
    const nestedTdd = {
      ...wsTdd,
      scopeKind: 'nested' as const,
      scopeId: 'nested:agent-skills:/repo/pkg',
    };
    const disabledWsTdd = {
      ...wsTdd,
      physicalState: 'disabled' as const,
      status: 'conflict' as const,
    };
    const nestedIndex = indexSkillsByWorkspacePrecedence([wsTdd, nestedTdd, globalTdd]);
    const activeOverDisabledIndex = indexSkillsByWorkspacePrecedence([wsTdd, disabledWsTdd]);
    const disabledFirstIndex = indexSkillsByWorkspacePrecedence([disabledWsTdd, wsTdd]);
    const stateContract: NamespaceGuideWebviewState = {
      mode: 'skill',
      journeyId: null,
      stepIndex: 0,
      maxRevealed: 0,
      focusSkillId: 'tdd',
      activeDetour: null,
      activeHelper: null,
      cameraMode: 'fit',
      showCanvasDocs: true,
      search: '',
      invFilter: 'all',
    };

    // Assert
    expect(escaped).toBe('&lt;a href=&quot;x&quot; data-y=&#39;z&#39;&gt;&amp;&lt;/a&gt;');
    expect(safeJson).toBe('{"text":"\\u003c/script\\u003e\\u0026\\u2028\\u2029"}');
    expect(arrows).toBe('idea → spec → code');
    expect(wsFirstIndex.get('tdd')?.scopeKind).toBe('workspace');
    expect(globalFirstIndex.get('tdd')?.scopeKind).toBe('workspace');
    expect(nestedIndex.get('tdd')?.scopeKind).toBe('nested');
    expect(activeOverDisabledIndex.get('tdd')?.physicalState).toBe('active');
    expect(disabledFirstIndex.get('tdd')?.physicalState).toBe('active');
    expect(wsFirstIndex.get('global-only')?.scopeKind).toBe('global');
    expect(stateContract.mode).toBe('skill');
    expect(stateContract.focusSkillId).toBe('tdd');
    expect(stateContract.invFilter).toBe('all');
  });

  it('formatInlineCode_HtmlAndBackticks_EscapesRawHtmlAndFormatsNonEmptyCodeSpans', () => {
    // Arrange
    const raw =
      'Reads `GLOSSARY.md` & `<script>alert(1)</script>`, ignores `` empty, and escapes <b>raw</b>.';

    // Act
    const formatted = formatInlineCode(raw);

    // Assert
    expect(formatted).toBe(
      'Reads <code class="md-inline-code">GLOSSARY.md</code> &amp; <code class="md-inline-code">&lt;script&gt;alert(1)&lt;/script&gt;</code>, ignores `` empty, and escapes &lt;b&gt;raw&lt;/b&gt;.',
    );
    expect(formatted).not.toContain('<script>');
    expect(formatted).not.toContain('<b>raw</b>');
  });

  it('collectDocPatternsFromSkills_MultipleSkillsWithDuplicates_ReturnsSortedDeduplicatedPatterns', async () => {
    // Arrange
    const aMd = '---\nname: alpha\n---\n# Alpha\n';
    const bMd = '---\nname: beta\n---\n# Beta\n';
    const cMd = '---\nname: gamma\n---\n# Gamma\n';
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/alpha/SKILL.md': aMd,
      '/repo/.agents/skills/beta/SKILL.md': bMd,
      '/repo/.agents/skills/gamma/SKILL.md': cMd,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'unassigned/alpha': {
            summary: 'Alpha',
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Terms' },
              { path: 'AGENTS.md', purpose: 'Rules' },
            ],
            docsWritten: [{ path: 'docs/adr/*.md', purpose: 'ADRs' }],
            contentHash: computeSkillContentHash(aMd, null),
            updatedAt: '2026-12-31T00:00:00Z',
          },
          'unassigned/beta': {
            summary: 'Beta',
            docsRead: [{ path: 'docs/adr/*.md', purpose: 'Checks ADRs' }],
            docsWritten: [{ path: 'docs/specs/*.md', purpose: 'Specs' }],
            contentHash: computeSkillContentHash(bMd, null),
            updatedAt: '2026-12-31T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');

    // Act
    const patterns = collectDocPatternsFromSkills(discovered.value);

    // Assert
    expect(patterns).toEqual(['AGENTS.md', 'docs/adr/*.md', 'docs/specs/*.md', 'GLOSSARY.md']);
  });

  it('renderSkillInspectorHtml_BoxlessEditorialWithMarkdownDocsAndPresence_RendersKvStripTwoColumnDocsInlineCodeAndFiresOpenWorkspaceDoc', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const noDocsMd = '---\nname: plain-model\nuser-invocable: false\n---\n# Plain Model\n';
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: {
          planning: ['mattpocock/skills/grill-me'],
          architecture: ['mattpocock/skills/grill-me'],
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/plain-model/SKILL.md': noDocsMd,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Walks `AGENTS.md` decisions and rejects <script>x</script> assumptions.',
            whenToUse: ['Before writing `docs/specs/*.md` specs.'],
            howItWorks: ['Reads `GLOSSARY.md` terms first.'],
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Loads canonical terms before questioning.' },
              { path: 'CONSTRAINTS.md', purpose: 'Checks hard project boundaries.' },
            ],
            docsWritten: [
              { path: 'docs/adr/*.md', purpose: 'Records accepted architectural decisions.' },
            ],
            taskGroup: 'Planning',
            platformLimits: ['Needs `user-only` slash invocation.'],
            differences: ['More interactive than `research`.'],
            examples: ['/grill-me design auth'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T00:00:00Z',
          },
          'unassigned/plain-model': {
            summary: 'Background helper with no workspace docs.',
            docsRead: [],
            docsWritten: [],
            contentHash: computeSkillContentHash(noDocsMd, null),
            updatedAt: '2026-12-31T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    if (!discovered.ok) throw new Error('discovery failed');

    const grillSkill = discovered.value.find((s) => s.name === 'grill-me')!;
    const plainSkill = discovered.value.find((s) => s.name === 'plain-model')!;
    const docPresence = {
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'CONSTRAINTS.md': { exists: false, matches: [] },
      'docs/adr/*.md': {
        exists: true,
        matches: ['docs/adr/0001-init.md', 'docs/adr/0002-docs.md'],
      },
    };

    // Act
    const html = renderSkillInspectorHtml({
      skill: { ...grillSkill, isSymlink: true },
      rawMarkdown: grillMd,
      shadowsLowerScopes: [],
      workspaceDocPresence: docPresence,
      nonce: 'nonce-ed-1',
    });
    const plainHtml = renderSkillInspectorHtml({
      skill: plainSkill,
      rawMarkdown: noDocsMd,
      shadowsLowerScopes: [],
      workspaceDocPresence: {},
      nonce: 'nonce-ed-2',
    });
    const noneTriggerHtml = renderSkillInspectorHtml({
      skill: { ...plainSkill, invocationMode: 'none' },
      rawMarkdown: noDocsMd,
      shadowsLowerScopes: [],
      nonce: 'nonce-ed-3',
    });
    const bothTriggerHtml = renderSkillInspectorHtml({
      skill: { ...plainSkill, invocationMode: 'both' },
      rawMarkdown: noDocsMd,
      shadowsLowerScopes: [],
      nonce: 'nonce-ed-4',
    });

    // Assert: labeled Key-Value strip
    expect(html).toContain('class="ins-kv-strip"');
    expect(html).toContain('Namespace:');
    expect(html).toContain('data-action="openNamespaceGuide" data-namespace="mattpocock/skills"');
    expect(html).toContain('mattpocock/skills ↗');
    expect(html).toContain('Install Scope:');
    expect(html).toContain('Workspace');
    expect(html).toContain('State:');
    expect(html).toContain('Enabled');
    expect(html).toContain('Invocation:');
    expect(html).toContain('Manual (/slash only)');
    expect(html).toContain('Group:');
    expect(html).toContain('Planning');
    expect(html).toContain('Sets:');
    expect(html).toContain('architecture, planning');
    expect(html).toContain('Symlink:');
    expect(html).toContain('Yes');

    // Assert: unassigned + model-only + both + none + no Markdown Docs when empty
    expect(plainHtml).toContain('Namespace:');
    expect(plainHtml).toContain('Unassigned');
    expect(plainHtml).toContain('Agent-only (auto)');
    expect(plainHtml).not.toContain('Symlink:');
    expect(plainHtml).not.toContain('Markdown Docs');
    expect(noneTriggerHtml).toContain('Invocation:');
    expect(noneTriggerHtml).toContain('>None (not invocable)<');
    expect(bothTriggerHtml).toContain('Manual or agent (auto + /slash)');

    // Assert: boxless editorial layout, zero Produces / External Writes, inline code formatting
    expect(html).not.toContain('class="ins-card"');
    expect(html).not.toContain('class="facts-grid"');
    expect(html).not.toContain('>Produces<');
    expect(html).not.toContain('External Writes');
    expect(html).toContain('<code class="md-inline-code">AGENTS.md</code>');
    expect(html).toContain('<code class="md-inline-code">docs/specs/*.md</code>');
    expect(html).toContain('<code class="md-inline-code">GLOSSARY.md</code>');
    expect(html).toContain('<code class="md-inline-code">user-only</code>');
    expect(html).toContain('<code class="md-inline-code">research</code>');
    expect(html).not.toContain('<script>x</script>');

    // Assert: 2-column Markdown Docs section with present, glob count, and dashed missing pills
    expect(html).toContain('Markdown Docs');
    expect(html).toContain('User-visible workspace .md files');
    expect(html).toContain('↓');
    expect(html).toContain('Reads');
    expect(html).toContain('✎');
    expect(html).toContain('Writes');
    expect(html).toContain('data-open-md-doc="GLOSSARY.md"');
    expect(html).toContain('Loads canonical terms before questioning.');
    expect(html).toContain('data-open-md-doc="CONSTRAINTS.md"');
    expect(html).toContain('md-doc-pill reads missing');
    expect(html).toContain('not in repo');
    expect(html).toContain('data-open-md-doc="docs/adr/*.md"');
    expect(html).toContain('<span class="md-doc-count">2</span>');
    expect(html).toContain('Records accepted architectural decisions.');

    // Assert: CSP nonce intact, zero inline handlers, clicking pill fires openWorkspaceDoc postMessage
    expect(html).toContain("script-src 'nonce-nonce-ed-1';");
    expect(html).not.toMatch(
      /\bon(?:click|change|input|load|error|keydown|keyup|mouseover|submit)\s*=/i,
    );
    const scriptSrc = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1]!;
    const clickListeners: Array<(ev: unknown) => void> = [];
    const postedMessages: unknown[] = [];
    const docPillBtn = {
      getAttribute: (name: string) => (name === 'data-open-md-doc' ? 'docs/adr/*.md' : null),
      closest: (selector: string) => (selector === 'button' ? docPillBtn : null),
    };
    const sandbox: Record<string, unknown> = {
      document: {
        addEventListener: (type: string, fn: (ev: unknown) => void) => {
          if (type === 'click') clickListeners.push(fn);
        },
        querySelectorAll: () => [],
        getElementById: () => null,
      },
      acquireVsCodeApi: () => ({
        postMessage: (msg: unknown) => postedMessages.push(msg),
        getState: () => null,
        setState: () => {},
      }),
      addEventListener: () => {},
      setTimeout: () => 1,
      clearTimeout: () => {},
    };
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    new vm.Script(scriptSrc).runInContext(vm.createContext(sandbox));
    for (const fn of clickListeners) {
      fn({ target: docPillBtn });
    }
    expect(postedMessages).toEqual([
      {
        type: 'openWorkspaceDoc',
        pattern: 'docs/adr/*.md',
        exists: true,
        matches: ['docs/adr/0001-init.md', 'docs/adr/0002-docs.md'],
      },
    ]);
  });

  it('SkillBaseExtension_OpenWorkspaceDocRouting_HandlesZeroOneMultipleMatchesMultiRootAndDisposalSafety', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\n---\n# Grill Me\n';
    const fs = new InMemoryFileSystem({
      '/repo/GLOSSARY.md': '# Glossary\n',
      '/repo/docs/adr/0001-first.md': '# ADR 1\n',
      '/repo/docs/adr/0002-second.md': '# ADR 2\n',
      '/repo2/CONSTRAINTS.md': '# Constraints in Repo 2\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Reads `GLOSSARY.md` and `docs/adr/*.md`.',
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Loads glossary.' },
              { path: 'MISSING.md', purpose: 'Optional missing file.' },
            ],
            docsWritten: [
              { path: 'docs/adr/*.md', purpose: 'Writes ADRs.' },
              { path: 'CONSTRAINTS.md', purpose: 'Updates constraints.' },
            ],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createEnhancedFakeHost(fs, ['/repo', '/repo2']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups[0]!;
    const grillNode = (await ext.treeProvider.getChildren(mpGroup))[0]!;
    await fake.runCommand('skillbase.openSkillFile', grillNode);
    const grillSkill = ext.treeProvider.getSnapshot().skills[0]!;
    const inspectorPanel = fake.webviewPanels.get(`skill:${grillSkill.scopeId}:grill-me`)!;

    // Assert live workspaceDocPresence was rendered into Skill Inspector HTML
    expect(inspectorPanel.html).toContain('data-open-md-doc="GLOSSARY.md" data-doc-present="true"');
    expect(inspectorPanel.html).toContain('data-open-md-doc="MISSING.md" data-doc-present="false"');
    expect(inspectorPanel.html).toContain('<span class="md-doc-count">2</span>');

    // Act 1: 0 matches -> calm info message
    await inspectorPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'MISSING.md' });
    // Act 2: 1 match in first root -> opens directly without QuickPick
    await inspectorPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'GLOSSARY.md' });
    // Act 3: 1 match in second workspace root -> resolves to /repo2/CONSTRAINTS.md
    await inspectorPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'CONSTRAINTS.md' });
    // Act 4: >1 matches -> QuickPick with sorted paths, opens picked file
    fake.quickPickQueue.push('docs/adr/0002-second.md');
    await inspectorPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'docs/adr/*.md' });
    // Act 5: >1 matches cancelled QuickPick -> does not open file
    fake.quickPickQueue.push(undefined);
    await inspectorPanel.sendMessage({ type: 'openWorkspaceDoc', pattern: 'docs/adr/*.md' });

    // Assert
    expect(fake.infoMessages).toContain('"MISSING.md" is not in this workspace yet.');
    expect(fake.openedFiles).toEqual([
      path.resolve('/repo/GLOSSARY.md'),
      path.resolve('/repo2/CONSTRAINTS.md'),
      path.resolve('/repo/docs/adr/0002-second.md'),
    ]);
    expect(fake.quickPickCalls).toHaveLength(2);
    expect(fake.quickPickCalls[0]!.items).toEqual([
      'docs/adr/0001-first.md',
      'docs/adr/0002-second.md',
    ]);

    // Act 6: Disposal during async QuickPick prevents post-disposal openFile
    let resolvePendingPick!: (value: string | undefined) => void;
    const pendingPickHost: VsCodeHost = {
      ...fake.host,
      showQuickPick: () =>
        new Promise<string | undefined>((resolve) => {
          resolvePendingPick = resolve;
        }),
    };
    const ext2 = activateSkillBaseExtension(pendingPickHost, service, { debounceMs: 20 });
    await ext2.refresh();
    await fake.runCommand('skillbase.openSkillFile', grillNode);
    const panel2 = fake.webviewPanels.get(`skill:${grillSkill.scopeId}:grill-me`)!;
    const pendingMessage = panel2.sendMessage({
      type: 'openWorkspaceDoc',
      pattern: 'docs/adr/*.md',
    });
    // Wait a microtask for resolveWorkspaceDocPresence to reach showQuickPick
    await new Promise((resolve) => setTimeout(resolve, 10));
    ext2.dispose();
    resolvePendingPick('docs/adr/0001-first.md');
    await pendingMessage;

    expect(fake.openedFiles).toHaveLength(3);
    ext.dispose();
  });

  it('SkillSetsTreeDataProvider_FilteringPartialCheckedAndLeafIcons_RendersAccurateDescriptorsAndNotifiesListeners', async () => {
    // Arrange
    const { SkillSetsTreeDataProvider } = await import('@skillbase/vscode');
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: {
          partialSet: ['unassigned/manual-on', 'unassigned/auto-off'],
          conflictSet: ['unassigned/dup-skill'],
        },
      }),
      '/repo/.agents/skills/manual-on/SKILL.md':
        '---\nname: manual-on\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills-disabled/unassigned/auto-off/SKILL.md': '---\nname: auto-off\n---\n',
      '/repo/.agents/skills/dup-skill/SKILL.md': '---\nname: dup-skill\n---\nActive\n',
      '/repo/.agents/skills-disabled/unassigned/dup-skill/SKILL.md':
        '---\nname: dup-skill\n---\nDisabled\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const discovered = await service.discoverSkills();
    const setsRes = await service.listSets();
    if (!discovered.ok || !setsRes.ok) throw new Error('setup failed');

    const provider = new SkillSetsTreeDataProvider();
    const changeSpy = vi.fn();
    const sub = provider.onDidChangeTreeData(changeSpy);

    // Act 1: Update with all invocation modes -> partialSet is 1/2 partial, conflictSet shows warning icon
    provider.update(discovered.value, setsRes.value, 'all');
    const rootsAll = await provider.getChildren();
    const partialGroup = rootsAll.find(
      (n) => n.kind === 'set-group' && n.set.name === 'partialSet',
    )!;
    const conflictGroup = rootsAll.find(
      (n) => n.kind === 'set-group' && n.set.name === 'conflictSet',
    )!;
    const partialItem = provider.getTreeItem(partialGroup);
    const partialChildren = await provider.getChildren(partialGroup);
    const conflictChildren = await provider.getChildren(conflictGroup);
    const leafChildren = await provider.getChildren(partialChildren[0]!);

    // Act 2: Filter to user-only -> partialSet becomes 1/1 active & checked; dispose listener stops notifications
    provider.update(discovered.value, setsRes.value, 'user-only');
    const rootsFiltered = await provider.getChildren();
    const filteredPartial = rootsFiltered.find(
      (n) => n.kind === 'set-group' && n.set.name === 'partialSet',
    )!;
    const filteredItem = provider.getTreeItem(filteredPartial);
    sub.dispose();
    provider.update(discovered.value, setsRes.value, 'all');

    // Assert
    expect(changeSpy).toHaveBeenCalledTimes(2);
    expect(partialItem.description).toBe('1/2 partial');
    expect(partialItem.checkboxState).toBe('unchecked');
    expect(leafChildren).toEqual([]);
    const onItem = provider.getTreeItem(
      partialChildren.find((c) => c.kind === 'set-skill' && c.skill.name === 'manual-on')!,
    );
    const offItem = provider.getTreeItem(
      partialChildren.find((c) => c.kind === 'set-skill' && c.skill.name === 'auto-off')!,
    );
    const conflictItem = provider.getTreeItem(conflictChildren[0]!);
    expect(onItem.iconId).toBe('check');
    expect(offItem.iconId).toBe('circle-outline');
    expect(conflictItem.iconId).toBe('warning');
    expect(filteredItem.description).toBe('1/1 active');
    expect(filteredItem.checkboxState).toBe('checked');
    expect(filteredItem.checkboxTooltip).toContain('Disable all skills in "partialSet"');
  });

  it('Given multi-nested workspace scopes, collisions, and skill sets, when running moveSkill, moveGroup, and deleteSet commands in VS Code, then QuickPick scope selection, collision modals, and set deletion execute cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          plan: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/plan'] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Workspace TDD\n',
      '/repo/.agents/skills/plan/SKILL.md': '---\nname: plan\n---\n# Workspace Plan\n',
      '/repo/packages/a/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Existing Nested\n',
      '/repo/packages/b/.agents/skills/keep/SKILL.md': '---\nname: keep\n---\n',
      '/home/dev/.agents/skills/plan/SKILL.md': '---\nname: plan\n---\n# Existing Global Plan\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createEnhancedFakeHost(fs, ['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const mpChildren = await ext.treeProvider.getChildren(mpGroup);
    const wsTddNode = mpChildren.find(
      (c) => c.kind === 'skill' && c.skill.name === 'tdd' && c.skill.scopeKind === 'workspace',
    )!;

    // Act 1: moveSkill to nested:packages/a -> confirms Replace & Move collision modal
    fake.quickPickQueue.push('nested:packages/a');
    fake.modalQueue.push('Replace & Move');
    await fake.runCommand('skillbase.moveSkill', wsTddNode);

    // Act 2: moveGroup on Skill Set `core` to `global` -> confirms Replace & Move collision modal
    const setRoots = await ext.setsTreeProvider.getChildren();
    const coreSetNode = setRoots.find((n) => n.kind === 'set-group' && n.set.name === 'core')!;
    fake.quickPickQueue.push('global');
    fake.modalQueue.push('Replace & Move');
    await fake.runCommand('skillbase.moveGroup', coreSetNode);

    // Act 3: deleteSet on `core` -> confirms modal, removes set definition while preserving skill files
    const updatedSetRoots = await ext.setsTreeProvider.getChildren();
    const globalCoreSet = updatedSetRoots.find(
      (n) => n.kind === 'set-group' && n.set.name === 'core',
    )!;
    fake.modalQueue.push('Delete Skill Set');
    await fake.runCommand('skillbase.deleteSet', globalCoreSet);

    // Assert
    expect(await fs.readFile('/repo/packages/a/.agents/skills/tdd/SKILL.md')).toContain(
      'Workspace TDD',
    );
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false);
    expect(await fs.readFile('/home/dev/.agents/skills/plan/SKILL.md')).toContain('Workspace Plan');
    expect(await fs.exists('/repo/.agents/skills/plan/SKILL.md')).toBe(false);
    expect(fake.infoMessages.some((m) => m.includes('Deleted skill set "core"'))).toBe(true);
    expect(await fs.exists('/home/dev/.agents/skills/plan/SKILL.md')).toBe(true);

    ext.dispose();
  });
});
