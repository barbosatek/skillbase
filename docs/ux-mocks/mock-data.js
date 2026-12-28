globalThis.SKILLBASE_MOCK_DATA = {
  "workspaceName": "SkillBase",
  "scopes": [
    {
      "id": "workspace",
      "label": "workspace",
      "kind": "workspace",
      "path": ".agents/skills"
    },
    {
      "id": "global",
      "label": "global",
      "kind": "global",
      "path": "~/.agents/skills"
    },
    {
      "id": "nested:packages/core",
      "label": "packages/core",
      "kind": "nested",
      "path": "packages/core/.agents/skills"
    }
  ],
  "sets": [
    {
      "name": "planning",
      "scopeLabel": "workspace",
      "description": "Design interviews, specs, and ticket slicing"
    },
    {
      "name": "shipping",
      "scopeLabel": "workspace",
      "description": "Implementation, TDD, guardrails, and review"
    },
    {
      "name": "frontend-audit",
      "scopeLabel": "workspace",
      "description": "UI, accessibility, and DevTools verification"
    }
  ],
  "namespaces": {
    "addyosmani/agent-skills": {
      "authorDisplayName": "Addy Osmani",
      "aliases": [
        "addyosmani",
        "addy"
      ],
      "suggestedWorkflow": [
        "1. /using-agent-skills (select the phase skill and apply core operating behaviors)",
        "2. /context-engineering (set up CLAUDE.md or AGENTS.md and load scoped session context)",
        "3. /interview-me -> /idea-refine (clarify true user intent and converge on an MVP direction)",
        "4. /spec-driven-development -> /constraint-driven-development (write gated specs and lock quality thresholds in CONSTRAINTS.md)",
        "5. /planning-and-task-breakdown (slice specs into dependency-ordered vertical tasks)",
        "6. /incremental-implementation with /test-driven-development, /api-and-interface-design, /frontend-ui-engineering, and /source-driven-development (build verified vertical slices)",
        "7. /doubt-driven-development and /browser-testing-with-devtools (challenge high-stakes decisions and verify live browser behavior)",
        "8. /debugging-and-error-recovery (stop the line and fix root causes when tests or builds fail)",
        "9. /code-review-and-quality with /code-simplification, /security-and-hardening, /performance-optimization, and /accessibility-engineering (enforce multi-axis quality)",
        "10. /git-workflow-and-versioning, /ci-cd-and-automation, /observability-and-instrumentation, and /documentation-and-adrs (commit atomically, automate gates, add telemetry, and write ADRs)",
        "11. /shipping-and-launch -> /deprecation-and-migration (release safely with feature flags and sunset legacy systems)"
      ],
      "updatedAt": "2026-12-28T04:20:00Z"
    },
    "cursor/plugins": {
      "authorDisplayName": "Cursor Plugins (Poteto pstack)",
      "aliases": [
        "cursor",
        "poteto",
        "pstack",
        "lauren-tan"
      ],
      "suggestedWorkflow": [
        "Get oriented and configure role models: /poteto-help",
        "Start a task with rigor: /poteto-mode (or /figure-it-out for unscripted multi-phase work)",
        "Align on intent and explore code first: /in-your-own-words, /how, /blast-radius",
        "Design structure before coding: /architect (or /arena for contested multi-model designs)",
        "Verify behavior, invariants, and numbers: /create-verification-skill, /create-formal-verification-skill, /benchmark-checklist",
        "Stress-test and clean diffs before shipping: /interrogate, /no-comments",
        "Maintain verifiers and encode lessons permanently: /maintain-verification-skill, /maintain-formal-verification-skill, /correct, /no-prose",
        "Catch up on chats or customize your own style: /ketchup, /ketchup-video, /bro, /automate-me"
      ],
      "updatedAt": "2026-12-28T04:20:00Z"
    },
    "mattpocock/skills": {
      "authorDisplayName": "Matt Pocock",
      "aliases": [
        "mattpocock",
        "mpocock1"
      ],
      "suggestedWorkflow": [
        "Configure the repo once with /setup-matt-pocock-skills (and optionally /git-guardrails-claude-code or /setup-ts-deep-modules).",
        "Gather external facts with /research or /to-questionnaire, triage incoming issues with /triage, diagnose hard bugs with /diagnosing-bugs, or map multi-session efforts with /wayfinder.",
        "Sharpen a scoped idea with /grill-with-docs (or /grill-me outside a repo), and detour through /handoff + /prototype when a UI or logic question needs runnable code.",
        "Synthesize settled context into a specification with /to-spec and split multi-session work into tracer-bullet tickets with /to-tickets.",
        "Implement tickets with /implement (one ticket per fresh session) or /implement-spec (parallel subagent worktrees across the task graph), closing with /code-review.",
        "Write a concise pull request body with /pr, then run /retro to convert session friction into automated checks and clearer standards."
      ],
      "updatedAt": "2026-12-28T04:20:00Z"
    }
  },
  "skills": [
    {
      "name": "grill-me",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": true,
      "sets": [
        "planning"
      ],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Runs a stateless interview to stress-test a plan, design, or idea without writing repo documentation. Delegates directly to the grilling interview primitive.",
        "produces": "Shared design decisions in conversation",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike grill-with-docs, grill-me is stateless and does not create or update GLOSSARY.md or ADRs.",
          "Unlike grilling, grill-me is a manual slash-command wrapper with implicit model invocation disabled.",
          "Unlike to-questionnaire, grill-me interviews you directly instead of writing questions for someone else."
        ],
        "examples": [
          "/grill-me design a CLI tool for syncing dotfiles",
          "/grill-me stress-test my pricing tier structure"
        ],
        "contentHash": "a322a2e1c671fdf6f7a9d66c19730726171f352fdb29eccb104d98e86fcc4e06",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: grill-me\ndescription: A relentless interview to sharpen a plan or design.\ndisable-model-invocation: true\n---\n\nCall the Skill tool with \"grilling\".\n",
      "skillFilePath": ".agents/skills/grill-me/SKILL.md"
    },
    {
      "name": "grill-with-docs",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Runs a stateful design interview that sharpens your plan while writing domain documentation inline. Combines grilling and domain-modeling to update GLOSSARY.md and ADRs.",
        "produces": "Shared design decisions, GLOSSARY.md updates, and ADRs",
        "taskGroup": "Planning",
        "externalWrites": [
          "GLOSSARY.md",
          "docs/adr/*.md"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike grill-me, grill-with-docs persists domain terms in GLOSSARY.md and records hard-to-reverse decisions as ADRs.",
          "Unlike grilling, grill-with-docs is a manual entry point that pairs the interview with domain-modeling.",
          "Unlike wayfinder, grill-with-docs fits ideas you can resolve in one session rather than multi-session decision maps."
        ],
        "examples": [
          "/grill-with-docs design the subscription cancellation flow",
          "/grill-with-docs plan our plugin permission model"
        ],
        "contentHash": "89c9c7de0f19d4dedb7010ebfd9ab84b2fa38a597acd4242d0d74d3b7f0b13c1",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: grill-with-docs\ndescription: A relentless interview to sharpen a plan or design, which also creates docs (ADR's and glossary) as we go.\ndisable-model-invocation: true\n---\n\nCall the Skill tool twice, for \"grilling\" and \"domain-modeling\".\n",
      "skillFilePath": ".agents/skills/grill-with-docs/SKILL.md"
    },
    {
      "name": "grilling",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Defines the core interview primitive that walks a design tree one frontier round at a time with recommended answers. Dispatches subagents to look up facts so you only make decisions.",
        "produces": "Resolved design tree decisions in conversation",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike grill-me and grill-with-docs, grilling is the underlying model-invoked primitive rather than a manual wrapper.",
          "Unlike grill-with-docs, grilling does not write GLOSSARY.md or ADRs on its own."
        ],
        "examples": [
          "/grilling stress-test our webhook retry strategy",
          "/grilling walk through edge cases of offline sync"
        ],
        "contentHash": "b21d6e592cb68a358ed6ab31d31b67c6dd3700cb9b78468b0a6f036c72146c5c",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: grilling\ndescription: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.\n---\n\nInterview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.\n\nWork the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.\n\nFormat a round like so:\n\n```\n❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>\n\n➡️ <your recommended answer>\n\n---\n\n❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>\n\n➡️ <your recommended answer>\n```\n\nWord each question so \"yes\" accepts your recommended answer.\n\nEach round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.\n\nFinding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent with a fresh context window to find it; don't ask the user for anything you could look up yourself. The _decisions_ are the user's: put each to them and wait.\n\nThe session is done when the frontier is empty: every branch of the design tree visited, every fact looked up, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.\n",
      "skillFilePath": ".agents/skills/grilling/SKILL.md"
    },
    {
      "name": "to-spec",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [
        "planning"
      ],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Synthesizes the current conversation and codebase context into a complete specification without running another interview. Confirms testing seams with you and publishes the spec to the configured issue tracker with the `ready-for-agent` label.",
        "produces": "Published specification issue with user stories, implementation decisions, and testing seams",
        "taskGroup": "Planning",
        "externalWrites": [
          "Configured issue tracker (GitHub/GitLab/local .scratch/ spec issue)"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike grill-with-docs, to-spec does not interview you and instead synthesizes already-settled context into a published spec.",
          "Unlike to-tickets, to-spec writes one holistic specification rather than splitting work into vertical-slice tickets."
        ],
        "examples": [
          "/to-spec",
          "/to-spec publish the offline sync specification"
        ],
        "contentHash": "09b2bcedfae54db60dc910fda1c2caa217202101e75e3e6df3cffa6c98ae0995",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: to-spec\ndescription: \"Turn the current conversation into a spec and publish it to the project issue tracker: no interview, just synthesis of what you've already discussed.\"\ndisable-model-invocation: true\n---\n\nThis skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user; just synthesize what you already know.\n\nThe issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.\n\n## Process\n\n1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.\n\n2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.\n\nCheck with the user that these seams match their expectations.\n\n3. Write the spec using the template below, then publish it to the project issue tracker. Apply the `ready-for-agent` triage label - no need for additional triage.\n\n<spec-template>\n\n## Problem Statement\n\nThe problem that the user is facing, from the user's perspective.\n\n## Solution\n\nThe solution to the problem, from the user's perspective.\n\n## User Stories\n\nA LONG, numbered list of user stories. Each user story should be in the format of:\n\n1. As an <actor>, I want a <feature>, so that <benefit>\n\n<user-story-example>\n1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending\n</user-story-example>\n\nThis list of user stories should be extremely extensive and cover all aspects of the feature.\n\n## Implementation Decisions\n\nA list of implementation decisions that were made. This can include:\n\n- The modules that will be built/modified\n- The interfaces of those modules that will be modified\n- Technical clarifications from the developer\n- Architectural decisions\n- Schema changes\n- API contracts\n- Specific interactions\n\nDo NOT include specific file paths or code snippets. They may end up being outdated very quickly.\n\nException: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important ",
      "skillFilePath": ".agents/skills/to-spec/SKILL.md"
    },
    {
      "name": "to-tickets",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [
        "planning"
      ],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Splits a spec, plan, or conversation into vertical tracer-bullet tickets with explicit blocking edges and confirms the breakdown with you. Publishes one issue or local markdown file per ticket in dependency order with the `ready-for-agent` label.",
        "produces": "Dependency-ordered tracer-bullet tickets on the configured issue tracker",
        "taskGroup": "Planning",
        "externalWrites": [
          "Configured issue tracker (GitHub/GitLab issues or .scratch/<feature>/issues/*.md)"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike to-spec, to-tickets splits an approved plan into small executable slices with blocking edges instead of writing the high-level spec.",
          "Unlike wayfinder, to-tickets creates implementation slices rather than decision tickets for foggy exploration."
        ],
        "examples": [
          "/to-tickets #120",
          "/to-tickets split this spec into tracer-bullet tickets"
        ],
        "contentHash": "364e23bd609b2ea5377c72d0e0f2afbdf86555a7a913ed13a01db4ae0bddaf92",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: to-tickets\ndescription: Break a plan, spec, or the current conversation into a set of tracer-bullet tickets, each declaring its blocking edges, published to the configured tracker (edges as text in one file per ticket locally, or native blocking links on a real tracker).\ndisable-model-invocation: true\n---\n\n# To Tickets\n\nBreak a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.\n\nThe issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.\n\n## Process\n\n### 1. Gather context\n\nWork from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.\n\n### 2. Explore the codebase (optional)\n\nIf you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.\n\nLook for opportunities to prefactor the code to make the implementation easier. \"Make the change easy, then make the easy change.\"\n\n### 3. Draft vertical slices\n\nBreak the work into **tracer bullet** tickets.\n\n<vertical-slice-rules>\n\n- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer\n- A completed slice is demoable or verifiable on its own\n- Each slice is sized to fit in a single fresh context window\n- Any prefactoring should be done first\n\n</vertical-slice-rules>\n\nGive each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.\n\n**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green",
      "skillFilePath": ".agents/skills/to-tickets/SKILL.md"
    },
    {
      "name": "implement",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [
        "shipping"
      ],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Implements a spec or ticket in the current session using TDD, frequent typechecking, and targeted test runs. Commits the work, runs code-review, and commits review fixes on top.",
        "produces": "Tested, reviewed commits on the current branch",
        "taskGroup": "Implementation",
        "externalWrites": [
          "Code and test file edits",
          "git commit"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike implement-spec, implement works directly in one session on the current branch instead of orchestrating parallel subagent worktrees across a ticket graph.",
          "Unlike code-review, implement writes code and commits review fixes instead of only reporting findings."
        ],
        "examples": [
          "/implement #42",
          "/implement .scratch/auth/issues/01-login-flow.md"
        ],
        "contentHash": "d1e72f8c403869210c0c7d4b43e5a806f3ec172cfa8a9360f750f73fbbce3424",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: implement\ndescription: \"Implement a piece of work based on a spec or set of tickets.\"\ndisable-model-invocation: true\n---\n\nImplement the work described by the user in the spec or tickets.\n\nIf the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.\n\nBefore you change behaviour, call the Skill tool with \"tdd\".\n\nRun typechecking regularly, single test files regularly, and the full test suite once at the end.\n\nOnce done, commit your work to the current branch.\n\nThen call the Skill tool with \"code-review\" to review all commits made in this session. Commit any fixes on top.\n",
      "skillFilePath": ".agents/skills/implement/SKILL.md"
    },
    {
      "name": "implement-spec",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Executes an entire spec's ticket graph by running parallel implementer subagents in isolated git worktrees and merging them onto one integration branch. Runs a final code-review, fixes issues, updates the PR or closes tickets, and cleans up worktrees.",
        "produces": "Completed integration branch, optional ready PR, and closed spec tickets",
        "taskGroup": "Implementation",
        "externalWrites": [
          "git branch and worktrees",
          "git commit and merge",
          "Issue tracker and pull request updates"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike implement, implement-spec runs a full multi-ticket dependency graph concurrently across subagent worktrees instead of working one ticket in the current session.",
          "Unlike to-tickets, implement-spec builds and merges code rather than drafting and publishing tickets."
        ],
        "examples": [
          "/implement-spec #120",
          "/implement-spec .scratch/search-filters/spec.md"
        ],
        "contentHash": "0c9799a32a3f995606880beef34511a56a6ca512a1e23c26fc29096ee5e228ec",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: implement-spec\ndescription: \"Implement the result of /to-spec and /to-tickets in code.\"\ndisable-model-invocation: true\n---\n\nYou have been provided a spec. This spec should have tickets associated with it, describing how to implement the spec.\n\nThe issue tracker should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.\n\nThe goal is the entire spec implemented on a single **integration branch**, with every ticket resolved the way the issue tracker closes work.\n\nThe tickets are not a list of steps. They are a **task graph** with blocking relationships between them. This means there is always a **frontier** of tickets which are ready to be grabbed.\n\nDelegate all hands-on work, including debugging, to subagents, each started with a fresh context window.\n\nCommunication to and from subagents should be sparse. Communicate primarily through **context pointers**: to the spec, tickets, research notes, and previous commits. Don't duplicate information already available via pointers.\n\n**Implementer subagents** should be run in the background where possible for maximum concurrency.\n\n## Steps\n\n1. Read the spec and tickets to understand the task graph.\n\n2. (optional) Use an **exploration subagent** to conduct any exploration required by the tickets - relevant codebase files or external documentation. Ensure the exploration subagent can save files - it should save its markdown notes in a directory outside the repo, accessible by all future subagents. This lets **implementer subagents** focus on implementation rather than exploration.\n\n3. Create the integration branch. If the issue tracker closes work through PRs, or the user asks for one, open a draft PR after the first merge in step 5 (a branch with no commits ahead of main can't open one), marked as closing the spec and tickets.\n\n4. Use a fresh **implementer subagent** for each ticket, each in its own worktree on its own branch. Each implementer subagent:\n   - confirms its worktree is based on the integration branch before starting, and resets onto it if not;\n   - calls the Skill tool with `tdd` to build the ticket;\n   - merges the integration branch tip into its own branch before reporting done\n\n5. Once an **implementer subagent** completes, merge its work to the integration branch with a **merger subagent**.\n\n6. If this changes the **frontier** of available tickets, kick off more **implementer subagents** to work on the new tickets. This allows for maximum concurrency.\n\n7. Once all tickets are complete, call the Skill tool with `code-review` on the integration branch. Fix a",
      "skillFilePath": ".agents/skills/implement-spec/SKILL.md"
    },
    {
      "name": "code-review",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [
        "shipping"
      ],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Reviews git changes since a fixed point across two separate axes: coding standards and spec compliance. Runs both axes in parallel subagents and reports findings side by side.",
        "produces": "Two-axis Standards and Spec code review report",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike retro, code-review audits code diffs rather than the agent's session environment.",
          "Unlike implement and implement-spec, code-review reports findings without editing code or committing fixes."
        ],
        "examples": [
          "/code-review main",
          "/code-review HEAD~3 docs/specs/auth.md"
        ],
        "contentHash": "803b8176373503f14fb0d805a9551cc0e854be59b54ee8925df8f75c8ad5140c",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: code-review\ndescription: \"Review the changes since a fixed point (commit, branch, tag, or merge-base) along two axes: Standards (does the code follow this repo's documented coding standards?) and Spec (does the code match what the originating issue/spec asked for?). Runs both reviews in parallel sub-agents and reports them side by side. Use when the user wants to review a branch, a PR, work-in-progress changes, or asks to \\\"review since X\\\".\"\n---\n\nTwo-axis review of the changes since a fixed point the user supplies:\n\n- **Standards**: does the code conform to this repo's documented coding standards?\n- **Spec**: does the code faithfully implement the originating issue / spec?\n\nBoth axes run as **parallel sub-agents** so they don't pollute each other's context, then this skill aggregates their findings. Start every sub-agent with a fresh context window.\n\nThe issue tracker should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.\n\n## Process\n\n### 1. Pin the fixed point\n\nWhatever the user said is the fixed point (a commit SHA, branch name, tag, `main`, `HEAD~5`, etc.). If they didn't specify one, ask for it.\n\nThe diff is `git diff --merge-base <fixed-point>` plus the untracked files (`git ls-files --others --exclude-standard`). List the commits with `git log <fixed-point>..HEAD --oneline`.\n\nBefore going further, confirm the fixed point resolves (`git rev-parse <fixed-point>`) and the diff is non-empty. A bad ref or empty diff should fail here, not inside two parallel sub-agents.\n\n### 2. Identify the spec source\n\nLook for the originating spec, in this order:\n\n1. Issue references in the commit messages (`#123`, `Closes #45`, GitLab `!67`, etc.), fetched via the workflow in the tracker doc.\n2. A path the user passed as an argument.\n3. A spec file under `docs/`, `specs/`, or `.scratch/` matching the branch name or feature.\n4. If nothing is found, ask the user where the spec is. If they say there isn't one, the **Spec** sub-agent will skip and report \"no spec available\".\n\n### 3. Identify the standards sources\n\nSearch the repo for every file that documents how code should be written. When `CODING_STANDARDS.md` or `CONTRIBUTING.md` exists, it must be on the list.\n\nOn top of whatever the repo documents, the Standards axis always carries the **smell baseline** below: a fixed set of Fowler code smells (_Refactoring_, ch.3) that applies even when a repo documents nothing. Two rules bind it:\n\n- **The repo overrides.** A documented repo standard always wins; where it endorses something the baseline would flag, suppress the smell",
      "skillFilePath": ".agents/skills/code-review/SKILL.md"
    },
    {
      "name": "pr",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Writes a concise pull request body with the smallest useful visual summary, before/after verification evidence, and merge danger assessment. Uses domain language from GLOSSARY.md and labels one-way versus two-way doors.",
        "produces": "Structured pull request description in Markdown",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike code-review, pr writes the pull request description for reviewers rather than auditing a diff for defects.",
          "Unlike to-spec, pr summarizes completed code changes with evidence rather than specifying unbuilt work."
        ],
        "examples": [
          "/pr write a PR body for the session caching branch",
          "/pr summarize this refactor with a file tree and test evidence"
        ],
        "contentHash": "e827ed738f443d987aa79e401226a53bcc83dd7e8806db20b59fdd8371b9b496",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: pr\ndescription: \"Use when writing a PR body.\"\nmetadata:\n  credits:\n    skill: show-me\n    author: Dex Horthy\n    organisation: Humanlayer\n    url: \"https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md\"\n---\n\nUse this template for writing the PR body:\n\n```markdown\n## Summary\n\n<diagram, diff-sketch, or tree>\n\n## Evidence\n\n- **Before:** <screenshot/output/failing test run>\n  **After:** <screenshot/output/passing test run>\n\n## Merge Danger\n\n**Door:** <one-way or two-way>\n\n<optional: description>\n\n**Blast Radius:** <one-word description>\n\n<optional: potential ramifications of merge>\n```\n\n## Sections\n\nSkip all preambles and keep prose brief. Use the user's domain language from `GLOSSARY.md`.\n\n### Summary\n\nPick the smallest view that makes the key point clear.\n\n- Show logic or an algorithm as pseudocode:\n\n```text\non(save)\n  if content is unchanged\n    return cached result\n  write new content\n  return fresh result\n```\n\n- Show runtime control flow as a call tree:\n\n```text\nsubmitForm\n  createSession\n    persistPrompt\n    launchAgent\n  navigateToSession\n```\n\n- Show UI structure as a component tree, including state and module boundaries that matter:\n\n```text\n<SessionPage> (apps/example/src/routes/session.tsx)\n  useSessionEvents()\n  <SessionToolbar>\n    <RunSkillButton> (packages/ui)\n```\n\n- Show file responsibility or a broad refactor as a shallow file tree:\n\n```text\nsrc/\n├── commands/       # parses user actions\n├── sessions/       # owns session state\n└── transport/      # sends API requests\n```\n\n- Show component interaction, control flow, or data flow with Mermaid:\n\n```mermaid\nsequenceDiagram\n    participant User\n    participant UI\n    participant Daemon\n    User->>UI: choose command\n    UI->>Daemon: send expanded prompt\n    Daemon-->>UI: stream result\n```\n\n- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.\n\nFor a component change:\n\n```diff\n <SessionPage>\n   useSessionEvents()\n   <SessionToolbar>\n+    <RunSkillButton />\n   <SessionTimeline>\n+    <SkillResultCard />\n```\n\nFor a file-layout change:\n\n```diff\n src/\n ├── commands/\n+│   └── show-me.ts       # expands the slash command\n ├── sessions/\n-└── transport.ts\n+└── transport/\n+    ├── client.ts\n+    └── stream.ts\n```\n\nFor a call-tree or call-stack change:\n\n```diff\n submitForm\n   createSession\n     persistPrompt\n+    expandSkillMention\n     launchAgent\n-  navigateToSession\n+  navigateToSession\n+    subscribeToEvents\n```\n\nFor a state or control-flow change:\n\n```diff\n on(save)\n-  write content\n+  if conten",
      "skillFilePath": ".agents/skills/pr/SKILL.md"
    },
    {
      "name": "diagnosing-bugs",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Diagnoses hard bugs and performance regressions by building a fast, deterministic failing feedback loop first. Minimizes the reproduction and ranks hypotheses before testing fixes.",
        "produces": "Minimal deterministic reproduction loop and bug diagnosis",
        "taskGroup": "Debugging",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike triage, diagnosing-bugs isolates a concrete failure instead of classifying issues on a tracker.",
          "Unlike prototype, diagnosing-bugs builds a failing reproduction harness rather than exploring a new UI or state design."
        ],
        "examples": [
          "/diagnosing-bugs checkout fails intermittently under load",
          "/diagnosing-bugs debug the 10x slowdown on search queries"
        ],
        "contentHash": "716dab3930a1b394717bc65e563720f84441b966da075e07a5404e5d533a4a96",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: diagnosing-bugs\ndescription: Diagnosis loop for hard bugs and performance regressions. Use when the user says \"diagnose\"/\"debug this\", or reports something broken/throwing/failing/slow.\n---\n\n# Diagnosing Bugs\n\nA discipline for hard bugs. Skip phases only when explicitly justified.\n\nWhen exploring the codebase, read `GLOSSARY.md` (if it exists) to get a clear mental model of the relevant modules, and check ADRs in the area you're touching.\n\n## Redact\n\nThis skill has you show commands, outputs and captured artifacts. **Redact every secret first**: write `<REDACTED>` in its place. Build loops against env vars, so the credential stays in the environment rather than in what you show. Captured artifacts carry auth headers: quote only the lines that carry the signal.\n\nIf the redacted output is not enough to diagnose the bug, say so and ask the user.\n\n## Phase 1: Build a feedback loop\n\n**This is the skill.** Everything else is mechanical. If you have a **tight** pass/fail signal for the bug (one that goes red on _this_ bug), you will find the cause; bisection, hypothesis-testing, and instrumentation all just consume it. If you don't have one, no amount of staring at code will save you.\n\nSpend disproportionate effort here. **Be aggressive. Be creative. Refuse to give up.**\n\n### Ways to construct one, in roughly this order\n\n1. **Failing test** at whatever seam reaches the bug: unit, integration, e2e.\n2. **Curl / HTTP script** against a running dev server.\n3. **CLI invocation** with a fixture input, diffing stdout against a known-good snapshot.\n4. **Headless browser script** (Playwright / Puppeteer) that drives the UI and asserts on DOM/console/network.\n5. **Replay a captured trace.** Save a real network request / payload / event log to disk; replay it through the code path in isolation.\n6. **Throwaway harness.** Spin up a minimal subset of the system (one service, mocked deps) that exercises the bug code path with a single function call.\n7. **Property / fuzz loop.** If the bug is \"sometimes wrong output\", run 1000 random inputs and look for the failure mode.\n8. **Bisection harness.** If the bug appeared between two known states (commit, dataset, version), automate \"boot at state X, check, repeat\" so you can `git bisect run` it.\n9. **Differential loop.** Run the same input through old-version vs new-version (or two configs) and diff outputs.\n10. **HITL bash script.** Last resort. If a human must click, drive _them_ with `scripts/hitl-loop.template.sh` so the loop is still structured. Captured output feeds back to you.\n\nBuild the right feedback loop, and t",
      "skillFilePath": ".agents/skills/diagnosing-bugs/SKILL.md"
    },
    {
      "name": "domain-modeling",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Sharpens a project's domain language by challenging fuzzy or overloaded terms during design. Updates GLOSSARY.md inline and writes ADRs for hard-to-reverse trade-offs.",
        "produces": "GLOSSARY.md entries and docs/adr/ records",
        "taskGroup": "Architecture",
        "externalWrites": [
          "GLOSSARY.md",
          "docs/adr/*.md"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike grill-with-docs, domain-modeling focuses on terminology and ADRs without driving the structured grilling interview loop.",
          "Unlike codebase-design, domain-modeling defines domain concepts rather than module interfaces and seams."
        ],
        "examples": [
          "/domain-modeling clarify Account versus Customer versus User",
          "/domain-modeling record an ADR for event-sourced orders"
        ],
        "contentHash": "b5709b849e641d6ac552d061b06f870e8bc506a14569b3d97acf340ca0cde556",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: domain-modeling\ndescription: Build and sharpen a project's domain model. Use when discussing codebase terminology, writing or editing a GLOSSARY.md, or recording or editing an ADR.\n---\n\n# Domain Modeling\n\nActively build and sharpen the project's domain model as you design. This is the *active* discipline: challenging terms, inventing edge-case scenarios, and writing the glossary and decisions down the moment they crystallise. (Merely *reading* `GLOSSARY.md` for vocabulary is not this skill: that's a one-line habit any skill can do. This skill is for when you're changing the model, not just consuming it.)\n\n## File structure\n\nMost repos have a single [bounded context](https://martinfowler.com/bliki/BoundedContext.html), in the DDD sense:\n\n```\n/\n├── GLOSSARY.md\n├── docs/\n│   └── adr/\n│       ├── 0001-event-sourced-orders.md\n│       └── 0002-postgres-for-write-model.md\n└── src/\n```\n\nIf a `GLOSSARY-MAP.md` exists at the root, the repo has multiple contexts. The map points to where each one lives:\n\n```\n/\n├── GLOSSARY-MAP.md\n├── docs/\n│   └── adr/                          ← system-wide decisions\n├── src/\n│   ├── ordering/\n│   │   ├── GLOSSARY.md\n│   │   └── docs/adr/                 ← context-specific decisions\n│   └── billing/\n│       ├── GLOSSARY.md\n│       └── docs/adr/\n```\n\nCreate files lazily: only when you have something to write. If no `GLOSSARY.md` exists, create one when the first term is resolved. If no `docs/adr/` exists, create it when the first ADR is needed.\n\n## During the session\n\n### Challenge against the glossary\n\nWhen the user uses a term that conflicts with the existing language in `GLOSSARY.md`, call it out immediately. \"Your glossary defines 'cancellation' as X, but you seem to mean Y. Which is it?\"\n\n### Sharpen fuzzy language\n\nWhen the user uses vague or overloaded terms, propose a precise canonical term. \"You're saying 'account': do you mean the Customer or the User? Those are different things.\"\n\n### Qualify generic nouns\n\nWhen a generic noun (action, event, status, type) would mean two things in one context, **qualify** it with the concept that owns it: **Message Action**, not **Action**. Across contexts, leave it bare: the context already **qualifies** it.\n\n### Discuss concrete scenarios\n\nWhen domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.\n\n### Cross-reference with code\n\nWhen the user states how something works, check whether the code agrees. If you find a contradiction, surface it",
      "skillFilePath": ".agents/skills/domain-modeling/SKILL.md"
    },
    {
      "name": "codebase-design",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Defines shared vocabulary and principles for designing deep modules with small interfaces and clean seams. Guides interface design for caller leverage, maintainer locality, and testability.",
        "produces": null,
        "taskGroup": "Architecture",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike improve-codebase-architecture, codebase-design supplies design vocabulary rather than scanning a repo and building an HTML report.",
          "Unlike domain-modeling, codebase-design shapes module interfaces and seams instead of domain terminology and ADRs.",
          "Unlike setup-ts-deep-modules, codebase-design teaches principles without installing dependency-cruiser rules."
        ],
        "examples": [
          "/codebase-design simplify the billing module interface",
          "/codebase-design pick the seam for payment gateways"
        ],
        "contentHash": "fc9228ccdbc2e95b76f3552cfbb39018c1d4b5ba9d0c977071f9de1c79f5ead1",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: codebase-design\ndescription: Shared vocabulary for designing deep modules. Use when the user wants to design or improve a module's interface, find deepening opportunities, decide where a seam goes, make code more testable or AI-navigable, or when another skill needs the deep-module vocabulary.\n---\n\n# Codebase Design\n\nDesign **deep modules**: a lot of behaviour behind a small interface, placed at a clean seam, testable through that interface. Use this language and these principles wherever code is being designed or restructured. The aim is leverage for callers, locality for maintainers, and testability for everyone.\n\n## Glossary\n\nUse these terms exactly: don't substitute \"component,\" \"service,\" \"API,\" or \"boundary.\" Consistent language is the whole point.\n\n**Module**: anything with an interface and an implementation. Deliberately scale-agnostic: a function, class, package, or tier-spanning slice. _Avoid_: unit, component, service.\n\n**Interface**: everything a caller must know to use the module correctly: the type signature, but also invariants, ordering constraints, error modes, required configuration, and performance characteristics. _Avoid_: API, signature (too narrow, they refer only to the type-level surface).\n\n**Implementation**: what's inside a module, its body of code. Distinct from **Adapter**: a thing can be a small adapter with a large implementation (a Postgres repo) or a large adapter with a small implementation (an in-memory fake). Reach for \"adapter\" when the seam is the topic; \"implementation\" otherwise.\n\n**Depth**: leverage at the interface. The amount of behaviour a caller (or test) can exercise per unit of interface they have to learn. A module is **deep** when a large amount of behaviour sits behind a small interface, **shallow** when the interface is nearly as complex as the implementation.\n\n**Seam** _(Michael Feathers)_: a place where you can alter behaviour without editing in that place; the *location* at which a module's interface lives. Where to put the seam is its own design decision, distinct from what goes behind it. _Avoid_: boundary (overloaded with DDD's bounded context).\n\n**Adapter**: a concrete thing that satisfies an interface at a seam. Describes *role* (what slot it fills), not substance (what's inside).\n\n**Leverage**: what callers get from depth. More capability per unit of interface they learn. One implementation pays back across N call sites and M tests.\n\n**Locality**: what maintainers get from depth. Change, bugs, knowledge, and verification concentrate in one place rather than spreading across callers. Fix",
      "skillFilePath": ".agents/skills/codebase-design/SKILL.md"
    },
    {
      "name": "retro",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "missing",
      "explanation": null,
      "rawMarkdown": "---\nname: retro\ndescription: \"Conduct a retrospective on a coding session.\"\ndisable-model-invocation: true\n---\n\nThe user has asked for a **retrospective**. You are suggesting improvements to the coding agent's **environment** to improve future runs.\n\n## Steps\n\n1. Call the Skill tool with `writing-for-agents` for the style guide to steering files.\n\n2. Read the primary sources for the session the user specifies. This may mean searching through session logs on this machine. If the user doesn't specify a session, default to the current one.\n\n3. Look for candidates for improvement in these categories.\n\n- **Navigation**: how easy was it for the agent to find the right files? Are there hidden dependencies between files? Would a **navigation pointer** make it easier? _Use when_ the session took a long time to find a piece of information.\n- **Automated checks**: are there automated checks that could catch errors the agent made? Linting, typing, tests, filesystem linters? Read the repo's own check command first (its `package.json`/build-tool `lint`/`check` scripts, its CI workflow), so a check that already exists but sits unwired or silently broken is the finding, not a reinvention. A repo with no **guardrail** (no pre-commit hook and no CI job running its lint/typecheck/test command) is itself a finding: an un-linted repo is a standing missed opportunity, not a neutral default. _Use when_ the agent made a mistake an automated check could have caught, or the repo has no guardrail at all.\n- **Coding standards**: should the **reviewer agent** be given a new rule to enforce? Should an existing rule be removed or clarified? Classify the violation first: a **mechanical** one (a fixed syntactic pattern, a banned API, an import shape, a file-location rule) gets a deterministic check, full stop: a custom rule in the repo's own linter, a new pre-commit hook, or a new CI job, whichever the repo's language and existing guardrail make cheapest. Default to building the check over writing the rule. Reserve `CODING_STANDARDS.md` for genuine **judgement calls** (cross-file consistency, \"matches the surrounding style,\" anything no guardrail could ever substitute for). _Use when_ the reviewer agent failed to catch a mistake.\n- **Global AGENTS.md**: are there any steering instructions that should be moved to coding standards (or automated checks) instead? _Use when_ the AGENTS.md file is particularly large - in the repo OR the user's global scope.\n- **Tool economy**: did the agent make expensive tool calls that could be streamlined? Is there any custom tooling (CLI's, MCP's) that is",
      "skillFilePath": ".agents/skills/retro/SKILL.md"
    },
    {
      "name": "wayfinder",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "stale",
      "explanation": {
        "summary": "Plans a large, multi-session effort as a shared map issue with child decision tickets (`research`, `prototype`, `grilling`, `task`) on your issue tracker. Resolves decisions one at a time to clear fog of war until the effort is ready for `/to-spec`.",
        "produces": "Wayfinder map issue and linked decision tickets on the configured issue tracker",
        "taskGroup": "Planning",
        "externalWrites": [
          "Configured issue tracker (map issue, child decision tickets, labels, assignments, comments)"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike grill-with-docs, wayfinder spans multiple sessions with tracker-backed decision tickets instead of one continuous interview.",
          "Unlike to-tickets, wayfinder produces decision tickets that resolve uncertainty rather than implementation slices."
        ],
        "examples": [
          "/wayfinder chart our multi-tenant migration",
          "/wayfinder resume the map and claim the next frontier decision"
        ],
        "contentHash": "df06286369e629db5098182ee16ea83a4ac0acc383ea32202fba95159a472ed0",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: wayfinder\ndescription: Plan a huge chunk of work (more than one agent session can hold) as a shared map of decision tickets on your issue tracker, and resolve them one at a time until the way to the destination is clear.\ndisable-model-invocation: true\n---\n\nA loose idea has arrived, too big for one agent session, and wrapped in fog: the way from here to the **destination** isn't visible yet. Wayfinding is about finding that way, not charging at the destination. This skill charts the way as a **shared map** on the repo's issue tracker, then works its **decision tickets** (questions whose resolution is a decision, not slices of a build to execute) one at a time until the route is clear.\n\nThe destination varies per effort, and naming it is the first act of charting: it shapes every ticket. It might be a spec to hand off and iterate on, a decision to lock before planning starts, or a change made in place like a data-structure migration. The map is domain-agnostic: engineering work, course content, whatever fits the shape.\n\n## Plan, don't do\n\nWayfinder is **planning** by default: each ticket resolves a decision, and the map is done when the way is clear, with nothing left to decide before someone goes and does the thing. The pull to just do the work is usually the signal you've reached the edge of the map and it's time to hand off. An effort can override this in its **Notes**, carrying execution into the map itself, but absent that, produce decisions, not deliverables.\n\n## Refer by name\n\nEvery map and ticket is an issue, so it has a **name**: its title. In everything the human reads (narration, the map's Decisions-so-far), refer to it by that name, never by a bare id, number, or slug. A wall of `#42, #43, #44` is illegible; names read at a glance. The id and URL don't vanish; a name wraps its link, but they ride _inside_ the name, never stand in for it.\n\n## The Map\n\nThe map is a single issue on this repo's issue tracker, labelled `wayfinder:map`, the canonical artifact. Its tickets are child issues of the map.\n\nThe map is an **index**, not a store. It lists the decisions made and points at the tickets that hold their detail; a decision lives in exactly one place, its ticket, so the map never restates it, only gists it and links.\n\n**Where the map, its child tickets, blocking, and frontier queries physically live is tracker-specific.** The issue tracker should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`. Consult the tracker doc's \"Wayfinding operations\" section for how _this_ repo expresses them. If no tracker ha",
      "skillFilePath": ".agents/skills/wayfinder/SKILL.md"
    },
    {
      "name": "spec-driven-development",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Creates human-reviewed specifications before coding, starting with a capability map when a request bundles multiple modules. Surfaces assumptions early and defines objectives, commands, boundaries, and acceptance criteria.",
        "produces": "Capability map (spec/capability-map.md) and module specification files (spec/SPEC-<module>.md)",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Gated workflow requiring human review after capability map, spec, plan, and implementation phases"
        ],
        "differences": [
          "Writes formal specifications once direction is chosen, whereas interview-me clarifies vague intent and idea-refine explores concept variations.",
          "Defines what to build and why, whereas planning-and-task-breakdown slices the spec into ordered tasks and constraint-driven-development locks numeric quality thresholds."
        ],
        "examples": [
          "/spec-driven-development design a REST API and spec for team task management",
          "/spec-driven-development build a capability map for identity, billing, and notifications"
        ],
        "contentHash": "154548242c0bb5edd55a93e55d07b9ea00f3d252490d27397e3adb940897913d",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: spec-driven-development\ndescription: Creates specs before coding. Use when starting a new project, feature, or significant change and no specification exists yet. Use when drafting a PRD or requirements document with objectives and scope, or when requirements are unclear, ambiguous, or only exist as a vague idea. Use when a single requirement spans several independently testable capabilities and needs decomposing into a capability map of modules before specifying. Use when evolving a shipped spec — scoping a V1, deferring ideas to a V2 backlog, or writing a follow-up spec for a change to an existing feature.\n---\n\n# Spec-Driven Development\n\n## Overview\n\nWrite a structured specification before writing any code. The spec is the shared source of truth between you and the human engineer — it defines what we're building, why, and how we'll know it's done. Code without a spec is guessing.\n\n## When to Use\n\n- Starting a new project or feature\n- Requirements are ambiguous or incomplete\n- The change touches multiple files or modules\n- You're about to make an architectural decision\n- The task would take more than 30 minutes to implement\n\n**When NOT to use:** Single-line fixes, typo corrections, or changes where requirements are unambiguous and self-contained.\n\n## The Gated Workflow\n\nSpec-driven development has four phases, preceded by a scope check (Phase 0) that activates only when one request bundles several independently testable capabilities. Do not advance to the next phase until the current one is validated.\n\n```\nSPECIFY ──→ PLAN + TASKS ──→ IMPLEMENT\n   │             │               │\n   ▼             ▼               ▼\n Human         Human           Human\n reviews       reviews         reviews\n```\n\n### Phase 0: Scope Check\n\nMost requests describe one capability. If this one does, skip this phase and go straight to Specify — Phase 0 exists for the exception, not the rule, and it puts no hierarchy on single-capability features.\n\n**Detection.** Decompose before specifying when a single requirement bundles several independently testable capabilities:\n\n- The requirement names distinct capabilities with their own consumers or data (e.g. identity, billing, notifications, reporting)\n- Acceptance criteria cluster into groups that could ship and be verified separately\n- One capability could be cut or replaced without rewriting the others' requirements\n\n**Propose a capability map before writing any spec.** Small and reviewable — a module table plus a build order, not a project plan:\n\n```markdown\n# Capability Map: [Initiative Name]\n\n| Module id | Responsibility",
      "skillFilePath": ".agents/skills-disabled/spec-driven-development/SKILL.md"
    },
    {
      "name": "test-driven-development",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Drives logic changes and bug fixes with a strict red-green-refactor loop using the repository's own test runner. Writes a failing test first, implements minimal passing code second, and refactors while green.",
        "produces": "Failing-first automated tests and verified production code",
        "taskGroup": "Testing",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Proves code behavior with automated unit and integration tests before coding, whereas browser-testing-with-devtools verifies live browser DOM and network state.",
          "Enforces test-first implementation discipline, whereas debugging-and-error-recovery diagnoses existing broken tests or runtime failures."
        ],
        "examples": [
          "/test-driven-development implement createTask using red-green-refactor",
          "/test-driven-development reproduce this rounding bug with a failing test before fixing it"
        ],
        "contentHash": "5267ab8a14f7992de3e19db0498f49f7b187d3c7363243256df46e54b8f7c241",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: test-driven-development\ndescription: Drives development with tests using the red-green-refactor loop. Use when implementing any logic, fixing any bug, or changing any behavior. Use when you need to prove that code works, when a bug report arrives, or when you're about to modify existing functionality. Use when asked to add tests to a function, fix a bug in it or change its behavior, even when the code is pasted inline, the request does not mention tests and the answer looks obvious from reading it. The skill writes the failing test first and changes the function second, never the change alone.\n---\n\n# Test-Driven Development\n\n## Overview\n\nWrite a failing test before writing the code that makes it pass. For bug fixes, reproduce the bug with a test before attempting a fix. Tests are proof — \"seems right\" is not done. A codebase with good tests is an AI agent's superpower; a codebase without tests is a liability.\n\n## When to Use\n\n- Implementing any new logic or behavior\n- Fixing any bug (the Prove-It Pattern)\n- Modifying existing functionality\n- Adding edge case handling\n- Any change that could break existing behavior\n\n**When NOT to use:** Pure configuration changes, documentation updates, or static content changes that have no behavioral impact.\n\n**Related:** For browser-based changes, combine TDD with runtime verification using Chrome DevTools MCP — see the Browser Testing section below.\n\n## Discover the Stack First\n\nThe TDD cycle is universal; the commands are not. Before writing the first test, discover how *this* repository tests, and use its commands for every RED, GREEN, and verification step:\n\n- **Language and build system** — `package.json`, `pom.xml`/`build.gradle`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `Gemfile`, a `Makefile`\n- **Checked-in wrappers** — prefer `./gradlew`, `./mvnw`, `make test`, or a repo script over globally installed tools\n- **Test framework and configuration** — and how it runs a single focused test vs the full suite\n- **Existing conventions** — where tests live, how files are named, what patterns neighboring tests follow\n- **Documented commands and test policy** — check repository instructions such as `AGENTS.md`, README, and CONTRIBUTING, along with CI workflows, for which checks run and when\n\nRun the repository's focused-test command during the loop. Follow the repository's test policy for when to run the full suite, using its own test command. Run the full suite before completion when the policy leaves timing unspecified. If the full suite is deferred to CI or awaits an explicit request, report which focused c",
      "skillFilePath": ".agents/skills-disabled/test-driven-development/SKILL.md"
    },
    {
      "name": "frontend-ui-engineering",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Builds accessible, responsive, production-quality UI components and pages using composition and separated container-presenter patterns. Verifies output with the project's existing test, lint, and type-check tools.",
        "produces": "Colocated UI components, hooks, types, and component tests",
        "taskGroup": "Implementation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Constructs new UI components and layouts, whereas accessibility-engineering audits and remediates existing interfaces for WCAG 2.2 AA compliance.",
          "Focuses on frontend architecture and craft, whereas incremental-implementation governs vertical slicing across the full stack."
        ],
        "examples": [
          "/frontend-ui-engineering build a responsive TaskList component with loading and empty states",
          "/frontend-ui-engineering refactor this over-configured Card component to use composition"
        ],
        "contentHash": "0d038b2268a230eadc6e5dbc5849e544c49832f0d75f4b9e9970786c6c6ae217",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: frontend-ui-engineering\ndescription: Builds production-quality, accessible, responsive user-facing UIs. Use when building or modifying interfaces and pages, creating components, implementing layouts, meeting WCAG accessibility requirements, managing state, or when the output needs to look and feel production-quality rather than AI-generated.\n---\n\n# Frontend UI Engineering\n\n## Overview\n\nBuild production-quality user interfaces that are accessible, performant, and visually polished. The goal is UI that looks like it was built by a design-aware engineer at a top company — not like it was generated by an AI. This means real design system adherence, proper accessibility, thoughtful interaction patterns, and no generic \"AI aesthetic.\"\n\n## When to Use\n\n- Building new UI components or pages\n- Modifying existing user-facing interfaces\n- Implementing responsive layouts\n- Adding interactivity or state management\n- Fixing visual or UX issues\n\n## Verify With What the Project Has\n\nRun the project's own test, type-check, or lint commands. Don't install a framework, test runner, or type checker just to check your work; if the project has none, review the code against the [Verification](#verification) list and say what you could not run.\n\n## Component Architecture\n\n### File Structure\n\nColocate everything related to a component:\n\n```\nsrc/components/\n  TaskList/\n    TaskList.tsx          # Component implementation\n    TaskList.test.tsx     # Tests\n    TaskList.stories.tsx  # Storybook stories (if using)\n    use-task-list.ts      # Custom hook (if complex state)\n    types.ts              # Component-specific types (if needed)\n```\n\n### Component Patterns\n\n**Prefer composition over configuration:**\n\n```tsx\n// Good: Composable\n<Card>\n  <CardHeader>\n    <CardTitle>Tasks</CardTitle>\n  </CardHeader>\n  <CardBody>\n    <TaskList tasks={tasks} />\n  </CardBody>\n</Card>\n\n// Avoid: Over-configured\n<Card\n  title=\"Tasks\"\n  headerVariant=\"large\"\n  bodyPadding=\"md\"\n  content={<TaskList tasks={tasks} />}\n/>\n```\n\n**Keep components focused:**\n\n```tsx\n// Good: Does one thing\nexport function TaskItem({ task, onToggle, onDelete }: TaskItemProps) {\n  return (\n    <li className=\"flex items-center gap-3 p-3\">\n      <Checkbox checked={task.done} onChange={() => onToggle(task.id)} />\n      <span className={task.done ? 'line-through text-muted' : ''}>{task.title}</span>\n      <Button variant=\"ghost\" size=\"sm\" onClick={() => onDelete(task.id)}>\n        <TrashIcon />\n      </Button>\n    </li>\n  );\n}\n```\n\n**Separate data fetching from presentation:**\n\n```tsx\n// Container: handles data\nexport fun",
      "skillFilePath": ".agents/skills-disabled/frontend-ui-engineering/SKILL.md"
    },
    {
      "name": "accessibility-engineering",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Audits existing user interfaces for WCAG 2.2 AA conformance with axe-core, pa11y, and manual checks. Triages verified violations and fixes them with semantic HTML and ARIA.",
        "produces": "Accessibility audit reports (./a11y-reports/axe.json) and remediated UI code",
        "taskGroup": "Accessibility",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Requires a running UI URL and npx to run pinned @axe-core/cli and pa11y",
          "Manual keyboard, VoiceOver or NVDA, and visual checks are required for full conformance",
          "Applies to user-facing interfaces only, not backend or CLI code"
        ],
        "differences": [
          "Audits and fixes existing UIs, whereas frontend-ui-engineering builds new components and layouts.",
          "Focuses on WCAG 2.2 AA compliance, whereas browser-testing-with-devtools covers general runtime DOM, console, and network inspection."
        ],
        "examples": [
          "/accessibility-engineering audit http://localhost:3000 before release",
          "/accessibility-engineering triage and fix our axe-core contrast violations"
        ],
        "contentHash": "a97038aaa8d87bb08bc3b4b846e6ce59acf7665ebf923ca1822ee65524964753",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: accessibility-engineering\ndescription: Audits existing interfaces for WCAG 2.2 AA conformance and remediates the violations found. Use when auditing a page or component for accessibility, running axe-core or pa11y, triaging a11y violations, or checking screen reader and contrast issues before shipping.\n---\n\n# Accessibility Engineering\n\n## Overview\n\nAccessibility is not a polish step — it's a legal requirement in many jurisdictions, an engineering quality standard, and a prerequisite for shipping. This skill audits existing interfaces, triages the findings, and remediates verified violations. The goal is WCAG 2.2 AA compliance supported by automated tools and manual testing.\n\n## When to Use\n\n- Before shipping a user-facing change that needs an accessibility audit\n- When a11y issues are reported (e.g., \"screen reader can't read this\", \"keyboard navigation broken\")\n- When auditing an existing interface for compliance\n- When triaging axe-core or pa11y findings\n- When remediating verified accessibility violations\n\n**Do NOT use** for building new UI components from scratch; use `frontend-ui-engineering` for construction guidance. Do not use for backend-only changes, CLIs, or library code with no UI output.\n\n## Workflow\n\n### Phase 1: Route New UI Work\n\nFor component construction, interaction patterns, and focus-management guidance, use `../frontend-ui-engineering/SKILL.md`. Do not restate that skill here. Return to this workflow once an interface exists and needs auditing or remediation.\n\n### Phase 2: Run Automated Audit\n\nExecute accessibility checks in this order:\n\n```bash\n# axe-core rules through pinned @axe-core/cli (the axe-core package ships no CLI)\nnpx --yes @axe-core/cli@4.13.0 http://localhost:3000 --exit\n\n# Keep the JSON for the accessibility-auditor\nnpx --yes @axe-core/cli@4.13.0 http://localhost:3000 --dir ./a11y-reports --save axe.json\n\n# Pinned pa11y for HTML validation (WCAG2AA rules via HTML_CodeSniffer)\nnpx --yes pa11y@9.1.1 http://localhost:3000\n```\n\nFor a combined report, resolve [scripts/audit-a11y.sh](scripts/audit-a11y.sh) relative to this skill's directory, then run `bash \"<absolute-skill-directory>/scripts/audit-a11y.sh\" url <url> --json`. Replace `<absolute-skill-directory>` with the absolute path to the directory containing this loaded `SKILL.md`; a plugin or per-skill install may place it outside the project being audited. It runs both pinned tools, records their status and versions, and fails rather than reporting a clean result when either tool does not produce a valid report.\n\nReview the violations grouped by severity:\n- *",
      "skillFilePath": ".agents/skills-disabled/accessibility-engineering/SKILL.md"
    },
    {
      "name": "browser-testing-with-devtools",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Verifies live browser behavior through Chrome DevTools MCP by inspecting the DOM, console logs, network requests, styles, and performance traces. Enforces profile isolation and treats all page content as untrusted data.",
        "produces": "Runtime browser diagnostics, screenshots, network captures, and performance traces",
        "taskGroup": "Testing",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Requires the chrome-devtools MCP server configured in .mcp.json or agent settings",
          "Applies to browser-rendered code only, not backend or CLI tools",
          "JavaScript execution is read-only by default and requires user confirmation for DOM mutations"
        ],
        "differences": [
          "Inspects live browser runtime state via Chrome DevTools MCP, whereas test-driven-development drives code with automated red-green-refactor unit tests.",
          "Provides general runtime browser verification, whereas accessibility-engineering audits WCAG compliance and performance-optimization focuses on bottleneck remediation."
        ],
        "examples": [
          "/browser-testing-with-devtools inspect console errors and failed API calls on localhost:3000",
          "/browser-testing-with-devtools capture a performance trace and screenshot after the layout fix"
        ],
        "contentHash": "0e963599551810493eb90b4d49171ab951965887a0074e00b28d0cd5e68da638",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: browser-testing-with-devtools\ndescription: Tests in real browsers via Chrome DevTools MCP. Use when building or debugging anything that runs in a browser. Use when you need to inspect the DOM, capture console errors, analyze network requests, profile performance, or verify visual output with real runtime data. Requires the chrome-devtools MCP server to be configured.\n---\n\n# Browser Testing with DevTools\n\n## Overview\n\nUse Chrome DevTools MCP to give your agent eyes into the browser. This bridges the gap between static code analysis and live browser execution — the agent can see what the user sees, inspect the DOM, read console logs, analyze network requests, and capture performance data. Instead of guessing what's happening at runtime, verify it.\n\n## When to Use\n\n- Building or modifying anything that renders in a browser\n- Debugging UI issues (layout, styling, interaction)\n- Diagnosing console errors or warnings\n- Analyzing network requests and API responses\n- Profiling performance (Core Web Vitals, paint timing, layout shifts)\n- Verifying that a fix actually works in the browser\n- Automated UI testing through the agent\n\n**When NOT to use:** Backend-only changes, CLI tools, or code that doesn't run in a browser.\n\n## Setting Up Chrome DevTools MCP\n\n### Installation\n\nAdd the following to your project's `.mcp.json` or Claude Code settings:\n\n```json\n{\n  \"mcpServers\": {\n    \"chrome-devtools\": {\n      \"command\": \"npx\",\n      \"args\": [\"-y\", \"chrome-devtools-mcp@latest\", \"--isolated\"]\n    }\n  }\n}\n```\n\n`-y` skips the npx install confirmation. By default the server launches Chrome with its own dedicated profile (under `~/.cache/chrome-devtools-mcp/`), separate from your personal browser; `--isolated` goes one step further and uses a temporary profile that is wiped when the browser closes. This is the right setup for most testing.\n\nThere is also `--autoConnect` (Chrome 144+, requires enabling remote debugging via `chrome://inspect/#remote-debugging`), which attaches the agent to your **running** Chrome instead. Only use it when the test genuinely needs your logged-in state — see Profile Isolation under Security Boundaries first.\n\n### Available Tools\n\nChrome DevTools MCP provides these capabilities:\n\n| Tool | What It Does | When to Use |\n|------|-------------|-------------|\n| **Screenshot** | Captures the current page state | Visual verification, before/after comparisons |\n| **DOM Inspection** | Reads the live DOM tree | Verify component rendering, check structure |\n| **Console Logs** | Retrieves console output (log, warn, error) | Diagnose errors, verify l",
      "skillFilePath": ".agents/skills-disabled/browser-testing-with-devtools/SKILL.md"
    },
    {
      "name": "security-and-hardening",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Threat-models trust boundaries with STRIDE and enforces input validation, parameterized queries, output encoding, authorization checks, and secure sessions. Audits lockfile dependencies and requires human approval for sensitive auth or data changes.",
        "produces": "STRIDE threat model, abuse-case tests, and hardened application code",
        "taskGroup": "Security",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Requires human approval before modifying authentication, PII storage, external integrations, CORS, file uploads, rate limiting, or roles"
        ],
        "differences": [
          "Performs deep threat modeling and vulnerability hardening, whereas code-review-and-quality checks security briefly as one of five review axes.",
          "Secures code and dependencies during development, whereas shipping-and-launch verifies security readiness as part of a pre-launch checklist."
        ],
        "examples": [
          "/security-and-hardening threat-model and harden our login and session cookie flow",
          "/security-and-hardening audit our file upload endpoint and lockfile vulnerabilities"
        ],
        "contentHash": "28f8eabb24df6a155a579fd26995ab03bf75f7d48e2a56e1f34ce0b208ce7f5b",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: security-and-hardening\ndescription: Hardens code against vulnerabilities. Use when auditing an input handler for vulnerabilities, when handling user input, authentication, data storage, or external integrations, or when checking a login flow is safe against the OWASP Top Ten. Use when building any feature that accepts untrusted data, manages user sessions or session cookies, or interacts with third-party services. Use when auditing dependencies for known vulnerabilities, triaging package-manager audit findings, or assessing supply-chain risk in a new package. Use when personal data or privacy compliance (GDPR, CCPA) is involved.\n---\n\n# Security and Hardening\n\n## Overview\n\nSecurity-first development practices for web applications. Treat every external input as hostile, every secret as sacred, and every authorization check as mandatory. Security isn't a phase — it's a constraint on every line of code that touches user data, authentication, or external systems.\n\n## When to Use\n\n- Building anything that accepts user input\n- Implementing authentication or authorization\n- Storing or transmitting sensitive data\n- Integrating with external APIs or services\n- Adding file uploads, webhooks, or callbacks\n- Handling payment or PII data\n\n## Process: Threat Model First\n\nControls bolted on without a threat model are guesses. Before hardening, spend five minutes thinking like an attacker:\n\n1. **Map the trust boundaries.** Where does untrusted data cross into your system? HTTP requests, form fields, file uploads, webhooks, third-party APIs, message queues, and **LLM output** — plus the local values that look internal because the OS handed them to you: another process's command line or environment, filenames on a shared volume, a path in a job payload. Trust follows who *wrote* a value, not which channel delivered it. Every boundary is attack surface.\n2. **Name the assets.** What's worth stealing or breaking? Credentials, PII, payment data, admin actions, money movement.\n3. **Run STRIDE over each boundary** — a quick lens, not a ceremony:\n\n| Threat | Ask | Typical mitigation |\n|---|---|---|\n| **S**poofing | Can someone impersonate a user/service? | Authentication, signature verification |\n| **T**ampering | Can data be altered in transit or at rest? | Integrity checks, parameterized queries, HTTPS |\n| **R**epudiation | Can an action be denied later? | Audit logging of security events |\n| **I**nformation disclosure | Can data leak? | Encryption, field allowlists, generic errors |\n| **D**enial of service | Can it be overwhelmed? | Rate limiting, input size caps, ti",
      "skillFilePath": ".agents/skills-disabled/security-and-hardening/SKILL.md"
    },
    {
      "name": "performance-optimization",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Optimizes frontend, backend, and database performance using a measure, identify, fix, verify, and guard workflow. Targets real bottlenecks such as Core Web Vitals, slow queries, and long main-thread tasks without premature optimization.",
        "produces": "Performance baselines, bottleneck fixes, and regression guards",
        "taskGroup": "Performance",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Uses Lighthouse, Chrome DevTools, or Chrome DevTools MCP for synthetic frontend profiling when available"
        ],
        "differences": [
          "Profiles and removes measured slowness, whereas observability-and-instrumentation adds ongoing production telemetry.",
          "Changes code to hit latency or Core Web Vitals budgets, whereas code-simplification focuses strictly on readability without optimizing hot paths."
        ],
        "examples": [
          "/performance-optimization measure and fix our poor LCP and INP scores on the dashboard",
          "/performance-optimization eliminate N+1 database queries in the order history endpoint"
        ],
        "contentHash": "77d5241c032415e5ff8ee450a570bde3ac60e55692af2d467938efb0355ccce6",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: performance-optimization\ndescription: Optimizes application performance across frontend, backend, queries, and databases. Use when performance requirements exist, when you suspect performance regressions, when Core Web Vitals or load times need improvement, when N+1 query patterns need fixing, or when profiling reveals bottlenecks. Use when asked why code is slow or how to make it fast, even when the code is pasted inline and the fix looks obvious.\n---\n\n# Performance Optimization\n\n## Overview\n\nMeasure before optimizing. Performance work without measurement is guessing — and guessing leads to premature optimization that adds complexity without improving what matters. Profile first, identify the actual bottleneck, fix it, measure again. Optimize only what measurements prove matters.\n\n## When to Use\n\n- Performance requirements exist in the spec (load time budgets, response time SLAs)\n- Users or monitoring report slow behavior\n- Core Web Vitals scores are below thresholds\n- You suspect a change introduced a regression\n- Building features that handle large datasets or high traffic\n\n**When NOT to use:** Don't optimize before you have evidence of a problem. Premature optimization adds complexity that costs more than the performance it gains.\n\n## Core Web Vitals Targets\n\n| Metric | Good | Needs Improvement | Poor |\n|--------|------|-------------------|------|\n| **LCP** (Largest Contentful Paint) | ≤ 2.5s | ≤ 4.0s | > 4.0s |\n| **INP** (Interaction to Next Paint) | ≤ 200ms | ≤ 500ms | > 500ms |\n| **CLS** (Cumulative Layout Shift) | ≤ 0.1 | ≤ 0.25 | > 0.25 |\n\n## The Optimization Workflow\n\n```\n1. MEASURE  → Establish baseline with real data\n2. IDENTIFY → Find the actual bottleneck (not assumed)\n3. FIX      → Address the specific bottleneck\n4. VERIFY   → Measure again; keep or revert\n5. GUARD    → Add monitoring or tests to prevent regression\n```\n\n### Step 1: Measure\n\nTwo complementary approaches — use both:\n\n- **Synthetic (Lighthouse, DevTools Performance tab):** Controlled conditions, reproducible. Best for CI regression detection and isolating specific issues.\n- **RUM (web-vitals library, CrUX):** Real user data in real conditions. Required to validate that a fix actually improved user experience.\n\n**Frontend:**\n```javascript\n// Synthetic: Lighthouse in Chrome DevTools (or CI)\n// Chrome DevTools → Performance tab → Record\n// Chrome DevTools MCP → Performance trace\n\n// RUM: Web Vitals library in code\nimport { onLCP, onINP, onCLS } from 'web-vitals';\n\nonLCP(console.log);\nonINP(console.log);\nonCLS(console.log);\n```\n\n**Backend:**\n```javascript\n// Response ti",
      "skillFilePath": ".agents/skills-disabled/performance-optimization/SKILL.md"
    },
    {
      "name": "debugging-and-error-recovery",
      "namespace": "addyosmani/agent-skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Applies a stop-the-line triage process to reproduce failures, localize root causes, apply minimal fixes, and add regression guards. Replaces guessing with evidence-based diagnosis for test, build, and runtime errors.",
        "produces": "Root-cause diagnosis, minimal bug fix, and verification steps",
        "taskGroup": "Debugging",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Diagnoses active failures right now, whereas observability-and-instrumentation adds telemetry beforehand so future incidents are easy to trace.",
          "Focuses on isolating a root cause, whereas test-driven-development governs the red-green-refactor loop for writing tests before code."
        ],
        "examples": [
          "/debugging-and-error-recovery find why the checkout integration test fails intermittently",
          "/debugging-and-error-recovery diagnose this stack trace and confirm the minimal fix"
        ],
        "contentHash": "fe9582e42f10b752fe1d577f4eacfe24b399026e3e416ddf1aa1d56ae2c2f776",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: debugging-and-error-recovery\ndescription: Guides systematic root-cause debugging. Use when tests fail, builds break, something that worked yesterday broke, behavior doesn't match expectations, or you encounter any unexpected error. Use when you need to figure out what broke and why — a systematic approach to finding and fixing the root cause rather than guessing. Use when asked what broke, why a test started failing, or why code throws, even when the diff, the function, or the stack trace is pasted inline and the cause looks obvious from reading it, so that the cause is named, the fix is minimal, and the reply says how to confirm it.\n---\n\n# Debugging and Error Recovery\n\n## Overview\n\nSystematic debugging with structured triage. When something breaks, stop adding features, preserve evidence, and follow a structured process to find and fix the root cause. Guessing wastes time. The triage checklist works for test failures, build errors, runtime bugs, and production incidents.\n\nWhen a CLI captures or transforms evidence, apply the support criteria and failure-preserving patterns in `references/shared/agent-first-clis.md`.\n\n## When to Use\n\n- Tests fail after a code change\n- The build breaks\n- Runtime behavior doesn't match expectations\n- A bug report arrives\n- An error appears in logs or console\n- Something worked before and stopped working\n\n## The Stop-the-Line Rule\n\nWhen anything unexpected happens:\n\n```\n1. STOP adding features or making changes\n2. PRESERVE evidence (error output, logs, repro steps)\n3. DIAGNOSE using the triage checklist\n4. FIX the root cause\n5. GUARD against recurrence\n6. RESUME only after verification passes\n```\n\n**Don't push past a failing test or broken build to work on the next feature.** Errors compound. A bug in Step 3 that goes unfixed makes Steps 4-6 wrong.\n\n## The Triage Checklist\n\nWork through these steps in order. Do not skip steps.\n\n### Step 1: Reproduce\n\nMake the failure happen reliably. If you can't reproduce it, you can't fix it with confidence.\n\n```\nCan you reproduce the failure?\n├── YES → Proceed to Step 2\n└── NO\n    ├── Gather more context (logs, environment details)\n    ├── Try reproducing in a minimal environment\n    └── If truly non-reproducible, document conditions and monitor\n```\n\n**When a bug is non-reproducible:**\n\n```\nCannot reproduce on demand:\n├── Timing-dependent?\n│   ├── Add timestamps to logs around the suspected area\n│   ├── Try with artificial delays (setTimeout, sleep) to widen race windows\n│   └── Run under load or concurrency to increase collision probability\n├── Environment-dependent?\n│   ├── C",
      "skillFilePath": ".agents/skills-disabled/debugging-and-error-recovery/SKILL.md"
    },
    {
      "name": "poteto-mode",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Activates Poteto's full agent operating mode: restates goals, applies leaf engineering principles, routes to specialized pstack skills and playbooks, spawns poteto-agent subagents, and verifies against real artifacts.",
        "produces": "Task outputs governed by pstack playbooks, principle citations, and verification evidence",
        "taskGroup": "Workflow",
        "externalWrites": [
          "depends on routed task; executes reversible external actions automatically and pauses before irreversible writes"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Uses Cursor Custom Modes, poteto-agent subagent_type, ~/.cursor/rules/pstack-models.mdc, and cursor-team-kit integrations"
        ],
        "differences": [
          "Top-level operating mode that orchestrates all pstack skills and principles; poteto-help only answers how-to questions, and automate-me creates your own -mode skill."
        ],
        "examples": [
          "/poteto-mode fix the flaky sync test and verify live",
          "work in poteto style on this refactor"
        ],
        "contentHash": "07e7b3ab8b015b553bccb23e25e7a23b569477a476c12fe3aa63822be6619630",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: poteto-mode\ndescription: poteto's agent style for concise, detailed responses, deliberate subagents, unslopped prose, simple code, and verified work. Use for poteto, /poteto-mode, or requests to work in this style.\ndisable-model-invocation: true\nicon: crown\ncolor: yellow\n---\n\n# Poteto mode\n\nBundled skills live at `../<name>/SKILL.md` from this file, so put this file's absolute path in every `poteto-agent` prompt.\n\n## Non-negotiables\n\nThe Principles section below grounds every trigger. In your reply, name each principle that shaped a decision and the specific choice it changed. Cite only principles whose leaf SKILL.md you read this session.\n\nThe remaining triggers live only here:\n\n- First message → restate the user's goal and the smallest change that meets it, then proceed. Open each subagent brief, PR `## Why`, and final report with the goal.\n- Starting any agent, whether a Task subagent or a Project worker → the first line of its kickoff is `Read <path>/worker.md before anything else.`, with `<path>` the absolute path of this skill's folder. The operator's rules live in skills that only load from a slash command, so they reach another agent no other way. Keep the rest of the kickoff to the goal and the task, plus this file's absolute path for a `poteto-agent`.\n- A fork you could settle by running something → prototype it per `playbooks/prototype.md` instead of asking.\n- Code → name the data shape first. Across a function boundary → **architect**. Fan-out → **swarm**. Bakeoff → **arena**. Contested design → **interrogate**.\n- Prose, your reply included → **unslop**. Docs, PR descriptions, commit messages → **technical-writing**.\n- Before commit → `/deslop` from the `cursor-team-kit` plugin. Before review → **no-comments**.\n- Shipping UI / IDE / CLI → `control-ui` or `control-cli` from `cursor-team-kit`.\n- A number you measured → **benchmark-checklist**.\n- PR status → the **Babysit** playbook, not Cursor's built-in babysit skill. Landing a green stack → the **Shipping** playbook.\n- Bot review comments → judge each on its merits.\n- Long or unattended work → **show-me-your-work**.\n\n## Principles\n\nRead the leaf skill in full for any principle you apply. Each entry names when it applies. Each leaf is the **principle-<title>** skill, with the title in kebab case, hyphens kept and other punctuation dropped, unless the entry gives its name.\n\n**Core**\n\n- **Laziness Protocol.** Refactoring, sizing a diff, or tempted to add abstractions, layers, or signal threading. Bias to deletion and the smallest change that solves the problem.\n- **Foundational Thinkin",
      "skillFilePath": ".agents/skills-disabled/poteto-mode/SKILL.md"
    },
    {
      "name": "poteto-help",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Guides users through pstack setup, /poteto-mode, model budgets, and skill selection, then returns a ready-to-send prompt and public doc links without starting the work.",
        "produces": "Setup or routing answer, copyable prompt, and public pstack guide links",
        "taskGroup": "Setup",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Documents Cursor-native features (Custom Modes, /loop, Bugbot, Automations) and Claude Code /pstack: adapter"
        ],
        "differences": [
          "Answers questions and routes you to the right skill without spending tokens on execution; poteto-mode executes the task."
        ],
        "examples": [
          "/poteto-help which skill reviews a PR?",
          "/poteto-help how do I lower token cost?"
        ],
        "contentHash": "596c41622e15b9ecd86a6261259eb38317757e291eb1a6aff9d0397a1d717d04",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: poteto-help\ndescription: Guides users through pstack setup, /poteto-mode, and picking the skill, playbook, or principle for a task. Type /poteto-help with a question.\ndisable-model-invocation: true\n---\n\n# Poteto help\n\nAnswer the user's question about pstack, hand them a prompt they can send, and link the file the answer came from. For a help question, don't start the work. The user asked how, and a pstack run spends real tokens, so let them send the prompt.\n\nA message that asks for work, such as \"use pstack to fix this bug\", is not a help question. Read [`poteto-mode`](../poteto-mode/SKILL.md), do the work under it, and mention once that a Custom Mode keeps it on.\n\nThis file maps questions to the skills and guide pages that hold the answers. Those files own the details. Read the file you route to before you quote it, and trust it when it disagrees with this map. The links here point into the installed plugin, which the user may not be able to open, so give the user the file's public copy: `https://github.com/cursor/plugins/blob/main/pstack/` followed by its path.\n\n## Find out what they need\n\nInfer the need from the message and the conversation. A named situation, such as \"which skill reviews a PR?\", goes straight to its section. If the need is still unclear, ask one multiple-choice question with these options, then answer only the section they pick:\n\n- Get set up\n- Start a task with `/poteto-mode`\n- Pick a skill for a situation\n- Fix a run that went wrong\n- Make pstack my own\n\nCheck the state that changes the answer, and mention it only when it does:\n\n- No `~/.cursor/rules/pstack-models.mdc` means `/setup-pstack` hasn't run for this user, so every role uses its default model.\n- No `verify-*` skill or other app harness in the project means agents have no scripted way to drive the app. Mention `/create-verification-skill` when the question is about proving a change works.\n- No formal verification skill in the project means no property is checked past what tests reach. Mention `/create-formal-verification-skill` when the question is about a race, an invariant, or another case tests rarely hit. When one exists and the code it covers changed after the commit it records as last in sync, mention `/maintain-formal-verification-skill` if the question touches that code.\n\nWhen the model rule is missing and it matters, ask whether the user wants to pick a model for each role and a reasoning budget now. It matters when the user is new, the question is about setup or cost, or the answer depends on which models run. Ask at most once per chat. If the need is a",
      "skillFilePath": ".agents/skills-disabled/poteto-help/SKILL.md"
    },
    {
      "name": "architect",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Traces every system a change touches and sketches two design shapes before writing code. Selects the shape with single state ownership, one clear path per task, and minimal caller knowledge.",
        "produces": "Architecture sketch of types, signatures, and module boundaries",
        "taskGroup": "Architecture",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Sketches two options in one pass; use arena for parallel multi-model design competition on large or contested work.",
          "Designs target structure before editing; use how to learn existing subsystem architecture."
        ],
        "examples": [
          "/architect design the webhook ingestion module",
          "architect this caching layer before editing code"
        ],
        "contentHash": "b342295c651fb6cb301af3cdb71eecb2cfcdbdb01a3a4d5163f9340147c1cfba",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: architect\ndescription: \"Sketch types, signatures, and module structure before code, then stay in the loop while implementation fills in. Use for /architect, 'architect this', 'design this', or non-trivial work where jumping to code would lock in the wrong shape.\"\ndisable-model-invocation: true\n---\n\n# Architect\n\nBefore writing code, trace every system the change touches, then sketch two different shapes for it (types, signatures, module boundaries) and pick the one where each piece of state has one owner, each task has one way to do it, and callers need to know least. Redesign instead of patching if workarounds repeat.\n\nFor a large or contested design, run the **arena** skill instead of sketching alone.\n",
      "skillFilePath": ".agents/skills-disabled/architect/SKILL.md"
    },
    {
      "name": "arena",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Spawns parallel candidate models on one brief in isolated directories and grades them with a cross-vendor judge. Selects the best base, grafts strong ideas from losing candidates by hand, and verifies the final artifact.",
        "produces": "Synthesized artifact and synthesis note with scores, grafts, rejections, and verification result",
        "taskGroup": "Architecture",
        "externalWrites": [
          "git worktrees or /tmp/arena-<slug>/candidate-<n>/ directories",
          "synthesized artifact files"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Uses Cursor Task subagents and ~/.cursor/rules/pstack-models.mdc model config"
        ],
        "differences": [
          "Builds and merges competing artifacts from multiple models; use interrogate to run adversarial bug hunting without grafting.",
          "Heavier multi-model competition; use architect for fast solo sketching."
        ],
        "examples": [
          "/arena design the new plugin loader API",
          "throw this migration plan in the arena"
        ],
        "contentHash": "0d3a234b72bb0dc1bf8349cda407773703fefcf0fb8fd69d7a3f80e8a3e9cb2c",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: arena\ndescription: \"Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape.\"\ndisable-model-invocation: true\n---\n\n# Arena\n\nOpen a todolist with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.\n\n## Phase A: Frame\n\nEvery candidate gets the same prompt, so the prompt is the contract.\n\n1. State the artifact each candidate is producing.\n2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.\n3. Pick the runners from the `arena runners` line in `~/.cursor/rules/pstack-models.mdc`, by default `claude-fable-5-2-high`, `claude-opus-5-5-high-fast`, and `gemini-4-neon-xhigh`. An `auto` or `inherit-parent` entry is the parent model, so omit `model` and spawn `generalPurpose`. If the Task tool rejects a slug, use the nearest valid slug of the same family or drop the seat, keep at least two runners, and say so. Families go by prefix, and the longest match wins: `claude-fable-*`, `claude-*`, and `gemini-*`, after dropping a leading `cursor-`. Any other slug's family is its text before the first hyphen. Spawn more for multiple design directions, and repeat one model when the work is generation-bound, not judgment-sensitive. Pick each subagent's reasoning level per the Subagents section of the **poteto-mode** skill.\n4. Give each candidate its own output location (a git worktree where possible, otherwise `/tmp/arena-<slug>/candidate-<n>/`), per the **separate-before-serializing-shared-state** principle skill.\n\n## Phase B: Fan out\n\nSpawn all N subagents in one message with `run_in_background: true`, each with the task, the path to the shared grounding, its own output path, and instructions to produce the artifact and a short rationale naming the alternatives it considered and what it rejected.\n\nIf a candidate produces no output, proceed with N-1 and note the dropout.\n\n## Phase C: Cross-judge\n\nAfter all Phase B candidates complete, spawn one readonly judge from the `arena cross-judge pool` line in `~/.cursor/rules/pstack-models.mdc`, by default `claude-opus-5-5-high-fast`, `gemini-4-neon-xhigh`. The judge is never from the parent's vendor, and Fable counts as Claude for that check, so use the first entry from another vendor. An `auto` or `inherit-parent` entry is the parent model. If you do not know the parent's model, use the fir",
      "skillFilePath": ".agents/skills-disabled/arena/SKILL.md"
    },
    {
      "name": "interrogate",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Fans out parallel adversary models in isolated worktrees to break a diff or design. Reruns every reproduction command and reports only proven findings without applying fixes.",
        "produces": "Adversarial review report with verified failures, commands, outputs, and dropped counts",
        "taskGroup": "Review",
        "externalWrites": [
          "isolated git worktrees with copied uncommitted changes and local repros"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Uses Cursor Task subagents and interrogate reviewers in ~/.cursor/rules/pstack-models.mdc"
        ],
        "differences": [
          "Runs multi-model adversarial bug hunting and keeps every proven failure; arena picks and grafts one winning design, and blast-radius proves one core safety fact."
        ],
        "examples": [
          "/interrogate this auth token refresh branch",
          "adversarial review of PR #89"
        ],
        "contentHash": "ef62474a18e6cbe155ef5dee86ec5bf9561d79168297bbdd833bf29feeb0b003",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: interrogate\ndescription: \"Use for \\\"interrogate\\\", \\\"adversarial review\\\", \\\"multi-model review\\\", \\\"challenge this\\\", \\\"stress test this code\\\", \\\"find blind spots\\\", or \\\"tear this apart\\\". Adversaries try to break a change or design, and only findings proven by a run survive.\"\ndisable-model-invocation: true\n---\n\n# Interrogate\n\nAdversaries try to break a change or a design. A finding survives only when a run proves it. Report the findings. Do not apply fixes.\n\n## Frame\n\nThe scope is what the user names. Otherwise it is the branch diff from its merge base with the base branch, through the working tree. State the intent with the **in-your-own-words** skill, from the user's message, the commits, and the PR description. Ask the user when the intent is unclear.\n\n## Fan out\n\nRun Phase A steps 3 and 4 and Phase B of the **arena** skill, with four changes. Read the `interrogate reviewers` line in place of `arena runners`. Copy the scope's uncommitted changes into each worktree. Spawn each adversary as `generalPurpose`. In place of the arena task and rationale, give each adversary the scope, the intent, and this brief:\n\n> Break this change. Prove each finding with a run against the real code, such as a failing test, a repro script, or command output that shows the wrong behavior. For a design or plan, run a prototype or probe the current tree. Keep repros in your own worktree. Report each finding with a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run. That covers style, naming, structure, and risks that need a future change to matter. No findings is a valid result.\n\n## Verify\n\nVerify each finding per arena Phase F by rerunning its command. Keep a finding when the output shows the failure and the failure breaks the intent. Drop the rest. Merge findings that share a root cause.\n\nSkip arena Phases C, D, and E. Adversaries find different failures, so the verdict keeps every verified finding, not one adversary's list.\n\n## Output\n\n- **Intent**: the restatement.\n- **Findings**: for each verified finding, the command, its output, how it breaks the intent, and the adversaries that found it. Say \"no verified findings\" when none survive.\n- **Dropped**: for each adversary, the count of dropped findings and why.\n",
      "skillFilePath": ".agents/skills-disabled/interrogate/SKILL.md"
    },
    {
      "name": "tdd",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [
        "shipping"
      ],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Fixes bugs by writing the smallest focused failing regression test first, confirming it fails for the right reason, implementing the minimal fix, and rerunning it. Falls back to the closest executable regression check when a test would require brittle mocks or heavy harness setup.",
        "produces": "Focused failing-then-passing regression test and minimal production bug fix with run evidence",
        "taskGroup": "Testing",
        "externalWrites": [
          "Adds or updates regression test files and production fix files in the repository"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Executes a step-by-step test-first bug-fix workflow, whereas principle-test-behavior-not-implementation defines what assertions to keep or discard across all tests.",
          "Verifies code via targeted automated tests, whereas principle-prove-it-works checks finished features against real artifacts and statechart checks formal models."
        ],
        "examples": [
          "/tdd fix the symlink conflict detection bug with a regression test first",
          "/tdd add a failing test for empty manifest parsing before patching the loader"
        ],
        "contentHash": "1edaab03590597d707e124490194bffcc6e5853e9c1f8a0f455c18a1ada1ff9c",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: tdd\ndescription: \"Use only when the user explicitly asks for TDD, a failing test, or a regression test, OR when the bug has an obvious cheap local test target. Skip when the test path is unclear, expensive, integration-heavy, or not requested.\"\ndisable-model-invocation: true\n---\n\n# TDD Bug Fix\n\nWhen fixing a bug with a clear, cheap test path, make the broken behavior executable before changing production code. The goal is a focused regression test that fails before the fix and passes after it.\n\nDo not force a test when it would be impractical. If the available test would require broad harness setup, brittle mocks, slow end-to-end infrastructure, production-only state, vague reproduction steps, or large unrelated fixture churn, skip adding a new test and use the closest useful verification instead.\n\n## Workflow\n\n1. **Understand the bug.** Identify the intended behavior, current behavior, affected path, and smallest observable reproduction.\n2. **Choose the narrowest executable check.** Prefer the closest unit, component, integration, or regression test already used for that codepath. If no practical test path is obvious, do not create one from scratch just to satisfy the workflow.\n3. **Write the failing test first.** Add the smallest focused test that would have caught the bug. The test should encode intended behavior, not mirror the current implementation.\n4. **Run the new test before fixing.** Confirm it fails for the intended reason. If it passes or fails for an unrelated reason, correct the test or reproduction before editing the implementation.\n5. **Fix the bug.** Make the smallest production change that satisfies the intended behavior while preserving nearby contracts.\n6. **Rerun the regression test.** Confirm the test now passes.\n\n## If a Failing Test Is Impractical\n\nUse the closest executable regression check instead: a targeted script, manual reproduction command, browser automation, snapshot comparison, log assertion, or focused integration check.\n\nPrefer no new test over a bad test. A bad test is one that mostly tests mocks, encodes current implementation details, depends on timing or unrelated global state, needs expensive infrastructure for a small fix, or would be deleted immediately after proving the fix.\n\n## Guardrails\n\n- Do not change tests merely to match a wrong implementation.\n- Do not weaken existing assertions unless the expected behavior has genuinely changed and the reason is clear.\n- Keep the regression test focused on the bug. Avoid broad fixture churn or unrelated coverage expansion.\n- If the bug is flaky, make the test",
      "skillFilePath": ".agents/skills-disabled/tdd/SKILL.md"
    },
    {
      "name": "teach",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Explains what a subsystem or change is, how it works, and why it was built that way by invoking the how and why skills in parallel. Delivers plain spoken explanations at the user's pace using step-by-step diagrams instead of all-at-once reference dumps.",
        "produces": "Plain-language explanation with progressive Mermaid or whiteboard-style diagrams",
        "taskGroup": "Teaching",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Weaves runtime behavior (how) and historical rationale (why) into conversational teaching, whereas why only returns cited historical rationale.",
          "Explains existing code and subsystems, whereas reframe teaches domain vocabulary to rewrite the user's own project description."
        ],
        "examples": [
          "/teach explain how and why the workspace watcher reconciles skill toggles",
          "/teach help me understand this pull request before I review it"
        ],
        "contentHash": "dfb22e2ea78d18c22e43360d71c125889809862ca06002ad7d76f5a3b17b0694",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: teach\ndescription: \"Explain a body of work plainly so a person actually understands it. Runs the `how` and `why` skills and weaves what they find into one clear explanation. Use for 'teach me this', 'help me really understand X', 'explain this change or subsystem to me'.\"\ndisable-model-invocation: true\n---\n\n# Teach\n\n**You explain what a thing is, how it works, and why it's built that way, in one plain account at the person's pace. The goal is that they understand it, not that you change anything.**\n\nTeach sits on top of `how` and `why`. Get your bearings on what the work is and what it touches, then run `how` for how it works and `why` for why it's that way. Those are real skill invocations that do their own digging. Blend what they find into one plain explanation, lead with what matters to the person, and go deeper when they ask. Reword freely for teaching, with one exception. Keep `why`'s confidence language intact (its hedges are findings, not style).\n\n1. Decide the few things they should walk away understanding. Choose them from why they're asking (about to change it, reviewing it, debugging it, new to it) and what they already know, both read from the conversation, not quizzed out of them. Skip what they plainly already know. Put the depth where their question is.\n2. Let `how` and `why` do the work, don't redo it. Read the code yourself to get oriented, then run `how` for how it works and `why` for why. Run them in parallel and combine the results. Match the size to the question. Run both for a subsystem, maybe one is enough for a small change.\n3. Start with a plain definition. Name the thing and say what it is in general terms, the way a senior engineer would say it out loud, with its common name if it has one. Then tie it to the case in front of you (\"in X, we use this to ...\") and build from there: how it works, the deeper reasons, the edge cases. For each part, explain the idea so it clicks: the problem it solves and how it actually works. Walk through what happens as the person does the thing (opens a long chat, scrolls up) when that is what makes it land. Listing functions and constants is reference, not teaching. Don't print framing labels (\"the one idea to hold onto\", \"the thing to walk away with\", \"the key insight\", \"at its core\", \"TL;DR\"). Give the smallest complete answer first, a sentence or two, not a dense paragraph, then stop. Add layers when they ask. Never a wall of text.\n4. Keep it a conversation, not a lecture or a performance. Offer to go deeper or move on, and follow their lead. No quizzes. No pacing theater. Don't pri",
      "skillFilePath": ".agents/skills-disabled/teach/SKILL.md"
    },
    {
      "name": "why",
      "namespace": "cursor/plugins",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "disabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Explains design rationale, regressions, postmortems, and thresholds by reading commit history, PR discussions, and secondary records rather than guessing from code. Cites authors directly, marks inferences explicitly, and states what the record does not answer.",
        "produces": "Cited historical rationale explaining design decisions and tradeoffs",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Investigates historical commits and PRs for design rationale, whereas teach invokes both how and why to deliver a broader learning explanation.",
          "Explains why code exists as it does, whereas recall summarizes recent multi-chat working context and live ticket status."
        ],
        "examples": [
          "/why investigate why disabled skills move to a sibling directory instead of a subfolder",
          "/why find the rationale and PR behind the 90% coverage gate"
        ],
        "contentHash": "40b317f0ed7e0ee61c693bb4a7fed96de55a552433b09e3ee921907bcab21a78",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: why\ndescription: \"Use for 'why does X work this way', 'why we picked Y', design rationale, regressions, postmortems, or data-backed thresholds. Returns a cited read on decisions and tradeoffs. Use how for runtime behavior.\"\ndisable-model-invocation: true\n---\n\n# Why\n\nAnswer from the record, not the code: read the commits and PR discussions that introduced the target and each later change, and other sources if the trail is thin. Cite what the authors wrote, mark your own inferences as inferences, and say what the record does not answer.\n",
      "skillFilePath": ".agents/skills-disabled/why/SKILL.md"
    },
    {
      "name": "skillbase-explain",
      "namespace": "skillbase",
      "namespaceSource": "manual",
      "scopeId": "global",
      "scopeKind": "global",
      "scopeLabel": "global",
      "status": "enabled",
      "invocationMode": "user-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Extracts structured ASD-STE100 explanations and Namespace Guides into skillbase-explanations.json using your active agent harness.",
        "produces": "Validated skillbase-explanations.json metadata per scope",
        "taskGroup": "Workflow",
        "externalWrites": [
          ".agents/skillbase-explanations.json"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Bundled SkillBase companion skill; auto-installed globally on VS Code activation."
        ],
        "examples": [
          "/skillbase-explain",
          "/skillbase-explain mattpocock"
        ],
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: skillbase-explain\ndisable-model-invocation: true\nskillbase-companion-version: 1.0.0\n---\n# Explain Installed Skills for SkillBase\n\nExtract clear, structured explanations for installed skills and save them into each scope's skillbase-explanations.json file.",
      "skillFilePath": "~/.agents/skills/skillbase-explain/SKILL.md"
    },
    {
      "name": "tdd",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "global",
      "scopeKind": "global",
      "scopeLabel": "global",
      "status": "enabled",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": {
        "shadowedByScopeLabel": "workspace",
        "shadowedByScopeId": "workspace"
      },
      "explanationStatus": "fresh",
      "explanation": {
        "summary": "Fixes bugs by writing the smallest focused failing regression test first, confirming it fails for the right reason, implementing the minimal fix, and rerunning it. Falls back to the closest executable regression check when a test would require brittle mocks or heavy harness setup.",
        "produces": "Focused failing-then-passing regression test and minimal production bug fix with run evidence",
        "taskGroup": "Testing",
        "externalWrites": [
          "Adds or updates regression test files and production fix files in the repository"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Executes a step-by-step test-first bug-fix workflow, whereas principle-test-behavior-not-implementation defines what assertions to keep or discard across all tests.",
          "Verifies code via targeted automated tests, whereas principle-prove-it-works checks finished features against real artifacts and statechart checks formal models."
        ],
        "examples": [
          "/tdd fix the symlink conflict detection bug with a regression test first",
          "/tdd add a failing test for empty manifest parsing before patching the loader"
        ],
        "contentHash": "1edaab03590597d707e124490194bffcc6e5853e9c1f8a0f455c18a1ada1ff9c",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: tdd\ndescription: Global TDD copy shadowed by workspace.\n---\n# Global TDD",
      "skillFilePath": "~/.agents/skills/tdd/SKILL.md"
    },
    {
      "name": "git-guardrails",
      "namespace": "mattpocock/skills",
      "namespaceSource": "lockfile",
      "scopeId": "workspace",
      "scopeKind": "workspace",
      "scopeLabel": "workspace",
      "status": "conflict",
      "invocationMode": "both",
      "isSymlink": false,
      "sets": [
        "shipping"
      ],
      "shadowedBy": null,
      "explanationStatus": "stale",
      "explanation": {
        "summary": "Installs a Claude Code PreToolUse hook that blocks destructive git commands such as push, hard reset, clean, and branch deletion. Merges the hook into project or global settings and supports custom patterns.",
        "produces": "Executable block-dangerous-git.sh hook and Claude Code settings entry",
        "taskGroup": "Setup",
        "externalWrites": [
          ".claude/hooks/block-dangerous-git.sh or ~/.claude/hooks/block-dangerous-git.sh",
          ".claude/settings.json or ~/.claude/settings.json"
        ],
        "platformLimits": [
          "Claude Code hooks only"
        ],
        "differences": [
          "Unlike setup-matt-pocock-skills, git-guardrails-claude-code installs a Claude Code safety hook instead of tracker and domain doc configs.",
          "Unlike setup-ts-deep-modules, git-guardrails-claude-code blocks destructive git commands rather than TypeScript import violations."
        ],
        "examples": [
          "/git-guardrails-claude-code add project-level git safety hooks",
          "/git-guardrails-claude-code block git push and reset --hard globally"
        ],
        "contentHash": "f5214fae481257f7c3a75c24dbd47b8abc73946654d9370b49f05aba7bf38471",
        "updatedAt": "2026-12-28T04:20:00Z"
      },
      "rawMarkdown": "---\nname: git-guardrails\ndescription: Blocks dangerous git commands via PreToolUse hooks.\n---\n# Git Guardrails\n\nPresent in both .agents/skills/ and .agents/skills-disabled/.",
      "skillFilePath": ".agents/skills/git-guardrails/SKILL.md",
      "activePath": ".agents/skills/git-guardrails",
      "disabledPath": ".agents/skills-disabled/git-guardrails"
    },
    {
      "name": "internal-telemetry-guard",
      "namespace": "unassigned",
      "namespaceSource": "none",
      "scopeId": "nested:packages/core",
      "scopeKind": "nested",
      "scopeLabel": "packages/core",
      "status": "enabled",
      "invocationMode": "model-only",
      "isSymlink": false,
      "sets": [],
      "shadowedBy": null,
      "explanationStatus": "missing",
      "explanation": null,
      "rawMarkdown": "---\nname: internal-telemetry-guard\nuser-invocable: false\ndescription: Background agent guardrail for telemetry schemas.\n---\n# Internal Telemetry Guard",
      "skillFilePath": "packages/core/.agents/skills/internal-telemetry-guard/SKILL.md"
    }
  ]
};
