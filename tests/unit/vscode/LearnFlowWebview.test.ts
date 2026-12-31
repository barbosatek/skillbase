import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import type {
  NamespaceGraphResult,
  NamespaceSkillGraph,
  Skill,
  SkillGraphJourney,
} from '@skillbase/core';
import {
  buildLearnFlowPayload,
  computeProgressiveConstellationLayout,
  LEARN_FLOW_STYLES,
  LEARN_LAYOUT_METRICS,
  renderLearnFlowScript,
  renderLearnFlowSection,
  renderNamespaceGuideHtml,
  resolveDefaultNamespaceSegment,
  type ProgressiveLayoutBox,
} from '@skillbase/vscode';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  const name = overrides.name ?? 'grill-me';
  return {
    name,
    description: `Description for ${name}`,
    status: 'enabled',
    scopeId: 'workspace:agent-skills:/repo',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    namespace: 'mattpocock/skills',
    namespaceSource: 'lockfile',
    userInvocable: true,
    disableModelInvocation: true,
    invocationMode: 'user-only',
    sets: [],
    activePath: `/repo/.agents/skills/${name}`,
    disabledPath: `/repo/.agents/skills-disabled/${name}`,
    skillFilePath: `/repo/.agents/skills/${name}/SKILL.md`,
    isSymlink: false,
    shadowedBy: null,
    contentHash: `hash-${name}`,
    explanation: {
      summary: `Summary for ${name}.`,
      whenToUse: [`When you need ${name}.`],
      howItWorks: [`Runs ${name} step 1.`, `Runs ${name} step 2.`],
      docsRead: [{ path: 'GLOSSARY.md', purpose: `Reads domain terms for ${name}.` }],
      docsWritten: [],
      taskGroup: 'Planning',
      platformLimits: [],
      differences: [],
      examples: [`/${name} example argument`],
      contentHash: `hash-${name}`,
      updatedAt: '2026-12-30T00:00:00.000Z',
    },
    explanationStatus: 'fresh',
    ...overrides,
  };
}

function makeSixStepJourney(): SkillGraphJourney {
  return {
    id: 'feature-delivery',
    title: 'Idea -> PR Delivery',
    category: 'Build & Ship',
    userPrompt: 'Build a new billing flow from scratch with full test coverage.',
    tagline: 'Clarify requirements, slice vertically, implement with TDD, and ship.',
    steps: [
      {
        node: 'grill-me',
        invokes: [],
        note: 'Resolve product and architecture branches before writing code.',
        prompt: '/grill-me billing checkout flow',
      },
      {
        node: 'write-a-prd',
        invokes: ['domain-modeling'],
        note: 'Capture the resolved decisions in a crisp PRD.',
        prompt: '/write-a-prd billing checkout',
      },
      {
        node: 'prd-to-issues',
        invokes: ['codebase-design', 'writing-for-agents'],
        note: 'Slice the PRD into thin vertical issues.',
        prompt: '/prd-to-issues docs/prd.md',
      },
      {
        node: 'implement-issue',
        invokes: ['tdd', 'code-review', 'diagnosing-bugs'],
        note: 'Deliver one vertical slice with red-green-refactor.',
        prompt: '/implement-issue #42',
      },
      {
        node: 'verify-ship',
        invokes: ['tdd'],
        note: 'Run full test suite and quality gates.',
        prompt: '/verify-ship',
      },
      {
        node: 'open-pr',
        invokes: [],
        note: 'Open a clean pull request with test evidence.',
        prompt: '/open-pr billing checkout',
      },
    ],
  };
}

