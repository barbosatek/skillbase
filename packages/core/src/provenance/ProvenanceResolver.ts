import path from 'node:path';
import type { LockfileEntry } from '../adapters/HarnessAdapter.js';
import { UNASSIGNED_NAMESPACE, type Manifest, type NamespaceSource } from '../domain/types.js';
import type { SkillFrontmatter } from './FrontmatterParser.js';

export interface ResolvedProvenance {
  readonly namespace: string | null;
  readonly source: NamespaceSource;
}

export function disabledSkillPath(
  disabledDir: string,
  namespace: string | null,
  skillName: string,
): string {
  const ns =
    namespace !== null && namespace.trim().length > 0 ? namespace.trim() : UNASSIGNED_NAMESPACE;
  return path.join(disabledDir, ...ns.split('/'), skillName);
}

export function normalizeNamespace(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const githubUrlMatch = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+\/[^/\s#?]+)/i.exec(trimmed);
  if (githubUrlMatch?.[1] !== undefined) {
    return githubUrlMatch[1].replace(/\.git$/i, '');
  }

  return trimmed.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '') || null;
}

export function matchesNamespace(skillNamespace: string | null, query: string): boolean {
  const normalizedQuery = query.trim().replace(/\/\*$/, '').toLowerCase();
  if (normalizedQuery.length === 0) {
    return false;
  }
  if (skillNamespace === null) {
    return normalizedQuery === 'unassigned';
  }
  const lowerNs = skillNamespace.toLowerCase();
  if (lowerNs === normalizedQuery) {
    return true;
  }
  return lowerNs.startsWith(`${normalizedQuery}/`);
}

export function resolveProvenance(params: {
  readonly skillName: string;
  readonly manifest: Manifest;
  readonly lockfileEntries: Readonly<Record<string, LockfileEntry>>;
  readonly frontmatter: SkillFrontmatter;
  readonly contentHash?: string;
}): ResolvedProvenance {
  const manifestOverride = params.manifest.namespaces[params.skillName];
  if (manifestOverride !== undefined) {
    const normalized = normalizeNamespace(manifestOverride);
    if (normalized !== null) {
      return { namespace: normalized, source: 'manifest' };
    }
  }

  const activeProvenance = params.manifest.activeProvenance?.[params.skillName];
  if (
    activeProvenance !== undefined &&
    params.contentHash !== undefined &&
    activeProvenance.contentHash === params.contentHash
  ) {
    if (activeProvenance.namespace === UNASSIGNED_NAMESPACE) {
      return { namespace: null, source: 'active-provenance' };
    }
    const normalized = normalizeNamespace(activeProvenance.namespace);
    if (normalized !== null) {
      return { namespace: normalized, source: 'active-provenance' };
    }
  }

  const lockEntry = params.lockfileEntries[params.skillName];
  if (lockEntry !== undefined) {
    const normalized = normalizeNamespace(lockEntry.source);
    if (normalized !== null) {
      return { namespace: normalized, source: 'lockfile' };
    }
  }

  const frontmatterCandidate = params.frontmatter.author ?? params.frontmatter.source;
  if (frontmatterCandidate !== null) {
    const normalized = normalizeNamespace(frontmatterCandidate);
    if (normalized !== null) {
      return { namespace: normalized, source: 'frontmatter' };
    }
  }

  return { namespace: null, source: 'unassigned' };
}
