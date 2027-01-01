import crypto from 'node:crypto';
import path from 'node:path';
import {
  countUniqueConflicts,
  formatInvocationFilterLabel,
  INVOCATION_FILTERS,
  isInvocationFilter,
  matchesInvocationFilter,
  UNASSIGNED_NAMESPACE,
  type BatchDeleteOptions,
  type BatchToggleOptions,
  type CompanionSkillInstallResult,
  type ConflictResolution,
  type InvocationFilter,
  type NamespaceGraphResult,
  type NamespaceGuideResult,
  type Skill,
  type SkillBaseService,
  type SkillStatus,
  type WorkspaceDocPresence,
} from '@skillbase/core';
import { renderNamespaceGuideHtml, renderSkillInspectorHtml } from './InspectorWebviewRenderer.js';
import { collectDocPatternsFromSkills } from './WebviewHtmlUtils.js';
import { SkillDecorationProvider } from './SkillDecorationProvider.js';
import {
  parseDraggedSkills,
  serializeDraggedSkills,
  SKILL_DRAG_MIME,
  SkillSetsTreeDataProvider,
  type SetRootTreeNode,
  type SkillSetTreeNode,
} from './SkillSetsTreeDataProvider.js';
import {
  SkillTreeDataProvider,
  type GroupTreeNode,
  type SkillBaseTreeNode,
  type SkillTreeNode,
  type TreeGroupMode,
} from './SkillTreeDataProvider.js';
import { StatusBarController } from './StatusBarController.js';
import type {
  Disposable,
  MultiQuickPickItem,
  VsCodeHost,
  WebviewPanelHandle,
} from './vscodeApi.js';
import { WorkspaceWatcher } from './WorkspaceWatcher.js';

export interface SkillBaseExtensionHandle extends Disposable {
  readonly treeProvider: SkillTreeDataProvider;
  readonly setsTreeProvider: SkillSetsTreeDataProvider;
  readonly decorationProvider: SkillDecorationProvider;
  readonly statusBar: StatusBarController;
  readonly refresh: () => Promise<void>;
}

export interface ActivateExtensionOptions {
  readonly debounceMs?: number;
}

export interface NamespaceGuideStatusSkillUpdate {
  readonly scopeId: string;
  readonly name: string;
  readonly status: SkillStatus;
  readonly sets: readonly string[];
}

export interface SkillsStatusUpdatedMessage {
  readonly type: 'skillsStatusUpdated';
  readonly namespace: string;
  readonly enabledCount: number;
  readonly totalCount: number;
  readonly skills: readonly NamespaceGuideStatusSkillUpdate[];
}

const INVOCATION_FILTER_STATE_KEY = 'skillbase.invocationFilter';
const CREATE_NEW_SET_LABEL = '+ Create New Set...';

const INVOCATION_PICK_BY_FILTER: Readonly<Record<InvocationFilter, string>> = {
  all: 'All skills',
  'user-only': 'User-only (manual slash commands)',
  'user-invocable': 'User-invocable (exclude model-only)',
  'model-invocable': 'Model-invocable (auto-triggered)',
};

const INVOCATION_FILTER_BY_PICK: Readonly<Record<string, InvocationFilter>> = Object.fromEntries(
  INVOCATION_FILTERS.map((filter) => [INVOCATION_PICK_BY_FILTER[filter], filter]),
);

const GROUP_MODE_BY_PICK: Readonly<Record<string, TreeGroupMode>> = {
  Namespace: 'namespace',
  'Skill Set': 'set',
  Scope: 'scope',
};

function formatViewFilterDescription(filter: InvocationFilter): string | undefined {
  return filter === 'all' ? undefined : `Filter: ${formatInvocationFilterLabel(filter)}`;
}

function isSkillNode(arg: unknown): arg is SkillTreeNode {
  return typeof arg === 'object' && arg !== null && (arg as { kind?: unknown }).kind === 'skill';
}

function isGroupNode(arg: unknown): arg is GroupTreeNode {
  return typeof arg === 'object' && arg !== null && (arg as { kind?: unknown }).kind === 'group';
}

function isSetRootNode(arg: unknown): arg is SetRootTreeNode {
  return (
    typeof arg === 'object' && arg !== null && (arg as { kind?: unknown }).kind === 'set-group'
  );
}

interface OpenInspectorEntry {
  readonly kind: 'skill';
  readonly scopeId: string;
  readonly skillName: string;
  readonly qualifiedId: string;
  readonly physicalState: Skill['physicalState'];
  readonly isSameNamespaceDuplicate: boolean;
  readonly panel: WebviewPanelHandle;
}

interface OpenNamespaceGuideEntry {
  readonly kind: 'namespace';
  readonly namespace: string;
  readonly panel: WebviewPanelHandle;
  metadataSignature: string;
}

type OpenPanelEntry = OpenInspectorEntry | OpenNamespaceGuideEntry;

