# NeuroRepair Development Validation

## Automated Testing

| Test Suite | Passed |
|---|---:|
| Core AI Engine | 340 |
| Backend Integration | 52 |
| Frontend Services | 11 |
| Total | 403 |

Frontend type checking and production build passed.

## Real AI Verification

Local model: qwen2.5:7b-instruct-q4_K_M

Cloud model: openai/gpt-oss-120b through Groq

Verified functionality:

- Local AI conversation memory
- Local response streaming
- Repository intelligence
- Evidence-based bug localization
- Constrained patch generation
- Docker execution verification
- Cloud response streaming
- Explicit cloud consent validation
- Agent API response

Cloud streaming smoke test received 80 response chunks.

## Execution-Verified Repair

Demo: Python division-by-zero bug.

Baseline:
- Tests executed: 5
- Errors: 1
- Passed: 4

Patched:
- Tests executed: 5
- Errors: 0
- Passed: 5

The same test suite was used before and after patching.
The original source was not automatically modified.

## Dependency Audit

Initially reported vulnerabilities:
- Moderate: 1
- High: 1

After compatible dependency remediation:
- npm audit reported 0 vulnerabilities.

Monaco Editor changed from 0.58.0 to 0.53.0.
The affected browser editor requires acceptance testing.

Python dependency compatibility check passed.

## Remaining Acceptance Checks

- Browser code editor verification
- Human approval and rejection workflow
- Patch and review report downloads
- Fresh installation on the second laptop
- Independent agent tool execution evidence

## Scope

These results establish successful tests in the development
environment. They do not guarantee correctness for all repositories
or establish complete security or production readiness.

## Final Consolidated Validation

- Core AI engine: 361 tests passed.
- Backend: 59 tests passed.
- Frontend: 15 tests passed.
- Repository import: 7 tests passed.
- Total: 442 automated tests passed.
- TypeScript and production build passed.
- npm audit reported zero vulnerabilities.
- Local Qwen and Docker repair verification passed.
- Imported repositories remain analysis-only.
- Patches are not automatically applied.
- Live cloud inference was not repeated in the final acceptance test.


## Bounded Patch Response Recovery

- Maximum two model attempts per patch proposal.
- Only malformed structured responses qualify for correction.
- Existing syntax, source scope and size validation remain active.
- Nine additional regression tests passed.
- Total automated tests: 451, including 370 core AI engine tests.

### Local Qwen Pilot Evaluation

| Scenario | Input tokens | Output tokens | Wall time (s) | Static result |
|---|---:|---:|---:|---|
| Calculator | 172 | 19 | 14.59 | Proposed |
| Inventory | 179 | 20 | 0.67 | Proposed |
| Negative stock | 174 | 23 | 1.91 | Proposed |
| Discount | 187 | 20 | 0.67 | Proposed |
| Controlled format recovery | 230 | 19 | 0.69 | Proposed |

All four natural responses passed static patch validation.
One intentionally malformed response was followed by a
successful real Qwen correction attempt.

All original source files remained unchanged.

The controlled injection is not a naturally occurring
model failure. These five evaluations do not establish
statistical accuracy, latency improvement or semantic
correctness through execution.


## Repository Chat Integration Validation

- Core AI engine: 370 tests.
- Backend: 59 tests.
- Frontend: 24 tests.
- Repository import: 7 tests.
- Total: 460 automated tests.

Manual browser validation:

- Complete inventory file analysis covered all three functions.
- Specific average_sales analysis cited lines 9-10.
- Missing payment.py question returned insufficient evidence.
- General binary search question in repository mode abstained.
- Switching to general local chat returned a valid binary search answer.

Repository mode uses only the configured local repository API.
Repository turns are excluded from general chat history.
Cloud consent remains required for external AI requests.

Limitations: repository questions are independent, imported
repositories remain analysis-only, and irrelevant retrieved
evidence may still consume context budget.

## Multi-Project Registry and Repository Chat Validation

