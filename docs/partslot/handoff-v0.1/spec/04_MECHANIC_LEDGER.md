# Mechanic and repair-shop product — professional workflow and value ledger

## Positioning
Do not try to replace all shop-management software at launch. First solve a painful adjacent workflow: finding correct parts, checking suppliers, quoting transparently and documenting actual installations. A professional's repeat usage can generate higher-frequency demand than occasional DIY consumers. Work with real independent shops to validate time saved, supplier quality and willingness to pay; no assumed revenue guarantees.

## Professional roles and permissions
Organization/tenant: shop branches, time zone, tax/business settings, delivery location, service capabilities, integrations.
Owner/admin: manage billing, team, catalogs and approval policies.
Service advisor: intake, create vehicle job, order/quote requests, communicate with customer, send estimates.
Technician: assigned work orders, observations, part checks, repair events; can't view unrelated customers/financials by default.
Parts manager: compare vendors, create purchase orders, receive and return parts, verify condition; financial access scoped.
Bookkeeper: authorized actuals/invoices/exports, no unrelated private garage notes.
Customer: sees own approved estimate/updates and can explicitly grant selected garage history; can accept/decline line items; no other customer's data.
External supplier: sees relevant anonymized request details and own offer, not customer personal or other supplier data.
Cross-tenant isolation enforced backend; organization owner cannot access private consumer data beyond explicit grant.

## Work order lifecycle
1. Intake: vehicle context from authorized garage or manual/VIN; customer complaint, symptom conditions, customer consent plus contact preferences. Avoid premature diagnosis. Assign job number, status, technician/bay.
2. Inspection: technician records observations/photos, measured specification with tool units, applicable repair source, DTC if obtained, confirmed vs suspected cause. Safety issues escalate to qualified review. Keep licensed repair content separate; do not invent labor guides, torque specs, diagnostic steps.
3. Parts research: resolve actual configuration, OE numbers, manufacturer-scoped part matches, qualifiers and required related items. Compare OEM/aftermarket/reman/used as applicable. Show delivered cost, ETA, shop preferred supplier, core charges, return windows, warranty, condition and source age. Warn about side/position and quantities. Do not assume all alternatives interchangeable.
4. RFQ: one request may ask multiple opted-in suppliers, with required configuration, MPN or type, quantity, condition, needed date, region, exact constraints and contact routing. Deduplicate, expire, rate limit, protect customer identity. Offer has price, stock time, fulfillment ETA, taxes/shipping/core fees, returns, confidence and validity.
5. Estimate: draft lines for optional/required scope, part price/cost, markup/margin, labor hours/rate from shop, fees/tax rules from configured source, discount, estimate expiry and warranty terms. Separate quoted totals vs actual. Tech may send note but only advisor approval changes customer estimate. Customer approvals captured per line with timestamp and signed audit, amendments approved again when required. Respect jurisdiction-specific rules.
6. Purchase: selected option becomes PO (not always a direct marketplace order): supplier, quote version, qty, expected date, order ID, unit price, delivery and core conditions. Track confirmed/backorder/substitution/cancelled; substitutions require recheck, never silent.
7. Receiving: line by line scan/confirm manufacturer+MPN, physical quantity, expected variant, damage and condition. Quarantine wrong/damaged item. Track lot/serial where available and evidence. Stock return window visible. Update actual cost and promised vs actual time.
8. Execution: assigned qualified technician records installation/removal position, mileage, part and outcome; report only work actually completed. Do not auto-mark successful install from a purchase. Require approval for changed scope.
9. Close: invoice reconciliation, customer-facing work and warranty summary, returned cores/unused parts, notes and documented evidence. Export to customer garage only for authorized items. Offer PDF/invoice exports in actual product, not invented receipts.
10. Follow-up: reminders based on approved schedule, return/warranty tracking, callback if authorized. Reopened issue creates linked follow-up rather than overwriting prior event. Capture warranty failure/wrong part reason for fitment review.

## Professional ledger (implementation fields)
| Ledger entity | Required facts | Why |
|---|---|---|
| customer relationship | tenant, contact refs, consent status, sharing scopes | secure continuity |
| vehicle intake | private VI or partial config, intake mileage and time, symptoms, source | avoid context loss |
| work order | organization/branch, internal WO, status, advisor, assigned tech, timestamps | traceable workflow |
| inspection observation | job, type, measured value/unit, symptoms, evidence, confirmed/suspected | distinguish facts from hypotheses |
| repair task | job, scope, part types, priority, approval status, qualifiers | connect actual work to parts |
| sourcing comparison | task, supplier offers, landed cost, ETA, fitment evidence, freshness | choose the right part |
| RFQ and quote | request ID, needed quantity/date, evidence, supplier, quote/version/expiry | make unmet demand useful |
| estimate and approvals | immutable revision, line ID, customer decision, planned vs approved totals | avoid disputes |
| purchase order | supplier, order/quote refs, sku/MPN, conditions, ordered qty, ETA, actual | track procurement |
| receipt | PO line, received qty, condition, serial/lot if available, reviewer, time | prevent wrong-item installation |
| labor record | task/tech, planned/actual hours, rates, source, billing vs nonbillable | job costing |
| part installation/removal | task, physical position, part ref or unknown label, date/mileage, actor, evidence | fitment feedback |
| repair outcome | resolved/improved/unchanged/untested, confirmation method, follow-up date | strengthen evidence |
| return/core/warranty | reason, deadline, authorizations, shipping, expected credit, actual credit, status | recover costs |
| invoice and settlement | actual approved line items, cost/revenue adjustments, payment provider reference, export | reconciliation |
| garage event grant | owner approval, event/document visibility, receipt/export refs, expiry and revocation | controlled portability |

