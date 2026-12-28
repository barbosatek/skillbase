export interface SkillFrontmatter {
  readonly name: string | null;
  readonly description: string | null;
  readonly author: string | null;
  readonly source: string | null;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function parseSkillFrontmatter(markdown: string): SkillFrontmatter {
  const normalized = markdown.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { name: null, description: null, author: null, source: null };
  }

  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) {
    return { name: null, description: null, author: null, source: null };
  }

  const block = normalized.slice(4, endIdx);
  const lines = block.split('\n');

  let name: string | null = null;
  let description: string | null = null;
  let author: string | null = null;
  let source: string | null = null;
  let inMetadata = false;

  for (const rawLine of lines) {
    if (rawLine.trim().length === 0 || rawLine.trim().startsWith('#')) {
      continue;
    }

    const isIndented = rawLine.startsWith(' ') || rawLine.startsWith('\t');
    if (!isIndented) {
      inMetadata = false;
      const colonIdx = rawLine.indexOf(':');
      if (colonIdx === -1) {
        continue;
      }
      const key = rawLine.slice(0, colonIdx).trim();
      const rawValue = rawLine.slice(colonIdx + 1).trim();

      if (key === 'metadata' && rawValue.length === 0) {
        inMetadata = true;
        continue;
      }

      const value = unquote(rawValue);
      if (value.length === 0) {
        continue;
      }

      if (key === 'name') {
        name = value;
      } else if (key === 'description') {
        description = value;
      } else if (key === 'author') {
        author = value;
      } else if (key === 'source') {
        source = value;
      }
    } else if (inMetadata) {
      const colonIdx = rawLine.indexOf(':');
      if (colonIdx === -1) {
        continue;
      }
      const key = rawLine.slice(0, colonIdx).trim();
      const value = unquote(rawLine.slice(colonIdx + 1));
      if (value.length === 0) {
        continue;
      }
      if (key === 'author' && author === null) {
        author = value;
      } else if (key === 'source' && source === null) {
        source = value;
      }
    }
  }

  return { name, description, author, source };
}
