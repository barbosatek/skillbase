import path from 'node:path';
import type { Scope, ScopeKind } from '../domain/types.js';
import type { HarnessAdapter, LockfileEntry } from './HarnessAdapter.js';

export const AGENT_SKILLS_ADAPTER_ID = 'agent-skills';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class AgentSkillsAdapter implements HarnessAdapter {
  readonly id = AGENT_SKILLS_ADAPTER_ID;
  readonly displayName = 'Agent Skills (.agents/skills)';
  readonly relativeContainerDir = '.agents';
  readonly activeDirName = 'skills';
  readonly disabledDirName = 'skills-disabled';
  readonly manifestFileName = 'skillbase.json';
  readonly explanationsFileName = 'skillbase-explanations.json';
  readonly graphsFileName = 'skillbase-graphs.json';
  readonly skillFileName = 'SKILL.md';

  createScope(params: {
    id: string;
    kind: ScopeKind;
    label: string;
    rootDir: string;
  }): Scope {
    const normalizedRoot = path.resolve(params.rootDir);

    if (params.kind === 'custom') {
      const parentDir = path.dirname(normalizedRoot);
      const baseName = path.basename(normalizedRoot);
      return {
        id: params.id,
        kind: params.kind,
        label: params.label,
        harnessId: this.id,
        rootDir: normalizedRoot,
        activeDir: normalizedRoot,
        disabledDir: path.join(parentDir, `${baseName}-disabled`),
        manifestPath: path.join(parentDir, this.manifestFileName),
        explanationsPath: path.join(parentDir, this.explanationsFileName),
        graphsPath: path.join(parentDir, this.graphsFileName),
        lockfilePaths: [
          path.join(parentDir, '.skill-lock.json'),
          path.join(parentDir, 'skills-lock.json'),
        ],
      };
    }

    const containerDir = path.join(normalizedRoot, this.relativeContainerDir);
    const lockfilePaths =
      params.kind === 'global'
        ? [path.join(containerDir, '.skill-lock.json'), path.join(normalizedRoot, 'skills-lock.json')]
        : [path.join(normalizedRoot, 'skills-lock.json'), path.join(containerDir, '.skill-lock.json')];

    return {
      id: params.id,
      kind: params.kind,
      label: params.label,
      harnessId: this.id,
      rootDir: normalizedRoot,
      activeDir: path.join(containerDir, this.activeDirName),
      disabledDir: path.join(containerDir, this.disabledDirName),
      manifestPath: path.join(containerDir, this.manifestFileName),
      explanationsPath: path.join(containerDir, this.explanationsFileName),
      graphsPath: path.join(containerDir, this.graphsFileName),
      lockfilePaths,
    };
  }

  parseLockfile(content: string): Readonly<Record<string, LockfileEntry>> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      return {};
    }

    if (!isRecord(parsed) || !isRecord(parsed.skills)) {
      return {};
    }

    const entries: Record<string, LockfileEntry> = {};
    for (const [skillName, rawEntry] of Object.entries(parsed.skills)) {
      if (!isRecord(rawEntry) || typeof rawEntry.source !== 'string') {
        continue;
      }
      const trimmedSource = rawEntry.source.trim();
      if (trimmedSource.length === 0) {
        continue;
      }
      entries[skillName] = {
        source: trimmedSource,
        ...(typeof rawEntry.sourceType === 'string' ? { sourceType: rawEntry.sourceType } : {}),
      };
    }

    return entries;
  }
}
