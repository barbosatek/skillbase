import fs from 'node:fs';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type {
  NamespaceGraphResult,
  NamespaceGuideResult,
  Skill,
  WorkspaceDocPresence,
} from '@skillbase/core';
import { renderNamespaceGuideHtml } from '../../packages/vscode/src/InspectorWebviewRenderer.js';

function makeSkill(overrides: Partial<Skill>): Skill {
  const name = overrides.name ?? 'plan-work';
  const status = overrides.status ?? 'enabled';
  return {
    name,
    qualifiedId: `alpha/${name}`,
    description: `Description for ${name}`,
    status,
    physicalState: status === 'disabled' ? 'disabled' : 'active',
    isConflicted: status === 'conflict',
    conflictKind: null,
    conflictingPeerIds: [],
    modifiedAtMs: 1_700_000_000_000,
    scopeId: 'workspace:agent-skills:/repo',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    namespace: 'alpha',
    namespaceSource: 'frontmatter',
    userInvocable: true,
    disableModelInvocation: false,
    invocationMode: 'both',
    sets: [],
    activePath: `/repo/.agents/skills/${name}`,
    disabledPath: `/repo/.agents/skills-disabled/alpha/${name}`,
    skillFilePath: `/repo/.agents/skills/${name}/SKILL.md`,
    isSymlink: false,
    shadowedBy: null,
    contentHash: `hash-${name}`,
    explanation: {
      summary: `Summary for ${name}.`,
      whenToUse: [`When using ${name}`],
      howItWorks: [`Step 1 for ${name}`, `Step 2 for ${name}`],
      docsRead: overrides.explanation?.docsRead ?? [],
      docsWritten: overrides.explanation?.docsWritten ?? [],
      taskGroup: overrides.explanation?.taskGroup ?? 'Delivery',
      platformLimits: [],
      differences: [],
      examples: [`/${name} demo`],
      contentHash: `hash-${name}`,
      updatedAt: '2026-06-20T12:00:00.000Z',
    },
    explanationStatus: 'fresh',
    ...overrides,
  };
}

