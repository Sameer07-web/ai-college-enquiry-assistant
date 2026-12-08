# Frontend Acceptance Baseline Diagnostic

**Review date:** 2026-12-08
**Status:** P0 formatting remediation and all requested frontend checks completed successfully under Node v24.23.0.

The approved formatting remediation is limited to the Prettier ignore configuration and formatting-only changes to the two identified source files. Node v24.23.0 was downloaded from the official distribution, checksum-verified, and extracted outside the repository. No npm dependencies were installed; other existing files and Git changes were preserved.

## 1. Git and workspace preservation

The worktree was already substantially dirty at the start of this P0 task:

- **Staged paths:** 0
- **Tracked paths with worktree changes:** 87
- **Untracked paths:** 58, including the previously created diagnostic report

After remediation and validation, the current status remains 0 staged, 88 tracked paths with worktree changes, and 58 untracked paths. The only additional tracked change from the earlier formatting remediation is the requested `.prettierignore` entry; the two source files remain untracked and were already existing work. The diagnostic report remains untracked. Node was installed outside the repository. The other existing tracked/untracked changes were preserved. No reset, clean, stash, checkout, staging, or commit operation was used.

`git status --short` is the authoritative current inventory. No claim is made that the pre-existing changes are safe to discard or unrelated to other work.

## 2. Formatting failure: four reported paths

The formatting configuration is [`frontend/.prettierrc`](../../frontend/.prettierrc): semicolons, single quotes, trailing commas, 100-column print width, and two-space indentation. [`frontend/package.json`](../../frontend/package.json) runs `prettier --check .` for `format:check`. Initially, [`frontend/.prettierignore`](../../frontend/.prettierignore) excluded `dist`, `coverage`, `node_modules`, and `package-lock.json`, but not `.tsupgrader`; the narrow runtime-validation exclusion is now in place.

The initial targeted Prettier check confirmed all four findings before remediation. The source-only formatting actions and final formatting check are recorded below.

| Path | Why Prettier reports it | Generated/source and Git status | Safest remediation |
|---|---|---|---|
| [`frontend/.tsupgrader/runtime-validation/eval-plan.json`](../../frontend/.tsupgrader/runtime-validation/eval-plan.json) | The file uses CRLF line endings; the resolved Prettier output uses LF. No content/line-layout difference was found in the in-memory comparison. | Tool-managed runtime-validation plan/configuration; untracked under the pre-existing `.tsupgrader/` directory. It is not application source. | Keep the plan intact and exclude only `.tsupgrader/runtime-validation/**` from the formatting scan. Do not rewrite or delete the plan to make the check pass. |
| [`frontend/.tsupgrader/runtime-validation/standalone-result.json`](../../frontend/.tsupgrader/runtime-validation/standalone-result.json) | It uses CRLF line endings and Prettier also compacts short JSON arrays (for example the `args` arrays). | Generated runtime-validation result/evidence; untracked under `.tsupgrader/`. It is not application source and contains captured command output. | Preserve the generated evidence and exclude only `.tsupgrader/runtime-validation/**` from the formatting scan. Do not reformat or regenerate it as a side effect of the source formatting gate. |
| [`frontend/src/features/auth/authTokenUrl.ts`](../../frontend/src/features/auth/authTokenUrl.ts) | The file was entirely CRLF (20 CRLF line breaks); configured Prettier output is LF. The in-memory line comparison found no other layout difference. No `endOfLine` setting is present in `.prettierrc`. | Application source, currently untracked and already present before this task. It is not a generated runtime artifact. | Resolved by formatting this file only to configured Prettier output. No `src` exclusion or repository-wide EOL configuration change was made. |
| [`frontend/src/test/ragEvaluationDashboard.test.tsx`](../../frontend/src/test/ragEvaluationDashboard.test.tsx) | Prettier requested a content reflow: the multi-line `expect(screen.getByText(...))` assertion near the end of the file fits on one line at the configured width. Its source line endings were LF. | Test source, currently untracked and already present before this task. It is not generated. | Resolved by formatting only this test file; the source remains covered by the full `format:check`. |

Both generated paths are untracked, as are both source paths; none is currently tracked/indexed by Git. The source files are existing local implementation/test work, not artifacts that should be automatically ignored. This diagnostic cannot infer their ownership from Git history.

### Can generated artifacts be excluded safely?

Yes. The narrow `.prettierignore` entry for `.tsupgrader/runtime-validation/**` now removes only generated runtime-validation files from the repository-wide formatting scan. Prettier continues checking all source and test files, including the two untracked source paths above. Do not ignore `.tsupgrader` broadly if future subfolders contain authored material; the narrow directory is sufficient for these findings.

### Formatting remediation outcome

