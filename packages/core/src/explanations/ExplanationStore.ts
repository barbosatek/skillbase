import crypto from 'node:crypto';
import {
  parseQualifiedSkillId,
  type ExplanationsDocument,
  type NamespaceGuide,
  type SkillExplanation,
  type WorkspaceDocReference,
} from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function toOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDocPath(value: unknown): string | null {
  const trimmed = toOptionalString(value);
  if (trimmed === null) {
    return null;
  }
  return trimmed.replace(/\\/g, '/');
}

function normalizeWorkspaceDocReferences(value: unknown): readonly WorkspaceDocReference[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const byPath = new Map<string, WorkspaceDocReference>();
  for (const item of value) {
    if (!isRecord(item)) {
      continue;
    }
    const docPath = normalizeDocPath(item.path);
    const purpose = toOptionalString(item.purpose);
    if (docPath === null || purpose === null) {
      continue;
    }
    if (!byPath.has(docPath)) {
      byPath.set(docPath, { path: docPath, purpose });
    }
  }
  return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function validateWorkspaceDocReferences(
  skillName: string,
  field: 'docsRead' | 'docsWritten',
  value: unknown,
  errors: string[],
): void {
  if (!Array.isArray(value)) {
    errors.push(`skills["${skillName}"].${field} must be an array.`);
    return;
  }
  const seenPaths = new Set<string>();
  for (const [idx, item] of value.entries()) {
    if (!isRecord(item)) {
      errors.push(`skills["${skillName}"].${field}[${idx}] must be an object.`);
      continue;
    }
    const docPath = normalizeDocPath(item.path);
    if (docPath === null) {
      errors.push(`skills["${skillName}"].${field}[${idx}].path must be a non-empty string.`);
    } else if (seenPaths.has(docPath)) {
      errors.push(`skills["${skillName}"].${field}[${idx}].path "${docPath}" is duplicated.`);
    } else {
      seenPaths.add(docPath);
    }
    if (toOptionalString(item.purpose) === null) {
      errors.push(`skills["${skillName}"].${field}[${idx}].purpose must be a non-empty string.`);
    }
  }
}

function canonicalizeSkillExplanation(entry: SkillExplanation): SkillExplanation {
  const sortDocs = (docs: readonly WorkspaceDocReference[]): readonly WorkspaceDocReference[] =>
    [...docs]
      .map((doc) => ({
        path: doc.path.trim().replace(/\\/g, '/'),
        purpose: doc.purpose.trim(),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));

  return {
    summary: entry.summary.trim(),
    whenToUse: [...entry.whenToUse],
    howItWorks: [...entry.howItWorks],
    docsRead: sortDocs(entry.docsRead),
    docsWritten: sortDocs(entry.docsWritten),
    taskGroup: entry.taskGroup,
    platformLimits: [...entry.platformLimits],
    differences: [...entry.differences],
    examples: [...entry.examples],
    contentHash: entry.contentHash.trim(),
    updatedAt: entry.updatedAt.trim(),
  };
}

export function createEmptyExplanationsDocument(): ExplanationsDocument {
  return {
    schemaVersion: 2,
    skills: {},
    namespaces: {},
  };
}

export function computeSkillContentHash(skillMarkdown: string, openaiYaml?: string | null): string {
  const normalizedSkill = skillMarkdown.replace(/\r\n/g, '\n');
  const normalizedYaml =
    openaiYaml !== undefined && openaiYaml !== null ? openaiYaml.replace(/\r\n/g, '\n') : '';
  return crypto
    .createHash('sha256')
    .update(normalizedSkill)
    .update('\0')
    .update(normalizedYaml)
    .digest('hex');
}

export function parseOpenAiYamlAllowImplicitInvocation(yaml: string): boolean | null {
  const lines = yaml.replace(/\r\n/g, '\n').split('\n');
  for (const rawLine of lines) {
    const withoutComment = (rawLine.split('#')[0] ?? '').trim();
    if (withoutComment.length === 0) {
      continue;
    }
    const colonIdx = withoutComment.indexOf(':');
    if (colonIdx === -1) {
      continue;
    }
    const key = withoutComment.slice(0, colonIdx).trim().toLowerCase();
    if (key !== 'allow_implicit_invocation') {
      continue;
    }
    const val = withoutComment
      .slice(colonIdx + 1)
      .trim()
      .toLowerCase();
    if (val === 'false') {
      return false;
    }
    if (val === 'true') {
      return true;
    }
  }
  return null;
}

function normalizeSkillExplanation(raw: unknown): SkillExplanation | null {
  if (!isRecord(raw)) {
    return null;
  }
  if ('produces' in raw || 'externalWrites' in raw) {
    return null;
  }
  const summary = toOptionalString(raw.summary);
  const contentHash = toOptionalString(raw.contentHash);
  const docsRead = normalizeWorkspaceDocReferences(raw.docsRead);
  const docsWritten = normalizeWorkspaceDocReferences(raw.docsWritten);
  if (summary === null || contentHash === null || docsRead === null || docsWritten === null) {
    return null;
  }
  return {
    summary,
    whenToUse: toStringArray(raw.whenToUse),
    howItWorks: toStringArray(raw.howItWorks),
    docsRead,
    docsWritten,
    taskGroup: toOptionalString(raw.taskGroup),
    platformLimits: toStringArray(raw.platformLimits),
    differences: toStringArray(raw.differences),
    examples: toStringArray(raw.examples),
    contentHash,
    updatedAt: toOptionalString(raw.updatedAt) ?? new Date(0).toISOString(),
  };
}

function normalizeNamespaceGuide(raw: unknown): NamespaceGuide | null {
  if (!isRecord(raw)) {
    return null;
  }
  return {
    authorDisplayName: toOptionalString(raw.authorDisplayName),
    aliases: toStringArray(raw.aliases),
    suggestedWorkflow: toStringArray(raw.suggestedWorkflow),
    updatedAt: toOptionalString(raw.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function serializeExplanations(doc: ExplanationsDocument): string {
  const sortedSkills: Record<string, SkillExplanation> = {};
  for (const key of Object.keys(doc.skills).sort((a, b) => a.localeCompare(b))) {
    const entry = doc.skills[key];
    if (entry !== undefined) {
      sortedSkills[key] = canonicalizeSkillExplanation(entry);
    }
  }

  const sortedNamespaces: Record<string, NamespaceGuide> = {};
  for (const key of Object.keys(doc.namespaces).sort((a, b) => a.localeCompare(b))) {
    const entry = doc.namespaces[key];
    if (entry !== undefined) {
      sortedNamespaces[key] = entry;
    }
  }

  return `${JSON.stringify(
    {
      schemaVersion: 2,
      skills: sortedSkills,
      namespaces: sortedNamespaces,
    },
    null,
    2,
  )}\n`;
}

export class ExplanationStore {
  constructor(private readonly fs: FileSystem) {}

  async readResilient(explanationsPath: string): Promise<{
    readonly document: ExplanationsDocument;
    readonly warning: string | null;
  }> {
    if (!(await this.fs.exists(explanationsPath))) {
      return { document: createEmptyExplanationsDocument(), warning: null };
    }

    let raw: string;
    try {
      raw = await this.fs.readFile(explanationsPath);
    } catch {
      return {
        document: createEmptyExplanationsDocument(),
        warning: `Could not read explanations file at ${explanationsPath}.`,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        document: createEmptyExplanationsDocument(),
        warning: `Invalid JSON in ${explanationsPath}. Run "skillbase explain --validate" for details.`,
      };
    }

    if (!isRecord(parsed)) {
      return {
        document: createEmptyExplanationsDocument(),
        warning: `Explanations file at ${explanationsPath} must be a JSON object.`,
      };
    }

    if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== 2) {
      return {
        document: createEmptyExplanationsDocument(),
        warning: `Explanations file at ${explanationsPath} uses unsupported schemaVersion "${String(parsed.schemaVersion)}" (expected 2). Run "/skillbase-setup" to regenerate.`,
      };
    }

    const skills: Record<string, SkillExplanation> = {};
    if (isRecord(parsed.skills)) {
      for (const [qualifiedId, rawEntry] of Object.entries(parsed.skills)) {
        if (parseQualifiedSkillId(qualifiedId) === null) {
          continue;
        }
        const normalized = normalizeSkillExplanation(rawEntry);
        if (normalized !== null) {
          skills[qualifiedId] = normalized;
        }
      }
    }

    const namespaces: Record<string, NamespaceGuide> = {};
    if (isRecord(parsed.namespaces)) {
      for (const [ns, rawGuide] of Object.entries(parsed.namespaces)) {
        const normalized = normalizeNamespaceGuide(rawGuide);
        if (normalized !== null) {
          namespaces[ns] = normalized;
        }
      }
    }

    return {
      document: {
        schemaVersion: 2,
        skills,
        namespaces,
      },
      warning: null,
    };
  }

  async validateAndFormat(explanationsPath: string): Promise<{
    readonly exists: boolean;
    readonly valid: boolean;
    readonly errors: readonly string[];
    readonly formatted: boolean;
  }> {
    if (!(await this.fs.exists(explanationsPath))) {
      return { exists: false, valid: true, errors: [], formatted: false };
    }

    let raw: string;
    try {
      raw = await this.fs.readFile(explanationsPath);
    } catch {
      return {
        exists: true,
        valid: false,
        errors: [`Failed to read ${explanationsPath}.`],
        formatted: false,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        exists: true,
        valid: false,
        errors: [`Invalid JSON in ${explanationsPath}.`],
        formatted: false,
      };
    }

    const errors: string[] = [];
    if (!isRecord(parsed)) {
      errors.push('Root document must be a JSON object.');
      return { exists: true, valid: false, errors, formatted: false };
    }

    if (parsed.schemaVersion !== 2) {
      errors.push(`Unsupported schemaVersion "${String(parsed.schemaVersion)}"; expected 2.`);
    }

    const normalizedSkills: Record<string, SkillExplanation> = {};
    if (parsed.skills !== undefined) {
      if (!isRecord(parsed.skills)) {
        errors.push('Field "skills" must be an object.');
      } else {
        for (const [qualifiedId, rawEntry] of Object.entries(parsed.skills)) {
          if (parseQualifiedSkillId(qualifiedId) === null) {
            errors.push(
              `skills["${qualifiedId}"] must be a namespace-qualified ID ("<namespace>/<skill-name>").`,
            );
            continue;
          }
          if (!isRecord(rawEntry)) {
            errors.push(`skills["${qualifiedId}"] must be an object.`);
            continue;
          }
          if ('produces' in rawEntry) {
            errors.push(
              `skills["${qualifiedId}"].produces is no longer supported; use docsRead and docsWritten.`,
            );
          }
          if ('externalWrites' in rawEntry) {
            errors.push(
              `skills["${qualifiedId}"].externalWrites is no longer supported; use docsRead and docsWritten.`,
            );
          }
          if (toOptionalString(rawEntry.summary) === null) {
            errors.push(`skills["${qualifiedId}"].summary must be a non-empty string.`);
          }
          if (toOptionalString(rawEntry.contentHash) === null) {
            errors.push(`skills["${qualifiedId}"].contentHash must be a non-empty string.`);
          }
          validateWorkspaceDocReferences(qualifiedId, 'docsRead', rawEntry.docsRead, errors);
          validateWorkspaceDocReferences(qualifiedId, 'docsWritten', rawEntry.docsWritten, errors);
          const normalized = normalizeSkillExplanation(rawEntry);
          if (normalized !== null) {
            normalizedSkills[qualifiedId] = normalized;
          }
        }
      }
    }

    const normalizedNamespaces: Record<string, NamespaceGuide> = {};
    if (parsed.namespaces !== undefined) {
      if (!isRecord(parsed.namespaces)) {
        errors.push('Field "namespaces" must be an object.');
      } else {
        for (const [ns, rawGuide] of Object.entries(parsed.namespaces)) {
          if (!isRecord(rawGuide)) {
            errors.push(`namespaces["${ns}"] must be an object.`);
            continue;
          }
          const normalized = normalizeNamespaceGuide(rawGuide);
          if (normalized !== null) {
            normalizedNamespaces[ns] = normalized;
          }
        }
      }
    }

    if (errors.length > 0) {
      return { exists: true, valid: false, errors, formatted: false };
    }

    const serialized = serializeExplanations({
      schemaVersion: 2,
      skills: normalizedSkills,
      namespaces: normalizedNamespaces,
    });
    const formatted = serialized !== raw;
    if (formatted) {
      await this.fs.writeFile(explanationsPath, serialized);
    }

    return { exists: true, valid: true, errors: [], formatted };
  }

  async pruneSkills(
    explanationsPath: string,
    deletedNames: ReadonlySet<string>,
    warnings: string[],
  ): Promise<boolean> {
    if (!(await this.fs.exists(explanationsPath))) {
      return false;
    }
    const { document, warning } = await this.readResilient(explanationsPath);
    if (warning !== null) {
      warnings.push(warning);
      return false;
    }

    let changed = false;
    const nextSkills: Record<string, SkillExplanation> = {};
    for (const [name, entry] of Object.entries(document.skills)) {
      if (deletedNames.has(name)) {
        changed = true;
      } else {
        nextSkills[name] = entry;
      }
    }

    if (!changed) {
      return false;
    }

    await this.fs.writeFile(
      explanationsPath,
      serializeExplanations({
        schemaVersion: 2,
        skills: nextSkills,
        namespaces: document.namespaces,
      }),
    );
    return true;
  }
}
