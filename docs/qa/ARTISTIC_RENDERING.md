# Artistic rendering QA – December 18, 2026

## Baseline visual review
These are qualitative reviewer judgments from visible saved artwork, not results of an art-institution jury or automated tests. Scores out of 10: 0–3 physically implausible or fundamentally wrong, 4–6 conspicuous gaps, 7–8 convincing material-specific study, 9–10 exceptional at its stated skill level. Assess material credibility, naturalistic form, physical marks, and level/stage fit, not photorealism. Stage score here is the inspected first color/structure plate, not an average of all six.

| Medium | Existing sample | Finished | Early plate | Finding |
|---|---|---:|---:|---|
| Watercolor | Seagull at the Waterline, intermediate | 7 | 4 | Good color, paper and wet edges; early plate too much like a faded finished image and fills bird prematurely. |
| Watercolor | November-approved gull demo, intermediate (bundled assets) | 8 | 8 | Substantially better intentional reserve of the bird, progressive background washes, wing masses, then accents. |
| Oil | Sunlit Canopy and Portrait, intermediate | 7 | 2 | Naturalistic color and broken texture, but foliage too detailed; first layer a gray posterized image rather than lean underpainting. |
| Pastel | Sunlit Garden Statue, intermediate | 7 | 2 | Matte broken color and vibrant lights; first layer gray with nearly finished fine detail, no colored side-stick masses. |
| Charcoal | Succulent Study, beginner | 6 | 3 | Convincing value contrast, but near-photographic detail too complex for level; first structure pass looks posterized. |
| Acrylic | Saved incomplete lesson | N/A | N/A | No completed image available to review. |

## Technique benchmarks
Use documented material behaviors, not imitation of named artists or reproduction of masterworks:
- Watercolor — Winslow Homer, Met: https://www.metmuseum.org/perspectives/materials-and-techniques-drawing-watercolor ; https://www.metmuseum.org/art/collection/search/11120
- Oil — Johannes Vermeer, Mauritshuis: https://www.mauritshuis.nl/en/our-collection/restoration-and-research/closer-to-vermeer-and-the-girl/girl-with-a-blog/clothes-girl-with-a-pearl-earring-vermeer ; https://www.mauritshuis.nl/en/our-collection/restoration-and-research/closer-to-vermeer-and-the-girl/girl-with-a-blog/glazes-girl-with-a-pearl-earring-vermeer
- Acrylic — modern acrylic practice including David Hockney, National Galleries of Scotland: https://www.nationalgalleries.org/art-and-artists/glossary-terms/acrylic
- Pastel — Edgar Degas, Getty: https://www.getty.edu/art/exhibitions/russian_dancers2016/
- Charcoal — Met: https://www.metmuseum.org/pt/perspectives/materials-and-techniques-drawing-charcoal ; compare Prud'hon's related chalk medium: https://www.metmuseum.org/art/collection/search/376657

## Implemented changes and acceptance boundaries
Shared material profiles and level calibration for text instruction, finished-image prompts and stage editing; independent advisory four-axis art score in the existing master vision request, with no extra provider request. Check for credible medium, form, marks, level. Missing responses stay unscored. Keep composition validation separate. Visual stage approximations use medium-specific tonal/pigment behavior, lower spatial bandwidth for early passes, and soft region weighting when a lesson focus box is available. Versioned fallback upgrades on lesson open preserve the finished study and non-fallback images; they do not require paid image calls. The UI identifies approximate stages honestly.

The production three-image-per-user daily quota is unchanged; independent AI stage refinement remains disabled. Deterministic stages are **not** independently painted images and cannot pass the highest artistic realism standard by construction. Art scoring from the vision model is advisory, not proof of physical accuracy. Before declaring artistic beta readiness, obtain fresh lessons in every offered medium and every skill level, separately review all six plates against written actions, and require material/mark/level/stage scores of at least 8 with no pervasive outlines, posterization or premature detail. A fresh paid rendering matrix is pending; previous watercolor lesson quota is exhausted today. A contact sheet or a traditional artwork reference is not evidence that the live generation model produces that quality.
