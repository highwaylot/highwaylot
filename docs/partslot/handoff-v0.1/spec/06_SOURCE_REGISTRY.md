# Source registry and supplier discovery plan
Research checked 2026-12-21. These are entry points or potential integration/benchmark leads, not any claim of commercial agreement, access rights, verified per-SKU availability, or supplier approval.

| Source | Role | Link |
|---|---|---|
| Auto Care ACES | Fitment data standard and reference libraries | https://www.autocare.org/aces |
| Auto Care PIES | Product information data standard and reference libraries | https://www.autocare.org/pies/ |
| ACES 5.0 / PIES 8.0 release | Current data standards announcement as of research date; confirm schema/license before implementation | https://www.autocare.org/news/latest-news/details/2026/04/02/auto-care-association-releases-aces--5.0-and-pies--8.0 |
| NHTSA vPIC | VIN and manufacturer-reported vehicle specifications; rate-limited | https://vpic.nhtsa.dot.gov/api/ |
| NHTSA public datasets | Recalls, complaints, investigations, manufacturer communications; complaints are allegations, not diagnoses | https://www.nhtsa.gov/nhtsa-datasets-and-apis |
| eBay compatibility API | Example of structured fitment API; access/reuse subject to terms and supported category | https://developer.ebay.com/develop/api/sell/metadata_api/compatibilities/getProductCompatibilities |
| eBay Motors guide | Fitment-oriented marketplace benchmark | https://developer.ebay.com/api-docs/user-guides/static/trading-user-guide/ebay-motors-parts-accessories.html |
| RockAuto | Catalog competitor and sourcing lead to investigate, no presumed feed rights | https://www.rockauto.com/en/catalog |
| Car-Part.com | Recycled part search network, investigate permissions and partners | https://www.car-part.com/ |
| PartsTech | Professional ordering competitor/possible integration lead; validates workflow category but is strong competition | https://partstech.com/parts-and-tire-ordering-for-auto-repair-shops/ |
| Google Search spam policies | Avoid thin scaled pages and abusive scraped publishing | https://developers.google.com/search/docs/essentials/spam-policies |
| Google product markup | Eligibility and accuracy rules for product pages and shopping data | https://developers.google.com/search/docs/appearance/structured-data/product |
| MEMA 2026 aftermarket forecast | Market background; total sector includes service and is not our addressable revenue | https://www.mema.org/news/us-light-vehicle-automotive-aftermarket-expected-grow-52-2026 |

## Acquisition matrix
For EACH pilot vehicle generation and selected component type, work through:
1. OEM official dealer/catalog (manufacturers and verified authorized dealers) for OE identifiers and supersession.
2. Manufacturer aftermarket catalog/authorized distributors for exact MPN and claims.
3. Licensed catalog company or supplier data exchange for normalized fitment and product attributes.
4. Wholesalers, local independent suppliers and jobbers for availability and B2B quote workflow.
5. Recycling/salvage networks, local dismantlers and verified used listings for hard-to-find parts with donor context and explicit condition.
6. Authorized marketplace/affiliate APIs where allowed for additional offers. Do not reuse partner data outside permitted scope.
7. Repair organizations for installation validation, consented outcome reports and sourcing priorities.
Find/contact suppliers directly; negotiate approved access, frequency, dashboard/reporting, commercial terms, liability and escalation. Evidence of a company existing is not proof of availability for a specific component. Never mark "verified supplier for part X" until exact product identifiers, offer rights and current status are verified.

## Per-supplier research record
supplier_id; legal/display names; URL; organization/partner contact; region and shipping/pickup scope; categories; authorizations; catalog/feed format; terms URL and review timestamp; permitted data usage (internal matching/display/cache/redistribution/API/sponsored); access status; inventory cadence; price type; tax/shipping/core policies; return and warranty policies; source authority; part identifiers; exact offer records; operational reliability measures; source last checked and entity reviewer.
An empty template is provided in catalog/supplier_offer_template.csv. Leave unknown fields empty. NO automatic signup, customer contact or paid subscriptions without authorization.

## Ingestion contract
Use vPIC's documented API for discovery (e.g., GetModelsForMake and model-year variants listed in docs, DecodeVin with VIN provided privately and rate-limited). Verify endpoint and response against current docs at implementation. Do not manufacture data when access fails. Store only permitted source data and update provenance from response, with identity restrictions. ACES/PIES data may need licenses and paid subscription; obtain rights first. Source adapters preserve source IDs, version, import record counts, errors, timestamp and deterministic idempotency. Unknown should remain unresolved.

## Market gap
PartsTech and Car-Part.com already provide important portions of the desired workflow; eBay has established fitment. We cannot rely on basic parts search or aftermarket ordering as novelty. Differentiate through a combined owner-controlled garage, consumer-to-professional continuity, evidence provenance, easy unserved-demand RFQ, focused model coverage and meaningful repair/return feedback. Validate competitiveness with users, not vendor marketing statements alone.