| Suite | Passed |
|---|---:|
| AI Engine | 397 |
| Backend | 64 |
| Frontend | 31 |
| Repository Import | 7 |
| Total | 499 |

Additional verified results:

- TypeScript type checking passed.
- Production build passed.
- Browser folder import passed.
- Imported source SHA-256 fingerprints matched.
- Untrusted origin and unauthorized API requests were rejected.
- Two projects with identical filenames and function names
  produced different source-grounded AST analysis results.
- Unknown repository IDs were rejected without fallback.
- Browser Repository Chat was demonstrated on Addition_Project.
- Repository selection and regeneration retain project identifiers
  in implementation; full browser regeneration verification is pending.
- Imported repositories remain analysis-only.
- Existing cloud inference was not repeated in this checkpoint.

Known limitations remain: session-only project storage,
preview-only general chat attachments, incomplete ZIP import,
and no imported-repository execution verification.

## Python Attachment and Context Coverage Validation

| Suite | Passed |
|---|---:|
| AI Engine | 400 |
| Backend | 64 |
| Frontend | 37 |
| Repository Import | 7 |
| Total | 508 |

Live validation:

- Browser Python attachment import passed.
- Complete 931-byte source and SHA-256 integrity verified.
- Targeted Qwen analysis correctly identified division by zero.
- Complete-file static review covered both test functions.
- Test fixture function coverage improved from 1/2 to 2/2.
- No LLM inference required for the successful static review.
- Existing context budgets preserved.
- Original source unchanged.

These results apply to the tested fixture, not arbitrary repositories.


## ZIP Import Validation

- AI engine: 414 tests passed.
- Backend: 64 tests passed.
- Frontend: 45 tests passed.
- Local repository import: 7 tests passed.
- Total: 530 automated tests passed.
- ZIP source SHA256 integrity verified.
- Path traversal rejection verified through the local API.
- Rejected archives do not register projects.
- Untrusted origin requests are blocked.
- Browser ZIP import and static inventory analysis verified.
- Targeted pricing analysis returned insufficient evidence.
- Imported repositories remain analysis-only.


## Imported Project Repair Validation

- Total automated tests: 551 passed.
- AI engine: 422.
- Backend: 70.
- Frontend: 52.
- Repository import: 7.
- TypeScript and production build passed.
- Registered source fingerprints match original ZIP bytes.
- Unknown project and unauthorized action rejection passed.
- Real Qwen localized src/pricing.py:discount.
- Correct percentage-discount patch proposed.
- Static syntax validation passed.
- Imported project execution verification remains pending.


## Hardened Execution Validation

- AI engine: 434 tests passed.
- Backend: 70 tests passed.
- Frontend: 52 tests passed.
- Local import: 7 tests passed.
- Total: 563 automated tests passed.
- Twelve execution evidence regression tests passed.
- Real Docker test identity consistency passed.
- Real Docker excessive output rejection passed.
- Trusted Qwen repair baseline: five tests, one error.
- Patched trusted repository: five tests, zero errors.
- Baseline and patched test identity hashes matched.
- Static patch validation and execution verification passed.
- Patch not automatically applied.
- Imported projects remain analysis and static repair only.
- No security guarantees against malicious test fabrication.


## Independent Behavioral Verification Results

- AI engine: 461 tests passed.
- Backend: 72 tests passed.
- Frontend: 62 tests passed.
- Local import: 7 tests passed.
- Total: 602 automated tests passed.
- Project and proposal isolation verified.
- Cross-project proposal reuse rejected.
- Stale source fingerprints rejected.
- Expired proposals rejected.
- Invalid numeric inputs rejected.
- Arbitrary client replacement code rejected.
- Real local Qwen generated a percentage-discount patch.
- Original function passed 1 of 4 supplied cases.
- Patched function passed 4 of 4 supplied cases.
- Restricted behavioral checks passed.
- Imported source execution was not performed.
- No automatic patch approval or application.
- LLM diagnosis consistency remains an improvement area.

## Persistent Project Registry Checkpoint

Validation results:

