# Frontend integration register

The local branches form a stack. Start from the latest branch to see the combined changes. No release or backend linking is implied. The API tests use an in-memory Axios adapter with no live requests. The screen preview tests use server-rendered React. They do not cover sign-in, navigation in a browser, mobile devices, PostgreSQL or provider traffic.

## Contract confirmations before linking

| Phase | Implemented frontend behaviour | Confirmation or dependency |
| --- | --- | --- |
| 0 | Member chat selection and scoped history, migration conflict handling, monthly revenue | Confirm isolation with two active memberships, batch fingerprint enforcement and totals across invoice and payment exports. |
| 1 | Capabilities, terms, feature checks and type change preview | Working backend source now exposes platform and local switches, structured feature errors, optional licence selection and verification codes. Confirm the approval ID and blockers on staging. Confirm registration stays SACCO-only. |
| 2 | Admin tenant selection, read grants, dashboard cards, starter roles, loan and member actions | Checked against 770862ad. The permission catalogue requires ADMIN_ACCESS_MANAGE. Its screen hints are categories. Staff navigation uses capabilities. Test delegated staff MFA and scoped responses on staging. |
| 3 | Branches, regions, CSV validation, optional selection and home branch labels | Checked against 6dbec61e in the separate backend working copy. Send region_id and nullable opened_on. Read close conflicts from counts and CSV results from rows, created, dry_run and errors. Deploy branch routes and migrations together. |
| 4 | Scope selector, assignment, audited lookup | Provisional. F-03 accepts target_user_id and role_id. Confirm nested scope, branch_scope, X-Branch-ID and member lookup against F-04. Verify read, write, totals, export and background isolation. Never submit scoped assignments to a server that ignores scope. |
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

## Backend verification before release

- **Staff sign-in**. In accounts/staff_login.py include active SaccoAdminRoleAssignment rows with revoked_at null and an active SACCO in user_requires_staff_mfa. Check sign-in with only a delegated role, after revocation and after deactivation. The list of administered SACCOs already recognises these assignments.
- **Disbursements**. In AdminLoanApprovalView enforce LOAN_DISBURSEMENT_TRIGGER for DISBURSED before creating an approval or initiating payment. Verify review-only users cannot initiate payouts. Retain maker-checker and step-up checks.
- **Dashboard**. In AdminSaccoStatsView authorise each returned group of fields independently. Do not return savings or loan totals based only on DASHBOARD_MEMBERS_VIEW. Provide a route for savings-only and loan-only staff to read their authorised totals.
- **Loan decisions**. REGIONAL_MANAGER and CREDIT_COMMITTEE include approval and rejection permissions but lack the mandatory LOAN_REVIEW_START gate. Decide whether to grant review initiation or apply separate status-specific checks. Include existing roles when reconciling template changes.
- **Branch scope**. Before rollout, test assignment and approval with a user restricted to one branch, a regional administrator and an organisation administrator. Verify the saved scope after approval. Reject unknown or unauthorised scope values server-side. The frontend checks cannot enforce tenant isolation.
- **Later phases**. The availableApis flags in the shared frontend schema keep unverified transfers, snapshot status, AI settings, agents and the bank queue disconnected. Verify each endpoint group before enabling it.
