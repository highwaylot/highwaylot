# Ranked implementation ledger

Proposed strategic ranking (not market research scores). P0 = must before launch, P1 = first useful product, P2 = improve retention/operations, P3 = scale, P4 = later experiments. Re-rank after pilot evidence. Some foundational items run in parallel.

## 1. Customer/job problem validation — P0
**Action:** Interview owners, specialists and 5–10 independent shops; pick a repeat problem with evidence.

**Why:** Stop building a broad catalog without demand signal.

**Gate:** Discovery interviews; actual search tasks and willingness to switch

## 2. Catalog rights and authorized supply — P0
**Action:** Secure pilot data rights, offer feeds and contact 3–5 viable suppliers.

**Why:** No reliable data or legal display means no business.

**Gate:** Written permission/terms; meaningful pilot SKU coverage

## 3. Canonical data and interoperability — P0
**Action:** Implement normalized entities, ACES/PIES maps, provenance, staging and stable IDs.

**Why:** Avoid expensive rearchitecture and false fitment.

**Gate:** Validated import; conflict and dedupe tests

## 4. Exact fitment and safety gates — P0
**Action:** Evidence-backed qualifiers, rejected/conflicting states, manual review, risky-category restrictions.

**Why:** Trust and wrong-part costs determine viability.

**Gate:** Zero fabricated matches; measure wrong-fit returns

## 5. Deep initial vehicle cohort — P0
**Action:** Select 3–5 candidate families and 30–50 part types based on observed demand and supply.

**Why:** Depth beats a giant empty marketplace.

**Gate:** Pilot coverage report; successful real tests

## 6. Source freshness and fail-safe expiry — P0
**Action:** Implement offer verification, expiry and retry, stock checks before purchase.

**Why:** Stale prices or ghost inventory destroy trust.

**Gate:** Stale-offer rate and sync reliability

## 7. Reuse existing marketplace code — P0
**Action:** Repo audit, backup, auth/roles, migration plan, preserve useful UI and checkout.

**Why:** Avoid regressions and duplicate systems.

**Gate:** Inventory and audit report; clean rollback

## 8. Security, privacy, and user ownership — P0
**Action:** Tenant isolation, least privilege, MFA, retention, private VIN and document handling.

**Why:** Leak or fraud could end platform.

**Gate:** Authorization tests; deletion and recovery test

## 9. Search/UI funnel — P0
**Action:** Manual/vehicle-aware queries, VIN-assisted route, part labels, aliases and conditional fitment.

**Why:** User needs correct answer quickly.

**Gate:** Search success; median time to match

## 10. Seller and buyer trust terms — P0
**Action:** Verification, condition, dispatch, return, core, warranty, disputes, category policy.

**Why:** Returns and liabilities can erase margin.

**Gate:** Documented policy and audited listings

## 11. Unit economics and metrics — P0
**Action:** Model net revenue minus variable costs; set pilot thresholds using real data.

**Why:** GMV is not profit; avoid growth at a loss.

**Gate:** Positive contribution path; attribution

## 12. Database reliability and admin tools — P0
**Action:** Staging, record approval, corrections, backups, restore, change audit, operations monitoring.

**Why:** Maintainable by small team.

**Gate:** Restore drill; rollback; review queue

## 13. Source and photo review process — P0
**Action:** Verify each asset scope, license, author, rights and display attribution.

**Why:** Protect data integrity and content rights.

**Gate:** No unapproved publishing

## 14. Persistent digital garage MVP — P1
**Action:** Saved vehicle, timeline, vehicle-aware search, reminders and lists.

**Why:** Retention independent of shopping.

**Gate:** Activation and returning cohort

## 15. Reverse marketplace/RFQ — P1
**Action:** Unserved requests, supplier quotes, no private info leaks, expiration.

**Why:** Marketplace liquidity before every seller lists.

**Gate:** Matched request and response time

## 16. Supplier outreach and onboarding — P1
**Action:** Simple feed schema, seller autofill, conditions, verification and support.

**Why:** Reduce supply-side friction.

**Gate:** Time to first vetted offer; active suppliers

## 17. Mechanic parts desk — P1
**Action:** Job context, sourcing, comparison, RFQ and export.

**Why:** Prove frequent B2B demand without CRM replacement.

**Gate:** Weekly active shops; time to quote

## 18. Fitment feedback and corrections — P1
**Action:** Capture failure, returns and qualified repair evidence with review.

**Why:** Proprietary data compounds.

**Gate:** Useful verified corrections per cohort

## 19. Source-based diagnostic knowledge — P1
**Action:** Symptoms, DTCs, cause uncertainty, review, primary evidence and safe escalation.

**Why:** Capture symptom intent while protecting users.

**Gate:** Useful pages; research-to-search conversion

## 20. SEO technical architecture — P1
**Action:** Canonical URL, index gating, approved schema, sitemaps, speed and mobile accessibility.

**Why:** Acquisition without thin content penalties.

**Gate:** Index quality, qualified organic conversions

## 21. Alternative acquisition channels — P1
**Action:** Enthusiast groups (permission), partner referral, email opt-in, useful garage tools.

**Why:** Reduce search dependence.

**Gate:** Acquisition channel mix and repeat visits

## 22. Supplier comparisons and landed cost — P1
**Action:** Include condition, shipping, return, warranties and source time.

**Why:** Differentiate from listing dumps.

**Gate:** Offer comparison success and orders

## 23. Marketplace commercial/legal design — P1
**Action:** Choose lead/affiliate vs direct, merchant of record, tax/refund/provider review.

**Why:** No unsupported financial or transaction structure.

**Gate:** Contract and payment flow review