- AI engine: 482 tests passed.
- Backend: 75 tests passed.
- Frontend: 67 tests passed.
- Local repository import: 7 tests passed.
- Total: 631 automated tests passed.
- TypeScript static checking: passed.
- Production build: passed.

Live validation:

- Actual server restart restored the imported project.
- Original repository identifier was preserved.
- Source SHA-256 fingerprint was preserved.
- Restored repository analysis returned both expected functions.
- Unknown repository requests did not fall back.
- Storage directory permission 0700 was verified.
- Persistent record permission 0600 was verified.
- Internal storage API authentication was verified.
- Untrusted origin was rejected.
- Imported source execution remained disabled.

Manual browser confirmation interaction, power-loss recovery,
project rename and project deletion remain pending.

## Project Lifecycle Management Checkpoint

Automated validation:

- AI engine: 501 tests passed.
- Backend: 80 tests passed.
- Frontend: 74 tests passed.
- Local repository import: 7 tests passed.
- Total: 662 automated tests passed.
- TypeScript checking: passed.
- Production build: passed.

Live verification:

- Project rename persisted after server restart.
- Repository identity and source fingerprints were preserved.
- Mismatched deletion confirmation was rejected.
- Unauthorized deletion was rejected.
- Untrusted origin was rejected.
- Direct project deletion returned HTTP 200.
- Persistent record removal was verified.
- Deleted project access returned HTTP 404.
- Previously deleted project did not restore after restart.
- Original test ZIP and its Python source were unchanged.

The browser deletion confirmation was replaced with an inline
confirmation panel. Compilation and service-level regression
tests passed. Final registry absence was verified, but separate
browser request traces are not recorded.

Imported source execution remains disabled.

## Message-specific Repository Repair Validation

Automated coverage:

- Original project and question preservation.
- Isolation from subsequent questions targeting other projects.
- Cross-project message rejection.
- General and cloud response exclusion.
- Failed or uncited response exclusion.
- Missing and ambiguous message linkage rejection.
- Legacy metadata rejection.
- Invalid repository identifier rejection.
- Validated citation metadata propagation.

Live browser acceptance:

- Inventory_Project and Calculator_Project each contained shared.py.
- Repository analysis identified their distinct functions.
- Message-specific repair opened the corresponding project workspace.
- Inventory behavioral regression:

  Arguments     Expected    Original    Patched
  200,20        160         180         160
  500,10        450         490         450
  250,100       0           150         0
  800,0         800         800         800

Three baseline cases failed.
All four candidate cases passed.

Static patch validation passed.
No original source was modified.
No imported Python code was executed.

Known limitations:

- Duplicate project display names can cause user confusion.
- LLM explanations can contain arithmetic or reasoning mistakes.
- Restricted behavioral checks are not execution verification.

## Project Identity and Duplicate Import Validation

Automated identity coverage:

- Deterministic ordering of source manifests.
- Exact duplicate rejection.
- Different source and path differentiation.
- Same-source distinct-name identity preservation.
- Concurrent duplicate registration protection.
- Full-capacity duplicate detection.
- Persistent restart fingerprint recovery.
- Rename and deletion identity behavior.
- Legacy duplicate storage compatibility.

API and frontend coverage:

- Structured duplicate-project conflicts.
- ZIP and folder identity equivalence.
- Unauthorized duplicate discovery rejection.
- Capacity errors distinguished from duplicates.
- Invalid and ambiguous duplicate metadata rejection.
- Exact repository ID preservation.
- Same-name project label differentiation.

Live acceptance:

- Addition and multiplication projects used identical display
  names and filenames.
- Both original source fingerprints were preserved.
- Duplicate requests returned existing repository identifiers.
- Registry inventory remained unchanged after duplicate requests.
- Repository analysis remained isolated.
- Distinct identifiers were visible on the repository page.

No arbitrary Python execution or automatic source modification
was performed.


## Neuro-Symbolic Reasoning Validation

Automated regression totals:

- AI engine: 562 tests.
- Backend: 85 tests.
- Frontend: 113 tests.
- Repository import: 7 tests.
- Total: 767 tests.

