import Link from "next/link";
import { HomeGate } from "@/components/HomeGate";
import { Icon } from "@/components/Icon";
import { LandingMasthead } from "@/components/LandingMasthead";
import { ArtPraxisLogo } from "@/components/brand/ArtPraxisLogo";
import { AppImage } from "@/components/ui/AppImage";
import { inspirationGallery } from "@/lib/inspiration";
import { Term } from "@/components/vocabulary/Term";

const gullDemoPath = "/images/gull-watercolor";
const demoStages = [
  {
    label: "Pencil layout",
    src: "01-pencil-layout.webp",
    alt: "Light pencil outlines of the gull, horizon, surf, and shoreline on bare paper",
    instructions: "Mark the high horizon, two surf bands, and the angle of the shoreline lightly. Block in the gull’s head, body, folded wing, and tail. Check the beak angle and mark where the feet meet the sand.",
  },
  {
    label: "Sea and reflected light",
    src: "02-sea-and-reflected-light.webp",
    alt: "Pale blue-gray sea and peach reflected light with the gull and dry beach left as bare paper",
    instructions: "Reserve the gull. Lay a dilute ultramarine wash muted with burnt sienna over the damp sea area. Leave broken paper whites for foam. Add a pale yellow ochre and rose wash across the wet sand and let it dry.",
  },
  {
    label: "Beach and breakers",
    src: "03-beach-and-breakers.webp",
    alt: "Completed beach and surf washes surrounding the unpainted gull silhouette",
    instructions: "Brush in a broad burnt sienna and ultramarine beach wash, lighter by the water and deeper toward the foreground. Add a few broken blue-gray shadows under the breakers. Soften selected edges with a clean damp brush.",
  },
  {
    label: "Model the gull",
    src: "04-model-the-gull.webp",
    alt: "The gull modeled with a soft blue-gray neck shadow and broad wing washes",
    instructions: "Preserve the lightest feathers as bare paper. Glaze a cool blue-gray neck shadow and paint the wing in broad shapes, leaving a few pale tips. Add dilute yellow ochre to the beak and muted rose-gray to the legs.",
  },
  {
    label: "Anchor and refine",
    src: "05-anchor-and-refine.webp",
    alt: "Defined eye, dark tail, and contact shadow beneath the gull’s feet",
    instructions: "Deepen the tail and the folded wing overlap. Use the small round for the eye and beak division. Set the feet into a short contact shadow, then add a few broken drybrush marks in the foreground sand.",
  },
  {
    label: "Finish the watercolor",
    src: "06-finished-watercolor.webp",
    alt: "Finished watercolor with a softly painted shoreline, drybrush sand, and crisp detail near the gull’s face",
    instructions: "Keep the sharpest detail near the face. Add a few final drybrush or foam accents, then check that the surf recedes, the reflected light reads, and the bird feels grounded.",
  },
];

const lessonContents = [
  {
    title: "A plan for seeing",
    body: "Composition, proportion, major shapes, light, and value are organized before detail begins.",
  },
  {
    title: "Materials for your medium",
    body: "Receive a focused supply list plus a color palette, value key, or line guide suited to the way you work.",
  },
  {
    title: "Six cumulative demonstrations",
    body: "Each image shows only what has been built so far, from the first structure to the final accents.",
  },
  {
    title: "Instructions with a purpose",
    body: "Every stage explains what to notice, what to make, and why that decision strengthens the artwork.",
  },
  {
    title: "Medium-specific technique",
    body: "Practice the handling that matters for your materials: washes, layers, masses, hatching, edges, or mark-making.",
  },
  {
    title: "A lesson you can return to",
    body: "Save the lesson in your studio, mark your progress, and keep the reference beside each demonstration as you work.",
  },
];

