import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  SkillBaseService,
} from '@skillbase/core';
import {
  activateSkillBaseExtension,
  buildSkillResourceUri,
  type FileDecorationProviderLike,
  type FileSystemWatcherHandle,
  type SkillBaseTreeNode,
  type SkillSetTreeNode,
  type StatusBarHandle,
  type TreeCheckboxChange,
  type TreeDataProviderLike,
  type TreeDragAndDropAdapter,
  type VsCodeHost,
} from '@skillbase/vscode';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-vsc-rich-int-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('VS Code extension rich real-disk tree, drag-drop, decorations, and LearnFlow integration', () => {
  it('Given a real multi-scope workspace with a full journey graph, helpers, detours, workspace .md globs, rival and duplicate conflicts, and shadowed skills, when exercising tree providers, checkboxes, drag-and-drop, decorations, attention items, and group/conflict commands, then all surfaces update accurately on real disk', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(path.join(wsSkills, 'plan'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'tdd'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'helper'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'alt-plan'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'dup'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'acme', 'dup'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'rival', 'tdd'), { recursive: true });
    await fs.mkdir(path.join(globalSkills, 'plan'), { recursive: true });
    await fs.mkdir(path.join(wsDir, 'docs', 'adr'), { recursive: true });
    await fs.writeFile(path.join(wsDir, 'docs', 'adr', '0001-a.md'), '# ADR 1\n');
    await fs.writeFile(path.join(wsDir, 'docs', 'adr', '0002-b.md'), '# ADR 2\n');

    const planMd = '---\nname: plan\nauthor: acme\ndisable-model-invocation: true\n---\n# Plan\n';
    const tddMd = '---\nname: tdd\nauthor: acme\n---\n# TDD\n';
    const helperMd = '---\nname: helper\nauthor: acme\nuser-invocable: false\n---\n# Helper\n';
    const altMd = '---\nname: alt-plan\nauthor: acme\n---\n# Alt Plan\n';
    const dupMd = '---\nname: dup\nauthor: acme\n---\n# Dup\n';
    await fs.writeFile(path.join(wsSkills, 'plan', 'SKILL.md'), planMd);
    await fs.writeFile(path.join(wsSkills, 'tdd', 'SKILL.md'), tddMd);
    await fs.writeFile(path.join(wsSkills, 'helper', 'SKILL.md'), helperMd);
    await fs.writeFile(path.join(wsSkills, 'alt-plan', 'SKILL.md'), altMd);
    await fs.writeFile(path.join(wsSkills, 'dup', 'SKILL.md'), dupMd);
    await fs.writeFile(path.join(wsDisabled, 'acme', 'dup', 'SKILL.md'), dupMd);
    await fs.writeFile(
      path.join(wsDisabled, 'rival', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: rival\n---\n# Rival TDD\n',
    );
    await fs.writeFile(
      path.join(globalSkills, 'plan', 'SKILL.md'),
      '---\nname: plan\nauthor: acme\n---\n# Global Plan\n',
    );

    const hashes = [
      { name: 'plan', contentHash: computeSkillContentHash(planMd) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd) },
      { name: 'helper', contentHash: computeSkillContentHash(helperMd) },
      { name: 'alt-plan', contentHash: computeSkillContentHash(altMd) },
      { name: 'dup', contentHash: computeSkillContentHash(dupMd) },
    ];

    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'acme/plan': {
            summary: 'Plans features using ADRs.',
            whenToUse: ['Start of feature'],
            howItWorks: ['Reads ADRs'],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/plan auth'],
            docsRead: [{ path: 'docs/adr/*.md', purpose: 'Read ADRs' }],
            docsWritten: [{ path: 'docs/missing.md', purpose: 'Missing doc' }],
            contentHash: hashes[0]!.contentHash,
          },
          'acme/tdd': {
            summary: 'Red-green-refactor loop.',
            whenToUse: ['Coding'],
            howItWorks: ['Writes failing test'],
            taskGroup: 'Implementation',
            platformLimits: [],
            differences: [],
            examples: ['/tdd'],
            docsRead: [],
            docsWritten: [],
            contentHash: 'stale-hash-value',
          },
          'acme/helper': {
            summary: 'Internal runtime helper.',
            whenToUse: ['Auto-invoked'],
            howItWorks: ['Supports plan'],
            taskGroup: 'Helpers',
            platformLimits: [],
            differences: [],
            examples: [],
            docsRead: [],
            docsWritten: [],
            contentHash: 'stale-helper-hash',
          },
        },
        namespaces: {
          acme: {
            authorDisplayName: 'Acme Pack',
            aliases: [],
            suggestedWorkflow: ['1. /plan', '2. /tdd'],
          },
        },
      }),
    );

    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-graphs.json'),
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          acme: {
            namespace: 'acme',
            authorDisplayName: 'Acme Pack',
            mentalModel: {
              headline: 'Plan -> TDD',
              summary: 'Two-stage workflow with helper and detour.',
              routerSkill: null,
              setupSkill: null,
              principles: ['Plan before code'],
            },
            layers: [
              { id: 'plan', label: 'Plan', band: 'spine', skills: ['plan', 'alt-plan'] },
              { id: 'impl', label: 'Impl', band: 'spine', skills: ['tdd'] },
              { id: 'helpers', label: 'Helpers', band: 'bottom', skills: ['helper'] },
            ],
            nodes: [
              {
                id: 'plan',
                layer: 'plan',
                role: 'entry',
                shortLabel: 'Plan',
                tagline: 'Design first',
              },
              {
                id: 'tdd',
                layer: 'impl',
                role: 'stage',
                shortLabel: 'TDD',
                tagline: 'Red-green-refactor',
              },
              {
                id: 'helper',
                layer: 'helpers',
                role: 'helper',
                shortLabel: 'Helper',
                tagline: 'Runtime helper',
              },
              {
                id: 'alt-plan',
                layer: 'plan',
                role: 'specialist',
                shortLabel: 'Alt Plan',
                tagline: 'Lightweight plan',
              },
            ],
            edges: [
              { from: 'plan', to: 'tdd', kind: 'next', label: 'implement' },
              { from: 'plan', to: 'helper', kind: 'invokes', label: 'uses helper' },
              { from: 'plan', to: 'alt-plan', kind: 'alternative', label: 'Lightweight plan' },
            ],
            journeys: [
              {
                id: 'feature',
                title: 'Feature Delivery',
                category: 'Core Flow',
                userPrompt: 'Ship a new feature safely',
                tagline: 'Plan and implement with TDD',
                steps: [
                  {
                    node: 'plan',
                    invokes: ['helper'],
                    note: 'Design first',
                    prompt: '/plan auth',
                  },
                  {
                    node: 'tdd',
                    invokes: [],
                    note: 'Implement with TDD',
                    prompt: '/tdd',
                  },
                ],
              },
            ],
            sourceHash: computeNamespaceGraphHash(hashes),
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    );

    const commands = new Map<string, (...args: unknown[]) => unknown>();
    let skillsProvider: TreeDataProviderLike<SkillBaseTreeNode> | undefined;
    let setsProvider: TreeDataProviderLike<SkillSetTreeNode> | undefined;
    let skillsDnd: TreeDragAndDropAdapter<SkillBaseTreeNode> | undefined;
    let setsDnd: TreeDragAndDropAdapter<SkillSetTreeNode> | undefined;
    let checkboxListener:
      ((changes: readonly TreeCheckboxChange<SkillBaseTreeNode>[]) => void) | undefined;
    let decorationProvider: FileDecorationProviderLike | undefined;
    const openedFiles: string[] = [];
    const infos: string[] = [];
    const warnings: string[] = [];
    const workspaceState = new Map<string, unknown>();
    const quickPickQueue: Array<string | undefined> = [];
    const modalQueue: Array<string | undefined> = [];
    const panels = new Map<
      string,
      { html: string; onMessage?: (msg: unknown) => void | Promise<void> }
    >();

    const host: VsCodeHost = {
      getWorkspaceRoots: () => [wsDir],
      registerTreeDataProvider: (viewId, provider, options) => {
        if (viewId === 'skillbase.skillsView') {
          skillsProvider = provider as unknown as TreeDataProviderLike<SkillBaseTreeNode>;
          skillsDnd = options?.dragAndDrop as unknown as TreeDragAndDropAdapter<SkillBaseTreeNode>;
        } else if (viewId === 'skillbase.setsView') {
          setsProvider = provider as unknown as TreeDataProviderLike<SkillSetTreeNode>;
          setsDnd = options?.dragAndDrop as unknown as TreeDragAndDropAdapter<SkillSetTreeNode>;
        }
        return {
          setDescription: () => {},
          setBadge: () => {},
          onDidChangeCheckboxState: (listener) => {
            if (viewId === 'skillbase.skillsView') {
              checkboxListener = listener as unknown as (
                changes: readonly TreeCheckboxChange<SkillBaseTreeNode>[],
              ) => void;
            }
            return { dispose: () => {} };
          },
          reveal: async () => {},
          dispose: () => {},
        };
      },
      registerFileDecorationProvider: (provider) => {
        decorationProvider = provider;
        return { dispose: () => {} };
      },
      getWorkspaceState: <T>(key: string) => workspaceState.get(key) as T | undefined,
      updateWorkspaceState: async (key, value) => {
        workspaceState.set(key, value);
      },
      getConfiguration: <T>(_key: string, defaultValue: T) => defaultValue,
      registerCommand: (id, handler) => {
        commands.set(id, handler);
        return { dispose: () => {} };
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
      openWebviewPanel: (panelId, _title, html, onMessage) => {
        const entry = { html, onMessage };
        panels.set(panelId, entry);
        return {
          update: (_t, nextHtml) => {
            entry.html = nextHtml;
          },
          reveal: () => {},
          postMessage: async () => true,
          onDidDispose: () => ({ dispose: () => {} }),
          dispose: () => {},
        };
      },
      readTextFile: async (p) => fs.readFile(p, 'utf8'),
      writeClipboard: async () => {},
      showQuickPick: async (items) => {
        const next = quickPickQueue.shift();
        if (next === undefined) {
          return items[0];
        }
        return items.find((i) => i.toLowerCase().includes(next.toLowerCase())) ?? next;
      },
      showMultiQuickPick: async (items) => items.map((i) => i.label),
      showInputBox: async () => 'core',
      showWarningModal: async (_msg, ...actions) => modalQueue.shift() ?? actions[0],
      showInformationMessage: (msg) => {
        infos.push(msg);
      },
      showWarningMessage: (msg) => {
        warnings.push(msg);
      },
      showErrorMessage: () => {},
      trashEntry: async (targetPath) => {
        await fs.rm(targetPath, { recursive: true, force: true });
      },
    };

    const service = new SkillBaseService({ homeDir, cwd: wsDir });
    await service.createSet('core', { scopeFilter: 'workspace' });
    await service.addToSet('core', ['acme/plan'], { scopeFilter: 'workspace' });
    const handle = activateSkillBaseExtension(host, service);
    await handle.refresh();

    // Act — inspect tree across all 3 group modes + invocation filters + decorations
    const nsGroups = await skillsProvider!.getChildren();
    const acmeGroup = nsGroups.find((g) => g.kind === 'group' && g.groupKey === 'acme')!;
    const acmeChildren = await skillsProvider!.getChildren(acmeGroup);
    const acmeItems = acmeChildren.map((c) => skillsProvider!.getTreeItem(c));
    const tddNode = acmeChildren.find((c) => c.kind === 'skill' && c.skill.name === 'tdd')!;
    const dupNode = acmeChildren.find((c) => c.kind === 'skill' && c.skill.name === 'dup')!;
    const planNode = acmeChildren.find(
      (c) => c.kind === 'skill' && c.skill.name === 'plan' && c.skill.scopeKind === 'workspace',
    )!;

    // Decorations: conflict (!), stale (~), shadowed (S)
    const dupDeco = decorationProvider!.provideFileDecoration(
      buildSkillResourceUri(dupNode.kind === 'skill' ? dupNode.skill : { scopeId: '', name: '' }),
    );
    const tddDeco = decorationProvider!.provideFileDecoration(
      buildSkillResourceUri(tddNode.kind === 'skill' ? tddNode.skill : { scopeId: '', name: '' }),
    );
    const helperNode = acmeChildren.find((c) => c.kind === 'skill' && c.skill.name === 'helper')!;
    const helperDeco = decorationProvider!.provideFileDecoration(
      buildSkillResourceUri(
        helperNode.kind === 'skill' ? helperNode.skill : { scopeId: '', name: '' },
      ),
    );
    const allDiscovered = await service.discoverSkills();
    expect(allDiscovered.ok).toBe(true);
    const globalPlan = (allDiscovered.ok ? allDiscovered.value : []).find(
      (s) => s.scopeKind === 'global' && s.name === 'plan',
    )!;
    const shadowedDeco = decorationProvider!.provideFileDecoration(
      buildSkillResourceUri(globalPlan),
    );

    // Drag-and-drop acme/tdd from Skills tree into 'core' in Skill Sets tree
    const setRoots = await setsProvider!.getChildren();
    const coreSetNode = setRoots.find((n) => n.kind === 'set-group' && n.set.name === 'core')!;
    const setRootItem = setsProvider!.getTreeItem(coreSetNode);
    const dragPayload = skillsDnd!.handleDrag!([tddNode]);
    expect(dragPayload).toBeDefined();
    await setsDnd!.handleDrop!(coreSetNode, dragPayload!);
    const setRootsAfterDrop = await setsProvider!.getChildren();
    const updatedCoreSetNode = setRootsAfterDrop.find(
      (n) => n.kind === 'set-group' && n.set.name === 'core',
    )!;
    const coreMembersAfterDrop = await setsProvider!.getChildren(updatedCoreSetNode);
    const coreMemberItems = coreMembersAfterDrop.map((m) => setsProvider!.getTreeItem(m));

    // Checkbox toggle: uncheck acme/plan -> moves to skills-disabled on real disk
    checkboxListener!([{ node: planNode, checked: false }]);
    await new Promise((r) => setTimeout(r, 80));

    // Open Namespace Guide (renders full journey with helpers, alternatives, docs)
    await commands.get('skillbase.viewNamespaceGuide')!(acmeGroup);
    const guidePanel = [...panels.entries()].find(([id]) => id.includes('acme'))?.[1];
    expect(guidePanel?.html).toContain('Feature Delivery');
    expect(guidePanel?.html).toContain('alt-plan');
    expect(guidePanel?.html).toContain('helper');

    // Open Skill Inspector using fresh post-disable node and test multi-match openWorkspaceDoc QuickPick + 0-match warning
    const refreshedNsGroups = await skillsProvider!.getChildren();
    const refreshedAcme = refreshedNsGroups.find(
      (g) => g.kind === 'group' && g.groupKey === 'acme',
    )!;
    const refreshedChildren = await skillsProvider!.getChildren(refreshedAcme);
    const refreshedPlanNode = refreshedChildren.find(
      (c) => c.kind === 'skill' && c.skill.name === 'plan' && c.skill.scopeKind === 'workspace',
    )!;
    await commands.get('skillbase.openSkillFile')!(refreshedPlanNode);
    const inspectorPanel = [...panels.entries()].find(([id]) => !id.includes('acme'))?.[1];
    expect(inspectorPanel?.html).toContain('Plans features using ADRs.');

    quickPickQueue.push('0002-b.md');
    await inspectorPanel?.onMessage?.({ type: 'openWorkspaceDoc', pattern: 'docs/adr/*.md' });
    await inspectorPanel?.onMessage?.({ type: 'openWorkspaceDoc', pattern: 'docs/missing.md' });

    // Resolve same-namespace duplicate conflict via command
    quickPickQueue.push('active');
    await commands.get('skillbase.resolveConflict')!(dupNode);

    // Switch group modes & invocation filters
    quickPickQueue.push('Skill Set');
    await commands.get('skillbase.pickGroupMode')!();
    const setModeGroups = await skillsProvider!.getChildren();

    quickPickQueue.push('Scope');
    await commands.get('skillbase.pickGroupMode')!();
    const scopeModeGroups = await skillsProvider!.getChildren();

    quickPickQueue.push('You invoke');
    await commands.get('skillbase.filterInvocation')!();

    // Show attention items QuickPick
    await commands.get('skillbase.showAttentionItems')!();

    // Exercise group disable/enable, assignNamespace, manageSets, setupCompanionSkill, openRawSkillFile, resetInvocationFilter, deleteSet
    await commands.get('skillbase.resetInvocationFilter')!();
    await commands.get('skillbase.openRawSkillFile')!(refreshedPlanNode);
    await commands.get('skillbase.setupCompanionSkill')!();
    await commands.get('skillbase.disableGroup')!(refreshedAcme);
    await commands.get('skillbase.enableGroup')!(refreshedAcme);
    await commands.get('skillbase.manageSets')!(refreshedPlanNode);
    quickPickQueue.push('new-ns');
    await commands.get('skillbase.assignNamespace')!(helperNode);
    await commands.get('skillbase.deleteSet')!(updatedCoreSetNode);

    handle.dispose();

    // Assert
    expect(acmeItems.length).toBeGreaterThanOrEqual(4);
    expect(dupDeco?.badge).toBe('!');
    expect(tddDeco?.badge).toBe('!');
    expect(helperDeco?.badge).toBe('~');
    expect(shadowedDeco?.badge).toBe('S');
    expect(setRootItem.label).toBe('core');
    expect(coreMemberItems.map((i) => i.label)).toContain('tdd');
    expect(openedFiles.some((p) => p.endsWith('0002-b.md'))).toBe(true);
    expect([...warnings, ...infos].some((m) => m.includes('docs/missing.md'))).toBe(true);
    expect(setModeGroups.length).toBeGreaterThan(0);
    expect(scopeModeGroups.length).toBeGreaterThan(0);
    await expect(fs.stat(path.join(wsSkills, 'plan', 'SKILL.md'))).resolves.toBeTruthy();
    await expect(fs.stat(path.join(wsDisabled, 'acme', 'dup'))).rejects.toThrow();
    expect(infos.length).toBeGreaterThan(0);
  });
});
