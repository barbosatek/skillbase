import type { Skill } from '@skillbase/core';

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeSafeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function formatArrows(input: string): string {
  return input.replace(/\s*->\s*/g, ' → ');
}

export function formatInlineCode(text: string): string {
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
}

export function collectDocPatternsFromSkills(skills: readonly Skill[]): string[] {
  const patterns = new Set<string>();
  for (const skill of skills) {
    const exp = skill.explanation;
    if (exp === null) {
      continue;
    }
    for (const ref of exp.docsRead) {
      patterns.add(ref.path);
    }
    for (const ref of exp.docsWritten) {
      patterns.add(ref.path);
    }
  }
  return [...patterns].sort((a, b) => a.localeCompare(b));
}

function scopePrecedenceRank(kind: Skill['scopeKind']): number {
  switch (kind) {
    case 'nested':
      return 3;
    case 'workspace':
      return 2;
    case 'custom':
      return 1;
    case 'global':
      return 0;
  }
}

export function indexSkillsByWorkspacePrecedence(skills: readonly Skill[]): Map<string, Skill> {
  const byName = new Map<string, Skill>();
  for (const skill of skills) {
    const existing = byName.get(skill.name);
    if (existing === undefined) {
      byName.set(skill.name, skill);
      continue;
    }
    const nextRank = scopePrecedenceRank(skill.scopeKind);
    const prevRank = scopePrecedenceRank(existing.scopeKind);
    if (
      nextRank > prevRank ||
      (nextRank === prevRank &&
        skill.physicalState === 'active' &&
        existing.physicalState !== 'active')
    ) {
      byName.set(skill.name, skill);
    }
  }
  return byName;
}
