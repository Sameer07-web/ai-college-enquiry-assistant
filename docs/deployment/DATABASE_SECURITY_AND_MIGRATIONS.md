# MySQL Runtime, Migration, Bootstrap, and Control-Identity Security

The application uses separate runtime, migration, and one-shot bootstrap accounts.
All SQL in `backend/src/main/resources/db/security/mysql8/` is DBA-operated and
must never be run against a live database without a separately approved change
window. These files are not Flyway migrations or application-startup scripts.

## Database identity and principal boundaries

The protected control schema is `college_control`. Its singleton table
`database_environment_identity` contains the approved `environment_type`,
`environment_id`, and MySQL `@@server_uuid` (`server_identity`). It is created
and populated by a DBA before the migration job runs. It is never created or
seeded by Flyway, the web application, or bootstrap.

| Principal | Runtime boundary |
|---|---|
| `college_app` | Application `SELECT` plus table-scoped DML listed below. No DDL, claim insertion, user deletion, or trusted identity writes. Database triggers reject role escalation and forged bootstrap audit events. |
| `college_migrator` | One-shot schema migration permissions on `college_enquiry.*`, plus `SELECT` on the single trusted identity table. Never configured in the web service. |
| `college_bootstrap` | `SELECT` on the trusted identity record and `EXECUTE` on the three controlled bootstrap procedures. It has no direct application-table DML. Its dedicated datasource and transaction are used only by the explicit CLI command. |
| Locked `college_bootstrap_executor` | Procedure definer with only the table/column grants needed to stage, materialize, and atomically finalize the first admin. It is `ACCOUNT LOCK` and has no application credentials. |
| DBA/admin | Out-of-band identity provisioning, principal creation, procedure/trigger installation, and grants. Never configured in the web service. |

The approved connection account identities are exactly
`college_app@%`, `college_migrator@%`, and `college_bootstrap@%`. `%` is used
because container source addresses are deployment-dependent; firewalling and
TLS remain necessary. Any additional account row for one of these usernames
(for example `college_app@localhost`) is rejected by the reconciliation
procedure. The provisioning scripts revoke every direct role assignment found
in `mysql.role_edges`, explicitly set default roles to `NONE`, and revoke
existing direct grants before applying the allowlist. Inspect both
`SHOW GRANTS FOR ...` and `CURRENT_USER()`/`USER()`; direct grants alone do not
show inherited role privileges.

## DBA provisioning order

1. Create the `college_enquiry` and `college_control` schemas. Create exactly
   one approved host identity for each principal. Deliver passwords using the
   approved secret manager; do not place them in SQL files or source control.
2. Execute `provision_database_environment_identity.sql` as DBA. It creates
   the control schema/table only. In the same DBA-controlled process, verify
   the intended server and catalog, then read the server UUID:

   ```sql
   SELECT @@server_uuid;
   ```

   Insert exactly one row using the approved values:

   ```sql
   INSERT INTO college_control.database_environment_identity
       (singleton_id, environment_type, environment_id, server_identity)
   VALUES (1, ?, ?, ?);
   ```

   The identity table is not in Flyway locations. Do not copy an identity row
   to a different server; its `server_identity` must equal that server's
   `@@server_uuid`.
3. Install `install_principal_reconciler.sql` as DBA. It fails unless each
   named principal has exactly the approved `%` host entry. It enumerates and
   revokes role assignments and clears default roles. Then execute
   `grant_migrator.sql` as DBA. It removes prior broad/global/schema grants and
   grants only migration scope plus identity `SELECT`.
4. Run and validate the one-shot migration job below. Do not start the web app
   until the database is at the release migration level.
5. After V11/V12 exist, execute `provision_bootstrap_routines.sql` as DBA.
   This creates the locked routine definer, staging table, database guards, and
   procedures. Execute `grant_bootstrap.sql` to remove prior grants/roles and
   grant the bootstrap account only identity `SELECT` and procedure `EXECUTE`.
