import { describe, expect, it, vi } from 'vitest';
import { computeSkillContentHash, SkillBaseService } from '@skillbase/core';
import {
  activateSkillBaseExtension,
  buildSkillResourceUri,
  escapeHtml,
  linkifyWorkflowStep,
  parseDraggedSkills,
  renderNamespaceGuideHtml,
  renderSkillInspectorHtml,
  serializeDraggedSkills,
  SkillDecorationProvider,
  type FileDecorationProviderLike,
  type FileSystemWatcherHandle,
  type MultiQuickPickItem,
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
  const openedPreviews: string[] = [];
  const inputQueue: Array<string | undefined> = [];
  const quickPickQueue: Array<string | undefined> = [];
  const multiQuickPickQueue: Array<readonly string[] | undefined> = [];
  const modalQueue: Array<string | undefined> = [];
  const workspaceState = new Map<string, unknown>();

  const host: VsCodeHost = {
    getWorkspaceRoots: () => initialRoots,
    registerTreeDataProvider: <TNode,>(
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
    getWorkspaceState: <T,>(key: string) => workspaceState.get(key) as T | undefined,
    updateWorkspaceState: async <T,>(key: string, value: T) => {
      workspaceState.set(key, value);
    },
    getConfiguration: <T,>(key: string, defaultValue: T) =>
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
    showQuickPick: async () => quickPickQueue.shift(),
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
    openedPreviews,
    inputQueue,
    quickPickQueue,
    multiQuickPickQueue,
    modalQueue,
    getDecorationProvider: () => decorationProvider,
    runCommand: async (id: string, ...args: unknown[]) => {
      const fn = commands.get(id);
      if (fn === undefined) throw new Error(`Command not registered: ${id}`);
      return fn(...args);
    },
    emitCheckbox: async <TNode,>(viewId: string, changes: readonly TreeCheckboxChange<TNode>[]) => {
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
      '/repo/.agents/skills-disabled/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 1,
        skills: {
          'stale-one': { summary: 'Old', contentHash: '0'.repeat(64), updatedAt: '2026-12-27T00:00:00Z' },
          dup: { summary: 'Also stale', contentHash: '0'.repeat(64), updatedAt: '2026-12-27T00:00:00Z' },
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
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill <script>alert(1)</script>';
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          'grill-me-plus': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills-disabled/grill-me-plus/SKILL.md': '---\nname: grill-me-plus\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Runs an interview for <teams> & "devs".',
            whenToUse: ['When requirements feel ambiguous before coding.'],
            howItWorks: ['Walks each decision branch.', 'Outputs shared decisions.'],
            produces: 'Decisions',
            taskGroup: 'Planning',
            externalWrites: ['none'],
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
    const guideRes = await service.getNamespaceGuide('mattpocock/skills', { scopeFilter: 'workspace' });
    if (!discovered.ok || !guideRes.ok) throw new Error('setup failed');

    const wsGrill = discovered.value.find((s) => s.name === 'grill-me' && s.scopeKind === 'workspace')!;
    const globalGrill = discovered.value.find((s) => s.name === 'grill-me' && s.scopeKind === 'global')!;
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
      allSkills: discovered.value,
      invocationFilter: 'all',
      nonce: 'abc123',
    });
    const map = new Map(discovered.value.map((s) => [s.name, s]));
    const linked = linkifyWorkflowStep('Run /grill-me-plus after /grill-me', map);

    // Assert
    expect(escapeHtml(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
    expect(freshHtml).toContain('nonce-abc123');
    expect(freshHtml).toContain('<h2>When to Use</h2>');
    expect(freshHtml).toContain('When requirements feel ambiguous before coding.');
    expect(freshHtml).toContain('<h2>How It Works</h2>');
    expect(freshHtml).toContain('Walks each decision branch.');
    expect(freshHtml).toContain('Read-only (none)');
    expect(freshHtml).toContain('shadows lower-precedence copies');
    expect(freshHtml).not.toContain('<script>alert(1)</script>');
    // Missing explanation defaults Raw SKILL.md tab to active
    expect(missingHtml).toContain('class="tab-btn active" data-tab="raw"');
    expect(guideHtml).toContain('Matt Pocock');
    expect(guideHtml).toContain('class="ns-header"');
    expect(guideHtml).toContain('data-ns-seg="learn"');
    expect(guideHtml).toContain('data-ns-seg="graph"');
    expect(guideHtml).toContain('data-ns-seg="skills"');
    expect(linked).toContain('data-skill-name="grill-me-plus"');
    expect(linked).toContain('data-skill-name="grill-me"');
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
        schemaVersion: 1,
        namespaces: {},
        sets: { planning: ['grill-me'], emptySet: [] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive\n',
      '/repo/.agents/skills-disabled/dup/SKILL.md': '---\nname: dup\n---\nDisabled\n',
      '/repo/.agents/skills/stale-one/SKILL.md': '---\nname: stale-one\n---\nUpdated\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Runs a structured interview.',
            produces: 'Design decisions',
            taskGroup: 'Planning',
            externalWrites: ['none'],
            platformLimits: ['Manual only'],
            differences: [],
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'stale-one': {
            summary: 'Stale summary',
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
    const dupNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'dup')!;
    const staleNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'stale-one')!;

    expect(ext.treeProvider.getTreeItem(grillNode).checkboxState).toBe('checked');
    expect(ext.treeProvider.getTreeItem(dupNode).checkboxState).toBe('unchecked');
    expect(ext.treeProvider.getTreeItem(grillNode).tooltipMarkdown).toContain('command:skillbase.toggleSkill');

    await fake.emitCheckbox<SkillBaseTreeNode>('skillbase.skillsView', [
      { node: grillNode, checked: false },
    ]);
    expect(await fs.exists('/repo/.agents/skills-disabled/grill-me/SKILL.md')).toBe(true);

    // 2. Checking a conflicted skill intercepts and resolves conflict safely
    fake.quickPickQueue.push('active');
    await fake.emitCheckbox<SkillBaseTreeNode>('skillbase.skillsView', [
      { node: dupNode, checked: true },
    ]);
    expect(await fs.exists('/repo/.agents/skills-disabled/dup/SKILL.md')).toBe(false);
    // Badge drops from 2 -> 1 (only stale-one left)
    expect(fake.treeViews.get('skillbase.skillsView')?.badge?.value).toBe(1);

    // 3. SKILL SETS view: inspect emptySet, drag stale-one onto emptySet, toggle set checkbox, create & delete set
    const setRoots = await ext.setsTreeProvider.getChildren();
    const emptySetNode = setRoots.find(
      (n) => n.kind === 'set-group' && n.set.name === 'emptySet',
    )!;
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
    const staleSkill = ext.treeProvider
      .getSnapshot()
      .skills.find((s) => s.name === 'stale-one')!;
    const grillSkill = ext.treeProvider
      .getSnapshot()
      .skills.find((s) => s.name === 'grill-me')!;
    const stalePanel = fake.webviewPanels.get(`skill:${staleSkill.scopeId}:stale-one`);
    expect(stalePanel).toBeDefined();
    expect(fake.treeViews.get('skillbase.skillsView')?.revealed.length).toBeGreaterThan(0);

    // 5. Interactive WebviewPanel messages (copyText, toggleSkill, openNamespaceGuide, enable/disableNamespace, deleteSkill)
    await stalePanel!.sendMessage({ type: 'copyText', text: '/skillbase-setup stale-one' });
    expect(fake.clipboardHistory).toContain('/skillbase-setup stale-one');

    await stalePanel!.sendMessage({ type: 'toggleSkill' });
    expect(await fs.exists('/repo/.agents/skills-disabled/stale-one/SKILL.md')).toBe(true);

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
    expect(fake.openedPreviews.some((p) => p.includes('grill-me/SKILL.md'))).toBe(true);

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
});
