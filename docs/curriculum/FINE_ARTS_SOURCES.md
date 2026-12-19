# ArtPraxis studio instruction reference base
Version: atelier-instruction-1

This is a curated, original synthesis of established fine-art teaching, not a dataset or a model-training claim. The runtime selects the applicable medium and skill-level guidance from `src/lib/studio-curriculum.ts`. No live web scraping, source text, artwork reproductions, creator imitation, or additional model requests are needed to write a lesson. Subjects are grounded in the user's own reference. This is not an affiliation, endorsement, certification, or claim of exhaustive coverage.

## Source register

Public-domain status specified below refers to the original historical publication in the US; contemporary sources are **reference only**. Their availability does not confer permission to reproduce training material. The implementation uses original statements of general techniques and facts rather than source passages or images.

| ID | Source | Contribution | Reuse status |
|---|---|---|---|
| speed | [Harold Speed, The Practice and Science of Drawing (1913)](https://www.gutenberg.org/files/14264/14264-h/14264-h.htm) | Line versus mass, proportional observation, simple tone groups | Historical public domain (US) |
| dow | [Arthur Wesley Dow, Composition](https://www.gutenberg.org/ebooks/45410) | Line, light/dark pattern and color relationships | Historical public domain (US) |
| ruskin | [John Ruskin, The Elements of Drawing (1857)](https://www.gutenberg.org/files/30325/30325-h/30325-h.htm) | Incremental value control and close observation | Historical public domain (US) |
| florence | [Florence Academy of Art certificate curriculum (2024)](https://www.florenceacademyofart.edu/wp-content/uploads/2024/02/Certificate-Programs-Course-Catalogue-2024.pdf) | Progression from proportion and mass to grisaille and limited palette | Reference only |
| getty-design | [Getty, Principles of Design](https://www.getty.edu/education/teachers/building_lessons/principles_design.pdf) | Hierarchy, emphasis, balance | Reference only |
| met-perspective | [The Met, Renaissance teaching resource](https://www.metmuseum.org/es/-/media/files/learn/for-educators/publications-for-educators/renaissance.pdf) | Overlap, linear and atmospheric perspective | Reference only |
| nga-observation | [National Gallery of Art, Jack-in-the-Pulpit](https://www.nga.gov/educational-resources/jack-in-pulpit-georgia-okeeffe) | Close looking and simplification | Reference only |
| met-watercolor | [The Met, Watercolor](https://www.metmuseum.org/perspectives/materials-and-techniques-drawing-watercolor) | Transparent washes, wet/dry surface, edge behavior | Reference only |
| golden-washes | [GOLDEN, Washes and Glazes](https://goldenartistcolors.com/justpaint/washes-and-glazes-what-when-and-how) | Acrylic dilution and medium-specific glazing | Reference only |
| golden-drying | [GOLDEN, Acrylic Drying](https://goldenartistcolors.com/justpaint/investigating-the-drying-process-of-acrylic-color-and-gel-medium) | Drying varies with environment and film | Reference only |
| mauritshuis-layers | [Mauritshuis, Vermeer's clothing paint layers](https://www.mauritshuis.nl/en/our-collection/restoration-and-research/closer-to-vermeer-and-the-girl/girl-with-a-blog/clothes-girl-with-a-pearl-earring-vermeer) | Thin initial painting and subsequent color layers | Reference only |
| mauritshuis-glazes | [Mauritshuis, Vermeer's glazes](https://www.mauritshuis.nl/en/our-collection/restoration-and-research/closer-to-vermeer-and-the-girl/girl-with-a-blog/glazes-girl-with-a-pearl-earring-vermeer) | Selective translucent layers, optical color | Reference only |
| gamblin | [Gamblin, Studio Safety](https://gamblincolors.com/studio-safety/studio-safety-create-without-compromise/) | Solvent-free alternatives, label-led practice | Reference only |
| met-pastel | [The Met, Pastel](https://www.metmuseum.org/perspectives/materials-and-techniques-drawing-pastel) | Dry pigment, paper tooth, layered marks | Reference only |
| getty-degas | [Getty, Degas: Russian Dancers](https://www.getty.edu/art/exhibitions/russian_dancers2016/) | Layered and juxtaposed pastel marks | Reference only |
| met-charcoal | [The Met, Charcoal](https://www.metmuseum.org/perspectives/materials-and-techniques-drawing-charcoal) | Broad mass, pressure, lifting | Reference only |
| met-graphite | [The Met, Graphite](https://www.metmuseum.org/perspectives/materials-and-techniques-drawing-graphite) | Graphite grades, hatching and tonal control | Reference only |
| met-ink | [The Met, Ink](https://www.metmuseum.org/perspectives/materials-and-techniques-drawing-ink) | Line and hatching | Reference only |
| cpsc | [CPSC, Art and Craft Safety Guide](https://www.cpsc.gov/s3fs-public/pdfs/5015.pdf) | Dust minimization, oil and solvent precautions, product labels | Reference only |

## Instruction and review standard
All seven supported backend media, including legacy graphite/pen, have six distinct physical passes with an action, observable checkpoint, and recovery. Each level has its own attainable learning target. Composition and values precede material development, edges, and critique. A generated lesson should have subject-specific concrete steps, no fabricated visual features, workable material directions, and a finished target attainable by its intended learner. A drawing is not a painting with the color removed. No universal paint dilution ratios or promises of drying time. No copying a modern teacher's curriculum or assigning named-artist styles.

Automatic review covers format and duplicated/missing fields, palette references and image guide bounds. It cannot certify artistic or pedagogical quality. For beta, sample each currently selectable medium at each level with permitted references, compare to photographs and completed physical studies where available, and record human critique: observed proportions, value relationships, material accuracy, usefulness of actions, checkpoints and recovery, level fit, and consistency between the written and image stages. Do not claim the sample matrix passed until it is actually reviewed. Add sources through manual rights-aware curation; never ingest a gated course, bypass access, or scrape a creator's catalog.
