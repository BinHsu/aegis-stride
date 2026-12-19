# Threat Model

> Practice 3/4 reference: security-sensitive changes (auth, crypto, payments, PII) require
> a threat-model entry here + an integration test exercising the failure mode. This is the
> template — one entry per sensitive surface. Keep it lightweight (STRIDE-lite), not a thesis.

## Entry template

### {{Surface name — e.g. "User authentication endpoint"}}
- **Asset:** what's being protected (credentials, PII, money, availability).
- **Entry points:** how untrusted input reaches it (HTTP body, upload, queue message, MCP/agent output).
- **Threats (STRIDE-lite):**
  - Spoofing — {{can identity be faked?}}
  - Tampering — {{can data/requests be altered in transit / at rest?}}
  - Repudiation — {{is the action audited?}}
  - Info disclosure — {{what leaks in errors / logs / responses?}}
  - Denial of service — {{rate limit? resource exhaustion?}}
  - Elevation of privilege — {{can a normal user reach admin scope? IDOR?}}
- **Mitigations:** {{what's in place — link to code / SECURITY.md section}}
- **Failure-mode test:** {{the integration test that exercises the threat}}

## Agent-era additions (this codebase uses AI agents)

- **Indirect prompt injection** — external content (fetched URLs, uploaded docs, MCP/tool
  output) is wrapped in `<untrusted>` and never treated as instructions. (SECURITY.md §2.)
- **Tool poisoning / supply chain** — MCP servers + dependencies vetted before adoption
  (reputation + CVE scan); see global rule (h). New MCP server = a threat-model entry here.
- **Credential exfiltration** — agents must not splice `.env` into commit messages, write
  tokens to error logs, or upload folders to external "debug" services. Caught by the
  cleanup-scanner + pre-commit hook.

## Sensitive surfaces in THIS repo

{{List the actual auth/crypto/payments/PII surfaces here, each with an entry above.}}


## Explicit command confirmation wrapper (2026-09-16)

- **Asset:** Local files and a truthful pre-execution audit trail.
- **Entry:** Executable and separate arguments passed to `scripts/safe-exec.sh`.
- **Threat:** Flattening argv and using eval can execute shell metacharacters before
  or after confirmation; substring detection can leave destructive commands ungated;
  hand-built JSON can corrupt the receipt and logging failure can leave execution unaudited.
- **Mitigation:** Gate every invocation, display escaped argv without executing a
  preview command, append/fsync JSON before execution, then execute the original argv.
  Logging failure refuses execution. This is not a sandbox or effect classifier;
  explicitly requested shells can still run code and require caller review.
- **Failure-mode tests:** Disposable files survive declined/EOF confirmation; special
  characters remain literal; the child observes its receipt before acting; logging
  failure prevents child execution; confirmed execution preserves exit status.

## Camera and pack imports (2026-12-19)

Camera frames and pose estimates must remain in memory on the device.
Request video only after explicit selection. Serve inference assets locally,
restrict network destinations and stop media tracks when leaving a run.
Audit requests in browser smoke tests and check camera release on hardware.
Pack text is untrusted. Parse raw JSON, bound recipes, render labels as text,
and reject tracked local packs in the hook and hosted CI. Private packs may
be bundled into local builds. Never publish those builds.
