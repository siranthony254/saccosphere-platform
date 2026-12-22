# Frontend integration register

The local branches form a stack. Start from the latest branch to see the combined changes. No release or backend linking is implied. The API tests use an in-memory Axios adapter with no live requests. The screen preview tests use server-rendered React. They do not cover sign-in, navigation in a browser, mobile devices, PostgreSQL or provider traffic.

## Contract confirmations before linking

| Phase | Implemented frontend behaviour | Confirmation or dependency |
| --- | --- | --- |
| 0 | Member chat selection and scoped history, migration conflict handling, monthly revenue | Confirm isolation with two active memberships, batch fingerprint enforcement and totals across invoice and payment exports. |
| 1 | Capabilities, terms, feature checks and type change preview | Working backend source now exposes platform and local switches, structured feature errors, optional licence selection and verification codes. Confirm the approval ID and blockers on staging. Confirm registration stays SACCO-only. |
| 2 | Shared permission checks and templates | Confirm the screen hint key and route values. The client currently expects screen as a route path. The old mapping remains a fallback where no hints exist. Test delegated login, every direct URL and omitted dashboard figures. |
| 3 | Branches, regions, CSV validation, optional selection and home branch labels | Confirm region write shape, public list and staff access to a selected tenant via X-Sacco-ID. Import currently requires an empty errors or row_errors array. Confirm county source. |
| 4 | Scope selector, assignment, audited lookup | Confirm the server applies filters to reads, totals, writes, exports and background work. Confirm scope kind and home_branch on lookup. Test single-branch organisations and staff restricted to one branch in larger organisations. |
| 5 | Snapshot status | Verify first-date nullability, stale and failed dates. |
| 6 | AI budget, usage, platform overview and member outage | Confirm platform fields sacco_id, sacco_name, calls, cost and failure_rate with units. Check budget warnings and 202 on increases. |
| 7 | Move requests, transfer list, escalation labels and import guidance | Approval-policy URL and create/update fields remain unpublished. Confirm permissions for transfers, empty open-request response and member and branch display objects. |
| 8 | Agents, proposals, drafts, activity, pauses and notification handoff | Confirm catalogue actions and max_autonomy, activity run IDs, platform overview fields, and sent_automatically. Test scope, pause, expiry and human approvals. |
| 9 | Morning brief, pending count and comparison | Confirm branch identity, percentage encoding and internal links. Check numbers against snapshots for each scope. |
| 10 | Read-only listing using prior approved-loan field names | Confirm the payout list schema. Bank recording stays disconnected until the request, evidence, step-up, authorisation, idempotency and settlement outcomes are defined. |
| 11 | Existing billing retained | Roadmap gate. Finance and legal must settle tax treatment, annual pricing and refunds, package inclusions, renewal and exit terms, and signatory authority. Publish complete offer, agreement, estimate and invoice schemas. |
| 12 | Source-checked answer preview and catalogue-driven agents | No administrative AI calls. Confirm question body, source and answer fields, permitted roles, pilot messages and agent codes. |
| 13 | Intelligence catalogue and entitlement-aware presentation preview | No live module calls. Confirm module, results, run and export contracts, plus validation requirements for predictive and network services. |
| 14 | Terminology and savings visibility on key screens, planned availability on website | Confirm lender-specific reports and loan eligibility contracts. Verify all remaining SACCO-specific copy, onboarding and financial flows before launching other types. |

## Linking checks

Compare the real samples with packages/api-client/infrastructure.test.cjs. Test a CEO, a regional manager, a branch manager and a loans officer. Repeat on a single-branch organisation. Exercise denied access, out-of-scope records, expired approvals, offline errors, switching accounts and refresh during navigation. Confirm that member web test builds use a fake server before entering test data. The local adapter only runs inside Node tests.

Run the TypeScript checks in each app, packages/api-client and packages/schemas. Run node --test packages/api-client/infrastructure.test.cjs, node --experimental-strip-types --test packages/api-client/financial.test.mjs, node --test apps/sacco-admin/roadmap.test.cjs and the member Jest suite. Compare reports and monetary values with their source records. Retain all new capabilities behind the appropriate backend grants until each check passes.