function buildTestNamespaceHtml(): string {
  const skills: Skill[] = [
    makeSkill({
      name: 'plan-work',
      explanation: {
        summary: 'Drafts plan.',
        whenToUse: ['Start of feature'],
        howItWorks: ['Reads docs', 'Writes plan'],
        docsRead: [
          { path: 'GLOSSARY.md', purpose: 'Domain terms' },
          { path: 'docs/adr/*.md', purpose: 'ADRs' },
          { path: 'docs/specs/*.md', purpose: 'Spec' },
          { path: 'docs/missing/SPEC.md', purpose: 'Missing exact doc' },
        ],
        docsWritten: [{ path: 'README.md', purpose: 'Overview' }],
        taskGroup: 'Planning',
        platformLimits: [],
        differences: [],
        examples: ['/plan-work'],
        contentHash: 'h1',
        updatedAt: '2026-06-20T12:00:00.000Z',
      },
    }),
    makeSkill({ name: 'design-api' }),
    makeSkill({ name: 'write-tests' }),
    makeSkill({ name: 'implement-code' }),
    makeSkill({ name: 'code-review' }),
    makeSkill({ name: 'ship-release' }),
    makeSkill({ name: 'style-checker', userInvocable: false, invocationMode: 'model-only' }),
    makeSkill({ name: 'debug-failure', status: 'disabled', physicalState: 'disabled' }),
  ];

  const guideResult: NamespaceGuideResult = {
    namespace: 'alpha',
    guide: {
      authorDisplayName: 'Alpha Engineering',
      aliases: [],
      suggestedWorkflow: ['plan-work', 'design-api', 'write-tests', 'implement-code'],
      updatedAt: '2026-06-20T12:00:00.000Z',
    },
    skills,
  };

  const graphResult: NamespaceGraphResult = {
    namespace: 'alpha',
    status: 'fresh',
    sourceHash: 'abc',
    graphsPath: '/repo/.agents/skillbase-graphs.json',
    skills,
    graph: {
      namespace: 'alpha',
      authorDisplayName: 'Alpha Engineering',
      mentalModel: {
        headline: 'Six-step delivery flow.',
        summary: 'Plan, design, test, implement, review, ship.',
        routerSkill: 'plan-work',
        setupSkill: null,
        principles: ['Write failing tests first.'],
      },
      layers: [
        { id: 'planning', label: 'Planning', band: 'top', color: '#4ec9b0' },
        { id: 'delivery', label: 'Delivery', band: 'spine', color: '#569cd6' },
        { id: 'helpers', label: 'Helpers', band: 'bottom', color: '#c586c0' },
        { id: 'detours', label: 'Detours', band: 'satellite', color: '#ce9178' },
      ],
      nodes: [
        { id: 'plan-work', layer: 'planning', order: 0, role: 'Draft plan' },
        { id: 'design-api', layer: 'delivery', order: 0, role: 'Design API' },
        { id: 'write-tests', layer: 'delivery', order: 1, role: 'Write tests' },
        { id: 'implement-code', layer: 'delivery', order: 2, role: 'Implement' },
        { id: 'code-review', layer: 'delivery', order: 3, role: 'Review' },
        { id: 'ship-release', layer: 'delivery', order: 4, role: 'Ship' },
        { id: 'style-checker', layer: 'helpers', order: 0, role: 'Lint helper' },
        { id: 'debug-failure', layer: 'detours', order: 0, role: 'Debug detour' },
      ],
      edges: [
        { from: 'plan-work', to: 'design-api', kind: 'flows-into', label: 'feeds', evidence: 'e1' },
        {
          from: 'design-api',
          to: 'write-tests',
          kind: 'flows-into',
          label: 'specs',
          evidence: 'e2',
        },
        {
          from: 'write-tests',
          to: 'implement-code',
          kind: 'flows-into',
          label: 'drives',
          evidence: 'e3',
        },
        {
          from: 'implement-code',
          to: 'code-review',
          kind: 'flows-into',
          label: 'reviews',
          evidence: 'e4',
        },
        {
          from: 'code-review',
          to: 'ship-release',
          kind: 'flows-into',
          label: 'ships',
          evidence: 'e5',
        },
        {
          from: 'implement-code',
          to: 'style-checker',
          kind: 'invokes',
          label: 'lints',
          evidence: 'e6',
        },
        {
          from: 'implement-code',
          to: 'debug-failure',
          kind: 'detour',
          label: 'on red',
          evidence: 'e7',
        },
      ],
      journeys: [
        {
          id: 'full-lifecycle',
          title: 'Ship a New Feature End-to-End',
          category: 'Feature Delivery',
          userPrompt: 'Build and ship a feature.',
          tagline: 'Six steps with helper and detour.',
          steps: [
            { node: 'plan-work', invokes: [], note: 'Start with plan.', prompt: '/plan-work' },
            { node: 'design-api', invokes: [], note: 'Design contracts.', prompt: '/design-api' },
            { node: 'write-tests', invokes: [], note: 'Write red tests.', prompt: '/write-tests' },
            {
              node: 'implement-code',
              invokes: ['style-checker'],
              note: 'Build code.',
              prompt: '/implement-code',
            },
            { node: 'code-review', invokes: [], note: 'Review diff.', prompt: '/code-review' },
            {
              node: 'ship-release',
              invokes: [],
              note: 'Publish release.',
              prompt: '/ship-release',
            },
          ],
        },
      ],
      sourceHash: 'abc',
      updatedAt: '2026-06-20T12:00:00.000Z',
    },
  };

  const workspaceDocPresence: Record<string, WorkspaceDocPresence> = {
    'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
    'README.md': { exists: true, matches: ['README.md'] },
    'docs/adr/*.md': { exists: true, matches: ['docs/adr/0001.md', 'docs/adr/0002.md'] },
    'docs/specs/*.md': { exists: true, matches: ['docs/specs/single.md'] },
    'docs/missing/SPEC.md': { exists: false, matches: [] },
  };

  const html = renderNamespaceGuideHtml({
    guideResult,
    graphResult,
    allSkills: skills,
    invocationFilter: 'all',
    nonce: 'e2e-nonce',
    workspaceDocPresence,
  });

  // Inject acquireVsCodeApi shim before inline webview scripts execute
  return html.replace(
    '<head>',
    `<head><script nonce="e2e-nonce">
      globalThis.__postedMessages = [];
      let __state = {};
      globalThis.acquireVsCodeApi = () => ({
        postMessage: (m) => globalThis.__postedMessages.push(m),
        getState: () => __state,
        setState: (s) => { __state = s; },
      });
    </script>`,
  );
}

