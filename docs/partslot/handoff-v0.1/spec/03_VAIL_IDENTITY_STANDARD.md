# VAIL v0.1 — Vehicle Asset & Identity Ledger
Proposed working name, not a registered industry standard or cleared brand. Check names/trademarks before marketing. Build as a proprietary extension and interoperability layer, not a replacement VIN system.

## The thesis
ACES exchanges fitment; PIES exchanges product attributes. NHTSA vPIC helps identify vehicle specifications from VINs. None of these is intended to be this marketplace's complete owner-permissioned history of events, seller offers and repair evidence. VAIL supplies platform identity, joins externally licensed identifiers, and records consented events and provenance over time. It should be useful to owners, sellers and shops, regardless of data vendor.
- One vehicle configuration ID can relate to thousands of vehicle instances; never confuse make/model/trim with an individual car.
- A vehicle instance is physical; a garage membership is ownership/access. One person can own multiple vehicles; the same physical vehicle may have successive or overlapping legal/household ownership claims.
- A part class is a conceptual category; a part ID is a catalog record; an offer ID is a commercial record; a physical serial ID is optional and distinct.
- The service ledger records what was observed, by whom, when and with which evidence; it is not a claim of official registration, ownership, roadworthiness, or full service history.
- The proprietary advantage is consented quality and history—not trapping users or asserting monopoly over public vehicle identifiers.

## Namespace and identifier construction
Use UUIDv4 or equivalent opaque, immutable 128-bit internal keys. Create human-facing random tokens server-side using cryptographic randomness, with unique DB constraint/retry. Proposed display form: VAIL-[kind]-[16 uppercase Crockford base32 characters]. Optional check symbol after a dash (define algorithm/version before launch); never communicate timestamp or identity in token. Tokens are locator IDs, not authentication credentials.
Kinds:
- VC = vehicle configuration (public catalog)
- VI = vehicle instance (private)
- MF = model family (public catalog)
- CT = component type (public catalog)
- PT = catalog part (public if approved)
- PI = serialized physical part when traceable (private as appropriate)
- FT = fitment relationship / assertion
- OF = supplier offer
- SP = supplier account/organization
- EV = event
- WO = work order (private)
- RF = request-for-quote (permissioned)
- AS = asset
- SR = source record
Illustrative masked format only: VAIL-VI-[opaque-random-ID]. Never issue a token in this package as a real ID. External provider ID stored in alias table: namespace, entity_kind, external_id, external_version, value scope, first/last seen, rights, evidence, current. Unique keys per namespace and scope. Never derive public token from VIN, hash of VIN alone, registration, owner ID or email.

## Market tags vs identifiers
A tag is searchable metadata, not identity. Tags change without changing the underlying ID. Use type:value structure, registered namespace and canonical slug with aliases:
- geo:us, generation:provider-model-code (only when verified), powertrain:ice/hybrid/phev/bev, system:brk, category:brake-rotor, part-condition:new/remanufactured/used, fitment:verified/conditional/unverified/rejected, fulfillment:ship/pickup, seller:authorized/independent/recycler (when confirmed), source:oem/licensed/manufacturer/seller/owner/shop, evidence:documented/reported/inferred, availability:in-stock/limited/backorder/unknown, service:installed/removed/repaired, lifecycle:active/superseded/archived.
- Tags must carry definition, owner, version, allowed entity kinds, controlled values, visibility/public eligibility and deprecation policy.
- Search-friendly public tags encode verified broad configuration details, not an individual's ownership, maintenance spend, full VIN, mileage or private location.
- Rare combinations can re-identify. Publish aggregates only with meaningful cell thresholds (e.g., proposed minimum 20 independent vehicles, validate and raise where necessary), suppress rare combinations, remove identifiers and apply privacy review. Do not publish a user's driving patterns, location, private records or vehicle history by lookup of a token.

