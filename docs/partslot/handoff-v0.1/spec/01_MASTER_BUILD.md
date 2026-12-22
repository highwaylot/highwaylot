# MASTER BUILD SPECIFICATION — Automotive intelligence marketplace
Version 0.1 | 2026-12-21 | US-first planning assumption

## Handoff instructions for receiving AI/developer
You are implementing a system inside an existing marketplace repository, not making another disconnected storefront. First inspect the repo, existing DB migrations, authentication, search, seller accounts, checkout, payment integration, image storage, routes, tests and deployment. Produce a preserve/reuse/replace matrix; do not overwrite production data or expose credentials. Keep existing design language where possible. Separate demo fixtures from production. No destructive migrations without backup, review and rollback.

Read the entire package. Import seed data into a STAGING namespace only. The vehicle catalog lists model-family candidates, NOT exact model years, trim options or verified market presence. The component catalog lists component TYPES, NOT SKU inventory or exact fitment. Never create the Cartesian product of all vehicles and all parts. Publish only verified, relevant relationships. Convert external data into the canonical schema after checking license and data access rights. Never invent part numbers, model codes, suppliers, product availability, prices, diagnostic facts or vehicle photos.

## Product objective
The first question is “What do I need for MY car?” not “What is on sale?” Make identification, symptoms, fitment, discovery and sourcing a single coherent flow. The platform must be valuable before a single direct transaction takes place. A persistent owner garage is the consumer retention engine. A shop work-order desk is the professional retention engine. A normalized evidence ledger is the durable asset.

## Reference architecture (adapt to repository)
- Relational DB (prefer existing PostgreSQL if available) with UUID primary keys, foreign keys, transactions, uniqueness constraints and tenant-aware authorization.
- Existing object store or equivalent for assets and private documents; private uploads signed on demand; public approved images cached locally and attributed.
- Background worker queue for supplier/feed imports, VIN decoding, image ingestion, change detection, maintenance/recall notifications, and scheduled jobs; retry with exponential backoff, idempotency and a dead-letter queue.
- Search projection indexes published records (not primary source). Start with PostgreSQL full-text/aliases plus faceted indexing; add dedicated search only once measured demand requires it.
- Versioned service API; separately deployable adapters for external catalogs.
- Admin console with source freshness, failed jobs, review queues, merge/split suggestions, coverage, audit history and controlled publishing.
- Secrets manager, monitored costs, CI, reproducible migrations, backups and recovery drill. Avoid unnecessary microservices.
- DB data model: make → model family → market-specific generation → valid model year → configuration; independent vehicle instance associated to configuration; vehicle instance can have multiple ownership periods and installed-part events. Model year can cut across production date and generations.
- Separate category/type, catalog part, pack/kit, serialized physical part, supplier offer and marketplace listing. Distinguish OEM brand/manufacturer from retailer; a part number is manufacturer-scoped and versioned; GTIN is optional.
- Canonical identifiers and external ID aliases, never use a supplier's SKU as platform identity.
- Relational edges: part_fits_configuration (with required/excluded qualifiers); part_supersedes_part (directional); part_interchanges_part (conditional or proven); part_replaces_component_type; symptom_suggests_cause (evidence and applicability); repair_outcome_confirms_or_disconfirms_hypothesis. No implied transitive fitment.
- SOURCE: retain URL/authority, record identifier, timestamp obtained, permitted use, review status, hash/version and field-level evidence; do not republish copied protected articles/diagrams.
- Schema versioning; validated JSON input; normalized SI units plus original representation; currency and geography explicit; unknown is NULL, not zero, not “universal.”
- Device-neutral responsive UI with progressive disclosure, keyboard accessibility, readable contrast and actionable states; preserve filters and vehicle context between navigation and cart.

## Vehicle discovery flow
Make → Model family → Year → Generation (only if ambiguous) → Body → Trim → Engine/powertrain → Transmission → Drive → production date/option codes if required.
Provide VIN decode, manual selection, saved vehicle and free-text shortcuts. Do not require all fields when not needed; narrowing requests should be driven by the selected part. Region must be explicit. A VIN decode cannot by itself establish every factory option, retrofit or exact fitment. Ask for the missing option/build-date/part label; expose known unknowns. Selection can remain partial during research but conditional fitment cannot be sold as exact.

Four paths: (1) find named part, (2) identify by numbers or picture (OCR suggestion only, manual confirmation), (3) symptoms/diagnostic codes, (4) advanced specifications. One canonical part page, multiple seller offers filtered by vehicle. Information, exact matches, alternatives, condition, landed cost, source age, return policy and seller verification are differentiated. No offer? Request a part, subscribe to availability or widen to compatible alternatives explicitly.

## Launch coverage and inventory
Start with 3–5 of the P0 model families from seed file AFTER checking measured demand and supplier coverage. Pick two or three actual generation cohorts among those families, and 30–50 high-use component types; choose with repair shop input, not personal preference. Expand only where verified data and useful supply exist. P0/P1/P2 in seed is suggested research priority, not statistically measured demand or live inventory. Model-family names can overlap marketing submodels; resolve to the authoritative provider mapping; do not merge hybrid/EV trims without review. Historical and current models are mixed.

