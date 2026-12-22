# Persistent Digital Garage — consumer product and vehicle lifecycle spec

## Why this exists
A typical owner does not need to buy parts every day. The garage is the place they maintain the vehicle between purchases. Each legitimate interaction improves context for future browsing, and a well-maintained, user-controlled service record can remain useful during ownership changes. It should work even if all sellers disappear tomorrow. Avoid turning it into an advertising profile.

## User journey
1. "Add vehicle" without registration for session-only shopping; encourage account only to save.
2. VIN decode with explicit purpose, or manual make/model/year/configuration; display decoded values and ask confirmation. Allow nickname and user-selected image. Resolve conditionally missing variants later.
3. Create VAIL vehicle instance (private); associate one catalog configuration if known, or partial scope. Show source of identity and ability to correct. Never require plate, exact location, contacts, or full VIN to browse generic compatibility.
4. Ask mileage/units and date only when needed; mark reading as user reported. Add optional purchase month and preferred shop.
5. Generate a vehicle dashboard with verified recall links, maintenance schedule from appropriate approved service data, compatible parts, current projects, recent ledger events and alerts. No guessed schedule.
6. Browse a component from dashboard, carry vehicle context across every page. Fitment badge with required filters; search product number or symptom.
7. Add to project or wishlist, set price/availability alerts. Compare supplier offers and request hard-to-find item.
8. When ordering/repairing, add receipt or service event, install date and mileage. Suggest extracting MPN and totals from OCR; user confirms every field. Link actual purchased part when available; preserve part record if no marketplace purchase.
9. User or authorized repair shop updates outcome: resolved, improved, unchanged, not tested. Capture evidence level and linked replacement/remove events.
10. Vehicle can be sold, archived, restored, or transferred with recipient consent. Export sanitized vehicle history separately from personal receipts, contact info and account records.

## Dashboard information architecture
- Garage overview: active vehicle switcher, cards for all cars, identity completeness, add vehicle.
- Vehicle page: hero verified representative photo or user-uploaded photo, make/model/year/configuration, nickname, current mileage with date, exactness indicator.
- Maintenance: upcoming, due, overdue, unknown. Source interval (time/miles), last completed evidence, next due in both applicable dimensions; explicit conditions and custom reminders. No generic interval represented as OEM.
- Timeline: chronological service events, repairs, inspections, parts installed/removed, documented modifications, estimates, recalls noted, mileage entries, warranty events. Filters by component/date/type. Corrections append new event and reference previous record; timeline displays corrected state.
- Installed configuration: factory configuration plus dated modifications, tire size, option changes and relevant overrides. Modification can invalidate previous fitment claims. Never assume all modified dimensions from one part.
- Parts & projects: lists by vehicle and project; each item records desired quantity, confirmed match, alternatives, priority, saved offers, budget estimate/actual.
- Health research: symptoms logged by user, contextual diagnostic knowledge, links to qualified service. No AI "health score" implying vehicle safe to drive, no automated diagnosis from a noise or DTC.
- Documents: private receipt, invoices, approved reports, repair photos, warranty documents; searchable extracted metadata with manual correction. Private signed URL, file scan and restricted access.
- Cost ledger: authorized user-entered spend by vehicle/maintenance/repair/modification, parts/labor/tax/shipping, date and currency, source/confirmed status. Distinguish estimates vs actual; no inferred resale value.
- Alerts: opt-in reminder windows, channel, quiet hours, recall notifications as available, back-in-stock, price threshold, warranty expiration, maintenance. Digest/de-dupe, unsubscribe, ability to mute specific vehicle. Do not imply a comprehensive real-time safety alert guarantee.
- Vehicle passport: permissioned report export with title/configuration, verified or reported mileage on date, service event types, selected photos/parts, evidence and gaps, generation timestamp, QR to short-lived share link. Not a title record or proof of ownership. Recipient can verify only authorized information.
- Sharing: family viewer/editor, temporary shop access, export for prospective purchaser; grant narrow permissions, expiry, revoke, audit. Do not disclose prior-owner contact or raw private documents.
- Archive/delete: export first if requested, delete private content and grants consistently per retention/legal obligations. If shared with shop, clearly separate platform owner records and shop's independent required records.

## Minimum viable garage
Save vehicles (manual/VIN-assisted), edit/confirm config, context switcher, vehicle-filtered search, saved parts, basic dated mileage and service log, simple reminders and safe private access. Second slice: receipt upload/structured extraction, project lists, price alerts and invoice links. Third: professional permissions, maintenance sourced data, installed parts compatibility, transfer/passport. Do not build telematics, insurance/rating or prediction models before core retention is shown.

## Roles
Anonymous: session context only.
Owner: full private vehicle account management, consent, export and grant.
Co-owner/family: explicit view/edit scopes, not automatic access to sensitive receipts.
Shop tech: read selected vehicle config, write service observations to assigned job only.
Service advisor: scoped vehicle and job, can request access, can submit service event for approval.
Public: approved anonymized catalog content only.
Admin: scoped support access, audited; not broad casual access.

## Data entities
vehicle_instance, vehicle_identity_claim, vehicle_configuration, account_vehicle_role, ownership_period, garage_vehicle_settings, mileage_reading, service_event, installation_event, modification_event, project, project_item, private_document, document_extraction, maintenance_rule, maintenance_reminder, alert_subscription, notification_log, share_grant, vehicle_export, evidence_record.
Service event: stable event_id, instance_id, type, occurred_at, recorded_at, actor+role, mileage/unit/observed_at and source, related work order, part_id nullable, quantities, position, cost line references, currency, evidence, visibility, provenance, revision status, outcome and confidence. Store no financial information on public VAIL lookups.

## Critical edge cases
- Same VIN entered by two unrelated accounts: no other account exists disclosure; resolve ownership only via privacy-preserving consent/manual support. Catalog configs can be shared, private logs cannot.
- VIN invalid/nonstandard/older vehicle: manual route; no fake decode.
- Car sold: revoke owner's share links and shop grants when appropriate; transfer user-selected vehicle-specific history to new owner only after explicit consent/identity verification; never transfer personal receipts automatically.
- Mileage drops: mark conflict (unit conversion, replacement odometer, erroneous input), preserve reading and review; no silent correction. Keep mi/km normalized and source.
- Replaced engine, aftermarket suspension or brakes: create modification event, mark affected fitment context conditional; validate new compatibility separately.
- Split/merged model data: keep vehicle instance stable and resolve configuration pointer with audit.
- Receipt AI reads personal info: avoid unnecessary extraction, no public exposure, editable fields and secure handling.
- Unavailable alerts or stale schedule: display unknown/last checked, never fabricate a due date.
- Shared vehicle: enforce permissions server-side per entity, not just hidden UI buttons.

## Data quality and retention metrics
Activation = users completing useful vehicle profile / garage starters.
Search-to-fitment completion = vehicle searches with adequate applicable configuration / vehicle searches.
30/90-day returning garage users by cohort; saved-vehicle users vs anonymous conversion; alert opt-in and useful click/lead conversion; installation outcome submissions; maintenance event count per active vehicle (not a target to inflate); notification unsubscribes; access-control incidents; correction rate.
Track consented, aggregated product analytics and event versions. Don't collect hidden cross-site identity. Retain only what service needs.

## Test flows
Manual + VIN routes; switch vehicle with an incompatible cart; two users add same VIN privately; install/removal updates garage; add undated receipt; duplicate OCR/event; transfer approval and revocation; stale alert; owner deletion; one tenant attempts guessing another document URL; mileage mismatch; incomplete config; keyboard/mobile navigation.