## Core state machines
Work order: draft → intake → inspecting → estimate_draft → awaiting_approval → approved → sourcing/parts_ordered → awaiting_parts → in_service → QC/ready → invoiced → closed; cancelled or reopened from allowed states with reason. Support parallel jobs/line states; a work order overall status is a projection, not all tasks share status.
PO line: draft → ordered → acknowledged → backordered or shipped → received → checked → installed / returned / unused / cancelled; preserve quantity splits.
Estimate: draft → sent → partial_approved / approved / rejected / expired → revised → reconciled. Changes after approval require change record and approval policy.
Returns: requested → authorized → shipped/collected → received → credit_pending → credited / refused / disputed. Core expected credit does not equal actual received.

## Dashboard modules
Today's jobs; vehicles waiting for parts; quote requests; stale offer flags; inbound POs and delivery ETA; returns/cores due; customer approvals; technicians' task queue; recent confirmed installations; role-limited profitability overview. Search across own jobs/parts only. Avoid a second customer-CRM before integration demand.

## Shop economic value
Time to source part, number of supplier calls, backorders, wrong returns, missed core credits, quote turnaround, days waiting on parts and rework are candidate measurable costs. Interview shops and record baseline before claiming improvement. Show vendor comparisons by landed cost and actual fulfillment with caveats. Expose export and integrations (CSV first, approved accounting/shop management API later); do not imply affiliation with software vendors.
Potential paid plan: a per-shop workspace with saved vehicles/job lists, team permissions, supplier sourcing, shared templates and export. Test per-tenant vs per-seat pricing; no invented pricing expectation. Affiliate/lead revenue can start only with actual terms and disclosure. For direct checkout confirm merchant of record, liability and payment/refund flow. Never rank by financial commission without clear disclosure and fitment relevance.

## Cost ledger definitions
Landed part cost = item purchase + actual inbound shipping + nonrecoverable fees − realized rebates/credits; refundable core deposits tracked separately until recovered or written off.
Estimated gross job margin = quoted net revenue − estimated parts/labor/other direct cost; actual margin uses actual net revenue and costs, not deposits or taxes collected for others; clearly define accounting treatment with shop accountant.
Return-related costs tracked reason-specific, including freight and restocking. Example only: estimate and realized values can diverge; no benchmark claimed here.

## Research and feedback loop
Invite 5–10 independent shops for workflow interviews and a small pilot. Ask each to walk through a recent hard-to-source part, a wrong-fit return, common supplier ordering sequence, estimate/approval handoffs, and which systems already hold customer records. Obtain permission for deidentified analysis. Use time-stamped pilot events and interviews to measure median quote turnaround, sourcing time, wrong-fit returns per completed part orders, on-time receiving, recovered core credits, active shops/week, job completion exports, conversion, contribution. Compare pre/post within similar work types; avoid causal claims from small samples. Incentivize accurate error reports, not favorable outcomes.

## Launch slices
P0: search + quote comparison + RFQ + saved job parts list + CSV export. One advisor, one organization, read-only approved vehicle configuration.
P1: scoped team access, simple work order/estimate, PO tracking, receiving, returns/core alerts, installation outcomes. Customer garage handoff.
P2: multi-branch, invoicing integration, APIs, warranty workflows, configurable procurement, conditional supply suggestions; only after paid retention.
P3: opt-in fleet maintenance and B2B catalog API if validated. Do not implement payroll, payment processing from scratch, surveillance or complete accounting suite.

## Failure cases and acceptance tests
Shop A cannot access Shop B's customer, document or job even with guessed URL. Quote cannot become a purchase unless selected version valid and fitment rechecked. Out-of-stock offer triggers reapproval. Wrong-fit return updates QA queue and linked claim, never erases original order. Technician's failed repair outcome records unchanged/suspected, not success. Partial PO receives split quantities. Return/core credit counted when realized, not merely requested. Customer rejects one optional line without approving another. Grant revocation restricts future access; previously authorized shop records remain governed by documented retention. Export reflects actual approved job and redacts private unrelated data.
