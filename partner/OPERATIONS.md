# WINCH sandbox operations console

Run `node partner/server.js` and select a workspace at the local console. Development role keys are printed by the server. Keys are tenant- and role-scoped; do not copy them into issues or commit output logs.

## Fraud analyst

Select **Bank fraud operations**, enter the analyst key, and refresh the queue. Filter by attempt reference, payment outcome and review disposition. Each row displays recommendation, score, case age and whether the configured SLA is breached. Opening a case records an audit event and shows source, freshness, match state, points, decision history, current owner and recovery state. **Claim case for me** is idempotent for the current analyst; another analyst receives a conflict if the case is already owned. An analyst can review the case, update sandbox recovery acknowledgements, request the bank support invitation, and export a customer-token-minimal evidence pack. Export access is audited.

## Supervisor

Select **Fraud supervisor** with the supervisor key. The supervisor can inspect and filter the same tenant queue, open cases, search audit entries, export evidence, claim/reassign an owned case, and record one escalation reason (SLA breach, high risk, data quality, or customer complaint). Escalation with the same reason is an idempotent retry; a conflicting second reason returns HTTP 409. The supervisor workspace cannot submit analyst labels or recovery acknowledgements.

## Tenant audit search

Filter by exact attempt reference and/or a substring of the action. Results include timestamp, actor, attempt and action. Search access itself is logged under the special `audit` reference; an unfiltered later search can show that access event. Audit rows are isolated by the authenticated tenant.

## Scope and deployment

This interface uses sandbox role keys and simulated bank events. SLA age and escalation do not page a real team; support acknowledgements do not call a customer, freeze an account, send a dispute or release funds. Production SSO, approval workflow, service alerts, bank case-system adapters, managed secrets, immutable audit storage and approved hosting remain integration requirements. `WINCH_CASE_SLA_MS` sets the sandbox SLA and must be at least 60,000 milliseconds.