let browser: Browser | null = null;

async function launchBrowser(): Promise<Browser> {
  const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(chromePath)) {
    return chromium.launch({ headless: true, executablePath: chromePath });
  }
  return chromium.launch({ headless: true });
}

beforeAll(async () => {
  browser = await launchBrowser();
}, 30000);

afterAll(async () => {
  await browser?.close();
});

describe('VS Code Webview real-browser Playwright E2E (GAP-01)', () => {
  it('Given a 6-step Learning Journey rendered in Chromium at narrow 740px width, when advancing to Step 4 and opening the +N Docs popover, then the stepper stays inside the viewport and missing-doc tags stay single-line with zero console errors', async () => {
    // Arrange
    expect(browser).not.toBeNull();
    const page = await browser!.newPage({ viewport: { width: 740, height: 760 } });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Act
    await page.setContent(buildTestNamespaceHtml(), { waitUntil: 'load' });
    await page.getByRole('button', { name: /Ship a New Feature End-to-End/i }).click();

    // Open +N docs popover on Step 1 and verify "not in repo" does not wrap onto 2 lines
    await page.locator('[data-open-docs-popover]').first().click();
    const missingTagRect = await page.locator('.md-doc-missing-tag').first().boundingBox();

    // Close popover via Escape and advance to Step 4
    await page.keyboard.press('Escape');
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: /^Next/i }).click();
    }

    const nextBtnBox = await page.getByRole('button', { name: /^Next/i }).boundingBox();
    const docsToggleBox = await page.locator('#learn-docs-toggle').boundingBox();
    const hasHorizontalOverflow = await page.evaluate<boolean>(
      'document.documentElement.scrollWidth > document.documentElement.clientWidth',
    );

    // Switch to Graph tab and click /implement-code to verify Focus Reflow + Pivot Inspector
    await page.getByRole('tab', { name: 'Graph' }).click();
    const graphNode = page.locator('.sg-node-g[data-sg-node="implement-code"]');
    await graphNode.waitFor({ state: 'visible' });
    await graphNode.click({ force: true });
    await page.locator('#sg-focus-banner:not(.hidden)').waitFor({ state: 'visible' });
    const focusBannerText = await page.locator('#sg-focus-banner').innerText();
    const pivotSections = await page.evaluate<Array<{ title: string; text: string }>>(
      `[...document.querySelectorAll('#sg-ins-body > div')].map((div) => ({
        title: div.querySelector('.sg-sec-title')?.textContent?.trim() ?? '',
        text: div.textContent?.trim() ?? '',
      }))`,
    );

    await page.close();

    // Assert
    expect(errors).toEqual([]);
    expect(hasHorizontalOverflow).toBe(false);
    expect(missingTagRect).not.toBeNull();
    expect(missingTagRect!.height).toBeLessThanOrEqual(20);
    expect(nextBtnBox).not.toBeNull();
    expect(nextBtnBox!.y + nextBtnBox!.height).toBeLessThanOrEqual(760);
    expect(docsToggleBox).not.toBeNull();
    expect(docsToggleBox!.y + docsToggleBox!.height).toBeLessThanOrEqual(760);
    expect(focusBannerText).toContain('implement-code');
    const nextStepsSection = pivotSections.find((s) => s.title === 'Next Steps');
    const detoursSection = pivotSections.find((s) => s.title === 'Detours');
    expect(nextStepsSection?.text).toContain('/code-review');
    expect(nextStepsSection?.text).not.toContain('/debug-failure');
    expect(detoursSection?.text).toContain('/debug-failure');
  }, 25000);
});
