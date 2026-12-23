# Studio gate (David's standing order, 23.12.2026)

David must never be the one who discovers what is wrong. Work as a creative director whose client pays a branding studio tens of thousands of shekels. Applies to **every** design deliverable.

## The loop
1. **Identity first**: purpose, audience, character of the brand, in one line each.
2. **Explore privately**: at least 3 genuinely different ideas (different concept, not different colour). Pick one and write why the others lost.
3. **Build it** at real size and in its real context.
4. **Hostile review**, looking at the rendered image, never at the code: hierarchy, proportions, spacing, weight, balance, optical alignment. Name at least 3 concrete faults. Anything generic, cheap, childish, artificial or imprecise counts.
5. **Fix and render again.** Repeat until a pass finds nothing worth fixing. A first render is never delivered.
6. **Deliver one version**, the best one. Say honestly what is still limited, if anything.

## Never
- Generic or stock icons; pasted-together ready-made parts; a default font without a reason.
- Effects, shadows, gradients or gold covering a weak form. Test: remove them all. Does the design still stand?
- A beautiful mockup in place of a good base design. Mockups come only after the flat design passed.
- Legibility, function or precision traded for spectacle.

## When David's idea is not good enough
Do not execute it blindly and do not discard it. Keep his intent, find the stronger form, and tell him in one Hebrew sentence what changed and why. An explicit "use exactly this" from him still wins (LESSONS 27.11.2026).

# Logos and monograms

## Construction
- Hand-built SVG paths on a declared grid; one stroke logic; shared angles and radii. No icon library, no auto-traced image, no AI bitmap as the final mark.
- A typeface may be the starting point only if its licence allows logo use; convert to outlines and redraw what makes it this brand's (joins, terminals, one signature cut). No live `<text>` in a master file.
- Optical corrections, by eye on the render: round and pointed shapes overshoot flat ones; horizontals slightly thinner than verticals; crossings thinned; centre by visual mass, not by bounding box; kern each letter pair.
- Hebrew wordmarks are drawn as Hebrew, not as Latin shapes bent into Hebrew. Every letter must be read correctly by someone who was not told the name (watch ד/ר, ב/כ, ו/ז, ה/ח).
- Clean paths: few nodes, extrema on curves, closed shapes, expanded strokes and no filters in masters.

## Tests, all required before David sees it
Run `node .claude/skills/art-direction/scripts/logo-proof.cjs mark.svg proof.png` and look at the result. It fails masters that contain text, bitmaps, gradients, filters or unexpanded strokes, and renders the mark black on white, reversed, blurred, mirrored, and at 128 to 16 px.
- **Black and white**: carries the full idea with one flat colour.
- **Small**: recognisable at 32 px. If 16 px clogs, draw a simplified small version; do not just scale.
- **Blur / squint**: the silhouette is still distinct, no accidental dark spot.
- **Mirror**: exposes imbalance and unwanted shapes.
- **Embroidery and print**: at the intended physical size, strokes and gaps at least about 1 mm for thread; confirm the minimum with the actual supplier.
- **Originality**: search for similar marks in the field. Say "I found no similar mark in my search", never "it is legally clear".

## Delivery set
Separate files: symbol, logotype, horizontal lockup, stacked lockup, small-size version; each in black, white and brand colour; SVG masters, PDF for print, PNG for screens; clear space and minimum size stated.
