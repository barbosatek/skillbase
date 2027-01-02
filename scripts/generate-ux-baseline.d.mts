export interface RawMarkdownKeyInput {
  readonly scopeId: string;
  readonly qualifiedId: string;
  readonly physicalState: string;
}

export function buildRawMarkdownKey(skill: RawMarkdownKeyInput): string;

export function buildRenderersBundle(outDir?: string): Promise<string>;

export function buildWorkspaceData(config?: {
  readonly workspaceDir?: string;
  readonly homeDir?: string;
  readonly outDir?: string;
}): Promise<{
  readonly outFile: string;
  readonly skillCount: number;
  readonly namespaceCount: number;
}>;