function makeGraph(overrides: Partial<NamespaceSkillGraph> = {}): NamespaceSkillGraph {
  return {
    namespace: 'mattpocock/skills',
    authorDisplayName: 'Matt Pocock',
    mentalModel: {
      headline: 'One spine backed by composable helpers',
      summary: 'Move ideas from discovery to merged pull requests.',
      routerSkill: 'grill-me',
      setupSkill: null,
      principles: ['Clarify before coding.'],
    },
    layers: [
      { id: 'spine', label: 'Delivery Spine', band: 'spine', color: '#4ec9b0' },
      { id: 'helpers', label: 'Helpers', band: 'bottom', color: '#e5c07b' },
    ],
    nodes: [
      { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery interview' },
      { id: 'write-a-prd', layer: 'spine', order: 1, role: 'Spec writer' },
      { id: 'prd-to-issues', layer: 'spine', order: 2, role: 'Vertical slicer' },
      { id: 'implement-issue', layer: 'spine', order: 3, role: 'Slice implementer' },
      { id: 'verify-ship', layer: 'spine', order: 4, role: 'Release verifier' },
      { id: 'open-pr', layer: 'spine', order: 5, role: 'PR publisher' },
      { id: 'domain-modeling', layer: 'helpers', order: 0, role: 'Domain vocabulary' },
      { id: 'codebase-design', layer: 'helpers', order: 1, role: 'Deep modules' },
      { id: 'writing-for-agents', layer: 'helpers', order: 2, role: 'Agent docs' },
      { id: 'tdd', layer: 'helpers', order: 3, role: 'Red-green loop' },
      { id: 'code-review', layer: 'helpers', order: 4, role: 'Review gate' },
      { id: 'diagnosing-bugs', layer: 'helpers', order: 5, role: 'Root-cause triage' },
      { id: 'prototype', layer: 'helpers', order: 6, role: 'Throwaway spike' },
    ],
    edges: [
      {
        from: 'grill-me',
        to: 'write-a-prd',
        kind: 'flows-into',
        label: 'decisions -> PRD',
        evidence: 'Feeds decisions into PRD.',
      },
      {
        from: 'write-a-prd',
        to: 'domain-modeling',
        kind: 'invokes',
        label: 'sharpens glossary',
        evidence: 'Aligns domain vocabulary.',
      },
      {
        from: 'implement-issue',
        to: 'prototype',
        kind: 'detour',
        label: 'detour to spike unknown UI',
        evidence: 'Spike when layout is uncertain.',
      },
    ],
    journeys: [makeSixStepJourney()],
    sourceHash: 'hash-ns',
    updatedAt: '2026-12-30T00:00:00.000Z',
    ...overrides,
  };
}

function makeGraphResult(overrides: Partial<NamespaceGraphResult> = {}): NamespaceGraphResult {
  const skills = [
    makeSkill({ name: 'grill-me' }),
    makeSkill({ name: 'write-a-prd' }),
    makeSkill({ name: 'prd-to-issues' }),
    makeSkill({ name: 'implement-issue' }),
    makeSkill({ name: 'verify-ship' }),
    makeSkill({ name: 'open-pr' }),
    makeSkill({ name: 'tdd', invocationMode: 'both', disableModelInvocation: false }),
    makeSkill({ name: 'prototype' }),
  ];
  return {
    namespace: 'mattpocock/skills',
    status: 'fresh',
    sourceHash: 'hash-ns',
    graphsPath: '/repo/.agents/skillbase-graphs.json',
    graph: makeGraph(),
    skills,
    ...overrides,
  };
}

function boxesOverlap(a: ProgressiveLayoutBox, b: ProgressiveLayoutBox, minGap = 0): boolean {
  const aLeft = a.cx - a.w / 2;
  const aRight = a.cx + a.w / 2;
  const aTop = a.cy - a.h / 2;
  const aBottom = a.cy + a.h / 2;
  const bLeft = b.cx - b.w / 2;
  const bRight = b.cx + b.w / 2;
  const bTop = b.cy - b.h / 2;
  const bBottom = b.cy + b.h / 2;
  return (
    aLeft < bRight + minGap &&
    aRight + minGap > bLeft &&
    aTop < bBottom + minGap &&
    aBottom + minGap > bTop
  );
}

describe('Namespace Guide Shell & Progressive Learn View', () => {
  it('resolveDefaultNamespaceSegment_WithJourneysGraphOrMissing_RoutesLearnThenGraphThenSkills', () => {
    // Arrange
    const withJourneys = makeGraphResult();
    const graphWithoutJourneys = makeGraphResult({
      graph: makeGraph({ journeys: [] }),
    });
    const withoutGraph = makeGraphResult({ graph: null, status: 'missing' });

    // Act & Assert
    expect(resolveDefaultNamespaceSegment(withJourneys)).toBe('learn');
    expect(resolveDefaultNamespaceSegment(graphWithoutJourneys)).toBe('graph');
    expect(resolveDefaultNamespaceSegment(withoutGraph)).toBe('skills');
    expect(resolveDefaultNamespaceSegment(undefined)).toBe('skills');
  });

  it('buildLearnFlowPayload_WorkspaceAndGlobalDuplicates_PrefersWorkspaceAndPreservesOptionalFields', () => {
    // Arrange
    const globalGrill = makeSkill({
      name: 'grill-me',
      scopeId: 'global:agent-skills:/home/dev',
      scopeKind: 'global',
      status: 'disabled',
    });
    const workspaceGrill = makeSkill({
      name: 'grill-me',
      scopeId: 'workspace:agent-skills:/repo',
      scopeKind: 'workspace',
      status: 'enabled',
    });
    const result = makeGraphResult({ skills: [globalGrill, workspaceGrill] });
    const missing = makeGraphResult({ graph: null });

    // Act
    const payload = buildLearnFlowPayload(result);
    const missingPayload = buildLearnFlowPayload(missing);

    // Assert
    expect(missingPayload).toBeNull();
    expect(payload).not.toBeNull();
    expect(payload?.authorDisplayName).toBe('Matt Pocock');
    expect(payload?.skills['grill-me']?.scopeId).toBe('workspace:agent-skills:/repo');
    expect(payload?.skills['grill-me']?.status).toBe('enabled');
    expect(payload?.journeys[0]?.category).toBe('Build & Ship');
    expect(payload?.journeys[0]?.userPrompt).toContain('billing flow');
    expect(payload?.journeys[0]?.steps[0]?.prompt).toBe('/grill-me billing checkout flow');
  });

  it('computeProgressiveConstellationLayout_SingleRowAndTwoTierSCurve_GuaranteesZeroBoundingBoxOverlaps', () => {
    // Arrange
    const fullJourney = makeSixStepJourney();

    // Act & Assert: verify 1..6 step journeys across all revealed states, helpers, and detours
    for (let stepCount = 1; stepCount <= 6; stepCount++) {
      const journey: SkillGraphJourney = {
        ...fullJourney,
        steps: fullJourney.steps.slice(0, stepCount),
      };

      for (let maxRevealed = 0; maxRevealed < stepCount; maxRevealed++) {
        for (let stepIndex = 0; stepIndex <= maxRevealed; stepIndex++) {
          const baseLayout = computeProgressiveConstellationLayout(journey, {
            stepIndex,
            maxRevealed,
            activeDetour: null,
          });

          expect(baseLayout.useTiers).toBe(stepCount >= 5);
          expect(baseLayout.mainNodes).toHaveLength(maxRevealed + 1);
          expect(baseLayout.mainNodes[stepIndex]?.status).toBe('active');

          const boxesBase: ProgressiveLayoutBox[] = [
            ...baseLayout.mainNodes,
            ...baseLayout.helperNodes,
          ];
          for (let i = 0; i < boxesBase.length; i++) {
            for (let j = i + 1; j < boxesBase.length; j++) {
              expect(
                boxesOverlap(boxesBase[i]!, boxesBase[j]!, 10),
                `Overlap for steps=${stepCount} maxRevealed=${maxRevealed} stepIndex=${stepIndex} between box ${i} and ${j}`,
              ).toBe(false);
            }
          }

          // Also verify active detour placement (including right-flank Step 4!)
          const detourLayout = computeProgressiveConstellationLayout(journey, {
            stepIndex,
            maxRevealed,
            activeDetour: {
              target: 'prototype',
              label: 'detour to spike unknown UI',
              kind: 'detour',
            },
          });

          expect(detourLayout.helperNodes).toHaveLength(0);
          expect(detourLayout.detourNode).not.toBeNull();

          const boxesDetour: ProgressiveLayoutBox[] = [
            ...detourLayout.mainNodes,
            detourLayout.detourNode!,
          ];
          for (let i = 0; i < boxesDetour.length; i++) {
            for (let j = i + 1; j < boxesDetour.length; j++) {
              expect(
                boxesOverlap(boxesDetour[i]!, boxesDetour[j]!, 10),
                `Detour overlap for steps=${stepCount} maxRevealed=${maxRevealed} stepIndex=${stepIndex} between box ${i} and ${j}`,
              ).toBe(false);
            }
          }
        }
      }
    }
  });

  it('computeProgressiveConstellationLayout_RightFlankStep4Detour_ShiftsInwardAwayFromTurnaroundArc', () => {
    // Arrange
    const journey = makeSixStepJourney();

    // Act: Step 4 is 0-indexed stepIndex=3 (row=1, col=2, dir=-1 — right flank of S-curve)
    const layout = computeProgressiveConstellationLayout(journey, {
      stepIndex: 3,
      maxRevealed: 5,
      activeDetour: {
        target: 'prototype',
        label: 'detour to spike unknown UI',
        kind: 'detour',
      },
    });
    const step4 = layout.mainNodes[3]!;
    const detour = layout.detourNode!;

    // Assert
    expect(layout.useTiers).toBe(true);
    expect(step4.row).toBe(1);
    expect(step4.col).toBe(2);
    expect(step4.dir).toBe(-1);
    expect(detour.cx).toBe(step4.cx + LEARN_LAYOUT_METRICS.DETOUR_DX_LEFT);
    expect(detour.cy).toBe(step4.cy + LEARN_LAYOUT_METRICS.DETOUR_DY);
    // Detour right edge must stay inside main step right edge so turnaround arc is unobstructed
    expect(detour.cx + detour.w / 2).toBeLessThan(step4.cx + step4.w / 2);
  });

  it('computeProgressiveConstellationLayout_EmptyJourneyOrOutOfRangeStep_HandlesSafely', () => {
    // Arrange
    const emptyJourney: SkillGraphJourney = {
      id: 'empty',
      title: 'Empty',
      category: 'General',
      userPrompt: 'Empty journey test.',
      tagline: 'Empty test journey.',
      steps: [],
    };
    const singleJourney: SkillGraphJourney = {
      id: 'one',
      title: 'One',
      category: 'General',
      userPrompt: 'Single-step journey test.',
      tagline: 'One step test.',
      steps: [
        {
          node: 'grill-me',
          invokes: ['tdd'],
          note: 'Start here.',
          prompt: '/grill-me start here',
        },
      ],
    };

    // Act
    const emptyLayout = computeProgressiveConstellationLayout(emptyJourney, {
      stepIndex: 0,
      maxRevealed: 0,
    });
    const clampedLayout = computeProgressiveConstellationLayout(singleJourney, {
      stepIndex: 9,
      maxRevealed: -2,
    });

    // Assert
    expect(emptyLayout.mainNodes).toHaveLength(0);
    expect(emptyLayout.bounds).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
    expect(clampedLayout.mainNodes).toHaveLength(1);
    expect(clampedLayout.mainNodes[0]?.status).toBe('active');
    expect(clampedLayout.helperNodes).toHaveLength(1);
  });

  it('renderNamespaceGuideHtml_UnifiedShellAndLearnView_EnforcesCspTokensPersistenceAndNoCopyBox', () => {
    // Arrange
    const graphResult = makeGraphResult();
    const skillWithInjection = makeSkill({
      name: 'grill-me',
      explanation: {
        ...makeSkill().explanation!,
        summary: 'Safe summary </script><script>alert(1)</script>',
      },
    });
    const resultWithInjection: NamespaceGraphResult = {
      ...graphResult,
      skills: [skillWithInjection, ...graphResult.skills.slice(1)],
    };

    // Act
    const html = renderNamespaceGuideHtml({
      guideResult: {
        namespace: 'mattpocock/skills',
        guide: null,
        skills: resultWithInjection.skills,
      },
      graphResult: resultWithInjection,
      allSkills: resultWithInjection.skills,
      invocationFilter: 'all',
      nonce: 'strict-nonce-42',
    });

    // Assert: Flat single-bar shell with [ Learn | Graph | Skills ]
    expect(html).toContain('class="ns-header"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('data-ns-seg="learn"');
    expect(html).toContain('data-ns-seg="graph"');
    expect(html).toContain('data-ns-seg="skills"');
    expect(html).toContain(
      'class="seg-btn active" role="tab" aria-selected="true" data-ns-seg="learn"',
    );
    expect(html).toContain('@container (max-width: 640px)');
    expect(html).toContain('@media (max-width: 760px)');

    // Assert: VS Code theme token bindings across Light / Dark / High Contrast
    expect(LEARN_FLOW_STYLES).toContain('--vscode-editor-background');
    expect(LEARN_FLOW_STYLES).toContain('--vscode-sideBar-background');
    expect(LEARN_FLOW_STYLES).toContain('--vscode-editorWidget-background');
    expect(LEARN_FLOW_STYLES).toContain('--vscode-editor-foreground');
    expect(LEARN_FLOW_STYLES).toContain('--vscode-descriptionForeground');
    expect(LEARN_FLOW_STYLES).toContain('--vscode-widget-border');
    expect(LEARN_FLOW_STYLES).toContain('--vscode-focusBorder');
    expect(LEARN_FLOW_STYLES).toContain('body.vscode-light');
    expect(LEARN_FLOW_STYLES).toContain('body.vscode-dark');
    expect(LEARN_FLOW_STYLES).toContain('body.vscode-high-contrast');

    // Assert: Task Picker initial content and arrow formatting
    expect(html).toContain('Build &amp; Ship');
    expect(html).toContain('Idea → PR Delivery');
    expect(html).toContain('Build a new billing flow from scratch with full test coverage.');
    expect(html).toContain('Start flow →');
    expect(html).toContain('/grill-me');

    // Assert: Strict CSP, zero external CDNs, zero inline on* event handlers, escaped scripts
    expect(html).toContain(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-strict-nonce-42';",
    );
    expect(html).not.toMatch(/https?:\/\/[^\s"'<>]*cdn/i);
    const htmlWithoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    expect(htmlWithoutScripts).not.toMatch(/<[^>]*\son[a-z]+\s*=/i);
    expect(html).not.toMatch(
      /\bon(?:click|change|input|load|error|keydown|keyup|mouseover|submit)\s*=/i,
    );
    expect(html).not.toContain('</script><script>alert(1)');

    // Assert: Learn script has persistence, Replay, popover-first helper peek, detour return, and NO Copy button in Learn coach
    const learnScriptHtml = renderLearnFlowScript(resultWithInjection, 'strict-nonce-42');
    expect(learnScriptHtml).toContain('vscodeApi.getState');
    expect(learnScriptHtml).toContain('vscodeApi.setState');
    expect(learnScriptHtml).toContain('Replay ↺');
    expect(learnScriptHtml).toContain('← Return to flow');
    expect(learnScriptHtml).toContain('Open in Skill Inspector ↗');
    expect(learnScriptHtml).toContain('data-peek-helper');
    expect(learnScriptHtml).toContain('lw-example-box');
    expect(learnScriptHtml).not.toContain('Copy Command');
    expect(learnScriptHtml).not.toContain('data-copy=');

    // Assert: Every emitted <script> block compiles cleanly with vm.Script
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBeGreaterThanOrEqual(3);
    for (const scriptMatch of scripts) {
      expect(() => new vm.Script(scriptMatch[1]!)).not.toThrow();
    }
  });

  it('renderLearnFlowSection_V10JourneyWithoutOptionalFieldsAndMissingGraph_UsesCleanFallbacksAndSetupBanner', () => {
    // Arrange
    const v10Graph = makeGraph({
      mentalModel: {
        headline: 'Simple workflow',
        summary: 'Two steps.',
        routerSkill: null,
        setupSkill: null,
        principles: [],
      },
      journeys: [
        {
          id: 'minimal',
          title: 'Plan -> Build',
          category: 'Workflow',
          userPrompt: 'Plan and build a small change.',
          tagline: 'Plan first, then build.',
          steps: [
            {
              node: 'grill-me',
              invokes: [],
              note: 'Start planning.',
              prompt: '/grill-me plan the change',
            },
          ],
        },
      ],
    });
    const v10Result = makeGraphResult({ graph: v10Graph });
    const missingResult = makeGraphResult({ graph: null, status: 'missing' });

    // Act
    const v10Section = renderLearnFlowSection(v10Result);
    const missingHtml = renderNamespaceGuideHtml({
      guideResult: {
        namespace: 'mattpocock/skills',
        guide: null,
        skills: missingResult.skills,
      },
      graphResult: missingResult,
      allSkills: missingResult.skills,
      invocationFilter: 'all',
      nonce: 'n-fallback',
    });

    // Assert: v1.0 fallback text
    expect(v10Section).toContain('>Workflow<');
    expect(v10Section).toContain('Plan → Build');
    expect(v10Section).toContain('1 step');
    expect(v10Section).not.toContain('tp-router-note');

    // Assert: missing graph defaults to Skills with copyable /skillbase-setup banner
    expect(missingHtml).toContain(
      'class="seg-btn active" role="tab" aria-selected="true" data-ns-seg="skills"',
    );
    expect(missingHtml).toContain('/skillbase-setup mattpocock/skills');
    expect(missingHtml).toContain('data-copy="/skillbase-setup mattpocock/skills"');
    expect(renderLearnFlowScript(missingResult, 'n-none')).toBe('');
  });

  it('renderNamespaceGuideHtml_GraphWithZeroJourneysAndStaleGraph_DefaultsToGraphAndShowsSetupBanners', () => {
    // Arrange
    const zeroJourneyResult = makeGraphResult({
      graph: makeGraph({ journeys: [] }),
    });
    const staleResult = makeGraphResult({ status: 'stale' });

    // Act
    const zeroJourneyHtml = renderNamespaceGuideHtml({
      guideResult: {
        namespace: 'mattpocock/skills',
        guide: {
          authorDisplayName: 'Matt Pocock',
          aliases: ['mattpocock'],
          suggestedWorkflow: ['1. Run /grill-me then /write-a-prd'],
          updatedAt: '2026-12-30T00:00:00.000Z',
        },
        skills: zeroJourneyResult.skills,
      },
      graphResult: zeroJourneyResult,
      allSkills: zeroJourneyResult.skills,
      invocationFilter: 'user-only',
      nonce: 'n-zero',
    });
    const staleLearnSection = renderLearnFlowSection(staleResult);

    // Assert
    expect(zeroJourneyHtml).toContain(
      'class="seg-btn active" role="tab" aria-selected="true" data-ns-seg="graph"',
    );
    expect(zeroJourneyHtml).toContain('Filter: user-only');
    expect(zeroJourneyHtml).toContain('Switch to the <strong>Graph</strong> segment');
    expect(renderLearnFlowScript(zeroJourneyResult, 'n-zero')).toBe('');
    expect(staleLearnSection).toContain('Stale skill graph');
    expect(staleLearnSection).toContain('/skillbase-setup mattpocock/skills');
  });

  it('computeProgressiveConstellationLayout_SevenStepThreeTierJourney_MaintainsZeroOverlaps', () => {
    // Arrange
    const six = makeSixStepJourney();
    const sevenStepJourney: SkillGraphJourney = {
      ...six,
      steps: [
        ...six.steps,
        {
          node: 'release-notes',
          invokes: ['writing-for-agents', 'tdd'],
          note: 'Publish release notes after merge.',
          prompt: '/release-notes draft release summary',
        },
      ],
    };

    // Act
    const layout = computeProgressiveConstellationLayout(sevenStepJourney, {
      stepIndex: 6,
      maxRevealed: 6,
      activeDetour: null,
    });
    const boxes: ProgressiveLayoutBox[] = [...layout.mainNodes, ...layout.helperNodes];

    // Assert
    expect(layout.useTiers).toBe(true);
    expect(layout.mainNodes).toHaveLength(7);
    expect(layout.mainNodes[6]?.row).toBe(2);
    expect(layout.mainNodes[6]?.dir).toBe(1);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(boxesOverlap(boxes[i]!, boxes[j]!, 10)).toBe(false);
      }
    }
  });

  it('renderLearnFlowScript_ClickRevealedStepCardAfterBackgroundPan_ActivatesImmediatelyWhileStillSuppressingDragClick', () => {
    // Arrange
    const harness = runLearnScriptInHarness(makeGraphResult(), {
      namespace: 'mattpocock/skills',
      segment: 'learn',
      journeyId: 'feature-delivery',
      stepIndex: 1,
      maxRevealed: 1,
      activeDetour: null,
      activeHelper: null,
      detailsOpen: false,
    });

    const wrap = harness.getById('learn-canvas-wrap')!;
    const step0Node = harness.querySelector('[data-jump-step="0"]')!;
    expect(step0Node).not.toBeNull();
    expect(harness.getPersistedState().stepIndex).toBe(1);

    // Act 1: Pan background (mousedown -> mousemove 40px -> mouseup) then fire an accidental drag-end click without new mousedown
    wrap.dispatch('mousedown', { target: wrap, clientX: 100, clientY: 100 });
    harness.dispatchGlobal('mousemove', { clientX: 140, clientY: 100 });
    harness.dispatchGlobal('mouseup', {});
    harness.getById('learn-root')!.dispatch('click', { target: step0Node });

    // Assert 1: Accidental click from the completed drag is suppressed
    expect(harness.getPersistedState().stepIndex).toBe(1);

    // Act 2: Pan background again (mousedown -> mousemove 40px -> mouseup), then deliberately click revealed step 0 card (mousedown on node -> mouseup -> click on node)
    wrap.dispatch('mousedown', { target: wrap, clientX: 100, clientY: 100 });
    harness.dispatchGlobal('mousemove', { clientX: 140, clientY: 100 });
    harness.dispatchGlobal('mouseup', {});
    wrap.dispatch('mousedown', { target: step0Node, clientX: 140, clientY: 100 });
    harness.dispatchGlobal('mouseup', {});
    harness.getById('learn-root')!.dispatch('click', { target: step0Node });

    // Assert 2: Step 0 card click activates immediately without being swallowed
    expect(harness.getPersistedState().stepIndex).toBe(0);
  });

  it('renderLearnFlowScript_RestoreSavedState_DropsStaleOrIncompatibleDetourAndHelperWhilePreservingValidOnes', () => {
    // Arrange
    const graphResult = makeGraphResult();

    // Act 1: Saved state references removed/non-existent detour target and removed helper
    const staleRemoved = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: { target: 'deleted-skill', label: 'old detour', kind: 'detour' },
      activeHelper: 'deleted-helper',
      detailsOpen: false,
    });

    // Act 2: Saved state references existing graph nodes that do NOT match step 3's detour edges or invokes list
    const incompatibleExisting = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: { target: 'grill-me', label: 'not a detour from step 3', kind: 'detour' },
      activeHelper: 'domain-modeling',
      detailsOpen: false,
    });

    // Act 3: Valid detour on step 3 (implement-issue -> prototype)
    const validDetour = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: {
        target: 'prototype',
        label: 'detour to spike unknown UI',
        kind: 'detour',
      },
      activeHelper: null,
      detailsOpen: false,
    });

    // Act 4: Valid helper on step 3 (implement-issue invokes tdd)
    const validHelper = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: null,
      activeHelper: 'tdd',
      detailsOpen: false,
    });

    // Assert
    expect(staleRemoved.getPersistedState().activeDetour).toBeNull();
    expect(staleRemoved.getPersistedState().activeHelper).toBeNull();
    expect(staleRemoved.getById('learn-root')!.innerHTML).not.toContain('lw-detour-banner');
    expect(staleRemoved.getById('helper-popover')!.hasAttribute('hidden')).toBe(true);

    expect(incompatibleExisting.getPersistedState().activeDetour).toBeNull();
    expect(incompatibleExisting.getPersistedState().activeHelper).toBeNull();
    expect(incompatibleExisting.getById('learn-root')!.innerHTML).not.toContain('lw-detour-banner');
    expect(incompatibleExisting.getById('helper-popover')!.hasAttribute('hidden')).toBe(true);

    expect(validDetour.getPersistedState().activeDetour).toMatchObject({
      target: 'prototype',
      kind: 'detour',
    });
    expect(validDetour.getById('learn-root')!.innerHTML).toContain('lw-detour-banner');

    expect(validHelper.getPersistedState().activeHelper).toBe('tdd');
    expect(validHelper.getById('helper-popover')!.hasAttribute('hidden')).toBe(false);
    expect(validHelper.getById('helper-popover')!.innerHTML).toContain('/tdd');
  });

  it('renderLearnFlowScript_ToggleDetailsAccordion_UpdatesDomAndPersistsInPlaceWithoutRebuildingSvgOrResettingCamera', () => {
    // Arrange
    const harness = runLearnScriptInHarness(makeGraphResult(), {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 0,
      maxRevealed: 0,
      activeDetour: null,
      activeHelper: null,
      detailsOpen: false,
    });

    const svgBefore = harness.getById('learn-svg')!;
    const vpBefore = harness.getById('learn-vp')!;
    const wrap = harness.getById('learn-canvas-wrap')!;

    // Apply manual pan + zoom to move camera away from auto-fit default
    wrap.dispatch('wheel', {
      deltaY: -120,
      clientX: 300,
      clientY: 200,
      preventDefault: () => {},
    });
    wrap.dispatch('mousedown', { target: wrap, clientX: 200, clientY: 200 });
    harness.dispatchGlobal('mousemove', { clientX: 280, clientY: 250 });
    harness.dispatchGlobal('mouseup', {});
    const manualTransform = vpBefore.getAttribute('transform');
    expect(manualTransform).toBeTruthy();

    const detailsCard = harness.querySelector('.lw-details-card')!;
    const detailsToggle = harness.querySelector('[data-toggle-details]')!;
    const detailsContent = harness.querySelector('.lw-details-content')!;
    expect(detailsCard.classList.contains('is-open')).toBe(false);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('false');
    expect(detailsContent.hasAttribute('hidden')).toBe(true);

    // Act 1: Open details accordion
    harness.getById('learn-root')!.dispatch('click', { target: detailsToggle });

    // Assert 1: Accordion opens in place, state persisted, SVG element and camera transform preserved
    expect(detailsCard.classList.contains('is-open')).toBe(true);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('true');
    expect(detailsContent.hasAttribute('hidden')).toBe(false);
    expect(harness.getPersistedState().detailsOpen).toBe(true);
    expect(harness.getById('learn-svg')).toBe(svgBefore);
    expect(harness.getById('learn-vp')).toBe(vpBefore);
    expect(harness.getById('learn-vp')!.getAttribute('transform')).toBe(manualTransform);

    // Act 2: Close details accordion
    harness.getById('learn-root')!.dispatch('click', { target: detailsToggle });

    // Assert 2: Accordion closes in place without touching SVG or camera
    expect(detailsCard.classList.contains('is-open')).toBe(false);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('false');
    expect(detailsContent.hasAttribute('hidden')).toBe(true);
    expect(harness.getPersistedState().detailsOpen).toBe(false);
    expect(harness.getById('learn-svg')).toBe(svgBefore);
    expect(harness.getById('learn-vp')!.getAttribute('transform')).toBe(manualTransform);
  });
});

