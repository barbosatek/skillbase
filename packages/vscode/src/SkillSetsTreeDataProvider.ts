import {
  matchesInvocationFilter,
  type InvocationFilter,
  type Skill,
  type SkillSetSummary,
} from '@skillbase/core';
import { buildSkillResourceUri } from './SkillDecorationProvider.js';
import type { Disposable, TreeDataProviderLike, TreeItemDescriptor } from './vscodeApi.js';

export const SKILL_DRAG_MIME = 'application/vnd.code.tree.skillbase.skills';

export interface SetRootTreeNode {
  readonly kind: 'set-group';
  readonly set: SkillSetSummary;
  readonly visibleSkills: readonly Skill[];
  readonly totalMemberCount: number;
}

export interface SetMemberSkillNode {
  readonly kind: 'set-skill';
  readonly setName: string;
  readonly skill: Skill;
}

export type SkillSetTreeNode = SetRootTreeNode | SetMemberSkillNode;

export interface DraggedSkillPayload {
  readonly scopeId: string;
  readonly name: string;
  readonly qualifiedId?: string;
}

export function serializeDraggedSkills(
  skills: readonly (Pick<Skill, 'scopeId' | 'name'> & { readonly qualifiedId?: string })[],
): string {
  const entries: DraggedSkillPayload[] = skills.map((s) => ({
    scopeId: s.scopeId,
    name: s.name,
    ...(s.qualifiedId !== undefined ? { qualifiedId: s.qualifiedId } : {}),
  }));
  return JSON.stringify(entries);
}

export function parseDraggedSkills(raw: string): readonly DraggedSkillPayload[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is DraggedSkillPayload =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { scopeId?: unknown }).scopeId === 'string' &&
        typeof (item as { name?: unknown }).name === 'string',
    );
  } catch {
    return [];
  }
}

export class SkillSetsTreeDataProvider implements TreeDataProviderLike<SkillSetTreeNode> {
  private skills: readonly Skill[] = [];
  private sets: readonly SkillSetSummary[] = [];
  private invocationFilter: InvocationFilter = 'all';
  private readonly listeners = new Set<() => void>();

  onDidChangeTreeData(listener: () => void): Disposable {
    this.listeners.add(listener);
    return {
      dispose: () => {
        this.listeners.delete(listener);
      },
    };
  }

  update(
    skills: readonly Skill[],
    sets: readonly SkillSetSummary[],
    invocationFilter: InvocationFilter,
  ): void {
    this.skills = skills;
    this.sets = sets;
    this.invocationFilter = invocationFilter;
    for (const listener of this.listeners) {
      listener();
    }
  }

  async getChildren(element?: SkillSetTreeNode): Promise<readonly SkillSetTreeNode[]> {
    if (element === undefined) {
      const visibleSkills =
        this.invocationFilter === 'all'
          ? this.skills
          : this.skills.filter((s) => matchesInvocationFilter(s, this.invocationFilter));

      const sortedSets = [...this.sets].sort((a, b) => a.name.localeCompare(b.name));
      return sortedSets.map((set) => {
        const members = visibleSkills
          .filter((s) => s.sets.includes(set.name))
          .sort((a, b) => a.name.localeCompare(b.name));
        const totalMemberCount = this.skills.filter((s) => s.sets.includes(set.name)).length;
        return {
          kind: 'set-group',
          set,
          visibleSkills: members,
          totalMemberCount,
        };
      });
    }

    if (element.kind === 'set-group') {
      return element.visibleSkills.map((skill) => ({
        kind: 'set-skill',
        setName: element.set.name,
        skill,
      }));
    }

    return [];
  }

  getTreeItem(element: SkillSetTreeNode): TreeItemDescriptor {
    if (element.kind === 'set-group') {
      const { set, visibleSkills, totalMemberCount } = element;
      const enabledCount = visibleSkills.filter((s) => s.physicalState === 'active').length;
      const total = visibleSkills.length;
      const isChecked = total > 0 && enabledCount === total;
      const isPartial = enabledCount > 0 && enabledCount < total;

      let description: string;
      if (totalMemberCount === 0) {
        description = 'empty • drop skills here';
      } else if (isPartial) {
        description = `${enabledCount}/${total} partial`;
      } else {
        description = `${enabledCount}/${total} active`;
      }

      return {
        id: `sets-view:group:${set.scopeId}:${set.name}`,
        label: set.name,
        description,
        tooltip: `${set.name} (${set.scopeLabel}) — ${enabledCount}/${total} enabled. Drag skills here to add.`,
        contextValue: 'setview:group',
        collapsibleState: total > 0 ? 'collapsed' : 'none',
        iconId: 'layers',
        checkboxState: isChecked ? 'checked' : 'unchecked',
        checkboxTooltip: isChecked
          ? `Disable all skills in "${set.name}"`
          : `Enable all skills in "${set.name}"`,
      };
    }

    const { skill, setName } = element;
    return {
      id: `sets-view:skill:${setName}:${skill.scopeId}:${skill.qualifiedId}:${skill.physicalState}`,
      label: skill.name,
      description: skill.scopeLabel,
      tooltip: `${skill.namespace ?? 'unassigned'}/${skill.name} [${skill.status}]`,
      contextValue: `setview:skill:${skill.status}`,
      collapsibleState: 'none',
      iconId: skill.isConflicted
        ? 'warning'
        : skill.physicalState === 'active'
          ? 'check'
          : 'circle-outline',
      resourceUri: buildSkillResourceUri(skill),
      command: {
        command: 'skillbase.openSkillFile',
        title: 'Inspect Skill',
        arguments: [{ kind: 'skill', skill }],
      },
    };
  }
}
