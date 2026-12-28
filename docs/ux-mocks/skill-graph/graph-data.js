globalThis.SKILLBASE_GRAPH_DATA = {
  "mattpocock/skills": {
    "schemaVersion": 1,
    "namespace": "mattpocock/skills",
    "authorDisplayName": "Matt Pocock",
    "mentalModel": {
      "headline": "One Unbroken Spine + On-Ramps + Primitives Underneath",
      "summary": "Most work flows left-to-right from sharpened idea to shipped PR and retro. On-ramps merge into the spine, while reusable primitives (grilling, domain-modeling, TDD, codebase-design) sit underneath as runtime dependencies.",
      "routerSkill": "ask-matt",
      "setupSkill": "setup-matt-pocock-skills",
      "principles": [
        "Keep grill-with-docs -> to-spec -> to-tickets in one unbroken context window before clearing.",
        "Every build path drives TDD and closes with 2-axis code-review (Standards + Spec).",
        "Run /retro after shipping to turn friction into deterministic checks for the next cycle."
      ]
    },
    "layers": [
      {
        "id": "detour",
        "label": "Prototype Detour Loop",
        "band": "top",
        "color": "#4fc1ff"
      },
      {
        "id": "entry",
        "label": "On-Ramps & Setup",
        "band": "left",
        "color": "#c586c0"
      },
      {
        "id": "spine",
        "label": "Main Flow: Idea -> Ship",
        "band": "spine",
        "color": "#4ec9b0"
      },
      {
        "id": "foundation",
        "label": "Shared Primitives & Vocabulary Underneath",
        "band": "bottom",
        "color": "#dcdcaa"
      },
      {
        "id": "writing",
        "label": "Writing Pipeline",
        "band": "satellite",
        "color": "#ce9178"
      },
      {
        "id": "standalone",
        "label": "Meta, Orchestrators & Standalone",
        "band": "satellite",
        "color": "#9cdcfe",
        "defaultCollapsed": false
      }
    ],
    "nodes": [
      {
        "id": "handoff",
        "layer": "detour",
        "order": 0,
        "role": "Portable Context Bridge"
      },
      {
        "id": "prototype",
        "layer": "detour",
        "order": 1,
        "role": "Throwaway Design Proof"
      },
      {
        "id": "setup-matt-pocock-skills",
        "layer": "entry",
        "order": 0,
        "role": "One-Time Precondition"
      },
      {
        "id": "research",
        "layer": "entry",
        "order": 1,
        "role": "Primary-Source Fact Finding"
      },
      {
        "id": "to-questionnaire",
        "layer": "entry",
        "order": 2,
        "role": "Human Discovery Input"
      },
      {
        "id": "improve-codebase-architecture",
        "layer": "entry",
        "order": 3,
        "role": "Deepening Survey"
      },
      {
        "id": "wayfinder",
        "layer": "entry",
        "order": 4,
        "role": "Multi-Session Fog Map"
      },
      {
        "id": "triage",
        "layer": "entry",
        "order": 5,
        "role": "Incoming Issue Filter"
      },
      {
        "id": "diagnosing-bugs",
        "layer": "entry",
        "order": 6,
        "role": "Hard Bug Repro Loop"
      },
      {
        "id": "grill-with-docs",
        "layer": "spine",
        "order": 0,
        "role": "Design Interview Gate",
        "highlight": true
      },
      {
        "id": "to-spec",
        "layer": "spine",
        "order": 1,
        "role": "Spec Synthesis",
        "highlight": true
      },
      {
        "id": "to-tickets",
        "layer": "spine",
        "order": 2,
        "role": "Vertical Ticket Graph",
        "highlight": true
      },
      {
        "id": "implement",
        "layer": "spine",
        "order": 3,
        "role": "Single-Session Build"
      },
      {
        "id": "implement-spec",
        "layer": "spine",
        "order": 4,
        "role": "Parallel Worktree Build",
        "highlight": true
      },
      {
        "id": "code-review",
        "layer": "spine",
        "order": 5,
        "role": "2-Axis Standards + Spec Gate"
      },
      {
        "id": "pr",
        "layer": "spine",
        "order": 6,
        "role": "Evidence-Backed PR Body"
      },
      {
        "id": "retro",
        "layer": "spine",
        "order": 7,
        "role": "Environment Upgrade Loop",
        "highlight": true
      },
      {
        "id": "grilling",
        "layer": "foundation",
        "order": 0,
        "role": "Interview Primitive"
      },
      {
        "id": "domain-modeling",
        "layer": "foundation",
        "order": 1,
        "role": "GLOSSARY & ADR Engine"
      },
      {
        "id": "codebase-design",
        "layer": "foundation",
        "order": 2,
        "role": "Deep-Module Vocabulary"
      },
      {
        "id": "tdd",
        "layer": "foundation",
        "order": 3,
        "role": "Red-Green-Refactor Primitive"
      },
      {
        "id": "writing-for-agents",
        "layer": "foundation",
        "order": 4,
        "role": "Agent Steering Craft"
      },
      {
        "id": "writing-fragments",
        "layer": "writing",
        "order": 0,
        "role": "Explore Raw Ideas"
      },
      {
        "id": "writing-beats",
        "layer": "writing",
        "order": 1,
        "role": "Narrative Beat Builder"
      },
      {
        "id": "writing-shape",
        "layer": "writing",
        "order": 2,
        "role": "Paragraph Shaper"
      },
      {
        "id": "ask-matt",
        "layer": "standalone",
        "order": 0,
        "role": "Interactive Router"
      },
      {
        "id": "ea",
        "layer": "standalone",
        "order": 1,
        "role": "Wiki + Delegation Coordinator"
      },
      {
        "id": "grill-me",
        "layer": "standalone",
        "order": 2,
        "role": "Stateless Interview"
      },
      {
        "id": "claude-handoff",
        "layer": "standalone",
        "order": 3,
        "role": "Claude BG Handoff"
      },
      {
        "id": "loop-me",
        "layer": "standalone",
        "order": 4,
        "role": "Recurring Loop Spec"
      },
      {
        "id": "wait-what",
        "layer": "standalone",
        "order": 5,
        "role": "Plain-English Reset"
      },
      {
        "id": "wizard",
        "layer": "standalone",
        "order": 6,
        "role": "Human-Only Bash Wizard"
      },
      {
        "id": "setup-ts-deep-modules",
        "layer": "standalone",
        "order": 7,
        "role": "Boundary Lint Setup"
      },
      {
        "id": "git-guardrails-claude-code",
        "layer": "standalone",
        "order": 8,
        "role": "Destructive Git Hook"
      },
      {
        "id": "software-factory",
        "layer": "standalone",
        "order": 9,
        "role": "Autonomous Factory Design"
      },
      {
        "id": "perfect-docs",
        "layer": "standalone",
        "order": 10,
        "role": "Library Docs Site Spec"
      },
      {
        "id": "migrate-to-shoehorn",
        "layer": "standalone",
        "order": 11,
        "role": "Test Type Migration"
      },
      {
        "id": "scaffold-exercises",
        "layer": "standalone",
        "order": 12,
        "role": "Course Exercise Stubs"
      }
    ],
    "edges": [
      {
        "from": "grill-with-docs",
        "to": "to-spec",
        "kind": "flows-into",
        "label": "settled design -> spec"
      },
      {
        "from": "to-spec",
        "to": "to-tickets",
        "kind": "flows-into",
        "label": "slice tracer bullets"
      },
      {
        "from": "to-tickets",
        "to": "implement",
        "kind": "flows-into",
        "label": "1 ticket / session"
      },
      {
        "from": "to-tickets",
        "to": "implement-spec",
        "kind": "flows-into",
        "label": "parallel worktrees"
      },
      {
        "from": "implement",
        "to": "pr",
        "kind": "flows-into",
        "label": "verified commits"
      },
      {
        "from": "implement-spec",
        "to": "pr",
        "kind": "flows-into",
        "label": "integration branch"
      },
      {
        "from": "pr",
        "to": "retro",
        "kind": "flows-into",
        "label": "close loop"
      },
      {
        "from": "grill-with-docs",
        "to": "handoff",
        "kind": "detour",
        "label": "detour to prototype"
      },
      {
        "from": "handoff",
        "to": "prototype",
        "kind": "detour",
        "label": "fresh dir/session"
      },
      {
        "from": "prototype",
        "to": "to-spec",
        "kind": "detour",
        "label": "fold validated proof"
      },
      {
        "from": "research",
        "to": "grill-with-docs",
        "kind": "flows-into",
        "label": "primary facts"
      },
      {
        "from": "to-questionnaire",
        "to": "grill-with-docs",
        "kind": "flows-into",
        "label": "stakeholder answers"
      },
      {
        "from": "improve-codebase-architecture",
        "to": "grill-with-docs",
        "kind": "flows-into",
        "label": "picked candidate"
      },
      {
        "from": "wayfinder",
        "to": "to-spec",
        "kind": "flows-into",
        "label": "cleared map -> spec"
      },
      {
        "from": "triage",
        "to": "implement",
        "kind": "flows-into",
        "label": "agent-ready issue"
      },
      {
        "from": "diagnosing-bugs",
        "to": "retro",
        "kind": "flows-into",
        "label": "prevent recurrence"
      },
      {
        "from": "diagnosing-bugs",
        "to": "improve-codebase-architecture",
        "kind": "detour",
        "label": "no seam to test"
      },
      {
        "from": "grill-with-docs",
        "to": "grilling",
        "kind": "invokes",
        "label": "decision tree interview"
      },
      {
        "from": "grill-with-docs",
        "to": "domain-modeling",
        "kind": "invokes",
        "label": "GLOSSARY + ADRs"
      },
      {
        "from": "grill-me",
        "to": "grilling",
        "kind": "invokes",
        "label": "stateless interview"
      },
      {
        "from": "implement",
        "to": "tdd",
        "kind": "invokes",
        "label": "red-green slices"
      },
      {
        "from": "implement",
        "to": "code-review",
        "kind": "invokes",
        "label": "2-axis review"
      },
      {
        "from": "implement-spec",
        "to": "tdd",
        "kind": "invokes",
        "label": "per-worker TDD"
      },
      {
        "from": "implement-spec",
        "to": "code-review",
        "kind": "invokes",
        "label": "branch review"
      },
      {
        "from": "retro",
        "to": "writing-for-agents",
        "kind": "invokes",
        "label": "steering craft"
      },
      {
        "from": "improve-codebase-architecture",
        "to": "codebase-design",
        "kind": "invokes",
        "label": "deep-module vocab"
      },
      {
        "from": "improve-codebase-architecture",
        "to": "grilling",
        "kind": "invokes",
        "label": "grill refactor"
      },
      {
        "from": "improve-codebase-architecture",
        "to": "domain-modeling",
        "kind": "invokes",
        "label": "update docs"
      },
      {
        "from": "setup-ts-deep-modules",
        "to": "codebase-design",
        "kind": "invokes",
        "label": "boundary terms"
      },
      {
        "from": "triage",
        "to": "grilling",
        "kind": "invokes",
        "label": "clarify gaps"
      },
      {
        "from": "triage",
        "to": "domain-modeling",
        "kind": "invokes",
        "label": "terms & ADRs"
      },
      {
        "from": "wayfinder",
        "to": "research",
        "kind": "invokes",
        "label": "research tickets"
      },
      {
        "from": "wayfinder",
        "to": "prototype",
        "kind": "invokes",
        "label": "prototype tickets"
      },
      {
        "from": "wayfinder",
        "to": "grilling",
        "kind": "invokes",
        "label": "grilling tickets"
      },
      {
        "from": "loop-me",
        "to": "grilling",
        "kind": "invokes",
        "label": "loop interview"
      },
      {
        "from": "ea",
        "to": "to-spec",
        "kind": "invokes",
        "label": "large work"
      },
      {
        "from": "ea",
        "to": "to-tickets",
        "kind": "invokes",
        "label": "slice tickets"
      },
      {
        "from": "ea",
        "to": "implement-spec",
        "kind": "invokes",
        "label": "parallel build"
      },
      {
        "from": "ea",
        "to": "retro",
        "kind": "invokes",
        "label": "1-in-5 retro"
      },
      {
        "from": "writing-fragments",
        "to": "grilling",
        "kind": "invokes",
        "label": "mine fragments"
      },
      {
        "from": "writing-fragments",
        "to": "writing-beats",
        "kind": "flows-into",
        "label": "beat-by-beat"
      },
      {
        "from": "writing-fragments",
        "to": "writing-shape",
        "kind": "flows-into",
        "label": "paragraph flow"
      },
      {
        "from": "to-spec",
        "to": "setup-matt-pocock-skills",
        "kind": "requires",
        "label": "issue tracker"
      },
      {
        "from": "to-tickets",
        "to": "setup-matt-pocock-skills",
        "kind": "requires",
        "label": "issue tracker"
      },
      {
        "from": "triage",
        "to": "setup-matt-pocock-skills",
        "kind": "requires",
        "label": "triage labels"
      },
      {
        "from": "wayfinder",
        "to": "setup-matt-pocock-skills",
        "kind": "requires",
        "label": "tracker + blocking"
      },
      {
        "from": "implement-spec",
        "to": "setup-matt-pocock-skills",
        "kind": "requires",
        "label": "tracker config"
      },
      {
        "from": "code-review",
        "to": "setup-matt-pocock-skills",
        "kind": "requires",
        "label": "spec lookup"
      },
      {
        "from": "grill-me",
        "to": "grill-with-docs",
        "kind": "alternative-to",
        "label": "no repo vs repo docs"
      },
      {
        "from": "claude-handoff",
        "to": "handoff",
        "kind": "alternative-to",
        "label": "bg agent vs file"
      },
      {
        "from": "implement-spec",
        "to": "implement",
        "kind": "alternative-to",
        "label": "parallel vs serial"
      },
      {
        "from": "writing-shape",
        "to": "writing-beats",
        "kind": "alternative-to",
        "label": "paragraphs vs beats"
      }
    ],
    "journeys": [
      {
        "id": "idea-to-ship",
        "title": "Main Flow: Idea -> Ship",
        "description": "The primary path from raw idea to shipped PR and upgraded agent environment.",
        "steps": [
          {
            "node": "grill-with-docs",
            "invokes": [
              "grilling",
              "domain-modeling"
            ],
            "note": "Start inside your repo: sharpen every decision branch while writing GLOSSARY.md and ADRs inline."
          },
          {
            "node": "to-spec",
            "invokes": [],
            "note": "In the same context window, collapse your settled decisions into a specification and confirm testing seams."
          },
          {
            "node": "to-tickets",
            "invokes": [],
            "note": "Slice the spec into vertical tracer-bullet tickets with explicit blocking edges, then clear context."
          },
          {
            "node": "implement-spec",
            "invokes": [
              "tdd",
              "code-review"
            ],
            "note": "Orchestrate parallel implementers in isolated worktrees (each driving TDD) and close with 2-axis code-review."
          },
          {
            "node": "pr",
            "invokes": [],
            "note": "Generate a compact, evidence-backed pull request body with merge-danger rating."
          },
          {
            "node": "retro",
            "invokes": [
              "writing-for-agents"
            ],
            "note": "Close the loop: inspect session friction and turn mechanical mistakes into automated checks."
          }
        ]
      },
      {
        "id": "foggy-greenfield",
        "title": "Foggy Greenfield (Wayfinder)",
        "description": "When an effort is too big or foggy for one grilling session.",
        "steps": [
          {
            "node": "setup-matt-pocock-skills",
            "invokes": [],
            "note": "Ensure your issue tracker and blocking link support are configured once."
          },
          {
            "node": "wayfinder",
            "invokes": [
              "research",
              "prototype",
              "grilling"
            ],
            "note": "Chart a map issue of decision tickets—resolving unknowns via research, prototypes, and grilling."
          },
          {
            "node": "to-spec",
            "invokes": [],
            "note": "Once the fog clears, collapse the map's linked decisions into one buildable spec."
          },
          {
            "node": "to-tickets",
            "invokes": [],
            "note": "Break the spec into executable implementation slices ready for /implement or /implement-spec."
          }
        ]
      },
      {
        "id": "hard-bug",
        "title": "Hard Bug -> Prevention",
        "description": "Isolate intermittent flakes or regressions, then fix the underlying architecture.",
        "steps": [
          {
            "node": "diagnosing-bugs",
            "invokes": [],
            "note": "Refuse to guess until you build a fast, deterministic red feedback loop and isolate the root cause."
          },
          {
            "node": "retro",
            "invokes": [
              "writing-for-agents"
            ],
            "note": "In the same session, identify what automated check or guardrail would have prevented the bug."
          },
          {
            "node": "improve-codebase-architecture",
            "invokes": [
              "codebase-design",
              "grilling",
              "domain-modeling"
            ],
            "note": "If the bug lacked a testable seam, survey deepening opportunities and plan a clean module boundary."
          }
        ]
      },
      {
        "id": "writing-pipeline",
        "title": "Writing Pipeline (Explore -> Exploit)",
        "description": "Separate raw idea mining from structured article assembly.",
        "steps": [
          {
            "node": "writing-fragments",
            "invokes": [
              "grilling"
            ],
            "note": "Explore freely: mine sharp observations and leading words into a raw fragments file without forcing an outline."
          },
          {
            "node": "writing-shape",
            "invokes": [],
            "note": "Exploit the read-only pile paragraph by paragraph, grounding every concept before using it (or use /writing-beats for narrative branching)."
          }
        ]
      }
    ],
    "skills": {
      "ask-matt": {
        "status": "enabled",
        "summary": "Routes you to the right skill or workflow in this collection. Reads target skill instructions before it recommends a path or skips a step.",
        "whenToUse": [
          "You do not remember which skill or workflow fits your current task.",
          "You want to choose between main-flow, on-ramp, codebase-health, or standalone skills.",
          "You need guidance at a phase boundary on whether to continue, clear, hand off, compact, or spawn a subagent."
        ],
        "howItWorks": [
          "Reads a target skill's `SKILL.md` before stating what it does or recommending a skip.",
          "Maps your situation onto the main flow, an on-ramp, codebase health, vocabulary layer, or standalone skills.",
          "Recommends the next skill to invoke and explains context-hygiene or phase-boundary choices."
        ],
        "produces": "Skill and workflow recommendation",
        "taskGroup": "Workflow",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike execution skills, ask-matt only recommends which skill or workflow to run next.",
          "Unlike ea, ask-matt does not delegate tasks or maintain a persistent wiki."
        ],
        "examples": [
          "/ask-matt which skill fits a large greenfield feature?",
          "/ask-matt should I hand off or compact at this boundary?"
        ],
        "manualOnly": true
      },
      "claude-handoff": {
        "status": "enabled",
        "summary": "Writes a redacted handoff summary to the OS temp directory and starts a fresh Claude Code background agent immediately. References existing artifacts instead of duplicating them.",
        "whenToUse": [
          "You want a fresh background Claude agent to pick up the current conversation immediately.",
          "You want to offload follow-up work to a named background job managed via `claude agents`."
        ],
        "howItWorks": [
          "Writes a redacted handoff summary with a suggested-skills section and references to existing artifacts.",
          "Tailors the summary to any focus arguments you passed and saves it to the OS temporary directory.",
          "Launches `claude --bg --name` in the current working directory using the summary file as its prompt."
        ],
        "produces": "Redacted handoff summary file and running Claude Code background agent",
        "taskGroup": "Workflow",
        "externalWrites": [
          "OS temp directory handoff file",
          "Claude Code background agent process"
        ],
        "platformLimits": [
          "Manual slash command only",
          "Requires Claude Code CLI (`claude --bg`)"
        ],
        "differences": [
          "Unlike handoff, claude-handoff launches a Claude Code background agent immediately instead of only saving a portable file.",
          "Unlike ea, claude-handoff starts one handoff session instead of acting as a persistent coordinator."
        ],
        "examples": [
          "/claude-handoff finish the payment retry tests",
          "/claude-handoff investigate the failing CI migration"
        ],
        "manualOnly": true
      },
      "code-review": {
        "status": "enabled",
        "summary": "Reviews git changes since a fixed point across two separate axes: coding standards and spec compliance. Runs both axes in parallel subagents and reports findings side by side.",
        "whenToUse": [
          "You want to review a branch, pull request, or work-in-progress changes since a commit, branch, tag, or merge-base.",
          "An implementation skill or the agent checks a diff against both coding standards and the originating spec."
        ],
        "howItWorks": [
          "Resolves the fixed point, confirms the diff is non-empty, and collects commits plus untracked files.",
          "Locates the originating spec and all repo coding-standard files, combining them with the Fowler code-smell baseline.",
          "Runs parallel Standards and Spec subagents in fresh context windows against the diff.",
          "Presents both reports under separate headings with a per-axis finding count and worst issue."
        ],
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
        "manualOnly": false
      },
      "codebase-design": {
        "status": "enabled",
        "summary": "Defines shared vocabulary and principles for designing deep modules with small interfaces and clean seams. Guides interface design for caller leverage, maintainer locality, and testability.",
        "whenToUse": [
          "You want to design or improve a module's interface, find deepening opportunities, or decide where a seam goes.",
          "You want to make code more testable or AI-navigable.",
          "Another skill such as `tdd`, `improve-codebase-architecture`, or `setup-ts-deep-modules` needs deep-module vocabulary."
        ],
        "howItWorks": [
          "Applies exact deep-module terms (module, interface, implementation, depth, seam, adapter, leverage, locality).",
          "Evaluates interfaces for small surface area, hidden complexity, and real versus hypothetical seams.",
          "Uses the deletion test to spot shallow pass-through modules.",
          "Guides testable interface choices such as injecting dependencies and returning results instead of mutating state."
        ],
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
        "manualOnly": false
      },
      "diagnosing-bugs": {
        "status": "enabled",
        "summary": "Diagnoses hard bugs and performance regressions by building a fast, deterministic failing feedback loop first. Minimizes the reproduction and ranks hypotheses before testing fixes.",
        "whenToUse": [
          "You say 'diagnose' or 'debug this' for a hard bug, intermittent flake, or performance regression.",
          "Something is broken, throwing, failing, or slow and resists a first-glance fix."
        ],
        "howItWorks": [
          "Reads `GLOSSARY.md` and nearby ADRs, and redacts secrets from all commands, outputs, and artifacts.",
          "Builds and tightens a fast, deterministic, red-capable feedback loop before forming any hypothesis.",
          "Reproduces the exact reported symptom and strips the repro down to the smallest load-bearing scenario.",
          "Generates 3-5 ranked hypotheses and tests them against the loop to isolate the root cause."
        ],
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
        "manualOnly": false
      },
      "domain-modeling": {
        "status": "enabled",
        "summary": "Sharpens a project's domain language by challenging fuzzy or overloaded terms during design. Updates GLOSSARY.md inline and writes ADRs for hard-to-reverse trade-offs.",
        "whenToUse": [
          "You are discussing codebase terminology or resolving fuzzy and overloaded domain terms.",
          "You want to write or edit `GLOSSARY.md` or record an Architecture Decision Record (ADR).",
          "Another skill such as `grill-with-docs`, `triage`, or `wayfinder` updates the domain model during a session."
        ],
        "howItWorks": [
          "Checks `GLOSSARY.md` (or `GLOSSARY-MAP.md`) and `docs/adr/`, creating files lazily when first needed.",
          "Challenges conflicting or vague terms, qualifies generic nouns, and stress-tests boundaries with concrete scenarios.",
          "Cross-references user statements against the code and updates `GLOSSARY.md` inline as terms resolve.",
          "Offers to write an ADR only when a decision is hard to reverse, surprising without context, and a real trade-off."
        ],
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
        "manualOnly": false
      },
      "ea": {
        "status": "enabled",
        "summary": "Acts as a persistent executive assistant that delegates hands-on tasks to background subagents to keep your context clean. Records dated decisions and findings in an interlinked markdown wiki.",
        "whenToUse": [
          "You want an executive assistant that handles any task without requiring you to manage its context window.",
          "You want durable cross-session memory in a markdown wiki and automatic delegation to background subagents."
        ],
        "howItWorks": [
          "Queries the shared markdown wiki's `index.md` and linked pages before making decisions or briefing subagents.",
          "Delegates hands-on work to background subagents with fresh context windows using context pointers.",
          "Relays outcomes and decisions back to you, then ingests durable findings as dated, commit-cited wiki claims.",
          "Runs periodic wiki lints, retros on roughly one in five subagent runs, and offers environment fixes after friction."
        ],
        "produces": "Interlinked markdown wiki pages and delegated subagent outcomes",
        "taskGroup": "Workflow",
        "externalWrites": [
          "Markdown wiki files (index.md and topic pages)",
          "Delegated subagent changes"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike ask-matt, ea delegates tasks and retains durable memory in a wiki instead of only routing you to a skill.",
          "Unlike implement-spec, ea handles arbitrary ongoing work and wiki memory rather than one spec's ticket graph."
        ],
        "examples": [
          "/ea coordinate the auth migration and log decisions in our wiki",
          "/ea delegate queue provider research and summarize what I must decide"
        ],
        "manualOnly": true
      },
      "git-guardrails-claude-code": {
        "status": "enabled",
        "summary": "Installs a Claude Code PreToolUse hook that blocks destructive git commands such as push, hard reset, clean, and branch deletion. Merges the hook into project or global settings and supports custom patterns.",
        "whenToUse": [
          "You want to block destructive git commands like `git push`, `git reset --hard`, `git clean`, or `git branch -D` in Claude Code.",
          "You want to install project-level or global git safety hooks."
        ],
        "howItWorks": [
          "Asks whether to install the hook for the current project or globally for all projects.",
          "Copies `scripts/block-dangerous-git.sh` into `.claude/hooks/` or `~/.claude/hooks/` and marks it executable.",
          "Merges the `PreToolUse` Bash hook entry into `.claude/settings.json` or `~/.claude/settings.json` without overwriting other settings.",
          "Asks if you want to customize blocked patterns, edits the script if needed, and runs a verification test."
        ],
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
        "manualOnly": false
      },
      "grill-me": {
        "status": "enabled",
        "summary": "Runs a stateless interview to stress-test a plan, design, or idea without writing repo documentation. Delegates directly to the grilling interview primitive.",
        "whenToUse": [
          "You want a relentless interview to sharpen a plan, design, or piece of writing without saving docs to a repo.",
          "You are working outside a code repository and want stateless design grilling."
        ],
        "howItWorks": [
          "Invokes the `grilling` skill directly with no doc-writing wrapper.",
          "Walks your idea as a design tree one round of frontier questions at a time with recommended answers.",
          "Continues until the frontier is empty and you confirm shared understanding."
        ],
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
        "manualOnly": true
      },
      "grill-with-docs": {
        "status": "enabled",
        "summary": "Runs a stateful design interview that sharpens your plan while writing domain documentation inline. Combines grilling and domain-modeling to update GLOSSARY.md and ADRs.",
        "whenToUse": [
          "You have an idea to sharpen inside a working repository and want to keep a paper trail.",
          "You want to start the main idea-to-ship flow while updating `GLOSSARY.md` and ADRs inline."
        ],
        "howItWorks": [
          "Invokes both the `grilling` skill and the `domain-modeling` skill together.",
          "Interviews you round by round across the design-tree frontier with recommended answers.",
          "Challenges fuzzy terms, cross-references code, and writes resolved terms to `GLOSSARY.md` and qualifying decisions to ADRs."
        ],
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
        "manualOnly": true
      },
      "grilling": {
        "status": "enabled",
        "summary": "Defines the core interview primitive that walks a design tree one frontier round at a time with recommended answers. Dispatches subagents to look up facts so you only make decisions.",
        "whenToUse": [
          "You want to stress-test a plan, decision, or idea through a structured interview.",
          "You use a 'grill' trigger phrase, or another skill runs an internal interview loop."
        ],
        "howItWorks": [
          "Maps the problem as a design tree and identifies the current frontier of unblocked decisions.",
          "Dispatches fresh subagents to look up facts from the environment instead of asking you for them.",
          "Asks all frontier questions in numbered rounds with a recommended answer worded for yes-acceptance.",
          "Recomputes the frontier after your answers and stops only when the frontier is empty and you confirm."
        ],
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
        "manualOnly": false
      },
      "handoff": {
        "status": "enabled",
        "summary": "Compacts the current conversation into a timestamped, redacted markdown handoff file in the OS temp directory. Includes suggested skills and artifact pointers so a fresh agent can resume work.",
        "whenToUse": [
          "You want to move work to a fresh session in a new harness, a new directory, or with a colleague.",
          "You want to fork a side task mid-phase, such as detours to a prototype and back."
        ],
        "howItWorks": [
          "Writes a timestamped summary warning the next agent to re-verify live state before acting.",
          "Lists suggested skills to invoke and references specs, ADRs, issues, commits, and diffs by path or URL.",
          "Redacts secrets and sensitive data, tailors content to your focus argument, and saves the file to the OS temp directory."
        ],
        "produces": "Portable markdown handoff file in the OS temp directory",
        "taskGroup": "Workflow",
        "externalWrites": [
          "OS temp directory handoff file"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike claude-handoff, handoff only saves a portable markdown file and does not launch a background Claude Code agent.",
          "Unlike to-spec, handoff transfers session context across boundaries rather than publishing a feature spec to an issue tracker."
        ],
        "examples": [
          "/handoff build a UI prototype in a separate directory",
          "/handoff continue implementing ticket #14 in another harness"
        ],
        "manualOnly": true
      },
      "implement": {
        "status": "enabled",
        "summary": "Implements a spec or ticket in the current session using TDD, frequent typechecking, and targeted test runs. Commits the work, runs code-review, and commits review fixes on top.",
        "whenToUse": [
          "You want to build a single ticket or small spec in the current context window.",
          "You are working through `/to-tickets` output one ticket at a time, clearing context between runs."
        ],
        "howItWorks": [
          "Fetches the referenced ticket and its spec from the issue tracker, states the title, and asks if ambiguous.",
          "Invokes `tdd` before changing behavior, running typechecks and targeted tests regularly and the full suite at the end.",
          "Commits the completed work to the current branch.",
          "Invokes `code-review` on all session commits and commits any fixes on top."
        ],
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
        "manualOnly": true
      },
      "implement-spec": {
        "status": "enabled",
        "summary": "Executes an entire spec's ticket graph by running parallel implementer subagents in isolated git worktrees and merging them onto one integration branch. Runs a final code-review, fixes issues, updates the PR or closes tickets, and cleans up worktrees.",
        "whenToUse": [
          "You want to implement an entire spec and its `/to-tickets` task graph in one orchestrated run.",
          "You want parallel subagents to build independent frontier tickets onto a single integration branch."
        ],
        "howItWorks": [
          "Reads the spec and tickets as a task graph, optionally running an exploration subagent to save shared notes.",
          "Creates an integration branch and spawns fresh implementer subagents in separate worktrees for ready frontier tickets.",
          "Runs each implementer with `tdd`, merges completed branches via a merger subagent, and dispatches newly unblocked tickets.",
          "Runs `code-review` on the integration branch, fixes findings in one implementer subagent, updates the PR or closes tickets, and cleans up worktrees."
        ],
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
        "manualOnly": true
      },
      "improve-codebase-architecture": {
        "status": "enabled",
        "summary": "Scans recent codebase hotspots for shallow modules and opens a visual HTML report with before/after diagrams in the OS temp directory. Grills through the chosen candidate while updating GLOSSARY.md and ADRs.",
        "whenToUse": [
          "You have spare time to find architectural friction and shallow modules in a codebase.",
          "You want to improve testability and AI-navigability before starting new feature work."
        ],
        "howItWorks": [
          "Scopes exploration to a named area or recent `git log` hot spots, reads `GLOSSARY.md` and ADRs, and spawns a fresh explorer subagent.",
          "Evaluates candidates with `codebase-design` terms and the deletion test, flagging only real ADR conflicts.",
          "Generates and opens a self-contained HTML report in the OS temp directory with Tailwind/Mermaid before-and-after visuals and recommendation badges.",
          "Runs `grilling` and `domain-modeling` on the candidate you pick, updating `GLOSSARY.md` or offering an ADR inline."
        ],
        "produces": "Self-contained visual HTML architecture report and design decisions",
        "taskGroup": "Architecture",
        "externalWrites": [
          "OS temp directory HTML report",
          "GLOSSARY.md",
          "docs/adr/*.md"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike codebase-design, improve-codebase-architecture surveys a codebase and opens an HTML report instead of only providing design vocabulary.",
          "Unlike setup-ts-deep-modules, improve-codebase-architecture proposes architectural refactors rather than installing dependency-cruiser checks."
        ],
        "examples": [
          "/improve-codebase-architecture",
          "/improve-codebase-architecture packages/core/src/sync"
        ],
        "manualOnly": true
      },
      "loop-me": {
        "status": "enabled",
        "summary": "Runs a stateful grilling interview to spot recurring loops in your life or work and write complete workflow specs. Maintains specs in workflows/*.md and workspace vocabulary in NOTES.md.",
        "whenToUse": [
          "You want to turn recurring personal or work activities into implementable workflow specs.",
          "You want to discover repeatable loops in your workspace and specify them under `workflows/*.md`."
        ],
        "howItWorks": [
          "Reads `NOTES.md` and interviews you about your tools, channels, and terminology if the file is empty or thin.",
          "Runs a stateful `/grilling` session using loop vocabulary (trigger, checkpoint, push right, brief) without mandating unnecessary structure.",
          "Creates, edits, or deletes specs in `workflows/*.md` as decisions resolve.",
          "Continues grilling until an implementer agent could build the workflow without asking a single question."
        ],
        "produces": "Workflow spec files in workflows/*.md and notes in NOTES.md",
        "taskGroup": "Planning",
        "externalWrites": [
          "workflows/*.md",
          "NOTES.md"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike grill-with-docs, loop-me outputs recurring workflow specs in workflows/*.md and NOTES.md rather than software GLOSSARY.md and ADRs.",
          "Unlike to-spec, loop-me interviews you relentlessly to specify personal or operational loops instead of publishing a coding spec to a tracker."
        ],
        "examples": [
          "/loop-me morning inbox triage",
          "/loop-me"
        ],
        "manualOnly": true
      },
      "migrate-to-shoehorn": {
        "status": "enabled",
        "summary": "Migrates TypeScript test files from `as` type assertions and verbose mocks to `@total-typescript/shoehorn` helpers like `fromPartial()` and `fromAny()`. Applies strictly to test code and never production code.",
        "whenToUse": [
          "You want to replace `as` or `as unknown as` type assertions in TypeScript test files.",
          "You need to pass partial or intentionally wrong test data without faking large objects."
        ],
        "howItWorks": [
          "Installs `@total-typescript/shoehorn` for test code only, keeping production code untouched.",
          "Replaces large faked test objects and `as Type` assertions with `fromPartial()`.",
          "Replaces double-cast `as unknown as Type` assertions for intentionally wrong data with `fromAny()`."
        ],
        "produces": "Refactored TypeScript test files using @total-typescript/shoehorn",
        "taskGroup": "Testing",
        "externalWrites": [
          "package.json (dependency install)",
          "Test file edits"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike setup-ts-deep-modules, migrate-to-shoehorn refactors test type assertions rather than enforcing package import boundaries.",
          "Unlike implement, migrate-to-shoehorn performs a targeted test-typing migration instead of building a feature from a spec."
        ],
        "examples": [
          "/migrate-to-shoehorn replace as assertions in packages/core tests",
          "/migrate-to-shoehorn convert mock Request objects to fromPartial"
        ],
        "manualOnly": false
      },
      "perfect-docs": {
        "status": "enabled",
        "summary": "Defines the target architecture and CI checks for a library documentation site across quick starts, Learn, Guides, and Reference. Enforces one home per fact, learning-graph order, checked code examples, full export coverage, and redirects.",
        "whenToUse": [
          "You are writing, restructuring, or auditing a library's documentation site.",
          "You need to decide where a fact belongs or add CI checks that keep docs true to the code."
        ],
        "howItWorks": [
          "Measures the site against the target architecture: mode quick starts, Learn, Guides, and hand-written Reference entries.",
          "Enforces one home per fact, acyclic learning-graph order with no forward mentions, and exact vocabulary.",
          "Reads topic files (`learn.md`, `guides.md`, `reference.md`, `examples.md`, `links.md`, `style.md`) for the area touched.",
          "Defines five CI checks (examples, coverage, cross-links, links, redirects) plus a manual style review."
        ],
        "produces": "Documentation site structure, edits, audit findings, or CI check rules",
        "taskGroup": "Documentation",
        "externalWrites": [
          "Documentation files (when editing)"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike writing-for-agents, perfect-docs targets human developer documentation sites rather than agent steering files and skills.",
          "Unlike domain-modeling, perfect-docs structures a full library docs site instead of maintaining GLOSSARY.md and ADRs."
        ],
        "examples": [
          "/perfect-docs audit our docs site for forward mentions and missing exports",
          "/perfect-docs design the Learn and Reference split for our SDK"
        ],
        "manualOnly": false
      },
      "pr": {
        "status": "enabled",
        "summary": "Writes a concise pull request body with the smallest useful visual summary, before/after verification evidence, and merge danger assessment. Uses domain language from GLOSSARY.md and labels one-way versus two-way doors.",
        "whenToUse": [
          "The agent writes or updates a pull request body.",
          "You want a compact, review-ready PR description with visual summary, evidence, and merge risk."
        ],
        "howItWorks": [
          "Writes a preamble-free PR body using domain terms from `GLOSSARY.md`.",
          "Picks the smallest visual for the Summary section (pseudocode, call tree, component tree, file tree, or Mermaid diagram).",
          "Adds Before/After Evidence such as test runs, command outputs, or screenshots.",
          "Assesses Merge Danger with a one-way or two-way door call and a one-word Blast Radius."
        ],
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
        "manualOnly": false
      },
      "prototype": {
        "status": "enabled",
        "summary": "Builds fast, runnable throwaway code to answer one UI or logic/state design question without production polish or persistence. Commits the validated prototype to a throwaway branch and links it from the implementation issue.",
        "whenToUse": [
          "You want to sanity-check whether a state model or business logic feels right before building it.",
          "You want to explore what a UI should look like with fast throwaway code."
        ],
        "howItWorks": [
          "Determines whether the question is logic (`LOGIC.md`) or UI (`UI.md`) and reads the matching guide.",
          "Builds clearly marked throwaway code near its real target with in-memory state, zero polish, and one-command startup.",
          "Surfaces full relevant state after every action or variant switch so you can judge behavior directly.",
          "Folds validated decisions into real code, commits the prototype to a `prototype/<name>` branch, and links it from the issue."
        ],
        "produces": "Runnable throwaway UI or logic prototype on a throwaway git branch",
        "taskGroup": "Implementation",
        "externalWrites": [
          "Throwaway prototype files",
          "git branch and commit (prototype branch)"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike implement, prototype skips tests and polish to settle one design question rather than shipping production code.",
          "Unlike diagnosing-bugs, prototype explores an unbuilt UI or state model rather than isolating an existing failure."
        ],
        "examples": [
          "/prototype test whether our conflict-resolution state machine feels right",
          "/prototype explore two layouts for the skill filter toolbar"
        ],
        "manualOnly": false
      },
      "research": {
        "status": "enabled",
        "summary": "Delegates fact-finding to a fresh background agent that investigates a question strictly against primary sources such as official docs and source code. Saves cited findings into a single Markdown file in the repository.",
        "whenToUse": [
          "You want a topic researched or official docs and API facts gathered from primary sources.",
          "You want to delegate reading legwork to a background agent while you keep working."
        ],
        "howItWorks": [
          "Spawns a background agent with a fresh context window to investigate your question.",
          "Follows every claim back to high-trust primary sources such as official docs, source code, specs, or first-party APIs.",
          "Writes cited findings to a single Markdown file in the repo's existing research-notes location or a sensible path."
        ],
        "produces": "Cited Markdown research file in the repository",
        "taskGroup": "Planning",
        "externalWrites": [
          "Repository Markdown research file"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike grill-with-docs, research gathers external primary-source facts asynchronously rather than interviewing you for design decisions.",
          "Unlike to-questionnaire, research queries documentation and code rather than asking another human."
        ],
        "examples": [
          "/research compare Vitest v8 coverage options against official docs",
          "/research investigate GitHub sub-issue API limits"
        ],
        "manualOnly": false
      },
      "retro": {
        "status": "enabled",
        "summary": "Audits a coding session's primary sources to propose ranked improvements to the agent's environment, such as navigation pointers, automated checks, coding standards, and tooling. Turns mechanical mistakes into deterministic checks and reserves CODING_STANDARDS.md for judgement calls.",
        "whenToUse": [
          "You finished a coding session, especially one that hit friction or mistakes, and want to improve future runs.",
          "You want to audit steering files, automated checks, coding standards, or agent tooling after a build."
        ],
        "howItWorks": [
          "Invokes `writing-for-agents` and reads primary sources from the current session or specified session logs.",
          "Audits seven categories: navigation, automated checks, coding standards, global `AGENTS.md`, tool economy, no-ops, and information access.",
          "Routes mechanical mistakes to deterministic checks and reserves `CODING_STANDARDS.md` for judgement calls.",
          "Presents ranked environment improvement candidates to you in order of severity."
        ],
        "produces": "Severity-ranked list of agent environment improvement candidates",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike code-review, retro improves the agent's environment (checks, pointers, standards) rather than reviewing feature code against a spec.",
          "Unlike writing-for-agents, retro inspects a completed session to identify environment gaps before editing steering documents."
        ],
        "examples": [
          "/retro",
          "/retro review why the last session missed the lint failure"
        ],
        "manualOnly": true
      },
      "scaffold-exercises": {
        "status": "enabled",
        "summary": "Creates numbered course section and exercise directories with problem, solution, or explainer stubs that pass `pnpm ai-hero-cli internal lint`. Runs the linter to verify the structure and commits the result.",
        "whenToUse": [
          "You want to scaffold course exercise directories, create exercise stubs, or set up a new course section.",
          "You need to move or renumber exercises while keeping `ai-hero-cli` linting green."
        ],
        "howItWorks": [
          "Parses the plan into numbered dash-case section (`XX-name`) and exercise (`XX.YY-name`) directories under `exercises/`.",
          "Creates `problem/`, `solution/`, or `explainer/` subfolders with non-empty `readme.md` files (defaulting to `explainer/`).",
          "Uses `git mv` when moving or renumbering exercises to preserve git history.",
          "Runs `pnpm ai-hero-cli internal lint`, fixes any violations until green, and commits the result."
        ],
        "produces": "Lint-passing course exercise directories and stub files",
        "taskGroup": "Setup",
        "externalWrites": [
          "exercises/ directories and stub files",
          "git mv (when renumbering)",
          "git commit"
        ],
        "platformLimits": [
          "Requires ai-hero-cli repo linter"
        ],
        "differences": [
          "Unlike setup-ts-deep-modules, scaffold-exercises generates AI Hero course exercise stubs rather than TypeScript package boundaries.",
          "Unlike perfect-docs, scaffold-exercises creates course exercise folders instead of library documentation sites."
        ],
        "examples": [
          "/scaffold-exercises create Section 05 Memory Skill Building from this outline",
          "/scaffold-exercises renumber 01.03 to 01.04"
        ],
        "manualOnly": false
      },
      "setup-matt-pocock-skills": {
        "status": "enabled",
        "summary": "Configures a repository for the engineering skills by setting up its issue tracker, triage labels, and domain doc layout. Writes docs/agents/ config files and adds an Agent skills section to CLAUDE.md or AGENTS.md.",
        "whenToUse": [
          "You are configuring a repository for the first time before using the other engineering skills.",
          "You need to set up or update the repo's issue tracker, triage label mapping, and domain-doc layout."
        ],
        "howItWorks": [
          "Inspects git remotes, `CLAUDE.md`/`AGENTS.md`, `GLOSSARY.md`, ADRs, `docs/agents/`, `.scratch/`, and whether `triage` is installed.",
          "Walks through issue tracker (GitHub, GitLab, local markdown, or custom), triage labels, and domain-doc layout one section at a time.",
          "Shows drafts of `docs/agents/issue-tracker.md`, `docs/agents/domain.md`, optional `docs/agents/triage-labels.md`, and the `## Agent skills` block.",
          "Updates the existing `CLAUDE.md` or `AGENTS.md` in place (or asks which to create) and writes the confirmed config files."
        ],
        "produces": "docs/agents/ configuration files and Agent skills section in CLAUDE.md or AGENTS.md",
        "taskGroup": "Setup",
        "externalWrites": [
          "docs/agents/issue-tracker.md",
          "docs/agents/domain.md",
          "docs/agents/triage-labels.md",
          "CLAUDE.md or AGENTS.md",
          "git remote / git mv (when needed)"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike git-guardrails-claude-code, setup-matt-pocock-skills configures tracker and domain conventions instead of git safety hooks.",
          "Unlike setup-ts-deep-modules, setup-matt-pocock-skills creates agent workflow docs rather than TypeScript dependency rules."
        ],
        "examples": [
          "/setup-matt-pocock-skills",
          "/setup-matt-pocock-skills configure local markdown issue tracking"
        ],
        "manualOnly": true
      },
      "setup-ts-deep-modules": {
        "status": "enabled",
        "summary": "Installs and configures dependency-cruiser in a TypeScript repo to enforce deep-module entry points, private subfolders, entry-point-only tests, and cycle-free imports. Scaffolds an example package and verifies that deep imports fail the check.",
        "whenToUse": [
          "You want to enforce deep-module package boundaries in a TypeScript repository using `dependency-cruiser`.",
          "You want to block deep imports into package subfolders and prevent circular dependencies."
        ],
        "howItWorks": [
          "Detects the package manager, packages root, and any existing `.dependency-cruiser.*` config, then installs `dependency-cruiser`.",
          "Writes or merges four error rules (entry-point boundary, intra-package freedom, tests through entry points, no cycles) into `.dependency-cruiser.cjs`.",
          "Adds a `lint:boundaries` script wired into the umbrella check command and scaffolds an example package.",
          "Proves the rules bite by observing a pass, an intentional deep-import failure, and a clean pass after reverting."
        ],
        "produces": ".dependency-cruiser.cjs config, lint:boundaries script, and starter example package",
        "taskGroup": "Setup",
        "externalWrites": [
          "package.json (devDependency and scripts)",
          ".dependency-cruiser.cjs",
          "Example package files"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike codebase-design, setup-ts-deep-modules installs executable dependency-cruiser enforcement rather than only providing design vocabulary.",
          "Unlike improve-codebase-architecture, setup-ts-deep-modules sets up automated boundary linting instead of auditing code for refactors."
        ],
        "examples": [
          "/setup-ts-deep-modules",
          "/setup-ts-deep-modules wire dependency-cruiser for packages/"
        ],
        "manualOnly": true
      },
      "software-factory": {
        "status": "enabled",
        "summary": "Provides canonical vocabulary and design rules for building an autonomous software factory of agent tasks, triggers, runners, and services. Helps you fill service slots, add review brakes, and throttle automation safely.",
        "whenToUse": [
          "You are designing or whiteboarding an automated agent system that turns tickets, PRs, and schedules into merged code.",
          "You want shared terminology and product-slot guidance for ticket trackers, runners, orchestrators, and observability."
        ],
        "howItWorks": [
          "Enforces canonical factory terms (task, trigger, run, runner, ticket tracker, ticket source, git host, orchestrator, observability platform).",
          "Starts from the user's concrete problem and consults `EXAMPLE-TASKS.md` when choosing tasks.",
          "Applies three brakes (automated checks, automated review, human review) and throttles triggers as trust grows.",
          "Consults slot survey docs and researches current products to fill each service slot, then questions every task's triggers."
        ],
        "produces": "Software factory architecture plan and service slot choices",
        "taskGroup": "Architecture",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike implement-spec, software-factory designs remote unattended agent pipelines rather than executing one spec in local worktrees.",
          "Unlike loop-me, software-factory models CI-driven engineering pipelines and services rather than personal recurring workflow specs."
        ],
        "examples": [
          "/software-factory design an automated GitHub triage and review pipeline",
          "/software-factory choose an orchestrator and runner for Linear tickets"
        ],
        "manualOnly": true
      },
      "to-questionnaire": {
        "status": "enabled",
        "summary": "Interviews you about a recipient and the exact answers you lack, then writes a structured discovery questionnaire Markdown file. Saves `to-questionnaire-<slug>.md` with prioritized, single-idea questions for async or meeting use.",
        "whenToUse": [
          "A decision is blocked on knowledge held by someone else rather than you or the codebase.",
          "You want to send a structured async or meeting questionnaire to gather missing facts or decisions."
        ],
        "howItWorks": [
          "Asks in one exchange who the recipient is, their role, expertise, and relationship to you.",
          "Asks in one exchange what specific facts or decisions you need back.",
          "Drafts prioritized, single-idea questions grouped by theme with brief context and optional why-this-matters notes.",
          "Writes the discovery questionnaire to `to-questionnaire-<slug>.md` in the current directory and reports the path."
        ],
        "produces": "Discovery questionnaire file (to-questionnaire-<slug>.md)",
        "taskGroup": "Planning",
        "externalWrites": [
          "to-questionnaire-<slug>.md"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike grill-me and grill-with-docs, to-questionnaire interviews you about sending questions to someone else instead of grilling you on the subject.",
          "Unlike research, to-questionnaire gathers missing context from a human stakeholder rather than primary-source docs."
        ],
        "examples": [
          "/to-questionnaire gather launch traffic requirements from the ops lead",
          "/to-questionnaire ask the legal team about data retention rules"
        ],
        "manualOnly": true
      },
      "to-spec": {
        "status": "enabled",
        "summary": "Synthesizes the current conversation and codebase context into a complete specification without running another interview. Confirms testing seams with you and publishes the spec to the configured issue tracker with the `ready-for-agent` label.",
        "whenToUse": [
          "You finished grilling or wayfinding and want to turn the current conversation into a published spec.",
          "You want to synthesize discussed decisions into a structured issue without another interview."
        ],
        "howItWorks": [
          "Explores the repo if needed, using `GLOSSARY.md` terms and respecting existing ADRs.",
          "Proposes the fewest, highest testing seams possible and confirms them with you.",
          "Synthesizes Problem Statement, Solution, extensive User Stories, Implementation Decisions, Testing Decisions, and Out of Scope.",
          "Publishes the spec to the configured issue tracker with the `ready-for-agent` label."
        ],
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
        "manualOnly": true
      },
      "to-tickets": {
        "status": "enabled",
        "summary": "Splits a spec, plan, or conversation into vertical tracer-bullet tickets with explicit blocking edges and confirms the breakdown with you. Publishes one issue or local markdown file per ticket in dependency order with the `ready-for-agent` label.",
        "whenToUse": [
          "You want to split a spec, plan, or conversation into implementable tracer-bullet tickets with blocking edges.",
          "You are preparing a multi-session build for `/implement` or `/implement-spec`."
        ],
        "howItWorks": [
          "Gathers context from the conversation or referenced spec and explores the repo for domain terms, ADRs, and prefactoring.",
          "Drafts vertical tracer-bullet slices (or expand-contract batches for wide refactors) sized for one context window with blocking edges.",
          "Quizzes you on granularity and dependencies until you approve the breakdown.",
          "Publishes tickets in dependency order as `.scratch/<feature>/issues/<NN>-<slug>.md` files or tracker issues labeled `ready-for-agent`."
        ],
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
        "manualOnly": true
      },
      "triage": {
        "status": "enabled",
        "summary": "Moves incoming issues and external PRs through canonical triage category and state roles on the configured tracker. Checks for redundancy or prior rejection, verifies claims, grills if needed, and posts AI-disclaimed briefs or closes wontfix items.",
        "whenToUse": [
          "Incoming bug reports, feature requests, or external pull requests are piling up on the issue tracker.",
          "You want to verify, categorize, grill, and turn raw issues into agent-ready briefs or close out-of-scope requests."
        ],
        "howItWorks": [
          "Queries the tracker to list unlabeled, `needs-triage`, and updated `needs-info` items, or opens a named issue/PR.",
          "Checks the codebase for existing implementations and `.out-of-scope/*.md` for prior rejections, then recommends a category and state.",
          "Verifies bug steps or PR diffs directly, and runs `grilling` plus `domain-modeling` if details are missing.",
          "Applies labels and posts an AI-disclaimed comment (agent brief, triage notes, or `wontfix` closure with `.out-of-scope/` record when rejected)."
        ],
        "produces": "Updated issue/PR labels, AI-disclaimed triage comments or agent briefs, and .out-of-scope/ notes",
        "taskGroup": "Workflow",
        "externalWrites": [
          "Configured issue tracker (labels, comments, closing issues)",
          ".out-of-scope/*.md",
          "GLOSSARY.md and docs/adr/*.md (if grilled)"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike to-tickets, triage processes raw incoming issues and external PRs you did not author rather than splitting your own spec.",
          "Unlike diagnosing-bugs, triage verifies claims to classify and brief an issue rather than executing a full root-cause debugging loop."
        ],
        "examples": [
          "/triage show me anything that needs my attention",
          "/triage look at #42 and move it to ready-for-agent"
        ],
        "manualOnly": true
      },
      "wait-what": {
        "status": "enabled",
        "summary": "Stops the agent and asks it to re-explain its last message in simpler ASD-STE100 English with missing context. Uses canonical domain terminology from GLOSSARY.md.",
        "whenToUse": [
          "The agent's last message was confusing, jumped ahead, or missed context you need.",
          "You want a simpler re-explanation using the project's canonical domain terms."
        ],
        "howItWorks": [
          "Pauses forward progress and adds the missing background context.",
          "Re-pitches the previous explanation in ASD-STE100 Simplified Technical English.",
          "Uses canonical ubiquitous language from `GLOSSARY.md` (following `GLOSSARY-MAP.md` if multiple contexts exist)."
        ],
        "produces": "Simpler, context-rich restatement of the previous message",
        "taskGroup": "Workflow",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike ask-matt, wait-what clarifies the agent's last message rather than selecting a skill or workflow.",
          "Unlike domain-modeling, wait-what reads GLOSSARY.md to explain clearly instead of editing the glossary."
        ],
        "examples": [
          "/wait-what",
          "/wait-what explain that migration step again"
        ],
        "manualOnly": true
      },
      "wayfinder": {
        "status": "enabled",
        "summary": "Plans a large, multi-session effort as a shared map issue with child decision tickets (`research`, `prototype`, `grilling`, `task`) on your issue tracker. Resolves decisions one at a time to clear fog of war until the effort is ready for `/to-spec`.",
        "whenToUse": [
          "You face a greenfield project or huge, foggy effort too large for one agent session to hold.",
          "You need to chart and resolve major decisions before writing a buildable spec."
        ],
        "howItWorks": [
          "Creates a `wayfinder:map` issue on the tracker recording Destination, Notes, Decisions so far, Not yet specified, and Out of scope.",
          "Creates child decision tickets (`research`, `prototype`, `grilling`, or `task`) with native blocking edges for sharp questions.",
          "Claims one open, unblocked frontier ticket at a time, resolves it via the matching skill, and records the decision gist on the map.",
          "Graduates fog-of-war items into new tickets as clarity grows until the route is clear to hand off to `/to-spec`."
        ],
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
        "manualOnly": true
      },
      "wizard": {
        "status": "enabled",
        "summary": "Generates an interactive bash script from a standard template that walks a human through manual setup, credential provisioning, or cutover steps. Opens URLs, captures secrets safely, writes `.env` and GitHub secrets, and passes static syntax checks.",
        "whenToUse": [
          "A procedure requires human-only steps like provisioning infrastructure, copying third-party API keys, or setting CI secrets.",
          "You need a guided one-off migration, cutover, or repeatable manual setup script."
        ],
        "howItWorks": [
          "Scans repo config, `.env*`, docs, and `.github/workflows/*` to scope every manual stage and captured value, then confirms the list.",
          "Maps exact clickable URLs, UI paths, storage targets (`.env`, GitHub secrets/vars), and secret-input flags for each stage.",
          "Copies `template.sh` and authors focused `stage` blocks using its library helpers without editing the library code.",
          "Validates syntax with `bash -n` (and `shellcheck`), sets executable permissions, statically traces all values, and hands off run instructions."
        ],
        "produces": "Executable interactive bash wizard script",
        "taskGroup": "Setup",
        "externalWrites": [
          "Interactive bash script file (scratch or scripts/)",
          ".env and GitHub secrets (when the human runs the script)"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike setup-matt-pocock-skills, wizard creates a custom interactive script for human-only external steps rather than writing repo agent configs.",
          "Unlike implement, wizard guides manual human actions instead of writing application code."
        ],
        "examples": [
          "/wizard generate a setup script for Stripe keys and GitHub CI secrets",
          "/wizard build a cutover script for our DNS migration"
        ],
        "manualOnly": false
      },
      "writing-beats": {
        "status": "enabled",
        "summary": "Assembles raw markdown material into an article one beat at a time using a choose-your-own-adventure loop. Tracks grounded concepts so every candidate beat uses only ideas the reader already knows.",
        "whenToUse": [
          "You have a markdown file of raw writing material and want to assemble it into an article beat by beat.",
          "You want to explore narrative paths choose-your-own-adventure style while grounding every concept before using it."
        ],
        "howItWorks": [
          "Asks where to save the article and settles with you which prerequisite concepts are already grounded for the audience.",
          "Proposes 2-3 reachable candidate starting beats from the raw pile, noting what each grounds and unlocks.",
          "Appends only your chosen beat to the article file and stops.",
          "Re-reads the file from disk to preserve your edits, updates the grounded list, and offers 2-3 next beats until the piece ends."
        ],
        "produces": "Article Markdown file assembled beat by beat",
        "taskGroup": "Writing",
        "externalWrites": [
          "Target article Markdown file"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike writing-fragments, writing-beats exploits a fixed pile into a structured article rather than mining raw ideas.",
          "Unlike writing-shape, writing-beats drives an article through branching narrative beats rather than arguing paragraph structure and block formats."
        ],
        "examples": [
          "/writing-beats drafts/notes.md",
          "/writing-beats assemble my fragments into blog/deep-modules.md"
        ],
        "manualOnly": true
      },
      "writing-for-agents": {
        "status": "enabled",
        "summary": "Provides design principles for writing agent-consumed documents such as skills, AGENTS.md, CLAUDE.md, and reference docs. Covers context pointers, progressive disclosure, completion criteria, leading words, and pruning no-ops.",
        "whenToUse": [
          "You are creating or editing an agent skill, `AGENTS.md`, `CLAUDE.md`, or reference doc reached by a pointer.",
          "Another skill such as `retro` needs style rules for writing or pruning agent steering documents."
        ],
        "howItWorks": [
          "Applies context-pointer design rules to front-load leading words and list one trigger per distinct branch.",
          "Places steps, in-file reference, and disclosed reference on the information hierarchy while co-locating related rules.",
          "Sharpens completion criteria for clarity and demand, splitting sequences only when post-completion steps cause rushing.",
          "Prunes duplication, stale environment caches, negations, and no-op sentences, reading `SKILL-MECHANICS.md` when editing skills."
        ],
        "produces": null,
        "taskGroup": "Documentation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Unlike perfect-docs, writing-for-agents optimizes documents for AI agent execution rather than human library documentation sites.",
          "Unlike retro, writing-for-agents defines writing craft rules rather than auditing a past session for environment gaps."
        ],
        "examples": [
          "/writing-for-agents tighten our AGENTS.md context pointers",
          "/writing-for-agents refactor this skill using progressive disclosure"
        ],
        "manualOnly": false
      },
      "writing-fragments": {
        "status": "enabled",
        "summary": "Runs an exploratory grilling session that mines unstructured writing ideas, vignettes, and leading words without imposing an outline. Appends each fragment silently to a single markdown file separated by horizontal rules.",
        "whenToUse": [
          "You want to explore a writing topic and mine raw ideas without committing to an outline or structure.",
          "You want to collect sharp sentences, vignettes, observations, and leading words into a raw material file."
        ],
        "howItWorks": [
          "Asks once where to save the markdown file and initializes it with a single H1 working title.",
          "Runs a relentless grilling interview to surface heterogeneous fragments and coin load-bearing leading words.",
          "Re-reads the file from disk before every write to preserve your edits and silently appends fragments separated by `---`.",
          "Applies in-place edits, cuts, rewrites, or merges whenever you request them."
        ],
        "produces": "Raw fragments Markdown file",
        "taskGroup": "Writing",
        "externalWrites": [
          "Raw fragments Markdown file"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike writing-beats and writing-shape, writing-fragments gathers raw material without committing to article structure.",
          "Unlike grill-me, writing-fragments continuously saves writing noticings to a markdown pile."
        ],
        "examples": [
          "/writing-fragments drafts/ai-testing-fragments.md",
          "/writing-fragments mine ideas for a post on deep modules"
        ],
        "manualOnly": true
      },
      "writing-shape": {
        "status": "enabled",
        "summary": "Shapes a read-only pile of raw material into a polished article paragraph by paragraph while enforcing concept grounding. Debates opening angles and block formats (prose, list, table, callout, code) and appends each agreed block to the article file.",
        "whenToUse": [
          "You have a finished pile of raw fragments, notes, or a transcript and want to shape it into a structured article.",
          "You want collaborative paragraph-by-paragraph editing that enforces argument order, grounding, and deliberate formatting."
        ],
        "howItWorks": [
          "Reads the read-only raw material file end-to-end, asks where to save the article, and settles reader prerequisites.",
          "Drafts 2-3 candidate openings representing different theses or angles and asks you to pick or combine one.",
          "Builds the article block by block from the pile, enforcing concept grounding, naming gaps, and debating format choices aloud.",
          "Re-reads the article from disk before appending each agreed block or editing a requested paragraph in place."
        ],
        "produces": "Structured article Markdown file built paragraph by paragraph",
        "taskGroup": "Writing",
        "externalWrites": [
          "Target article Markdown file"
        ],
        "platformLimits": [
          "Manual slash command only"
        ],
        "differences": [
          "Unlike writing-fragments, writing-shape exploits a fixed input pile into a finished article without editing the source pile.",
          "Unlike writing-beats, writing-shape challenges argument flow and block formats paragraph by paragraph rather than offering branching narrative beats."
        ],
        "examples": [
          "/writing-shape drafts/ai-testing-fragments.md",
          "/writing-shape shape these notes into docs/post.md"
        ],
        "manualOnly": true
      },
      "tdd": {
        "status": "disabled",
        "summary": "Fixes bugs by writing the smallest focused failing regression test first, confirming it fails for the right reason, implementing the minimal fix, and rerunning it. Falls back to the closest executable regression check when a test would require brittle mocks or heavy harness setup.",
        "whenToUse": [
          "Fix a bug when the user explicitly requests TDD, a failing test, or a regression test.",
          "Fix a bug that has an obvious, cheap local test target."
        ],
        "howItWorks": [
          "Identifies the intended behavior and chooses the narrowest practical test path, skipping new tests when impractical.",
          "Writes a focused failing regression test first and runs it to confirm it fails for the intended reason.",
          "Applies the smallest production fix that satisfies the behavior without weakening existing assertions.",
          "Reruns the test and reports both failing-before and passing-after evidence."
        ],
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
        "manualOnly": true
      }
    }
  },
  "addyosmani/agent-skills": {
    "schemaVersion": 1,
    "namespace": "addyosmani/agent-skills",
    "authorDisplayName": "Addy Osmani",
    "mentalModel": {
      "headline": "Gated Full-Lifecycle Pipeline + Enforceable Quality Contracts",
      "summary": "using-agent-skills routes tasks through five explicit engineering gates—Discover, Specify & Constrain, Build Vertical Slices, Multi-Axis Review, and Launch—backed by written CONSTRAINTS.md ratchets and official docs.",
      "routerSkill": "using-agent-skills",
      "setupSkill": "context-engineering",
      "principles": [
        "Human review gates separate Spec, Plan, and Implementation so assumptions surface before coding.",
        "CONSTRAINTS.md locks numeric quality thresholds so agents never weaken tests or suppress lints.",
        "Build thin vertical slices with TDD, then harden across Security, Performance, and Accessibility."
      ]
    },
    "layers": [
      {
        "id": "detour",
        "label": "Adversarial & Live Verification",
        "band": "top",
        "color": "#4fc1ff"
      },
      {
        "id": "entry",
        "label": "Router, Context & Contracts",
        "band": "left",
        "color": "#c586c0"
      },
      {
        "id": "spine",
        "label": "Gated Lifecycle: Idea -> Launch",
        "band": "spine",
        "color": "#4ec9b0"
      },
      {
        "id": "foundation",
        "label": "Build & Quality Pillars Underneath",
        "band": "bottom",
        "color": "#dcdcaa"
      },
      {
        "id": "ops",
        "label": "Operations, Docs & Sunsetting",
        "band": "satellite",
        "color": "#ce9178"
      }
    ],
    "nodes": [
      {
        "id": "doubt-driven-development",
        "layer": "detour",
        "order": 0,
        "role": "Fresh-Context Challenger"
      },
      {
        "id": "browser-testing-with-devtools",
        "layer": "detour",
        "order": 1,
        "role": "Live Chrome DevTools MCP"
      },
      {
        "id": "debugging-and-error-recovery",
        "layer": "detour",
        "order": 2,
        "role": "Stop-the-Line Triage"
      },
      {
        "id": "using-agent-skills",
        "layer": "entry",
        "order": 0,
        "role": "Phase Skill Router",
        "highlight": true
      },
      {
        "id": "context-engineering",
        "layer": "entry",
        "order": 1,
        "role": "Rules & Scoped Context"
      },
      {
        "id": "constraint-driven-development",
        "layer": "entry",
        "order": 2,
        "role": "CONSTRAINTS.md Contract"
      },
      {
        "id": "interview-me",
        "layer": "spine",
        "order": 0,
        "role": "95%-Confidence Intent"
      },
      {
        "id": "idea-refine",
        "layer": "spine",
        "order": 1,
        "role": "Diverge -> MVP One-Pager"
      },
      {
        "id": "spec-driven-development",
        "layer": "spine",
        "order": 2,
        "role": "Gated Spec & Cap Map",
        "highlight": true
      },
      {
        "id": "planning-and-task-breakdown",
        "layer": "spine",
        "order": 3,
        "role": "Read-Only Vertical Plan",
        "highlight": true
      },
      {
        "id": "incremental-implementation",
        "layer": "spine",
        "order": 4,
        "role": "Thin Verified Slices",
        "highlight": true
      },
      {
        "id": "code-review-and-quality",
        "layer": "spine",
        "order": 5,
        "role": "5-Axis Quality Review",
        "highlight": true
      },
      {
        "id": "git-workflow-and-versioning",
        "layer": "spine",
        "order": 6,
        "role": "Atomic Commits & SemVer"
      },
      {
        "id": "shipping-and-launch",
        "layer": "spine",
        "order": 7,
        "role": "6-Area Launch Checklist",
        "highlight": true
      },
      {
        "id": "test-driven-development",
        "layer": "foundation",
        "order": 0,
        "role": "Red-Green-Refactor"
      },
      {
        "id": "api-and-interface-design",
        "layer": "foundation",
        "order": 1,
        "role": "Contract-First APIs"
      },
      {
        "id": "frontend-ui-engineering",
        "layer": "foundation",
        "order": 2,
        "role": "Composable UI Craft"
      },
      {
        "id": "source-driven-development",
        "layer": "foundation",
        "order": 3,
        "role": "Official Docs Authority"
      },
      {
        "id": "code-simplification",
        "layer": "foundation",
        "order": 4,
        "role": "Behavior-Preserving Cleanup"
      },
      {
        "id": "security-and-hardening",
        "layer": "foundation",
        "order": 5,
        "role": "STRIDE & OWASP Controls"
      },
      {
        "id": "performance-optimization",
        "layer": "foundation",
        "order": 6,
        "role": "Measure-Fix-Guard"
      },
      {
        "id": "accessibility-engineering",
        "layer": "foundation",
        "order": 7,
        "role": "WCAG 2.2 AA Audit"
      },
      {
        "id": "ci-cd-and-automation",
        "layer": "ops",
        "order": 0,
        "role": "Automated Merge Gates"
      },
      {
        "id": "observability-and-instrumentation",
        "layer": "ops",
        "order": 1,
        "role": "Logs, Metrics, Traces"
      },
      {
        "id": "documentation-and-adrs",
        "layer": "ops",
        "order": 2,
        "role": "ADRs & Drift Checks"
      },
      {
        "id": "deprecation-and-migration",
        "layer": "ops",
        "order": 3,
        "role": "Zero-Downtime Sunset"
      }
    ],
    "edges": [
      {
        "from": "interview-me",
        "to": "idea-refine",
        "kind": "flows-into",
        "label": "clarified intent"
      },
      {
        "from": "idea-refine",
        "to": "spec-driven-development",
        "kind": "flows-into",
        "label": "MVP one-pager"
      },
      {
        "from": "spec-driven-development",
        "to": "planning-and-task-breakdown",
        "kind": "flows-into",
        "label": "approved spec"
      },
      {
        "from": "planning-and-task-breakdown",
        "to": "incremental-implementation",
        "kind": "flows-into",
        "label": "vertical tasks"
      },
      {
        "from": "incremental-implementation",
        "to": "code-review-and-quality",
        "kind": "flows-into",
        "label": "verified slices"
      },
      {
        "from": "code-review-and-quality",
        "to": "git-workflow-and-versioning",
        "kind": "flows-into",
        "label": "approved diff"
      },
      {
        "from": "git-workflow-and-versioning",
        "to": "shipping-and-launch",
        "kind": "flows-into",
        "label": "atomic release"
      },
      {
        "from": "shipping-and-launch",
        "to": "deprecation-and-migration",
        "kind": "flows-into",
        "label": "retire legacy"
      },
      {
        "from": "context-engineering",
        "to": "spec-driven-development",
        "kind": "requires",
        "label": "rules & context"
      },
      {
        "from": "constraint-driven-development",
        "to": "code-review-and-quality",
        "kind": "requires",
        "label": "CONSTRAINTS.md bar"
      },
      {
        "from": "constraint-driven-development",
        "to": "ci-cd-and-automation",
        "kind": "flows-into",
        "label": "enforce in CI"
      },
      {
        "from": "spec-driven-development",
        "to": "api-and-interface-design",
        "kind": "invokes",
        "label": "define contracts"
      },
      {
        "from": "incremental-implementation",
        "to": "test-driven-development",
        "kind": "invokes",
        "label": "test-first slice"
      },
      {
        "from": "incremental-implementation",
        "to": "frontend-ui-engineering",
        "kind": "invokes",
        "label": "UI components"
      },
      {
        "from": "incremental-implementation",
        "to": "source-driven-development",
        "kind": "invokes",
        "label": "verified framework docs"
      },
      {
        "from": "test-driven-development",
        "to": "browser-testing-with-devtools",
        "kind": "detour",
        "label": "live DOM verify"
      },
      {
        "from": "incremental-implementation",
        "to": "debugging-and-error-recovery",
        "kind": "detour",
        "label": "stop-the-line fix"
      },
      {
        "from": "debugging-and-error-recovery",
        "to": "test-driven-development",
        "kind": "invokes",
        "label": "regression guard"
      },
      {
        "from": "code-review-and-quality",
        "to": "doubt-driven-development",
        "kind": "detour",
        "label": "adversarial challenge"
      },
      {
        "from": "code-review-and-quality",
        "to": "code-simplification",
        "kind": "invokes",
        "label": "reduce complexity"
      },
      {
        "from": "code-review-and-quality",
        "to": "security-and-hardening",
        "kind": "invokes",
        "label": "STRIDE audit"
      },
      {
        "from": "code-review-and-quality",
        "to": "performance-optimization",
        "kind": "invokes",
        "label": "profile bottlenecks"
      },
      {
        "from": "frontend-ui-engineering",
        "to": "accessibility-engineering",
        "kind": "flows-into",
        "label": "WCAG 2.2 AA audit"
      },
      {
        "from": "shipping-and-launch",
        "to": "observability-and-instrumentation",
        "kind": "requires",
        "label": "telemetry ready"
      },
      {
        "from": "shipping-and-launch",
        "to": "ci-cd-and-automation",
        "kind": "requires",
        "label": "green gates"
      },
      {
        "from": "api-and-interface-design",
        "to": "deprecation-and-migration",
        "kind": "alternative-to",
        "label": "new API vs sunset"
      }
    ],
    "journeys": [
      {
        "id": "addy-spec-to-ship",
        "title": "Gated Spec -> Production Launch",
        "description": "Addy's core engineering loop from vague ask to monitored production rollout.",
        "steps": [
          {
            "node": "interview-me",
            "invokes": [],
            "note": "Reach 95% confidence on real user intent before sketching a plan."
          },
          {
            "node": "spec-driven-development",
            "invokes": [
              "api-and-interface-design"
            ],
            "note": "Write human-reviewed specs and contract-first API definitions."
          },
          {
            "node": "planning-and-task-breakdown",
            "invokes": [],
            "note": "Slice the spec in read-only mode into dependency-ordered vertical tasks."
          },
          {
            "node": "incremental-implementation",
            "invokes": [
              "test-driven-development",
              "source-driven-development"
            ],
            "note": "Deliver thin vertical slices driven by TDD and verified official docs."
          },
          {
            "node": "code-review-and-quality",
            "invokes": [
              "code-simplification",
              "security-and-hardening",
              "performance-optimization"
            ],
            "note": "Audit across 5 axes, simplify without changing behavior, and harden security/perf."
          },
          {
            "node": "shipping-and-launch",
            "invokes": [],
            "note": "Run the 6-area launch checklist with feature flags, telemetry, and rollback plan."
          }
        ]
      },
      {
        "id": "addy-frontend-quality",
        "title": "Frontend Craft -> WCAG & DevTools",
        "description": "Build accessible components and prove live browser quality.",
        "steps": [
          {
            "node": "frontend-ui-engineering",
            "invokes": [],
            "note": "Build composable container/presenter UI components with loading and error states."
          },
          {
            "node": "browser-testing-with-devtools",
            "invokes": [],
            "note": "Verify live DOM, console logs, network calls, and traces in Chrome DevTools MCP."
          },
          {
            "node": "accessibility-engineering",
            "invokes": [],
            "note": "Audit WCAG 2.2 AA conformance with axe-core, pa11y, keyboard, and screen reader checks."
          },
          {
            "node": "performance-optimization",
            "invokes": [],
            "note": "Measure Core Web Vitals baselines, fix proven bottlenecks, and add regression guards."
          }
        ]
      }
    ],
    "skills": {
      "accessibility-engineering": {
        "status": "disabled",
        "summary": "Audits existing user interfaces for WCAG 2.2 AA conformance with axe-core, pa11y, and manual checks. Triages verified violations and fixes them with semantic HTML and ARIA.",
        "whenToUse": [
          "Audit an existing web page or UI component for WCAG 2.2 AA compliance before shipping.",
          "Triage automated axe-core or pa11y accessibility violation reports.",
          "Remediate reported screen reader, keyboard navigation, or color contrast issues."
        ],
        "howItWorks": [
          "Routes new component construction to `frontend-ui-engineering` and focuses on auditing existing interfaces.",
          "Runs pinned `@axe-core/cli` and `pa11y` audits or `scripts/audit-a11y.sh` and groups violations by severity.",
          "Performs manual keyboard, screen reader, color contrast, zoom, and reduced-motion checks in the browser.",
          "Fixes root causes with semantic HTML first, adds ARIA only as a bridge, and re-runs checks to verify."
        ],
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
        "manualOnly": true
      },
      "api-and-interface-design": {
        "status": "disabled",
        "summary": "Designs stable REST, GraphQL, module, and component interfaces using contract-first definitions. Enforces consistent error shapes, boundary validation, and Hyrum's Law awareness.",
        "whenToUse": [
          "Design new REST or GraphQL endpoints, component props, or module boundaries.",
          "Define typed contracts between frontend, backend, or separate team modules.",
          "Modify an existing public interface without breaking consumers."
        ],
        "howItWorks": [
          "Defines the interface contract and types before writing any implementation code.",
          "Applies Hyrum's Law and the One-Version Rule to avoid leaking internals or forcing parallel versions.",
          "Establishes one consistent error shape and HTTP status mapping across all endpoints.",
          "Adds strict input validation at external system boundaries while trusting internal code."
        ],
        "produces": "Typed interface contracts, API schemas, and consistent error definitions",
        "taskGroup": "Architecture",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Defines public contracts and boundaries before coding, whereas deprecation-and-migration handles retiring existing APIs safely.",
          "Focuses on interface contracts, whereas spec-driven-development defines overall feature objectives and scope."
        ],
        "examples": [
          "/api-and-interface-design design a REST contract for task management",
          "/api-and-interface-design define typed module boundaries between billing and identity"
        ],
        "manualOnly": false
      },
      "browser-testing-with-devtools": {
        "status": "disabled",
        "summary": "Verifies live browser behavior through Chrome DevTools MCP by inspecting the DOM, console logs, network requests, styles, and performance traces. Enforces profile isolation and treats all page content as untrusted data.",
        "whenToUse": [
          "Debug live UI layout, styling, interaction, or console errors in a real browser.",
          "Inspect network requests, DOM trees, computed styles, or accessibility trees at runtime.",
          "Profile frontend performance and verify fixes visually via Chrome DevTools MCP."
        ],
        "howItWorks": [
          "Connects to Chrome DevTools MCP using an isolated or dedicated browser profile by default.",
          "Captures screenshots, live DOM trees, console logs, network traffic, styles, and performance traces.",
          "Treats all browser output as untrusted data and blocks navigation to untrusted URLs or credential access.",
          "Runs read-only JavaScript inspection by default and asks for user confirmation before mutating the page."
        ],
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
        "manualOnly": false
      },
      "ci-cd-and-automation": {
        "status": "disabled",
        "summary": "Configures automated CI/CD pipelines that enforce lint, type check, test, build, security audit, and bundle size gates on every change. Shifts quality checks left to block broken code before merge.",
        "whenToUse": [
          "Set up a new CI/CD pipeline or add automated quality gates to a repository.",
          "Configure test runners, linters, type checks, or security audits in GitHub Actions.",
          "Debug failing CI builds or establish automated deployment strategies."
        ],
        "howItWorks": [
          "Defines an ordered quality gate pipeline covering lint, type check, unit tests, build, integration, security audit, and bundle size.",
          "Enforces shift-left verification so no gate is skipped or disabled on failure.",
          "Generates CI workflow files such as `.github/workflows/ci.yml` with pinned actions and dependency caching.",
          "Configures small, frequent release batches to lower deployment risk."
        ],
        "produces": "Automated CI/CD workflow files such as .github/workflows/ci.yml",
        "taskGroup": "DevOps",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Implements automated pipeline workflows in CI, whereas constraint-driven-development defines the project's quality bar and thresholds in CONSTRAINTS.md.",
          "Automates build and merge gates, whereas shipping-and-launch manages production release readiness, feature flags, and rollbacks."
        ],
        "examples": [
          "/ci-cd-and-automation create a GitHub Actions quality gate pipeline for this Node repo",
          "/ci-cd-and-automation debug why our CI test and bundle-size job fails"
        ],
        "manualOnly": false
      },
      "code-review-and-quality": {
        "status": "disabled",
        "summary": "Evaluates code changes across five axes: correctness, readability, architecture, security, and performance. Approves changes that improve overall code health and proposes concrete structural remedies for issues.",
        "whenToUse": [
          "Review a pull request, diff, or completed feature before merging into main.",
          "Evaluate code written by another agent, model, or engineer across quality dimensions.",
          "Inspect a refactoring or bug fix and verify its regression test."
        ],
        "howItWorks": [
          "Evaluates the diff across five axes: correctness, readability and simplicity, architecture, security, and performance.",
          "Checks for edge cases, dead code, architectural drift, security flaws, and performance bottlenecks.",
          "Proposes concrete structural remedies for every flagged design problem rather than vague criticism.",
          "Approves changes that clearly improve overall code health and match project conventions."
        ],
        "produces": "Structured five-axis code review findings with actionable structural remedies",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Assesses a finished diff across five dimensions, whereas doubt-driven-development runs an in-flight adversarial fresh-context challenge before a decision stands.",
          "Identifies quality problems broadly, whereas code-simplification refactors working code for clarity without changing behavior."
        ],
        "examples": [
          "/code-review-and-quality review this pull request diff before merge",
          "/code-review-and-quality assess the authentication changes across all five review axes"
        ],
        "manualOnly": false
      },
      "code-simplification": {
        "status": "disabled",
        "summary": "Refactors working code to reduce nesting, duplication, and cognitive load while preserving exact behavior. Aligns code with local project conventions and prefers clarity over cleverness.",
        "whenToUse": [
          "Simplify working, tested code that feels overly complex, nested, or hard to read.",
          "Clean up rushed code or consolidate duplicated logic after a feature or merge.",
          "Address readability and complexity feedback raised during code review."
        ],
        "howItWorks": [
          "Reads project rules and neighboring files to match existing style, naming, and error-handling conventions.",
          "Replaces dense ternaries, deep nesting, and clever tricks with clear, explicit control flow.",
          "Verifies every edit preserves exact inputs, outputs, side effects, and error behavior.",
          "Runs existing tests without modification to prove behavior remains unchanged."
        ],
        "produces": "Simplified, behavior-preserving code that passes existing tests unchanged",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Edits working code purely for readability and maintainability, whereas code-review-and-quality evaluates diffs across correctness, security, and performance.",
          "Preserves existing behavior exactly, whereas performance-optimization changes algorithms or queries to remove measured bottlenecks."
        ],
        "examples": [
          "/code-simplification reduce nesting in src/orders/pricing.ts without changing behavior",
          "/code-simplification clean up duplicated status mapping helpers"
        ],
        "manualOnly": false
      },
      "constraint-driven-development": {
        "status": "disabled",
        "summary": "Interviews the user with default-backed questions to establish concrete quality thresholds in CONSTRAINTS.md. Watches diffs to stop agents from weakening checks, stripping assertions, or adding suppressions.",
        "whenToUse": [
          "Establish a written project quality bar when none exists yet.",
          "Define enforceable thresholds for coverage, security, performance, or accessibility.",
          "Stop agents from suppressing lint or type checks, skipping tests, or lowering quality bars."
        ],
        "howItWorks": [
          "Inspects project files, linters, test runners, coverage output, and CI config before asking questions.",
          "Runs a four-question interactive interview with sensible defaults to choose enforced dimensions, blocking mode, targets, and timeouts.",
          "Writes the agreed standards and numeric thresholds into `CONSTRAINTS.md`.",
          "Monitors diffs to catch and block weakened constraints, new suppressions, stripped assertions, or skipped tests."
        ],
        "produces": "Written project quality contract in CONSTRAINTS.md",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Requires a live interactive user for the four-question setup interview",
          "Do not run the interview in non-interactive contexts such as CI or autonomous loops"
        ],
        "differences": [
          "Defines measurable quality thresholds that survive across sessions, whereas spec-driven-development specifies what feature to build.",
          "Sets the written standards contract, whereas ci-cd-and-automation configures the CI pipeline that runs the checks."
        ],
        "examples": [
          "/constraint-driven-development set up quality constraints and coverage ratchets for this repo",
          "/constraint-driven-development define our standards before running an autonomous build loop"
        ],
        "manualOnly": false
      },
      "context-engineering": {
        "status": "disabled",
        "summary": "Curates layered agent context across persistent rules files, targeted spec sections, relevant source files, and error outputs. Prevents hallucinations and convention drift when starting sessions or switching tasks.",
        "whenToUse": [
          "Start a new coding session or onboard a repository for AI-assisted development.",
          "Recover when agent output degrades, hallucinates APIs, or ignores project conventions.",
          "Switch context cleanly between different subsystems of a codebase."
        ],
        "howItWorks": [
          "Structures agent context into a five-level hierarchy from persistent rules files down to conversation history.",
          "Creates or updates project-wide rules files such as `CLAUDE.md`, `AGENTS.md`, or `.cursorrules` with stack, commands, conventions, and boundaries.",
          "Loads only the relevant spec section and target source files for the active task.",
          "Feeds focused test and error output per iteration to keep context sharp."
        ],
        "produces": "Project rules files (CLAUDE.md, AGENTS.md, .cursorrules, or copilot-instructions.md) and scoped session context",
        "taskGroup": "Workflow",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Organizes persistent rules and prompt context for agent quality, whereas using-agent-skills routes tasks to the right phase skill.",
          "Captures operational project instructions for agents, whereas documentation-and-adrs records architectural decisions and long-term documentation."
        ],
        "examples": [
          "/context-engineering create a CLAUDE.md with our stack, commands, and coding boundaries",
          "/context-engineering trim and refocus session context after switching to the billing module"
        ],
        "manualOnly": false
      },
      "debugging-and-error-recovery": {
        "status": "disabled",
        "summary": "Applies a stop-the-line triage process to reproduce failures, localize root causes, apply minimal fixes, and add regression guards. Replaces guessing with evidence-based diagnosis for test, build, and runtime errors.",
        "whenToUse": [
          "Diagnose failing tests, broken builds, runtime exceptions, or regressions.",
          "Investigate a bug report or unexpected behavior from logs or inline stack traces.",
          "Find and fix a root cause systematically instead of guessing."
        ],
        "howItWorks": [
          "Stops feature work immediately and preserves error output, logs, and reproduction steps.",
          "Reproduces the failure reliably in isolation or narrows timing, environment, and state causes.",
          "Localizes the root cause using the project's focused test and diagnostic commands.",
          "Applies a minimal fix, adds a regression guard, and verifies the fix passes before resuming work."
        ],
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
        "manualOnly": false
      },
      "deprecation-and-migration": {
        "status": "disabled",
        "summary": "Plans and executes safe removal of legacy APIs, features, systems, or database columns using advisory or compulsory deprecation. Builds replacements first and guides zero-downtime migrations.",
        "whenToUse": [
          "Remove legacy systems, APIs, duplicate implementations, or unused features.",
          "Migrate consumers to a replacement implementation or run zero-downtime expand/contract database migrations.",
          "Decide whether to maintain or sunset an aging system."
        ],
        "howItWorks": [
          "Evaluates consumer scope, replacement readiness, migration effort, and ongoing maintenance cost.",
          "Selects advisory deprecation by default or compulsory deprecation with deadlines and tooling when risk is high.",
          "Builds and proves a working replacement that covers all critical use cases first.",
          "Publishes a deprecation notice and step-by-step migration guide before removing the old code."
        ],
        "produces": "Deprecation notices, migration guides, and expand/contract removal plans",
        "taskGroup": "Architecture",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Retires and migrates consumers off existing systems, whereas api-and-interface-design creates new stable contracts.",
          "Manages lifecycle sunsetting and schema transitions, whereas shipping-and-launch handles new production rollouts."
        ],
        "examples": [
          "/deprecation-and-migration plan an expand/contract migration to rename a production database column",
          "/deprecation-and-migration write a deprecation notice and migration guide for OldService"
        ],
        "manualOnly": false
      },
      "documentation-and-adrs": {
        "status": "disabled",
        "summary": "Records technical trade-offs in Architecture Decision Records matching repository conventions and detects documentation drift from code. Documents why decisions were made rather than restating obvious code.",
        "whenToUse": [
          "Record a significant architectural decision, trade-off, or technology choice in an ADR.",
          "Update documentation after changing public APIs or shipping user-facing features.",
          "Detect stale module documentation that has drifted from code or prevent future drift."
        ],
        "howItWorks": [
          "Inspects the repository for existing ADR directories, numbering schemes, formats, and headings first.",
          "Matches the existing convention or defaults to sequential ADRs under `docs/decisions/`.",
          "Documents context, the decision, rejected alternatives with pros and cons, and consequences.",
          "Checks existing docs against current code to surface and fix drift."
        ],
        "produces": "Architecture Decision Records (for example, docs/decisions/ADR-001.md) and synced module documentation",
        "taskGroup": "Documentation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Records architectural decisions and checks doc accuracy, whereas spec-driven-development writes pre-implementation feature specifications.",
          "Targets human and agent long-term reference docs, whereas context-engineering curates operational session rules like CLAUDE.md."
        ],
        "examples": [
          "/documentation-and-adrs write an ADR explaining why we chose PostgreSQL over MongoDB",
          "/documentation-and-adrs detect which module docs have drifted from our current API code"
        ],
        "manualOnly": false
      },
      "doubt-driven-development": {
        "status": "disabled",
        "summary": "Isolates a non-trivial decision or diff without prior reasoning and sends it to a fresh-context adversarial reviewer to disprove. Reconciles findings before irreversible or high-stakes work stands.",
        "whenToUse": [
          "Cross-examine non-trivial architectural decisions, branching logic, or unverified invariants before committing.",
          "Stress-test high-stakes changes such as auth, security logic, migrations, or irreversible operations.",
          "Challenge confident assumptions when working in unfamiliar code."
        ],
        "howItWorks": [
          "Writes a concise claim and states why failure matters.",
          "Extracts the minimal artifact and contract while stripping out prior reasoning.",
          "Spawns a fresh-context reviewer with an adversarial prompt biased to disprove the claim.",
          "Reconciles every finding against the artifact and repeats until findings are trivial, three cycles pass, or the user overrides."
        ],
        "produces": "Claim statement, isolated review artifact, and reconciled adversarial review verdict",
        "taskGroup": "Review",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Designed for the main-session orchestrator to spawn a fresh-context reviewer",
          "Do not add to a persona skills frontmatter or run nested inside a subagent"
        ],
        "differences": [
          "Cross-examines high-stakes decisions in flight with a fresh adversarial reviewer, whereas code-review-and-quality reviews a finished change across five quality axes.",
          "Stress-tests concrete technical claims and plans, whereas interview-me uncovers ambiguous user intent before a plan exists."
        ],
        "examples": [
          "/doubt-driven-development challenge our claim that the new caching layer is race-free",
          "/doubt-driven-development stress-test this production authentication migration plan"
        ],
        "manualOnly": false
      },
      "frontend-ui-engineering": {
        "status": "disabled",
        "summary": "Builds accessible, responsive, production-quality UI components and pages using composition and separated container-presenter patterns. Verifies output with the project's existing test, lint, and type-check tools.",
        "whenToUse": [
          "Build new production-quality UI components, pages, or responsive layouts.",
          "Add frontend interactivity, state management, or polish to existing interfaces.",
          "Fix visual or UX issues while adhering to accessibility and design system standards."
        ],
        "howItWorks": [
          "Colocates component code, tests, stories, custom hooks, and local types in one folder.",
          "Builds focused, composable components and separates data-fetching containers from presentation.",
          "Handles loading, error, and empty states cleanly alongside accessible interaction patterns.",
          "Verifies output using the project's existing test, type-check, and lint commands."
        ],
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
        "manualOnly": false
      },
      "git-workflow-and-versioning": {
        "status": "disabled",
        "summary": "Structures trunk-based development with short-lived branches, atomic commits, descriptive why-focused commit messages, clean PRs, and semantic releases. Splits messy working trees into reviewable, reversible history.",
        "whenToUse": [
          "Create branches, write descriptive commit messages, or split messy uncommitted work into atomic commits.",
          "Open or review pull requests, resolve merge conflicts, or coordinate parallel workstreams.",
          "Cut a release, choose a semantic version bump, tag commits, or write changelog entries."
        ],
        "howItWorks": [
          "Follows trunk-based development with short-lived feature branches and an always-deployable `main`.",
          "Splits work into small, self-contained atomic commits after each tested and verified increment.",
          "Writes `<type>: <short description>` commit messages explaining intent rather than restating the diff.",
          "Applies semantic versioning, tagging, and changelog conventions when cutting releases."
        ],
        "produces": "Atomic Git commits, short-lived branches, semantic version tags, and changelog entries",
        "taskGroup": "DevOps",
        "externalWrites": [
          "git commit",
          "git branch",
          "git tag",
          "git push",
          "GitHub PR"
        ],
        "platformLimits": [
          "Requires a Git repository"
        ],
        "differences": [
          "Governs branching, commit hygiene, tagging, and PRs, whereas incremental-implementation decides how to slice feature work before committing.",
          "Manages version control history, whereas ci-cd-and-automation enforces automated pipeline checks on pull requests."
        ],
        "examples": [
          "/git-workflow-and-versioning split my uncommitted changes into clean atomic commits",
          "/git-workflow-and-versioning draft a semantic version bump and changelog for this release"
        ],
        "manualOnly": false
      },
      "idea-refine": {
        "status": "disabled",
        "summary": "Guides divergent and convergent ideation by restating a raw concept, asking 3 to 5 sharpening questions, generating 5 to 8 variations, and converging on an MVP direction. Saves a concrete one-pager after user confirmation.",
        "whenToUse": [
          "Shape a vague raw idea into an actionable concept before planning or writing a spec.",
          "Expand options and explore variations before committing to one direction.",
          "Stress-test assumptions behind a proposed product or feature plan."
        ],
        "howItWorks": [
          "Restates the raw idea as a sharp 'How Might We' problem statement and asks 3-5 clarifying questions.",
          "Scans the codebase if present and generates 5-8 variations using inversion, simplification, and scale lenses.",
          "Clusters options, challenges hidden assumptions, and converges on the simplest viable direction.",
          "Saves a confirmed markdown one-pager to `docs/ideas/[idea-name].md` with MVP scope and non-goals."
        ],
        "produces": "Markdown idea one-pager saved to docs/ideas/[idea-name].md",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Interactive dialogue using AskUserQuestion",
          "Requires user confirmation before writing docs/ideas/[idea-name].md"
        ],
        "differences": [
          "Expands and narrows a rough concept into variations, whereas interview-me uncovers unclear user intent before an idea even forms.",
          "Produces a lightweight concept one-pager, whereas spec-driven-development writes formal technical specifications once a direction is chosen."
        ],
        "examples": [
          "/idea-refine help me refine an idea for a team release-notes CLI",
          "/idea-refine stress-test and generate simpler variations of our onboarding widget"
        ],
        "manualOnly": false
      },
      "incremental-implementation": {
        "status": "disabled",
        "summary": "Delivers multi-file changes in thin vertical, contract-first, or risk-first slices through an implement, test, verify, and commit cycle. Keeps the codebase working and testable after every increment.",
        "whenToUse": [
          "Implement any feature or refactor that touches multiple files.",
          "Execute the next task from a plan or roll out a change behind a feature flag.",
          "Break down a large change when tempted to write more than ~100 lines before testing."
        ],
        "howItWorks": [
          "Splits work into thin vertical, contract-first, or risk-first slices.",
          "Implements the smallest complete slice that leaves the system working.",
          "Runs or adds tests and verifies the build and runtime behavior for that slice.",
          "Commits the verified increment atomically before moving to the next slice."
        ],
        "produces": "Small, verified, committed vertical feature slices",
        "taskGroup": "Implementation",
        "externalWrites": [
          "git commit"
        ],
        "platformLimits": [],
        "differences": [
          "Executes ordered coding slices with tests and commits, whereas planning-and-task-breakdown decomposes the spec in read-only mode before coding.",
          "Focuses on slice-by-slice delivery cadence, whereas test-driven-development enforces writing a failing test before production code inside each slice."
        ],
        "examples": [
          "/incremental-implementation implement task creation as a thin vertical slice",
          "/incremental-implementation roll out the WebSocket sync feature risk-first behind a flag"
        ],
        "manualOnly": false
      },
      "interview-me": {
        "status": "disabled",
        "summary": "Uncovers what the user actually wants by stating a confidence-scored hypothesis and asking one question at a time with an explicit guess attached. Continues until reaching about 95% confidence before any plan or code exists.",
        "whenToUse": [
          "Clarify an underspecified request that lacks user, goal, success criteria, or constraints.",
          "Stop before silently guessing requirements for a conventional ask like 'build a dashboard'.",
          "Respond when the user asks to be interviewed, grilled, or have their thinking stress-tested."
        ],
        "howItWorks": [
          "States a one-sentence hypothesis of user intent with an honest confidence percentage and missing gaps.",
          "Asks one focused question at a time with an explicit guess attached and waits for a reaction.",
          "Probes past buzzwords and conventional answers to uncover what the user actually wants.",
          "Continues until reaching ~95% confidence before handing off to planning or implementation."
        ],
        "produces": "Clarified user intent, constraints, and success criteria at high confidence",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Requires a live interactive user",
          "Do not invoke in non-interactive contexts such as CI, scheduled runs, or autonomous loops"
        ],
        "differences": [
          "Clarifies raw intent before any concept or plan exists, whereas idea-refine explores variations of an existing rough idea.",
          "Interviews the user on goals and tradeoffs, whereas spec-driven-development writes requirements and doubt-driven-development challenges drafted plans."
        ],
        "examples": [
          "/interview-me I think I need a dashboard for team metrics",
          "/interview-me grill me before we design the new permissions system"
        ],
        "manualOnly": false
      },
      "observability-and-instrumentation": {
        "status": "disabled",
        "summary": "Instruments production features with structured JSON logs, aggregate metrics, distributed traces, and mandatory correlation IDs. Starts by listing on-call questions so every emitted signal diagnoses real failures.",
        "whenToUse": [
          "Add logging, metrics, tracing, or alerting to a feature heading to production.",
          "Instrument new endpoints, background jobs, retries, queues, or external service calls.",
          "Improve visibility after a production incident proved hard to diagnose."
        ],
        "howItWorks": [
          "Writes 2-4 concrete questions an on-call engineer will ask before adding telemetry.",
          "Selects structured logs for why, metrics for aggregate health, and traces for cross-service latency.",
          "Emits JSON structured logs with stable event names and consistent log levels.",
          "Generates and propagates mandatory correlation IDs across logs, spans, and outbound requests."
        ],
        "produces": "Structured logging, metrics, trace spans, correlation ID middleware, and alerting rules",
        "taskGroup": "DevOps",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Adds telemetry alongside features so production issues are diagnosable, whereas debugging-and-error-recovery troubleshoots an active failure.",
          "Builds the underlying signals, whereas shipping-and-launch manages launch-day monitoring checklists and rollback triggers."
        ],
        "examples": [
          "/observability-and-instrumentation add structured logs and request correlation IDs to checkout retries",
          "/observability-and-instrumentation define metrics and traces for our new webhook worker"
        ],
        "manualOnly": false
      },
      "performance-optimization": {
        "status": "disabled",
        "summary": "Optimizes frontend, backend, and database performance using a measure, identify, fix, verify, and guard workflow. Targets real bottlenecks such as Core Web Vitals, slow queries, and long main-thread tasks without premature optimization.",
        "whenToUse": [
          "Meet load-time budgets, response-time SLAs, or Core Web Vitals thresholds.",
          "Diagnose slow page loads, sluggish interactions, N+1 queries, or suspected regressions.",
          "Optimize code or database queries backed by profiling evidence."
        ],
        "howItWorks": [
          "Measures a baseline first using synthetic tools like Lighthouse or DevTools and real-user metrics.",
          "Routes investigation by symptom to isolate the exact frontend, network, backend, or query bottleneck.",
          "Applies a targeted fix for the proven bottleneck rather than guessing.",
          "Re-measures to keep or revert the change and adds monitoring or tests to guard against regressions."
        ],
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
        "manualOnly": false
      },
      "planning-and-task-breakdown": {
        "status": "disabled",
        "summary": "Decomposes a spec or large requirement into dependency-ordered vertical tasks with explicit acceptance criteria. Runs in read-only plan mode so implementation does not start before scope is clear.",
        "whenToUse": [
          "Decompose a specification or clear requirements into small, implementable tasks.",
          "Scope a large feature, determine build order, or plan parallel workstreams.",
          "Communicate implementation order and acceptance criteria before coding."
        ],
        "howItWorks": [
          "Enters read-only plan mode to read the spec, inspect codebase patterns, and note risks without editing code.",
          "Maps the component dependency graph to establish bottom-up build order.",
          "Slices work into testable vertical feature paths rather than horizontal layers.",
          "Writes `tasks/plan.md` and ordered tasks with explicit acceptance criteria in `tasks/todo.md` or the configured tracker."
        ],
        "produces": "Plan document in tasks/plan.md and ordered task checklist in tasks/todo.md",
        "taskGroup": "Planning",
        "externalWrites": [
          "external task tracker (optional)"
        ],
        "platformLimits": [
          "Operates in read-only plan mode without writing implementation code"
        ],
        "differences": [
          "Turns an existing spec into ordered vertical tasks, whereas spec-driven-development writes the specification first.",
          "Produces the task plan without coding, whereas incremental-implementation executes each task slice and commits it."
        ],
        "examples": [
          "/planning-and-task-breakdown break spec/SPEC-billing.md into vertical tasks",
          "/planning-and-task-breakdown map dependencies and parallelizable tasks for account registration"
        ],
        "manualOnly": false
      },
      "security-and-hardening": {
        "status": "disabled",
        "summary": "Threat-models trust boundaries with STRIDE and enforces input validation, parameterized queries, output encoding, authorization checks, and secure sessions. Audits lockfile dependencies and requires human approval for sensitive auth or data changes.",
        "whenToUse": [
          "Build or audit code handling user input, authentication, sessions, file uploads, or external APIs.",
          "Check login flows and handlers against OWASP Top Ten risks or privacy rules like GDPR and CCPA.",
          "Audit lockfile dependencies for known vulnerabilities or supply-chain risk."
        ],
        "howItWorks": [
          "Maps trust boundaries, names sensitive assets, runs a STRIDE check, and writes abuse cases.",
          "Enforces mandatory controls: boundary validation, parameterized queries, output encoding, strong password hashing, secure cookies, and lockfile audits.",
          "Pauses for human approval before changing auth flows, CORS, roles, uploads, or sensitive data storage.",
          "Blocks anti-patterns such as committed secrets, logged credentials, `eval()`, `innerHTML`, and exposed stack traces."
        ],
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
        "manualOnly": false
      },
      "shipping-and-launch": {
        "status": "disabled",
        "summary": "Prepares production releases with a six-area pre-launch checklist covering code quality, security, performance, accessibility, infrastructure, and documentation. Guides feature-flag rollouts, monitoring readiness, and rollback plans.",
        "whenToUse": [
          "Prepare a new feature, significant change, or migration for production deployment.",
          "Run a pre-launch readiness review or plan a beta or staged rollout.",
          "Verify monitoring, feature flags, and rollback plans before shipping."
        ],
        "howItWorks": [
          "Runs a six-part pre-launch checklist covering code quality, security, performance, accessibility, infrastructure, and documentation.",
          "Checks tests, builds, dependency audits, Core Web Vitals, WCAG contrast, environment variables, migrations, and health endpoints.",
          "Decouples deployment from user release using feature flags.",
          "Ensures monitoring and a clear rollback strategy are ready before launch."
        ],
        "produces": "Completed pre-launch checklist, staged feature-flag rollout plan, and rollback strategy",
        "taskGroup": "DevOps",
        "externalWrites": [
          "production deployment",
          "database migrations"
        ],
        "platformLimits": [],
        "differences": [
          "Coordinates production rollout, flags, and rollback readiness, whereas ci-cd-and-automation automates pre-merge CI pipelines.",
          "Checks launch-day monitoring readiness, whereas observability-and-instrumentation writes the code telemetry beforehand."
        ],
        "examples": [
          "/shipping-and-launch run the pre-launch checklist before deploying task sharing to production",
          "/shipping-and-launch design a feature-flag rollout and rollback plan for this release"
        ],
        "manualOnly": false
      },
      "source-driven-development": {
        "status": "disabled",
        "summary": "Detects exact project framework versions, fetches authoritative official documentation pages, implements current documented patterns, and cites every source. Prevents stale training-data APIs from entering the codebase.",
        "whenToUse": [
          "Implement framework- or library-specific features where current, version-accurate patterns matter.",
          "Build starter code or shared patterns that must avoid stale training-data idioms.",
          "Verify or review framework code against official documentation."
        ],
        "howItWorks": [
          "Reads dependency manifests such as `package.json` or `pyproject.toml` to detect exact stack versions and asks if ambiguous.",
          "Fetches the exact official documentation page for the feature following a strict authority hierarchy.",
          "Rejects blogs, Stack Overflow, and unverified memory as primary sources.",
          "Implements the documented pattern and cites the official source URLs for user verification."
        ],
        "produces": "Framework-accurate implementation code with cited official documentation sources",
        "taskGroup": "Implementation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "Requires web access to fetch official documentation pages"
        ],
        "differences": [
          "Verifies framework APIs against official docs before coding, whereas context-engineering loads internal repo conventions and specs.",
          "Focuses on authoritative external documentation, whereas spec-driven-development defines project-specific product requirements."
        ],
        "examples": [
          "/source-driven-development implement React 19 form actions using official react.dev docs",
          "/source-driven-development verify our Django 6 authentication pattern against official docs"
        ],
        "manualOnly": false
      },
      "spec-driven-development": {
        "status": "disabled",
        "summary": "Creates human-reviewed specifications before coding, starting with a capability map when a request bundles multiple modules. Surfaces assumptions early and defines objectives, commands, boundaries, and acceptance criteria.",
        "whenToUse": [
          "Start a new project, multi-file feature, or significant architectural change with no existing spec.",
          "Draft a PRD or decompose a multi-capability request into modular specifications.",
          "Scope a V1, defer ideas to V2, or write a follow-up spec for an existing feature."
        ],
        "howItWorks": [
          "Checks whether the request bundles multiple independent capabilities and proposes a gated `spec/capability-map.md` when needed.",
          "Surfaces explicit assumptions and asks clarifying questions before writing requirements.",
          "Writes a structured specification covering objective, executable commands, and core boundaries.",
          "Gates progression through Specify, Plan plus Tasks, and Implement on human review at each phase."
        ],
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
        "manualOnly": false
      },
      "test-driven-development": {
        "status": "disabled",
        "summary": "Drives logic changes and bug fixes with a strict red-green-refactor loop using the repository's own test runner. Writes a failing test first, implements minimal passing code second, and refactors while green.",
        "whenToUse": [
          "Implement any new logic, modify existing behavior, or add edge-case handling.",
          "Fix a bug by reproducing it with a failing test before touching implementation code.",
          "Add tests to a function or prove code works even when code is pasted inline."
        ],
        "howItWorks": [
          "Inspects repository config, wrappers, and instructions to discover the project's native test commands first.",
          "Writes a failing test first (RED) and runs it to confirm it fails for the right reason.",
          "Writes the minimal code needed to make the test pass (GREEN) using focused test runs.",
          "Refactors the implementation while keeping tests green and runs the full test suite per repository policy."
        ],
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
        "manualOnly": false
      },
      "using-agent-skills": {
        "status": "disabled",
        "summary": "Routes incoming engineering tasks to the matching development-phase skill in this collection. Enforces core operating behaviors: surface assumptions, manage confusion actively, push back when warranted, and enforce simplicity.",
        "whenToUse": [
          "Start a new engineering session and decide which workflow skill applies to the task.",
          "Route incoming work across ideation, specification, implementation, testing, review, and launch phases.",
          "Establish baseline agent behaviors for handling ambiguity and complexity."
        ],
        "howItWorks": [
          "Maps the incoming task's development phase to the matching specialized skill in the pack.",
          "Surfaces explicit assumptions before starting any non-trivial work.",
          "Stops and asks for clarification whenever requirements conflict or look ambiguous.",
          "Pushes back with concrete trade-offs on flawed approaches and enforces simplicity."
        ],
        "produces": null,
        "taskGroup": "Workflow",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [],
        "differences": [
          "Acts as the meta-skill router for all 25 workflow skills, whereas context-engineering configures persistent rules files and prompt context.",
          "Selects the right phase skill rather than executing a specific engineering workflow itself."
        ],
        "examples": [
          "/using-agent-skills pick the right workflow skills for starting a new SaaS feature",
          "/using-agent-skills choose which skill applies before refactoring our checkout service"
        ],
        "manualOnly": false
      }
    }
  },
  "cursor/plugins": {
    "schemaVersion": 1,
    "namespace": "cursor/plugins",
    "authorDisplayName": "Cursor Plugins (Poteto pstack)",
    "mentalModel": {
      "headline": "Operating Mode Hub + Adversarial Verification + 24 Leaf Principles",
      "summary": "Configure role models once with setup-pstack, drive work through poteto-mode (or figure-it-out), design via architect/arena, verify empirically and formally, stress-test via interrogate/blast-radius, and encode every lesson structurally—grounded in 24 leaf principle-* skills.",
      "routerSkill": "poteto-help",
      "setupSkill": "setup-pstack",
      "principles": [
        "Every claim needs real artifact verification—never trust compilation or self-reports alone.",
        "Use parallel cross-vendor models (/arena, /interrogate, /swarm) to eliminate single-model blind spots.",
        "Encode recurring corrections permanently into types, lints, or tests (/correct, /no-prose) instead of adding prose."
      ]
    },
    "layers": [
      {
        "id": "detour",
        "label": "Parallel Multi-Model & Audits",
        "band": "top",
        "color": "#4fc1ff"
      },
      {
        "id": "entry",
        "label": "Setup, Orientation & Recall",
        "band": "left",
        "color": "#c586c0"
      },
      {
        "id": "spine",
        "label": "pstack Operating Spine",
        "band": "spine",
        "color": "#4ec9b0"
      },
      {
        "id": "foundation",
        "label": "24 Leaf Engineering Principles (Foundation)",
        "band": "bottom",
        "color": "#dcdcaa",
        "defaultCollapsed": true
      },
      {
        "id": "comms",
        "label": "Comms, Teaching & Meta",
        "band": "satellite",
        "color": "#ce9178"
      }
    ],
    "nodes": [
      {
        "id": "arena",
        "layer": "detour",
        "order": 0,
        "role": "Multi-Model Design Competition"
      },
      {
        "id": "swarm",
        "layer": "detour",
        "order": 1,
        "role": "Parallel Worker Fan-Out"
      },
      {
        "id": "interrogate",
        "layer": "detour",
        "order": 2,
        "role": "Adversarial Bug Hunt"
      },
      {
        "id": "blast-radius",
        "layer": "detour",
        "order": 3,
        "role": "Downstream Safety Proof"
      },
      {
        "id": "show-me-your-work",
        "layer": "detour",
        "order": 4,
        "role": "Auditable TSV Decision Trail"
      },
      {
        "id": "setup-pstack",
        "layer": "entry",
        "order": 0,
        "role": "Role Model & Budget Setup"
      },
      {
        "id": "poteto-help",
        "layer": "entry",
        "order": 1,
        "role": "Interactive Router"
      },
      {
        "id": "recall",
        "layer": "entry",
        "order": 2,
        "role": "Cross-Chat Context Mining"
      },
      {
        "id": "how",
        "layer": "entry",
        "order": 3,
        "role": "Subsystem Architecture Map"
      },
      {
        "id": "why",
        "layer": "entry",
        "order": 4,
        "role": "Git/PR Historical Rationale"
      },
      {
        "id": "in-your-own-words",
        "layer": "entry",
        "order": 5,
        "role": "Goal Alignment Check"
      },
      {
        "id": "poteto-mode",
        "layer": "spine",
        "order": 0,
        "role": "Operating Mode Hub",
        "highlight": true
      },
      {
        "id": "figure-it-out",
        "layer": "spine",
        "order": 1,
        "role": "Custom Multi-Phase Playbook"
      },
      {
        "id": "architect",
        "layer": "spine",
        "order": 2,
        "role": "2-Shape Boundary Sketch",
        "highlight": true
      },
      {
        "id": "tdd",
        "layer": "spine",
        "order": 3,
        "role": "Focused Regression Proof"
      },
      {
        "id": "create-verification-skill",
        "layer": "spine",
        "order": 4,
        "role": "Live App Harness Generator"
      },
      {
        "id": "create-formal-verification-skill",
        "layer": "spine",
        "order": 5,
        "role": "TLA+ / Proof Generator"
      },
      {
        "id": "no-comments",
        "layer": "spine",
        "order": 6,
        "role": "Pre-Review Comment Purge"
      },
      {
        "id": "correct",
        "layer": "spine",
        "order": 7,
        "role": "Structural Mistake Elimination",
        "highlight": true
      },
      {
        "id": "no-prose",
        "layer": "spine",
        "order": 8,
        "role": "Blinded Doc Ablation"
      },
      {
        "id": "reflect",
        "layer": "spine",
        "order": 9,
        "role": "Session -> Skill Improvements"
      },
      {
        "id": "principle-attack-the-premise",
        "layer": "foundation",
        "order": 0,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-boundary-discipline",
        "layer": "foundation",
        "order": 1,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-build-the-lever",
        "layer": "foundation",
        "order": 2,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-encode-lessons-in-structure",
        "layer": "foundation",
        "order": 3,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-exhaust-the-design-space",
        "layer": "foundation",
        "order": 4,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-experience-first",
        "layer": "foundation",
        "order": 5,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-explain-the-number",
        "layer": "foundation",
        "order": 6,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-fix-root-causes",
        "layer": "foundation",
        "order": 7,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-foundational-thinking",
        "layer": "foundation",
        "order": 8,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-guard-the-context-window",
        "layer": "foundation",
        "order": 9,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-laziness-protocol",
        "layer": "foundation",
        "order": 10,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-make-operations-idempotent",
        "layer": "foundation",
        "order": 11,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-migrate-callers-then-delete-legacy-apis",
        "layer": "foundation",
        "order": 12,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-minimize-reader-load",
        "layer": "foundation",
        "order": 13,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-model-the-domain",
        "layer": "foundation",
        "order": 14,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-never-block-on-the-human",
        "layer": "foundation",
        "order": 15,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-outcome-oriented-execution",
        "layer": "foundation",
        "order": 16,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-prove-it-works",
        "layer": "foundation",
        "order": 17,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-redesign-from-first-principles",
        "layer": "foundation",
        "order": 18,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-separate-before-serializing-shared-state",
        "layer": "foundation",
        "order": 19,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-sequence-verifiable-units",
        "layer": "foundation",
        "order": 20,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-subtract-before-you-add",
        "layer": "foundation",
        "order": 21,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-test-behavior-not-implementation",
        "layer": "foundation",
        "order": 22,
        "role": "Leaf Principle"
      },
      {
        "id": "principle-type-system-discipline",
        "layer": "foundation",
        "order": 23,
        "role": "Leaf Principle"
      },
      {
        "id": "typescript-best-practices",
        "layer": "foundation",
        "order": 25,
        "role": "Strict TS Idioms"
      },
      {
        "id": "statechart",
        "layer": "foundation",
        "order": 26,
        "role": "TLA+ / Lean 4 Visualizer"
      },
      {
        "id": "benchmark-checklist",
        "layer": "foundation",
        "order": 27,
        "role": "7-Check Perf Audit"
      },
      {
        "id": "maintain-verification-skill",
        "layer": "foundation",
        "order": 28,
        "role": "Live Harness Upkeep"
      },
      {
        "id": "maintain-formal-verification-skill",
        "layer": "foundation",
        "order": 29,
        "role": "Formal Model Upkeep"
      },
      {
        "id": "ketchup",
        "layer": "comms",
        "order": 0,
        "role": "Visual Chat Catch-Up"
      },
      {
        "id": "ketchup-video",
        "layer": "comms",
        "order": 1,
        "role": "Subtitled Video Recap"
      },
      {
        "id": "bro",
        "layer": "comms",
        "order": 2,
        "role": "No-Jargon Restatement"
      },
      {
        "id": "teach",
        "layer": "comms",
        "order": 3,
        "role": "How + Why Conversational Teach"
      },
      {
        "id": "reframe",
        "layer": "comms",
        "order": 4,
        "role": "Expert Vocabulary Upgrade"
      },
      {
        "id": "sharpen",
        "layer": "comms",
        "order": 5,
        "role": "Prompt Depth Upgrade"
      },
      {
        "id": "technical-writing",
        "layer": "comms",
        "order": 6,
        "role": "Diataxis + STE Writing"
      },
      {
        "id": "unslop",
        "layer": "comms",
        "order": 7,
        "role": "Cut AI Writing Tells"
      },
      {
        "id": "automate-me",
        "layer": "comms",
        "order": 8,
        "role": "Build Personal -mode Skill"
      },
      {
        "id": "make-bot-ui",
        "layer": "comms",
        "order": 9,
        "role": "Tailscale Bot Webhook UI"
      }
    ],
    "edges": [
      {
        "from": "setup-pstack",
        "to": "poteto-mode",
        "kind": "requires",
        "label": "pstack-models.mdc"
      },
      {
        "from": "poteto-mode",
        "to": "architect",
        "kind": "invokes",
        "label": "sketch 2 shapes"
      },
      {
        "from": "poteto-mode",
        "to": "figure-it-out",
        "kind": "flows-into",
        "label": "ambitious unscripted task"
      },
      {
        "from": "architect",
        "to": "arena",
        "kind": "alternative-to",
        "label": "solo sketch vs multi-model"
      },
      {
        "from": "figure-it-out",
        "to": "architect",
        "kind": "invokes",
        "label": "design gate"
      },
      {
        "from": "figure-it-out",
        "to": "show-me-your-work",
        "kind": "invokes",
        "label": "TSV audit trail"
      },
      {
        "from": "architect",
        "to": "tdd",
        "kind": "flows-into",
        "label": "implement + test"
      },
      {
        "from": "tdd",
        "to": "interrogate",
        "kind": "flows-into",
        "label": "adversarial stress test"
      },
      {
        "from": "tdd",
        "to": "blast-radius",
        "kind": "detour",
        "label": "prove safety fact"
      },
      {
        "from": "interrogate",
        "to": "no-comments",
        "kind": "flows-into",
        "label": "clean diff"
      },
      {
        "from": "no-comments",
        "to": "correct",
        "kind": "flows-into",
        "label": "encode constraints"
      },
      {
        "from": "correct",
        "to": "no-prose",
        "kind": "flows-into",
        "label": "ablate dead rules"
      },
      {
        "from": "no-prose",
        "to": "reflect",
        "kind": "flows-into",
        "label": "compound session lessons"
      },
      {
        "from": "create-formal-verification-skill",
        "to": "statechart",
        "kind": "invokes",
        "label": "TLC / Lean visuals"
      },
      {
        "from": "create-formal-verification-skill",
        "to": "maintain-formal-verification-skill",
        "kind": "flows-into",
        "label": "ongoing model sync"
      },
      {
        "from": "create-verification-skill",
        "to": "maintain-verification-skill",
        "kind": "flows-into",
        "label": "ongoing feature sync"
      },
      {
        "from": "teach",
        "to": "how",
        "kind": "invokes",
        "label": "runtime flow"
      },
      {
        "from": "teach",
        "to": "why",
        "kind": "invokes",
        "label": "historical rationale"
      },
      {
        "from": "teach",
        "to": "unslop",
        "kind": "invokes",
        "label": "plain spoken prose"
      },
      {
        "from": "technical-writing",
        "to": "unslop",
        "kind": "invokes",
        "label": "strip AI tells"
      },
      {
        "from": "ketchup-video",
        "to": "ketchup",
        "kind": "alternative-to",
        "label": "video vs text recap"
      },
      {
        "from": "no-comments",
        "to": "principle-fix-root-causes",
        "kind": "invokes",
        "label": "fix workarounds"
      },
      {
        "from": "no-prose",
        "to": "principle-encode-lessons-in-structure",
        "kind": "invokes",
        "label": "code over prose"
      },
      {
        "from": "principle-type-system-discipline",
        "to": "typescript-best-practices",
        "kind": "flows-into",
        "label": "concrete TS idioms"
      },
      {
        "from": "principle-explain-the-number",
        "to": "benchmark-checklist",
        "kind": "invokes",
        "label": "7-check perf audit"
      },
      {
        "from": "poteto-mode",
        "to": "swarm",
        "kind": "invokes",
        "label": "parallel fan-out"
      },
      {
        "from": "poteto-mode",
        "to": "unslop",
        "kind": "invokes",
        "label": "clean prose"
      },
      {
        "from": "automate-me",
        "to": "poteto-mode",
        "kind": "alternative-to",
        "label": "custom vs Poteto mode"
      }
    ],
    "journeys": [
      {
        "id": "pstack-core",
        "title": "Poteto Mode: Orient -> Design -> Interrogate -> Correct",
        "description": "How pstack pairs deliberate architecture with adversarial cross-model proof.",
        "steps": [
          {
            "node": "poteto-mode",
            "invokes": [
              "unslop"
            ],
            "note": "Enter Poteto's operating mode: restate the goal, pick a playbook, and enforce strict verification."
          },
          {
            "node": "architect",
            "invokes": [],
            "note": "Sketch two structural shapes before editing code (or escalate to /arena for multi-model competition)."
          },
          {
            "node": "tdd",
            "invokes": [],
            "note": "Lock down behavior with focused failing-first tests and real artifact verification."
          },
          {
            "node": "interrogate",
            "invokes": [],
            "note": "Fan out parallel adversarial models in isolated worktrees to prove real bugs before merge."
          },
          {
            "node": "no-comments",
            "invokes": [
              "principle-fix-root-causes"
            ],
            "note": "Strip comment smells, fix underlying workarounds, and encode constraints in code."
          },
          {
            "node": "correct",
            "invokes": [
              "principle-encode-lessons-in-structure"
            ],
            "note": "Turn any repeated agent mistake into a permanent type, lint, or test guardrail."
          }
        ]
      },
      {
        "id": "pstack-formal",
        "title": "High-Risk Verification (Live + Formal)",
        "description": "Prove both live user surfaces and concurrency/state invariants.",
        "steps": [
          {
            "node": "create-verification-skill",
            "invokes": [],
            "note": "Generate a project-local verify-<app> harness with launch, doctor, drive, and evidence cleanup."
          },
          {
            "node": "create-formal-verification-skill",
            "invokes": [
              "statechart"
            ],
            "note": "Build a TLA+ or Lean 4 model for high-risk concurrency/state invariants and render statecharts."
          },
          {
            "node": "maintain-formal-verification-skill",
            "invokes": [],
            "note": "Diff commits since the last sync commit to catch model drift versus real bugs."
          }
        ]
      }
    ],
    "skills": {
      "architect": {
        "status": "disabled",
        "summary": "Traces every system a change touches and sketches two design shapes before writing code. Selects the shape with single state ownership, one clear path per task, and minimal caller knowledge.",
        "whenToUse": [
          "Design types, function signatures, and module boundaries before writing non-trivial code.",
          "Invoke /architect when jumping straight into code would lock in the wrong structure.",
          "Redesign a subsystem when repeating workarounds show the current shape is wrong."
        ],
        "howItWorks": [
          "Traces every system and boundary that the planned change touches.",
          "Sketches two distinct design shapes with types, signatures, and module boundaries.",
          "Selects the shape with single state ownership, one way per task, and minimal caller knowledge.",
          "Delegates large or contested designs to the arena skill instead of sketching alone."
        ],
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
        "manualOnly": true
      },
      "arena": {
        "status": "disabled",
        "summary": "Spawns parallel candidate models on one brief in isolated directories and grades them with a cross-vendor judge. Selects the best base, grafts strong ideas from losing candidates by hand, and verifies the final artifact.",
        "whenToUse": [
          "Run /arena when a single attempt at a non-trivial design or artifact could lock in the wrong shape.",
          "Compare multiple parallel solutions to a task and combine their strongest parts.",
          "Evaluate competing approaches across different models before committing to one implementation."
        ],
        "howItWorks": [
          "Frames the task prompt, defines a 3-to-6-point rubric, selects runner models from pstack-models.mdc, and assigns isolated output paths or worktrees.",
          "Spawns all candidate subagents in parallel in the background to produce the artifact and a short rationale.",
          "Runs a read-only cross-vendor judge to score each candidate against the rubric and recommend a base.",
          "Picks the best base, manually grafts winning elements from losing candidates, verifies the result, and outputs a synthesis note."
        ],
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
        "manualOnly": true
      },
      "automate-me": {
        "status": "disabled",
        "summary": "Mines workspace agent transcripts and asks structured questions to capture your personal working conventions. Drafts or updates a personal -mode skill through create-skill and unslop, then opens a PR from a worktree.",
        "whenToUse": [
          "Create a personal -mode skill that captures your working conventions for agents to follow.",
          "Update or refresh an existing -mode skill using recent chat transcripts and new preferences.",
          "Codify response style, delegation habits, verification rules, and git workflow into one reusable skill."
        ],
        "howItWorks": [
          "Checks for an existing -mode skill and confirms whether to update it in place or start fresh.",
          "Spawns parallel subagents to mine the active workspace's recent agent transcripts for recurring preference signals.",
          "Asks targeted multiple-choice and follow-up questions to capture preferences missing from history.",
          "Clusters findings, drafts or edits the skill via create-skill, polishes prose with unslop, and lands it via a worktree PR."
        ],
        "produces": "Personal <handle>-mode SKILL.md file committed in a worktree PR",
        "taskGroup": "Setup",
        "externalWrites": [
          ".cursor/skills/<handle>-mode/SKILL.md or ~/.cursor/skills/<handle>-mode/SKILL.md",
          "git worktree, git commit, and pull request"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Uses Cursor AskQuestion tool, workspace agent-transcripts/, and built-in create-skill"
        ],
        "differences": [
          "Builds or updates your own custom -mode skill; poteto-mode is Poteto's prebuilt mode skill.",
          "Captures personal working style; correct encodes repo-wide mistake prevention into code, types, lints, and tests."
        ],
        "examples": [
          "/automate-me",
          "update my -mode skill from recent transcripts"
        ],
        "manualOnly": true
      },
      "benchmark-checklist": {
        "status": "disabled",
        "summary": "Audits a performance measurement against seven evidence checks: limiter, production tuning, physical limits, errors, repeatability, end-to-end relevance, and actual work execution. Reports a clear verdict or marks the result inconclusive.",
        "whenToUse": [
          "Vet a performance measurement before reporting a speedup, regression, or PR before-and-after number.",
          "Validate a library or configuration benchmark before choosing an option.",
          "Audit a performance baseline or hillclimb harness before running optimization iterations."
        ],
        "howItWorks": [
          "Records the exact claim to test, inspects the measurement script, and checks machine load and core count.",
          "Answers seven evidence checks covering the profiler limiter, production tuning, physical limits, error counts, repeatability, end-to-end impact, and actual work execution.",
          "Runs alternating A/B trials at least five times to report median, range, and run-to-run variation.",
          "Outputs a verdict of faster, slower, no measurable difference, or inconclusive with units, run counts, range, and limiter evidence."
        ],
        "produces": "Performance verdict with median, range, run count, and profiled limiter",
        "taskGroup": "Testing",
        "externalWrites": [
          "none (optional linked notes artifact for PR details)"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Provides the concrete seven-question checklist for performance benchmarks; principle-explain-the-number defines the broader rule covering both benchmarks and evals."
        ],
        "examples": [
          "/benchmark-checklist vet this export speedup measurement",
          "run benchmark-checklist before reporting these p50 latency numbers"
        ],
        "manualOnly": true
      },
      "blast-radius": {
        "status": "disabled",
        "summary": "Traces hidden downstream breakage beyond a diff and isolates the core fact that makes a change safe. Proves or disproves that fact by running real code or a reproduction script.",
        "whenToUse": [
          "Check what a change could break outside its diff before merging.",
          "Review a small or subtle diff that you do not yet trust.",
          "Verify downstream effects across libraries, wire formats, databases, or lifecycle timing that grep misses."
        ],
        "howItWorks": [
          "Reads the diff, commits, and PR to identify added, changed, and deleted behavior.",
          "Identifies the single key safety fact the change depends on and inspects third-party library source, runtime order, and non-grep boundaries.",
          "Writes and runs a real script or test against the actual code to prove or disprove the key safety fact.",
          "Returns an unslopped report listing the change, the proven or unproven safety fact, confirmed risks with file:line citations, cleared items, and pre-merge checks."
        ],
        "produces": "Blast-radius report with proven or unproven safety fact, risks, cleared cases, and repro script",
        "taskGroup": "Review",
        "externalWrites": [
          "temporary repro script or test"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Maps non-obvious downstream breakage and proves one core safety fact; interrogate spawns parallel adversary models to break a change.",
          "Companion to how (current system behavior) and why (design motivation)."
        ],
        "examples": [
          "/blast-radius check PR #412 before merge",
          "what could this cache invalidation diff break"
        ],
        "manualOnly": true
      },
      "bro": {
        "status": "disabled",
        "summary": "Restates the previous agent message in plain, concise human language without technical jargon.",
        "whenToUse": [
          "Invoke /bro when the agent's last reply used too much jargon or dense technical phrasing.",
          "Get a shorter, plain-language restatement of the previous message."
        ],
        "howItWorks": [
          "Reads the agent's immediately preceding message.",
          "Removes technical jargon and unnecessary complexity.",
          "Restates the message simply and concisely in plain human language."
        ],
        "produces": "Plain-language restatement of the last message",
        "taskGroup": "Communication",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Simplifies only the immediately preceding message; ketchup summarizes everything changed since your last message plus pending decisions."
        ],
        "examples": [
          "/bro"
        ],
        "manualOnly": true
      },
      "correct": {
        "status": "disabled",
        "summary": "Finds repeated agent mistake classes across git history and reviews, then eliminates each at the highest effective level: architecture, types, lints, tests, or docs last. Proves each check fails on a real past mistake and maintains an enforcement table.",
        "whenToUse": [
          "Invoke /correct when agents keep repeating the same mistakes in a repository.",
          "Eliminate recurring review feedback by turning manual corrections into permanent repo guardrails.",
          "Update the repository's agent instruction rule table after correcting an agent."
        ],
        "howItWorks": [
          "Reads recent commits, reverts, review comments, agent instructions, and workaround comments to group mistakes that occurred at least twice.",
          "Fixes each mistake class at the highest viable level: architecture first, then types or lints, then behavioral tests, and docs last.",
          "Commits each high-frequency fix separately and proves every new check fails on a real past mistake.",
          "Updates the agent instruction rule table to map each rule to its enforcer and removes obsolete rules."
        ],
        "produces": "Commits with structural fixes, verified lints/tests, and updated agent rule table",
        "taskGroup": "Workflow",
        "externalWrites": [
          "repo source code, types, lints, tests, and CI checks",
          "agent instruction file rule table",
          "git commits"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Eliminates repeated mistake classes found in history and operator corrections; no-prose audits and ablates existing agent-facing markdown docs.",
          "Operationalizes principle-encode-lessons-in-structure across the repository."
        ],
        "examples": [
          "/correct eliminate repeated error-handling mistakes from recent PRs",
          "/correct"
        ],
        "manualOnly": true
      },
      "create-formal-verification-skill": {
        "status": "disabled",
        "summary": "Identifies the highest-risk invariant in the repo, builds a formal model or code-level verifier check (such as TLA+ or SMT), and writes a project-local verification skill. Proves the check catches a scratch break before handoff.",
        "whenToUse": [
          "Generate a project-local skill that formally verifies high-risk code such as concurrency, retries, state machines, parsers, or unsafe logic.",
          "Prove an invariant or model-check a race condition where standard tests rarely reach failing states.",
          "Leave a repeatable verification check that future agents can run cold during changes."
        ],
        "howItWorks": [
          "Inspects the codebase to pick the highest-value invariant or promise and chooses the lowest-cost fitting verifier such as TLA+ or a code-level prover.",
          "Writes the model or proof tied directly to real repository files, symbols, and indivisible steps, keeping real findings intact.",
          "Generates a project-local verification skill with frontmatter, covered files, sync commit, run command, and /statechart instructions for TLA+.",
          "Proves the skill by introducing a scratch bug in real code, confirming the check catches it, reverting the scratch change, and reporting scope and bounds."
        ],
        "produces": "Project-local formal verification skill, model or verifier files, and sync commit record",
        "taskGroup": "Testing",
        "externalWrites": [
          "project-local verification skill and formal model/verifier files"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "References pstack /statechart skill for reading TLA+ results"
        ],
        "differences": [
          "Checks invariants across all modeled states or bounded inputs; create-verification-skill drives the live app UI, CLI, or service like a user.",
          "Creates the formal verification skill; maintain-formal-verification-skill updates it after code changes."
        ],
        "examples": [
          "/create-formal-verification-skill model-check the job queue lock race",
          "prove this retry state machine invariant"
        ],
        "manualOnly": true
      },
      "create-verification-skill": {
        "status": "disabled",
        "summary": "Inspects the codebase to generate a project-local verify-<app> skill with launch, doctor, drive, evidence, and cleanup steps plus a feature map. Executes one full live run and confirms evidence survives cleanup.",
        "whenToUse": [
          "Generate a project-local verify-<app> skill when a repository lacks a scripted way to drive the app and prove behavior.",
          "Create an end-to-end harness and feature map for a web UI, CLI, TUI, desktop app, or API.",
          "Give future agents a repeatable launch, doctor, drive, evidence, and cleanup workflow."
        ],
        "howItWorks": [
          "Inspects the codebase to determine the user surface, startup command, programmatic harness, observable evidence, and instance isolation.",
          "Generates .cursor/skills/verify-<app>/SKILL.md with concrete Launch, Doctor, Drive, Evidence, Cleanup, and Helpers sections.",
          "Creates a features/README.md index and 3-to-5 per-feature markdown files describing user entry points, harness steps, and gotchas.",
          "Executes the generated skill end to end on one mapped feature, confirms evidence survives cleanup, and points to /maintain-verification-skill."
        ],
        "produces": ".cursor/skills/verify-<app>/SKILL.md, helper scripts, features/ map, and live proof",
        "taskGroup": "Testing",
        "externalWrites": [
          ".cursor/skills/verify-<app>/SKILL.md, helper scripts, and features/ map",
          "temporary running app instance and proof evidence files"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Generates a Cursor project skill under .cursor/skills/verify-<app>/"
        ],
        "differences": [
          "Drives the real app surface (UI, CLI, desktop, or API) like a user; create-formal-verification-skill verifies mathematical models and invariants.",
          "Initial generator; maintain-verification-skill audits and repairs the skill and feature map later."
        ],
        "examples": [
          "/create-verification-skill",
          "make a control skill for this repo"
        ],
        "manualOnly": true
      },
      "figure-it-out": {
        "status": "disabled",
        "summary": "Designs a custom, auditable multi-phase playbook when a large or novel task fits no standard playbook. Runs atomic hypothesis-driven experiments, verifies every unit against real artifacts, and logs a decision trail.",
        "whenToUse": [
          "Invoke /figure-it-out for a large migration, multi-part change, or ambitious task that matches no narrower playbook.",
          "Design an auditable, phased workflow for work a human will review after stepping away.",
          "Scale verification rigor, architecture gates, and decision logging to a complex open-ended task."
        ],
        "howItWorks": [
          "Frames a falsifiable definition of done, quantifies scope and blockers, and sets a rigor level before starting.",
          "Decomposes work into atomic, risk-first units, builds the verification harness with a baseline, and plans any architect or parallel worktree steps.",
          "Executes each unit as a small hypothesis-test-verify loop, pairing delegated work with independent checks and keeping or reverting each change.",
          "Logs decisions via show-me-your-work, verifies the final product against the predicate, and encodes recurring corrections into structural checks."
        ],
        "produces": "Custom phase playbook, verified changes, and committed audit trail via show-me-your-work",
        "taskGroup": "Planning",
        "externalWrites": [
          "repo files for the task",
          "decision trail artifact via show-me-your-work",
          "git worktrees or branches for parallel work"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Orchestrates pstack skills (poteto-mode, architect, arena, show-me-your-work) and Cursor todolist/subagents"
        ],
        "differences": [
          "Designs a bespoke playbook for ambitious or unscripted work; poteto-mode matches standard tasks to existing playbooks."
        ],
        "examples": [
          "/figure-it-out migrate the storage engine from SQLite to Postgres",
          "figure it out for this multi-package architecture overhaul"
        ],
        "manualOnly": true
      },
      "how": {
        "status": "disabled",
        "summary": "Spawns a read-only subagent to explore the codebase and explain how a subsystem works, its runtime flow, and where code belongs.",
        "whenToUse": [
          "Ask how a subsystem, runtime flow, or code path works before changing it.",
          "Determine where new code should live, which package owns a feature, or whether a change sits in the right layer.",
          "Build a quick onboarding mental model of an unfamiliar part of the codebase."
        ],
        "howItWorks": [
          "States an interpretation if the question scope is ambiguous so the user can redirect if needed.",
          "Spawns one read-only generalPurpose subagent to explore the codebase and explain the architecture in a single pass.",
          "Presents the subagent's architectural walkthrough with only light edits for clarity or conversation context."
        ],
        "produces": "Senior-engineer architectural explanation and mental model",
        "taskGroup": "Architecture",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Spawns a readonly generalPurpose Cursor Task subagent"
        ],
        "differences": [
          "Explains current subsystem structure and ownership; why explains historical motivation, and blast-radius checks what a change could break."
        ],
        "examples": [
          "/how does the skill discovery pipeline work",
          "where should this new parser live"
        ],
        "manualOnly": true
      },
      "in-your-own-words": {
        "status": "disabled",
        "summary": "Restates the user's goals and the underlying problem in the agent's own words to confirm shared understanding before work begins.",
        "whenToUse": [
          "Invoke /in-your-own-words before starting work to verify the agent understands your goal.",
          "Confirm alignment on the problem statement before running a larger workflow or review."
        ],
        "howItWorks": [
          "Reads the user's request and surrounding conversation context.",
          "Restates the user's goals and the underlying problem in the agent's own words.",
          "Outputs the restatement so the user can confirm or correct it before execution."
        ],
        "produces": "Restatement of user goals and problem statement",
        "taskGroup": "Communication",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Confirms understanding of the user's goal; bro simplifies the agent's previous reply into plain language."
        ],
        "examples": [
          "/in-your-own-words"
        ],
        "manualOnly": true
      },
      "interrogate": {
        "status": "disabled",
        "summary": "Fans out parallel adversary models in isolated worktrees to break a diff or design. Reruns every reproduction command and reports only proven findings without applying fixes.",
        "whenToUse": [
          "Run an adversarial multi-model review to stress-test a branch diff, change, or design.",
          "Find blind spots and real bugs backed by executable proof rather than style opinions.",
          "Challenge a proposed change without applying fixes automatically."
        ],
        "howItWorks": [
          "Frames the scope from the user prompt or branch diff and restates the intended behavior using in-your-own-words.",
          "Copies uncommitted changes into isolated worktrees and fans out adversarial generalPurpose reviewers from the interrogate reviewers list.",
          "Requires each adversary to prove findings with real failing tests, repro scripts, or command output and ignore unrun opinions.",
          "Reruns every reported command to verify failures, merges shared root causes, and reports verified findings alongside dropped counts."
        ],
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
        "manualOnly": true
      },
      "ketchup": {
        "status": "disabled",
        "summary": "Catches you up on what changed in the chat since your last message using plain language and small visuals. Lists every pending human decision with enough evidence and risk context to decide from the reply alone.",
        "whenToUse": [
          "Invoke /ketchup to catch up on everything that changed in a chat since your last message.",
          "Review all pending decisions, approvals, or merges with enough context to decide from one reply.",
          "Get a plain-language summary with inline screenshots, videos, or small diagrams."
        ],
        "howItWorks": [
          "Collects read-only updates since the user's last message, including subagent reports, PRs, CI runs, and pending user-only calls.",
          "Opens with one sentence naming what waits on the user and embeds inline visuals or small diagrams before a brief plain-language summary.",
          "Lists every waiting action item with links, user impact, evidence, risk, and a clear recommendation so the user can decide immediately.",
          "Strips jargon, hashes, and duplicate facts while keeping summary text concise and naming any remaining agent-doable work."
        ],
        "produces": "Plain-language progress recap, inline visuals, and decision-ready action items",
        "taskGroup": "Communication",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Read-only text and inline-visual catch-up; ketchup-video renders a short subtitled slide video for the recap instead.",
          "Summarizes all chat changes and waiting decisions; bro only rewrites the previous message."
        ],
        "examples": [
          "/ketchup"
        ],
        "manualOnly": true
      },
      "ketchup-video": {
        "status": "disabled",
        "summary": "Catches you up like /ketchup by rendering a short silent subtitled landscape video of slides showing what changed, followed by text action items waiting on you.",
        "whenToUse": [
          "Invoke /ketchup-video to catch up on chat progress since your last message as a short subtitled slide video.",
          "Review visual changes, PR stacks, or before-and-after fixes in a silent landscape video with waiting calls listed below."
        ],
        "howItWorks": [
          "Gathers read-only progress since the user's last message and plans up to 10 progressive visual slides from real artifacts.",
          "Draws minimal-text slides with consistent color coding and adds a dedicated bottom strip containing a short plain-language subtitle per slide.",
          "Renders a silent landscape video outside the repo with transitions and frame holds timed at least one second per three added words.",
          "Inspects rendered frames at chat size to verify readability and hold timing, then embeds the video above the text list of waiting calls."
        ],
        "produces": "Rendered subtitled slide video (mp4) and text list of pending user decisions",
        "taskGroup": "Communication",
        "externalWrites": [
          "rendered video file outside the repo"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Replaces ketchup's text summary and inline visuals with a rendered subtitled video while keeping the same decision-ready action items."
        ],
        "examples": [
          "/ketchup-video"
        ],
        "manualOnly": true
      },
      "maintain-formal-verification-skill": {
        "status": "disabled",
        "summary": "Diffs commits since the last sync commit to update a project's formal verification models, harnesses, and properties to match current code. Reruns checks, verifies mutation failure, and separates verification drift from real code bugs.",
        "whenToUse": [
          "Invoke /maintain-formal-verification-skill after merges or refactors touched verified code without rechecking the formal model.",
          "Check whether a formal model, proof, or verifier harness still accurately describes the current code.",
          "Separate verification drift from real product bugs when a formal check fails or goes stale."
        ],
        "howItWorks": [
          "Locates project formal verification skills, records their covered files and sync commits, and runs each check as-is for a baseline.",
          "Diffs covered and related code since the sync commit to classify each change as no effect, model drift, intentional promise change, or potential bug.",
          "Updates only verification files to match the current code, reruns checks, and injects a temporary break on passes to prove the check can still fail.",
          "Replays any failure against real code to distinguish bugs from drift, updates the skill's sync commit, and reports outcomes without editing product code."
        ],
        "produces": "Updated formal models, verify skill sync commit, and drift-versus-bug report",
        "taskGroup": "Testing",
        "externalWrites": [
          "formal verification models, harnesses, property files, and project verify skill (never edits product code)"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Maintains existing formal verification skills after code changes; create-formal-verification-skill generates them initially.",
          "Audits formal models against git diffs; maintain-verification-skill audits live app feature maps."
        ],
        "examples": [
          "/maintain-formal-verification-skill",
          "is the model still true to the code after this refactor"
        ],
        "manualOnly": true
      },
      "maintain-verification-skill": {
        "status": "disabled",
        "summary": "Runs parallel source readers per feature file and executes one coordinated live pass across every feature to keep a project verification skill accurate. Ships at most one PR of proven doc or harness fixes without editing product code.",
        "whenToUse": [
          "Run /maintain-verification-skill periodically to keep a project's verification skill and feature map accurate.",
          "Audit a verify-* skill after app changes to fix doc drift and harness gaps without touching product code."
        ],
        "howItWorks": [
          "Locates the project verification skill, cleans up the feature map index, and launches one read-only subagent per feature file to compare docs against source.",
          "Reconciles subagent reports, merges overlapping verification recipes, and checks recent churn for unmapped user-facing surfaces.",
          "Runs a live verification pass over every mapped feature, enforcing health checks via doctor, preserving captured evidence, and cleaning up residue.",
          "Triages findings into doc drift, harness gaps, or product bugs, re-verifies any harness fixes live, and opens at most one PR of proven skill updates."
        ],
        "produces": "Clean, changed, or blocked audit report and at most one PR updating the verification skill",
        "taskGroup": "Testing",
        "externalWrites": [
          "verification skill directory (SKILL.md, features/, and helper scripts)",
          "git branch and pull request when changes exist",
          "scratch run notes and live proof evidence"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Uses parallel readonly subagents for source reading"
        ],
        "differences": [
          "Upkeep loop for an existing verify-<app> skill and feature map; create-verification-skill generates it initially.",
          "Drives live user-facing features; maintain-formal-verification-skill updates formal models and proofs."
        ],
        "examples": [
          "/maintain-verification-skill",
          "audit the verify skill"
        ],
        "manualOnly": true
      },
      "make-bot-ui": {
        "status": "disabled",
        "summary": "Creates a Cursor webhook routine, requests the sender key via a secret card, and hosts a local server bound to 0.0.0.0 that forwards JSON POSTs to wake a Grok Bot over Tailscale.",
        "whenToUse": [
          "Build a custom local web page or dashboard with buttons that trigger a Grok Bot webhook routine.",
          "Securely collect a webhook sender key from the user without putting it in chat or browser code.",
          "Expose a bot control UI to devices over Tailscale."
        ],
        "howItWorks": [
          "Creates a webhook routine via update_state with an untrusted-data prompt and guides the user to copy the routine URL and sender key.",
          "Requests the sender key through a secret-request card so the secret lands in the connector credential file instead of chat.",
          "Builds a local server bound to 0.0.0.0 that keeps credentials server-side, proxies button clicks to the webhook with bearer headers, and probes with a harmless payload.",
          "Checks Tailscale status or installs Tailscale, then returns the tailnet hostname and IPv4 HTTP URLs for the live page."
        ],
        "produces": "Webhook routine, local UI server with authenticated webhook forwarding, and Tailscale URLs",
        "taskGroup": "Implementation",
        "externalWrites": [
          "Cursor automation webhook routine via update_state",
          "local UI directory, server config, and running local HTTP server",
          "optional Tailscale installation via curl | sudo sh"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Cursor and Grok Bot specific (update_state, SendToUser secret-request, api2.cursor.sh webhooks, Tailscale)"
        ],
        "differences": [
          "Specialized builder for Cursor Grok Bot webhook UIs over Tailscale; separate from pstack's general software engineering workflow skills."
        ],
        "examples": [
          "/make-bot-ui build a dashboard to trigger my triage bot",
          "expose a webhook UI on Tailscale for this bot"
        ],
        "manualOnly": true
      },
      "no-comments": {
        "status": "disabled",
        "summary": "Spawns the comment-sicko subagent to strip unnecessary comments from a diff, audits its deletions, fixes root causes of workarounds, and offers to encode constraint comments as types, tests, or lints.",
        "whenToUse": [
          "Invoke /no-comments before code review to strip unnecessary comments using a fresh reviewer.",
          "Turn misleading or workaround comments into clean root-cause code fixes or enforced constraints."
        ],
        "howItWorks": [
          "Spawns a comment-sicko subagent against the specified files or the current branch diff against main.",
          "Audits the subagent's report and diff, rejecting scope escapes or invalid deletions and rerunning once if needed.",
          "Applies trivial fixes directly or runs /architect for shaped fixes, then implements minimal root-cause fixes without widening scope.",
          "Offers structural encodings for constraint comments, encodes approved ones before deleting the comment, and reports all counts and open work."
        ],
        "produces": "Cleaned diff with comment deletions, root-cause fixes, optional constraint encodings, and summary report",
        "taskGroup": "Review",
        "externalWrites": [
          "edits code files in scope (deletes comments, fixes workarounds, encodes approved constraints)"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Requires comment-sicko subagent_type and poteto-mode subagent config"
        ],
        "differences": [
          "Strips inline code comments and fixes workaround smells before review; no-prose audits standalone agent-facing markdown docs and skills."
        ],
        "examples": [
          "/no-comments",
          "/no-comments src/parser.ts"
        ],
        "manualOnly": true
      },
      "no-prose": {
        "status": "disabled",
        "summary": "Audits unstructured agent-facing prose (AGENTS.md, rules, skills, docs), replaces enforceable rules with code, types, lints, or tests, and prunes surviving text using blinded multi-condition ablation evals.",
        "whenToUse": [
          "Invoke /no-prose to audit agent-facing docs such as AGENTS.md, CLAUDE.md, rules, and skills.",
          "Replace mechanically enforceable prose rules with types, lints, or tests and delete redundant text.",
          "Test whether surviving agent instructions actually improve task outcomes via blinded ablation."
        ],
        "howItWorks": [
          "Inventories agent-facing files in scope, records byte sizes, and classifies each claim as restating code, mechanically enforceable, or judgment call.",
          "Deletes redundant claims, encodes enforceable rules into verified types, lints, or tests, and shrinks always-on root files to concise survivors.",
          "Runs a blinded ablation eval across full, domain-only, and minimal instruction conditions with three replicates per arm on real tasks.",
          "Grades blinded artifacts with probe tests and a cross-vendor judge, deletes prose that fails the prune rule, and encodes recurring failures."
        ],
        "produces": "Pruned agent docs, verified enforcing checks, and blinded ablation scorecard",
        "taskGroup": "Documentation",
        "externalWrites": [
          "edits or deletes AGENTS.md, CLAUDE.md, .cursor/rules/**, .cursor/skills/**, and docs",
          "adds types, lints, or tests",
          "runs isolated eval replicates"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)",
          "Uses poteto-mode Eval playbook and cross-vendor judge models"
        ],
        "differences": [
          "Prunes agent-facing prose files with enforcement and blinded ablation; no-comments targets inline code comments, and correct fixes recurring mistake classes from history."
        ],
        "examples": [
          "/no-prose",
          "/no-prose AGENTS.md .cursor/rules"
        ],
        "manualOnly": true
      },
      "poteto-help": {
        "status": "disabled",
        "summary": "Guides users through pstack setup, /poteto-mode, model budgets, and skill selection, then returns a ready-to-send prompt and public doc links without starting the work.",
        "whenToUse": [
          "Invoke /poteto-help with a question about installing, configuring, or using pstack.",
          "Find out which pstack skill, playbook, or principle fits a specific development situation.",
          "Troubleshoot a pstack run or learn how to reduce token cost."
        ],
        "howItWorks": [
          "Infers the user's need from the message or asks one multiple-choice question to route to the right help topic.",
          "Checks local setup state such as pstack-models.mdc and project verification skills to tailor the advice.",
          "Reads the authoritative plugin skill or guide file before answering and links its public GitHub URL.",
          "Returns a concise answer and a ready-to-send prompt without starting token-heavy task execution."
        ],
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
        "manualOnly": true
      },
      "poteto-mode": {
        "status": "disabled",
        "summary": "Activates Poteto's full agent operating mode: restates goals, applies leaf engineering principles, routes to specialized pstack skills and playbooks, spawns poteto-agent subagents, and verifies against real artifacts.",
        "whenToUse": [
          "Invoke /poteto-mode to run non-trivial engineering tasks with structured playbooks, deliberate subagents, and strict verification.",
          "Attach as a Custom Mode to enforce concise responses, unslopped prose, simple code, and principle-driven decisions across turns."
        ],
        "howItWorks": [
          "Restates the user's goal and smallest change, then routes work through playbooks and specialized skills like architect, arena, interrogate, and unslop.",
          "Reads and cites leaf principle skills that shape technical decisions while proceeding autonomously on reversible work and pausing on irreversible writes.",
          "Spawns background poteto-agent subagents with worker.md kickoffs, file pointers, and per-role models from pstack-models.mdc.",
          "Requires real artifact verification, pre-commit deslop and no-comments passes, and honest pushback when a proposal lacks merit."
        ],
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
        "manualOnly": true
      },
      "principle-attack-the-premise": {
        "status": "disabled",
        "summary": "Stops repeated fix attempts after two or more fixes sharing one premise fail the same gate. Requires writing the premise down and testing it directly before writing another fix.",
        "whenToUse": [
          "Apply when two or more fixes sharing the same assumption fail the same check or gate.",
          "Stop patching symptoms and challenge the underlying hypothesis before writing another fix."
        ],
        "howItWorks": [
          "Writes down the single premise sentence that every failed fix assumed.",
          "Designs and runs a direct observation that produces a different result if the premise is false, inspecting failure distributions.",
          "Replaces the broken assumption by fixing what causes the losing case instead of adding cleanup logic around it."
        ],
        "produces": "Written premise statement and direct falsification check",
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Questions the shared assumption behind repeated failed fixes; principle-fix-root-causes traces an individual bug symptom back to its origin."
        ],
        "examples": [
          "Apply principle-attack-the-premise after two retry fixes failed the same gate"
        ],
        "manualOnly": true
      },
      "principle-boundary-discipline": {
        "status": "disabled",
        "summary": "Concentrates validation, type narrowing, and error handling at system boundaries while trusting internal types and keeping business logic in pure functions.",
        "whenToUse": [
          "Apply when wiring input validation, error handling, or framework adapters.",
          "Decide where to place type narrowing and guards versus where to trust internal domain types."
        ],
        "howItWorks": [
          "Checks whether data is crossing a system boundary such as CLI args, config files, network, or external APIs.",
          "Parses raw data into domain types and handles errors at the boundary while removing redundant internal checks.",
          "Extracts business logic into pure, framework-free functions called by a thin boundary shell."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Governs where validation and framework adapters sit; architect designs overall module boundaries and signatures."
        ],
        "examples": [
          "Apply principle-boundary-discipline when wiring CLI flag parsing"
        ],
        "manualOnly": true
      },
      "principle-build-the-lever": {
        "status": "disabled",
        "summary": "Directs you to build a small rerunnable tool—such as a codemod, script, generator, or delegate skill—instead of doing non-trivial edits, analyses, or checks by hand.",
        "whenToUse": [
          "Apply to any non-trivial edit, migration, analysis, or verification task instead of doing it manually.",
          "Create a reusable script, codemod, generator, or delegate skill that reviewers can rerun."
        ],
        "howItWorks": [
          "Completes the first unit manually to understand the exact transformation or check.",
          "Builds the smallest safe, rerunnable script, codemod, generator, or delegate skill rather than a heavy framework.",
          "Proves the tool by rerunning it on the first unit and commits the tool when it outlives the session."
        ],
        "produces": "Small deterministic script, codemod, generator, or delegate skill file in the diff",
        "taskGroup": "Principles",
        "externalWrites": [
          "adds a script, codemod, generator, or delegate skill file to the diff"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Automates non-trivial edits or checks with a rerunnable tool; principle-encode-lessons-in-structure turns recurring instructions into permanent structural checks."
        ],
        "examples": [
          "Apply principle-build-the-lever for this API rename migration"
        ],
        "manualOnly": true
      },
      "principle-encode-lessons-in-structure": {
        "status": "disabled",
        "summary": "Replaces repeated written instructions or recurring corrections with a lint rule, metadata flag, runtime check, or script instead of adding more prose.",
        "whenToUse": [
          "Apply when you write the same instruction a second time or observe a recurring correction.",
          "Replace repeated prose guidelines with an automated check."
        ],
        "howItWorks": [
          "Identifies whether the recurring mistake can be enforced structurally via a lint, metadata flag, runtime check, or script.",
          "Implements only the structural fix and removes the redundant instruction when structural enforcement is possible.",
          "Makes the instruction more prominent with a concrete failure example only when the rule requires human judgment."
        ],
        "produces": "Structural check (lint, flag, runtime check, or script) replacing repeated text",
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Underlying principle behind the correct and no-prose skills; correct fixes repo mistake classes and no-prose prunes existing agent docs."
        ],
        "examples": [
          "Apply principle-encode-lessons-in-structure instead of adding another bullet to AGENTS.md"
        ],
        "manualOnly": true
      },
      "principle-exhaust-the-design-space": {
        "status": "disabled",
        "summary": "Requires building two or three competing prototypes and comparing them side by side before committing to a novel UI interaction, product feel, or unprecedented architecture.",
        "whenToUse": [
          "Apply when facing a novel UI interaction or architectural choice with no codebase precedent.",
          "Evaluate product design options where user experience depends on feel rather than pure logic."
        ],
        "howItWorks": [
          "Identifies the novel interaction or architectural decision lacking a proven pattern.",
          "Builds 2 to 3 competing throwaway prototypes exploring distinct directions.",
          "Compares the prototypes side by side before committing to one production implementation."
        ],
        "produces": "2-3 competing prototypes for side-by-side comparison",
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Calls for competing prototypes on novel decisions; architect sketches two text shapes, and arena runs competing models to synthesize one result."
        ],
        "examples": [
          "Apply principle-exhaust-the-design-space before choosing the inline diff interaction"
        ],
        "manualOnly": true
      },
      "principle-experience-first": {
        "status": "disabled",
        "summary": "Chooses consumer delight—for end users, API callers, or future maintainers—over implementation convenience, favoring fewer polished features over more rough ones.",
        "whenToUse": [
          "Apply when product, UX, or feature-scope tradeoffs conflict with implementation convenience.",
          "Evaluate the consumer experience for end users, API callers, or future code maintainers."
        ],
        "howItWorks": [
          "Identifies the consumer of the work and evaluates impact from their perspective.",
          "Cuts unjustified features and options to ship fewer, more polished workflows that tighten the core loop.",
          "Prototypes interactions cheaply before production code and refines details like transitions, feedback, and error states."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Governs product, UX, and API quality targets; foundational thinking governs work sequencing rather than user experience."
        ],
        "examples": [
          "Apply principle-experience-first when trimming controls in the settings dialog"
        ],
        "manualOnly": true
      },
      "principle-explain-the-number": {
        "status": "disabled",
        "summary": "Requires stating the decision threshold, noise floor, profiled limiter, and ruled-out confounders before trusting or reporting any measured speedup, latency, throughput, or eval result.",
        "whenToUse": [
          "Apply before measuring, trusting, reporting, or acting on any performance or eval metric.",
          "Verify that a speedup, latency, throughput, or eval score measures the intended work."
        ],
        "howItWorks": [
          "Writes down the decision threshold and noise floor before running, stopping if spread exceeds the effect.",
          "Profiles or reads runtime counters to identify the real bottleneck instead of guessing from code.",
          "Rules out confounders like errors, caching, untuned settings, or skipped work with evidence, delegating perf numbers to benchmark-checklist.",
          "Reports the run count, spread, and limiter alongside every measured number."
        ],
        "produces": "Evidence-backed measurement summary with run count, spread, and limiter",
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "General measurement principle for benchmarks and evals; benchmark-checklist defines the full seven-question audit for performance numbers."
        ],
        "examples": [
          "Apply principle-explain-the-number before citing this latency drop in the PR"
        ],
        "manualOnly": true
      },
      "principle-fix-root-causes": {
        "status": "disabled",
        "summary": "Traces every bug symptom back to the first wrong decision in code and fixes the underlying pattern instead of adding symptom guards or swallowing errors.",
        "whenToUse": [
          "Apply during debugging when tracing a failure, crash, or unexpected state.",
          "Avoid hiding bugs with defensive guards, retries, swallowed errors, or clamped values."
        ],
        "howItWorks": [
          "Reproduces the failure first and instruments state if needed to trace back to the first wrong decision.",
          "Checks whether the triggering state is legitimate; handles legitimate states locally or fixes the upstream source of invalid states.",
          "Fixes every instance of the same faulty pattern across the codebase.",
          "Proposes a cheap, always-on signal if finding the root cause required deep investigation."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true (manual invocation only)"
        ],
        "differences": [
          "Guides root-cause debugging for a fault; principle-attack-the-premise applies after two or more fixes sharing one premise fail the same gate."
        ],
        "examples": [
          "Apply principle-fix-root-causes instead of adding a null guard in the renderer"
        ],
        "manualOnly": true
      },
      "principle-foundational-thinking": {
        "status": "disabled",
        "summary": "Defines core data structures and types before logic so access patterns stay simple. Sequences shared scaffolding first after removing dead code, and isolates state shared by concurrent actors.",
        "whenToUse": [
          "Choose core types and data structures before you write logic.",
          "Sequence scaffolding work versus feature work.",
          "Evaluate shared state before multiple concurrent actors access it."
        ],
        "howItWorks": [
          "Defines core types early and traces access patterns to choose structures that match dominant paths.",
          "Checks whether concurrent modification breaks shared state and isolates state when needed.",
          "Removes dead code first, then builds shared scaffolding such as CI, tests, and shared types.",
          "Keeps commits small and focused on one purpose."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Focuses on upfront type shapes, concurrency isolation, and scaffolding order, whereas principle-model-the-domain targets replacing scattered runtime branches with state machines or registries.",
          "Covers broader pre-implementation design than principle-separate-before-serializing-shared-state, which focuses strictly on concurrent write targets."
        ],
        "examples": [
          "/principle-foundational-thinking design the core event types before writing the sync engine",
          "/principle-foundational-thinking decide what scaffolding should land before feature work"
        ],
        "manualOnly": true
      },
      "principle-guard-the-context-window": {
        "status": "disabled",
        "summary": "Protects reasoning quality by keeping raw payloads, long files, and bulk outputs out of the main thread. Caps phase scope, sets turn budgets, and routes bulk work to subagents that return summaries.",
        "whenToUse": [
          "Manage sessions where large outputs, long files, or repeated reads fill the context window.",
          "Plan multi-phase or fan-out work without degrading reasoning quality."
        ],
        "howItWorks": [
          "Routes bulk reading and large outputs to subagents instead of the main thread.",
          "Keeps concise summaries in the main thread and excludes raw payloads.",
          "Sizes phases by limiting files per phase, setting turn budgets, and accounting for mechanism costs."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Provides a context-budgeting rule for any task, whereas swarm defines a full multi-worker fan-out and aggregation workflow."
        ],
        "examples": [
          "/principle-guard-the-context-window split this 40-file audit across subagents",
          "/principle-guard-the-context-window cap scope and turn budget for this migration phase"
        ],
        "manualOnly": true
      },
      "principle-laziness-protocol": {
        "status": "disabled",
        "summary": "Biases edits toward deletion and the smallest diff that solves the problem. Consolidates repeated decisions into one source of truth and passes simple flags instead of adding extra layers.",
        "whenToUse": [
          "Refactor code or evaluate whether a diff is larger than necessary.",
          "Decide whether to add new abstractions, layers, or signal threading."
        ],
        "howItWorks": [
          "Consolidates repeated decisions behind one source of truth and passes the result as a simple flag.",
          "Biases changes toward deletion rather than adding boilerplate or extra layers.",
          "Produces the smallest diff that solves the problem."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Minimizes diff size and consolidates duplicated decisions during edits, whereas principle-subtract-before-you-add sequences dead-code removal before new construction.",
          "Focuses on avoiding boilerplate and signal threading, whereas principle-minimize-reader-load focuses on tracing depth and mutable state scope."
        ],
        "examples": [
          "/principle-laziness-protocol trim this refactor to the smallest working diff",
          "/principle-laziness-protocol consolidate these duplicate feature checks into one flag"
        ],
        "manualOnly": true
      },
      "principle-make-operations-idempotent": {
        "status": "disabled",
        "summary": "Designs commands, lifecycle steps, and loops to reach the same end state across retries and crashes. Reads current state to apply only the difference, detects stale artifacts, and renames temporary files atomically.",
        "whenToUse": [
          "Design commands, lifecycle steps, or processing loops that must survive crashes, restarts, and retries.",
          "Build state-changing operations that must converge to the same end state after partial runs."
        ],
        "howItWorks": [
          "Reads current state, compares it to the goal, and applies only the difference.",
          "Writes outputs to temporary paths and renames them into place.",
          "Ensures leftover locks, temp files, or partial records are detectable as stale by the next run.",
          "Tests reruns and mid-step crashes, adding reconciliation steps when leftover state affects the result."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Handles crash recovery and repeated runs for one operation, whereas principle-separate-before-serializing-shared-state prevents conflicts between concurrent writers."
        ],
        "examples": [
          "/principle-make-operations-idempotent make the cache sync job safe to rerun after a crash",
          "/principle-make-operations-idempotent add atomic temp-file writes and stale-lock recovery"
        ],
        "manualOnly": true
      },
      "principle-migrate-callers-then-delete-legacy-apis": {
        "status": "disabled",
        "summary": "Migrates all internal callers to a new API and deletes the legacy API in the same wave. Updates tests to assert the new contract and deletes tests tied only to old internals.",
        "whenToUse": [
          "Introduce a new internal API while legacy callers still depend on the old API.",
          "Run a coordinated internal refactor when no external users require backward compatibility."
        ],
        "howItWorks": [
          "Migrates all internal callers to the new API in the same wave.",
          "Deletes the legacy API instead of preserving compatibility layers.",
          "Updates tests to assert the new contract and deletes tests tied to old internals."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Applies specifically to replacing internal APIs without keeping compatibility shims, whereas principle-outcome-oriented-execution governs broader multi-phase rewrites with planned temporary breakage."
        ],
        "examples": [
          "/principle-migrate-callers-then-delete-legacy-apis replace loadConfigV1 across the monorepo",
          "/principle-migrate-callers-then-delete-legacy-apis migrate callers and delete the old adapter"
        ],
        "manualOnly": true
      },
      "principle-minimize-reader-load": {
        "status": "disabled",
        "summary": "Reduces the layers and hidden state a reader must track to understand code. Inlines one-caller wrappers, shrinks mutable state scope, and names invariants once at boundaries.",
        "whenToUse": [
          "Review or reshape code that is hard to trace or understand quickly.",
          "Reduce indirection and hidden mutable state across modules."
        ],
        "howItWorks": [
          "Counts tracing layers and hidden state between a question and its answer.",
          "Inlines one-caller wrappers, single-implementation adapters, and pass-through methods.",
          "Shrinks state scope toward return values and locals, deriving values instead of syncing them.",
          "Checks that a new reader can trace a value's origin and mutators in under 30 seconds."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Evaluates code by tracing depth and mutable scope (the 30-second comprehension test), whereas principle-laziness-protocol optimizes for minimal diff size."
        ],
        "examples": [
          "/principle-minimize-reader-load flatten the pass-through wrappers in packages/core",
          "/principle-minimize-reader-load review this module for hidden mutable state"
        ],
        "manualOnly": true
      },
      "principle-model-the-domain": {
        "status": "disabled",
        "summary": "Encodes domain rules in structures such as state machines, discriminated unions, registries, and reducers instead of scattered conditionals. Keeps simple local code boring when an abstraction would not delete branches or invalid states.",
        "whenToUse": [
          "Write stateful logic where scattered booleans or phase checks grow complex.",
          "Refactor code that repeats branching or shape assumptions across files."
        ],
        "howItWorks": [
          "Encodes domain rules in state machines, typed models, or discriminated unions to make invalid states unrepresentable.",
          "Uses maps, registries, reducers, or indexes when the access pattern calls for them.",
          "Keeps simple local code plain when an abstraction adds indirection without removing branches or invalid states."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Focuses on domain data structures that eliminate branching logic, whereas principle-type-system-discipline covers static typing rules like branding primitives and boundary parsing.",
          "Is language-agnostic, whereas typescript-best-practices supplies concrete TypeScript syntax."
        ],
        "examples": [
          "/principle-model-the-domain replace these synced loading and error booleans with a state machine",
          "/principle-model-the-domain check whether this growing if/else chain should become a registry"
        ],
        "manualOnly": true
      },
      "principle-never-block-on-the-human": {
        "status": "disabled",
        "summary": "Proceeds autonomously on reversible work, presents the result, and explains the reasoning instead of pausing for permission. Requires human confirmation only for irreversible actions such as force-pushes, data deletion, or external messages.",
        "whenToUse": [
          "Proceed with reversible coding, note editing, or task splitting without pausing for permission.",
          "Keep asynchronous agent workflows unblocked while reserving confirmation for irreversible actions."
        ],
        "howItWorks": [
          "Makes a reasonable decision on reversible work, executes it, and presents the result with reasoning.",
          "Logs discovered problems and fixes them in the next round to keep the system self-healing.",
          "Asks human confirmation only for irreversible actions such as force-pushes, production deletes, or external messages."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Governs human-vs-agent escalation on reversible tasks, whereas show-me-your-work records an auditable TSV decision log for asynchronous human review."
        ],
        "examples": [
          "/principle-never-block-on-the-human finish the reversible refactor and summarize the choices",
          "/principle-never-block-on-the-human split the tasks and proceed without waiting"
        ],
        "manualOnly": true
      },
      "principle-outcome-oriented-execution": {
        "status": "disabled",
        "summary": "Optimizes planned rewrites and migrations for the verified end state instead of preserving smooth intermediate states. Allows declared, scoped temporary breakage to avoid throwaway compatibility debt, then requires full verification at completion.",
        "whenToUse": [
          "Execute planned rewrites or migrations that have explicit phase boundaries.",
          "Converge on a target architecture without writing throwaway compatibility code."
        ],
        "howItWorks": [
          "Prioritizes end-state integrity over preserving smooth intermediate states.",
          "Declares where temporary, scoped, and reversible breakage is acceptable during migration.",
          "Keeps high-signal checks on actively touched areas throughout the transition.",
          "Requires full static and runtime verification at plan completion."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Allows planned temporary breakage across explicit rewrite phases, whereas principle-sequence-verifiable-units requires every individual unit to stay green before advancing.",
          "Applies to multi-phase architecture migrations, whereas principle-migrate-callers-then-delete-legacy-apis targets single-wave internal API replacement."
        ],
        "examples": [
          "/principle-outcome-oriented-execution plan this storage rewrite without temporary shims",
          "/principle-outcome-oriented-execution define phase boundaries and end-state checks for the migration"
        ],
        "manualOnly": true
      },
      "principle-prove-it-works": {
        "status": "disabled",
        "summary": "Verifies completed work against the real artifact by running the feature, reading actual values, or inspecting the diff instead of trusting proxies. Scripts repeatable checks when possible and questions the observation method first when checks fail.",
        "whenToUse": [
          "Verify completed work before declaring a task done.",
          "Confirm fixes or outputs directly instead of relying on proxies or compilation alone."
        ],
        "howItWorks": [
          "Runs the feature, reads the actual output value, or inspects the real diff directly.",
          "Rejects proxies such as file timestamps, cached output, self-reports, or successful compilation.",
          "Checks the observation method first when a verification check fails.",
          "Scripts deterministic checks when possible and keeps the output visible for review."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Verifies final outputs directly against real runtime artifacts, whereas tdd prescribes writing a failing regression test before fixing a bug.",
          "Focuses on empirical runtime verification, whereas statechart runs formal model checking or theorem proving."
        ],
        "examples": [
          "/principle-prove-it-works verify the built CLI output against a real fixture workspace",
          "/principle-prove-it-works write a repeatable verification script before closing this task"
        ],
        "manualOnly": true
      },
      "principle-redesign-from-first-principles": {
        "status": "disabled",
        "summary": "Integrates new requirements by redesigning the system as if the requirement existed from the start rather than bolting it on. Propagates the resulting design through types, docs, and examples, then delivers incrementally.",
        "whenToUse": [
          "Integrate a new requirement into an existing architecture or design.",
          "Avoid bolting changes onto an existing system in ways that limit future options."
        ],
        "howItWorks": [
          "Reads all affected files to understand the current design.",
          "Designs the system as if the new requirement had been a foundational assumption from the start.",
          "Propagates the change through types, docs, examples, and rationale sections.",
          "Delivers the planned redesign in incremental steps."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Rethinks the whole design around a new requirement, whereas principle-laziness-protocol biases toward the smallest local diff when a redesign is unnecessary."
        ],
        "examples": [
          "/principle-redesign-from-first-principles integrate multi-scope manifests into the config layer",
          "/principle-redesign-from-first-principles rethink the plugin loader for nested namespaces"
        ],
        "manualOnly": true
      },
      "principle-separate-before-serializing-shared-state": {
        "status": "disabled",
        "summary": "Eliminates shared write targets between concurrent actors by giving each actor its own file, key, branch, or directory and merging on read. Uses structural serialization such as lockfiles or single writers only when one shared write target is a true invariant.",
        "whenToUse": [
          "Coordinate concurrent actors that might write to the same file, branch, key, or state object.",
          "Evaluate whether a proposed lock or shared state file is necessary."
        ],
        "howItWorks": [
          "Checks whether concurrent actors can publish independent facts instead of mutating one shared target.",
          "Gives each actor its own file, key, branch, or state directory and merges data only when reading.",
          "Applies structural serialization such as lockfiles, single writers, sequential phases, or compare-and-swap only when one shared writer is a real invariant."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Focuses strictly on resolving concurrent write contention, whereas principle-make-operations-idempotent focuses on safe retries and crash recovery."
        ],
        "examples": [
          "/principle-separate-before-serializing-shared-state split worker outputs instead of sharing state.json",
          "/principle-separate-before-serializing-shared-state review whether this lockfile is truly required"
        ],
        "manualOnly": true
      },
      "principle-sequence-verifiable-units": {
        "status": "disabled",
        "summary": "Breaks multi-step edits, sweeps, and commit stacks into small units that each end in a green verified state. Orders commits so each step proves the next, such as failing test before fix or subtraction before reshape.",
        "whenToUse": [
          "Plan multi-step sweeps, migrations, or runs of similar edits.",
          "Order stacked commits and pull requests so reviewers can verify each step."
        ],
        "howItWorks": [
          "Breaks work into small units that each start and end in a verifiable state.",
          "Runs the per-unit check after every change, including tool-driven edits, before advancing.",
          "Orders commits to prove the work, such as failing test before fix or baseline before treatment."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Requires every unit to pass checks before advancing, whereas principle-outcome-oriented-execution permits scoped temporary breakage during planned rewrites."
        ],
        "examples": [
          "/principle-sequence-verifiable-units plan this rename sweep as green per-package commits",
          "/principle-sequence-verifiable-units order the PR stack so each commit proves itself"
        ],
        "manualOnly": true
      },
      "principle-subtract-before-you-add": {
        "status": "disabled",
        "summary": "Removes dead code, speculative guards, redundant validators, and stub references before building new functionality. Cuts complexity down to observed usage before polishing quality.",
        "whenToUse": [
          "Sequence a feature addition, refactor, or rewrite on an existing codebase.",
          "Remove dead code, redundant validators, and empty stubs before building new logic."
        ],
        "howItWorks": [
          "Removes dead code, redundant checks, and empty reference stubs before constructing new code.",
          "Cuts scope to the minimum before investing in polish.",
          "Designs for observed usage and removes speculative guards, parsers, and prompt clutter."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Sequences removal ahead of addition, whereas principle-laziness-protocol minimizes diff size across any change.",
          "Targets dead code and speculative logic generally, whereas principle-migrate-callers-then-delete-legacy-apis specifically removes superseded internal APIs."
        ],
        "examples": [
          "/principle-subtract-before-you-add strip dead validators before adding the new parser",
          "/principle-subtract-before-you-add simplify this prompt template before extending it"
        ],
        "manualOnly": true
      },
      "principle-test-behavior-not-implementation": {
        "status": "disabled",
        "summary": "Judges tests by whether they fail when observable behavior breaks and keep passing when only internals change. Drives public interfaces with concrete inputs and asserts user-visible results, effects, and caller-branched error types.",
        "whenToUse": [
          "Write, update, or audit unit and integration tests.",
          "Ensure tests catch behavioral regressions without breaking during internal refactors."
        ],
        "howItWorks": [
          "Drives code through its public interface with concrete inputs and requirement-derived expected values.",
          "Asserts observable outputs, error types, readable state, and external effects rather than internal helpers.",
          "Evaluates each test against two checks: it must fail when behavior breaks and pass when internals change.",
          "Rewrites or deletes tests that fail either check."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Defines assertion quality criteria for writing or pruning any test, whereas tdd defines the red-green workflow for bug fixes."
        ],
        "examples": [
          "/principle-test-behavior-not-implementation audit this test suite for brittle internal mocks",
          "/principle-test-behavior-not-implementation rewrite these assertions around public return values"
        ],
        "manualOnly": true
      },
      "principle-type-system-discipline": {
        "status": "disabled",
        "summary": "Enforces static type safety by branding semantic primitives, parsing untyped external data at boundaries, exhausting variants, and deriving types from authoritative schemas. Applies across any statically-typed language.",
        "whenToUse": [
          "Design types or review function signatures in any statically typed language.",
          "Harden boundaries where untyped external data enters application code."
        ],
        "howItWorks": [
          "Models domain types so the compiler rejects illegal states and unhandled variants.",
          "Brands semantic primitives that share an underlying type and validates them once at creation.",
          "Parses untyped external data such as JSON, CLI args, config, and database rows at boundaries.",
          "Derives types from authoritative schemas instead of hand-rolling parallel definitions."
        ],
        "produces": null,
        "taskGroup": "Principles",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Defines language-agnostic static type principles, whereas typescript-best-practices translates them into concrete TypeScript patterns.",
          "Focuses on compile-time invariants and boundary parsing, whereas principle-model-the-domain focuses on choosing domain data structures."
        ],
        "examples": [
          "/principle-type-system-discipline review this API boundary for unparsed external payloads",
          "/principle-type-system-discipline brand userId and workspaceId so callers cannot swap them"
        ],
        "manualOnly": true
      },
      "recall": {
        "status": "disabled",
        "summary": "Reconstructs recent working context by mining Cursor chat transcripts, sweeping shared records (git, issues, chats, error trackers), and verifying live git and GitHub state. Returns a tight brief with capsule, tagged thread statuses, recurring problems, and one concrete next move.",
        "whenToUse": [
          "Reconstruct recent working context before starting or resuming work on a topic.",
          "Catch up on recent chats, pull requests, tickets, and user-reported issues for a feature or bug."
        ],
        "howItWorks": [
          "Locks the time window, topic, and active workspace before searching.",
          "Fans out parallel subagents across local agent transcripts ordered by modification time to extract goals, decisions, and open threads.",
          "Sweeps shared records such as source control, issue trackers, and docs in parallel when a target is named.",
          "Verifies surfaced PRs, branches, and tickets with git and gh, then returns a compact brief."
        ],
        "produces": "Current-state working brief (Capsule, tagged Threads, Problems, and Next move)",
        "taskGroup": "Workflow",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true",
          "Reads Cursor transcripts at ~/.cursor/projects/<slug>/agent-transcripts/"
        ],
        "differences": [
          "Loads cross-session working context before starting or resuming work, whereas reflect mines the current session to propose edits to existing skills.",
          "Focuses on recent activity and live state across chats and issue trackers, whereas why traces historical commits and PRs to explain design rationale."
        ],
        "examples": [
          "/recall catch me up on the VS Code watcher bug from the last 7 days",
          "/recall what have I been working on this week"
        ],
        "manualOnly": true
      },
      "reflect": {
        "status": "disabled",
        "summary": "Mines the active conversation transcript for durable learnings and routes each finding to a concrete edit on an existing skill. Presents Accepted, Rejected, and Backlog lists and waits for human approval before copying and editing skills.",
        "whenToUse": [
          "Mine the active conversation for durable learnings when the user says reflect.",
          "Convert recurring user corrections, quirks, or missed skill triggers into concrete skill edits."
        ],
        "howItWorks": [
          "Reads the full conversation transcript as data to find corrections, skipped checks, and missed skills.",
          "Filters for findings that hold in six months and routes each to an existing skill or backlog.",
          "Presents Accepted, Rejected, and Backlog lists and waits for user approval before editing.",
          "Copies cached plugin skills to .cursor/skills/ or ~/.cursor/skills/ before editing and never opens a PR or pushes."
        ],
        "produces": "Accepted, Rejected, and Backlog review list plus approved skill edits in .cursor/skills/ or ~/.cursor/skills/",
        "taskGroup": "Workflow",
        "externalWrites": [
          "After approval, copies and edits skill folders under .cursor/skills/<skill>/ or ~/.cursor/skills/<skill>/ (never edits plugins/cache/ and never pushes or opens PRs)"
        ],
        "platformLimits": [
          "disable-model-invocation: true",
          "Targets Cursor skill directories (.cursor/skills/ or ~/.cursor/skills/)"
        ],
        "differences": [
          "Turns lessons from the active transcript into durable skill edits, whereas recall reconstructs past multi-chat working context.",
          "Routes findings into existing skills after approval, whereas show-me-your-work logs per-decision evidence during a run."
        ],
        "examples": [
          "/reflect mine this session for skill improvements",
          "/reflect check which skills missed rules during this debug run"
        ],
        "manualOnly": true
      },
      "reframe": {
        "status": "disabled",
        "summary": "Teaches 8 to 12 expert domain terms for what the user is building, borrows analogies from 2 to 3 neighboring fields, and verifies every cited link. Identifies unmentioned concerns and rewrites the user's description using the new vocabulary.",
        "whenToUse": [
          "Learn the expert vocabulary for a problem or system you are building.",
          "Borrow concepts from neighboring fields and rewrite your problem description with them."
        ],
        "howItWorks": [
          "Reads the user's files, code, and description, disambiguating multiple possible problems if needed.",
          "Lists 8 to 12 ranked expert terms with plain definitions, verified links, and agent prompt ideas.",
          "Identifies 2 to 3 neighboring fields, explains what carries over and where analogies break, and names missing concerns.",
          "Opens every cited link to verify usage and rewrites the user's description with the new words."
        ],
        "produces": "Ranked domain glossary with verified links, cross-field analogies, missing concerns, and a rewritten project description",
        "taskGroup": "Teaching",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Upgrades the user's vocabulary and problem framing with domain terms and neighboring fields, whereas sharpen deepens a task prompt with expert methods and verification checks.",
          "Focuses on naming what the user is building, whereas teach explains how and why an existing codebase subsystem works."
        ],
        "examples": [
          "/reframe give me the expert terms for my symlink-based skill toggle architecture",
          "/reframe rewrite my spec description using established systems terminology"
        ],
        "manualOnly": true
      },
      "setup-pstack": {
        "status": "disabled",
        "summary": "Detects available subagent models, lets the user pick a reasoning budget and per-role model assignments, and writes ~/.cursor/rules/pstack-models.mdc. Migrates legacy defaults and optionally offers verification skill generation.",
        "whenToUse": [
          "Configure which models and reasoning budgets pstack uses per role.",
          "Update or migrate an existing ~/.cursor/rules/pstack-models.mdc rule after model changes."
        ],
        "howItWorks": [
          "Detects available subagent model slugs and loads any existing pstack-models.mdc file.",
          "Drops retired roles and migrates outdated default slugs while preserving user overrides.",
          "Asks for a reasoning budget (large, medium, or small), maps role effort levels, and confirms choices.",
          "Validates all slugs, writes ~/.cursor/rules/pstack-models.mdc, and optionally offers verification skill setup."
        ],
        "produces": "Always-applied Cursor rule file at ~/.cursor/rules/pstack-models.mdc",
        "taskGroup": "Setup",
        "externalWrites": [
          "Overwrites ~/.cursor/rules/pstack-models.mdc",
          "Optionally invokes /create-verification-skill or /create-formal-verification-skill if accepted"
        ],
        "platformLimits": [
          "Cursor-specific: relies on Task subagent model detection and ~/.cursor/rules/pstack-models.mdc"
        ],
        "differences": [
          "Configures the per-role model overrides read by other pstack workflow skills such as swarm."
        ],
        "examples": [
          "/setup-pstack configure pstack models with a medium reasoning budget",
          "/setup-pstack switch swarm workers to inherit-parent"
        ],
        "manualOnly": false
      },
      "sharpen": {
        "status": "disabled",
        "summary": "Deepens a task prompt without expanding its scope by naming what a top professional would do, raw primary inputs, concrete methods, and independent proof criteria. Rewrites the prompt to prototype experiment-resolvable choices and leave product preferences to the human.",
        "whenToUse": [
          "Make a task prompt deeper and more rigorous without expanding its scope.",
          "Upgrade a draft request with expert methods, raw source material, and external proof."
        ],
        "howItWorks": [
          "Identifies what a top professional would do that the current prompt omits.",
          "Names the rawest source material, specific methods and tools, and external proof of correctness.",
          "Rewrites the prompt to request those exact standards.",
          "Instructs the agent to prototype testable choices while leaving product or preference choices to the user."
        ],
        "produces": "Four-part depth analysis and a rewritten task prompt",
        "taskGroup": "Planning",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Strengthens a task prompt's rigor, raw sources, and verification criteria, whereas reframe teaches expert domain vocabulary and analogies."
        ],
        "examples": [
          "/sharpen deepen my prompt for benchmarking the CLI startup time",
          "/sharpen rewrite this migration task prompt so the agent uses primary evidence"
        ],
        "manualOnly": true
      },
      "show-me-your-work": {
        "status": "disabled",
        "summary": "Maintains an append-only TSV decision trail recording timestamp, phase, decision, plain-language reason, evidence pointer, and result for long-running work. Audits the log against the active run transcript and runs a cross-vendor model review to produce an Attention section.",
        "whenToUse": [
          "Keep a reviewable decision trail during long-running, multi-phase, or unattended runs.",
          "Give a human reviewer an auditable log of decisions, evidence, and outcomes."
        ],
        "howItWorks": [
          "Appends single-line TSV rows with timestamp, phase, decision, reason, evidence pointer, and result using scripts/log.sh.",
          "Writes start rows when a new run resumes an existing log and never edits or deletes history.",
          "Audits the run's rows against the workspace transcript and appends superseding rows for inaccuracies.",
          "Spawns a cross-vendor reviewer subagent to flag weak evidence or risky choices in an Attention section."
        ],
        "produces": "Append-only decision TSV (decisions.tsv or .audit/<task-slug>.tsv) and a cross-model Attention summary",
        "taskGroup": "Workflow",
        "externalWrites": [
          "Appends rows to decisions.tsv or .audit/<task-slug>.tsv using scripts/log.sh",
          "Optionally commits the TSV log to git when reviewer trust requires a committed trail"
        ],
        "platformLimits": [
          "disable-model-invocation: true",
          "Audits active workspace agent-transcripts/ and spawns a cross-vendor reviewer subagent"
        ],
        "differences": [
          "Tracks verifiable per-decision evidence during autonomous runs, whereas reflect extracts reusable skill improvements after a session.",
          "Creates a durable decision audit trail for reviewers, whereas principle-never-block-on-the-human defines when to act without asking."
        ],
        "examples": [
          "/show-me-your-work log decisions in decisions.tsv during this unattended migration",
          "/show-me-your-work audit the decision trail and run the cross-model review"
        ],
        "manualOnly": true
      },
      "statechart": {
        "status": "disabled",
        "summary": "Runs TLC on a TLA+ specification or checks a Lean 4 theorem and renders Mermaid diagrams plus a plain-English report. Surfaces shortest bug paths for TLA+ models and lemma graphs, proof trees, gaps, and custom axioms for Lean 4 proofs.",
        "whenToUse": [
          "Model-check a TLA+ specification with TLC and draw its state chart and shortest bug paths as Mermaid.",
          "Check a Lean 4 theorem and draw plain-English lemma graphs, proof trees, and gap reports."
        ],
        "howItWorks": [
          "Runs scripts/statechart in TLA+ or Lean 4 mode against the spec or theorem into a clean output directory.",
          "Applies an optional --view module to label states, arrows, phases, and colors in plain English.",
          "Runs TLC or the Lean v4.34.1 toolchain, rerunning after broken TLA+ invariants to check remaining rules.",
          "Writes Mermaid charts, report.md, and checker logs detailing bug paths, proof gaps, or custom axioms."
        ],
        "produces": "Mermaid charts (statechart or lemmas.mmd/proof.mmd), report.md, and TLC output files",
        "taskGroup": "Testing",
        "externalWrites": [
          "Writes output charts and reports into --out DIR or <short-theorem>-proof",
          "Installs TLC and Java via mise on the first TLA+ run (requires network)",
          "Runs lake setup-file in place on Lake packages (creates .lake/ and possibly lake-manifest.json)"
        ],
        "platformLimits": [
          "disable-model-invocation: true",
          "Requires Node 22.18+/23.6+, Bun 1.1.5+, or Deno 2.0+; Lean 4 mode requires Lean v4.34.1"
        ],
        "differences": [
          "Performs formal model checking (TLA+/TLC) and proof visualization (Lean 4), whereas tdd and principle-prove-it-works verify runtime behavior through tests and live execution."
        ],
        "examples": [
          "/statechart check /tmp/toggle.tla with a plain-English view module",
          "/statechart visualize theorem ConflictFree in /tmp/Proof.lean"
        ],
        "manualOnly": true
      },
      "swarm": {
        "status": "disabled",
        "summary": "Fans out N parallel background subagent workers across partitioned slices or competing race arms, validates their outputs, and aggregates results. Returns one consolidated report with a result table, proven issues, gaps, and race selection outcomes.",
        "whenToUse": [
          "Fan out parallel workers for broad coverage, model races, gauntlets, or codebase exploration.",
          "Run independent slices or identical race briefs concurrently and merge the findings."
        ],
        "howItWorks": [
          "Opens a four-phase todolist, defines the done predicate, chooses partition or race shape, and selects the worker model.",
          "Spawns all N background workers in parallel with standalone briefs, exact commit SHAs, and measurement methods.",
          "Drains terminal results, respawns workers once if required SHAs or methods are missing, and applies the selection rule.",
          "Returns one consolidated report with a result table, proven issue one-liners, and any gaps or dropouts."
        ],
        "produces": "Consolidated in-chat swarm report (result table, issue one-liners, gaps/dropouts, and race rule)",
        "taskGroup": "Workflow",
        "externalWrites": [
          "Spawns N parallel cloud or local subagent workers, each restricted to its own writable output path"
        ],
        "platformLimits": [
          "disable-model-invocation: true",
          "Uses Cursor Task subagents (generalPurpose, cloud/local) and reads ~/.cursor/rules/pstack-models.mdc"
        ],
        "differences": [
          "Executes a structured four-phase multi-worker fan-out and aggregation workflow, whereas principle-guard-the-context-window states the general rule to offload bulk work.",
          "Relies on model configuration managed by setup-pstack."
        ],
        "examples": [
          "/swarm partition the 12 adapter tests across 4 workers and report proven failures",
          "/swarm race 3 workers with best-of selection to optimize the scanner hot path"
        ],
        "manualOnly": true
      },
      "tdd": {
        "status": "disabled",
        "summary": "Fixes bugs by writing the smallest focused failing regression test first, confirming it fails for the right reason, implementing the minimal fix, and rerunning it. Falls back to the closest executable regression check when a test would require brittle mocks or heavy harness setup.",
        "whenToUse": [
          "Fix a bug when the user explicitly requests TDD, a failing test, or a regression test.",
          "Fix a bug that has an obvious, cheap local test target."
        ],
        "howItWorks": [
          "Identifies the intended behavior and chooses the narrowest practical test path, skipping new tests when impractical.",
          "Writes a focused failing regression test first and runs it to confirm it fails for the intended reason.",
          "Applies the smallest production fix that satisfies the behavior without weakening existing assertions.",
          "Reruns the test and reports both failing-before and passing-after evidence."
        ],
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
        "manualOnly": true
      },
      "teach": {
        "status": "disabled",
        "summary": "Explains what a subsystem or change is, how it works, and why it was built that way by invoking the how and why skills in parallel. Delivers plain spoken explanations at the user's pace using step-by-step diagrams instead of all-at-once reference dumps.",
        "whenToUse": [
          "Explain a subsystem, change, or concept plainly so a person truly understands it.",
          "Walk through how something works and why it is built that way at the reader's pace."
        ],
        "howItWorks": [
          "Reads the code to get oriented, then runs the how and why skills in parallel.",
          "Starts with a plain definition tied to the user's case in a short opening answer.",
          "Builds up complex flows with incremental Mermaid diagrams or whiteboard images.",
          "Writes in plain spoken English via unslop without quizzes, filler, or framing labels."
        ],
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
        "manualOnly": true
      },
      "technical-writing": {
        "status": "disabled",
        "summary": "Applies a layered documentation standard combining Diataxis modes, Google developer style, STE sentence rules, Global English syntax, and unslop. Guides writing and reviewing docs, RFCs, READMEs, PR descriptions, and commit messages.",
        "whenToUse": [
          "Write or review docs, RFCs, READMEs, PR descriptions, or commit messages.",
          "Apply Diataxis structure, Google developer style, STE instruction rules, and Global English."
        ],
        "howItWorks": [
          "Picks one Diataxis mode (Tutorial, How-to, Reference, or Explanation) without mixing modes.",
          "Writes active-voice sentences with one instruction or thought per sentence and unambiguous references.",
          "Applies the unslop skill to remove AI vocabulary, filler, and hedging.",
          "Uses real symbol names, paths, and tab-indented snippets while keeping PR descriptions brief and link-driven."
        ],
        "produces": "Clear, single-mode technical documentation, RFCs, READMEs, or PR descriptions",
        "taskGroup": "Documentation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Covers full document architecture (Diataxis) and procedural clarity, whereas unslop only strips AI writing tells and runs as one sub-layer inside technical-writing."
        ],
        "examples": [
          "/technical-writing revise README.md into clean how-to and reference sections",
          "/technical-writing tighten this PR description so a reviewer can scan it in under a minute"
        ],
        "manualOnly": true
      },
      "typescript-best-practices": {
        "status": "disabled",
        "summary": "Enforces TypeScript-specific typing, validation, and testing rules for .ts and .tsx files, building on principle-type-system-discipline. Requires discriminated unions, branded primitives, schema-inferred boundary parsing, exhaustive switches, avoids as casts, and prefers real tests and structured logging.",
        "whenToUse": [
          "Read, edit, or refactor any .ts or .tsx file.",
          "Enforce strict TypeScript type safety, boundary validation, and realistic testing."
        ],
        "howItWorks": [
          "Applies type-system-discipline using discriminated unions, branded primitives, and constructive types.",
          "Replaces any and unsafe as casts with unknown, runtime schemas, verifying type guards, and satisfies.",
          "Parses external data at boundaries, derives types from schemas, and checks exhaustiveness with never.",
          "Uses object arguments on non-hot paths, real test primitives over excessive mocks, and structured telemetry."
        ],
        "produces": null,
        "taskGroup": "Implementation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true",
          "Scoped to paths: [\"**/*.ts\", \"**/*.tsx\"]"
        ],
        "differences": [
          "Provides concrete TypeScript idioms (satisfies, z.infer, never exhaustiveness), whereas principle-type-system-discipline states the underlying language-agnostic rules."
        ],
        "examples": [
          "/typescript-best-practices review packages/core/src/manifest.ts for unsafe casts",
          "/typescript-best-practices replace manual type guards with schema-derived types"
        ],
        "manualOnly": true
      },
      "unslop": {
        "status": "disabled",
        "summary": "Scans prose for numbered AI writing tells and rewrites text into concrete, active-voice sentences while preserving meaning and tone. Removes filler, AI vocabulary, em dashes, abstract metaphor nouns, decorative emojis, and chatbot openers.",
        "whenToUse": [
          "Edit any draft writing to cut AI patterns, filler, and clichés.",
          "Tighten technical prose, logs, or explanations while keeping the original meaning and tone."
        ],
        "howItWorks": [
          "Scans the text against numbered slop rules covering AI vocabulary, filler, hedging, and formatting tells.",
          "Rewrites passive voice, vague attributions, em dashes, and abstract metaphors into concrete active sentences.",
          "Enforces one idea per sentence, plain verbs, consistent naming, and zero chatbot openers or closers."
        ],
        "produces": "Rewritten prose stripped of AI writing patterns",
        "taskGroup": "Documentation",
        "externalWrites": [
          "none"
        ],
        "platformLimits": [
          "disable-model-invocation: true"
        ],
        "differences": [
          "Focuses strictly on removing AI style tells from any text, whereas technical-writing governs full documentation structure, Diataxis modes, and procedural syntax."
        ],
        "examples": [
          "/unslop edit docs/specs/sync.md to cut AI phrasing and filler",
          "/unslop clean up this release announcement before publishing"
        ],
        "manualOnly": true
      },
      "why": {
        "status": "disabled",
        "summary": "Explains design rationale, regressions, postmortems, and thresholds by reading commit history, PR discussions, and secondary records rather than guessing from code. Cites authors directly, marks inferences explicitly, and states what the record does not answer.",
        "whenToUse": [
          "Investigate why a system works a certain way or why a past design choice was made.",
          "Research regressions, postmortems, tradeoffs, or data-backed thresholds from project history."
        ],
        "howItWorks": [
          "Reads commits, pull request discussions, and related historical records instead of guessing from code alone.",
          "Traces both the introducing change and each later modification to the target area.",
          "Cites what authors wrote, marks inferences explicitly, and states what the record does not answer."
        ],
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
        "manualOnly": true
      }
    }
  }
};