interface LearnDomElement {
  readonly tagName: string;
  readonly id: string;
  readonly classList: {
    add(...tokens: string[]): void;
    remove(...tokens: string[]): void;
    toggle(token: string, force?: boolean): boolean;
    contains(token: string): boolean;
  };
  innerHTML: string;
  textContent: string;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  hasAttribute(name: string): boolean;
  dispatch(type: string, event: Record<string, unknown>): void;
}

function runLearnScriptInHarness(
  graphResult: NamespaceGraphResult,
  initialSavedState: Record<string, unknown>,
) {
  const scriptHtml = renderLearnFlowScript(graphResult, 'nonce-learn-harness');
  const scriptSource = scriptHtml.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1]!;

  class FakeClassList {
    private readonly set = new Set<string>();
    constructor(initial = '') {
      this.setFromString(initial);
    }
    setFromString(val: string) {
      this.set.clear();
      for (const token of val.split(/\s+/).filter(Boolean)) {
        this.set.add(token);
      }
    }
    add(...tokens: string[]) {
      for (const t of tokens) if (t) this.set.add(t);
    }
    remove(...tokens: string[]) {
      for (const t of tokens) this.set.delete(t);
    }
    toggle(token: string, force?: boolean): boolean {
      if (force === undefined) {
        if (this.set.has(token)) {
          this.set.delete(token);
          return false;
        }
        this.set.add(token);
        return true;
      }
      if (force) this.set.add(token);
      else this.set.delete(token);
      return force;
    }
    contains(token: string): boolean {
      return this.set.has(token);
    }
    toString(): string {
      return [...this.set].join(' ');
    }
  }

  class FakeEl implements LearnDomElement {
    readonly tagName: string;
    readonly attrs = new Map<string, string>();
    readonly children: FakeEl[] = [];
    readonly listeners = new Map<string, Array<(ev: unknown) => void>>();
    readonly style: Record<string, string> = {};
    readonly classList = new FakeClassList();
    parent: FakeEl | null = null;
    textContent = '';
    private _innerHTML = '';

    constructor(tagName: string, attrs: Record<string, string> = {}) {
      this.tagName = tagName.toUpperCase();
      for (const [k, v] of Object.entries(attrs)) {
        this.setAttribute(k, v);
      }
    }

    get id(): string {
      return this.attrs.get('id') ?? '';
    }

    get innerHTML(): string {
      return this._innerHTML;
    }

    set innerHTML(val: string) {
      this._innerHTML = val;
      if (this.id === 'learn-root' && val.includes('learn-svg')) {
        this.children.length = 0;
        const detailsOpen = val.includes('class="lw-details-card is-open"');
        const detailsCard = new FakeEl('div', {
          class: detailsOpen ? 'lw-details-card is-open' : 'lw-details-card',
        });
        const detailsToggle = new FakeEl('button', {
          class: 'lw-details-toggle',
          'data-toggle-details': '1',
          'aria-expanded': detailsOpen ? 'true' : 'false',
        });
        const detailsContent = new FakeEl('div', {
          class: 'lw-details-content',
          ...(detailsOpen ? {} : { hidden: '' }),
        });
        detailsCard.append(detailsToggle, detailsContent);

        const wrap = new FakeEl('div', { id: 'learn-canvas-wrap', class: 'learn-canvas-wrap' });
        const svg = new FakeEl('svg', { id: 'learn-svg', class: 'flow-svg' });
        const pop = new FakeEl('div', {
          id: 'helper-popover',
          class: 'helper-popover',
          ...(val.includes('id="helper-popover" class="helper-popover" hidden')
            ? { hidden: '' }
            : {}),
        });
        wrap.append(svg, pop);
        this.append(detailsCard, wrap);
      } else if (this.id === 'learn-svg') {
        this.children.length = 0;
        const vp = new FakeEl('g', { id: 'learn-vp', transform: 'translate(0, 0) scale(1)' });
        vp.append(
          new FakeEl('g', { id: 'lw-edges' }),
          new FakeEl('g', { id: 'lw-pulses' }),
          new FakeEl('g', { id: 'lw-nodes' }),
        );
        this.append(vp);
      }
    }

    append(...nodes: FakeEl[]) {
      for (const node of nodes) {
        node.parent = this;
        this.children.push(node);
      }
    }

    remove() {
      if (!this.parent) return;
      const idx = this.parent.children.indexOf(this);
      if (idx >= 0) this.parent.children.splice(idx, 1);
      this.parent = null;
    }

    setAttribute(name: string, value: string) {
      const str = String(value);
      this.attrs.set(name, str);
      if (name === 'class') {
        this.classList.setFromString(str);
      }
    }

    getAttribute(name: string): string | null {
      if (name === 'class') return this.classList.toString();
      return this.attrs.has(name) ? this.attrs.get(name)! : null;
    }

    removeAttribute(name: string) {
      this.attrs.delete(name);
    }

    hasAttribute(name: string): boolean {
      return this.attrs.has(name);
    }

    addEventListener(type: string, fn: (ev: unknown) => void) {
      const list = this.listeners.get(type) ?? [];
      list.push(fn);
      this.listeners.set(type, list);
    }

    dispatch(type: string, event: Record<string, unknown>) {
      for (const fn of this.listeners.get(type) ?? []) {
        fn(event);
      }
    }

    getBoundingClientRect() {
      return { left: 0, top: 0, width: 900, height: 600 };
    }

    matches(selector: string): boolean {
      const idMatch = selector.match(/^#([a-zA-Z0-9_-]+)$/);
      if (idMatch) return this.id === idMatch[1];

      const clsMatch = selector.match(/^\.([a-zA-Z0-9_-]+)$/);
      if (clsMatch) return this.classList.contains(clsMatch[1]!);

      const attrValMatch = selector.match(/^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/);
      if (attrValMatch) return this.attrs.get(attrValMatch[1]!) === attrValMatch[2]!;

      const attrOnlyMatch = selector.match(/^\[([a-zA-Z0-9_-]+)\]$/);
      if (attrOnlyMatch) return this.attrs.has(attrOnlyMatch[1]!);

      return false;
    }

    closest(selector: string): FakeEl | null {
      if (this.matches(selector)) return this;
      return this.parent ? this.parent.closest(selector) : null;
    }

    querySelectorAll(selector: string): FakeEl[] {
      const out: FakeEl[] = [];
      const walk = (el: FakeEl) => {
        for (const child of el.children) {
          if (child.matches(selector)) out.push(child);
          walk(child);
        }
      };
      walk(this);
      return out;
    }

    querySelector(selector: string): FakeEl | null {
      return this.querySelectorAll(selector)[0] ?? null;
    }
  }

  const docRoot = new FakeEl('html');
  const panelLearn = new FakeEl('section', { id: 'ns-panel-learn', class: 'ns-panel' });
  const learnRoot = new FakeEl('div', { id: 'learn-root', class: 'learn-wrap' });
  panelLearn.append(learnRoot);
  docRoot.append(panelLearn);

  let persistedState: Record<string, unknown> = { ...initialSavedState };
  const postedMessages: unknown[] = [];
  const globalListeners = new Map<string, Array<(ev: unknown) => void>>();
  let rafNow = 0;

  const sandbox: Record<string, unknown> = {
    document: {
      activeElement: null,
      getElementById: (id: string) => docRoot.querySelector(`#${id}`),
      querySelector: (sel: string) => docRoot.querySelector(sel),
      querySelectorAll: (sel: string) => docRoot.querySelectorAll(sel),
      createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
    },
    acquireVsCodeApi: () => ({
      postMessage: (msg: unknown) => postedMessages.push(msg),
      getState: () => persistedState,
      setState: (next: Record<string, unknown>) => {
        persistedState = next;
      },
    }),
    addEventListener: (type: string, fn: (ev: unknown) => void) => {
      const list = globalListeners.get(type) ?? [];
      list.push(fn);
      globalListeners.set(type, list);
    },
    requestAnimationFrame: (fn: (ts: number) => void) => {
      rafNow += 1000;
      fn(rafNow);
      return 1;
    },
    cancelAnimationFrame: () => {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  new vm.Script(scriptSource).runInContext(vm.createContext(sandbox));

  return {
    getById: (id: string) => docRoot.querySelector(`#${id}`),
    querySelector: (sel: string) => docRoot.querySelector(sel),
    getPersistedState: () => persistedState,
    postedMessages,
    dispatchGlobal: (type: string, event: Record<string, unknown>) => {
      for (const fn of globalListeners.get(type) ?? []) {
        fn(event);
      }
    },
  };
}