- Added `.tsupgrader/runtime-validation/**` to [`frontend/.prettierignore`](../../frontend/.prettierignore). This excludes only the generated plan/result files; application source and test files remain in the formatting scope.
- Ran Prettier `--write` only on [`authTokenUrl.ts`](../../frontend/src/features/auth/authTokenUrl.ts) and [`ragEvaluationDashboard.test.tsx`](../../frontend/src/test/ragEvaluationDashboard.test.tsx). The auth helper's CRLF-only difference was normalized to Prettier's LF output; the test assertion was reflowed. No logic was intentionally changed.
- Did not edit either generated JSON file.
- `npm run format:check` first passed during the formatting-only stage under Node v26.12.1 / npm 11.20.0. It has since been rerun as part of the full validation under Node v24.23.0 / npm 11.21.3; see section 8.

## 3. Node and package-manager compatibility

- Frontend declaration: `engines.node` is `^24.15.0` in [`frontend/package.json`](../../frontend/package.json), meaning Node 24.15.0 or later within major 24; Node 25/26 do not satisfy this range.
- Runtime used: **Node v24.23.0**, extracted to `C:\Users\moham\AppData\Local\tools\node-v24.23.0`.
- npm used: **11.21.3**, from the Node 24 distribution.
- `where.exe node` placed `C:\Users\moham\AppData\Local\tools\node-v24.23.0\node.exe` first and the existing `C:\Program Files\nodejs\node.exe` (Node 26) second.
- The official `node-v24.23.0-win-x64.zip` and `SHASUMS256.txt` were downloaded from `https://nodejs.org/dist/v24.23.0/`. The official checksum entry and computed SHA-256 both equal `7f8cb5585b380e593928948c25f94dedea987f5f5a8d51fbbf3b2a1511cc8772`. The ZIP was extracted only after the checksum matched.
- Package manager: no `packageManager` field is declared. `frontend/package-lock.json` uses lockfile version 3, which is supported by modern npm (npm 9+); npm 11.21.3 used with Node 24.23.0 is compatible with that lockfile format. The pre-existing Node 26 installation remains outside the declared engine range and was not used for the current checks.

The Node 24 directory was prepended to the validation PowerShell process's `PATH` only. No system or persistent user PATH was modified, Node 26 was retained, and no npm dependency install was performed.

The existing [`standalone-result.json`](../../frontend/.tsupgrader/runtime-validation/standalone-result.json) records a prior run with Node 26.12.1: build and lint passed, 19 test files/98 tests passed, and two Vite route probes returned HTTP 200. This is historical generated evidence, not a Node-24 baseline. The new supported-runtime run supersedes it and reports 20 files/111 tests, matching the earlier acceptance-audit count.

## 4. Integration-test readiness

| Capability | Evidence in repository | Readiness and limitation |
|---|---|---|
| Disposable MySQL | Backend test dependencies include Testcontainers MySQL/JUnit. [`PlatformAdminBootstrapMySqlConcurrencyTests.java`](../../backend/src/test/java/com/college/enquiry/service/PlatformAdminBootstrapMySqlConcurrencyTests.java) declares a `mysql:8.4` container. | A disposable MySQL test path exists. That test provisions database principals, drops/creates databases, and runs migrations **inside its container**. Docker availability was not checked by starting a service. Running that class is an integration operation and was not done. |
| External MySQL test profile | [`application-mysqltest.yaml`](../../backend/src/test/resources/application-mysqltest.yaml) requires explicit destructive-test opt-in, a database name ending `_test`/`_tests`, and explicit connection settings; Flyway is enabled. | This profile is not intrinsically disposable: it connects to the configured external MySQL service and performs Flyway work. Never use it against an existing, shared, staging, or production schema. It was not activated. |
| Default backend test database | [`application.yaml`](../../backend/src/test/resources/application.yaml) uses in-memory H2 in MySQL mode, with Flyway enabled. | Suitable for isolated backend tests when the normal test profile is used; test startup still runs migrations against its in-memory H2 database. No tests were run in this diagnostic. |
| Qdrant | Backend test configuration selects an in-memory vector store and disables Qdrant schema initialization. [`RagEvaluationIntegrationTests.java`](../../backend/src/test/java/com/college/enquiry/evaluation/RagEvaluationIntegrationTests.java) uses `InMemoryTenantVectorStore`. A development compose file defines Qdrant with a persistent named volume. | Deterministic in-memory RAG coverage exists, but no dedicated disposable Qdrant test container/fixture setup was found. The compose Qdrant service is not evidence of seeded, disposable browser-test data. No service was started. |
| Deterministic email | [`TransactionalEmailDeliveryTests.java`](../../backend/src/test/java/com/college/enquiry/mail/TransactionalEmailDeliveryTests.java) replaces `JavaMailSender` with a Mockito mock and captures generated message contents/tokens. The default test config disables mail. | Deterministic backend-level email assertions exist. No Mailpit/MailHog/GreenMail SMTP inbox or browser-readable capture service was found; this is not yet a full browser email workflow. |
| Test identities and role setup | Backend integration tests create synthetic users and assign `PLATFORM_ADMIN`, `COLLEGE_ADMIN`/staff memberships, or student memberships in test fixtures; login is exercised by MockMvc tests. Frontend component tests use MSW fixtures for auth/session responses. | There are per-test identities and role fixtures, not a documented reusable test-account provisioning facility for an external browser session. No static credentials should be relied on as shared test users. |
| Student login | Backend auth/security tests exercise `/api/v1/auth/login`; frontend auth tests mock relevant endpoints. | Login behavior is testable in MockMvc/component tests. A stable test student with an externally usable browser session is not established by the inspected fixtures. |
| College Admin login | Tests create a user, assign a college membership, and exercise membership/authorization behavior. | Backend fixture coverage exists; no reusable browser account or persistent test tenant is documented. |
| Platform Admin login | Platform security/bootstrap tests construct platform-admin fixtures and include login/RBAC checks. | Backend test coverage exists; no reusable browser account is documented. Bootstrap is not needed for the proposed UI acceptance test and must not be used to provision an account. |
| Browser automation | Frontend scripts include Vitest but no Playwright/Puppeteer/Selenium dependency, browser E2E script, or Playwright configuration was found. | Component testing exists; the repository does not currently provide a configured browser E2E acceptance suite. Do not claim browser E2E coverage from Vitest/MSW or route HTTP probes. |

