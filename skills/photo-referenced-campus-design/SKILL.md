---
name: photo-referenced-campus-design
description: Rebuild UCSD buildings, entrances, landmarks, or outdoor spaces from reference photos, campus survey, LiDAR, or VGGT-Omega. Use when matching a real campus location, revising a survey mesh, or diagnosing visual mismatches in a campus render.
---

# Photo-referenced campus design

Use campus survey for identity, position and footprint, and the USGS 1 m DEM for the ground datum. Confirm which building and elevation each photo shows using fixed landmarks. Reconcile survey and pictures before authoring. When the survey has a single extrusion and photographs show setbacks, record where the photos guide the roof and facade while keeping the surveyed datum and footprint.

## From reference to geometry

1. Start with an aerial view and street views for both the current model and the references. Identify the silhouette, principal volumes, stairs, recesses and circulation first. Match camera position and perspective sufficiently that a difference can be attributed to the model.
2. Make a short checklist tied to the provided images. Include every visible exterior entrance, glazed opening, wing or setback, material boundary, roof edge, sign, awning, railing, planter, significant vegetation and path transition. Record the photo, the position or span it fixes, and whether the detail is measured, photo-fitted or unverified. Give each feature an identifiable mesh or authoring parameter. Use additional photos or mark uncertainty where an elevation is blocked.
3. Use Geometry Nodes or Blender Python for recurring measured features such as window grids, louvres, piers and paver modules. Fit these to the actual wall and floor. Use custom meshes for irregular geometry. Model wall reveals, door thresholds, frames, transoms, protective canopies and landings as connected geometry. Check that real door positions agree with existing portal and collision data.
4. Use VGGT-Omega or a registered photogrammetry mesh for geometry where the images overlap. Fit the output to surveyed points, compare held-out views, and treat reflections, vegetation and occluded edges as uncertain. Take material colors from representative surfaces. Remove photo shadows and highlights from textures intended to relight. Avoid draping satellite pixels on walkable ground. Trace the paving and lawn boundaries, then use a local repeatable material at physical scale and the LiDAR heightfield for the built surface.

## Review and publish

- Follow the [survey mesh commands](../../README.md#surveyed-building-meshes). Build an isolated draft, validate it, then review it against the current model at matched neutral daylight cameras. Inspect an overhead view, a wide approach, and close images of each entrance or important connection. A ground-level view must show texture scale, transition seams, blocked paths and imagery bleed.
- After each accepted geometry or material edit, render the draft again before making the next edit. Keep a fixed wide or oblique aerial view that includes the full site and its neighbors. Pair it with an eye-level view of the edited area. Check for duplicate geometry, floating parts, surface bleed, and route obstructions. Keep the previous model available for direct comparison.
- Verify collision and the approach to each entrance with the loaded asset and the 1 m terrain. Keep door leaves closed when the existing portal is the access mechanism. Then run the campus evaluator before publishing. Report meaningful departures from the photographs and any sides the source images did not cover.
