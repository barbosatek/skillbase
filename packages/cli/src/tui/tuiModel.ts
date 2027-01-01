import {
  formatInvocationFilterLabel,
  matchesInvocationFilter,
  type InvocationFilter,
  type Skill,
  type SkillSetSummary,
} from '@skillbase/core';

export { formatInvocationFilterLabel };

export type TuiGroupMode = 'namespace' | 'set' | 'scope';

export type TuiRow =
  | {
      readonly kind: 'group';
      readonly id: string;
      readonly groupType: TuiGroupMode;
      readonly groupKey: string;
      readonly label: string;
      readonly enabledCount: number;
      readonly totalCount: number;
      readonly conflictCount: number;
    }
  | {
      readonly kind: 'skill';
      readonly id: string;
      readonly skill: Skill;
    };

export function fuzzyMatch(query: string, candidate: string): boolean {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return true;
  }
  const text = candidate.toLowerCase();
  if (text.includes(q)) {
    return true;
  }
  let qi = 0;
  for (let i = 0; i < text.length && qi < q.length; i += 1) {
    if (text[i] === q[qi]) {
      qi += 1;
    }
  }
  return qi === q.length;
}

export function filterSkills(skills: readonly Skill[], query: string): readonly Skill[] {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return skills;
  }
  return skills.filter((skill) => {
    const searchable = [
      skill.name,
      skill.namespace ?? 'unassigned',
      skill.scopeLabel,
      skill.description ?? '',
      ...skill.sets,
    ].join(' ');
    return fuzzyMatch(trimmed, searchable);
  });
}

function isSentinelGroup(key: string): boolean {
  return key === '(no set)' || key === 'unassigned';
}

function buildGroupedRows(
  groupType: TuiGroupMode,
  groups: Map<string, { label: string; skills: Skill[] }>,
): TuiRow[] {
  const rows: TuiRow[] = [];
  const sortedKeys = [...groups.keys()].sort((a, b) => {
    const aSentinel = isSentinelGroup(a);
    const bSentinel = isSentinelGroup(b);
    if (aSentinel !== bSentinel) {
      return aSentinel ? 1 : -1;
    }
    return a.localeCompare(b);
  });

  for (const key of sortedKeys) {
    const entry = groups.get(key)!;
    const sortedSkills = [...entry.skills].sort((a, b) => {
      const nameCmp = a.name.localeCompare(b.name);
      if (nameCmp !== 0) {
        return nameCmp;
      }
      if (a.physicalState !== b.physicalState) {
        return a.physicalState === 'active' ? -1 : 1;
      }
      return a.qualifiedId.localeCompare(b.qualifiedId);
    });
    const enabledCount = sortedSkills.filter((s) => s.physicalState === 'active').length;
    const conflictCount = sortedSkills.filter((s) => s.isConflicted).length;

    rows.push({
      kind: 'group',
      id: `group:${groupType}:${key}`,
      groupType,
      groupKey: key,
      label: entry.label,
      enabledCount,
      totalCount: sortedSkills.length,
      conflictCount,
    });

    for (const skill of sortedSkills) {
      rows.push({
        kind: 'skill',
        id: `skill:${groupType}:${key}:${skill.scopeId}:${skill.qualifiedId}:${skill.physicalState}`,
        skill,
      });
    }
  }

  return rows;
}

export function buildTuiRows(
  skills: readonly Skill[],
  sets: readonly SkillSetSummary[],
  groupMode: TuiGroupMode,
  query: string,
  invocationFilter: InvocationFilter = 'all',
): readonly TuiRow[] {
  const invocationMatched =
    invocationFilter === 'all'
      ? skills
      : skills.filter((skill) => matchesInvocationFilter(skill, invocationFilter));
  const filtered = filterSkills(invocationMatched, query);
  const groups = new Map<string, { label: string; skills: Skill[] }>();

  if (groupMode === 'namespace') {
    for (const skill of filtered) {
      const key = skill.namespace ?? 'unassigned';
      const existing = groups.get(key);
      if (existing !== undefined) {
        existing.skills.push(skill);
      } else {
        groups.set(key, { label: key, skills: [skill] });
      }
    }
    return buildGroupedRows('namespace', groups);
  }

  if (groupMode === 'scope') {
    for (const skill of filtered) {
      const key = skill.scopeLabel;
      const existing = groups.get(key);
      if (existing !== undefined) {
        existing.skills.push(skill);
      } else {
        groups.set(key, { label: key, skills: [skill] });
      }
    }
    return buildGroupedRows('scope', groups);
  }

  // Skill Set grouping
  for (const setSummary of sets) {
    if (!groups.has(setSummary.name)) {
      groups.set(setSummary.name, { label: setSummary.name, skills: [] });
    }
  }
  for (const skill of filtered) {
    if (skill.sets.length === 0) {
      const key = '(no set)';
      const existing = groups.get(key);
      if (existing !== undefined) {
        existing.skills.push(skill);
      } else {
        groups.set(key, { label: key, skills: [skill] });
      }
    } else {
      for (const setName of skill.sets) {
        const existing = groups.get(setName);
        if (existing !== undefined) {
          existing.skills.push(skill);
        } else {
          groups.set(setName, { label: setName, skills: [skill] });
        }
      }
    }
  }

  // Drop empty sets if a search query or invocation filter is active
  if (query.trim().length > 0 || invocationFilter !== 'all') {
    for (const [key, value] of groups.entries()) {
      if (value.skills.length === 0) {
        groups.delete(key);
      }
    }
  }

  return buildGroupedRows('set', groups);
}
