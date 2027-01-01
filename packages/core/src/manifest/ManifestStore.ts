import path from 'node:path';
import {
  err,
  ok,
  parseQualifiedSkillId,
  type ActiveProvenanceEntry,
  type CustomScopeConfig,
  type DomainError,
  type Manifest,
  type Result,
  type UserConfig,
} from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

export function createEmptyManifest(): Manifest {
  return {
    schemaVersion: 2,
    namespaces: {},
    activeProvenance: {},
    sets: {},
  };
}

export function createEmptyUserConfig(): UserConfig {
  return {
    schemaVersion: 1,
    customScopes: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function serializeManifest(manifest: Manifest): string {
  const sortedNamespaces: Record<string, string> = {};
  for (const key of Object.keys(manifest.namespaces).sort((a, b) => a.localeCompare(b))) {
    const val = manifest.namespaces[key];
    if (val !== undefined) {
      sortedNamespaces[key] = val;
    }
  }

  const sortedActiveProvenance: Record<string, ActiveProvenanceEntry> = {};
  const rawActiveProvenance = manifest.activeProvenance ?? {};
  for (const key of Object.keys(rawActiveProvenance).sort((a, b) => a.localeCompare(b))) {
    const val = rawActiveProvenance[key];
    if (val !== undefined && val.namespace.trim().length > 0 && val.contentHash.trim().length > 0) {
      sortedActiveProvenance[key] = {
        namespace: val.namespace.trim(),
        contentHash: val.contentHash.trim(),
      };
    }
  }

  const sortedSets: Record<string, string[]> = {};
  for (const setName of Object.keys(manifest.sets).sort((a, b) => a.localeCompare(b))) {
    const rawSkills = manifest.sets[setName] ?? [];
    sortedSets[setName] = [...new Set(rawSkills)].sort((a, b) => a.localeCompare(b));
  }

  const normalized: Manifest = {
    schemaVersion: 2,
    namespaces: sortedNamespaces,
    activeProvenance: sortedActiveProvenance,
    sets: sortedSets,
  };

  return `${JSON.stringify(normalized, null, 2)}\n`;
}

export function serializeUserConfig(config: UserConfig): string {
  const sortedScopes = [...config.customScopes]
    .map((scope) => ({
      name: scope.name,
      path: path.resolve(scope.path),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const normalized: UserConfig = {
    schemaVersion: 1,
    customScopes: sortedScopes,
  };

  return `${JSON.stringify(normalized, null, 2)}\n`;
}

export class ManifestStore {
  constructor(private readonly fs: FileSystem) {}

  async readManifest(manifestPath: string): Promise<Result<Manifest, DomainError>> {
    if (!(await this.fs.exists(manifestPath))) {
      return ok(createEmptyManifest());
    }

    let raw: string;
    try {
      raw = await this.fs.readFile(manifestPath);
    } catch {
      return err({
        code: 'InvalidManifest',
        message: `Failed to read manifest at ${manifestPath}.`,
        details: { path: manifestPath },
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return err({
        code: 'InvalidManifest',
        message: `Invalid JSON in manifest at ${manifestPath}.`,
        details: { path: manifestPath },
      });
    }

    if (!isRecord(parsed)) {
      return err({
        code: 'InvalidManifest',
        message: `Manifest at ${manifestPath} must be a JSON object.`,
        details: { path: manifestPath },
      });
    }

    if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== 2) {
      return err({
        code: 'InvalidManifest',
        message: `Manifest at ${manifestPath} has unsupported schemaVersion ${String(parsed.schemaVersion)} (expected 2).`,
        details: { path: manifestPath, schemaVersion: String(parsed.schemaVersion) },
      });
    }

    const namespaces: Record<string, string> = {};
    if (parsed.namespaces !== undefined) {
      if (!isRecord(parsed.namespaces)) {
        return err({
          code: 'InvalidManifest',
          message: `Manifest field "namespaces" at ${manifestPath} must be an object.`,
          details: { path: manifestPath },
        });
      }
      for (const [skillName, ns] of Object.entries(parsed.namespaces)) {
        if (typeof ns === 'string' && ns.trim().length > 0) {
          namespaces[skillName] = ns.trim();
        }
      }
    }

    const activeProvenance: Record<string, ActiveProvenanceEntry> = {};
    if (parsed.activeProvenance !== undefined) {
      if (!isRecord(parsed.activeProvenance)) {
        return err({
          code: 'InvalidManifest',
          message: `Manifest field "activeProvenance" at ${manifestPath} must be an object.`,
          details: { path: manifestPath },
        });
      }
      for (const [skillName, rawEntry] of Object.entries(parsed.activeProvenance)) {
        if (
          !isRecord(rawEntry) ||
          typeof rawEntry.namespace !== 'string' ||
          rawEntry.namespace.trim().length === 0 ||
          typeof rawEntry.contentHash !== 'string' ||
          rawEntry.contentHash.trim().length === 0
        ) {
          return err({
            code: 'InvalidManifest',
            message: `Manifest field "activeProvenance.${skillName}" at ${manifestPath} must contain non-empty namespace and contentHash strings.`,
            details: { path: manifestPath, skillName },
          });
        }
        activeProvenance[skillName] = {
          namespace: rawEntry.namespace.trim(),
          contentHash: rawEntry.contentHash.trim(),
        };
      }
    }

    const sets: Record<string, string[]> = {};
    if (parsed.sets !== undefined) {
      if (!isRecord(parsed.sets)) {
        return err({
          code: 'InvalidManifest',
          message: `Manifest field "sets" at ${manifestPath} must be an object.`,
          details: { path: manifestPath },
        });
      }
      for (const [setName, rawList] of Object.entries(parsed.sets)) {
        if (!Array.isArray(rawList) || !rawList.every((item) => typeof item === 'string')) {
          return err({
            code: 'InvalidManifest',
            message: `Manifest set "${setName}" at ${manifestPath} must be a string array.`,
            details: { path: manifestPath, setName },
          });
        }
        for (const item of rawList) {
          if (parseQualifiedSkillId(item) === null) {
            return err({
              code: 'InvalidManifest',
              message: `Manifest set "${setName}" at ${manifestPath} contains unqualified skill entry "${item}" (expected "<namespace>/<skill-name>").`,
              details: { path: manifestPath, setName, item },
            });
          }
        }
        sets[setName] = [...new Set(rawList)].sort((a, b) => a.localeCompare(b));
      }
    }

    return ok({
      schemaVersion: 2,
      namespaces,
      activeProvenance,
      sets,
    });
  }

  async writeManifest(manifestPath: string, manifest: Manifest): Promise<void> {
    await this.fs.writeFile(manifestPath, serializeManifest(manifest));
  }

  async readUserConfig(configPath: string): Promise<Result<UserConfig, DomainError>> {
    if (!(await this.fs.exists(configPath))) {
      return ok(createEmptyUserConfig());
    }

    let raw: string;
    try {
      raw = await this.fs.readFile(configPath);
    } catch {
      return err({
        code: 'InvalidConfig',
        message: `Failed to read user config at ${configPath}.`,
        details: { path: configPath },
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return err({
        code: 'InvalidConfig',
        message: `Invalid JSON in user config at ${configPath}.`,
        details: { path: configPath },
      });
    }

    if (!isRecord(parsed)) {
      return err({
        code: 'InvalidConfig',
        message: `User config at ${configPath} must be a JSON object.`,
        details: { path: configPath },
      });
    }

    const customScopes: CustomScopeConfig[] = [];
    if (parsed.customScopes !== undefined) {
      if (!Array.isArray(parsed.customScopes)) {
        return err({
          code: 'InvalidConfig',
          message: `User config field "customScopes" at ${configPath} must be an array.`,
          details: { path: configPath },
        });
      }
      for (const item of parsed.customScopes) {
        if (
          isRecord(item) &&
          typeof item.name === 'string' &&
          item.name.trim().length > 0 &&
          typeof item.path === 'string' &&
          item.path.trim().length > 0
        ) {
          customScopes.push({
            name: item.name.trim(),
            path: path.resolve(item.path.trim()),
          });
        }
      }
    }

    return ok({
      schemaVersion: 1,
      customScopes,
    });
  }

  async writeUserConfig(configPath: string, config: UserConfig): Promise<void> {
    await this.fs.writeFile(configPath, serializeUserConfig(config));
  }
}
