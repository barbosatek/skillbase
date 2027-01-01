import { formatSkillModifiedDate, type Skill } from '@skillbase/core';
import type {
  Disposable,
  FileDecorationDescriptor,
  FileDecorationProviderLike,
} from './vscodeApi.js';

export const SKILL_RESOURCE_SCHEME = 'skillbase-skill';

export function buildSkillResourceUri(
  skill: Pick<Skill, 'scopeId' | 'name'> & {
    readonly qualifiedId?: string;
    readonly physicalState?: Skill['physicalState'];
  },
): string {
  if (skill.qualifiedId !== undefined && skill.physicalState !== undefined) {
    return `${SKILL_RESOURCE_SCHEME}:/${encodeURIComponent(skill.scopeId)}/${encodeURIComponent(skill.qualifiedId)}/${encodeURIComponent(skill.physicalState)}`;
  }
  return `${SKILL_RESOURCE_SCHEME}:/${encodeURIComponent(skill.scopeId)}/${encodeURIComponent(skill.name)}`;
}

/**
 * Provides single-character color badges for native TreeView skill items.
 * VS Code allows at most one badge (<=2 chars) and one color per resourceUri,
 * so priority is strictly: conflict ('!') > stale ('~') > shadowed ('S').
 */
export class SkillDecorationProvider implements FileDecorationProviderLike {
  private readonly skillsByUri = new Map<string, Skill>();
  private readonly listeners = new Set<() => void>();

  onDidChangeFileDecorations(listener: () => void): Disposable {
    this.listeners.add(listener);
    return {
      dispose: () => {
        this.listeners.delete(listener);
      },
    };
  }

  update(skills: readonly Skill[]): void {
    this.skillsByUri.clear();
    for (const skill of skills) {
      this.skillsByUri.set(buildSkillResourceUri(skill), skill);
    }
    for (const listener of this.listeners) {
      listener();
    }
  }

  provideFileDecoration(uri: string): FileDecorationDescriptor | undefined {
    const skill = this.skillsByUri.get(uri);
    if (skill === undefined) {
      return undefined;
    }

    if (skill.isConflicted) {
      const modifiedDate = formatSkillModifiedDate(skill.modifiedAtMs);
      const tooltip =
        skill.conflictKind === 'cross-namespace' && skill.conflictingPeerIds.length > 0
          ? `Conflict: competes with ${skill.conflictingPeerIds.join(', ')}`
          : `Same-namespace duplicate${modifiedDate !== null ? ` (modified ${modifiedDate})` : ''}`;
      return {
        badge: '!',
        colorId: 'error',
        tooltip,
      };
    }

    if (skill.explanationStatus === 'stale') {
      return {
        badge: '~',
        colorId: 'warning',
        tooltip: `Stale explanation — run /skillbase-setup ${skill.name}`,
      };
    }

    if (skill.shadowedBy !== null) {
      return {
        badge: 'S',
        colorId: 'muted',
        tooltip: `Shadowed by ${skill.shadowedBy.shadowedByScopeLabel}`,
      };
    }

    return undefined;
  }
}