6. Execute `grant_runtime.sql` as DBA. It reconciles the runtime account and
   grants only its reviewed application table operations. Inspect
   `SHOW GRANTS` for all three principals after provisioning.

These are controlled DBA operations only. Never run the scripts against the
existing `college_enquiry` database as part of this remediation task.

## Runtime privilege matrix

`college_app` receives `SELECT` on the application tables listed in
`grant_runtime.sql` and on `college_control.database_environment_identity`.
The following table lists its write verbs; every unlisted DML verb is denied.

| Table | INSERT | UPDATE | DELETE | Purpose |
|---|:---:|:---:|:---:|---|
| `enquiries` | yes | yes | no | Create and transition enquiries |
| `users` | yes | yes | no | Registration, authentication state, password/profile and enabled-state changes; triggers forbid role creation/promotion |
| `colleges` | yes | yes | no | Onboarding and status updates |
| `college_memberships` | yes | yes | no | Membership assignment and status/role updates |
| `verification_tokens` | yes | yes | yes | Issue, consume, invalidate verification/reset tokens |
| `SPRING_SESSION`, `SPRING_SESSION_ATTRIBUTES` | yes | yes | yes | Spring Session JDBC lifecycle and session revocation |
| `enquiry_responses` | yes | yes | no | Record and update workflow responses |
| `enquiry_status_history` | yes | no | no | Append-only status history |
| `student_profiles` | yes | yes | no | Student profile persistence |
| `saved_colleges` | yes | no | yes | Save/unsave college relationships |
| `notifications` | yes | yes | no | Create and update notification state |
| `documents` | yes | yes | yes | Document lifecycle |
| `document_chunks` | yes | no | yes | Replace/remove extracted chunks |
| `document_processing_jobs` | yes | yes | yes | Processing job lifecycle |
| `conversations` | yes | yes | yes | Conversation lifecycle |
| `messages`, `message_citations` | yes | no | no | Append-only message/citation writes |
| `message_feedback` | yes | yes | no | Create/update feedback |
| `tenant_subscriptions`, `usage_metrics` | yes | yes | no | Subscription and usage changes |
| `platform_audit_logs`, `college_audit_logs` | yes | no | no | Append-only audit records; a trigger reserves the bootstrap action |
| `support_tickets` | yes | yes | no | Ticket lifecycle |
| `user_mfa_secrets` | yes | yes | no | MFA enrollment and secret state |
| `student_documents` | yes | no | yes | Student document lifecycle |
| `notification_preferences`, `college_ai_settings` | yes | yes | no | User and college configuration |
| `rag_evaluation_datasets`, `rag_evaluation_questions` | yes | yes | yes | Evaluation dataset/question management |
| `rag_evaluation_runs` | yes | yes | no | Evaluation run lifecycle |
| `rag_evaluation_results` | yes | no | no | Append-only results |
| `platform_admin_bootstrap_claim` | no | no | no | Runtime may only read claim state |
| `role_permissions`, `subscription_plans` | no | no | no | Read-only authorization/catalog data |
| `college_control.database_environment_identity` | no | no | no | DBA-owned trusted identity; `SELECT` only |

No runtime principal receives schema/global `ALL PRIVILEGES`, `CREATE`, `ALTER`,
`DROP`, `INDEX`, `GRANT OPTION`, or access to Flyway history. Review this matrix
whenever a repository write path or migration adds a table/operation.

## Bootstrap isolation and transaction

The ordinary web environment receives only `college_app` credentials. The
bootstrap CLI additionally requires a separate `BOOTSTRAP_DB_URL`,
`BOOTSTRAP_DB_USERNAME=college_bootstrap`, and `BOOTSTRAP_DB_PASSWORD`; those
variables belong only to the isolated, interactive bootstrap job. The bootstrap
service uses a dedicated datasource and `DataSourceTransactionManager`. Its
three stored procedures stage inputs, materialize a disabled USER candidate,
and finalize the role, singleton claim, and audit record together. Any failure
in the final operation rolls the transaction back, including the candidate.

