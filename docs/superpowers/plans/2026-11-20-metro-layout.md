# Metro Wall Layout Implementation Plan
> **For agentic workers:** Use superpowers:executing-plans inline.
**Goal:** Make Metro departures adjustable around the shop pillars.
**Architecture:** Extend cleanMetro and use a pure placement helper with measured text widths. Render with CSS variables and preserve the publish flow.
**Tech Stack:** Plain JavaScript, CSS, Node tests, Playwright.
**Spec:** docs/superpowers/specs/2026-11-20-metro-layout-design.md
## Global Constraints
- Preserve saved setups, live credentials, flight tracking and public access.
- Positions/insets use projected width percentages, count 1–5, text scale 75–200%.
## Review Focus
- Old/invalid settings normalize safely.
- Crowded groups never overlap or hide the first departure.
- Canvas resizes with enlarged bar and bottom padding.
- Draft layout stays local until published.
- Missing live times/fonts cannot break layout.
## Task 1: Validated settings, count selection and placement
Files: public/metro-settings.js, public/metro-data.js, public/metro-layout.js, test/metro.test.js, test/control.test.js.
Interfaces: cleanMetro(raw,development); upcoming(departures,destination,now,count=3); placeMetroGroups(width,widths,positions,gap=0) returns {stacked,lefts,widths}.
- [ ] Test migration, invalid values, independent stored values, counts and collision/edge placement; watch fail.
- [ ] Implement normalization, bounded counts and placement; verify tests pass.
## Task 2: Renderer and editor
Files: public/metro.js, public/metro.css, public/index.html, public/projector.html, public/app.js.
- [ ] Browser test controls, independent movement, logo lock, font/height, clearance, overflow and publication; watch fail.
- [ ] Add controls/DOM/CSS variables, fit following times, stack as needed, reserve total bar height and overlay clock clearance.
- [ ] Bump changed asset URLs; full Node suite, build and browser checks at projector/mobile sizes.
## Task 3: Review and release
- [ ] Independent review; fix important findings with regression verification.
- [ ] Enhancement PR, checks, merge main (user authorized), verify production assets/API GET without changing saved settings.
