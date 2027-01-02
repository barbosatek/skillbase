import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import type {
  NamespaceGraphResult,
  NamespaceSkillGraph,
  Skill,
  SkillGraphJourney,
  WorkspaceDocPresence,
} from '@skillbase/core';
import {
  buildLearnFlowPayload,
  computeProgressiveConstellationLayout,
  computeSingleSkillConstellationLayout,
  LEARN_FLOW_STYLES,
  LEARN_LAYOUT_METRICS,
  renderLearnFlowScript,
  renderLearnFlowSection,
  renderNamespaceGuideHtml,
  renderSkillInspectorHtml,
  type ProgressiveLayoutBox,
} from '@skillbase/vscode';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  const name = overrides.name ?? 'grill-me';
  const namespace = overrides.namespace !== undefined ? overrides.namespace : 'mattpocock/skills';
  const status = overrides.status ?? 'enabled';
  return {
    name,
    qualifiedId: `${namespace ?? 'unassigned'}/${name}`,
    description: `Description for ${name}`,
    status,
    physicalState: status === 'disabled' ? 'disabled' : 'active',
    isConflicted: status === 'conflict',
    conflictKind: status === 'conflict' ? 'same-namespace' : null,
    conflictingPeerIds: [],
    modifiedAtMs: 1_700_000_000_000,
    scopeId: 'workspace:agent-skills:/repo',
    scopeKind: 'workspace',
    scopeLabel: 'workspace',
    harnessId: 'agent-skills',
    namespace,
    namespaceSource: 'lockfile',
    userInvocable: true,
    disableModelInvocation: true,
    invocationMode: 'user-only',
    sets: [],
    activePath: `/repo/.agents/skills/${name}`,
    disabledPath: `/repo/.agents/skills-disabled/${namespace ?? 'unassigned'}/${name}`,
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
  it('computeSingleSkillConstellationLayout_ConnectedAndStandaloneSkills_PlacesForwardZonesWithoutOverlapAndExpandsDocsInFocus', () => {
    // Arrange
    const graph = makeGraph({
      edges: [
        {
          from: 'grill-me',
          to: 'write-a-prd',
          kind: 'flows-into',
          label: 'decisions -> PRD',
          evidence: 'Incoming caller excluded from forward-only canvas.',
        },
        {
          from: 'write-a-prd',
          to: 'setup-repo',
          kind: 'requires',
          label: 'needs repo docs',
          evidence: 'Outgoing prerequisite placed on left.',
        },
        {
          from: 'write-a-prd',
          to: 'prd-to-issues',
          kind: 'flows-into',
          label: 'slices issues',
          evidence: 'Slices PRD.',
        },
        {
          from: 'write-a-prd',
          to: 'domain-modeling',
          kind: 'invokes',
          label: 'sharpens glossary',
          evidence: 'Aligns glossary.',
        },
        {
          from: 'write-a-prd',
          to: 'prototype',
          kind: 'detour',
          label: 'spike uncertain UX',
          evidence: 'Shown only when selected from Coach Alternative Paths.',
        },
      ],
    });
    const skills = {
      'write-a-prd': {
        docsRead: [
          { path: 'GLOSSARY.md', purpose: 'Terms' },
          { path: 'AGENTS.md', purpose: 'Rules' },
          { path: 'README.md', purpose: 'Overview' },
        ],
        docsWritten: [{ path: 'docs/prd.md', purpose: 'Output spec' }],
      },
    };
    const presence: Record<string, WorkspaceDocPresence> = {
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'docs/prd.md': { exists: false, matches: [] },
    };

    // Act
    const fitLayout = computeSingleSkillConstellationLayout('write-a-prd', graph.edges, {
      skills,
      workspaceDocPresence: presence,
      cameraMode: 'fit',
      showCanvasDocs: true,
    });
    const detourLayout = computeSingleSkillConstellationLayout('write-a-prd', graph.edges, {
      skills,
      workspaceDocPresence: presence,
      cameraMode: 'focus',
      showCanvasDocs: true,
      activeDetour: { target: 'prototype', label: 'spike uncertain UX', kind: 'detour' },
    });
    const hiddenDocsLayout = computeSingleSkillConstellationLayout('write-a-prd', graph.edges, {
      skills,
      workspaceDocPresence: presence,
      cameraMode: 'fit',
      showCanvasDocs: false,
    });
    const standaloneLayout = computeSingleSkillConstellationLayout('open-pr', [], {
      skills: {},
      workspaceDocPresence: {},
      cameraMode: 'fit',
      showCanvasDocs: true,
    });

    // Assert: forward-only zones placed cleanly around center (0, 0) with zero overlaps; incoming caller & unselected detour omitted
    expect(fitLayout.centerNode.id).toBe('write-a-prd');
    expect(fitLayout.centerNode.cx).toBe(0);
    expect(fitLayout.centerNode.cy).toBe(0);
    expect(fitLayout.sideNodes.find((n) => n.id === 'grill-me')).toBeUndefined();
    expect(fitLayout.sideNodes.find((n) => n.id === 'setup-repo')?.zone).toBe('left');
    expect(fitLayout.sideNodes.find((n) => n.id === 'prd-to-issues')?.zone).toBe('right');
    expect(fitLayout.helperNodes.map((h) => h.id)).toEqual(['domain-modeling']);
    expect(fitLayout.detourNodes).toHaveLength(0);
    // Docs float above center card when helpers occupy below and no detour is active
    expect(fitLayout.docNodes.every((d) => d.placedAbove)).toBe(true);

    // When user picks an alternative/detour, detour appears above and docs move cleanly below without overlap
    expect(detourLayout.detourNodes.map((d) => d.target)).toEqual(['prototype']);
    expect(detourLayout.docNodes.every((d) => !d.placedAbove)).toBe(true);

    // Generous horizontal wire clearance between center and side cards (>= 160px)
    const leftCard = fitLayout.sideNodes.find((n) => n.id === 'setup-repo')!;
    const horizontalGap =
      fitLayout.centerNode.cx - fitLayout.centerNode.w / 2 - (leftCard.cx + leftCard.w / 2);
    expect(horizontalGap).toBeGreaterThanOrEqual(160);

    for (const layoutToCheck of [fitLayout, detourLayout]) {
      const boxes: ProgressiveLayoutBox[] = [
        layoutToCheck.centerNode,
        ...layoutToCheck.sideNodes,
        ...layoutToCheck.helperNodes,
        ...layoutToCheck.detourNodes,
        ...layoutToCheck.docNodes,
      ];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(boxesOverlap(boxes[i]!, boxes[j]!, 4)).toBe(false);
        }
      }
    }

    // Fit caps visible docs at 2 + overflow pill; Focus expands all 4 docs; hiddenDocs omits all
    expect(fitLayout.docNodes.filter((d) => d.kind === 'doc')).toHaveLength(2);
    expect(fitLayout.docNodes.some((d) => d.kind === 'overflow' && d.label === '4 docs')).toBe(
      true,
    );
    expect(detourLayout.docNodes.filter((d) => d.kind === 'doc')).toHaveLength(4);
    expect(detourLayout.docNodes.some((d) => d.kind === 'overflow')).toBe(false);
    expect(hiddenDocsLayout.docNodes).toHaveLength(0);

    // Standalone skill has finite bounds and zero neighbors
    expect(standaloneLayout.sideNodes).toHaveLength(0);
    expect(standaloneLayout.helperNodes).toHaveLength(0);
    expect(standaloneLayout.detourNodes).toHaveLength(0);
    expect(Number.isFinite(standaloneLayout.bounds.minX)).toBe(true);
    expect(standaloneLayout.bounds.maxX - standaloneLayout.bounds.minX).toBe(
      LEARN_LAYOUT_METRICS.MAIN_W,
    );
  });

  it('buildLearnFlowPayload_WorkspaceAndGlobalDuplicates_PrefersWorkspaceAndSupportsMissingGraph', () => {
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
    const missing = makeGraphResult({ graph: null, status: 'missing' });

    // Act
    const payload = buildLearnFlowPayload(result);
    const missingPayload = buildLearnFlowPayload(missing, {}, 'Custom Author');

    // Assert
    expect(missingPayload.authorDisplayName).toBe('Custom Author');
    expect(missingPayload.journeys).toHaveLength(0);
    expect(missingPayload.edges).toHaveLength(0);
    expect(missingPayload.skills['grill-me']?.status).toBe('enabled');
    expect(payload.authorDisplayName).toBe('Matt Pocock');
    expect(payload.skills['grill-me']?.scopeId).toBe('workspace:agent-skills:/repo');
    expect(payload.skills['grill-me']?.status).toBe('enabled');
    expect(payload.journeys[0]?.category).toBe('Build & Ship');
    expect(payload.journeys[0]?.userPrompt).toContain('billing flow');
    expect(payload.journeys[0]?.steps[0]?.prompt).toBe('/grill-me billing checkout flow');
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
      invocationFilter: 'all',
      nonce: 'strict-nonce-42',
    });

    // Assert: Tabless unified Learn shell (no ns-header or [ Learn | Graph | Skills ] tablist)
    expect(html).not.toContain('class="ns-header"');
    expect(html).not.toContain('data-ns-seg="learn"');
    expect(html).not.toContain('data-ns-seg="graph"');
    expect(html).not.toContain('data-ns-seg="skills"');
    expect(html).toContain('class="ed-title"');
    expect(html).toContain('class="ed-wf-strip"');
    expect(html).toContain('class="ed-swiss-group"');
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

    // Assert: Unified Hub initial content and arrow formatting
    expect(html).toContain('Build &amp; Ship');
    expect(html).toContain('Idea → PR Delivery');
    expect(html).toContain('Build a new billing flow from scratch with full test coverage.');
    expect(html).toContain('Start 6-step guide →');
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

    // Assert: Learn script has persistence, Replay, popover-first active step & helper peeks, detour return, Focus/Fit, Docs toggle, continuous flow pulses, and NO Play / Copy / Accordion
    const learnScriptHtml = renderLearnFlowScript(resultWithInjection, 'strict-nonce-42');
    expect(learnScriptHtml).toContain('vscodeApi.getState');
    expect(learnScriptHtml).toContain('vscodeApi.setState');
    expect(learnScriptHtml).toContain('Replay ↺');
    expect(learnScriptHtml).toContain('← Return to flow');
    expect(learnScriptHtml).toContain('Open in Skill Inspector ↗');
    expect(learnScriptHtml).toContain('data-peek-helper');
    expect(learnScriptHtml).toContain('lw-example-box');
    expect(learnScriptHtml).toContain('Alternative Paths');
    expect(learnScriptHtml).toContain('← All skills &amp; workflows');
    expect(learnScriptHtml).toContain('Inspect ↗');
    expect(learnScriptHtml).toContain('md-canvas-stepper');
    expect(learnScriptHtml).toContain('md-docs-canvas-toggle');
    expect(learnScriptHtml).toContain('data-learn-cam-mode="focus"');
    expect(learnScriptHtml).toContain('data-learn-cam-mode="fit"');
    expect(learnScriptHtml).toContain('openWorkspaceDoc');
    expect(learnScriptHtml).toContain('animateMotion');
    expect(learnScriptHtml).not.toContain('data-step-play');
    expect(learnScriptHtml).not.toContain('lw-transport-bar');
    expect(learnScriptHtml).not.toContain('playTimer');
    expect(learnScriptHtml).not.toContain('data-toggle-details');
    expect(learnScriptHtml).not.toContain('lw-produces-callout');
    expect(learnScriptHtml).not.toContain('lw-internal-row');
    expect(learnScriptHtml).not.toContain('What if?');

    // Assert: Every emitted <script> block compiles cleanly with vm.Script
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBe(2);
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
      invocationFilter: 'all',
      nonce: 'n-fallback',
    });

    // Assert: v1.0 fallback text
    expect(v10Section).toContain('01 · Workflow');
    expect(v10Section).toContain('Plan → Build');
    expect(v10Section).toContain('Start 1-step guide →');
    expect(v10Section).not.toContain('ed-router-note');

    // Assert: missing graph renders unified Hub with copyable /skillbase-setup banner AND Skills Directory + interactive script
    expect(missingHtml).toContain('/skillbase-setup mattpocock/skills');
    expect(missingHtml).toContain('data-copy="/skillbase-setup mattpocock/skills"');
    expect(missingHtml).toContain('Skills Directory');
    expect(renderLearnFlowScript(missingResult, 'n-none')).toContain(
      'renderSingleSkillConstellation',
    );
  });

  it('renderNamespaceGuideHtml_GraphWithZeroJourneysAndStaleGraph_RendersSkillsDirectoryAndStaleBanner', () => {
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
      invocationFilter: 'user-only',
      nonce: 'n-zero',
    });
    const staleLearnSection = renderLearnFlowSection(staleResult);

    // Assert
    const zeroJourneyMarkup = zeroJourneyHtml.replace(/<script[\s\S]*?<\/script>/gi, '');
    expect(zeroJourneyMarkup).not.toContain('class="ed-wf-strip"');
    expect(zeroJourneyMarkup).toContain('Skills Directory');
    expect(zeroJourneyMarkup).toContain('Filter: user-only');
    expect(staleLearnSection).toContain('Stale skill graph:');
    expect(staleLearnSection).toContain('Copy Refresh Command');
    const zeroJourneyScript = renderLearnFlowScript(zeroJourneyResult, 'n-zero');
    expect(zeroJourneyScript).toContain('renderSingleSkillConstellation');
    expect(zeroJourneyScript).toContain('renderHub');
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

  it('computeProgressiveConstellationLayout_WithWorkspaceDocs_PlacesBelowByDefaultAboveWhenActiveHasHelpersCapsInFitAndExpandsRowsInFocus', () => {
    // Arrange
    const journey = makeSixStepJourney();
    const richDocsSkills = {
      'grill-me': {
        docsRead: [
          { path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' },
          { path: 'AGENTS.md', purpose: 'Reads repo constraints.' },
          { path: 'CODING_STANDARDS.md', purpose: 'Checks standards.' },
        ],
        docsWritten: [
          { path: 'docs/specs/*.md', purpose: 'Writes feature specs.' },
          { path: 'GLOSSARY.md', purpose: 'Updates new domain terms.' },
        ],
      },
      'write-a-prd': {
        docsRead: [
          { path: 'GLOSSARY.md', purpose: 'Aligns glossary.' },
          { path: 'AGENTS.md', purpose: 'Checks project rules.' },
          { path: 'TESTING_STANDARDS.md', purpose: 'Checks test standards.' },
        ],
        docsWritten: [
          { path: 'docs/specs/feature.md', purpose: 'Writes PRD document.' },
          { path: 'docs/adr/*.md', purpose: 'Records architecture decisions.' },
        ],
      },
    };
    const presence: Record<string, WorkspaceDocPresence> = {
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'AGENTS.md': { exists: true, matches: ['AGENTS.md'] },
      'CODING_STANDARDS.md': { exists: true, matches: ['CODING_STANDARDS.md'] },
      'TESTING_STANDARDS.md': { exists: false, matches: [] },
      'docs/specs/*.md': { exists: true, matches: ['docs/specs/a.md', 'docs/specs/b.md'] },
      'docs/specs/feature.md': { exists: false, matches: [] },
      'docs/adr/*.md': { exists: true, matches: ['docs/adr/0001.md'] },
    };

    // Act 1: Step 1 (write-a-prd) has helper (domain-modeling) below -> active step docs go ABOVE; Step 0 (grill-me) has no helpers -> docs go BELOW; Fit caps at 2 + overflow
    const fitLayout = computeProgressiveConstellationLayout(journey, {
      stepIndex: 1,
      maxRevealed: 1,
      activeDetour: null,
      cameraMode: 'fit',
      showCanvasDocs: true,
      skills: richDocsSkills,
      workspaceDocPresence: presence,
    });

    // Act 2: Focus mode expands ALL 5 deduplicated docs on active step into centered rows of <= 3 (NO overflow pill!)
    const focusLayout = computeProgressiveConstellationLayout(journey, {
      stepIndex: 1,
      maxRevealed: 1,
      activeDetour: null,
      cameraMode: 'focus',
      showCanvasDocs: true,
      skills: richDocsSkills,
      workspaceDocPresence: presence,
    });

    // Act 3: Docs hidden -> zero docNodes
    const hiddenLayout = computeProgressiveConstellationLayout(journey, {
      stepIndex: 1,
      maxRevealed: 1,
      activeDetour: null,
      cameraMode: 'fit',
      showCanvasDocs: false,
      skills: richDocsSkills,
      workspaceDocPresence: presence,
    });

    // Assert 1: Deduplication & Fit placement (zero overlaps)
    const step0Main = fitLayout.mainNodes[0]!;
    const step1Main = fitLayout.mainNodes[1]!;
    const step0Docs = fitLayout.docNodes.filter((d) => d.skillId === 'grill-me');
    const step1Docs = fitLayout.docNodes.filter((d) => d.skillId === 'write-a-prd');

    expect(step0Docs).toHaveLength(3); // 2 docs + 1 overflow (4 docs)
    expect(step0Docs[0]?.direction).toBe('write');
    expect(step0Docs[0]?.pattern).toBe('docs/specs/*.md');
    expect(step0Docs[1]?.direction).toBe('rw');
    expect(step0Docs[1]?.pattern).toBe('GLOSSARY.md');
    expect(step0Docs[2]?.kind).toBe('overflow');
    expect(step0Docs[2]?.label).toBe('4 docs');
    for (const d of step0Docs) {
      expect(d.placedAbove).toBe(false);
      expect(d.cy).toBeGreaterThan(step0Main.cy + step0Main.h / 2);
    }

    expect(step1Docs).toHaveLength(3); // 2 docs + 1 overflow (5 docs)
    expect(step1Docs[2]?.kind).toBe('overflow');
    expect(step1Docs[2]?.label).toBe('5 docs');
    for (const d of step1Docs) {
      expect(d.placedAbove).toBe(true);
      expect(d.cy).toBeLessThan(step1Main.cy - step1Main.h / 2);
    }

    // Zero bounding-box overlap between all main, helper, and doc boxes in Fit mode
    const fitBoxes: ProgressiveLayoutBox[] = [
      ...fitLayout.mainNodes,
      ...fitLayout.helperNodes,
      ...fitLayout.docNodes,
    ];
    for (let i = 0; i < fitBoxes.length; i++) {
      for (let j = i + 1; j < fitBoxes.length; j++) {
        expect(boxesOverlap(fitBoxes[i]!, fitBoxes[j]!, 2)).toBe(false);
      }
    }

    // Assert 2: Focus mode expands ALL 5 active docs across 2 rows (<= 3 per row, 28px pitch, NO overflow)
    const focusActiveDocs = focusLayout.docNodes.filter((d) => d.skillId === 'write-a-prd');
    expect(focusActiveDocs).toHaveLength(5);
    expect(focusActiveDocs.some((d) => d.kind === 'overflow')).toBe(false);
    const row0 = focusActiveDocs.filter((d) => d.row === 0);
    const row1 = focusActiveDocs.filter((d) => d.row === 1);
    expect(row0.length).toBeLessThanOrEqual(3);
    expect(row1.length).toBeLessThanOrEqual(3);
    expect(row0.length + row1.length).toBe(5);
    expect(Math.abs(row0[0]!.cy - row1[0]!.cy)).toBe(28);
    expect(focusActiveDocs.every((d) => d.placedAbove)).toBe(true);

    // Assert 3: Hidden docs emits none
    expect(hiddenLayout.docNodes).toHaveLength(0);

    // Act 4: Multi-tier S-curve (Step 4 on Row 1 with helpers -> docs above; Row 0 steps -> docs below; long path compacting & duplicate path dedupe)
    const multiTierSkills = {
      ...richDocsSkills,
      'prd-to-issues': {
        docsRead: [
          {
            path: 'docs/architecture/deep-directory/very-long-specification-filename.md',
            purpose: 'Reads long path.',
          },
        ],
        docsWritten: [],
      },
      'implement-issue': {
        docsRead: [
          { path: 'GLOSSARY.md', purpose: 'Reads glossary.' },
          { path: 'GLOSSARY.md', purpose: 'Duplicate glossary read.' },
          { path: 'AGENTS.md', purpose: 'Reads agent rules.' },
          { path: 'CODING_STANDARDS.md', purpose: 'Reads coding standards.' },
        ],
        docsWritten: [
          { path: 'docs/adr/0010-editorial-learn.md', purpose: 'Writes ADR.' },
          { path: 'docs/adr/0010-editorial-learn.md', purpose: 'Updates ADR details.' },
        ],
      },
    };
    const multiTierFocus = computeProgressiveConstellationLayout(journey, {
      stepIndex: 3,
      maxRevealed: 5,
      activeDetour: null,
      cameraMode: 'focus',
      showCanvasDocs: true,
      skills: multiTierSkills,
      workspaceDocPresence: presence,
    });
    const tierBoxes: ProgressiveLayoutBox[] = [
      ...multiTierFocus.mainNodes,
      ...multiTierFocus.helperNodes,
      ...multiTierFocus.docNodes,
    ];
    for (let i = 0; i < tierBoxes.length; i++) {
      for (let j = i + 1; j < tierBoxes.length; j++) {
        expect(boxesOverlap(tierBoxes[i]!, tierBoxes[j]!, 2)).toBe(false);
      }
    }
    const longPathDoc = multiTierFocus.docNodes.find((d) => d.skillId === 'prd-to-issues');
    expect(longPathDoc?.label.endsWith('…')).toBe(true);
    const dedupedActiveDocs = multiTierFocus.docNodes.filter(
      (d) => d.skillId === 'implement-issue',
    );
    expect(dedupedActiveDocs).toHaveLength(4);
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
      cameraMode: 'fit',
      showCanvasDocs: true,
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

  it('renderLearnFlowScript_RestoreSavedState_DropsStaleOrIncompatibleDetourAndHelperWhilePreservingCameraModeAndShowCanvasDocs', () => {
    // Arrange
    const graphResult = makeGraphResult();

    // Act 1: Saved state references removed/non-existent detour target and removed helper, plus focus mode & docs off
    const staleRemoved = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: { target: 'deleted-skill', label: 'old detour', kind: 'detour' },
      activeHelper: 'deleted-helper',
      cameraMode: 'focus',
      showCanvasDocs: false,
    });

    // Act 2: Saved state references existing graph nodes that do NOT match step 3's detour edges or invokes list
    const incompatibleExisting = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: { target: 'grill-me', label: 'not a detour from step 3', kind: 'detour' },
      activeHelper: 'domain-modeling',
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
    });

    // Act 4: Valid helper on step 3 (implement-issue invokes tdd)
    const validHelper = runLearnScriptInHarness(graphResult, {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 3,
      maxRevealed: 3,
      activeDetour: null,
      activeHelper: 'tdd',
    });

    // Assert
    expect(staleRemoved.getPersistedState().activeDetour).toBeNull();
    expect(staleRemoved.getPersistedState().activeHelper).toBeNull();
    expect(staleRemoved.getPersistedState().cameraMode).toBe('focus');
    expect(staleRemoved.getPersistedState().showCanvasDocs).toBe(false);
    expect(staleRemoved.getById('learn-canvas-wrap')!.classList.contains('md-focus-mode')).toBe(
      true,
    );
    expect(staleRemoved.getById('learn-root')!.innerHTML).not.toContain('lw-detour-banner');
    expect(staleRemoved.getById('helper-popover')!.hasAttribute('hidden')).toBe(true);

    expect(incompatibleExisting.getPersistedState().activeDetour).toBeNull();
    expect(incompatibleExisting.getPersistedState().activeHelper).toBeNull();
    expect(incompatibleExisting.getPersistedState().cameraMode).toBe('fit');
    expect(incompatibleExisting.getPersistedState().showCanvasDocs).toBe(true);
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

  it('renderLearnFlowScript_BoxlessEditorialCoachAndAnchoredStepper_RendersNarrativeOnlyWithInlineCodeReplayAndNoSpacePlay', () => {
    // Arrange: Step 3 (implement-issue) has invokes, detour fork, and prose with inline backticks & raw HTML
    const baseResult = makeGraphResult();
    const richSkills = baseResult.skills.map((s) =>
      s.name === 'implement-issue'
        ? makeSkill({
            ...s,
            explanation: {
              ...s.explanation!,
              summary: 'Implements slice using `tdd` & `<script>alert(1)</script>`.',
              howItWorks: [
                'Reads `GLOSSARY.md` and writes `docs/specs/slice.md`.',
                'Escapes <b>raw</b> tags.',
              ],
              whenToUse: ['When implementing an issue with `pnpm test:unit`.'],
              docsRead: [{ path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' }],
              docsWritten: [{ path: 'docs/specs/slice.md', purpose: 'Updates slice notes.' }],
            },
          })
        : s,
    );
    const harness = runLearnScriptInHarness(
      { ...baseResult, skills: richSkills },
      {
        namespace: 'mattpocock/skills',
        journeyId: 'feature-delivery',
        stepIndex: 3,
        maxRevealed: 5,
      },
    );

    // Assert 1: Boxless editorial Coach markup
    const html = harness.getById('learn-root')!.innerHTML;
    expect(html).toContain('class="md-coach-top-back"');
    expect(html).toContain('← All skills &amp; workflows');
    expect(html).toContain('class="md-inspect-head-btn"');
    expect(html).toContain('Inspect ↗');
    expect(html).toContain('Alternative Paths');
    expect(html).toContain('How It Works');
    expect(html).toContain('When to Use');
    expect(html).toContain('<code class="md-inline-code">GLOSSARY.md</code>');
    expect(html).toContain('<code class="md-inline-code">pnpm test:unit</code>');
    expect(html).toContain('&lt;b&gt;raw&lt;/b&gt;');
    expect(html).not.toContain('<b>raw</b>');
    expect(html).not.toContain('What if?');
    expect(html).not.toContain('Calls internally');
    expect(html).not.toContain('External writes');
    expect(html).not.toContain('lw-produces-callout');
    expect(html).not.toContain('data-toggle-details');
    expect(html).not.toContain('lw-transport-bar');
    expect(html).not.toContain('data-step-play');
    expect(html).toContain('class="md-canvas-stepper"');
    expect(html).toContain('Step 4 of 6');
    expect(html).not.toContain('class="md-stepper-count"');
    expect(html).toContain('Next →');

    // Act 1: Space key must NOT start play or change steps
    harness.dispatchGlobal('keydown', { key: ' ', preventDefault: () => {} });
    expect(harness.getPersistedState().stepIndex).toBe(3);

    // Act 2: Advance to last step (Step 6 of 6) via ArrowRight twice -> button switches to Replay ↺
    harness.dispatchGlobal('keydown', { key: 'ArrowRight' });
    harness.dispatchGlobal('keydown', { key: 'ArrowRight' });
    expect(harness.getPersistedState().stepIndex).toBe(5);
    expect(harness.getById('learn-root')!.innerHTML).toContain('Step 6 of 6');
    expect(harness.getById('learn-root')!.innerHTML).toContain('Replay ↺');

    // Act 3: Click Replay ↺ -> resets to step 0
    const nextBtn = harness.querySelector('[data-step-next]')!;
    harness.getById('learn-root')!.dispatch('click', { target: nextBtn });
    expect(harness.getPersistedState().stepIndex).toBe(0);
    expect(harness.getPersistedState().maxRevealed).toBe(0);
  });

  it('renderLearnFlowScript_CanvasDocNodesFocusFitAndDocsToggle_RendersTooltipsExpandsInFocusPersistsStateAndPreservesCameraOnDocsToggle', () => {
    // Arrange: Step 1 (write-a-prd) has 4 unique docs + helper below; Step 0 (grill-me) has 1 doc + no helper
    const baseResult = makeGraphResult();
    const richSkills = baseResult.skills.map((s) => {
      if (s.name === 'write-a-prd') {
        return makeSkill({
          ...s,
          explanation: {
            ...s.explanation!,
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Loads canonical vocabulary.' },
              { path: 'AGENTS.md', purpose: 'Checks hard constraints.' },
              { path: 'TESTING_STANDARDS.md', purpose: 'Checks test rules.' },
            ],
            docsWritten: [
              { path: 'docs/specs/*.md', purpose: 'Writes feature PRD.' },
              { path: 'GLOSSARY.md', purpose: 'Adds newly defined terms.' },
            ],
          },
        });
      }
      return s;
    });
    const presence: Record<string, WorkspaceDocPresence> = {
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'AGENTS.md': { exists: true, matches: ['AGENTS.md'] },
      'TESTING_STANDARDS.md': { exists: false, matches: [] },
      'docs/specs/*.md': { exists: true, matches: ['docs/specs/a.md', 'docs/specs/b.md'] },
    };

    const harness = runLearnScriptInHarness(
      { ...baseResult, skills: richSkills },
      {
        namespace: 'mattpocock/skills',
        journeyId: 'feature-delivery',
        stepIndex: 1,
        maxRevealed: 1,
        cameraMode: 'fit',
        showCanvasDocs: true,
      },
      presence,
    );

    // Assert 1: Fit mode renders doc nodes above active step (has helper) and caps at 2 + "+2" overflow pill
    const activeDocNodesFit = harness
      .querySelectorAll('[data-open-md-doc]')
      .filter((el) => el.getAttribute('data-doc-step') === '1');
    const overflowPill = harness.querySelector('[data-open-docs-popover="write-a-prd"]');
    expect(activeDocNodesFit).toHaveLength(2);
    expect(activeDocNodesFit[0]!.getAttribute('data-doc-placed')).toBe('above');
    expect(overflowPill).not.toBeNull();
    const firstTitle = activeDocNodesFit[0]!.querySelector('title');
    expect(firstTitle?.textContent).toContain('Writes docs/specs/*.md');
    expect(firstTitle?.textContent).toContain('Writes feature PRD.');

    // Assert 2: Clicking a canvas doc node fires openWorkspaceDoc without changing steps
    harness.getById('learn-root')!.dispatch('click', {
      target: activeDocNodesFit[0]!,
      stopPropagation: () => {},
    });
    expect(harness.getPersistedState().stepIndex).toBe(1);
    expect(harness.postedMessages).toContainEqual({
      type: 'openWorkspaceDoc',
      pattern: 'docs/specs/*.md',
      exists: true,
      matches: ['docs/specs/a.md', 'docs/specs/b.md'],
    });

    // Act 3: Click +N overflow pill -> opens Docs Popover listing all reads & writes
    harness.getById('learn-root')!.dispatch('click', {
      target: overflowPill!,
      stopPropagation: () => {},
    });
    const canvasPopover = harness.getById('canvas-popover')!;
    expect(canvasPopover.hasAttribute('hidden')).toBe(false);
    expect(canvasPopover.innerHTML).toContain('/write-a-prd');
    expect(canvasPopover.innerHTML).toContain('TESTING_STANDARDS.md');
    expect(canvasPopover.innerHTML).toContain('not in repo');

    // Act 4: Switch to Focus mode -> closes popover, adds md-focus-mode, expands ALL 4 docs (zero overflow), persists cameraMode: 'focus'
    const focusBtn = harness.querySelector('[data-learn-cam-mode="focus"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: focusBtn });
    expect(harness.getPersistedState().cameraMode).toBe('focus');
    expect(harness.getById('learn-canvas-wrap')!.classList.contains('md-focus-mode')).toBe(true);
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(true);
    const activeDocNodesFocus = harness
      .querySelectorAll('[data-open-md-doc]')
      .filter((el) => el.getAttribute('data-doc-step') === '1');
    expect(activeDocNodesFocus).toHaveLength(4);
    expect(harness.querySelector('[data-open-docs-popover="write-a-prd"]')).toBeNull();
    expect(
      activeDocNodesFocus.some(
        (el) =>
          el.getAttribute('data-open-md-doc') === 'TESTING_STANDARDS.md' &&
          el.classList.contains('is-missing'),
      ),
    ).toBe(true);

    // Act 4b: Advance Next → while in Focus mode -> glides onto Step 2, keeps cameraMode: 'focus', and collapses Step 1 back to 2 + '+2'
    const transformBeforeStep = harness.getById('learn-vp')!.getAttribute('transform');
    const nextBtn = harness.querySelector('[data-step-next]')!;
    harness.getById('learn-root')!.dispatch('click', { target: nextBtn });
    expect(harness.getPersistedState().stepIndex).toBe(2);
    expect(harness.getPersistedState().cameraMode).toBe('focus');
    expect(harness.getById('learn-canvas-wrap')!.classList.contains('md-focus-mode')).toBe(true);
    expect(harness.getById('learn-vp')!.getAttribute('transform')).not.toBe(transformBeforeStep);
    expect(harness.querySelector('[data-open-docs-popover="write-a-prd"]')).not.toBeNull();
    // Step back to Step 1 in Focus mode so Step 1 re-expands cleanly
    const prevBtn = harness.querySelector('[data-step-prev]')!;
    harness.getById('learn-root')!.dispatch('click', { target: prevBtn });
    expect(harness.getPersistedState().stepIndex).toBe(1);
    expect(harness.getPersistedState().cameraMode).toBe('focus');
    expect(harness.querySelector('[data-open-docs-popover="write-a-prd"]')).toBeNull();

    // Act 5: Switch back to Fit mode, verify pan-then-click on doc node, then toggle Docs Off/On preserving manual camera transform
    const fitBtn = harness.querySelector('[data-learn-cam-mode="fit"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: fitBtn });
    expect(harness.getPersistedState().cameraMode).toBe('fit');
    expect(harness.getById('learn-canvas-wrap')!.classList.contains('md-focus-mode')).toBe(false);

    const wrap = harness.getById('learn-canvas-wrap')!;
    const docNodeAfterFit = harness.querySelector('[data-open-md-doc="docs/specs/*.md"]')!;
    const msgCountBeforePan = harness.postedMessages.length;
    // Pan background then deliberate click on doc node (mousedown on doc -> mouseup -> click on doc) -> fires openWorkspaceDoc immediately
    wrap.dispatch('mousedown', { target: wrap, clientX: 100, clientY: 100 });
    harness.dispatchGlobal('mousemove', { clientX: 140, clientY: 100 });
    harness.dispatchGlobal('mouseup', {});
    wrap.dispatch('mousedown', { target: docNodeAfterFit, clientX: 140, clientY: 100 });
    harness.dispatchGlobal('mouseup', {});
    harness.getById('learn-root')!.dispatch('click', {
      target: docNodeAfterFit,
      stopPropagation: () => {},
    });
    expect(harness.postedMessages.length).toBe(msgCountBeforePan + 1);

    const vpBefore = harness.getById('learn-vp')!;
    wrap.dispatch('wheel', {
      deltaY: -120,
      clientX: 300,
      clientY: 200,
      preventDefault: () => {},
    });
    const manualTransform = vpBefore.getAttribute('transform');
    const docsToggle = harness.querySelector('[data-toggle-canvas-docs]')!;
    harness.getById('learn-root')!.dispatch('click', { target: docsToggle });

    expect(harness.getPersistedState().showCanvasDocs).toBe(false);
    expect(harness.getById('lw-docs')!.children).toHaveLength(0);
    expect(harness.querySelector('.canvas-legend')!.innerHTML).not.toContain('md-leg-sep');
    expect(harness.getById('learn-vp')!.getAttribute('transform')).toBe(manualTransform);

    // Act 6: Toggle Docs back On -> restores doc nodes & legend keys while keeping manual camera transform!
    harness.getById('learn-root')!.dispatch('click', { target: docsToggle });
    expect(harness.getPersistedState().showCanvasDocs).toBe(true);
    expect(harness.getById('lw-docs')!.children.length).toBeGreaterThan(0);
    expect(harness.querySelector('.canvas-legend')!.innerHTML).toContain('md-leg-sep');
    expect(harness.getById('learn-vp')!.getAttribute('transform')).toBe(manualTransform);
  });

  it('renderLearnFlowScript_ActiveStepHelperAndDocsPopovers_EnforcesPeekFirstMutualExclusionAndOutsideClickOrEscDismissal', () => {
    // Arrange: Step 1 (write-a-prd) has helper (domain-modeling) and 3 docs (+1 overflow)
    const baseResult = makeGraphResult();
    const richSkills = baseResult.skills.map((s) =>
      s.name === 'write-a-prd'
        ? makeSkill({
            ...s,
            explanation: {
              ...s.explanation!,
              docsRead: [
                { path: 'GLOSSARY.md', purpose: 'Reads terms.' },
                { path: 'AGENTS.md', purpose: 'Reads rules.' },
              ],
              docsWritten: [{ path: 'docs/specs/feature.md', purpose: 'Writes PRD.' }],
            },
          })
        : s,
    );
    const harness = runLearnScriptInHarness(
      { ...baseResult, skills: richSkills },
      {
        namespace: 'mattpocock/skills',
        journeyId: 'feature-delivery',
        stepIndex: 1,
        maxRevealed: 1,
        cameraMode: 'fit',
        showCanvasDocs: true,
      },
      {
        'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
        'AGENTS.md': { exists: true, matches: ['AGENTS.md'] },
        'docs/specs/feature.md': { exists: false, matches: [] },
      },
    );

    const activeCard = harness.querySelector('[data-jump-step="1"]')!;
    const helperCard = harness.querySelector('[data-peek-helper="domain-modeling"]')!;
    const overflowPill = harness.querySelector('[data-open-docs-popover="write-a-prd"]')!;
    const wrap = harness.getById('learn-canvas-wrap')!;

    // Act 1: Click active step card -> opens Active Step peek popover, does NOT open Skill Inspector directly
    harness.getById('learn-root')!.dispatch('click', { target: activeCard });
    expect(harness.postedMessages).toHaveLength(0);
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(false);
    expect(harness.getById('canvas-popover')!.innerHTML).toContain('Active step');
    expect(harness.getById('canvas-popover')!.innerHTML).toContain('/write-a-prd');
    expect(harness.getById('canvas-popover')!.innerHTML).toContain('Open in Skill Inspector ↗');
    expect(harness.getById('canvas-popover')!.innerHTML).toContain('GLOSSARY.md');

    // Act 2: Opening Runtime Helper closes Active Step popover (mutual exclusion)
    harness.getById('learn-root')!.dispatch('click', { target: helperCard });
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(true);
    expect(harness.getById('helper-popover')!.hasAttribute('hidden')).toBe(false);
    expect(harness.getById('helper-popover')!.innerHTML).toContain('/domain-modeling');

    // Act 3: Opening +N Docs Popover closes Runtime Helper popover (mutual exclusion)
    harness.getById('learn-root')!.dispatch('click', {
      target: overflowPill,
      stopPropagation: () => {},
    });
    expect(harness.getById('helper-popover')!.hasAttribute('hidden')).toBe(true);
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(false);
    expect(harness.getById('canvas-popover')!.innerHTML).toContain('All workspace Markdown docs');

    // Act 4: Outside click on canvas dismisses +N Docs Popover
    harness.getById('learn-root')!.dispatch('click', { target: wrap });
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(true);

    // Act 5: Outside click on canvas dismisses Runtime Helper popover
    harness.getById('learn-root')!.dispatch('click', { target: helperCard });
    expect(harness.getById('helper-popover')!.hasAttribute('hidden')).toBe(false);
    harness.getById('learn-root')!.dispatch('click', { target: wrap });
    expect(harness.getById('helper-popover')!.hasAttribute('hidden')).toBe(true);

    // Act 6: Escape dismisses Active Step popover
    harness.getById('learn-root')!.dispatch('click', { target: activeCard });
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(false);
    harness.dispatchGlobal('keydown', { key: 'Escape' });
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(true);

    // Act 7: Re-open Active Step popover and click explicit Open in Skill Inspector ↗ -> posts openSkillInspector
    harness.getById('learn-root')!.dispatch('click', { target: activeCard });
    const inspectBtn = harness.getById('canvas-popover')!.querySelector('[data-learn-open-skill]')!;
    expect(inspectBtn).not.toBeNull();
    harness.getById('learn-root')!.dispatch('click', { target: inspectBtn });
    expect(harness.postedMessages).toContainEqual({
      type: 'openSkillInspector',
      scopeId: 'workspace:agent-skills:/repo',
      skillName: 'write-a-prd',
    });
  });

  it('renderLearnFlowScript_RepeatedFocusFitToggle_DoesNotStackWheelOrMousedownListeners', () => {
    // Arrange
    const harness = runLearnScriptInHarness(makeGraphResult(), {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 1,
      maxRevealed: 2,
      cameraMode: 'fit',
      showCanvasDocs: true,
    });
    const root = harness.getById('learn-root')!;
    const wrap = harness.getById('learn-canvas-wrap')!;
    const focusBtn = harness.querySelector('[data-learn-cam-mode="focus"]')!;
    const fitBtn = harness.querySelector('[data-learn-cam-mode="fit"]')!;

    const parseScale = (): number => {
      const tf = harness.getById('learn-vp')!.getAttribute('transform') ?? '';
      const match = tf.match(/scale\(([0-9.]+)\)/);
      return Number(match?.[1] ?? 'NaN');
    };

    // Act 1: Toggle Focus <-> Fit 4 times on the same #learn-canvas-wrap element
    root.dispatch('click', { target: focusBtn });
    root.dispatch('click', { target: fitBtn });
    root.dispatch('click', { target: focusBtn });
    root.dispatch('click', { target: fitBtn });

    // Act 2: Dispatch a single wheel event and measure scale delta & preventDefault calls
    const scaleBefore = parseScale();
    let preventDefaultCalls = 0;
    wrap.dispatch('wheel', {
      deltaY: -120,
      clientX: 300,
      clientY: 200,
      preventDefault: () => {
        preventDefaultCalls += 1;
      },
    });
    const scaleAfter = parseScale();

    // Act 3: Dispatch a single mousedown event on background and count pan starts
    let panAddCalls = 0;
    const origAdd = wrap.classList.add.bind(wrap.classList);
    wrap.classList.add = (...tokens: string[]) => {
      if (tokens.includes('panning')) {
        panAddCalls += 1;
      }
      origAdd(...tokens);
    };
    wrap.dispatch('mousedown', { target: wrap, clientX: 120, clientY: 120 });
    harness.dispatchGlobal('mouseup', {});

    // Act 4: Dispatch pagehide and verify wheel listener is aborted/cleaned up
    harness.dispatchGlobal('pagehide', {});
    wrap.dispatch('wheel', {
      deltaY: -120,
      clientX: 300,
      clientY: 200,
      preventDefault: () => {
        preventDefaultCalls += 1;
      },
    });
    const scaleAfterPagehide = parseScale();

    // Assert
    expect(preventDefaultCalls).toBe(1);
    expect(scaleAfter).toBeCloseTo(Math.min(1.8, scaleBefore * 1.12), 3);
    expect(panAddCalls).toBe(1);
    expect(scaleAfterPagehide).toBe(scaleAfter);
  });

  it('LEARN_FLOW_STYLES_PrimaryButtonsAndHighContrastLight_UsesAccessibleButtonTokensAndOverrides', () => {
    // Arrange
    const extractBlocks = (css: string, selector: string): string => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return [...css.matchAll(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`, 'g'))]
        .map((m) => m[1] ?? '')
        .join('\n');
    };
    const inspectorHtml = renderSkillInspectorHtml({
      skill: makeSkill(),
      rawMarkdown: '# grill-me',
      shadowsLowerScopes: [],
      nonce: 'wcag-nonce',
    });

    // Act
    const camActiveBlock = extractBlocks(LEARN_FLOW_STYLES, '.md-cam-seg-btn.is-active');
    const stepperPrimaryBlock = extractBlocks(LEARN_FLOW_STYLES, '.md-stepper-btn.primary');
    const sharedPrimaryBlock = extractBlocks(inspectorHtml, 'button.primary');
    const hcLightBlock = extractBlocks(LEARN_FLOW_STYLES, 'body.vscode-high-contrast-light');
    const hcLightForkTagBlock = extractBlocks(
      LEARN_FLOW_STYLES,
      'body.vscode-high-contrast-light .lw-fork-tag',
    );

    // Assert: Active/primary controls use VS Code button tokens with accessible fallback (never #52a9ff)
    expect(camActiveBlock).toContain('var(--vscode-button-background, #0066b8)');
    expect(camActiveBlock).toContain('var(--vscode-button-foreground, #ffffff)');
    expect(camActiveBlock).not.toContain('--lw-accent');
    expect(camActiveBlock).not.toContain('#52a9ff');

    expect(stepperPrimaryBlock).toContain('var(--vscode-button-background, #0066b8)');
    expect(stepperPrimaryBlock).toContain('var(--vscode-button-foreground, #ffffff)');
    expect(stepperPrimaryBlock).not.toContain('--lw-accent');
    expect(stepperPrimaryBlock).not.toContain('#52a9ff');

    expect(sharedPrimaryBlock).toContain('var(--vscode-button-background, #0066b8)');
    expect(sharedPrimaryBlock).toContain('var(--vscode-button-foreground, #ffffff)');
    expect(sharedPrimaryBlock).not.toContain('--lw-accent');

    // Assert: Explicit High Contrast Light overrides for accent and fork tag
    expect(hcLightBlock).toContain('--lw-accent: #00529b;');
    expect(hcLightForkTagBlock).toContain('color: #5b21b6;');
  });

  it('renderLearnFlowScript_TallCanvasPopover_AppliesScrollableMaxHeightAndUsesMeasuredOffsetHeight', () => {
    // Arrange
    const popoverBlock =
      LEARN_FLOW_STYLES.match(/(?:^|\n)\.md-docs-popover\s*\{([^}]*)\}/)?.[1] ?? '';
    const harness = runLearnScriptInHarness(makeGraphResult(), {
      namespace: 'mattpocock/skills',
      journeyId: 'feature-delivery',
      stepIndex: 0,
      maxRevealed: 1,
      cameraMode: 'fit',
      showCanvasDocs: true,
    });
    const canvasPopover = harness.getById('canvas-popover')!;
    canvasPopover.offsetHeight = 380;
    const activeCard = harness.querySelector('[data-jump-step="0"]')!;
    activeCard.setBoundingClientRect({ left: 300, top: 210, bottom: 270, width: 220, height: 60 });

    // Act
    harness.getById('learn-root')!.dispatch('click', { target: activeCard });
    const computedTop = Number.parseInt(canvasPopover.style.top ?? '', 10);

    // Assert: CSS enables vertical scrolling within canvas bounds
    expect(popoverBlock).toContain('max-height: calc(100% - 96px);');
    expect(popoverBlock).toContain('overflow-y: auto;');
    // Assert: Popover positions using measured 380px height (not hardcoded 220px which would place at 282px and clip at 662px > 600px)
    expect(computedTop).toBeGreaterThanOrEqual(58);
    expect(computedTop + 380).toBeLessThanOrEqual(600 - 56);
  });

  it('computeProgressiveConstellationLayout_DocPathWithSurrogatePairAtIndex15_NeverLeavesLoneUtf16Surrogate', () => {
    // Arrange: 14 ASCII chars + 2-UTF16-code-unit emoji at indices 14..15 so raw .slice(0, 15) splits the surrogate pair
    const emojiPattern = '0123456789abcd🚀-very-long-specification.md';
    const loneSurrogatePattern =
      /(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]|[\uD800-\uDBFF](?:[^\uDC00-\uDFFF]|$)/;
    const baseResult = makeGraphResult();
    const emojiSkills = baseResult.skills.map((s) =>
      s.name === 'grill-me'
        ? makeSkill({
            ...s,
            explanation: {
              ...s.explanation!,
              docsRead: [{ path: emojiPattern, purpose: 'Tests Unicode code-point slicing.' }],
              docsWritten: [],
            },
          })
        : s,
    );
    const presence: Record<string, WorkspaceDocPresence> = {
      [emojiPattern]: { exists: true, matches: [emojiPattern] },
    };

    // Act 1: TS layout engine (compactDocLabel in TS)
    const layout = computeProgressiveConstellationLayout(makeSixStepJourney(), {
      stepIndex: 0,
      maxRevealed: 0,
      cameraMode: 'fit',
      showCanvasDocs: true,
      skills: {
        'grill-me': {
          docsRead: [{ path: emojiPattern, purpose: 'Tests Unicode code-point slicing.' }],
          docsWritten: [],
        },
      },
      workspaceDocPresence: presence,
    });
    const tsLabel = layout.docNodes[0]?.label ?? '';

    // Act 2: Inline webview script (compactDocLabel in JS)
    const harness = runLearnScriptInHarness(
      { ...baseResult, skills: emojiSkills },
      {
        namespace: 'mattpocock/skills',
        journeyId: 'feature-delivery',
        stepIndex: 0,
        maxRevealed: 0,
        cameraMode: 'fit',
        showCanvasDocs: true,
      },
      presence,
    );
    const jsLabel =
      harness.querySelector('[data-open-md-doc]')?.querySelector('.md-svg-doc-label')
        ?.textContent ?? '';

    // Assert
    for (const label of [tsLabel, jsLabel]) {
      expect(label).toBe('0123456789abcd🚀…');
      expect(label).toContain('🚀');
      expect(label.endsWith('…')).toBe(true);
      expect(loneSurrogatePattern.test(label)).toBe(false);
    }
  });

  it('renderNamespaceGuideHtml_DeadCodeAndCssCleanup_RemovesRedundantZoomFitUnusedDocPresenceAndDuplicateDocCss', () => {
    // Arrange
    const graphResult = makeGraphResult();
    const skill = makeSkill();

    // Act
    const learnScriptHtml = renderLearnFlowScript(graphResult, 'cleanup-nonce');
    const guideHtml = renderNamespaceGuideHtml({
      guideResult: { namespace: graphResult.namespace, guide: null, skills: graphResult.skills },
      graphResult,
      invocationFilter: 'all',
      nonce: 'cleanup-nonce',
    });
    const inspectorHtml = renderSkillInspectorHtml({
      skill,
      rawMarkdown: '# grill-me',
      shadowsLowerScopes: [],
      nonce: 'cleanup-nonce',
    });
    const guideShellScript = guideHtml.match(
      /<script nonce="cleanup-nonce">([\s\S]*?)<\/script>/,
    )![1]!;
    const inspectorStyle = inspectorHtml.match(/<style>([\s\S]*?)<\/style>/)![1]!;

    // Assert: Dead data-learn-zoom="fit" and unreachable branch removed; clearTransientOverlays extracted
    expect(learnScriptHtml).not.toContain('data-learn-zoom="fit"');
    expect(learnScriptHtml).not.toContain("if (mode === 'fit')");
    expect(learnScriptHtml).toContain('function clearTransientOverlays()');

    // Assert: Namespace Guide shell no longer ships unused docPresence or unreachable data-open-md-doc handler, while Skill Inspector keeps its handler
    expect(guideShellScript).not.toContain('const docPresence =');
    expect(guideShellScript).not.toContain('data-open-md-doc');
    expect(inspectorHtml).toContain("target.getAttribute('data-open-md-doc')");

    // Assert: Shared doc CSS selectors are defined once (not duplicated between LEARN_FLOW_STYLES and SKILL_INSPECTOR_STYLES)
    expect(inspectorStyle.match(/^\.md-inline-code\s*\{/gm)).toHaveLength(1);
    expect(inspectorStyle.match(/^\.md-doc-pill\s*\{/gm)).toHaveLength(1);
    expect(inspectorStyle.match(/^\.md-doc-dot\s*\{/gm)).toHaveLength(1);
    expect(inspectorStyle.match(/^\.md-doc-count\s*\{/gm)).toHaveLength(1);
    expect(inspectorStyle.match(/^\.md-doc-missing-tag\s*\{/gm)).toHaveLength(1);
  });

  it('renderLearnFlowScript_UnifiedHubAndSingleSkillFocus_FiltersSkillsOpensFocusGraphPivotsNeighborsAndEmitsFlowPulses', () => {
    // Arrange
    const baseResult = makeGraphResult();
    const internalSkill = makeSkill({
      name: 'domain-modeling',
      invocationMode: 'model-only',
      userInvocable: false,
      disableModelInvocation: false,
    });
    const nextStepSkill = makeSkill({ name: 'prd-to-issues' });
    const result: NamespaceGraphResult = {
      ...baseResult,
      graph: makeGraph({
        nodes: [
          ...baseResult.graph!.nodes,
          { id: 'prd-to-issues', layer: 'spine', order: 2, role: 'Issue slicer' },
        ],
        edges: [
          ...baseResult.graph!.edges,
          {
            from: 'write-a-prd',
            to: 'prd-to-issues',
            kind: 'flows-into',
            label: 'slices issues',
            evidence: 'Feeds PRD to issue slicer.',
          },
        ],
      }),
      skills: [...baseResult.skills, internalSkill, nextStepSkill],
    };
    const harness = runLearnScriptInHarness(result, {
      namespace: 'mattpocock/skills',
      mode: 'hub',
    });

    // Act 1: Filter Hub by Internal invocation tab
    const internalBtn = harness.querySelector('[data-hub-inv="internal"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: internalBtn });
    const internalHtml = harness.getById('learn-root')!.innerHTML;

    // Assert 1: Only model-only skills remain in Skills Directory
    expect(internalHtml).toContain('data-open-skill-graph="domain-modeling"');
    expect(internalHtml).not.toContain('data-open-skill-graph="grill-me"');

    // Act 2: Switch back to All and click /write-a-prd row
    const allBtn = harness.querySelector('[data-hub-inv="all"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: allBtn });
    const prdRow = harness.querySelector('[data-open-skill-graph="write-a-prd"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: prdRow });

    const focusHtml = harness.getById('learn-root')!.innerHTML;
    const svgPulses = harness.querySelectorAll('animateMotion');
    const centerCard = harness.querySelector('[data-peek-focused="write-a-prd"]')!;
    const helperCard = harness.querySelector('[data-peek-helper="domain-modeling"]')!;
    const nextStepCard = harness.querySelector('[data-open-skill-graph="prd-to-issues"]')!;
    const callerCard = harness.querySelector('[data-open-skill-graph="grill-me"]');

    // Assert 2: Focus Graph shows forward-only nodes (no incoming caller on canvas), helper, next step, continuous pulses, and center card
    expect(harness.getPersistedState().mode).toBe('skill');
    expect(harness.getPersistedState().focusSkillId).toBe('write-a-prd');
    expect(harness.getPersistedState().journeyId).toBeNull();
    expect(focusHtml).toContain('Focused skill');
    expect(focusHtml).toContain('/write-a-prd');
    expect(focusHtml).toContain('Inspect ↗');
    expect(svgPulses.length).toBeGreaterThanOrEqual(2);
    expect(centerCard).toBeDefined();
    expect(helperCard).toBeDefined();
    expect(nextStepCard).toBeDefined();
    expect(callerCard).toBeNull();

    // Act 3: Click center focused card
    harness.getById('learn-root')!.dispatch('click', { target: centerCard });

    // Assert 3: Opens Focused Skill Peek Popover
    expect(harness.getById('canvas-popover')!.hasAttribute('hidden')).toBe(false);
    expect(harness.getById('canvas-popover')!.innerHTML).toContain('Focused skill');

    // Act 4: Click next-step neighbor to pivot to /prd-to-issues, then click /write-a-prd breadcrumb to unwind
    harness.getById('learn-root')!.dispatch('click', { target: nextStepCard });
    const pivotedHtml = harness.getById('learn-root')!.innerHTML;
    const breadcrumbPrd = harness.querySelector('[data-open-skill-graph="write-a-prd"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: breadcrumbPrd });
    const unwoundHtml = harness.getById('learn-root')!.innerHTML;

    // Assert 4: Pivoting adds breadcrumb and clicking breadcrumb unwinds history without duplicating /write-a-prd
    expect(pivotedHtml).toContain('data-open-skill-graph="write-a-prd"');
    expect(harness.getPersistedState().focusSkillId).toBe('write-a-prd');
    expect(unwoundHtml).not.toContain('› /write-a-prd');

    // Act 5: Open internal helper /domain-modeling -> Coach displays Used By caller link
    const backBtnBeforeHelper = harness.querySelector('[data-back-tasks]')!;
    harness.getById('learn-root')!.dispatch('click', { target: backBtnBeforeHelper });
    const helperRow = harness.querySelector('[data-open-skill-graph="domain-modeling"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: helperRow });
    const helperFocusHtml = harness.getById('learn-root')!.innerHTML;

    // Assert 5: Pure helper skill shows Used By section in Coach with clickable caller /write-a-prd
    expect(helperFocusHtml).toContain('Used By');
    expect(helperFocusHtml).toContain('data-open-skill-graph="write-a-prd"');

    // Act 6: Click ← All skills & workflows
    const backBtn = harness.querySelector('[data-back-tasks]')!;
    harness.getById('learn-root')!.dispatch('click', { target: backBtn });

    // Assert 6: Returns cleanly to Hub
    expect(harness.getPersistedState().mode).toBe('hub');
    expect(harness.getById('learn-root')!.innerHTML).toContain('Skills Directory');
  });

  it('renderNamespaceGuideHtml_GuideDisplayNameOverrideAndThemeTokens_MatchesTabTitleAndPreservesLightHighContrastFocusStyles', () => {
    // Arrange
    const graphResult = makeGraphResult({
      graph: makeGraph({ authorDisplayName: 'Graph Author Name' }),
    });

    // Act
    const html = renderNamespaceGuideHtml({
      guideResult: {
        namespace: 'mattpocock/skills',
        guide: {
          authorDisplayName: 'Guide Display Override',
          aliases: [],
          suggestedWorkflow: [],
          updatedAt: '2026-12-30T00:00:00.000Z',
        },
        skills: graphResult.skills,
      },
      graphResult,
      invocationFilter: 'all',
      nonce: 'token-check-nonce',
    });

    // Assert: displayNameOverride wins over graph.authorDisplayName, and restored theme/flush/focus CSS rules exist
    expect(html).toContain('<title>Guide Display Override</title>');
    expect(html).toContain('<h1 class="ed-title">Guide Display Override</h1>');
    expect(html).toContain('"authorDisplayName":"Guide Display Override"');
    expect(html).toContain('--sk-ok: #0d9488;');
    expect(html).toContain('--sk-err: var(--vscode-errorForeground, #d1242f);');
    expect(html).toContain('--ed-fg-3: var(--vscode-editor-foreground, #ffffff);');
    expect(html).toContain('button.ed-text-tab {');
    expect(html).toContain('border-radius: 0;');
    expect(html).toContain('#learn-canvas-wrap.md-focus-mode .lw-pulse-main');
  });

  it('renderLearnFlowScript_SingleSkillFocusDocsToggleAndEmptyNamespace_RepositionsHelpersPreservingCameraAndClearsJourneyId', () => {
    // Arrange
    const focusDocsSkill = makeSkill({
      name: 'write-a-prd',
      explanation: {
        summary: 'Drafts a PRD.',
        whenToUse: [],
        howItWorks: [],
        docsRead: [
          { path: 'AGENTS.md', purpose: 'Rules.' },
          { path: 'GLOSSARY.md', purpose: 'Terms.' },
          { path: 'CODING_STANDARDS.md', purpose: 'Style.' },
          { path: 'TESTING_STANDARDS.md', purpose: 'Tests.' },
          { path: 'docs/adr/*.md', purpose: 'ADRs.' },
          { path: 'docs/specs/*.md', purpose: 'Specs.' },
        ],
        docsWritten: [{ path: 'README.md', purpose: 'Overview.' }],
        taskGroup: 'Planning',
        platformLimits: [],
        differences: [],
        examples: ['/write-a-prd'],
        contentHash: 'h-prd',
        updatedAt: '2026-12-30T00:00:00.000Z',
      },
    });
    const baseResult = makeGraphResult();
    const graphWithDetourAndHelper = makeGraph({
      nodes: [
        ...baseResult.graph!.nodes,
        { id: 'prd-to-issues', layer: 'spine', order: 2, role: 'Issue slicer' },
        { id: 'rethink-detour', layer: 'detours', order: 0, role: 'Revisit framing' },
      ],
      edges: [
        ...baseResult.graph!.edges,
        {
          from: 'write-a-prd',
          to: 'prd-to-issues',
          kind: 'flows-into',
          label: 'slices issues',
          evidence: 'Feeds PRD to issue slicer.',
        },
        {
          from: 'write-a-prd',
          to: 'rethink-detour',
          kind: 'detour',
          label: 're-interview',
          evidence: 'Optional detour.',
        },
      ],
    });
    const result: NamespaceGraphResult = {
      ...baseResult,
      graph: graphWithDetourAndHelper,
      skills: [
        ...baseResult.skills.filter((s) => s.name !== 'write-a-prd'),
        focusDocsSkill,
        makeSkill({ name: 'domain-modeling', invocationMode: 'model-only', userInvocable: false }),
        makeSkill({ name: 'prd-to-issues' }),
        makeSkill({ name: 'rethink-detour' }),
      ],
    };
    const harness = runLearnScriptInHarness(result, {
      namespace: 'mattpocock/skills',
      mode: 'skill',
      journeyId: 'stale-journey',
      focusSkillId: 'write-a-prd',
      activeDetour: {
        target: 'rethink-detour',
        label: 're-interview',
        kind: 'detour',
      },
      cameraMode: 'focus',
      showCanvasDocs: false,
    });
    const zoomInBtn = harness.querySelector('[data-learn-zoom="in"]')!;
    harness.getById('learn-root')!.dispatch('click', { target: zoomInBtn });
    const camTransformBefore = harness.getById('learn-vp')!.getAttribute('transform');
    const helperBefore = harness.querySelector('[data-peek-helper="domain-modeling"]')!;
    const transformBefore = helperBefore.getAttribute('transform');

    // Act 1: Toggle Docs On in Single-Skill Focus mode with active detour and helper
    const docsToggle = harness.getById('learn-docs-toggle')!;
    harness.getById('learn-root')!.dispatch('click', { target: docsToggle });
    const camTransformAfter = harness.getById('learn-vp')!.getAttribute('transform');
    const helperAfter = harness.querySelector('[data-peek-helper="domain-modeling"]')!;
    const transformAfter = helperAfter.getAttribute('transform');
    const mainPulses = harness.querySelectorAll('.lw-pulse-main');

    // Assert 1: Helper card moves down below 3 expanded Focus doc rows while preserving custom camera zoom
    expect(transformBefore).toBe('translate(0, 164)');
    expect(transformAfter).toBe('translate(0, 192)');
    expect(camTransformAfter).toBe(camTransformBefore);
    expect(mainPulses.length).toBeGreaterThanOrEqual(1);

    // Act 2: Empty namespace Hub shows empty-namespace message instead of filter-mismatch copy
    const emptyResult: NamespaceGraphResult = {
      namespace: 'empty/ns',
      status: 'missing',
      sourceHash: '',
      graphsPath: '',
      graph: null,
      skills: [],
    };
    const emptyHarness = runLearnScriptInHarness(emptyResult, {
      namespace: 'empty/ns',
      mode: 'hub',
    });

    // Assert 2
    expect(emptyHarness.getById('learn-root')!.innerHTML).toContain(
      'No skills installed in this Namespace yet.',
    );
    expect(emptyHarness.getById('learn-root')!.innerHTML).not.toContain(
      'No skills match your current filter.',
    );
  });
});

interface LearnDomElement {
  readonly tagName: string;
  readonly id: string;
  readonly children: readonly LearnDomElement[];
  readonly style: Record<string, string>;
  offsetHeight: number;
  offsetWidth: number;
  readonly classList: {
    add(...tokens: string[]): void;
    remove(...tokens: string[]): void;
    toggle(token: string, force?: boolean): boolean;
    contains(token: string): boolean;
  };
  innerHTML: string;
  textContent: string;
  setBoundingClientRect(rect: {
    left: number;
    top: number;
    bottom?: number;
    width: number;
    height: number;
  }): void;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  hasAttribute(name: string): boolean;
  querySelector(selector: string): LearnDomElement | null;
  querySelectorAll(selector: string): LearnDomElement[];
  dispatch(type: string, event: Record<string, unknown>): void;
}

function runLearnScriptInHarness(
  graphResult: NamespaceGraphResult,
  initialSavedState: Record<string, unknown>,
  workspaceDocPresence: Readonly<Record<string, WorkspaceDocPresence>> = {},
) {
  const scriptHtml = renderLearnFlowScript(
    graphResult,
    'nonce-learn-harness',
    workspaceDocPresence,
  );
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

  function extractButtonsFromHtml(html: string): FakeEl[] {
    const out: FakeEl[] = [];
    const elRegex = /<(button|div)\b([^>]*)>/g;
    let m: RegExpExecArray | null;
    while ((m = elRegex.exec(html)) !== null) {
      const tag = m[1]!;
      const rawAttrs = m[2]!;
      if (tag === 'div' && !rawAttrs.includes('data-open-skill-graph')) continue;
      const attrs: Record<string, string> = {};
      const attrRegex = /([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g;
      let am: RegExpExecArray | null;
      while ((am = attrRegex.exec(rawAttrs)) !== null) {
        attrs[am[1]!] = am[2] ?? '';
      }
      out.push(new FakeEl(tag, attrs));
    }
    return out;
  }

  class FakeEl implements LearnDomElement {
    readonly tagName: string;
    readonly attrs = new Map<string, string>();
    readonly children: FakeEl[] = [];
    readonly listeners = new Map<string, Array<(ev: unknown) => void>>();
    readonly style: Record<string, string> = {};
    readonly classList = new FakeClassList();
    offsetHeight = 0;
    offsetWidth = 0;
    private customRect: {
      left: number;
      top: number;
      bottom: number;
      right: number;
      width: number;
      height: number;
    } | null = null;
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

    get firstChild(): FakeEl | null {
      return this.children[0] ?? null;
    }

    get innerHTML(): string {
      return this._innerHTML;
    }

    set innerHTML(val: string) {
      this._innerHTML = val;
      if (this.id === 'learn-root' && val.includes('learn-svg')) {
        this.children.length = 0;
        const focusClass = val.includes('learn-canvas-wrap md-focus-mode')
          ? 'learn-canvas-wrap md-focus-mode'
          : 'learn-canvas-wrap';
        const wrap = new FakeEl('div', { id: 'learn-canvas-wrap', class: focusClass });
        const hudTop = new FakeEl('div', { class: 'lw-hud-top' });
        const camControls = new FakeEl('div', { class: 'lw-cam-controls' });
        camControls.append(
          new FakeEl('button', { class: 'md-cam-seg-btn', 'data-learn-cam-mode': 'focus' }),
          new FakeEl('button', {
            class: 'md-cam-seg-btn',
            'data-learn-cam-mode': 'fit',
          }),
          new FakeEl('button', { class: 'md-cam-step-btn', 'data-learn-zoom': 'out' }),
          new FakeEl('button', { class: 'md-cam-step-btn', 'data-learn-zoom': 'in' }),
        );
        hudTop.append(camControls);

        const svg = new FakeEl('svg', { id: 'learn-svg', class: 'flow-svg' });
        const legend = new FakeEl('div', { id: 'learn-legend', class: 'canvas-legend' });
        const stepper = new FakeEl('div', { class: 'md-canvas-stepper' });
        stepper.append(
          new FakeEl('button', { class: 'md-stepper-btn', 'data-step-prev': '1' }),
          new FakeEl('button', { class: 'md-stepper-btn primary', 'data-step-next': '1' }),
        );
        const docsToggle = new FakeEl('button', {
          id: 'learn-docs-toggle',
          class: 'md-docs-canvas-toggle',
          'data-toggle-canvas-docs': '1',
        });
        const pop = new FakeEl('div', {
          id: 'helper-popover',
          class: 'helper-popover',
          ...(val.includes('id="helper-popover" class="helper-popover" hidden')
            ? { hidden: '' }
            : {}),
        });
        const canvasPop = new FakeEl('div', {
          id: 'canvas-popover',
          class: 'md-docs-popover',
          hidden: '',
        });
        wrap.append(hudTop, svg, legend, stepper, docsToggle, pop, canvasPop);
        const coachMarkup = val.split('id="learn-canvas-wrap"')[0] ?? '';
        for (const btn of extractButtonsFromHtml(coachMarkup)) {
          this.append(btn);
        }
        this.append(wrap);
      } else if (this.id === 'learn-root') {
        this.children.length = 0;
        for (const el of extractButtonsFromHtml(val)) {
          this.append(el);
        }
      } else if (this.id === 'learn-svg') {
        this.children.length = 0;
        const vp = new FakeEl('g', { id: 'learn-vp', transform: 'translate(0, 0) scale(1)' });
        vp.append(
          new FakeEl('g', { id: 'lw-edges' }),
          new FakeEl('g', { id: 'lw-docs', class: 'md-svg-doc-layer' }),
          new FakeEl('g', { id: 'lw-pulses' }),
          new FakeEl('g', { id: 'lw-nodes' }),
        );
        this.append(vp);
      } else if (this.id === 'canvas-popover' || this.id === 'helper-popover') {
        this.children.length = 0;
        for (const btn of extractButtonsFromHtml(val)) {
          this.append(btn);
        }
      } else {
        this.children.length = 0;
      }
    }

    append(...nodes: FakeEl[]) {
      for (const node of nodes) {
        node.parent = this;
        this.children.push(node);
      }
    }

    appendChild(node: FakeEl) {
      this.append(node);
      return node;
    }

    insertBefore(node: FakeEl, ref: FakeEl | null) {
      node.parent = this;
      if (!ref) {
        this.children.push(node);
        return node;
      }
      const idx = this.children.indexOf(ref);
      if (idx === -1) this.children.push(node);
      else this.children.splice(idx, 0, node);
      return node;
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

    addEventListener(
      type: string,
      fn: (ev: unknown) => void,
      options?: { signal?: AbortSignal } | boolean,
    ) {
      const signal = typeof options === 'object' && options !== null ? options.signal : undefined;
      if (signal?.aborted) return;
      const list = this.listeners.get(type) ?? [];
      list.push(fn);
      this.listeners.set(type, list);
      if (signal) {
        signal.addEventListener('abort', () => {
          const cur = this.listeners.get(type);
          if (!cur) return;
          const idx = cur.indexOf(fn);
          if (idx >= 0) cur.splice(idx, 1);
        });
      }
    }

    dispatch(type: string, event: Record<string, unknown>) {
      for (const fn of [...(this.listeners.get(type) ?? [])]) {
        fn(event);
      }
    }

    setBoundingClientRect(rect: {
      left: number;
      top: number;
      bottom?: number;
      width: number;
      height: number;
    }) {
      this.customRect = {
        left: rect.left,
        top: rect.top,
        bottom: rect.bottom ?? rect.top + rect.height,
        right: rect.left + rect.width,
        width: rect.width,
        height: rect.height,
      };
    }

    getBoundingClientRect() {
      return (
        this.customRect ?? { left: 0, top: 0, right: 900, bottom: 600, width: 900, height: 600 }
      );
    }

    matches(selector: string): boolean {
      if (selector.includes(',')) {
        return selector.split(',').some((part) => this.matches(part.trim()));
      }
      const tagMatch = selector.match(/^([a-zA-Z]+)$/);
      if (tagMatch) return this.tagName === tagMatch[1]!.toUpperCase();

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
  const stage = new FakeEl('main', { class: 'ns-stage' });
  const learnRoot = new FakeEl('div', { id: 'learn-root', class: 'learn-wrap' });
  stage.append(learnRoot);
  docRoot.append(stage);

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
      createElement: (tag: string) => new FakeEl(tag),
      createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
      addEventListener: (type: string, fn: (ev: unknown) => void) =>
        docRoot.addEventListener(type, fn),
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
    AbortController,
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
    querySelectorAll: (sel: string) => docRoot.querySelectorAll(sel),
    getPersistedState: () => persistedState,
    postedMessages,
    dispatchGlobal: (type: string, event: Record<string, unknown>) => {
      for (const fn of globalListeners.get(type) ?? []) {
        fn(event);
      }
    },
  };
}
