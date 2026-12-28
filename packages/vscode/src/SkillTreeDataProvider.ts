import {
  matchesInvocationFilter,
  type InvocationFilter,
  type Skill,
  type SkillBaseService,
  type SkillSetSummary,
} from '@skillbase/core';
import { buildSkillResourceUri } from './SkillDecorationProvider.js';
import type {
  Disposable,
  TreeDataProviderLike,
  TreeItemDescriptor,
} from './vscodeApi.js';

export type TreeGroupMode = 'namespace' | 'set' | 'scope';

export interface GroupTreeNode {
  readonly kind: 'group';
  readonly groupType: TreeGroupMode;
  readonly groupKey: string;
  readonly label: string;
  readonly skills: readonly Skill[];
}

export interface SkillTreeNode {
  readonly kind: 'skill';
  readonly skill: Skill;
}

export type SkillBaseTreeNode = GroupTreeNode | SkillTreeNode;

function isSentinelGroup(key: string): boolean {
  return key === 'unassigned' || key === '(no set)';
}

export class SkillTreeDataProvider implements TreeDataProviderLike<SkillBaseTreeNode> {
  private groupMode: TreeGroupMode = 'namespace';
  private invocationFilter: InvocationFilter;
  private skills: readonly Skill[] = [];
  private sets: readonly SkillSetSummary[] = [];
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly service: SkillBaseService,
    private readonly getWorkspaceRoots: () => readonly string[],
    initialInvocationFilter: InvocationFilter = 'all',
  ) {
    this.invocationFilter = initialInvocationFilter;
  }

  getGroupMode(): TreeGroupMode {
    return this.groupMode;
  }

  setGroupMode(mode: TreeGroupMode): void {
    if (this.groupMode === mode) {
      return;
    }
    this.groupMode = mode;
    this.notify();
  }

  getInvocationFilter(): InvocationFilter {
    return this.invocationFilter;
  }

  setInvocationFilter(filter: InvocationFilter): void {
    if (this.invocationFilter === filter) {
      return;
    }
    this.invocationFilter = filter;
    this.notify();
  }

  getSnapshot(): { readonly skills: readonly Skill[]; readonly sets: readonly SkillSetSummary[] } {
    return { skills: this.skills, sets: this.sets };
  }

  findSkillNode(scopeId: string, skillName: string): SkillTreeNode | undefined {
    const match = this.skills.find((s) => s.scopeId === scopeId && s.name === skillName);
    return match !== undefined ? { kind: 'skill', skill: match } : undefined;
  }

  onDidChangeTreeData(listener: () => void): Disposable {
    this.listeners.add(listener);
    return {
      dispose: () => {
        this.listeners.delete(listener);
      },
    };
  }

  async refresh(): Promise<{
    readonly skills: readonly Skill[];
    readonly sets: readonly SkillSetSummary[];
    readonly errorMessage?: string;
  }> {
    const workspaceRoots = this.getWorkspaceRoots();
    const options = workspaceRoots.length > 0 ? { workspaceRoots } : {};

    const [skillsResult, setsResult] = await Promise.all([
      this.service.discoverSkills(options),
      this.service.listSets(options),
    ]);

    if (!skillsResult.ok) {
      this.skills = [];
      this.sets = [];
      this.notify();
      return {
        skills: [],
        sets: [],
        errorMessage: `[${skillsResult.error.code}] ${skillsResult.error.message}`,
      };
    }

    this.skills = skillsResult.value;
    this.sets = setsResult.ok ? setsResult.value : [];
    this.notify();
    return { skills: this.skills, sets: this.sets };
  }

  async getChildren(element?: SkillBaseTreeNode): Promise<readonly SkillBaseTreeNode[]> {
    if (element === undefined) {
      return this.buildRootGroups();
    }

    if (element.kind === 'group') {
      return element.skills.map((skill) => ({ kind: 'skill', skill }));
    }

    return [];
  }

  getTreeItem(element: SkillBaseTreeNode): TreeItemDescriptor {
    if (element.kind === 'group') {
      const enabledCount = element.skills.filter((s) => s.status === 'enabled').length;
      const conflictCount = element.skills.filter((s) => s.status === 'conflict').length;
      const conflictSuffix = conflictCount > 0 ? ` • ${conflictCount} conflict` : '';
      const iconId =
        element.groupType === 'namespace'
          ? 'organization'
          : element.groupType === 'set'
            ? 'layers'
            : 'folder-library';

      return {
        id: `group:${element.groupType}:${element.groupKey}`,
        label: element.label,
        description: `${enabledCount}/${element.skills.length} active${conflictSuffix}`,
        tooltip: `${element.label} (${enabledCount} enabled of ${element.skills.length})`,
        contextValue:
          element.groupType === 'set' && element.groupKey === '(no set)'
            ? 'group:none'
            : `group:${element.groupType}`,
        collapsibleState: 'expanded',
        iconId,
      };
    }

    const { skill } = element;
    const iconId =
      skill.status === 'enabled'
        ? 'check'
        : skill.status === 'disabled'
          ? 'circle-outline'
          : 'warning';

    const descParts: string[] = [skill.scopeLabel];
    if (skill.invocationMode !== 'both') {
      descParts.push(skill.invocationMode);
    }
    if (skill.sets.length > 0) {
      descParts.push(`sets: ${skill.sets.join(', ')}`);
    }
    if (skill.shadowedBy !== null) {
      descParts.push(`shadowed by ${skill.shadowedBy.shadowedByScopeLabel}`);
    }
    if (skill.explanationStatus === 'stale') {
      descParts.push('stale');
    } else if (skill.explanationStatus === 'missing') {
      descParts.push('no explanation');
    }
    if (skill.status === 'conflict') {
      descParts.push('CONFLICT');
    }

    const tooltipLines = [
      `${skill.namespace ?? 'unassigned'}/${skill.name} [${skill.status}]`,
      `Scope: ${skill.scopeLabel}`,
    ];
    if (skill.invocationMode !== 'both') {
      tooltipLines.push(`Invocation: ${skill.invocationMode}`);
    }
    if (skill.explanation !== null) {
      tooltipLines.push(skill.explanation.summary);
      if (skill.explanationStatus === 'stale') {
        tooltipLines.push(
          `Stale explanation — run /skillbase-explain ${skill.name} to refresh.`,
        );
      }
    } else {
      if (skill.description !== null) {
        tooltipLines.push(skill.description);
      }
      tooltipLines.push(
        `No SkillBase explanation yet — run /skillbase-explain ${skill.name}.`,
      );
    }
    if (skill.shadowedBy !== null) {
      tooltipLines.push(`Shadowed by: ${skill.shadowedBy.shadowedByScopeLabel}`);
    }
    if (skill.status === 'conflict') {
      tooltipLines.push('Conflict: present in both active and disabled directories.');
    }

    const encodedNodeArg = encodeURIComponent(JSON.stringify([{ kind: 'skill', skill }]));
    const tooltipMarkdownLines = [
      `**${skill.namespace ?? 'unassigned'}/${skill.name}** \`${skill.status}\` • \`${skill.scopeLabel}\``,
      '',
      skill.explanation?.summary ?? skill.description ?? '_No explanation stored yet._',
      '',
      skill.status === 'conflict'
        ? `[Resolve Conflict](command:skillbase.resolveConflict?${encodedNodeArg}) • [Open Raw SKILL.md](command:skillbase.openRawSkillFile?${encodedNodeArg})`
        : `[${skill.status === 'enabled' ? 'Disable' : 'Enable'}](command:skillbase.toggleSkill?${encodedNodeArg}) • [Open Raw SKILL.md](command:skillbase.openRawSkillFile?${encodedNodeArg})`,
    ];

    return {
      id: `skill:${this.groupMode}:${skill.scopeId}:${skill.name}`,
      label: skill.name,
      description: descParts.join(' • '),
      tooltip: tooltipLines.join('\n'),
      tooltipMarkdown: tooltipMarkdownLines.join('\n'),
      contextValue: `skill:${skill.status}`,
      collapsibleState: 'none',
      iconId,
      checkboxState: skill.status === 'enabled' ? 'checked' : 'unchecked',
      checkboxTooltip:
        skill.status === 'conflict'
          ? 'Conflict: resolve before enabling'
          : skill.status === 'enabled'
            ? `Disable ${skill.name}`
            : `Enable ${skill.name}`,
      resourceUri: buildSkillResourceUri(skill),
      command: {
        command: 'skillbase.openSkillFile',
        title: 'Inspect Skill',
        arguments: [element],
      },
    };
  }

  private buildRootGroups(): readonly GroupTreeNode[] {
    const groups = new Map<string, Skill[]>();
    const visibleSkills =
      this.invocationFilter === 'all'
        ? this.skills
        : this.skills.filter((skill) => matchesInvocationFilter(skill, this.invocationFilter));

    if (this.groupMode === 'namespace') {
      for (const skill of visibleSkills) {
        const key = skill.namespace ?? 'unassigned';
        const list = groups.get(key) ?? [];
        list.push(skill);
        groups.set(key, list);
      }
    } else if (this.groupMode === 'scope') {
      for (const skill of visibleSkills) {
        const key = skill.scopeLabel;
        const list = groups.get(key) ?? [];
        list.push(skill);
        groups.set(key, list);
      }
    } else {
      for (const setSummary of this.sets) {
        if (!groups.has(setSummary.name)) {
          groups.set(setSummary.name, []);
        }
      }
      for (const skill of visibleSkills) {
        if (skill.sets.length === 0) {
          const list = groups.get('(no set)') ?? [];
          list.push(skill);
          groups.set('(no set)', list);
        } else {
          for (const setName of skill.sets) {
            const list = groups.get(setName) ?? [];
            list.push(skill);
            groups.set(setName, list);
          }
        }
      }
      if (this.invocationFilter !== 'all') {
        for (const [key, list] of groups.entries()) {
          if (list.length === 0) {
            groups.delete(key);
          }
        }
      }
    }

    const sortedKeys = [...groups.keys()].sort((a, b) => {
      const aSentinel = isSentinelGroup(a);
      const bSentinel = isSentinelGroup(b);
      if (aSentinel !== bSentinel) {
        return aSentinel ? 1 : -1;
      }
      return a.localeCompare(b);
    });

    return sortedKeys.map((key) => ({
      kind: 'group',
      groupType: this.groupMode,
      groupKey: key,
      label: key,
      skills: [...(groups.get(key) ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