const supportedMedia = [
  {
    name: "Watercolor",
    kind: "Transparent paint",
    body: "Preserve the paper, control water and pigment, build transparent washes, and time soft and hard edges.",
  },
  {
    name: "Acrylic",
    kind: "Fast-drying paint",
    body: "Block in value masses, layer opaque and transparent color, manage drying time, and vary the brushwork.",
  },
  {
    name: "Oil",
    kind: "Slow-drying paint",
    body: "Establish an underpainting, mix value and temperature, model form in layers, and finish with glazes or scumbles.",
  },
  {
    name: "Pastel",
    kind: "Direct color",
    body: "Set the large value masses, layer pigment into the paper tooth, blend selectively, and sharpen focal edges.",
  },
  {
    name: "Charcoal",
    kind: "Tonal drawing",
    body: "Measure gesture and proportion, mass the shadows, lift light with an eraser, and control the edge hierarchy.",
  },
  {
    name: "Pencil",
    kind: "Graphite drawing",
    body: "Construct the shapes lightly, check proportions, build value with hatching, and refine form without overworking it.",
  },
  {
    name: "Pen",
    kind: "Ink drawing",
    body: "Plan the structure, vary line weight, build value through hatching and density, and reserve the darkest marks for focus.",
  },
];

export default function Home() {
  return (
    <HomeGate>
    <main className="site">

      <LandingMasthead />

      <section className="home-hero" id="main-content" tabIndex={-1}>
        <div className="home-hero-brand" aria-hidden="true">
          <ArtPraxisLogo variant="primary" size="primary" decorative />
        </div>
        <p className="eyebrow">Personalized lessons for painting and drawing</p>
        <h1 className="display">Turn any reference into an art lesson made for you.</h1>
        <p className="home-lede">
          <em>Praxis</em> means knowledge made real through practice. Upload a reference,
          choose your medium, and ArtPraxis builds a guided lesson in composition,
          proportion, <Term id="value">value</Term>, color, edges, and technique — with
          progressive demonstrations you can follow at your own easel.
        </p>
        <div className="home-cta">
          <Link className="btn-solid btn-lg btn-branded" href="/studio/new">
            <Icon name="sparkles" size={18} />Create a lesson
          </Link>
          <Link className="btn-ghost" href="#how">See how it works</Link>
        </div>
      </section>

      <section className="home-demo" id="how" aria-labelledby="home-demo-title">
        <div className="home-section-intro">
          <p className="eyebrow">Intermediate watercolor lesson</p>
          <h2 className="display-sm" id="home-demo-title">A gull at the water’s edge</h2>
          <p>Follow a shoreline photograph through six washes and drawing stages. The study uses broad brushwork, paper whites, and a few sharp details to bring the gull into focus.</p>
        </div>
        <div className="home-demo-comparison">
          <figure className="home-demo-hero">
            <AppImage
              src={`${gullDemoPath}/reference.webp`}
              alt="A gull on dark sand in front of breaking surf and peach reflected light"
              width={1200}
              height={904}
              sizes="(max-width: 640px) 100vw, 50vw"
            />
            <figcaption>Reference photograph by Lauren White</figcaption>
          </figure>
          <figure className="home-demo-hero">
            <AppImage
              src={`${gullDemoPath}/${demoStages[5].src}`}
              alt={demoStages[5].alt}
              width={1200}
              height={900}
              sizes="(max-width: 640px) 100vw, 50vw"
            />
            <figcaption>Finished watercolor study</figcaption>
          </figure>
        </div>
        <ol className="home-demo-strip" aria-label="The six watercolor stages">
          {demoStages.map((stage, index) => (
            <li key={stage.src}>
              <span className="home-demo-thumb">
                <AppImage
                  src={`${gullDemoPath}/${stage.src}`}
                  alt={stage.alt}
                  fill
                  sizes="(max-width: 640px) 33vw, 16vw"
                />
                <span className="home-demo-num" aria-hidden="true">{index + 1}</span>
              </span>
              <span className="home-demo-label">{stage.label}</span>
            </li>
          ))}
        </ol>
        <details className="home-demo-plan">
          <summary>Read the full painting lesson</summary>
          <p><strong>Materials:</strong> 9 × 12 in. 140 lb cold-pressed watercolor paper, HB pencil, a flat wash brush, a medium round, and a small pointed round. Use ultramarine blue, burnt sienna, yellow ochre, and quinacridone rose. Allow about 2½–3 hours, including drying.</p>
          <ol>
            {demoStages.map((stage) => (
              <li key={stage.src}><strong>{stage.label}.</strong> {stage.instructions}</li>
            ))}
          </ol>
        </details>
      </section>

      <hr className="rule" />

      <section className="home-explainer" id="what-you-get" aria-labelledby="home-explainer-title">
        <div className="home-section-intro">
          <p className="eyebrow">What ArtPraxis makes</p>
          <h2 className="display-sm" id="home-explainer-title">
            A complete studio lesson built around your reference.
          </h2>
          <p>
            ArtPraxis studies the image as an art instructor would: first the composition
            and large shapes, then the value structure, color relationships, edges, and
            medium handling. It turns that analysis into a practical sequence you can make
            by hand — not a filter and not a finished image you are expected to copy at once.
          </p>
        </div>

        <ol className="home-process" aria-label="How ArtPraxis creates a lesson">
          <li>
            <span className="home-process-number" aria-hidden="true">1</span>
            <div>
              <h3>Bring a reference</h3>
              <p>Use a photo or artwork you want to study: a portrait, landscape, still life, pet, figure, or place.</p>
            </div>
          </li>
          <li>
            <span className="home-process-number" aria-hidden="true">2</span>
            <div>
              <h3>Choose how you want to work</h3>
              <p>Select one of seven supported media and, if you wish, set the lesson for beginner, intermediate, or advanced practice.</p>
            </div>
          </li>
          <li>
            <span className="home-process-number" aria-hidden="true">3</span>
            <div>
              <h3>Make it stage by stage</h3>
              <p>Follow the demonstrations beside your reference, prepare the recommended materials, and record your progress in the studio.</p>
            </div>
          </li>
        </ol>

        <div className="home-includes">
          <p className="eyebrow">Every lesson includes</p>
          <ul>
            {lessonContents.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <hr className="rule" />

      <section className="home-media" id="media" aria-labelledby="home-media-title">
        <div className="home-section-intro">
          <p className="eyebrow">Seven ways to work</p>
          <h2 className="display-sm" id="home-media-title">The method changes with the medium.</h2>
          <p>
            The foundations of seeing stay consistent, but the lesson vocabulary, materials,
            demonstrations, and techniques adapt to the physical character of your chosen medium.
          </p>
        </div>
        <ul className="home-media-grid">
          {supportedMedia.map((medium) => (
            <li key={medium.name}>
              <p className="home-media-kind">{medium.kind}</p>
              <h3>{medium.name}</h3>
              <p>{medium.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-learning" aria-labelledby="home-learning-title">
        <p className="eyebrow">Built for practice</p>
        <h2 className="display-sm" id="home-learning-title">Learn the making, not just the result.</h2>
        <p>
          Early demonstrations remain intentionally spare so you can see what belongs in each
          stage. The sequence moves from simple shapes and value families toward color, form,
          edges, and selective detail. That progression makes the reference approachable and
          gives you a process you can use again on the next artwork.
        </p>
      </section>

      <hr className="rule" />

      <section className="home-strip" id="inspiration">
        <div className="home-strip-head">
          <p className="eyebrow">Inspiration</p>
          <h2 className="display-sm">References worth painting</h2>
        </div>
        <ul className="home-strip-track">
          {inspirationGallery.map((item) => (
            <li key={item.id} className="home-strip-item">
              <figure>
                <AppImage
                  src={item.imageUrl}
                  alt={item.title}
                  width={640}
                  height={480}
                  sizes="280px"
                  loading="lazy"
                />
                <figcaption>
                  <span className="home-strip-medium">{item.medium}</span>
                  <span className="home-strip-title">{item.title}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      <hr className="rule" />

      <section className="home-close">
        <p className="eyebrow">Practice. Progress. Master.</p>
        <h2 className="display-sm">Choose a reference. Build the skills to make it your own.</h2>
        <p>Start with watercolor, acrylic, oil, pastel, charcoal, pencil, or pen.</p>
        <Link className="btn-solid btn-lg btn-branded" href="/studio/new">
          <Icon name="plus" size={18} />Create a lesson
        </Link>
      </section>

      <footer className="home-footer">
        <ArtPraxisLogo variant="navigation" size="navigationDesktop" />
        <div className="home-footer-meta">
          <span className="home-footer-note">Practice. Progress. Master.</span>
          <nav className="home-footer-links" aria-label="Legal and support">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/support">Support</Link>
          </nav>
        </div>
      </footer>
    </main>
    </HomeGate>
  );
}
