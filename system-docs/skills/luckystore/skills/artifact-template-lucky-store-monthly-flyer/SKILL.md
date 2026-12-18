---
metadata:
  version: "1.0.0"
  verified_as_of: "2026-12-17"
  remediation_task: "LS-SKILL-REMEDIATION-20261217"
  verification_scope: "manifest and original PNG integrity only; generation deferred"
name: artifact-template-lucky-store-monthly-flyer
description: "Create an image using the Lucky Store Monthly Flyer template and its retained reference file. Use when the user selects this template, names Lucky Store Monthly Flyer, or explicitly invokes $artifact-template-lucky-store-monthly-flyer. Create Lucky Store grocery flyers with two featured products, six grid products, and three bottom-strip products in the Deep Night and Saffron brand palette."
---

# Lucky Store Monthly Flyer

Create an image from this template. Keep the reference file unchanged.

## Workflow

1. Read `artifact-template.json` and resolve its paths relative to this skill directory.
2. Invoke $imagegen with the retained PNG as a reference image and the user's requested content as the edit or generation brief.
3. Treat the user's prompt and available sources as the content input. Do not invent factual claims merely to fill the composition.
4. Preserve the reference's visual language unless the user explicitly requests a deviation.
5. Visually inspect the generated image for fidelity and defects, then return the final image.

## Fidelity

Preserve the reference image's composition, visual hierarchy, palette, typography, material treatment, lighting, and recurring brand elements.

User instructions control requested content and explicit deviations. The retained reference controls layout and formatting where the user has not requested a change.
