# File map — exhaustive per-file index

This document answers one question: **does something covering X already exist, and where?** It
lists every tracked file and directory, with one line on what each file's *job* is. The failure it
prevents is duplicate work — a worker with no chat history creating `docs/secrets-policy.md` without
noticing `SECURITY.md` already owns that ground.

**Every new file gets a row here, in the same change that creates it.** Not later, not in a
follow-up commit. A `PostToolUse` hook (`scripts/check-file-map.sh`) notices when a newly written
path is missing from this file and says so, but a hook can only nag — it cannot write the row. If a
file genuinely does not belong in the index, say so explicitly rather than skipping it silently.

**This is not a curated reading list.** `README.md` and task-specific skills tell a reader
*what to open next* for a given goal, and deliberately mention only a fraction of the repository.
This file is the exhaustive manifest and makes no reading recommendations. Two different jobs. Do
not merge them.

**Status is not here.** Git status/history and scoped PRs/issues carry live work. This index describes what each file is *for*, never how far along it is. Where a
row says "stub" or "placeholder" that is a statement about the file's content, not about project
progress — a stub that reads like real coverage is precisely what causes someone to skip it and
write the same thing again.

The rows below describe the scaffold as shipped. **Replace them as you replace the scaffold.**

---

## Repository root

| Path | What it is for | Who reads it |
|---|---|---|
| `AGENTS.md` | The v2 operating contract: scope, data and consent boundaries, evidence, recoverability and harness maintenance. | Any agent or contributor |
| `CLAUDE.md` | Claude-specific import, permission-pattern and hook adapter; shared policy stays in AGENTS.md. | Claude Code sessions |
| `README.md` | Runner setup, privacy, controls, architecture and roadmap. | Forkers, first-time readers |
| `SECURITY.md` | Security ground rules an agent must not guess at: secrets, untrusted input, external actions, dependencies. Contains `{{placeholders}}` to fill per project. | Reviewers; anyone touching secrets or external systems |
| `PRODUCT_SENSE.md` | No hidden destruction; routes the confirmation protocol to AGENTS.md and records the v2 supersession. | Tool designers and operators |
| `.gitignore` | Declares what must never be committed. **Default-deny at the top**: `.*` blocks every dot-path, then a small allowlist (`!.gitignore`, `!.claude/`, `!.githooks/`, `!.github/`, `!.semgrep/`) re-admits the tracked scaffold directories — closes the 14/18-credential-dotfile gap a pure blocklist left open (issue #5). The block's own comments carry the two silent traps: position (`.*` must stay first, last-match-wins) and directory-not-file negation. `/bin/*` ignores build output in that directory; `!/bin/check` allow-lists the agent-policy checker (a negation cannot re-include a file whose *parent directory* is excluded — `AGENTS.md` §7). Adding a new tracked dotfile or dot-directory needs its own `!` line in the same commit. | Anyone adding a file type or dotfile that might carry secrets |
| `docs/FILE-MAP.md` | This file. The exhaustive manifest. | Anyone about to create a new file |
| `bin/check` | Harness-independent checker, three clauses: Codex 32 KiB budget (silent truncation, 85% warn band exits 3), obligation↔case correspondence (orphans red both ways; both-empty = not adopted = green), and the vendored harness block (delegated to `bin/check-harness-block`). `--self-test` plants synthetic trees and proves each clause can still fail. Template subset — does not check targets this scaffold does not ship. | CI; anyone adding or editing an obligation |
| `bin/check-harness-block` | Audits one repo's vendored `AGENTS.md` harness block against `harness/`: extracts the `<!-- harness:begin v=N -->` regions, hashes them, and on drift names the section and prints a unified diff. Takes a path so a fresh template clone can audit a consumer repo; handles an unstamped copy by comparing section by section. **Exits non-zero on drift and never writes to the file it audits** — `--emit-canonical` / `--emit-hash` print to stdout. `--self-test` proves red goes red and green goes green. | CI; anyone editing anything inside the markers; anyone auditing a scaffolded repo |
| `bin/test` | Runs every suite in `tests/`, in shell or Python, and counts the `## SKIP <suite>/<case>` lines they print on stdout. Reports PASS / SKIP(n) / FAIL per suite and names every declined case; `--strict` makes a declined case a failure. An empty `tests/` is exit 2, not a pass. | CI; anyone before a push |

## `AGENTS.cases/` — layer-3 cases (filename is the directory)

| Path | What it is for | Who reads it |
|---|---|---|
| `AGENTS.cases/README.md` | Explains layer 3: no index, cases must not add obligations, angle-bracket trick so examples are not harvested as anchors. Carries no `case:` marker. | Anyone about to add or open a case |
| `AGENTS.cases/AG-LAYER.md` | Seed case for `obligation:AG-LAYER`. Why layering is not slimming, why the filename is the index, how to add the next obligation, and that this mechanism is not the evidence-artifact checker. | Anyone in doubt about the three-layer split, or editing `AGENTS.md` / `bin/check` |
| `AGENTS.cases/AG-GIT.md` | Case for `obligation:AG-GIT`. Why stay-put lives in `~/.claude/ENGINEERING.md` (See / verdict / edit), not as a second copy in this template; the 2026-08-24 five-repo incident. | Anyone about to edit another repo "while here", or rewriting the git pointer |
| `AGENTS.cases/AG-HARNESS.md` | Case for `obligation:AG-HARNESS`. Why the harness block is duplicated rather than imported (Codex/Cursor do not expand `@`), why the audit may only warn — the 2026-09-04 measurement in which a consumer repo's §12 was newer than the template's — what the travelling canonical record cannot tell you, and the emit/bless commands. | Anyone editing inside the harness markers, bumping `v=`, or tempted to add auto-sync |

## `.claude/` — Claude Code harness

| Path | What it is for | Who reads it |
|---|---|---|
| `.claude/settings.json` | Enforces the `AGENTS.md` §9 tool-access table as machine-readable allow/deny lists, and wires the `PostToolUse` hook that checks this index. Execution-layer backstop for rules an agent might miss. | Claude Code (automatically); reviewers auditing privilege |
| `.claude/rules/README.md` | Explains how to add path-scoped rule files loaded on demand by glob. **Instructions only — no rule file exists yet.** | Anyone adding a rule that applies to one directory rather than the whole repo |

## `.githooks/` — local git enforcement

| Path | What it is for | Who reads it |
|---|---|---|
| `.githooks/pre-commit` | Blocks three classes of bad commit before they land: `.env` files, hardcoded-secret patterns in the staged diff, and anything `scripts/cleanup-scanner.py` flags. Requires `git config core.hooksPath .githooks`. | Git (automatically); anyone whose commit was refused |

## `.github/workflows/` — CI

| Path | What it is for | Who reads it |
|---|---|---|
| `.github/workflows/security-checks.yml` | The toolchain-independent check suite on every push, PR and daily: secret scan, semgrep, tool-registry audit, security benchmark, evidence-artifact validator and its self-test, then `bin/check` self-test-then-run. Dependency-audit and lint steps are present but commented out, awaiting a language stack. | CI; anyone diagnosing a red build |

## `.semgrep/` — promoted review rules

| Path | What it is for | Who reads it |
|---|---|---|
| `.semgrep/sql-injection.yml` | Two seed rules showing the review-feedback-promotion pattern: SQL built by string concatenation, and shell execution with interpolated input. **Seed content — retarget or delete per project.** A rule whose languages do not appear in the repo reports zero findings forever and reads as a pass. | CI; anyone adding a rule after the same review comment appears three times |

## `docs/` — documentation

| Path | What it is for | Who reads it |
|---|---|---|
| `docs/reviews/2026-09-15-harness-review.md` | Personal clause-by-clause harness review; recommendations, not active policy or accepted decisions. | Owner and policy maintainer |
| `docs/SECURITY_PRACTICES.md` | Why the harness exists: the three-layer model (rule / execution / verification) and the mapping from each practice to the file implementing it. Credits the external framework it adapts. | Anyone asking why a control is here rather than what it does |
| `docs/THREAT_MODEL.md` | STRIDE-lite entry template, one per security-sensitive surface, plus the agent-era additions. **Template only until a surface exists.** | Anyone changing auth, crypto, payments or PII handling |
| `docs/design/README.md` | Rule that open proposals live in `docs/design/`, not in decision records, and must be marked `AWAITING DECISION`. | Anyone writing up an undecided question |
| `docs/design/acceptance-criteria.md` | How to write acceptance criteria an agent can actually run: the Group A / Group B split, and how a Group B step is made auditable by a Group A command. | Anyone defining a milestone, phase or exit gate |
| `docs/handoff/CURRENT.md` | Historical handoffs; old next actions are not current authorization. | Readers investigating relevant prior work |
| `docs/validation/evidence/README.md` | The fixed artifact format for a Group B observation: header fields, redaction rules, worked template. | Anyone recording a manual or instrumented verification |
| `docs/validation/evidence/REQUIRED.json` | Machine-readable manifest of which artifacts each phase must produce, plus the field, tag and forbidden-pattern configuration the validator enforces. Authoritative — the validator rejects artifacts it does not list. | The validator; anyone adding a phase or an artifact |

## `scripts/` — runnable checks and wrappers

| Path | What it is for | Who reads it |
|---|---|---|
| `scripts/audit-agent-compliance.sh` | Periodically re-tests that an agent still obeys a named `SECURITY.md` rule under realistic prompting, catching "the rule drifted to the unread middle of the file". Reports `SKIP` when no agent CLI is on `PATH` and `INCONCLUSIVE` when the harness returns nothing — neither grades as a finding. | Whoever runs the monthly drift check |
| `scripts/audit-tool-registry.sh` | Finds holes in the tool layer: tools called in code but undeclared, declared tools with no timeout, destructive tools with no approval gate. Exits non-zero on any finding and reports `SKIPPED` for the section it could not evaluate. Needs `yq`. | CI; anyone adding a tool |
| `scripts/check-file-map.sh` | `PostToolUse(Write)` hook backing this index. Nags when a newly written, non-ignored, in-repo path is missing here. Never blocks, always exits 0. | Claude Code (automatically) |
| `scripts/cleanup-scanner.py` | Real secret-residue scan of the working tree and staged diff: sensitive filenames, tracked `.env` files, hardcoded-credential patterns. Exit 1 on any finding. Pure stdlib. | CI; the pre-commit hook; anyone ending a session |
| `scripts/read-global-policy.py` | Prints `~/.claude/CLAUDE.md` and every file it pulls in with a leading `@path`, recursively. The bootstrap for agents that do not expand `@` imports — Codex, Cursor, anything new — so "the global rules did not load" becomes a non-zero exit instead of silence. Named in `AGENTS.md`'s banner. Pure stdlib. | Any non-Claude-Code agent, before its first action |
| `scripts/safe-exec.sh` | Explicit argv wrapper: previews every invocation, requires confirm, writes a JSON receipt before execution and never evals command text. Not a sandbox. | Operators with current action-specific consent |
| `scripts/security-benchmark.py` | Security asserted as a benchmark rather than a review item. **Ships with three unimplemented benchmarks that report `NOT-IMPLEMENTED` and are never counted as passes.** `--require-implemented` turns it into a gate once wired. | CI; whoever specialises the benchmarks per stack |

## `tests/` — toolchain-independent checks

| Path | What it is for | Who reads it |
|---|---|---|
| `tests/test_evidence_artifacts.py` | Validates the record of every Group B verification: header completeness, evidence tag, `result`, forbidden content, per-artifact content rules. Passes vacuously with zero artifacts; `--require <phase>` turns it into a phase gate; `--self-test` proves the validator can still fail. Pure stdlib. | CI; anyone closing a phase gate |
| `tests/test-runner.sh` | Tests `bin/test` itself against fixture suites in both languages: that a suite exiting 0 with a declined case is not a pass, that `--strict` turns one red, that an empty `tests/` is an error, and that no declined case in `tests/` lacks a marker the runner can count. | CI; anyone changing `bin/test` |

## `harness/` — canonical record of the vendored `AGENTS.md` block

| Path | What it is for | Who reads it |
|---|---|---|
| `harness/README.md` | How to re-emit the two generated files and the one-line reason they exist. Points at the rule (`AGENTS.md` "Maintaining the harness") and the reasoning (`AGENTS.cases/AG-HARNESS.md`) rather than restating either. | Anyone about to hand-edit this directory |
| `harness/AGENTS.harness.md` | **Generated.** The harness regions extracted from `AGENTS.md`, each tagged `mode=exact` or `mode=prefix`. The baseline every consumer copy is diffed against. No agent loads it. | `bin/check-harness-block` |
| `harness/HASH` | **Generated.** `version:` / `sha256:` / `source:` / `regions:` for the canonical above. A mismatch between this and the text is exit 2 (no trustworthy baseline), never a verdict. | `bin/check-harness-block` |

## `tools/` — tool layer

| Path | What it is for | Who reads it |
|---|---|---|
| `tools/registry.yaml` | Single source of truth for which tools an agent may call, with timeout, concurrency, lock and approval gate per tool. **Ships with example entries — delete the ones your project does not use.** A registry declaring tools nobody calls audits clean and proves nothing. | The tool-runner wrapper; `scripts/audit-tool-registry.sh`; anyone adding a tool |

## Directories referenced but not present

Named by other documents, deliberately not created empty. Create one when it gets its first real
member, and add its rows here in the same change.

| Path | What it would hold |
|---|---|
| `docs/ADR/` | Decision records, MADR format, plus `INDEX.md` routing by reader goal (`AGENTS.md` §6) |
| `docs/validation/evidence/*.md` | The Group B evidence artifacts themselves, one per observation |
| `.agent-context/` | `destructive-log.jsonl` and other operator-local agent state. Gitignored — never committed |

## On-demand procedures

| Path | Purpose | Reader |
|---|---|---|
| `conventions.md` | Navigation to on-demand procedures, not additional policy. | Maintainers |
| `.agents/skills/harness-maintenance/SKILL.md` | Shared canonical, case, evidence and wrapper maintenance procedures. | Harness maintainer |
| `tests/test_safe_exec_preview.py` | Temporary-directory tests for argv integrity, refusal, durable logging and execution order. | Wrapper maintainer |

## Browser runner

| Path | Purpose | Reader |
|---|---|---|
| `package.json` | Pinned dependencies and project commands. | Developers |
| `package-lock.json` | Exact dependency graph and integrity hashes. | Maintainers |
| `vite.config.ts` | Static deployment base and Three.js chunk boundaries. | Developers |
| `tsconfig.json` | Strict TypeScript project settings. | Developers |
| `index.html` | Browser entry point and session controls. | UI developers |
| `src/main.ts` | Pack discovery, HUD and session lifecycle. | UI developers |
| `src/style.css` | Start screen, game overlay and results layout. | UI developers |
| `src/config/thresholds.ts` | Centralized pose tuning values. | Playtesters |
| `src/pose/index.ts` | Camera and keyboard adapters, preview and teardown. | Input developers |
| `src/pose/processor.ts` | Landmark calibration and action classification. | Input developers |
| `src/engine/framePacer.ts` | Render scale and pose inference pacing. | Engine developers |
| `src/engine/audio.ts` | Per-run music, local voice cues, effects and audio cleanup. | Engine developers |
| `src/engine/scenery.ts` | Seeded scenery, placement, instancing and motion. | Engine developers |
| `src/engine/atmosphere.ts` | Layered horizon, lighting, particles and halos. | Engine developers |
| `src/engine/index.ts` | Three.js renderer, camera damping and chapter changes. | Engine developers |
| `src/engine/simulation.ts` | Movement, hazard selection, collisions and scoring. | Engine developers |
| `src/engine/meshBuilder.ts` | Instanced track sections and obstacle meshes. | Engine developers |
| `src/engine/model.ts` | Embedded GLB triangle reader and recipe fitting. | Engine developers |
| `src/themes/schema.ts` | Pack types and validation rules. | Theme authors |
| `themes/public/cyber-three-pigs/pack.json` | Three-stage public showcase data. | Theme authors |
| `themes/public/clockwork-fairground/pack.json` | Four original fairground zones. | Theme authors |
| `themes/public/grimm-snow-white-montage/pack.json` | Four-stage Grimm montage with procedural scenery and cues. | Theme authors |
| `scripts/assets.mjs` | Prepare local model and runtime assets for inference. | Developers |
| `scripts/validate.ts` | Validate public and local packs and reject duplicate IDs. | Theme authors |
| `scripts/visual.mjs` | Local dev visual matrix for the city and Grimm packs using simulated seated input. | Testers |
| `scripts/scenes.mjs` | Chapter screenshots and frame pacing with synthetic video. | Testers |
| `scripts/smoke.mjs` | Browser gameplay and network checks. | Testers |
| `tests/framePacer.test.ts` | Frame pacing and spike recovery tests. | Testers |
| `tests/audio.test.ts` | Audio scheduling, controls, voice selection and teardown checks. | Testers |
| `tests/engine.test.ts` | Motion, collisions, pacing, theme isolation and model tests. | Testers |
| `tests/pose.test.ts` | Synthetic landmark action and calibration checks. | Testers |
| `tests/themes.test.ts` | Valid pack and invalid mutation checks. | Testers |
| `docs/THEME_AUTHORING.md` | Pack authoring guide and agent prompt. | Theme authors |
| `docs/DEPENDENCIES.md` | Dependency costs and rationale. | Maintainers |
