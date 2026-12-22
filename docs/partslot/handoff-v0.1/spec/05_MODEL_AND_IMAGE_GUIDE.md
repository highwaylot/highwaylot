# Model-by-model catalog guidance and visual distribution
The seed catalog is intentionally broad and not a claim of complete market fitment. Start with the US as a provisional geography; document other markets separately. Model-family candidates are editorial seed names. Never publish a year or generation range, engine, trim, parts fitment, inventory or interchange based solely on this list or an image.

## Model enrichment protocol (repeat for every family)
1. Resolve make, marketing name, aliases, external provider IDs, US market availability and vehicle class from authoritative sources. Identify retired names, regional aliases, submodels and rebrands. A photo title does not verify year-range applicability.
2. Enumerate available model years from licensed catalog and government VIN data; confirm generation dates/market/facelift from manufacturer sources. Do not assume globally aligned generations or calendar-year equivalence.
3. Under each valid generation/year, enumerate body, trim, powertrain code, fuel system, transmission, drive, relevant dimensions, production date, emissions region, option packages and factory build criteria. Use provider config IDs. Allow unknown fields and collect proof; NEVER fabricate combinations.
4. Identify parts systems that actually exist on that configuration. Example: EV vehicle should not inherit a traditional ignition or exhaust catalog. Select types via confirmed applicability, not global cross-product.
5. Resolve manufacturer-scoped part numbers and supersessions through approved sources. Link each exact configuration/part pair via requirements/exclusions and evidence.
6. Confirm supplier offers for part identifiers and conditions, not title similarity. Keep offer valid times.
7. Obtain rights-cleared photos for each representative generation and facelift where relevant. Do not infer trim or fitment from appearance.
8. Publish pilot model hub only when useful content and parts coverage pass QA. Add approved symptom/cause relationships with vehicle-specific evidence and responsible diagnostic guidance.
9. Track completion by family / generation / year / system: configs resolved, eligible parts, verified fitments, suppliers, approved images, indexable pages, last checked and gaps.
10. For each run produce import diff, unresolved list, source log and review queue; do not overwrite prior verified records without new evidence.

## Example family-specific enrichment cues (not verified fitment)
| Family | Ask/source-check these dimensions | Example parts discovery categories, not fitment |
|---|---|---|
| Toyota Camry | model year, market, body, engine/hybrid vs ICE, facelift, transmission | consumables, brake, cooling, lighting |
| Toyota Corolla | sedan/hatch/wagon distinction, year, engine/hybrid, market | filters, ignition where applicable, suspension, body |
| Toyota RAV4 | generation, fuel/powertrain, AWD/FWD, option package, market | brakes, hubs, suspension, filters where applicable |
| Toyota Tacoma | generation, cab, bed, wheelbase, engine, axle/drivetrain, towing package | driveline, towing, suspension, exterior |
| Honda Civic | generation, body, engine, performance variant, market | ignition where applicable, cooling, brake, lights |
| Honda Accord | year/generation, body type, engine/hybrid, production date | brakes, HVAC, engine service where applicable |
| Honda CR-V | generation, engine/hybrid, market, drivetrain | wheels, service, cooling, suspension |
| Ford F-150 | generation, cab/bed, engine, drive, axle, payload/towing options, brake package; Lightning separate | suspension, driveline, lighting, cooling, towing |
| Chevrolet Silverado 1500 | year/generation, classic/new-body split, cab, bed, engine, drive, brake and towing packages | truck exterior, front suspension, brakes, driveline |
| Jeep Wrangler | generation, two/four-door body, drivetrain, axle package, trim, modifications | steering, suspension, cooling, body |
| Subaru Outback | generation/year, engine, transmission, market and option codes | cooling, hubs, suspension, drivetrain |
| BMW 3 Series | chassis/market, sedan/wagon/etc, facelift, engine code, xDrive/RWD, option codes, brake package | cooling, filters, body/lighting, suspension |
| VW Golf | generation, market, body, engine, trim, transmission, option/PR codes as applicable | brakes, electric, engine types where applicable |
| Mazda CX-5 | year/generation, engine, turbo/non-turbo, drivetrain, market | brakes, cooling, filters, suspension |
| Tesla Model 3 | market, build date/revision, drivetrain, trim, approved service catalog | approved low-voltage and exterior categories, qualified EV service only |

These questions are research prompts, not declarations that every variation exists.

## Image architecture
Three separable assets, each with appropriate evidence:
- Model family/generation reference photo: real manufacturer-authorized or licensed photo of exact pictured variant, front 3/4, neutral backgrounds where possible; use one per displayed generation. Add rear 3/4 and side where useful. Label pictured year/trim/market if known; if only generation known, say so. Do not imply pictured car equals owner's exact vehicle.
- Catalog part image: manufacturer's licensed catalog asset tied to manufacturer+MPN. Include hero, label, connector, mounting surface, scale/dimensions when approved. Generic category imagery must say “representative component,” never be substituted as exact product.
- Listing/condition image: seller's actual item's image, defects and label/serial as appropriate; seller permission and moderation. Remove plate/addresses/people/owner-related data in uploaded copies where appropriate; preserve private original with consent/retention. Do not use generic photo to hide condition.
For exact catalog images prefer manufacturer-provided assets and rights-cleared actual photographs. AI-generated visuals can illustrate category navigation only when distinctly labeled; never for evidence, exact shape, condition or fitment.

## Asset pipeline
Discover → review license/rights/author → verify subject against model or MPN → fetch permitted source → scan/type/size validation → calculate content hash → retain original rights metadata → produce responsive derivatives → asset review → publish with attribution → monitor/revoke when required.
Do not hotlink third-party sources in production. The included gallery uses reference URLs as a research preview only; network fetches were unavailable in this work environment, so no original photo bytes are bundled. The manifest includes source pages and attribution for selected samples. The receiving AI should obtain each approved asset and record local storage URI before production. Use asset search queries in the catalog for remaining families/component types, never attach guesses. If the source license has share-alike or attribution terms, comply with license for derivatives, include author/license/source/changes; re-check live source and terms. Never infer blanket permission from search thumbnails. Do not embed a manufacturer's logo or press image without checking permitted usage.

## AI-ready assets object
asset_id, entity_type, entity_seed_id, approved_entity_id, scope (family_reference/generation_reference/category_reference/exact_part/seller_item), depiction, market, year, trim, view, source_page, source_filename, creator, license_name, license_url, attribution_text, changes, rights_review_status, subject_review_status, origin_url, local_storage_uri, media_type, size_bytes, checksum_sha256, alt_text, created_at, checked_at, visibility.
Use image manifest rows as source candidates ONLY. Store fallback as a neutral placeholder icon and alt (“Photo pending”) for anything unverified. Image quality QA: correct subject, no harmful mislabel, license, attribution, no watermarks stripped, no fake condition, enough resolution, accessibility, no sensitive identifying content.

## Website page-to-asset distribution
Family tile: approved family photo (label pictured variant).
Generation chooser: approved generation photo + actual model-year boundaries from external source; image helps visual recognition, not verification.
Parts category tile: generic licensed example.
Product page: exact MPN photo plus seller-specific listing photos.
Garage: user-uploaded or representative gen caption, privacy-protected.
Mechanic: actual item photos and private evidence, not public.
SEO result: only approved published image/structured metadata accurately matching page.
