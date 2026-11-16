# Overhead design direction

Recorded: 16 November 2026. Source review only; this installation did not perform a new rendered UI audit.

## Existing source facts

public/style.css uses Nunito Sans for the editor, neutral warm surfaces, dark green/gray ink, borders and compact controls. public/config.js chooses Diatype for Sample and Nunito for document content in automatic mode. The embedded Cargo menu retains its own typography. Keep those choices distinct rather than forcing Studio's Lato onto this application.

## Intent for future changes

Use minimal-product-design and web-interface-review. Maintain the editor's explicit Publish Changes action and saved timestamp. Projectors remain passive. Collapse secondary controls while keeping enable switches visible. Use one-line Metro information when possible; check whether the canvas is resized or overlaid before changing dimensions.

Use exact alignment anchors for aircraft/location text. Preserve content bounds, typography and intentional whitespace. Avoid adding decorative dashboards, nested cards or gratuitous controls. Verify narrow phone editors, wide editors and intended projector aspect ratios independently. Live flight timing is an on-site check, not a screenshot claim.

