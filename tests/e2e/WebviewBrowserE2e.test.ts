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
  it('Given a 6-step Learning Journey rendered in Chromium at narrow 740px width, when stepping through the workflow, opening +N Docs popover, checking flow pulses, and switching into Single-Skill Focus Graph, then layout stays inside viewport with zero console errors', async () => {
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
    const legacyTabCount = await page.locator('[data-ns-seg]').count();
    await page.getByRole('button', { name: /Ship a New Feature End-to-End/i }).click();

    // Open docs popover on Step 1 and verify total-docs label + disabled missing-doc pill + single-line tag (UX-07, BUG-11)
    const overflowTrigger = page.locator('[data-open-docs-popover]').first();
    const overflowLabel = await overflowTrigger.locator('text').textContent();
    await overflowTrigger.click();
    const missingPillDisabled = await page.locator('.md-doc-pill.missing').first().isDisabled();
    const missingTagRect = await page.locator('.md-doc-missing-tag').first().boundingBox();

    // Close popover via Escape and advance to Step 4
    await page.keyboard.press('Escape');
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: /^Next/i }).click();
    }

    // Verify continuous vertex flow animation pulses exist in workflow SVG
    const journeyPulseCount = await page.locator('#lw-pulses animateMotion').count();

    // Clicking active step card opens Active Step Peek Popover without exiting the workflow
    await page.locator('.lw-svg-node.is-active').first().click({ force: true });
    const activePopVisible = await page.locator('#canvas-popover').isVisible();
    const activePopHasSkillGraphBtn = await page
      .locator('#canvas-popover [data-open-skill-graph="implement-code"]')
      .count();
    await page.keyboard.press('Escape');

    // Enter detour on Step 4 and verify active detour hides itself from Alternative Paths (UX-05)
    await page.locator('[data-pick-detour="debug-failure"]').click();
    const altPathsVisibleOnDetour = await page.locator('.lw-fork-pills').count();
    await page.getByRole('button', { name: /Return to flow/i }).click();

    const stepperHasCount = await page.locator('.md-stepper-count').count();
    const nextBtnBox = await page.getByRole('button', { name: /^Next/i }).boundingBox();
    const docsToggleBox = await page.locator('#learn-docs-toggle').boundingBox();
    const hasHorizontalOverflow = await page.evaluate<boolean>(
      'document.documentElement.scrollWidth > document.documentElement.clientWidth',
    );

    // Return to Hub and open Single-Skill Focus Graph for /implement-code
    await page.locator('[data-back-tasks]').click();
    await page.locator('.ed-row[data-open-skill-graph="implement-code"]').click();
    await page.locator('[data-peek-focused="implement-code"]').waitFor({ state: 'visible' });
    const singleSkillPulseCount = await page.locator('#lw-pulses animateMotion').count();
    const coachText = await page.locator('.coach-pane').innerText();
    const hasIncomingWriteTests = await page
      .locator('#lw-nodes [data-open-skill-graph="write-tests"]')
      .count();
    const hasNextCodeReview = await page
      .locator('#lw-nodes [data-open-skill-graph="code-review"]')
      .count();
    const hasHelperStyleChecker = await page
      .locator('#lw-nodes [data-peek-helper="style-checker"]')
      .count();
    const hasInitialDetourDebugFailure = await page
      .locator('#lw-nodes [data-open-skill-graph="debug-failure"]')
      .count();

    // Clicking an item in Coach Alternative Paths reveals the detour branch on demand
    await page.locator('[data-pick-detour="debug-failure"]').click();
    const hasDetourAfterClick = await page
      .locator('#lw-nodes [data-open-skill-graph="debug-failure"]')
      .count();
    await page.getByRole('button', { name: /Return to flow/i }).click();

    await page.close();

    // Assert
    expect(errors).toEqual([]);
    expect(legacyTabCount).toBe(0);
    expect(hasHorizontalOverflow).toBe(false);
    expect(overflowLabel?.trim()).toBe('5 docs');
    expect(missingPillDisabled).toBe(true);
    expect(journeyPulseCount).toBeGreaterThanOrEqual(3);
    expect(activePopVisible).toBe(true);
    expect(activePopHasSkillGraphBtn).toBe(1);
    expect(altPathsVisibleOnDetour).toBe(0);
    expect(stepperHasCount).toBe(0);
    expect(missingTagRect).not.toBeNull();
    expect(missingTagRect!.height).toBeLessThanOrEqual(20);
    expect(nextBtnBox).not.toBeNull();
    expect(nextBtnBox!.y + nextBtnBox!.height).toBeLessThanOrEqual(760);
    expect(docsToggleBox).not.toBeNull();
    expect(docsToggleBox!.y + docsToggleBox!.height).toBeLessThanOrEqual(760);
    expect(singleSkillPulseCount).toBeGreaterThanOrEqual(2);
    expect(coachText).toContain('/implement-code');
    expect(hasIncomingWriteTests).toBe(0);
    expect(hasNextCodeReview).toBe(1);
    expect(hasHelperStyleChecker).toBe(1);
    expect(hasInitialDetourDebugFailure).toBe(0);
    expect(hasDetourAfterClick).toBe(1);
  }, 25000);

  it('Given a unified Learn Namespace Guide in Chromium, when filtering Hub skills, opening Single-Skill Focus Graph, pivoting neighbors, and exercising Focus/Fit camera, zoom HUD, Docs On/Off, Helper popover, and themes, then all interactions succeed with zero errors', async () => {
    // Arrange
    expect(browser).not.toBeNull();
    const page = await browser!.newPage({ viewport: { width: 1200, height: 860 } });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Act — Hub invocation filtering + search
    await page.setContent(buildTestNamespaceHtml(), { waitUntil: 'load' });
    await page.locator('[data-hub-inv="internal"]').click();
    const internalRowCount = await page.locator('.ed-row').count();
    await page.locator('[data-hub-inv="all"]').click();

    // Open Single-Skill Focus Graph from Hub row, pivot to neighbor, and verify Coach breadcrumb + Inspect message
    await page.locator('.ed-row[data-open-skill-graph="implement-code"]').click();
    await page.locator('#lw-nodes [data-open-skill-graph="code-review"]').click({ force: true });
    const pivotedHeading = await page.locator('.lw-skill-cmd').textContent();
    await page.locator('.md-inspect-head-btn').click();
    const postedInspect = await page.evaluate<Array<{ type: string; skillName?: string }>>(
      'globalThis.__postedMessages',
    );

    // Return to Hub and start Guided Workflow to exercise Focus/Fit camera + zoom + Docs On/Off + Helper popover
    await page.locator('[data-back-tasks]').click();
    await page.getByRole('button', { name: /Ship a New Feature End-to-End/i }).click();

    await page.locator('[data-learn-cam-mode="focus"]').click();
    const hasFocusClass = await page.locator('#learn-canvas-wrap.md-focus-mode').count();
    await page.locator('[data-learn-zoom="in"]').click();
    await page.locator('[data-learn-zoom="out"]').click();
    await page.locator('[data-learn-cam-mode="fit"]').click();

    // Toggle Docs Off then back On
    await page.locator('#learn-docs-toggle').click();
    const docsOffPressed = await page.locator('#learn-docs-toggle').getAttribute('aria-pressed');
    await page.locator('#learn-docs-toggle').click();
    const docsOnPressed = await page.locator('#learn-docs-toggle').getAttribute('aria-pressed');

    // Advance to Step 4 and open Runtime Helper peek popover, then dismiss with Esc
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: /^Next/i }).click();
    }
    await page.locator('[data-peek-helper="style-checker"]').click({ force: true });
    const helperPopoverText = await page.locator('#helper-popover').innerText();
    await page.keyboard.press('Escape');
    const helperHiddenAfterEsc = await page.locator('#helper-popover').isHidden();

    // Exercise Light and High-Contrast theme body classes
    for (const themeClass of ['vscode-light', 'vscode-high-contrast', 'vscode-dark']) {
      await page.evaluate(`document.body.className = 'ns-guide-body ${themeClass}'`);
    }

    await page.close();

    // Assert
    expect(errors).toEqual([]);
    expect(internalRowCount).toBe(1);
    expect(pivotedHeading?.trim()).toBe('/code-review');
    expect(postedInspect).toContainEqual(
      expect.objectContaining({ type: 'openSkillInspector', skillName: 'code-review' }),
    );
    expect(hasFocusClass).toBe(1);
    expect(docsOffPressed).toBe('false');
    expect(docsOnPressed).toBe('true');
    expect(helperPopoverText).toContain('/style-checker');
    expect(helperHiddenAfterEsc).toBe(true);
  }, 25000);

  it('Given a unified Learn Namespace Guide in Chromium, when toggling a Hub skill dot, receiving live skillsStatusUpdated postMessages, and pivoting via Coach Used By links, then DOM state updates in place without resetting user search or camera', async () => {
    // Arrange
    expect(browser).not.toBeNull();
    const page = await browser!.newPage({ viewport: { width: 1200, height: 860 } });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Act — search in Hub, click inline status dot, then dispatch live skillsStatusUpdated postMessage
    await page.setContent(buildTestNamespaceHtml(), { waitUntil: 'load' });
    const searchInput = page.locator('#learn-hub-search');
    await searchInput.fill('implement', { timeout: 3000 });
    const dotBtn = page.locator('.ed-row[data-skill-name="implement-code"] .ed-dot-btn');
    await dotBtn.click({ timeout: 3000 });

    const postedAfterDot = await page.evaluate<Array<{ type: string; skillName?: string }>>(
      'globalThis.__postedMessages',
    );

    await page.evaluate(
      `globalThis.dispatchEvent(new MessageEvent('message', { data: { type: 'skillsStatusUpdated', enabledCount: 5, totalCount: 6, skills: [{ name: 'implement-code', status: 'disabled' }] } }))`,
    );

    const searchStillPreserved = await searchInput.inputValue({ timeout: 3000 });
    const rowDisabledAfterMsg = await page
      .locator('.ed-row[data-skill-name="implement-code"]')
      .evaluate((el) =>
        (el as { classList: { contains(c: string): boolean } }).classList.contains('is-disabled'),
      );

    // Clear search, open Single-Skill Focus Graph for style-checker (a helper invoked by implement-code),
    // then pivot upstream via Coach Used By link to implement-code
    await searchInput.fill('', { timeout: 3000 });
    await page.locator('.ed-row[data-open-skill-graph="style-checker"]').click({ timeout: 3000 });
    const usedByLink = page
      .locator('.lw-fork-pill[data-open-skill-graph="implement-code"]')
      .first();
    const usedByCount = await usedByLink.count();
    await usedByLink.click({ timeout: 3000 });
    const pivotedToCallerHeading = await page
      .locator('.lw-skill-cmd')
      .textContent({ timeout: 3000 });

    await page.close();

    // Assert
    expect(errors).toEqual([]);
    expect(postedAfterDot).toContainEqual(
      expect.objectContaining({ type: 'toggleSkill', skillName: 'implement-code' }),
    );
    expect(searchStillPreserved).toBe('implement');
    expect(rowDisabledAfterMsg).toBe(true);
    expect(usedByCount).toBe(1);
    expect(pivotedToCallerHeading?.trim()).toBe('/implement-code');
  }, 25000);
});