`college_bootstrap` cannot insert/update users, claims, or audit rows directly.
The locked definer can do only the procedure's required operations. Database
triggers reject `college_app` attempts to create/promote `PLATFORM_ADMIN` or
forge `PLATFORM_ADMIN_BOOTSTRAPPED`; the runtime principal has no claim-table
write grants. V11/V12 remain the singleton-claim database constraint.

Before running bootstrap, the expected catalog, environment type, environment
ID, and server ID must match the DBA-provisioned identity. The operator must
interactively type the exact `catalog/environment-type/environment-id` phrase.
The command is a separate `WebApplicationType.NONE` process, does not run
Flyway, and only accepts a profile consistent with the expected environment
type. The dedicated bootstrap credentials must never be copied into the web
service.

## One-shot Flyway workflow

The web application has `spring.flyway.enabled=false` and no migrator credential
configuration. The controlled job receives only:

- `MIGRATOR_DB_URL`
- `MIGRATOR_DB_USERNAME=college_migrator`
- `MIGRATOR_DB_PASSWORD`
- `MIGRATOR_EXPECTED_CATALOG`
- `MIGRATOR_EXPECTED_ENVIRONMENT_TYPE`
- `MIGRATOR_EXPECTED_ENVIRONMENT_ID`
- `MIGRATOR_EXPECTED_SERVER_ID`
- `MIGRATOR_CONTROL_SCHEMA` (defaults to `college_control`)

Before Flyway starts, the CLI checks the principal, catalog, environment type
and ID, `@@server_uuid`, and the singleton DBA identity row. The validated
physical JDBC connection is the connection supplied to Flyway, closing the
validation/use gap. A missing, malformed, ambiguous, or mismatched identity
fails before Flyway can create history or migration state. `FlywayProperties`
continues to provide the versioned migration locations and validation settings;
the existing V11 and V12 files are unchanged.

Example one-shot command:

```powershell
docker compose --env-file .env.staging --profile migration `
  -f docs/deployment/docker-compose.prod.yml run --rm migrator
```

The production manifest isolates credentials by service: backend receives only
runtime credentials, `migrator` receives only migrator credentials, and the
interactive `bootstrap` profile receives its separate bootstrap credential
only when explicitly invoked. Do not expose migrator or bootstrap credentials
to the running backend.

## Bootstrap command example

Configure `DB_USERNAME/DB_PASSWORD` for read-only/runtime repository checks and
the separate `BOOTSTRAP_DB_*` variables for the bootstrap principal. Then run
the command in a TTY, supplying the mandatory expected identity values (the
example is for a local target):

```text
java -jar college-enquiry-assistant-0.0.1-SNAPSHOT.jar bootstrap-platform-admin --spring.profiles.active=local --app.platform-admin-bootstrap.enabled=true --app.platform-admin-bootstrap.expected-catalog=college_enquiry --app.platform-admin-bootstrap.expected-environment-type=LOCAL --app.platform-admin-bootstrap.expected-environment-id=<DBA-approved-id> --app.platform-admin-bootstrap.expected-server-id=<DBA-approved-server-uuid>
```

Never pass password values on the command line. The command prompts for the
admin credentials using masked password input and clears the password buffer.
It does not promote existing users, run migrations, or create the identity row.

## Verification requirements

Use only disposable MySQL 8.4 Testcontainers for permission, procedure, trigger,
role, host-variant, migration, and concurrency verification. Tests must inspect
effective grants with `SHOW GRANTS`, verify `CURRENT_USER()` and `USER()`, try
`SET ROLE ALL`, exercise real Spring/JPA registration, and test each principal
independently. Never use a SELECT-only substitute account to represent the
runtime principal. These tests are not permission to run grant/bootstrap/
migration scripts against a live database.
