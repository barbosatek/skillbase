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

export function indexSkillsByWorkspacePrecedence(skills: readonly Skill[]): Map<string, Skill> {
  const byName = new Map<string, Skill>();
  for (const skill of skills) {
    if (!byName.has(skill.name) || skill.scopeKind === 'workspace') {
      byName.set(skill.name, skill);
    }
  }
  return byName;
}