## 24. Case and incident support queue — P1
**Action:** Repair claims, data errors, chargebacks, seller disputes, correction SLA.

**Why:** Trust survives failures.

**Gate:** Time to resolution

## 25. Structured type-specific specs hub — P1
**Action:** Typed attributes and units, synonyms, required qualifiers, advanced search.

**Why:** Supports unusual components and accurate filters.

**Gate:** Schema completeness; false-filter rate

## 26. Photo gallery and model recognition — P1
**Action:** Real representative gen photos and correct exact-part assets.

**Why:** Reduce confusion without misleading evidence.

**Gate:** Approved image coverage

## 27. Shop workflow and quote approvals — P1
**Action:** Team access, estimate lines, approvals, PO receiving, actual outcome.

**Why:** Recurring paid use and auditable work.

**Gate:** Job/estimate conversion and adoption

## 28. Price and inventory alerts — P2
**Action:** Per-vehicle part alerts, opt-in and stale suppression.

**Why:** Pull customer back when useful.

**Gate:** Opt-in and useful alert conversion

## 29. Returns/core/warranty ledger — P2
**Action:** Track deadlines and actual credits, reasons, affected fitment.

**Why:** Reduce shop losses and improve intelligence.

**Gate:** Recovered credits; repeat problems

## 30. Data quality dashboards — P2
**Action:** Mapping gaps, conflicting claims, coverage by cohort, source health.

**Why:** Scale review rather than manual hunting.

**Gate:** Review aging and source SLA

## 31. Garage documentation and share grants — P2
**Action:** Receipt extraction with manual review, private documents, owner and shop authorization.

**Why:** Make service history practically useful.

**Gate:** Saved events, access audit

## 32. Vehicle passport and ownership transfer — P2
**Action:** Redacted user-controlled export and expiring share links.

**Why:** Lifecycle continuity and voluntary portability.

**Gate:** Successful transfers; zero unauthorized sharing

## 33. Local fulfillment — P2
**Action:** Authorized pickup, lead time, region filters and verified vendor availability.

**Why:** Solve urgency and complement online supply.

**Gate:** On-time local fulfillment

## 34. Lifecycle maintenance and recall signals — P2
**Action:** Only sourced rules; caution around reporting and coverage.

**Why:** Useful preventive retention.

**Gate:** Correct reminder and recall links

## 35. Shop software integration — P2
**Action:** CSV first, then approved APIs based on pilot demand.

**Why:** Avoid duplicate data entry and reduce churn.

**Gate:** Adoption and sync success

## 36. Financial operations — P2
**Action:** Reconcile actual revenue, refunds, fees, taxes and partner statements.

**Why:** Manage real business cash flow.

**Gate:** Monthly reconciliation

## 37. Accessibility/localization — P2
**Action:** Mobile performance, correct units, accessible forms, market-specific terminology.

**Why:** Usability and readiness for expansion.

**Gate:** Accessibility test pass; page speed

## 38. Counterfeit and condition controls — P2
**Action:** Evidence-based seller moderation, risk flag review and genuine used-item photos.

**Why:** Avoid harmful or deceptive listings.

**Gate:** Dispute rates and review time

## 39. B2B plans and willingness-to-pay tests — P3
**Action:** Validate paid shop features and small pilot cohorts.

**Why:** Recurring income only if value is demonstrated.

**Gate:** Paid renewal and unit contribution

## 40. Vendor-neutral developer API — P3
**Action:** Versioned schema, auth, rate limits, data rights and documented exports.

**Why:** Potential platform infrastructure business.

**Gate:** Approved third-party pilot integration

## 41. Anonymized demand analytics — P3
**Action:** Aggregate sufficient cohorts, suppress rare combos, review consent and licensing.

**Why:** Useful market signal without trading identity.

**Gate:** Actionable aggregate insights

## 42. Interchange and supersession expansion — P3
**Action:** Human-reviewed directional and conditional edges, multi-market differentiation.

**Why:** Hard-to-find parts advantage.

**Gate:** Verified successful substitutions

## 43. Multi-branch and fleet features — P3
**Action:** Tenant hierarchy, scopes, fleet service continuity.

**Why:** Higher-frequency expansion if validated.

**Gate:** Pilot commercial contracts

## 44. Geographic and EV expansion — P3
**Action:** Market-specific fitment, local rules, safety controls and supplier availability.

**Why:** Growth after proving core unit economics.

**Gate:** Market-specific readiness

## 45. White-label and commercial data licensing — P4
**Action:** License only rights-cleared aggregated/proprietary product data.

**Why:** Potential high-leverage revenue; prove demand first.

**Gate:** Rights audit and signed paying pilot

## 46. Predictive recommendations — P4
**Action:** Only validated evidence, calibrated uncertainty, no safety assurance.

**Why:** Possible optimization, not a launch need.

**Gate:** Validation against held-out outcomes

## 47. Industry consortium/taxonomy adoption — P4
**Action:** Publish VAIL docs, license neutral interfaces, obtain independent adoption.

**Why:** Formal ecosystem positioning after evidence.

**Gate:** External users and governance

## 48. Advanced visualization/AI photo matching — P4
**Action:** Use real verified assets and suggestion-only OCR/visual recognition.

**Why:** Lower listing friction but not proof of fitment.

**Gate:** Measured accuracy and human review

## 49. Telematics/fleet monitoring — P4
**Action:** Explicit user permission, privacy analysis and value validation before any collection.

**Why:** Potential feature with high privacy burden.

**Gate:** Clear approved use case

## 50. Native apps/loyalty rewards — P4
**Action:** Only if web active users and recurring flows justify spend.

**Why:** Additional channel; not core defensibility.

**Gate:** Retention lift and measured economics