No Testcontainers, MySQL, Qdrant, email, bootstrap, or browser test was started during this diagnostic. No migrations or database operations were performed.

## 5. Safe remediation plan and execution status

1. **Preserve the current worktree.** Completed: retained all unrelated changes; no reset, clean, stash, staging, or commit.
2. **Remove generated-output noise from formatting only.** Completed: added the narrow ignore and left both generated JSON files unchanged.
3. **Resolve source formatting surgically.** Completed: formatted only the two named source/test files; no repository-wide formatter or line-ending configuration change was made.
4. **Validate under the declared runtime.** Completed: all five frontend checks passed under Node v24.23.0 / npm 11.21.3.
5. **Establish integration evidence separately.** Not performed in this task. If later approved, prefer the disposable MySQL 8.4 Testcontainers class; never point `mysqltest` at an existing/shared database.
6. **Close browser prerequisites.** Still outstanding: a maintained browser runner, deterministic disposable backend/data, safe email capture, and test-only role accounts.
7. **Capture acceptance evidence.** Still outstanding and outside this P0 formatting/runtime task.

## 6. Exact next commands

Formatting remediation and the full frontend validation sequence were executed. Backend commands remain unrun and require separate integration approval.

### Frontend checks executed under Node 24.23.0

The following checks were run sequentially from `frontend` using `C:\Users\moham\AppData\Local\tools\node-v24.23.0` prepended to this PowerShell process's PATH:

```powershell
$node24 = 'C:\Users\moham\AppData\Local\tools\node-v24.23.0'
$env:PATH = "$node24;$env:PATH"
node --version
npm --version
where.exe node
Set-Location 'D:\GitHubProjects\ai-college-enquiry-assistant\frontend'
npm run format:check
npm run typecheck
npm run lint
npm run test:run -- --reporter=dot --maxWorkers=1 --fileParallelism=false
npm run build
```

The version command reported v24.23.0. The ordered scripts all completed with exit code 0; exact results are listed in section 8.

Checks ran in this order: `npm run format:check`, `npm run typecheck`, `npm run lint`, the serial Vitest command above, then `npm run build`.

### Backend tests after explicit integration approval

From `backend`, the isolated MySQL 8.4 Testcontainers concurrency test is:

```powershell
Set-Location 'D:\GitHubProjects\ai-college-enquiry-assistant\backend'
.\mvnw.cmd -Dtest=PlatformAdminBootstrapMySqlConcurrencyTests test
```

This command starts a MySQL container and performs database creation/drop and migration operations within that test container. It is **not** a read-only command and must not be run without explicit approval and confirmation that Docker/Testcontainers is isolated. Do not substitute `-Dspring.profiles.active=mysqltest` or point it at an existing database.

For deterministic email contract verification, the existing Mockito-captured test is:

```powershell
Set-Location 'D:\GitHubProjects\ai-college-enquiry-assistant\backend'
.\mvnw.cmd -Dtest=TransactionalEmailDeliveryTests test
```

This runs a backend test against its configured in-memory H2 database and mocked mail sender; test startup uses Flyway on that isolated H2 database. It is not a browser inbox test and was not run here.

