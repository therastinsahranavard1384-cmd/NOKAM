# Prompt 03 — Responsive + Accessibility Audit

Act as a careful frontend QA engineer. Audit the NOKAM Phase 01 header and hero implementation.

Read `docs/design-system.md` and `docs/project-rules.md` first. Use available Skills only if their full files are loaded.

## Scope
Audit only the header, navigation, mobile menu, and hero section. Do not add new site sections or store functionality.

## Viewports
Check these widths where tooling allows:
- 360px
- 430px
- 768px
- 1366px
- 1440px

## Responsive checks
- no horizontal overflow
- no clipped text or controls
- readable headline line breaks
- balanced image and text proportions
- navigation adapts appropriately
- mobile menu opens, closes, and can be used by keyboard
- CTAs remain visible and usable
- spacing remains consistent

## Accessibility checks
- semantic landmarks and heading order
- accessible names for icon-only controls
- keyboard navigation
- visible focus states
- sufficient text/background contrast
- meaningful image alt text (or empty alt for decorative images)
- reduced-motion preference respected
- buttons and links use appropriate elements

## Reporting
For every check, mark:
- PASS
- FAIL
- NOT TESTED

Fix clear issues within scope, then report the files changed, test method, viewport results, accessibility issues, and anything that still needs manual verification. Never mark a test PASS unless it was actually checked.