## Standards interoperability
External mappings:
ACES / VCdb → vehicle configs + qualifiers, fitment assertions; PCdb → component types; Qdb → conditions.
PIES / PAdb → part attributes, manufacturer identifiers, packaging data; Brand Table → brand aliases.
vPIC → decoded vehicle identification / available manufacturer-supplied descriptors; only a partial config if fields absent.
Manufacturer catalogs → model codes, service part numbers, supersession and explicit fitment.
Authorized retailer feeds → offers not canonical fitment truth.
Shop proof → documented observations with scope; not automatically equivalent to OE authoritative data.
External mappings require contract and licensing checks. Ensure ability to export our own fields in CSV/JSON, and ACES/PIES adapters only where data access/rights/schema support are confirmed. Document version and backward compatibility. Do not scrape or claim compliance until validation. VAIL must support provider replacement without rewriting keys.

## Lifecycle event registry
PROPOSED event kinds:
vehicle.created; vehicle.identity_claimed; vehicle.configuration_confirmed; vehicle.configuration_changed; vehicle.mileage_observed; garage.vehicle_saved; garage.grant_issued; garage.grant_revoked; vehicle.ownership_transfer_requested; vehicle.ownership_transfer_accepted; part.listed; offer.updated; offer.expired; fitment.asserted; fitment.reviewed; fitment.conflict_found; fitment.corrected; inquiry.created; quote.received; order.confirmed; order.return_requested; order.return_resolved; service.reported; service.verified; part.installed; part.removed; service.outcome_recorded; service.outcome_corrected; document.attached; record.corrected; consent.changed.
Every event: event_uuid, schema_version, entity_ref, optional related refs, tenant_id, actor role, occurred_at (reported time), recorded_at (server time), source/evidence ref(s), correlation_id, idempotency_key scoped to source and tenant, visibility, purpose, revision/correction link, payload (validated by event kind), review state. Sensitive documents/info are referenced from access-controlled storage rather than copied into append-only event payload.
Use an append-oriented event log with transactional state projection. Correction references original, reason, time and authorized reviewer. Do not design “immutability” that obstructs privacy deletion: remove or anonymize personal payloads under a documented retention policy while retaining only non-identifying operational evidence when permitted. Sensitive audit trails restricted.

## Example record chain (fictional; not valid fitment)
A customer creates a manual vehicle; uncertain trim means config status partial. The private VI references a provisional VC. After VIN-assisted identification and user confirmation, config is resolved and a configuration-confirmed event is appended. A seller offer is linked to a catalog part PT. A fitment assertion references a licensed source and required qualifier. The shop records a repair event only when the owner grants access. The technician records installed part and outcome. If repair failed, record failure rather than promoting claim. The platform aggregates anonymized outcomes and can send conflicts for human review.

## Fitment assertion
Canonical fields: part_ref, configuration_ref or allowed configuration scope, qualifier expression (AND/OR and explicit exclusions), region, position, production date bounds, modification assumptions, evidence_ref, reviewer, status, valid_from/to, claimed_at, checked_at. State: draft → in_review → verified / conditional / rejected / conflicting → retired. Owner or shop anecdote remains reported evidence until independently reviewed. Require actual identifiers and source evidence; never invent "percentage confidence" from AI.
Expose user-facing explanation of verified exact/conditional/no evidence/conflict. Exact match requires required attributes known and true; conflicting claims block badge automatically. Never substitute parts just because they share a number substring or picture.

## Public and private interface
Public: /vehicles/{model-slug}/{approved-generation-slug}; /parts/{part-slug}; /knowledge/{approved-slug}. Stable canonical IDs and redirects behind slugs; do not publish instance IDs or VINs.
Private: /garage/{VI}, /shops/{tenant}/jobs/{WO}; tenant-scoped API checks object permission at every endpoint, including files and exports. QR passport uses separately generated high-entropy short-lived share link with explicit selected content, revocation and audit, not the VI token itself. Do not offer public VIN search of garage records.

## Why this can become valuable
1. Normalizes catalogs so seller ingestion gets easier.
2. Captures actual data quality and repair outcomes as a compounding evidence asset.
3. Preserves continuity for owners and shops, improves repeat workflows.
4. Makes anonymous demand aggregation possible with consent and privacy safeguards.
5. Creates a portable, documented API specification that partners can adopt voluntarily.
6. Later, license aggregate/commercially reusable catalog intelligence, not private identity records.
Future: publish a versioned developer guide and sandbox with synthetic data, validate integration, audit permission rules, license clearly. Do not pursue formal industry standard status until external partners use it, validity and governance are proven, and independent adoption makes sense.