No exact browser E2E command can be provided yet because this repository has no configured browser test runner, browser-test script, reusable test identities, or deterministic SMTP inbox setup.

## 7. Blockers and dependencies

- **Formatting:** Resolved. The two generated artifacts are narrowly excluded; the two source paths were formatted, and `format:check` passed under Node 24.23.0.
- **Runtime:** Resolved for the frontend checks: official Node v24.23.0 passed checksum verification and was used for every listed script. Historical generated test evidence (19 files/98 tests under Node 26) is stale; the current supported-runtime run reports 20 files/111 tests, matching the earlier acceptance-audit count.
- **MySQL/Docker:** MySQL 8.4 disposable coverage exists but requires Docker and runs destructive SQL/migrations in its container. The external `mysqltest` profile can connect to a caller-supplied database and is not acceptable for shared or existing data.
- **Qdrant:** In-memory test support exists; isolated Qdrant container fixtures and data lifecycle for browser acceptance remain a dependency if real Qdrant behavior is in scope.
- **Email:** Mocked backend email verification exists; deterministic email capture accessible to browser E2E remains unavailable.
- **Test identities:** Per-test backend identities and mocked frontend identities exist; reusable isolated role accounts for a browser session are not documented.
- **Browser acceptance:** No repository-configured E2E runner or flow suite exists. A runner, controlled backend, isolated test data, and role test identities must be approved before visual/function acceptance can be completed.

**Conclusion:** The formatting findings and requested frontend baseline checks are resolved and verified under the declared Node 24 range. Separate authenticated integration/browser acceptance, responsive portal screenshots, and accessibility verification remain outstanding; this report makes no production-readiness claim.

## 8. P0 execution results

### Files changed by the P0 formatting remediation

1. [`frontend/.prettierignore`](../../frontend/.prettierignore) — added `.tsupgrader/runtime-validation/**`.
2. [`frontend/src/features/auth/authTokenUrl.ts`](../../frontend/src/features/auth/authTokenUrl.ts) — Prettier line-ending normalization only.
3. [`frontend/src/test/ragEvaluationDashboard.test.tsx`](../../frontend/src/test/ragEvaluationDashboard.test.tsx) — Prettier assertion reflow only.
4. [`docs/frontend/FRONTEND_ACCEPTANCE_BASELINE_DIAGNOSTIC.md`](./FRONTEND_ACCEPTANCE_BASELINE_DIAGNOSTIC.md) — updated with formatting-remediation evidence.

No generated JSON, other application code, tests beyond the listed formatting-only test-file change, backend code, dependency manifest/lockfile, migration, grant, bootstrap, or database was changed or operated on.

### Changes during the Node 24 validation task

- Updated this diagnostic report with the checksum, runtime, commands, and results.
- Extracted the official Node distribution outside the repository to `C:\Users\moham\AppData\Local\tools\node-v24.23.0`.
- No application source/configuration, package manifest/lockfile, or test files were changed in this validation task. The Vite build output is generated under the ignored `frontend/dist` directory and does not appear as a Git worktree change.

### Validation results

| Check | Result | Runtime/evidence |
|---|---|---|
| `npm run format:check` | **Pass** | Node v24.23.0, npm 11.21.3. All matched files passed. |
| `npm run typecheck` | **Pass** | Node v24.23.0, npm 11.21.3. `tsc --noEmit` exited 0. |
| `npm run lint` | **Pass** | Node v24.23.0, npm 11.21.3. `eslint .` exited 0. |
| `npm run test:run -- --reporter=dot --maxWorkers=1 --fileParallelism=false` | **Pass** | Node v24.23.0, npm 11.21.3. **20 test files passed; 111 tests passed; 0 failed; no skipped tests reported.** Vitest emitted `Not implemented: navigation to another Document` from the test environment, but the run exited 0. |
| `npm run build` | **Pass** | Node v24.23.0, npm 11.21.3. TypeScript check passed and Vite built 2,572 modules; process exited 0. |

### Baseline readiness

**The frontend code-quality baseline is verified under the declared Node 24 range and is ready for UI implementation.** All five requested checks passed under Node v24.23.0. This does not close the separate UI/UX acceptance audit's live-backend, role-authenticated browser E2E, responsive portal screenshot, or accessibility gaps.

Node 24 was installed only by extracting the checksum-verified official ZIP into the user-local tools directory. No npm package install, backend service, migration, bootstrap, database connection, commit, push, or deployment was performed.

### Final Git status

As verified after the frontend checks: **0 staged paths, 88 tracked paths with worktree changes, 58 untracked paths**. Relevant entries remain `.prettierignore` modified, the two pre-existing source files untracked, the diagnostic report untracked, and the pre-existing `.tsupgrader/` directory untracked. The generated `frontend/dist` output is ignored by `.gitignore`; no other new tracked or untracked paths were observed.