function computeNamespaceGuideMetadataSignature(
  guideResult: NamespaceGuideResult,
  graphResult: NamespaceGraphResult | undefined,
  invocationFilter: InvocationFilter,
  workspaceDocPresence: Readonly<Record<string, WorkspaceDocPresence>>,
): string {
  const skillsMeta = [...guideResult.skills]
    .sort((a, b) => `${a.scopeId}::${a.name}`.localeCompare(`${b.scopeId}::${b.name}`))
    .map((skill) => ({
      key: `${skill.scopeId}::${skill.name}::${skill.namespace ?? ''}`,
      description: skill.description,
      invocationMode: skill.invocationMode,
      contentHash: skill.contentHash,
      explanationStatus: skill.explanationStatus,
      explanation: skill.explanation,
    }));

  const sortedPresenceEntries = Object.keys(workspaceDocPresence)
    .sort((a, b) => a.localeCompare(b))
    .map((pattern) => [pattern, workspaceDocPresence[pattern]]);

  const payload = {
    namespace: guideResult.namespace,
    invocationFilter,
    guide: guideResult.guide,
    skills: skillsMeta,
    workspaceDocPresence: sortedPresenceEntries,
    graph:
      graphResult === undefined
        ? null
        : {
            status: graphResult.status,
            sourceHash: graphResult.sourceHash,
            graph: graphResult.graph,
          },
  };

  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function buildSkillsStatusUpdatedMessage(
  guideResult: NamespaceGuideResult,
): SkillsStatusUpdatedMessage {
  const skills = guideResult.skills.map((skill) => ({
    scopeId: skill.scopeId,
    name: skill.name,
    status: skill.status,
    sets: [...skill.sets],
  }));
  const enabledCount = guideResult.skills.filter(
    (skill) => skill.physicalState === 'active',
  ).length;
  return {
    type: 'skillsStatusUpdated',
    namespace: guideResult.namespace,
    enabledCount,
    totalCount: guideResult.skills.length,
    skills,
  };
}

function createNonce(): string {
  return crypto.randomBytes(12).toString('hex');
}

export function activateSkillBaseExtension(
  host: VsCodeHost,
  service: SkillBaseService,
  options: ActivateExtensionOptions = {},
): SkillBaseExtensionHandle {
  const disposables: Disposable[] = [];
  const openPanels = new Map<string, OpenPanelEntry>();
  let isDisposed = false;
  const getRoots = () => host.getWorkspaceRoots();

  const savedFilterRaw = host.getWorkspaceState<string>(INVOCATION_FILTER_STATE_KEY);
  const initialFilter: InvocationFilter =
    savedFilterRaw !== undefined && isInvocationFilter(savedFilterRaw) ? savedFilterRaw : 'all';

  const treeProvider = new SkillTreeDataProvider(service, getRoots, initialFilter);
  const setsTreeProvider = new SkillSetsTreeDataProvider();
  const decorationProvider = new SkillDecorationProvider();
  const statusBar = new StatusBarController(host.createStatusBarItem('skillbase.refresh'));

  disposables.push(host.registerFileDecorationProvider(decorationProvider));

  const getWorkspaceOpts = () => {
    const workspaceRoots = getRoots();
    return workspaceRoots.length > 0 ? { workspaceRoots } : {};
  };

  const resolveDocPresenceForSkills = async (
    skills: readonly Skill[],
  ): Promise<Readonly<Record<string, WorkspaceDocPresence>>> => {
    const patterns = collectDocPatternsFromSkills(skills);
    if (patterns.length === 0) {
      return {};
    }
    return service.resolveWorkspaceDocPresence(patterns, { workspaceRoots: getRoots() });
  };

  const resolveWorkspaceMatchPath = async (
    relativePath: string,
    workspaceRoots: readonly string[],
  ): Promise<string | undefined> => {
    const segments = relativePath.split('/');
    if (
      segments.length === 0 ||
      segments.some((seg) => seg.length === 0 || seg === '.' || seg === '..')
    ) {
      return undefined;
    }

    for (const root of workspaceRoots) {
      const resolvedRoot = path.resolve(root);
      const candidate = path.resolve(resolvedRoot, ...segments);
      if (!candidate.startsWith(`${resolvedRoot}${path.sep}`)) {
        continue;
      }
      if (workspaceRoots.length === 1) {
        return candidate;
      }
      const rootPresence = await service.resolveWorkspaceDocPresence([relativePath], {
        workspaceRoots: [resolvedRoot],
      });
      if (isDisposed) {
        return undefined;
      }
      if (rootPresence[relativePath]?.exists === true) {
        return candidate;
      }
    }
    return undefined;
  };

  const openWorkspaceDoc = async (rawPattern: string): Promise<void> => {
    const pattern = rawPattern.trim();
    if (pattern.length === 0) {
      return;
    }
    const workspaceRoots = getRoots();
    const presenceMap = await service.resolveWorkspaceDocPresence([pattern], { workspaceRoots });
    if (isDisposed) {
      return;
    }
    const matches = presenceMap[pattern]?.matches ?? [];
    if (matches.length === 0) {
      host.showInformationMessage(`"${pattern}" is not in this workspace yet.`);
      return;
    }

    let selectedMatch = matches[0]!;
    if (matches.length > 1) {
      const picked = await host.showQuickPick(matches, {
        placeHolder: `Select a file matching ${pattern}`,
      });
      if (isDisposed || picked === undefined) {
        return;
      }
      selectedMatch = picked;
    }

    const absPath = await resolveWorkspaceMatchPath(selectedMatch, workspaceRoots);
    if (isDisposed || absPath === undefined) {
      return;
    }
    await host.openFile(absPath);
  };

  const renderSkillPanelContent = async (
    skill: Skill,
    allSkills: readonly Skill[],
  ): Promise<{ readonly title: string; readonly html: string }> => {
    const [rawMarkdownRaw, workspaceDocPresence] = await Promise.all([
      host.readTextFile(skill.skillFilePath),
      resolveDocPresenceForSkills([skill]),
    ]);
    const rawMarkdown =
      rawMarkdownRaw ?? `# ${skill.name}\n\n_(Unable to read ${skill.skillFilePath})_`;
    const shadowsLowerScopes = allSkills.filter(
      (other) =>
        other.name === skill.name &&
        other.scopeId !== skill.scopeId &&
        other.shadowedBy?.shadowedByScopeId === skill.scopeId,
    );
    const sameNameCount = allSkills.filter((s) => s.name === skill.name).length;
    const title =
      sameNameCount > 1 || skill.scopeKind !== 'workspace'
        ? `${skill.name} (${skill.scopeLabel})`
        : skill.name;
    let role: string | null = null;
    if (skill.namespace !== null) {
      const graphRes = await service.getNamespaceGraph(skill.namespace, getWorkspaceOpts());
      if (graphRes.ok && graphRes.value.graph !== null) {
        role = graphRes.value.graph.nodes.find((n) => n.id === skill.name)?.role ?? null;
      }
    }
    const html = renderSkillInspectorHtml({
      skill,
      rawMarkdown,
      shadowsLowerScopes,
      role,
      workspaceDocPresence,
      nonce: createNonce(),
    });
    return { title, html };
  };

  const syncOpenPanels = async (allSkills: readonly Skill[]): Promise<void> => {
    const workspaceOpts = getWorkspaceOpts();
    const invocationFilter = treeProvider.getInvocationFilter();

    for (const [panelId, entry] of [...openPanels.entries()]) {
      if (isDisposed) {
        return;
      }
      if (entry.kind === 'skill') {
        const exactCopy = allSkills.find(
          (s) =>
            s.scopeId === entry.scopeId &&
            s.qualifiedId === entry.qualifiedId &&
            s.physicalState === entry.physicalState,
        );
        const latest =
          exactCopy ??
          (entry.isSameNamespaceDuplicate
            ? undefined
            : (allSkills.find(
                (s) => s.scopeId === entry.scopeId && s.qualifiedId === entry.qualifiedId,
              ) ??
              allSkills.find((s) => s.scopeId === entry.scopeId && s.name === entry.skillName)));
        if (latest === undefined) {
          entry.panel.dispose();
          openPanels.delete(panelId);
          continue;
        }
        const rendered = await renderSkillPanelContent(latest, allSkills);
        if (!isDisposed && openPanels.has(panelId)) {
          entry.panel.update(rendered.title, rendered.html);
        }
      } else {
        const [guideRes, graphRes] = await Promise.all([
          service.getNamespaceGuide(entry.namespace, workspaceOpts),
          service.getNamespaceGraph(entry.namespace, workspaceOpts),
        ]);
        if (!guideRes.ok) {
          entry.panel.dispose();
          openPanels.delete(panelId);
          continue;
        }
        const graphResult = graphRes.ok ? graphRes.value : undefined;
        const workspaceDocPresence = await resolveDocPresenceForSkills(guideRes.value.skills);
        if (isDisposed || openPanels.get(panelId) !== entry) {
          continue;
        }
        const nextSignature = computeNamespaceGuideMetadataSignature(
          guideRes.value,
          graphResult,
          invocationFilter,
          workspaceDocPresence,
        );
        if (nextSignature === entry.metadataSignature) {
          await entry.panel.postMessage(buildSkillsStatusUpdatedMessage(guideRes.value));
          continue;
        }
        const html = renderNamespaceGuideHtml({
          guideResult: guideRes.value,
          ...(graphResult !== undefined ? { graphResult } : {}),
          allSkills,
          invocationFilter,
          workspaceDocPresence,
          nonce: createNonce(),
        });
        const title =
          guideRes.value.guide?.authorDisplayName ??
          graphResult?.graph?.authorDisplayName ??
          guideRes.value.namespace;
        entry.metadataSignature = nextSignature;
        entry.panel.update(title, html);
      }
    }
  };

  const treeView = host.registerTreeDataProvider<SkillBaseTreeNode>(
    'skillbase.skillsView',
    treeProvider,
    {
      manageCheckboxStateManually: true,
      dragAndDrop: {
        dragMimeTypes: [SKILL_DRAG_MIME],
        dropMimeTypes: [SKILL_DRAG_MIME],
        handleDrag: (sources) => {
          const skills = sources
            .filter((node): node is SkillTreeNode => node.kind === 'skill')
            .map((node) => node.skill);
          return skills.length > 0 ? serializeDraggedSkills(skills) : undefined;
        },
        handleDrop: async (target, payload) => {
          if (target === undefined || target.kind !== 'group' || target.groupType !== 'scope') {
            return;
          }
          const dragged = parseDraggedSkills(payload);
          if (dragged.length === 0) {
            return;
          }
          const allSkills = treeProvider.getSnapshot().skills;
          for (const item of dragged) {
            const skill = allSkills.find((s) => s.scopeId === item.scopeId && s.name === item.name);
            if (skill !== undefined && skill.scopeLabel !== target.groupKey) {
              await runMoveSingleSkill(skill, 'move', target.groupKey);
            }
          }
        },
      },
    },
  );
  treeView.setDescription(formatViewFilterDescription(initialFilter));

  const refresh = async (): Promise<void> => {
    const snapshot = await treeProvider.refresh();
    setsTreeProvider.update(snapshot.skills, snapshot.sets, treeProvider.getInvocationFilter());
    decorationProvider.update(snapshot.skills);
    statusBar.update(snapshot.skills);

    const conflictCount = countUniqueConflicts(snapshot.skills);
    const staleCount = snapshot.skills.filter((s) => s.explanationStatus === 'stale').length;
    const attentionCount = conflictCount + staleCount;
    if (attentionCount > 0) {
      const parts: string[] = [];
      if (conflictCount > 0) {
        parts.push(`${conflictCount} conflict${conflictCount === 1 ? '' : 's'}`);
      }
      if (staleCount > 0) {
        parts.push(`${staleCount} stale explanation${staleCount === 1 ? '' : 's'}`);
      }
      treeView.setBadge({ value: attentionCount, tooltip: parts.join(', ') });
    } else {
      treeView.setBadge(undefined);
    }

    if (snapshot.errorMessage !== undefined) {
      host.showErrorMessage(`SkillBase: ${snapshot.errorMessage}`);
    }
    await syncOpenPanels(snapshot.skills);
  };

  const toggleSingleSkill = async (skill: Skill): Promise<void> => {
    if (skill.conflictKind === 'same-namespace') {
      host.showWarningMessage(
        `SkillBase: "${skill.qualifiedId}" has a same-namespace duplicate conflict. Use "Resolve Skill Conflict" to choose which copy to keep.`,
      );
      return;
    }

    const targetOpts = {
      scopeFilter: skill.scopeId,
      physicalState: skill.physicalState,
      ...getWorkspaceOpts(),
    };
    const result =
      skill.physicalState === 'active'
        ? await service.disableSkill(skill.qualifiedId, targetOpts)
        : await service.enableSkill(skill.qualifiedId, targetOpts);

    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else if (result.value.swappedFrom !== undefined) {
      host.showInformationMessage(
        `SkillBase: Enabled ${skill.qualifiedId} (disabled ${result.value.swappedFrom}).`,
      );
    } else {
      host.showInformationMessage(
        `SkillBase: ${result.value.action === 'enabled' ? 'Enabled' : 'Disabled'} ${skill.name}.`,
      );
    }
    await refresh();
  };

  const resolveConflictForSkill = async (
    skill: Skill,
    explicitKeep?: ConflictResolution,
  ): Promise<void> => {
    let keep: ConflictResolution | undefined = explicitKeep;
    if (keep === undefined) {
      const peers = treeProvider
        .getSnapshot()
        .skills.filter((s) => s.scopeId === skill.scopeId && s.name === skill.name);
      const uniqueIds = [...new Set(peers.map((p) => p.qualifiedId))].sort((a, b) =>
        a.localeCompare(b),
      );
      const choices =
        skill.conflictKind === 'cross-namespace' && uniqueIds.length > 1
          ? [...uniqueIds, 'newer', 'older']
          : ['active', 'disabled', 'newer', 'older'];
      const choice = await host.showQuickPick(choices, {
        placeHolder: `Conflict on "${skill.name}" — which copy should be kept?`,
      });
      if (choice === undefined || choice.trim().length === 0) {
        return;
      }
      keep = choice;
    }
    const result = await service.resolveConflict(skill.name, keep, {
      scopeFilter: skill.scopeId,
      ...getWorkspaceOpts(),
    });
    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else {
      host.showInformationMessage(
        `SkillBase: Resolved conflict for "${skill.name}" (kept ${result.value.keptQualifiedId}).`,
      );
    }
    await refresh();
  };

  const resolveNamespaceConflictsForGroup = async (namespaceKey: string): Promise<void> => {
    const keepMap: Readonly<Record<string, ConflictResolution>> = {
      'Keep Newer': 'newer',
      'Keep Older': 'older',
      'Keep Active': 'active',
      'Keep Disabled': 'disabled',
    };
    const picked = await host.showQuickPick(Object.keys(keepMap), {
      placeHolder: `Resolve duplicate conflicts in "${namespaceKey}" — which copies should be kept?`,
    });
    if (picked === undefined) {
      return;
    }
    const keep = keepMap[picked];
    if (keep === undefined) {
      return;
    }

    const workspaceOpts = getWorkspaceOpts();
    const preview = await service.resolveNamespaceConflicts(namespaceKey, keep, {
      ...workspaceOpts,
      dryRun: true,
    });
    if (!preview.ok) {
      host.showErrorMessage(`SkillBase: ${preview.error.message}`);
      return;
    }
    if (preview.value.resolved.length === 0) {
      host.showInformationMessage(
        `SkillBase: No duplicate conflicts to resolve in "${namespaceKey}".`,
      );
      return;
    }

    const count = preview.value.resolved.length;
    const confirmed = await host.showWarningModal(
      `Resolve ${count} duplicate conflict${count === 1 ? '' : 's'} in "${namespaceKey}" (${picked})?`,
      `Discarded copies will be moved to Trash:\n${preview.value.resolved
        .map((r) => `• ${r.skillName} (keep ${r.keptQualifiedId})`)
        .join('\n')}`,
      ['Resolve Conflicts'],
    );
    if (confirmed !== 'Resolve Conflicts') {
      return;
    }

    const finalRes = await service.resolveNamespaceConflicts(namespaceKey, keep, {
      ...workspaceOpts,
      dryRun: false,
    });
    if (!finalRes.ok) {
      host.showErrorMessage(`SkillBase: ${finalRes.error.message}`);
    } else {
      host.showInformationMessage(
        `SkillBase: Resolved ${finalRes.value.resolved.length} conflict(s) in "${namespaceKey}" (${picked}).`,
      );
    }
    await refresh();
  };

  const assignNamespaceForSkill = async (skill: Skill): Promise<void> => {
    const input = await host.showInputBox({
      prompt: `Assign namespace for "${skill.name}" (leave blank to clear override)`,
      value: skill.namespace ?? '',
      placeHolder: 'e.g. mattpocock or poteto',
    });
    if (input === undefined) {
      return;
    }

    const targetOpts = {
      scopeFilter: skill.scopeId,
      physicalState: skill.physicalState,
      ...getWorkspaceOpts(),
    };
    const result =
      input.trim().length === 0
        ? await service.clearNamespace(skill.qualifiedId, targetOpts)
        : await service.setNamespace(skill.qualifiedId, input, targetOpts);

    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else {
      host.showInformationMessage(
        `SkillBase: Namespace for "${skill.name}" is now ${result.value.namespace ?? 'unassigned'}.`,
      );
    }
    await refresh();
  };

  const manageSetsForSkill = async (skill: Skill): Promise<void> => {
    const existingSets = treeProvider.getSnapshot().sets;
    const uniqueSetNames = [...new Set([...existingSets.map((s) => s.name), ...skill.sets])].sort(
      (a, b) => a.localeCompare(b),
    );
    const items: MultiQuickPickItem[] = [
      ...uniqueSetNames.map((name) => ({
        label: name,
        picked: skill.sets.includes(name),
      })),
      {
        label: CREATE_NEW_SET_LABEL,
        description: 'Create a new skill set and add this skill',
        picked: false,
      },
    ];

    const picked = await host.showMultiQuickPick(items, {
      placeHolder: `Select skill sets for "${skill.name}"`,
    });
    if (picked === undefined) {
      return;
    }

    const targetOpts = {
      scopeFilter: skill.scopeId,
      ...getWorkspaceOpts(),
    };
    const selectedSetNames = new Set(picked.filter((item) => item !== CREATE_NEW_SET_LABEL));

    if (picked.includes(CREATE_NEW_SET_LABEL)) {
      const newSetName = await host.showInputBox({
        prompt: `Create a new skill set for "${skill.name}"`,
        placeHolder: 'e.g. frontend, writing, work',
      });
      if (newSetName !== undefined && newSetName.trim().length > 0) {
        const trimmed = newSetName.trim();
        await service.createSet(trimmed, targetOpts);
        selectedSetNames.add(trimmed);
      }
    }

    const toAdd = [...selectedSetNames].filter((name) => !skill.sets.includes(name));
    const toRemove = skill.sets.filter((name) => !selectedSetNames.has(name));

    for (const setName of toAdd) {
      const res = await service.addToSet(setName, [skill.qualifiedId], targetOpts);
      if (!res.ok) {
        host.showErrorMessage(`SkillBase: ${res.error.message}`);
      }
    }
    for (const setName of toRemove) {
      const res = await service.removeFromSet(setName, [skill.qualifiedId], targetOpts);
      if (!res.ok) {
        host.showErrorMessage(`SkillBase: ${res.error.message}`);
      }
    }

    if (toAdd.length > 0 || toRemove.length > 0) {
      host.showInformationMessage(
        `SkillBase: Updated skill sets for "${skill.name}" (+${toAdd.length}, -${toRemove.length}).`,
      );
      await refresh();
    }
  };

  const runMoveSingleSkill = async (
    skill: Skill,
    direction: 'move' | 'promote' | 'demote',
    explicitToScope?: string,
  ): Promise<void> => {
    const baseOpts = {
      ...getWorkspaceOpts(),
      fromScope: skill.scopeId,
      toScope: explicitToScope,
    };

    const callMove = (opts: { readonly dryRun?: boolean; readonly replace?: boolean }) =>
      direction === 'promote'
        ? service.promoteSkill(skill.qualifiedId, { ...baseOpts, ...opts })
        : direction === 'demote'
          ? service.demoteSkill(skill.qualifiedId, { ...baseOpts, ...opts })
          : service.moveSkill(skill.qualifiedId, { ...baseOpts, ...opts });

    let dryRes = await callMove({ dryRun: true });
    if (!dryRes.ok && dryRes.error.code === 'AmbiguousTargetScope') {
      const scopesRes = await service.listScopes(getWorkspaceOpts());
      if (!scopesRes.ok) {
        host.showErrorMessage(`SkillBase: ${scopesRes.error.message}`);
        return;
      }
      const nestedScopes = scopesRes.value.filter((s) => s.kind === 'nested');
      const picked = await host.showQuickPick(
        nestedScopes.map((s) => s.label),
        { placeHolder: `Choose nested target scope for "${skill.name}"…` },
      );
      if (picked === undefined) {
        return;
      }
      dryRes = await service.demoteSkill(skill.qualifiedId, {
        ...baseOpts,
        toScope: picked,
        dryRun: true,
      });
      explicitToScope = picked;
    }

    if (!dryRes.ok) {
      host.showErrorMessage(`SkillBase: ${dryRes.error.message}`);
      return;
    }

    let replace = false;
    const finalOpts = { ...baseOpts, toScope: explicitToScope };
    if (dryRes.value.blocked.length > 0) {
      const targetLabel = dryRes.value.blocked[0]?.targetScopeLabel ?? explicitToScope ?? 'target';
      const confirmed = await host.showWarningModal(
        `Destination collision: "${skill.name}" already exists in ${targetLabel}`,
        `${dryRes.value.blocked[0]?.reason ?? ''}\nReplace existing target copy?`,
        ['Replace & Move'],
      );
      if (confirmed !== 'Replace & Move') {
        return;
      }
      replace = true;
    }

    const res =
      direction === 'promote'
        ? await service.promoteSkill(skill.qualifiedId, { ...finalOpts, replace })
        : direction === 'demote'
          ? await service.demoteSkill(skill.qualifiedId, { ...finalOpts, replace })
          : await service.moveSkill(skill.qualifiedId, { ...finalOpts, replace });

    if (!res.ok) {
      host.showErrorMessage(`SkillBase: ${res.error.message}`);
      return;
    }
    const moved = res.value.moved[0];
    if (moved !== undefined) {
      const warnSuffix = res.value.warnings.length > 0 ? ` (${res.value.warnings[0]})` : '';
      host.showInformationMessage(
        `SkillBase: Moved "${moved.skillName}" to ${moved.targetScopeLabel}.${warnSuffix}`,
      );
    }
    await refresh();
  };

  const deleteSingleSkill = async (skill: Skill): Promise<void> => {
    const detailLines = [`Scope: ${skill.scopeLabel}`];
    if (skill.isConflicted) {
      const copyPath = skill.physicalState === 'active' ? skill.activePath : skill.disabledPath;
      detailLines.push(
        `Only this copy (${skill.qualifiedId}, ${skill.physicalState}) will be moved to Trash:\n• ${copyPath}`,
      );
    } else if (skill.isSymlink) {
      detailLines.push('Symlink: only the symlink entry will be removed; target stays intact.');
    }
    detailLines.push('Matching entries in skillbase.json and skills-lock.json will be cleaned.');

    const confirmed = await host.showWarningModal(
      `Move skill "${skill.name}" to Trash?`,
      detailLines.join('\n'),
      ['Move to Trash'],
    );
    if (confirmed !== 'Move to Trash') {
      return;
    }

    const result = await service.deleteSkill(skill.qualifiedId, {
      scopeFilter: skill.scopeId,
      physicalState: skill.physicalState,
      ...getWorkspaceOpts(),
    });
    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else {
      host.showInformationMessage(`SkillBase: Moved "${skill.name}" to Trash.`);
    }
    await refresh();
  };

  const collectBatchEnableConflictOptions = async (
    targetSkills: readonly Skill[],
    baseOpts: BatchToggleOptions,
  ): Promise<BatchToggleOptions | 'cancelled'> => {
    const allSkills = treeProvider.getSnapshot().skills;
    const decisions: Record<string, string | 'skip'> = {};
    const prompted = new Set<string>();

    for (const target of targetSkills) {
      const groupKey = `${target.scopeId}\0${target.name}`;
      if (prompted.has(groupKey)) {
        continue;
      }
      const peers = allSkills.filter((s) => s.scopeId === target.scopeId && s.name === target.name);
      const uniqueIds = [...new Set(peers.map((p) => p.qualifiedId))].sort((a, b) =>
        a.localeCompare(b),
      );
      if (uniqueIds.length <= 1) {
        continue;
      }
      prompted.add(groupKey);
      const skipLabel = 'Skip (leave disabled)';
      const chosen = await host.showQuickPick([...uniqueIds, skipLabel], {
        placeHolder: `Conflict on "${target.name}" — choose which copy to enable`,
      });
      if (chosen === undefined) {
        return 'cancelled';
      }
      decisions[groupKey] = chosen === skipLabel ? 'skip' : chosen;
    }

    if (Object.keys(decisions).length > 0) {
      return {
        ...baseOpts,
        conflictStrategy: 'per-skill-decisions',
        conflictDecisions: decisions,
      };
    }
    return baseOpts;
  };

  const toggleNamespaceByKey = async (
    namespaceKey: string,
    mode: 'enable' | 'disable',
  ): Promise<void> => {
    const invocationFilter = treeProvider.getInvocationFilter();
    const baseOpts: BatchToggleOptions = {
      ...getWorkspaceOpts(),
      ...(invocationFilter !== 'all' ? { invocationFilter } : {}),
    };
    let targetOpts: BatchToggleOptions = baseOpts;
    if (mode === 'enable') {
      const targeted = treeProvider
        .getSnapshot()
        .skills.filter(
          (s) =>
            (s.namespace ?? UNASSIGNED_NAMESPACE) === namespaceKey &&
            (invocationFilter === 'all' || matchesInvocationFilter(s, invocationFilter)),
        );
      const resolved = await collectBatchEnableConflictOptions(targeted, baseOpts);
      if (resolved === 'cancelled') {
        return;
      }
      targetOpts = resolved;
    }
    const result =
      mode === 'enable'
        ? await service.enableNamespace(namespaceKey, targetOpts)
        : await service.disableNamespace(namespaceKey, targetOpts);
    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else {
      const verb = mode === 'enable' ? 'Enabled' : 'Disabled';
      host.showInformationMessage(
        `SkillBase: ${verb} "${namespaceKey}" (${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts).`,
      );
    }
    await refresh();
  };

  const openNamespaceGuidePanel = async (namespaceKey: string): Promise<void> => {
    const initialExisting = openPanels.get(`namespace:${namespaceKey}`);
    const workspaceOpts = getWorkspaceOpts();
    const [result, graphRes] = await Promise.all([
      service.getNamespaceGuide(namespaceKey, workspaceOpts),
      service.getNamespaceGraph(namespaceKey, workspaceOpts),
    ]);
    if (isDisposed) {
      return;
    }
    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
      return;
    }

    const canonical = result.value.namespace;
    const panelId = `namespace:${canonical}`;
    const existing = openPanels.get(panelId);
    if (initialExisting !== undefined && existing !== initialExisting) {
      return;
    }
    const graphResult = graphRes.ok ? graphRes.value : undefined;
    const workspaceDocPresence = await resolveDocPresenceForSkills(result.value.skills);
    if (isDisposed) {
      return;
    }
    const currentExisting = openPanels.get(panelId);
    if (initialExisting !== undefined && currentExisting !== initialExisting) {
      return;
    }
    const invocationFilter = treeProvider.getInvocationFilter();
    const metadataSignature = computeNamespaceGuideMetadataSignature(
      result.value,
      graphResult,
      invocationFilter,
      workspaceDocPresence,
    );
    const title =
      result.value.guide?.authorDisplayName ?? graphResult?.graph?.authorDisplayName ?? canonical;

    if (currentExisting !== undefined && currentExisting.kind === 'namespace') {
      if (currentExisting.metadataSignature !== metadataSignature) {
        const html = renderNamespaceGuideHtml({
          guideResult: result.value,
          ...(graphResult !== undefined ? { graphResult } : {}),
          allSkills: treeProvider.getSnapshot().skills,
          invocationFilter,
          workspaceDocPresence,
          nonce: createNonce(),
        });
        if (isDisposed || openPanels.get(panelId) !== currentExisting) {
          return;
        }
        currentExisting.metadataSignature = metadataSignature;
        currentExisting.panel.update(title, html);
      } else {
        await currentExisting.panel.postMessage(buildSkillsStatusUpdatedMessage(result.value));
        if (isDisposed || openPanels.get(panelId) !== currentExisting) {
          return;
        }
      }
      if (isDisposed || openPanels.get(panelId) !== currentExisting) {
        return;
      }
      currentExisting.panel.reveal();
      return;
    }

    const html = renderNamespaceGuideHtml({
      guideResult: result.value,
      ...(graphResult !== undefined ? { graphResult } : {}),
      allSkills: treeProvider.getSnapshot().skills,
      invocationFilter,
      workspaceDocPresence,
      nonce: createNonce(),
    });
    if (isDisposed) {
      return;
    }
    const panel = host.openWebviewPanel(panelId, title, html, async (rawMessage) => {
      await handleWebviewMessage(rawMessage, undefined, canonical);
    });
    panel.onDidDispose(() => {
      if (openPanels.get(panelId)?.panel === panel) {
        openPanels.delete(panelId);
      }
    });
    openPanels.set(panelId, {
      kind: 'namespace',
      namespace: canonical,
      panel,
      metadataSignature,
    });
  };

  const openSkillInspectorPanel = async (skill: Skill, revealInTree = false): Promise<void> => {
    const panelId =
      skill.conflictKind === 'cross-namespace'
        ? `skill:${skill.scopeId}:${skill.qualifiedId}`
        : skill.conflictKind === 'same-namespace' && skill.physicalState === 'disabled'
          ? `skill:${skill.scopeId}:${skill.name}:disabled`
          : `skill:${skill.scopeId}:${skill.name}`;
    const allSkills = treeProvider.getSnapshot().skills;
    const rendered = await renderSkillPanelContent(skill, allSkills);

    if (revealInTree) {
      const node = treeProvider.findSkillNode(
        skill.scopeId,
        skill.name,
        skill.qualifiedId,
        skill.physicalState,
      );
      if (node !== undefined) {
        await treeView.reveal(node);
      }
    }

    const existing = openPanels.get(panelId);
    if (existing !== undefined) {
      existing.panel.update(rendered.title, rendered.html);
      existing.panel.reveal();
      return;
    }

    const isSameNamespaceDuplicate = skill.conflictKind === 'same-namespace';
    const panel = host.openWebviewPanel(
      panelId,
      rendered.title,
      rendered.html,
      async (rawMessage) => {
        const snapshotSkills = treeProvider.getSnapshot().skills;
        const latest =
          snapshotSkills.find(
            (s) =>
              s.scopeId === skill.scopeId &&
              s.qualifiedId === skill.qualifiedId &&
              s.physicalState === skill.physicalState,
          ) ??
          (isSameNamespaceDuplicate
            ? skill
            : (snapshotSkills.find(
                (s) => s.scopeId === skill.scopeId && s.qualifiedId === skill.qualifiedId,
              ) ??
              snapshotSkills.find((s) => s.scopeId === skill.scopeId && s.name === skill.name) ??
              skill));
        await handleWebviewMessage(rawMessage, latest);
      },
    );
    panel.onDidDispose(() => {
      openPanels.delete(panelId);
    });
    openPanels.set(panelId, {
      kind: 'skill',
      scopeId: skill.scopeId,
      skillName: skill.name,
      qualifiedId: skill.qualifiedId,
      physicalState: skill.physicalState,
      isSameNamespaceDuplicate,
      panel,
    });
  };

  const handleWebviewMessage = async (
    rawMessage: unknown,
    contextSkill?: Skill,
    contextNamespace?: string,
  ): Promise<void> => {
    if (typeof rawMessage !== 'object' || rawMessage === null) {
      return;
    }
    const msg = rawMessage as {
      readonly type?: unknown;
      readonly text?: unknown;
      readonly keep?: unknown;
      readonly namespace?: unknown;
      readonly scopeId?: unknown;
      readonly skillName?: unknown;
      readonly pattern?: unknown;
    };
    const type = typeof msg.type === 'string' ? msg.type : '';

    if (type === 'copyText' && typeof msg.text === 'string') {
      await host.writeClipboard(msg.text);
      host.showInformationMessage(`SkillBase: Copied "${msg.text}" to clipboard.`);
      return;
    }

    if (type === 'openWorkspaceDoc' && typeof msg.pattern === 'string') {
      await openWorkspaceDoc(msg.pattern);
      return;
    }

    if (type === 'openNamespaceGuide' && typeof msg.namespace === 'string') {
      await openNamespaceGuidePanel(msg.namespace);
      return;
    }

    const findScopedSkillForWebview = (scopeId: string, skillName: string): Skill | undefined => {
      const allSkills = treeProvider.getSnapshot().skills;
      if (contextNamespace !== undefined) {
        const nsMatch = allSkills.find(
          (s) =>
            s.scopeId === scopeId &&
            s.name === skillName &&
            (s.namespace ?? UNASSIGNED_NAMESPACE) === contextNamespace,
        );
        if (nsMatch !== undefined) {
          return nsMatch;
        }
      }
      return allSkills.find((s) => s.scopeId === scopeId && s.name === skillName);
    };

    if (
      type === 'openSkillInspector' &&
      typeof msg.scopeId === 'string' &&
      typeof msg.skillName === 'string'
    ) {
      const target = findScopedSkillForWebview(msg.scopeId, msg.skillName);
      if (target !== undefined) {
        await openSkillInspectorPanel(target, true);
      }
      return;
    }

    if (type === 'enableNamespace' && typeof msg.namespace === 'string') {
      await toggleNamespaceByKey(msg.namespace, 'enable');
      return;
    }

    if (type === 'disableNamespace' && typeof msg.namespace === 'string') {
      await toggleNamespaceByKey(msg.namespace, 'disable');
      return;
    }

    if (type === 'toggleSkill') {
      const target =
        contextSkill ??
        (typeof msg.scopeId === 'string' && typeof msg.skillName === 'string'
          ? findScopedSkillForWebview(msg.scopeId, msg.skillName)
          : undefined);
      if (target !== undefined) {
        await toggleSingleSkill(target);
      }
      return;
    }

    if (contextSkill === undefined) {
      return;
    }

    if (type === 'resolveConflict') {
      const keep =
        typeof msg.keep === 'string' && msg.keep.trim().length > 0 ? msg.keep : undefined;
      await resolveConflictForSkill(contextSkill, keep);
    } else if (type === 'manageSets') {
      await manageSetsForSkill(contextSkill);
    } else if (type === 'assignNamespace') {
      await assignNamespaceForSkill(contextSkill);
    } else if (type === 'openRawSkillFile') {
      await host.openMarkdownPreview(contextSkill.skillFilePath);
    } else if (type === 'deleteSkill') {
      await deleteSingleSkill(contextSkill);
    }
  };

  const handleGroupToggle = async (mode: 'enable' | 'disable', arg: unknown): Promise<void> => {
    const invocationFilter = treeProvider.getInvocationFilter();
    const baseOpts: BatchToggleOptions = {
      ...getWorkspaceOpts(),
      ...(invocationFilter !== 'all' ? { invocationFilter } : {}),
    };

    if (isSetRootNode(arg)) {
      let targetOpts = baseOpts;
      if (mode === 'enable') {
        const resolved = await collectBatchEnableConflictOptions(arg.visibleSkills, baseOpts);
        if (resolved === 'cancelled') {
          return;
        }
        targetOpts = resolved;
      }
      const result =
        mode === 'enable'
          ? await service.enableSet(arg.set.name, targetOpts)
          : await service.disableSet(arg.set.name, targetOpts);
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        const verb = mode === 'enable' ? 'Enabled' : 'Disabled';
        host.showInformationMessage(
          `SkillBase: ${verb} "${arg.set.name}" (${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts).`,
        );
      }
      await refresh();
      return;
    }

    if (!isGroupNode(arg)) {
      return;
    }
    let targetOpts = baseOpts;
    if (mode === 'enable' && (arg.groupType === 'namespace' || arg.groupType === 'set')) {
      const resolved = await collectBatchEnableConflictOptions(arg.skills, baseOpts);
      if (resolved === 'cancelled') {
        return;
      }
      targetOpts = resolved;
    }
    const result =
      arg.groupType === 'namespace'
        ? mode === 'enable'
          ? await service.enableNamespace(arg.groupKey, targetOpts)
          : await service.disableNamespace(arg.groupKey, targetOpts)
        : arg.groupType === 'set'
          ? mode === 'enable'
            ? await service.enableSet(arg.groupKey, targetOpts)
            : await service.disableSet(arg.groupKey, targetOpts)
          : null;
    if (result === null) {
      return;
    }
    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else {
      const verb = mode === 'enable' ? 'Enabled' : 'Disabled';
      host.showInformationMessage(
        `SkillBase: ${verb} "${arg.label}" (${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts).`,
      );
    }
    await refresh();
  };

  const resolveSkillFromArgOrPick = async (
    arg: unknown,
    filter?: (skill: Skill) => boolean,
  ): Promise<Skill | undefined> => {
    if (isSkillNode(arg)) {
      return arg.skill;
    }
    const candidates = treeProvider
      .getSnapshot()
      .skills.filter((s) => (filter !== undefined ? filter(s) : true));
    if (candidates.length === 0) {
      host.showInformationMessage('SkillBase: No matching skills found.');
      return undefined;
    }
    const formatQuickPickSkillLabel = (s: Skill): string => {
      const dupSuffix = s.conflictKind === 'same-namespace' ? ` [${s.physicalState}]` : '';
      return `${s.qualifiedId} (${s.scopeLabel})${dupSuffix}`;
    };
    const labelMap = new Map(candidates.map((s) => [formatQuickPickSkillLabel(s), s]));
    const chosen = await host.showQuickPick([...labelMap.keys()], {
      placeHolder: 'Select a skill',
    });
    return chosen !== undefined ? labelMap.get(chosen) : undefined;
  };

  const setsTreeView = host.registerTreeDataProvider<SkillSetTreeNode>(
    'skillbase.setsView',
    setsTreeProvider,
    {
      manageCheckboxStateManually: true,
      dragAndDrop: {
        dragMimeTypes: [],
        dropMimeTypes: [SKILL_DRAG_MIME],
        handleDrop: async (target, payload) => {
          if (target === undefined) {
            return;
          }
          const targetSetName = target.kind === 'set-group' ? target.set.name : target.setName;
          const dragged = parseDraggedSkills(payload);
          if (dragged.length === 0) {
            return;
          }
          let addedCount = 0;
          for (const item of dragged) {
            const res = await service.addToSet(targetSetName, [item.qualifiedId ?? item.name], {
              scopeFilter: item.scopeId,
              ...getWorkspaceOpts(),
            });
            if (res.ok) {
              addedCount += 1;
            } else {
              host.showErrorMessage(`SkillBase: ${res.error.message}`);
            }
          }
          if (addedCount > 0) {
            host.showInformationMessage(
              `SkillBase: Added ${addedCount} skill(s) to set "${targetSetName}".`,
            );
            await refresh();
          }
        },
      },
    },
  );

  disposables.push(
    treeView,
    setsTreeView,
    statusBar,
    treeView.onDidChangeCheckboxState(async (changes) => {
      for (const change of changes) {
        if (change.node.kind !== 'skill') {
          continue;
        }
        if (change.node.skill.conflictKind === 'same-namespace') {
          await resolveConflictForSkill(change.node.skill);
          continue;
        }
        await toggleSingleSkill(change.node.skill);
      }
    }),
    setsTreeView.onDidChangeCheckboxState(async (changes) => {
      for (const change of changes) {
        if (change.node.kind !== 'set-group') {
          continue;
        }
        await handleGroupToggle(change.checked ? 'enable' : 'disable', change.node);
      }
    }),
  );

  disposables.push(
    host.registerCommand('skillbase.refresh', async () => {
      await refresh();
    }),

    host.registerCommand('skillbase.filterInvocation', async () => {
      const choice = await host.showQuickPick(
        INVOCATION_FILTERS.map((filter) => INVOCATION_PICK_BY_FILTER[filter]),
        {
          placeHolder: 'Filter skills by invocation mode',
        },
      );
      if (choice === undefined) {
        return;
      }
      const nextFilter = INVOCATION_FILTER_BY_PICK[choice];
      if (nextFilter === undefined) {
        return;
      }
      treeProvider.setInvocationFilter(nextFilter);
      setsTreeProvider.update(
        treeProvider.getSnapshot().skills,
        treeProvider.getSnapshot().sets,
        nextFilter,
      );
      treeView.setDescription(formatViewFilterDescription(nextFilter));
      await host.updateWorkspaceState(INVOCATION_FILTER_STATE_KEY, nextFilter);
      await syncOpenPanels(treeProvider.getSnapshot().skills);
    }),

    host.registerCommand('skillbase.resetInvocationFilter', async () => {
      treeProvider.setInvocationFilter('all');
      setsTreeProvider.update(
        treeProvider.getSnapshot().skills,
        treeProvider.getSnapshot().sets,
        'all',
      );
      treeView.setDescription(undefined);
      await host.updateWorkspaceState(INVOCATION_FILTER_STATE_KEY, 'all');
      await syncOpenPanels(treeProvider.getSnapshot().skills);
    }),

    host.registerCommand('skillbase.pickGroupMode', async () => {
      const choice = await host.showQuickPick(Object.keys(GROUP_MODE_BY_PICK), {
        placeHolder: 'Group skills by...',
      });
      if (choice === undefined) {
        return;
      }
      const nextMode = GROUP_MODE_BY_PICK[choice];
      if (nextMode !== undefined) {
        treeProvider.setGroupMode(nextMode);
      }
    }),

    host.registerCommand('skillbase.groupByNamespace', () => {
      treeProvider.setGroupMode('namespace');
    }),

    host.registerCommand('skillbase.groupBySet', () => {
      treeProvider.setGroupMode('set');
    }),

    host.registerCommand('skillbase.groupByScope', () => {
      treeProvider.setGroupMode('scope');
    }),

    host.registerCommand('skillbase.createSet', async () => {
      const setName = await host.showInputBox({
        prompt: 'Enter a name for the new skill set',
        placeHolder: 'e.g. planning, frontend, shipping',
      });
      if (setName === undefined || setName.trim().length === 0) {
        return;
      }
      const result = await service.createSet(setName.trim(), getWorkspaceOpts());
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(`SkillBase: Created skill set "${result.value.name}".`);
      }
      await refresh();
    }),

    host.registerCommand('skillbase.showAttentionItems', async () => {
      const attentionSkills = treeProvider
        .getSnapshot()
        .skills.filter((s) => s.status === 'conflict' || s.explanationStatus === 'stale');
      if (attentionSkills.length === 0) {
        host.showInformationMessage('SkillBase: No conflicts or stale explanations found.');
        return;
      }
      const labelMap = new Map(
        attentionSkills.map((s) => {
          const tag = s.status === 'conflict' ? '[CONFLICT]' : '[STALE]';
          const dupSuffix = s.conflictKind === 'same-namespace' ? ` [${s.physicalState}]` : '';
          return [`${tag} ${s.qualifiedId} (${s.scopeLabel})${dupSuffix}`, s];
        }),
      );
      const chosen = await host.showQuickPick([...labelMap.keys()], {
        placeHolder: 'Select a conflict or stale skill to inspect',
      });
      if (chosen === undefined) {
        return;
      }
      const skill = labelMap.get(chosen);
      if (skill === undefined) {
        return;
      }
      await openSkillInspectorPanel(skill, true);
    }),

    host.registerCommand('skillbase.openSkillFile', async (arg: unknown) => {
      if (typeof arg === 'string') {
        await host.openMarkdownPreview(arg);
        return;
      }
      if (isSkillNode(arg)) {
        await openSkillInspectorPanel(arg.skill, false);
      }
    }),

    host.registerCommand('skillbase.openRawSkillFile', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await host.openMarkdownPreview(skill.skillFilePath);
      }
    }),

    host.registerCommand('skillbase.viewNamespaceGuide', async (arg: unknown) => {
      let namespaceKey: string | undefined;
      if (isGroupNode(arg) && arg.groupType === 'namespace') {
        namespaceKey = arg.groupKey;
      } else {
        const namespaces = [
          ...new Set(
            treeProvider
              .getSnapshot()
              .skills.map((s) => s.namespace)
              .filter((ns): ns is string => ns !== null),
          ),
        ].sort((a, b) => a.localeCompare(b));
        if (namespaces.length === 0) {
          host.showInformationMessage('SkillBase: No namespaced skills found.');
          return;
        }
        namespaceKey = await host.showQuickPick(namespaces, {
          placeHolder: 'Select a namespace to view its guide',
        });
      }
      if (namespaceKey === undefined) {
        return;
      }
      await openNamespaceGuidePanel(namespaceKey);
    }),

    host.registerCommand('skillbase.setupCompanionSkill', async () => {
      const results = await service.installAllCompanionSkills();
      const message = formatCompanionSyncMessage(results, true);
      if (message !== null) {
        host.showInformationMessage(message);
      }
      await refresh();
    }),

    host.registerCommand('skillbase.toggleSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await toggleSingleSkill(skill);
      }
    }),

    host.registerCommand('skillbase.enableGroup', async (arg: unknown) => {
      await handleGroupToggle('enable', arg);
    }),

    host.registerCommand('skillbase.disableGroup', async (arg: unknown) => {
      await handleGroupToggle('disable', arg);
    }),

    host.registerCommand('skillbase.assignNamespace', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await assignNamespaceForSkill(skill);
      }
    }),

    host.registerCommand('skillbase.manageSets', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await manageSetsForSkill(skill);
      }
    }),

    host.registerCommand('skillbase.resolveConflict', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg, (s) => s.isConflicted);
      if (skill !== undefined) {
        await resolveConflictForSkill(skill);
      }
    }),

    host.registerCommand('skillbase.resolveNamespaceConflicts', async (arg: unknown) => {
      let namespaceKey: string | undefined;
      if (isGroupNode(arg) && arg.groupType === 'namespace') {
        namespaceKey = arg.groupKey;
      } else {
        const namespaces = [
          ...new Set(
            treeProvider
              .getSnapshot()
              .skills.filter((s) => s.isConflicted)
              .map((s) => s.namespace ?? UNASSIGNED_NAMESPACE),
          ),
        ].sort((a, b) => a.localeCompare(b));
        if (namespaces.length === 0) {
          host.showInformationMessage('SkillBase: No conflicted namespaces found.');
          return;
        }
        namespaceKey = await host.showQuickPick(namespaces, {
          placeHolder: 'Select a namespace to resolve duplicate conflicts',
        });
      }
      if (namespaceKey === undefined) {
        return;
      }
      await resolveNamespaceConflictsForGroup(namespaceKey);
    }),

    host.registerCommand('skillbase.deleteSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await deleteSingleSkill(skill);
      }
    }),

    host.registerCommand('skillbase.promoteSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await runMoveSingleSkill(skill, 'promote');
      }
    }),

    host.registerCommand('skillbase.demoteSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await runMoveSingleSkill(skill, 'demote');
      }
    }),

    host.registerCommand('skillbase.moveSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill === undefined) {
        return;
      }
      const scopesRes = await service.listScopes(getWorkspaceOpts());
      if (!scopesRes.ok) {
        host.showErrorMessage(`SkillBase: ${scopesRes.error.message}`);
        return;
      }
      const candidates = scopesRes.value.filter((s) => s.id !== skill.scopeId);
      if (candidates.length === 0) {
        host.showInformationMessage('SkillBase: No other target scope available.');
        return;
      }
      const picked = await host.showQuickPick(
        candidates.map((s) => s.label),
        { placeHolder: `Move "${skill.name}" (${skill.scopeLabel}) to scope…` },
      );
      if (picked !== undefined) {
        await runMoveSingleSkill(skill, 'move', picked);
      }
    }),

    host.registerCommand('skillbase.moveGroup', async (arg: unknown) => {
      const groupNode: GroupTreeNode | undefined = isSetRootNode(arg)
        ? {
            kind: 'group',
            groupType: 'set',
            groupKey: arg.set.name,
            label: arg.set.name,
            skills: arg.visibleSkills,
          }
        : isGroupNode(arg)
          ? arg
          : undefined;
      if (groupNode === undefined) {
        return;
      }
      const scopesRes = await service.listScopes(getWorkspaceOpts());
      if (!scopesRes.ok) {
        host.showErrorMessage(`SkillBase: ${scopesRes.error.message}`);
        return;
      }
      const picked = await host.showQuickPick(
        scopesRes.value.map((s) => s.label),
        { placeHolder: `Move "${groupNode.label}" to scope…` },
      );
      if (picked === undefined) {
        return;
      }
      const activeFilter = treeProvider.getInvocationFilter();
      const moveOpts = {
        ...getWorkspaceOpts(),
        toScope: picked,
        invocationFilter: activeFilter === 'all' ? undefined : activeFilter,
      };
      const dryRes =
        groupNode.groupType === 'set'
          ? await service.moveSet(groupNode.groupKey, { ...moveOpts, dryRun: true })
          : await service.moveNamespace(groupNode.groupKey, { ...moveOpts, dryRun: true });
      if (!dryRes.ok) {
        host.showErrorMessage(`SkillBase: ${dryRes.error.message}`);
        return;
      }
      let replace = false;
      if (dryRes.value.blocked.length > 0) {
        const confirm = await host.showWarningModal(
          `Destination collision moving "${groupNode.label}" to ${picked}`,
          `${dryRes.value.blocked.length} skill(s) already exist in ${picked}. Replace existing target copies?`,
          ['Replace & Move'],
        );
        if (confirm !== 'Replace & Move') {
          return;
        }
        replace = true;
      }
      const res =
        groupNode.groupType === 'set'
          ? await service.moveSet(groupNode.groupKey, { ...moveOpts, replace })
          : await service.moveNamespace(groupNode.groupKey, { ...moveOpts, replace });
      if (!res.ok) {
        host.showErrorMessage(`SkillBase: ${res.error.message}`);
      } else {
        const warnText = res.value.warnings.length > 0 ? ` (${res.value.warnings[0]})` : '';
        host.showInformationMessage(
          `SkillBase: Moved ${res.value.moved.length} skill(s) to ${picked}.${warnText}`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.deleteSet', async (arg: unknown) => {
      const setName = isSetRootNode(arg)
        ? arg.set.name
        : isGroupNode(arg) && arg.groupType === 'set' && arg.groupKey !== '(no set)'
          ? arg.groupKey
          : undefined;
      if (setName === undefined) {
        return;
      }
      const confirmed = await host.showWarningModal(
        `Delete skill set "${setName}"?`,
        'Removes only the set definition from skillbase.json. Skill files on disk are kept.',
        ['Delete Skill Set'],
      );
      if (confirmed !== 'Delete Skill Set') {
        return;
      }
      const result = await service.deleteSet(setName, getWorkspaceOpts());
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Deleted skill set "${setName}" (skill files kept).`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.deleteGroup', async (arg: unknown) => {
      const groupNode: GroupTreeNode | undefined = isSetRootNode(arg)
        ? {
            kind: 'group',
            groupType: 'set',
            groupKey: arg.set.name,
            label: arg.set.name,
            skills: arg.visibleSkills,
          }
        : isGroupNode(arg)
          ? arg
          : undefined;

      if (groupNode === undefined) {
        return;
      }
      if (groupNode.groupType === 'set' && groupNode.groupKey === '(no set)') {
        return;
      }

      const workspaceOpts = getWorkspaceOpts();
      const allSkills = treeProvider.getSnapshot().skills;
      const invocationFilter = treeProvider.getInvocationFilter();
      const filteredCount = groupNode.skills.length;
      const totalCount =
        groupNode.groupType === 'namespace'
          ? allSkills.filter((s) => (s.namespace ?? 'unassigned') === groupNode.groupKey).length
          : groupNode.groupType === 'set'
            ? allSkills.filter((s) => s.sets.includes(groupNode.groupKey)).length
            : allSkills.filter((s) => s.scopeLabel === groupNode.groupKey).length;

      const isFilteredSubset = invocationFilter !== 'all' && filteredCount < totalCount;
      const scopeWarning =
        groupNode.groupType === 'scope'
          ? `WARNING: You are deleting skills from the "${groupNode.label}" scope.`
          : undefined;
      const detailParts = [
        ...(scopeWarning !== undefined ? [scopeWarning] : []),
        'Files will be moved to Trash (symlinks remove only the link) and pruned from skillbase.json and lockfiles.',
      ];

      let applyInvocationFilter = false;
      if (isFilteredSubset) {
        const filteredLabel = `Delete ${filteredCount} filtered`;
        const allLabel = `Delete all ${totalCount}`;
        const choice = await host.showWarningModal(
          `Delete skills in "${groupNode.label}"?`,
          `Filter "${formatInvocationFilterLabel(invocationFilter)}" is active (${filteredCount} of ${totalCount} skills visible).\n${detailParts.join('\n')}`,
          [filteredLabel, allLabel],
        );
        if (choice !== filteredLabel && choice !== allLabel) {
          return;
        }
        applyInvocationFilter = choice === filteredLabel;
      } else {
        const heading =
          groupNode.groupType === 'scope'
            ? `Move all ${totalCount} skill(s) in scope "${groupNode.label}" to Trash?`
            : `Move ${totalCount} skill(s) in "${groupNode.label}" to Trash?`;
        const choice = await host.showWarningModal(heading, detailParts.join('\n'), [
          'Move to Trash',
        ]);
        if (choice !== 'Move to Trash') {
          return;
        }
      }

      const deleteOpts: BatchDeleteOptions = {
        ...workspaceOpts,
        ...(applyInvocationFilter ? { invocationFilter } : {}),
      };

      const result =
        groupNode.groupType === 'namespace'
          ? await service.deleteNamespace(groupNode.groupKey, deleteOpts)
          : groupNode.groupType === 'set'
            ? await service.deleteSetSkills(groupNode.groupKey, deleteOpts)
            : await service.deleteScopeSkills(groupNode.groupKey, {
                ...workspaceOpts,
                ...(applyInvocationFilter ? { invocationFilter } : {}),
              });

      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Moved ${result.value.deleted.length} skill(s) in "${groupNode.label}" to Trash.`,
        );
      }
      await refresh();
    }),
  );

  const watcher = new WorkspaceWatcher(host, refresh, {
    debounceMs: options.debounceMs,
  });
  disposables.push(watcher);

  const syncCompanionSkillOnActivation = async (): Promise<void> => {
    if (!host.getConfiguration('autoInstallCompanionSkill', true)) {
      return;
    }
    const results = await service.installAllCompanionSkills();
    if (isDisposed) {
      return;
    }
    const message = formatCompanionSyncMessage(results, false);
    if (message === null) {
      return;
    }
    host.showInformationMessage(message);
    await refresh();
  };

  void refresh();
  void syncCompanionSkillOnActivation();

  return {
    treeProvider,
    setsTreeProvider,
    decorationProvider,
    statusBar,
    refresh,
    dispose: () => {
      isDisposed = true;
      for (const entry of openPanels.values()) {
        entry.panel.dispose();
      }
      openPanels.clear();
      while (disposables.length > 0) {
        const item = disposables.pop()!;
        item.dispose();
      }
    },
  };
}

function formatCompanionSyncMessage(
  results: readonly CompanionSkillInstallResult[],
  includeUpToDate: boolean,
): string | null {
  const installed = results.filter((r) => r.action === 'installed');
  const updated = results.filter((r) => r.action === 'updated');

  if (installed.length > 0) {
    const summary = installed.map((r) => `${r.status.name} v${r.status.bundledVersion}`).join(', ');
    return `SkillBase: Installed companion skill (${summary}).`;
  }
  if (updated.length > 0) {
    const summary = updated.map((r) => `${r.status.name} v${r.status.bundledVersion}`).join(', ');
    return `SkillBase: Updated companion skill (${summary}).`;
  }
  if (!includeUpToDate) {
    return null;
  }
  const names = results.map((r) => r.status.name).join(', ');
  return `SkillBase: Companion skill (${names}) is already up-to-date.`;
}
