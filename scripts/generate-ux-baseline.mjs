import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { SkillBaseService } from '../packages/core/dist/index.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOCK_DIR = path.join(ROOT_DIR, 'docs', 'ux-mocks');

export function buildRawMarkdownKey(skill) {
  return `${skill.scopeId}:${skill.qualifiedId}:${skill.physicalState}`;
}

export async function buildRenderersBundle(outDir = MOCK_DIR) {
  const outFile = path.join(outDir, 'renderers.js');
  await esbuild.build({
    entryPoints: [path.join(ROOT_DIR, 'packages', 'vscode', 'src', 'InspectorWebviewRenderer.ts')],
    bundle: true,
    format: 'iife',
    globalName: '__SKILLBASE_RENDERERS_BUNDLE__',
    platform: 'browser',
    target: 'es2022',
    plugins: [
      {
        name: 'skillbase-core-browser-shim',
        setup(build) {
          build.onResolve({ filter: /^@skillbase\/core$/ }, () => ({
            path: 'skillbase-core-browser-shim',
            namespace: 'skillbase-shim',
          }));
          build.onLoad({ filter: /.*/, namespace: 'skillbase-shim' }, () => ({
            contents: `
              export * from ${JSON.stringify(path.join(ROOT_DIR, 'packages', 'core', 'src', 'domain', 'types.ts'))};
              export * from ${JSON.stringify(path.join(ROOT_DIR, 'packages', 'core', 'src', 'graphs', 'SkillGraphFormatter.ts'))};
            `,
            resolveDir: ROOT_DIR,
            loader: 'ts',
          }));
        },
      },
    ],
    footer: {
      js: 'globalThis.SKILLBASE_RENDERERS = __SKILLBASE_RENDERERS_BUNDLE__;',
    },
    outfile: outFile,
  });
  return outFile;
}

export async function buildWorkspaceData(config = {}) {
  const workspaceDir = config.workspaceDir ?? ROOT_DIR;
  const homeDir = config.homeDir ?? (process.env.SKILLBASE_MOCK_HOME || os.homedir());
  const outDir = config.outDir ?? MOCK_DIR;
  const service = new SkillBaseService({ homeDir });
  const options = { workspaceRoots: [workspaceDir] };

  const [skillsResult, setsResult] = await Promise.all([
    service.discoverSkills(options),
    service.listSets(options),
  ]);

  if (!skillsResult.ok) {
    throw new Error(`discoverSkills failed: ${skillsResult.error.message}`);
  }

  const skills = skillsResult.value;
  const rawMarkdownByKey = {};
  for (const skill of skills) {
    const key = buildRawMarkdownKey(skill);
    try {
      rawMarkdownByKey[key] = await fs.readFile(skill.skillFilePath, 'utf8');
    } catch {
      rawMarkdownByKey[key] = `# ${skill.name}\n\n_(SKILL.md not found on disk)_`;
    }
  }

  const namespaces = [...new Set(skills.map((s) => s.namespace).filter((n) => n !== null))].sort(
    (a, b) => a.localeCompare(b),
  );

  const guidesByNamespace = {};
  const graphsByNamespace = {};
  for (const ns of namespaces) {
    const [guideRes, graphRes] = await Promise.all([
      service.getNamespaceGuide(ns, options),
      service.getNamespaceGraph(ns, options),
    ]);
    if (guideRes.ok) {
      guidesByNamespace[ns] = guideRes.value;
    }
    if (graphRes.ok) {
      graphsByNamespace[ns] = graphRes.value;
    }
  }

  const docPatterns = new Set();
  for (const skill of skills) {
    const exp = skill.explanation;
    if (!exp) continue;
    for (const ref of exp.docsRead ?? []) {
      if (typeof ref.path === 'string' && ref.path.trim().length > 0) {
        docPatterns.add(ref.path.trim());
      }
    }
    for (const ref of exp.docsWritten ?? []) {
      if (typeof ref.path === 'string' && ref.path.trim().length > 0) {
        docPatterns.add(ref.path.trim());
      }
    }
  }

  const sortedPatterns = [...docPatterns].sort((a, b) => a.localeCompare(b));
  const workspaceDocPresence =
    sortedPatterns.length > 0
      ? await service.resolveWorkspaceDocPresence(sortedPatterns, options)
      : {};

  const matchedDocPaths = new Set();
  for (const entry of Object.values(workspaceDocPresence)) {
    for (const match of entry.matches ?? []) {
      matchedDocPaths.add(match);
    }
  }

  const workspaceDocContents = {};
  for (const relPath of [...matchedDocPaths].sort((a, b) => a.localeCompare(b))) {
    try {
      const text = await fs.readFile(path.join(workspaceDir, relPath), 'utf8');
      const codePoints = Array.from(text);
      workspaceDocContents[relPath] =
        codePoints.length > 8000
          ? `${codePoints.slice(0, 8000).join('')}\n\n… (truncated preview)`
          : text;
    } catch {
      workspaceDocContents[relPath] = `# ${relPath}\n\n_(Unable to read file)_`;
    }
  }

  const sets = setsResult.ok ? setsResult.value : [];
  const payload = {
    generatedAt: new Date().toISOString(),
    workspaceName: path.basename(workspaceDir),
    skills,
    sets,
    namespaces,
    guidesByNamespace,
    graphsByNamespace,
    rawMarkdownByKey,
    workspaceDocPresence,
    workspaceDocContents,
  };

  await fs.mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, 'workspace-data.js');
  const serialized = JSON.stringify(payload);
  await fs.writeFile(
    outFile,
    `/* Generated by scripts/generate-ux-baseline.mjs — real SkillBase workspace snapshot */\nglobalThis.SKILLBASE_WORKSPACE_DATA = ${serialized};\n`,
    'utf8',
  );
  return { outFile, skillCount: skills.length, namespaceCount: namespaces.length };
}

async function main() {
  await fs.mkdir(MOCK_DIR, { recursive: true });
  const renderersPath = await buildRenderersBundle();
  const dataInfo = await buildWorkspaceData();
  console.log(
    `Generated UX baseline:\n  - ${path.relative(ROOT_DIR, renderersPath)}\n  - ${path.relative(ROOT_DIR, dataInfo.outFile)} (${dataInfo.skillCount} skills across ${dataInfo.namespaceCount} namespaces)`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