Live acceptance:

- Numeric Qwen contradiction detected: claimed 450,
  actual original function result 490.
- Browser contradiction warning displayed.
- Four direct numeric questions answered correctly.
- No model inference for the four direct numeric questions.
- Mean observed local API latency: 40.075 ms.
- Previous long-query HTTP 413 request accepted after
  bounded retrieval compaction.
- Original source SHA256 remained unchanged.

Limitations:

The long query returned insufficient evidence with an
unresolved numeric placeholder. HTTP acceptance must not be
interpreted as successful semantic reasoning.

Results are limited to the synthetic demonstration cases.
General accuracy, performance, model comparisons and
ablation studies remain future evaluation work.

## Adaptive Neuro-Symbolic Repair Checkpoint

### Regression results

| Suite | Passed |
|---|---:|
| AI engine | 676 |
| Backend | 94 |
| Frontend | 148 |
| Repository import | 7 |
| Total | 925 |

TypeScript verification and the production build passed.

### Dedicated validation

- Requirement extraction and human review binding.
- Independently reproduced behavioral failure feedback.
- Strict JSON response validation.
- Bounded neural refinement.
- Duplicate candidate rejection.
- Symbolic output-bound synthesis.
- Ambiguous requirement abstention.
- Combined neural and symbolic request budgets.
- Candidate origin tracking.
- Project and proposal identity preservation.

### Controlled live validation

The initial numeric discount candidate passed two of four
reviewed requirements. Local Qwen repeated that candidate.

The symbolic fallback constructed a different candidate
that passed all four requirements.

Two distinct candidates were checked, with one neural
request and one symbolic synthesis request.

The original source fingerprint, target identity and
request budgets were independently preserved.

A separate symbolic feasibility experiment passed seven
held-out examples under the stated discount-clamping
policy.

### Browser acceptance

The registered synthetic project reproduced the baseline
defect. The browser displayed a failed initial candidate,
successful symbolic fallback, four passing behavioral cases,
and separate neural and symbolic request counts.

The original source fingerprint remained unchanged.

These are restricted AST-based behavioral results.
They do not establish general repair correctness,
Docker execution verification, automatic patch application,
or authorization to apply a patch.

Earlier validation sections retain historical results.

## Numeric Repair Benchmark V2

Optional scope-aware generation, symbolic normalization
and normalized adaptive refinement are implemented.

Benchmark: 30 synthetic tasks, 240 numeric examples,
five configurations and 150 strategy evaluations.

Model: qwen2.5:7b-instruct-q4_K_M

| Strategy | Held-out repairs | Success rate | Model requests |
|---|---:|---:|---:|
| general | 14/24 | 58.33% | 29 |
| scope_aware | 10/24 | 41.67% | 26 |
| normalized | 15/24 | 62.50% | 26 |
| adaptive_neural | 16/24 | 66.67% | 30 |
| full_neuro_symbolic | 16/24 | 66.67% | 29 |

Normalization recovered five additional repairs using
paired responses without additional model requests.

Full neuro-symbolic repair achieved 16/24 held-out
successes, equal to adaptive neural repair.

Limitations: one search-query infrastructure failure,
two full-hybrid visible-only repairs, synthetic data,
restricted AST verification and resumed execution.

No arbitrary source execution or automatic patch application.
These results do not establish real-world repair accuracy.
Optional normalization is not yet enabled in the existing UI.

### Frozen experiment fingerprints

Dataset: neurorepair-numeric-v2

Input SHA256: `2d96db850dce2225c7173c855373dc02164eade8639c3d14d8e728b67b5b62e0`

Oracle SHA256: `084c42cc9f43141dd9c03a8cae46335b364936bca868d27c03503c4dd200791e`

Generation SHA256: `a81c425109357d59075a7ae2af686f3e1ed30596fda8cecda9e5b8f105355a89`

Held-out oracles are excluded from model prompts.
Public synthetic oracles provide logical isolation, not confidentiality.
Logical model requests include shared and replayed responses.