## Supplier ingestion and lifecycle
Discover authorized feeds/APIs from OEM catalogs, manufacturers, wholesalers/distributors, local shops, recycling networks and affiliate partners. Capture domain, partner identity, terms/data rights and contact, markets, supported makes/systems, import format, inventory cadence, order/return capabilities. An external URL on the internet is not authorization to copy its catalog. Direct-source inventory preferred; no browser anti-bot evasion. Offer freshness policy per partner; bulk 48–72h sweep for slow catalogs, near-real-time where possible for stock. Revalidation before checkout is mandatory. Disable stale prices/offers rather than asserting availability. Rank by compatibility confidence, total cost, condition, ETA, seller quality and return terms; disclose sponsored results.

Source candidate → reviewed permission → staging import → dedupe → reconciliation → QA → published → monitored → expired/suspended. Enforce item-level sync, tombstones for deleted listings and conflict queues. Maintain an authorized source adapter contract, sample files, mapping and integration tests; no hard dependency on a single merchant. Display comparison timestamps and stock uncertainty.

## Knowledge graph and SEO
Content record holds vehicle scope, component scope, symptom, operating conditions, plausible causes, source evidence, limits, diagnostic questions, urgency/when to seek qualified service and reviewer. Symptoms are not diagnoses; complaints are not defect prevalence. Avoid step-by-step hazardous repairs, bypasses, high-voltage or safety-system instructions. A DTC is a clue, not a replacement recommendation. Generate useful pages only when unique evidence and matching scope exist. No thin index pages or faceted crawl traps; canonical URLs, sitemap partitioning, internal links, breadcrumbs and appropriate product/offer structured metadata; do not mark fake price/rating/stock. Exclude unverified, private, filter-only and empty pages from indexing until useful. Show data date, author/reviewer and corrections. Partner permissions and referential confidence gates take priority over SEO page count.

## Seller journey
Seller identifies part by existing ID/manufacturer+MPN, selected category or OCR label; suggest base fields and allowed attributes, image requirements, possible vehicle matches and known condition. Seller confirms edits; fitment assertions go to evidence review. Required: inventory quantity, condition/wear/defect notes, marketplace/seller SKU, fulfillment location at appropriate granularity, delivery estimate, return terms, price/currency, tax/shipping/core-charge handling and rights to images. Used parts may need donor configuration evidence without public full VIN. Do not accept high-risk or legally restricted parts into transactions until category-specific verification, product safety, policy and logistics counsel review. Never auto-publish an AI prediction.

## Specs hub
Schema by type with name, unit, datatype, allowed values, min/max validation, synonyms, applicability and mandatory-for-exact-fit flag. Common position: front/rear, vehicle left/right from seated driver orientation, inner/outer. Example brake rotor: diameter (mm), nominal thickness (mm), overall height (mm), center bore, bolt pattern, vented/solid; match from documented OE specification and qualifiers, not size alone. Headlamp: side, body/facelift, market, adaptive vs fixed, bulb/LED technology, connector/module inclusion; no image-only fitment. Battery: technology, group size, dimensions, terminal orientation and vehicle charging requirements. Wheel: diameter, width, bolt pattern, center bore, offset, load rating, verified vehicle clearance. Electrical: rated voltage, connector pin count/keying, programming needs. EV/ADAS equipment requires professional verification and category gating.

## Trust and safety
Verified seller onboarding, identity/business validation appropriate to role, fraud/risk signals, transparent dispute and refund workflow, accurate condition declarations, buyer support and order tracking. Scope payment processing to a compliant provider; don't store raw card details. Define return freight, core-charge, partial delivery, cancellation, warranties, funds flow and chargebacks before launch. Consider jurisdiction-specific legal/accounting/product liability review. Authentication, MFA for shops/admins, least privilege, rate limits, encryption, tenant isolation, immutable audit trail, data retention and deletion controls, monitoring and incident response. No user telemetry beyond meaningful service data without a documented purpose and permission.

## Acceptance criteria
1. Exact vehicle configuration cannot be silently inferred from a partial input; changing vehicle context triggers fitment recheck of cart and saved lists.
2. A category record cannot masquerade as a product listing. A fitment row cannot be published without qualifying evidence; a conflicting source causes review.
3. Reimporting same source file is idempotent; partial import failure cannot corrupt live data; failed sources have visible status.
4. Vehicle's garage ledger survives account changes and approved ownership transfer without disclosing prior personal history.
5. Two independent shops may not access each other's customers/jobs even if they decode the same VIN.
6. A vehicle, category and offer have stable canonical IDs across renaming, while external aliases can be updated.
7. No seed fixture, synthetic price, unverified image or fake seller visible in production.
8. User can complete core search and seller inquiry on mobile and keyboard without losing context.
9. Report measurable end-to-end funnel, last-verified inventory, fitment error rate, accepted requests, and unit contribution.
10. No offer is impossible to expire or retract; all unsafe attribution/stock/fitment claims have correction paths.

## Execution order
A. Audit and decision log → B. backup / migrations / import staging → C. source rights and fitment pilot → D. search / part offer UX → E. garage → F. lead/RFQ workflow and returns → G. mechanic workspace → H. approved SEO and distribution → I. measurement, scaling, licensed APIs. Build in vertical slices using real approved examples. Review the priority ledger before adding features.
