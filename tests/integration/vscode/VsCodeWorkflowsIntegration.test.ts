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
  type FileSystemWatcherHandle,
  type SkillBaseTreeNode,
  type StatusBarHandle,
  type TreeDataProviderLike,
  type VsCodeHost,
} from '@skillbase/vscode';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-vsc-wf-int-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('VS Code extension end-to-end real-disk workflows integration', () => {
  it('Given a real multi-scope workspace with skills, rival conflict, workspace .md docs, explanations, and skill graph on disk, when exercising Inspector, Namespace Guide, webview messages, sets, move, and conflict resolution, then real disk and webviews stay in sync', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(path.join(wsSkills, 'plan'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'tdd'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'rival-ns', 'tdd'), { recursive: true });
    await fs.mkdir(globalSkills, { recursive: true });
    await fs.mkdir(path.join(wsDir, 'docs', 'adr'), { recursive: true });
    await fs.writeFile(path.join(wsDir, 'docs', 'adr', '0001-arch.md'), '# ADR 1\n');
    await fs.writeFile(path.join(wsDir, 'GLOSSARY.md'), '# Glossary\n');

    const planMd = '---\nname: plan\nauthor: acme\ndisable-model-invocation: true\n---\n# Plan\n';
    const tddMd = '---\nname: tdd\nauthor: acme\n---\n# TDD\n';
    await fs.writeFile(path.join(wsSkills, 'plan', 'SKILL.md'), planMd);
    await fs.writeFile(path.join(wsSkills, 'tdd', 'SKILL.md'), tddMd);
    await fs.writeFile(
      path.join(wsDisabled, 'rival-ns', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: rival-ns\n---\n# Rival TDD\n',
    );

    const planHash = computeSkillContentHash(planMd);
    const tddHash = computeSkillContentHash(tddMd);
    const graphHash = computeNamespaceGraphHash([
      { name: 'plan', contentHash: planHash },
      { name: 'tdd', contentHash: tddHash },
    ]);

    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'acme/plan': {
            summary: 'Plans architecture with ADRs.',
            whenToUse: ['Before coding'],
            howItWorks: ['Reads ADRs and Glossary'],
            taskGroup: 'Planning',
            platformLimits: ['Manual slash command'],
            differences: [],
            examples: ['/plan feature'],
            docsRead: [
              { path: 'docs/adr/*.md', purpose: 'Read ADRs' },
              { path: 'GLOSSARY.md', purpose: 'Check terms' },
            ],
            docsWritten: [{ path: 'docs/spec.md', purpose: 'Write spec' }],
            contentHash: planHash,
          },
          'acme/tdd': {
            summary: 'Drives red-green-refactor.',
            whenToUse: ['While coding'],
            howItWorks: ['Writes failing test first'],
            taskGroup: 'Testing',
            platformLimits: [],
            differences: [],
            examples: ['/tdd'],
            docsRead: [],
            docsWritten: [],
            contentHash: tddHash,
          },
        },
        namespaces: {
          acme: {
            authorDisplayName: 'Acme Skills',
            aliases: ['ac'],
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
            authorDisplayName: 'Acme Skills',
            mentalModel: {
              headline: 'Plan then TDD',
              summary: 'Two-step engineering loop.',
              routerSkill: null,
              setupSkill: null,
              principles: ['Plan first'],
            },
            layers: [{ id: 'core', label: 'Core', band: 'spine', order: 0, color: '#58a6ff' }],
            nodes: [
              { id: 'plan', layer: 'core', order: 0, role: 'Planner' },
              { id: 'tdd', layer: 'core', order: 1, role: 'Tester' },
            ],
            edges: [
              {
                from: 'plan',
                to: 'tdd',
                kind: 'flows-into',
                label: 'feeds spec',
                evidence: 'SKILL.md',
              },
            ],
            journeys: [
              {
                id: 'ship',
                title: 'Plan to TDD',
                category: 'Feature',
                userPrompt: 'Build a feature',
                tagline: 'Plan then test',
                steps: [
                  { node: 'plan', invokes: [], note: 'Plan', prompt: '/plan auth' },
                  { node: 'tdd', invokes: [], note: 'Build', prompt: '/tdd auth' },
                ],
              },
            ],
            sourceHash: graphHash,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    );

    const commands = new Map<string, (...args: unknown[]) => unknown>();
    const webviews: Array<{
      panelId: string;
      html: string;
      listeners: Array<(msg: unknown) => void>;
    }> = [];
    const openedFiles: string[] = [];
    const copied: string[] = [];
    const quickPickQueue: Array<string | undefined> = [];
    const inputQueue: Array<string | undefined> = [];
    const modalQueue: Array<string | undefined> = [];
    let skillsTree: TreeDataProviderLike<SkillBaseTreeNode> | null = null;
    const state = new Map<string, unknown>();

    const host: VsCodeHost = {
      getWorkspaceRoots: () => [wsDir],
      registerTreeDataProvider: (viewId, provider) => {
        if (viewId === 'skillbase.skillsView') {
          skillsTree = provider as unknown as TreeDataProviderLike<SkillBaseTreeNode>;
        }
        return {
          setDescription: () => {},
          setBadge: () => {},
          onDidChangeCheckboxState: () => ({ dispose: () => {} }),
          reveal: async () => {},
          dispose: () => {},
        };
      },
      registerFileDecorationProvider: () => ({ dispose: () => {} }),
      getWorkspaceState: <T>(k: string) => state.get(k) as T | undefined,
      updateWorkspaceState: async (k, v) => {
        state.set(k, v);
      },
      getConfiguration: <T>(k: string, def: T) =>
        k === 'autoInstallCompanionSkill' ? (false as T) : def,
      registerCommand: (id, fn) => {
        commands.set(id, fn);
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
      showInformationMessage: () => {},
      showWarningMessage: () => {},
      showErrorMessage: () => {},
      showInputBox: async () => inputQueue.shift(),
      showQuickPick: async () => quickPickQueue.shift(),
      showMultiQuickPick: async () => undefined,
      showWarningModal: async () => modalQueue.shift(),
      openMarkdownPreview: async () => {},
      openVirtualMarkdownPreview: async () => {},
      openWebviewPanel: (panelId, _title, html, onMessage) => {
        const entry = {
          panelId,
          html,
          listeners: onMessage ? [onMessage] : ([] as Array<(m: unknown) => void>),
        };
        webviews.push(entry);
        return {
          update: (_nextTitle, nextHtml) => {
            entry.html = nextHtml;
          },
          postMessage: async () => true,
          reveal: () => {},
          onDidDispose: () => ({ dispose: () => {} }),
          dispose: () => {},
        };
      },
      openFile: async (p) => {
        openedFiles.push(p);
      },
      readTextFile: async (p) => fs.readFile(p, 'utf8'),
      writeClipboard: async (t) => {
        copied.push(t);
      },
      trashEntry: async (p) => {
        await fs.rm(p, { recursive: true, force: true });
      },
    };

    const service = new SkillBaseService({ homeDir, cwd: wsDir });
    const handle = activateSkillBaseExtension(host, service);
    await handle.refresh();

    // Act 1 — open Namespace Guide webview & trigger copyText + openWorkspaceDoc messages
    const groups = await skillsTree!.getChildren();
    const acmeGroup = groups.find((g) => g.kind === 'group' && g.groupKey === 'acme')!;
    await commands.get('skillbase.viewNamespaceGuide')!(acmeGroup);
    const guideWebview = webviews[0]!;
    expect(guideWebview.html).toContain('Plan to TDD');
    for (const cb of guideWebview.listeners) {
      await cb({ type: 'copyText', text: '/plan feature' });
      await cb({ type: 'openWorkspaceDoc', pattern: 'GLOSSARY.md' });
      await cb({ type: 'openWorkspaceDoc', pattern: 'docs/adr/*.md' });
    }

    // Act 2 — open Skill Inspector webview on 'plan' & toggle skill via webview message
    const acmeChildren = await skillsTree!.getChildren(acmeGroup);
    const planNode = acmeChildren.find((c) => c.kind === 'skill' && c.skill.name === 'plan')!;
    if (planNode.kind !== 'skill') throw new Error('Expected skill node');
    await commands.get('skillbase.openSkillFile')!(planNode);
    const inspectorWebview = webviews[1]!;
    expect(inspectorWebview.html).toContain('Plans architecture with ADRs.');
    for (const cb of inspectorWebview.listeners) {
      await cb({ type: 'toggleSkill', scopeId: planNode.skill.scopeId, skillName: 'plan' });
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
    await expect(
      fs.access(path.join(wsDisabled, 'acme', 'plan', 'SKILL.md')),
    ).resolves.toBeUndefined();

    // Act 3 — create skill set via command + move 'plan' to global scope
    inputQueue.push('core-set');
    await commands.get('skillbase.createSet')!();
    quickPickQueue.push('global');
    const updatedGroups = await skillsTree!.getChildren();
    const updatedAcme = updatedGroups.find((g) => g.kind === 'group' && g.groupKey === 'acme')!;
    const updatedPlan = (await skillsTree!.getChildren(updatedAcme)).find(
      (c) => c.kind === 'skill' && c.skill.name === 'plan',
    )!;
    await commands.get('skillbase.moveSkill')!(updatedPlan);

    // Assert
    expect(copied).toContain('/plan feature');
    expect(openedFiles.some((f) => f.endsWith('GLOSSARY.md'))).toBe(true);
    expect(openedFiles.some((f) => f.endsWith('0001-arch.md'))).toBe(true);
    await expect(
      fs.access(path.join(homeDir, '.agents', 'skills-disabled', 'acme', 'plan', 'SKILL.md')),
    ).resolves.toBeUndefined();
    handle.dispose();
  });
});
