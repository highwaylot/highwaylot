# AUTOMOTIVE MARKETPLACE — AI HANDOFF PACKAGE v0.1
Prepared 2026-12-21. Intended as developer/research input for the existing marketplace. US-first candidate catalog; geography and market launch priority are assumptions, not an approved product decision.

## Start here
1. Give the **entire ZIP** to the receiving AI/developer and direct it to read this file and AI_HANDOFF_PROMPT.md first.
2. Inspect the existing repository and current database. Do not replace existing functionality blindly.
3. Read all six documents in spec/; review RANKED_ROADMAP.md together before authorizing changes.
4. Use catalog/catalog_bundle.json for machine-readable staging; CSV files are also available for conventional importing.
5. Open assets/reference_gallery.html with an internet connection for visual reference (source links/attributions remain available if previews fail). Use image_manifest.csv/json to connect references to seed IDs. Direct remote download was unavailable, so original photos are NOT embedded or bundled. All remaining records have proposed image-search queries.
6. Validate source permissions, regional model data and actual fitment/supplier records before production. The eight CSV templates intentionally contain only headers.
7. Run build_catalog.py from its original folder to reproducibly rebuild the staging files from provided seeds; Python 3 stdlib only.

## What is included
- 466 vehicle-family / named model and submodel candidates across 46 makes (some need authoritative provider normalization; not 466 verified vehicle configurations).
- 515 component-type candidates grouped in 24 systems. Not SKU listings.
- 11 selected online photo references: 8 actual vehicle examples and 3 component examples; creator, license and source pages included. The photos are representative and not exact fitment proof.
- 50 ranked longevity/viability work items with why, implementation and success gate.
- Detailed digital garage, VAIL identity/event architecture, professional mechanic workflow/ledger, visual enrichment guide, sourcing and system build roadmap.
- Machine-readable CSV and JSON, source registry, import templates, regeneration script and proposed JSON data contract.

## File map
- AI_HANDOFF_PROMPT.md — paste-ready instructions.
- RANKED_ROADMAP.md and ranked_roadmap.csv/json — revisit and prioritize implementation.
- spec/01_MASTER_BUILD.md — product, architecture, data, marketplace, SEO, safety and tests.
- spec/02_DIGITAL_GARAGE.md — persistent vehicle ownership and service history product.
- spec/03_VAIL_IDENTITY_STANDARD.md — proposed private physical identity/public catalog IDs, tags, audit events, external mappings and privacy.
- spec/04_MECHANIC_LEDGER.md — shop workflow, work order/estimate, RFQ, PO, returns, and data/role ledger.
- spec/05_MODEL_AND_IMAGE_GUIDE.md — model-by-model enrichment and visual assets.
- spec/06_SOURCE_REGISTRY.md — researched official data, vendor leads and market references.
- catalog/vehicles.csv; component_types.csv; system_categories.json; catalog_bundle.json; templates — candidate records.
- catalog/data_contract.json — proposed schema and publish gates.
- assets/image_manifest.csv/json; reference_gallery.html — source-backed online photo reference.
- counts.json — counts from generation; build_catalog.py & source text files — reproducibility.

## Critical boundaries
The program has **zero verified SKU inventory, offer or exact fitment assertions**. It does not claim complete lists of available cars, vendors, parts, colors, years, engines, trims or generations. It deliberately does not create synthetic inventory or automotive fitment. Candidate names may need merging/splitting against licensed source IDs. All source records must be checked at implementation time. Photo previews require network access and were not tested as loaded images here. VAIL is a provisional proposed name; not an industry standard, trademark clearance or legal registration. Before launch get appropriate data licensing, marketplace legal/compliance, product liability and payment review. Work order and garage use cases are specifications, not implemented software.

## Definition of done for initial receiving AI
Planning first: report code reuse, sources and permission status, source-of-truth schema, staged import impact, pilot demand and coverage assumptions, proposed first vertical slice and measurable acceptance checks. Keep all draft data hidden from live users; no fake products. Then implement approved slice with tests and reviewed actual catalog data. Expand only after proof.
