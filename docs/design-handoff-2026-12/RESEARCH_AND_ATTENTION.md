# Typography, reading behavior, and an ethical attention-study plan

## What the Ivy League comparison actually says

Institutional identities offer examples of cohesion, not a laboratory proof that one font increases conversion. Logo, display, print and UI fonts must be distinguished. Several institutions use differently licensed fonts and unit-specific guidelines; do not download or copy them into HIGHWAYLOT.

| Institution | Public reference | Transferable design principle |
|---|---|---|
| Harvard | https://www.harvard.edu/guidelines/wp-content/uploads/sites/10/2025/12/2025_11_24_Harvard_Graphic_Identity_Guidelines-1.pdf | Recognizable identity typography and limited families; clean sans-serif on web |
| Yale | https://yaleidentity.yale.edu/guidelines/websites | Distinct identity serif and readable web sans, disciplined hierarchy |
| Princeton | https://visualidentity.princeton.edu/ | Consistently governed accent and wordmark, independent of one hero design |
| Columbia | https://visualidentity.columbia.edu/branding | Distinguish formal display and web type |
| Cornell | https://brand.cornell.edu/downloads/merchandising/brand-guide-feb-2018.pdf ; https://cals.cornell.edu/faculty-staff/marketing-communications/resources/brand-guide/visual-identity/color-typography | Brand system can accommodate distinct units with governed choices; note first reference is a 2018 merchandise guide |
| Penn | https://branding.web-resources.upenn.edu/web-identity | Common web identity guidance and limited typography |
| Brown | https://engineering.brown.edu/resources/communications-creative-resources/logo-visual-identity | Engineering-unit examples of consistent serif/sans division (not universal campus rules) |
| Dartmouth | https://alumni.dartmouth.edu/communicating-your-class | Explicit font use and accessible alternatives (alumni guidance) |

Decision: Keep the actually approved self-hosted Geist Variable, not a university typeface or Inter. Use Nova scale and weight contrast; no new fonts. A single sans family can exhibit the discipline of a reference publication without copying its visual identity.

## Research evidence and its limits

- Nielsen Norman Group: https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/ and https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/ — scanning behavior varies with structure, content and task; descriptive, not a fixed universal path.
- Cornell-related research on click position bias: https://www.cs.cornell.edu/people/tj/publications/joachims_etal_05a.pdf — clicks are behavior, not an unbiased judgment of quality. Do not confuse placement effects with relevance.
- WebGazer at Brown: https://webgazer.cs.brown.edu/ — optional webcam-based gaze estimation technology, with calibration and accuracy constraints. This is a potential separate, explicitly opted-in usability study, not a required integration.
- WCAG 2.2: https://www.w3.org/TR/WCAG22/ — normal text contrast 4.5:1, large text 3:1, applicable non-text component contrast 3:1; 24×24 CSS-pixel AA minimum target-size rule has exceptions. Proposed 44px target is usability design guidance, not a claim that AA requires 44px.
- US Web Design System buttons: https://designsystem.digital.gov/components/button/ — label by outcome and maintain clear primary/secondary actions.

We have not measured HighwayLOT's actual users yet. The proposed reading order must be tested, not presented as eye-tracking findings.

## Areas of interest (AOIs)

| Page | Expected path | Success criterion |
|---|---|---|
| Home | Brand/offer → product choice → selected CTA | Choice consistent with intended task |
| Value | Vehicle form → inputs → range → context/limits | Understand range and valuation type |
| Wiki | Make/model → key value → year chart → supporting evidence | Find the right year and understand coverage |
| Parts | Vehicle → symptom/system → possible cause → fitment → retailer/source | Notice unverified fit and understand no diagnosis |
| Garage | Active vehicle → switch/save → cross-product action | Vehicle context persists without mistaken car |
| Mechanics | Configuration → part number → condition/fit → evidence → export | Correct variant and evidence, not speed alone |

Avoid optimizing for click-through alone. Track first correct action, task completion, backtracks, failed selection, ability to explain uncertainty, wrong-car error and ease of recovering. Report measures separately by task/device, with sample size and limitations. Don't infer user ability or intent from gaze.

## Study protocol

1. Test baseline against direction A and direction B; change only layout/hierarchy.
2. Recruit a small formative set of ordinary owners and mechanics, including keyboard/screen-reader and mobile users. Small qualitative samples find problems but don't establish population estimates.
3. Counterbalance presentation order; same scenario and vehicle context; do not induce real repair purchases. Use fake VIN-free profiles.
4. Tasks: estimate a car, compare model years, find a possible cause for a symptom, identify fit-not-verified, save/switch a car, check a source. Ask participant to explain the value type and fit limitation.
5. First-click correctness, task completion, error recovery, time and comprehension. Use click/visibility events only with opt-in. These are not eyes.
6. Optional separate, moderated gaze experiment: explicit informed camera consent, calibration accuracy check, clear notice, no camera retention, no identifying image, stop anytime. Research review and verify WebGazer maintenance/limitations before use; choose accessibility alternatives. Never deploy gaze as passive website telemetry.
7. Only collect aggregate AOI data required for research; no VIN, vehicle identity, field text, names, precise coordinates, raw pointer streams, video, session replay, persistent IDs or camera feeds. Set retention and deletion policy before collection; opt-out and no penalty.
8. Select a direction on completion and comprehension, not merely fastest clicks or purchases. Investigate adverse outcomes before rolling out.

## Optional interaction event adapter

attention.js is standalone, local in-memory, opt-in only. It records allowed enums and relative time, with no network, persistence, free text, camera, coordinates or identity. Explicitly turn it on only during an agreed study; stop/clear on withdrawal; do not auto-enable or auto-upload it.

Example:
```js
const study = HighwayLotAttention.createAttentionStudy();
// after participant gives informed consent:
study.start();
study.record('area_action', {page:'parts', area:'fitment', product:'parts'});
study.stop();
const localReview = study.snapshot(); // do not export automatically
study.clear();
```
Consent UX, server retention, review and study moderation are not built. Do not treat event logs as gaze data.
